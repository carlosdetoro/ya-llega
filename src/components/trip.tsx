"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { BusVehicle } from "@/lib/domain";
import { biasFor, loadAccuracy, type Accuracy } from "@/lib/accuracy";
import { officialAt, tripPhase, upcomingStops, type TripPhase, type UpcomingStop } from "@/lib/trip";
import { useArrivals } from "./arrivals";
import { useTransit } from "./transit-context";

/**
 * "Avísame al llegar": you are on a bus, you pick the stop where you get off, and the app warns you
 * (vibration, a sound, a notification if allowed) when it is the next one. It works with the app
 * open: on iPhone a web app cannot alert from the background without a server, so the screen is
 * kept on during the trip and the band says so.
 */

export interface Trip {
  vehicleId: string;
  lineId: string;
  stopId: string;
  startedAt: number;
  /** Already warned that the stop is next. */
  warned: boolean;
}

const KEY = "logrono-bus:trip:v1";
let trip: Trip | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = sessionStorage.getItem(KEY);
    const t = raw ? (JSON.parse(raw) as Trip) : null;
    // A trip left over from hours ago is not a trip.
    trip = t && Date.now() - t.startedAt < 3 * 3600_000 ? t : null;
  } catch {
    trip = null;
  }
}

function set(next: Trip | null) {
  trip = next;
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  for (const l of listeners) l();
}

export function useTrip(): Trip | null {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => trip,
    () => null,
  );
}

export function startTrip(v: BusVehicle, stopId: string) {
  set({ vehicleId: v.id, lineId: v.lineId, stopId, startedAt: Date.now(), warned: false });
  // Asked here, right after the tap: a notification helps if the phone is in a pocket.
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
  } catch {
    /* ignore */
  }
  primeSound();
}

export function endTrip() {
  set(null);
}

/** The measured bias, for the estimates (loaded once). */
export function useBias() {
  const [acc, setAcc] = useState<Accuracy | null>(null);
  useEffect(() => {
    void loadAccuracy().then(setAcc);
  }, []);
  return useMemo(() => (m: number) => biasFor(acc, m), [acc]);
}

/** The bus's stops ahead with estimated times. */
export function useUpcoming(v: BusVehicle | undefined): UpcomingStop[] {
  const { lineById, stopById, now } = useTransit();
  const bias = useBias();
  return useMemo(
    () => (v ? upcomingStops(v, lineById.get(v.lineId), stopById, now, bias) : []),
    [v, lineById, stopById, now, bias],
  );
}

// ---------- Alerts: sound, vibration, notification ----------

let audio: AudioContext | null = null;
/** Create the audio context inside a tap, so the alert can sound later. */
function primeSound() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx && !audio) audio = new Ctx();
    void audio?.resume();
  } catch {
    audio = null;
  }
}

function chime() {
  if (!audio) return;
  const t = audio.currentTime;
  // Two soft rising tones: noticeable without being an alarm.
  [660, 880].forEach((f, i) => {
    const o = audio!.createOscillator();
    const g = audio!.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.28);
    g.gain.linearRampToValueAtTime(0.25, t + i * 0.28 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.28 + 0.45);
    o.connect(g).connect(audio!.destination);
    o.start(t + i * 0.28);
    o.stop(t + i * 0.28 + 0.5);
  });
}

function alertStopNext(stopName: string) {
  try {
    navigator.vibrate?.([250, 120, 250, 120, 400]);
  } catch {
    /* ignore */
  }
  chime();
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
      void navigator.serviceWorker?.ready.then((r) =>
        r.showNotification("Tu parada es la siguiente", { body: `Prepárate para bajar en ${stopName}.`, tag: "trip" }),
      );
    }
  } catch {
    /* ignore */
  }
}

/** Keeps the screen on while a trip is going (where the browser allows it). */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const take = () =>
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (alive) lock = l;
          else void l.release();
        })
        .catch(() => undefined);
    void take();
    const again = () => document.visibilityState === "visible" && void take();
    document.addEventListener("visibilitychange", again);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", again);
      void lock?.release();
    };
  }, [on]);
}

export interface TripState {
  trip: Trip;
  phase: TripPhase;
  stopName: string;
  lineCode: string;
  stopsLeft: number | null;
  eta: number | null;
}

