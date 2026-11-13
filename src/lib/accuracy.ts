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
 * samples), the error leans clearly one way (30 s or more) and correcting actually improved the
 * hit rate when it was measured.
 */
export function biasFor(acc: Accuracy | null, minutesAhead: number): number {
  if (!acc) return 0;
  const b = acc.app.find((x) => {
    const r = RANGES[x.horizon];
    return r && minutesAhead >= r[0] && minutesAhead < r[1];
  });
  if (!b || b.samples < 30 || Math.abs(b.biasSeconds) < 30) return 0;
  if (b.correctedWithinOneMinutePct === undefined || b.correctedWithinOneMinutePct <= b.withinOneMinutePct) return 0;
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

/** Hit rate to quote next to live times: the 2–5 min horizon, after correction if any. */
export function headlineRate(acc: Accuracy | null): number | null {
  const b = acc?.app.find((x) => x.horizon === "2–5 min");
  if (!b || b.samples < 30) return null;
  return biasFor(acc, 3) && b.correctedWithinOneMinutePct !== undefined ? b.correctedWithinOneMinutePct : b.withinOneMinutePct;
}
