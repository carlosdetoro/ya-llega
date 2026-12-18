"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { StopArrivals } from "@/lib/domain";
import { minutesUntil } from "@/lib/time";
import { stopHref } from "@/lib/routes";
import { alertNow } from "./alerts";
import { useArrivals } from "./arrivals";
import { useTransit } from "./transit-context";
import { useWakeLock } from "./trip";
import { LineBadge } from "./ui";
import { currentWait, endWait, setWait, useWait, type Wait } from "./wait-store";

/**
 * Follows the bus you are waiting for and warns once when it is X minutes away. Estimates move
 * (a bus held at a light, a fill-in replaced by a located bus), so the bus is re-found on every
 * refresh: same line and direction, the arrival nearest the last known estimate.
 */
function follow(feed: StopArrivals | null | undefined, w: Wait): number | null {
  if (!feed) return null;
  let best: number | null = null;
  for (const a of feed.arrivals) {
    if (a.cancelled || a.lineId !== w.lineId || a.direction !== w.direction) continue;
    const t = Date.parse(a.expectedAt);
    if (Math.abs(t - w.expectedAt) > 8 * 60_000) continue;
    if (best === null || Math.abs(t - w.expectedAt) < Math.abs(best - w.expectedAt)) best = t;
  }
  return best;
}

type WaitPhase = "waiting" | "go" | "gone";

export function waitPhase(at: number, minutes: number, now: number): WaitPhase {
  const left = at - now;
  if (left < -60_000) return "gone";
  if (left <= minutes * 60_000) return "go";
  return "waiting";
}

function useWaitState() {
  const w = useWait();
  const { now, stopById, lineById } = useTransit();
  const feed = useArrivals(w ? w.stopId : null);
  const found = w ? follow(feed.data, w) : null;

  // Keep the stored estimate in step with the bus, so the next refresh still finds it.
  useEffect(() => {
    const cur = currentWait();
    if (cur && found !== null && Math.abs(found - cur.expectedAt) >= 15_000) setWait({ ...cur, expectedAt: found });
  }, [found]);

  const at = found ?? w?.expectedAt ?? 0;
  const phase = w ? waitPhase(at, w.minutes, now) : null;
  const line = w ? lineById.get(w.lineId) : undefined;
  const stop = w ? stopById.get(w.stopId) : undefined;

  useWakeLock(!!w && phase !== "gone");

  useEffect(() => {
    const cur = currentWait();
    if (cur && phase === "go" && !cur.warned) {
      setWait({ ...cur, warned: true });
      const m = minutesUntil(new Date(at).toISOString(), now);
      alertNow(
        `El ${line?.code ?? "autobús"} llega en ${m} min`,
        `Sal hacia ${stop?.name ?? "la parada"}${cur.headsign ? `, dirección ${cur.headsign}` : ""}.`,
        "wait",
      );
    }
  }, [phase, at, now, line, stop]);

  // Gone past the stop: the band says so for a minute, then goes.
  useEffect(() => {
    if (phase !== "gone") return;
    const id = setTimeout(endWait, 60_000);
    return () => clearTimeout(id);
  }, [phase]);

  if (!w || !phase) return null;
  return { w, phase, at, line, stopName: stop?.name ?? `parada ${w.stopId}` };
}

function Close({ label }: { label: string }) {
  return (
    <button type="button" onClick={endWait} aria-label={label} className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** The bus you are waiting for, on top of every screen until it comes. */
export function WaitBanner() {
  const s = useWaitState();
  const { now } = useTransit();
  if (!s) return null;
  const { w, phase, at, line, stopName } = s;
  const m = minutesUntil(new Date(at).toISOString(), now);
  const code = line?.code ?? w.lineId;

  if (phase === "go") {
    return (
      <div role="alert" className="pointer-events-auto flex items-start gap-3 rounded-[22px] bg-live px-4 py-3 text-on-live shadow-lg">
        <span className="min-w-0 flex-1">
          <span className="brand-title block text-[20px] leading-tight">
            {m <= 0 ? `El ${code} está llegando` : `Sal ya: el ${code} llega en ${m} min`}
          </span>
          <span className="block text-[14px]">
            A {stopName}
            {w.headsign ? `, hacia ${w.headsign}` : ""}.
          </span>
        </span>
        <Close label="Terminar el aviso" />
      </div>
    );
  }
  if (phase === "gone") {
    return (
      <div role="status" className="glass-strong pointer-events-auto flex items-start gap-3 rounded-[22px] px-4 py-3 shadow-lg">
        <span className="min-w-0 flex-1 text-[14px] font-semibold">El {code} ya ha pasado por {stopName}</span>
        <Close label="Cerrar" />
      </div>
    );
  }
  return (
    <div role="status" className="glass-strong pointer-events-auto flex items-start gap-3 rounded-[22px] px-4 py-3 shadow-lg">
      <Link href={stopHref(w.stopId)} className="flex min-w-0 flex-1 items-start gap-2.5 text-left">
        {line && <LineBadge line={line} size={13} />}
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-ink">
            Llega en {m} min
            <span className="font-normal text-ink-2"> · te aviso a {w.minutes} min</span>
          </span>
          <span className="block truncate text-[13px] text-ink-2">
            {stopName}
            {w.headsign ? `, hacia ${w.headsign}` : ""}
            {w.scheduled ? " · según horario" : ""}
          </span>
          <span className="block text-[12px] text-ink-3">Deja la app abierta: te aviso con vibración y sonido.</span>
        </span>
      </Link>
      <Close label="Quitar el aviso" />
    </div>
  );
}
