import type { BusStop, DirectionTimetable, LineDirection, StopArrival } from "./domain";
import { clockToMinutes } from "./time";

/**
 * When does the last bus of the day pass this stop?
 *
 * The API gives today's departures from the first stop of each direction, not passing times at
 * every stop. So: last departure + how long the bus takes to reach this stop. That travel time is
 * learnt from today's arrivals at the stop (each scheduled arrival is some departure plus the
 * travel time); with no arrivals to learn from, it falls back to distance along the route at
 * average city-bus speed.
 */

/** Average speed of an urban bus including stops, used only as a first guess. */
const AVG_KMH = 14;

function metres(a: [number, number], b: [number, number]): number {
  const kx = 111_320 * Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110_540);
}

/** Distance along the route from the first stop to the point of the shape closest to `stop`. */
export function metresAlong(shape: [number, number][], stop: { lat: number; lon: number }): number {
  const p: [number, number] = [stop.lon, stop.lat];
  let best = Infinity;
  let bestAlong = 0;
  let along = 0;
  for (let i = 0; i < shape.length; i++) {
    const d = metres(shape[i], p);
    if (d < best) {
      best = d;
      bestAlong = along;
    }
    if (i + 1 < shape.length) along += metres(shape[i], shape[i + 1]);
  }
  return bestAlong;
}

/** First guess of minutes from the first stop to this one. */
export function guessTravelMinutes(dir: LineDirection, stop: BusStop): number {
  return metresAlong(dir.shape as [number, number][], stop) / ((AVG_KMH * 1000) / 60);
}

/** Minutes since local midnight for an instant, on the same frame as the timetable (24:xx after midnight). */
export function localMinutes(iso: string, nowMin: number, toLocal: (iso: string) => number): number {
  const m = toLocal(iso);
  // A time just after midnight belongs to tonight's service, not this morning's.
  return m < nowMin - 12 * 60 ? m + 24 * 60 : m;
}

/**
 * Travel time learnt from the arrivals: for each scheduled time at the stop, the departure that
 * best explains it given the first guess. Median of those, or the guess if nothing fits.
 */
export function learnTravelMinutes(
  departures: number[],
  scheduledAtStop: number[],
  guess: number,
): { minutes: number; learnt: boolean } {
  const offsets: number[] = [];
  for (const s of scheduledAtStop) {
    let bestOffset: number | null = null;
    for (const d of departures) {
      const off = s - d;
      if (off < 0 || off > 120) continue;
      if (bestOffset === null || Math.abs(off - guess) < Math.abs(bestOffset - guess)) bestOffset = off;
    }
    if (bestOffset !== null) offsets.push(bestOffset);
  }
  if (offsets.length === 0) return { minutes: guess, learnt: false };
  offsets.sort((a, b) => a - b);
  return { minutes: offsets[Math.floor(offsets.length / 2)], learnt: true };
}

export interface LastBus {
  /** Minutes since local midnight (may pass 24:00). */
  at: number;
  /** True when the travel time came from today's arrivals rather than the distance guess. */
  learnt: boolean;
}

export function lastBusAtStop(
  timetable: DirectionTimetable,
  dir: LineDirection,
  stop: BusStop,
  arrivals: StopArrival[],
  nowMin: number,
  toLocal: (iso: string) => number,
): LastBus | null {
  const deps = timetable.departures.map(clockToMinutes);
  if (deps.length === 0) return null;
  const guess = guessTravelMinutes(dir, stop);
  const sched = arrivals.map((a) => localMinutes(a.scheduledAt, nowMin, toLocal));
  const { minutes, learnt } = learnTravelMinutes(deps, sched, guess);
  return { at: Math.max(...deps) + Math.round(minutes), learnt };
}

/** First bus of a service day at this stop: first departure + travel time (distance guess). */
export function firstBusAtStop(timetable: DirectionTimetable, dir: LineDirection, stop: BusStop): number | null {
  const deps = timetable.departures.map(clockToMinutes);
  if (deps.length === 0) return null;
  return Math.min(...deps) + Math.round(guessTravelMinutes(dir, stop));
}