/** Follows the trip: where the bus is, when it reaches your stop, and fires the alert once. */
export function useTripState(): TripState | null {
  const t = useTrip();
  const { vehicles, stopById, lineById, now } = useTransit();
  const v = t ? vehicles.find((x) => x.id === t.vehicleId) : undefined;
  const upcoming = useUpcoming(v);
  const feed = useArrivals(t ? t.stopId : null);
  const lastSeen = useRef<number>(Date.now());
  if (v) lastSeen.current = Date.now();

  const target = t ? upcoming.find((u) => u.stop.id === t.stopId) : undefined;
  const official = v && target ? officialAt(feed.data, v, target.at) : null;
  const eta = target ? (official ?? target.at) : null;
  const stopsLeft = target ? target.index : null;
  const lostFor = v ? 0 : Date.now() - lastSeen.current;
  let phase: TripPhase | null = null;
  if (t) {
    if (lostFor > 3 * 60_000) phase = "lost";
    // No position for a moment, off route or no next stop: unknown, keep riding.
    else if (!v || upcoming.length === 0) phase = "riding";
    // The stop is no longer ahead of the bus: it has gone past it.
    else if (!target) phase = "arrived";
    else phase = tripPhase(target.index, eta, now, 0);
  }

  useWakeLock(!!t && phase !== "arrived" && phase !== "lost");

  const stop = t ? stopById.get(t.stopId) : undefined;
  useEffect(() => {
    // Read the shared trip, not this component's copy: the band is mounted twice (phone and
    // desktop layouts) and the alert must fire once.
    if (trip && phase === "next" && !trip.warned) {
      set({ ...trip, warned: true });
      alertStopNext(stop?.name ?? "tu parada");
    }
  }, [t, phase, stop]);

  // Arrived or lost: the band stays a minute, then the trip ends by itself.
  useEffect(() => {
    if (phase !== "arrived" && phase !== "lost") return;
    const id = setTimeout(endTrip, 60_000);
    return () => clearTimeout(id);
  }, [phase]);

  if (!t || !phase) return null;
  return {
    trip: t,
    phase,
    stopName: stop?.name ?? "tu parada",
    lineCode: lineById.get(t.lineId)?.code ?? "",
    stopsLeft,
    eta,
  };
}

// ---------- The band ----------

function Close({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}

const hhmm = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

/** The trip, on top of every screen while it lasts. Tapping it shows the bus on the map. */
export function TripBanner() {
  const s = useTripState();
  const { selectVehicle } = useTransit();
  if (!s) return null;
  const { phase, stopName, lineCode, stopsLeft, eta, trip: t } = s;

  if (phase === "next") {
    return (
      <div role="alert" className="pointer-events-auto flex items-start gap-3 rounded-[22px] bg-live px-4 py-3 text-on-live shadow-lg">
        <span className="min-w-0 flex-1">
          <span className="brand-title block text-[20px] leading-tight">Tu parada es la siguiente</span>
          <span className="block text-[14px]">Prepárate para bajar en {stopName}.</span>
        </span>
        <Close onClick={endTrip} label="Terminar el aviso" />
      </div>
    );
  }
  if (phase === "arrived" || phase === "lost") {
    return (
      <div role="status" className={`pointer-events-auto flex items-start gap-3 rounded-[22px] px-4 py-3 shadow-lg ${phase === "lost" ? "bg-amber-soft text-amber" : "glass-strong"}`}>
        <span className="min-w-0 flex-1 text-[14px]">
          <span className="block font-semibold">{phase === "lost" ? "Se ha perdido la señal del autobús" : `Has llegado a ${stopName}`}</span>
          {phase === "lost" && <span className="block">Atento a tu parada: {stopName}.</span>}
        </span>
        <Close onClick={endTrip} label="Cerrar" />
      </div>
    );
  }
  return (
    <div role="status" className="glass-strong pointer-events-auto flex items-start gap-3 rounded-[22px] px-4 py-3 shadow-lg">
      <button type="button" onClick={() => selectVehicle(t.vehicleId)} className="min-w-0 flex-1 text-left">
        <span className="block text-[15px] font-semibold text-ink">
          Bajas en {stopName}
          {lineCode ? <span className="font-normal text-ink-2"> · línea {lineCode}</span> : null}
        </span>
        <span className="tnum block text-[13px] text-ink-2">
          {stopsLeft !== null ? `${stopsLeft + 1} ${stopsLeft === 0 ? "parada" : "paradas"}` : "Siguiendo al autobús"}
          {eta ? ` · hacia las ${hhmm.format(new Date(eta))}` : ""}
        </span>
        <span className="block text-[12px] text-ink-3">Deja la app abierta: te aviso con vibración y sonido.</span>
      </button>
      <Close onClick={endTrip} label="Quitar el aviso" />
    </div>
  );
}
