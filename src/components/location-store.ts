"use client";

import { useSyncExternalStore } from "react";

/**
 * Where the person is, shared by "¿Me da tiempo?", "Cerca de ti" and anything else that needs it.
 * The browser is only asked after a tap; once allowed, the app keeps following quietly while it is
 * on screen and starts by itself on the next visit.
 */
export type Geo =
  | { status: "idle" | "asking" | "denied" | "error" | "unsupported" }
  | { status: "ok"; lat: number; lon: number; accuracy: number; at: number };

const OK_KEY = "logrono-bus:geo-ok:v1";

let state: Geo = { status: "idle" };
let watchId: number | null = null;
const listeners = new Set<() => void>();

function set(next: Geo) {
  state = next;
  for (const l of listeners) l();
}

function stop() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
}

function start() {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return set({ status: "unsupported" });
  if (watchId !== null) return;
  if (state.status !== "ok") set({ status: "asking" });
  watchId = navigator.geolocation.watchPosition(
    (p) => {
      try {
        localStorage.setItem(OK_KEY, "1");
      } catch {
        /* ignore */
      }
      set({ status: "ok", lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, at: Date.now() });
    },
    (e) => {
      stop();
      if (e.code === e.PERMISSION_DENIED) {
        try {
          localStorage.removeItem(OK_KEY);
        } catch {
          /* ignore */
        }
        set({ status: "denied" });
      } else if (state.status !== "ok") {
        set({ status: "error" });
      }
    },
    // Walking-scale accuracy is enough; a minute-old fix is fine and saves battery.
    { enableHighAccuracy: false, maximumAge: 30_000, timeout: 15_000 },
  );
}

/** Ask for the location (after a tap). */
export function requestLocation() {
  start();
}

let initialised = false;
function init() {
  if (initialised || typeof window === "undefined") return;
  initialised = true;
  // Follow only while the app is on screen.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else if (state.status === "ok") start();
  });
  // Already allowed: start without asking again.
  let remembered = false;
  try {
    remembered = localStorage.getItem(OK_KEY) === "1";
  } catch {
    /* ignore */
  }
  const perms = (navigator as Navigator & { permissions?: Permissions }).permissions;
  if (perms?.query) {
    perms
      .query({ name: "geolocation" as PermissionName })
      .then((p) => {
        if (p.state === "granted") start();
      })
      .catch(() => remembered && start());
  } else if (remembered) {
    start();
  }
}

export function useLocation(): Geo {
  return useSyncExternalStore(
    (l) => {
      init();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Straight-line distance in metres (good enough inside a city). */
export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = (b.lat - a.lat) * 111_320;
  const dLon = (b.lon - a.lon) * 111_320 * Math.cos(a.lat * (Math.PI / 180));
  return Math.hypot(dLat, dLon);
}

/**
 * Walking minutes to a point. Streets are not straight lines: 1.3 × the straight distance at
 * 4.5 km/h (1.25 m/s), rounded up.
 */
export function walkMinutes(metres: number): number {
  return Math.ceil((metres * 1.3) / 1.25 / 60);
}

export type Catch =
  | { kind: "leave-in"; minutes: number }
  | { kind: "leave-now" }
  | { kind: "tight" }
  | { kind: "miss" };

/**
 * Can you make it? Minutes until the bus minus the walk, with one minute of margin for crossings
 * and finding the stop.
 */
export function canCatch(minutesToBus: number, walk: number): Catch {
  const spare = minutesToBus - walk - 1;
  if (spare >= 2) return { kind: "leave-in", minutes: spare };
  if (spare >= 0) return { kind: "leave-now" };
  if (spare >= -2) return { kind: "tight" };
  return { kind: "miss" };
}
