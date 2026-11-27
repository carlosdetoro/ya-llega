"use client";

import { useSyncExternalStore } from "react";
import type { DirectionId } from "@/lib/domain";
import { primeAlerts } from "./alerts";

/**
 * "Avísame cuando falten X min": you are at home or in a bar, the bus is 14 minutes away, and you
 * want to be told when it is 5 minutes away. One wait at a time, kept for this tab (sessionStorage),
 * like the trip.
 */
export interface Wait {
  stopId: string;
  lineId: string;
  direction: DirectionId | null;
  headsign: string | null;
  /** Warn when the bus is this many minutes away. */
  minutes: number;
  /** The bus being followed: its estimate when the wait was set, updated as the estimate moves. */
  expectedAt: number;
  /** Timetable fill-in rather than a located bus. */
  scheduled: boolean;
  setAt: number;
  warned: boolean;
}

const KEY = "logrono-bus:wait:v1";
let wait: Wait | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = sessionStorage.getItem(KEY);
    const w = raw ? (JSON.parse(raw) as Wait) : null;
    // A bus that should have come long ago is not worth waiting for.
    wait = w && Date.now() - w.expectedAt < 10 * 60_000 ? w : null;
  } catch {
    wait = null;
  }
}

export function setWait(next: Wait | null) {
  wait = next;
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  for (const l of listeners) l();
}

/** The shared wait, read outside React (the band is mounted twice; the alert must fire once). */
export function currentWait(): Wait | null {
  load();
  return wait;
}

export function useWait(): Wait | null {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => wait,
    () => null,
  );
}

export function startWait(w: Omit<Wait, "setAt" | "warned">) {
  setWait({ ...w, setAt: Date.now(), warned: false });
  primeAlerts();
}

export function endWait() {
  setWait(null);
}

/** Same line and direction at the same stop: the row the wait belongs to. */
export function sameRow(w: Wait | null, stopId: string, lineId: string, direction: DirectionId | null) {
  return !!w && w.stopId === stopId && w.lineId === lineId && w.direction === direction;
}
