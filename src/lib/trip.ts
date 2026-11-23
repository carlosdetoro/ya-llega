import type { BusLine, BusStop, BusVehicle, LineDirection, StopArrivals } from "./domain";

/**
 * Riding a bus: its next stops with an estimated time, and the maths for "tell me when my stop
 * comes". Estimates start from the bus's own estimate for its next stop (field-tested to about
 * ±30 s) and add the rest of the way at an average city speed. For the stop where you get off, the
 * official prediction at that stop is used instead when one matches the bus.
 */

/** Average speed of a city bus including stops and lights (same prior as the last-bus guess). */
export const AVG_KMH = 14;
const M_PER_MIN = (AVG_KMH * 1000) / 60;

function metres(a: [number, number], b: [number, number]): number {
  const kx = 111_320 * Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110_540);
}

/**
 * Distance along the route to each stop, walking forward only: on loops the route passes the same
 * street twice, and "the nearest point of the shape" would jump to the wrong pass.
 */
export function alongStops(shape: [number, number][], points: { lat: number; lon: number }[]): number[] {
  const cum: number[] = [0];
  for (let i = 1; i < shape.length; i++) cum.push(cum[i - 1] + metres(shape[i - 1], shape[i]));
  const out: number[] = [];
  let from = 0;
  for (const p of points) {
    const q: [number, number] = [p.lon, p.lat];
    let best = Infinity;
    let bestI = from;
    // Look ahead a reasonable stretch (stops are a few hundred metres apart).
    for (let i = from; i < shape.length && cum[i] - cum[from] < 3000; i++) {
      const d = metres(shape[i], q);
      if (d < best) {
        best = d;
        bestI = i;
      }
    }
    out.push(cum[bestI]);
    from = bestI;
  }
  return out;
}

export interface UpcomingStop {
  stop: BusStop;
  /** Estimated arrival (ms). */
  at: number;
  /** Stops from the bus's next one (0 = the next stop). */
  index: number;
}

/** The stops still ahead of this bus, with estimated times. Empty if it is off route or unknown. */
export function upcomingStops(
  v: BusVehicle,
  line: BusLine | undefined,
  stopById: Map<string, BusStop>,
  now: number,
  bias: (minutesAhead: number) => number = () => 0,
): UpcomingStop[] {
  if (!line || v.offRoute || !v.nextStopId) return [];
  const dir: LineDirection | undefined = line.directions.find((d) => d.id === v.direction);
  if (!dir) return [];
  const start = dir.stopIds.indexOf(v.nextStopId);
  if (start < 0) return [];
  const stops = dir.stopIds.slice(start).map((id) => stopById.get(id)).filter((s): s is BusStop => !!s);
  if (stops.length === 0) return [];
  const along = alongStops(dir.shape as [number, number][], [{ lat: v.lat, lon: v.lon }, ...stops]);
  const busAt = along[0];
  // Time at the next stop: the bus's own estimate when it has one, else distance at average speed.
  const own = v.nextStopExpectedAt ? Date.parse(v.nextStopExpectedAt) : NaN;
  const t0 = Number.isFinite(own) && own > now - 60_000 ? Math.max(own, now) : now + (Math.max(0, along[1] - busAt) / M_PER_MIN) * 60_000;
  return stops.map((stop, i) => {
    const raw = t0 + (Math.max(0, along[i + 1] - along[1]) / M_PER_MIN) * 60_000;
    const shift = i === 0 ? 0 : bias((raw - now) / 60_000) * 1000;
    return { stop, at: raw + shift, index: i };
  });
}

/**
 * The official prediction at the stop for this bus: same line and direction, the live arrival
 * nearest to our own estimate (within 6 minutes). The stop feed names buses by fleet number and
 * the positions by GPS unit, so they cannot be matched by id.
 */
export function officialAt(feed: StopArrivals | null | undefined, v: BusVehicle, estimate: number): number | null {
  if (!feed) return null;
  let best: number | null = null;
  for (const a of feed.arrivals) {
    if (a.kind !== "live" || a.cancelled || a.lineId !== v.lineId) continue;
    if (v.direction && a.direction && a.direction !== v.direction) continue;
    const t = Date.parse(a.expectedAt);
    if (Math.abs(t - estimate) > 6 * 60_000) continue;
    if (best === null || Math.abs(t - estimate) < Math.abs(best - estimate)) best = t;
  }
  return best;
}

export type TripPhase = "riding" | "next" | "arrived" | "lost";

/** Where the trip stands: still riding, your stop is next (time to get ready), arrived, or the bus was lost. */
export function tripPhase(stopsLeft: number | null, eta: number | null, now: number, lostFor: number): TripPhase {
  if (lostFor > 3 * 60_000) return "lost";
  if (stopsLeft === null) return "arrived";
  if (stopsLeft === 0 || (eta !== null && eta - now < 90_000)) return "next";
  return "riding";
}
