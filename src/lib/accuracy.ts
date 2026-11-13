import type { StopArrivals } from "./domain";
import { asset } from "./routes";

/**
 * The last measurement of how right the app is (public/accuracy.json, written by
 * scripts/measure-accuracy.ts), and the correction that comes from it.
 */
export interface AccuracyBucket {
  horizon: string;
  samples: number;
  medianAbsSeconds: number;
  p90AbsSeconds: number;
  withinOneMinutePct: number;
  biasSeconds: number;
  /** After the correction below, when the script measured it. */
  correctedWithinOneMinutePct?: number;
}
export interface Accuracy {
  measuredFrom: string;
  measuredTo: string;
  minutes: number;
  stops: number;
  buses: number;
  passings: number;
  checkedPredictions: number;
  /** Present when several runs are summed (scheduled measurements). */
  runs?: { from: string; to: string }[];
  app: AccuracyBucket[];
  feed: AccuracyBucket[];
  coverage: { app: { passings: number; shownPct: number }; feed: { passings: number; shownPct: number } };
}

const RANGES: Record<string, [number, number]> = {
  "0–2 min": [0, 2],
  "2–5 min": [2, 5],
  "5–10 min": [5, 10],
  "10–20 min": [10, 20],
};

let pending: Promise<Accuracy | null> | null = null;

export function loadAccuracy(): Promise<Accuracy | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  pending ??= fetch(asset("/accuracy.json"), { cache: "no-cache" })
    .then((r) => (r.ok ? (r.json() as Promise<Accuracy>) : null))
    .catch(() => null);
  return pending;
}

/**
 * Seconds to add to a live prediction at this horizon. Only when the measurement is solid (30+
 * samples), the error leans clearly one way (30 s or more) and correcting improved the hit rate
 * by at least 5 points when it was measured.
 */
export function biasFor(acc: Accuracy | null, minutesAhead: number): number {
  if (!acc) return 0;
  const b = acc.app.find((x) => {
    const r = RANGES[x.horizon];
    return r && minutesAhead >= r[0] && minutesAhead < r[1];
  });
  if (!b || b.samples < 30 || Math.abs(b.biasSeconds) < 30) return 0;
  if (b.correctedWithinOneMinutePct === undefined || b.correctedWithinOneMinutePct < b.withinOneMinutePct + 5) return 0;
  return b.biasSeconds;
}

/** Live arrivals shifted by the measured bias; timetable times are left alone. */
export function correctArrivals(list: StopArrivals, acc: Accuracy | null, now: number): StopArrivals {
  if (!acc) return list;
  const arrivals = list.arrivals.map((a) => {
    if (a.kind !== "live") return a;
    const t = Date.parse(a.expectedAt);
    const shift = biasFor(acc, (t - now) / 60_000);
    return shift ? { ...a, expectedAt: new Date(t + shift * 1000).toISOString() } : a;
  });
  arrivals.sort((x, y) => Date.parse(x.expectedAt) - Date.parse(y.expectedAt));
  return { ...list, arrivals };
}

/** Typical error to quote next to live times: median at 2–5 minutes ahead, in whole minutes (min. 1). */
export function headlineError(acc: Accuracy | null): number | null {
  const b = acc?.app.find((x) => x.horizon === "2–5 min");
  if (!b || b.samples < 30) return null;
  return Math.max(1, Math.round(b.medianAbsSeconds / 60));
}
