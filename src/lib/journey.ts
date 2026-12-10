import type { BusLine, BusStop, BusVehicle, DirectionId, StopArrival } from "./domain";
import { AVG_KMH, alongStops, upcomingStops } from "./trip";

/**
 * "A qué hora llego": a saved journey from one stop to another on a single bus. Only direct trips:
 * with a change the estimate would chain two buses and the wait between them, and stop being
 * trustworthy. The arrival time comes from the bus itself when the app can see it on the map
 * (its stops ahead, already calibrated), else from the departure plus the way between both stops
 * at the average city speed.
 */

export interface SavedJourney {
  id: string;
  /** "Casa → Trabajo" by default; the person can rename it. */
  name: string;
  from: string;
  to: string;
}

export interface DirectLink {
  lineId: string;
  direction: DirectionId;
  /** Stops travelled (destination minus origin, along that direction). */
  stops: number;
  /** Metres along the route between both stops. */
  metres: number;
}

/** Lines that go from one stop to the other without changing, in the right direction. */
export function directLinks(lines: BusLine[], stopById: Map<string, BusStop>, from: string, to: string): DirectLink[] {
  if (from === to) return [];
  const out: DirectLink[] = [];
  for (const line of lines) {
    for (const dir of line.directions) {
      const i = dir.stopIds.indexOf(from);
      if (i < 0) continue;
      const j = dir.stopIds.indexOf(to, i + 1);
      if (j < 0) continue;
      const a = stopById.get(from);
      const b = stopById.get(to);
      let metres = 0;
      if (a && b && dir.shape.length > 1) {
        const path = dir.stopIds.slice(i, j + 1).map((id) => stopById.get(id)).filter((s): s is BusStop => !!s);
        const along = alongStops(dir.shape as [number, number][], path);
        metres = Math.max(0, along[along.length - 1] - along[0]);
      }
      out.push({ lineId: line.id, direction: dir.id, stops: j - i, metres });
    }
  }
  // Fewest stops first: the obvious line comes first when two serve the same trip.
  return out.sort((x, y) => x.stops - y.stops);
}

/** Stops you can reach from this one without changing (for picking a destination). */
export function reachableFrom(lines: BusLine[], from: string): Set<string> {
  const out = new Set<string>();
  for (const line of lines)
    for (const dir of line.directions) {
      const i = dir.stopIds.indexOf(from);
      if (i >= 0) for (const id of dir.stopIds.slice(i + 1)) out.add(id);
    }
  out.delete(from);
  return out;
}

export interface JourneyOption {
  arrival: StopArrival;
  link: DirectLink;
  /** When the bus leaves your stop (ms). */
  departAt: number;
  /** When you get to your destination (ms). */
  arriveAt: number;
  /** From the bus on the map (its own stops ahead) or from distance at average speed. */
  source: "bus" | "distance";
}

const M_PER_MIN = (AVG_KMH * 1000) / 60;

/**
 * The next buses that make the trip, each with its arrival at the destination. The bus at the
 * origin stop is matched to one on the map by line, direction and time (the stop feed and the map
 * name buses differently).
 */
export function journeyOptions(
  arrivals: StopArrival[],
  links: DirectLink[],
  vehicles: BusVehicle[],
  lineById: Map<string, BusLine>,
  stopById: Map<string, BusStop>,
  to: string,
  now: number,
  bias: (minutesAhead: number) => number = () => 0,
): JourneyOption[] {
  const out: JourneyOption[] = [];
  const used = new Set<string>();
  for (const a of arrivals) {
    if (a.cancelled) continue;
    const link = links.find((l) => l.lineId === a.lineId && (!a.direction || l.direction === a.direction));
    if (!link) continue;
    const departAt = Date.parse(a.expectedAt);
    if (!Number.isFinite(departAt) || departAt < now - 30_000) continue;
    let arriveAt: number | null = null;
    if (a.kind === "live") {
      for (const v of vehicles) {
        if (used.has(v.id) || v.lineId !== a.lineId || v.direction !== link.direction) continue;
        const up = upcomingStops(v, lineById.get(v.lineId), stopById, now, bias);
        const atFrom = up.find((u) => u.stop.id === a.stopId);
        const atTo = up.find((u) => u.stop.id === to);
        if (atFrom && atTo && Math.abs(atFrom.at - departAt) < 3 * 60_000) {
          // Keep the official departure and add the bus's own estimate of the way in between.
          arriveAt = departAt + Math.max(0, atTo.at - atFrom.at);
          used.add(v.id);
          break;
        }
      }
    }
    const source: JourneyOption["source"] = arriveAt !== null ? "bus" : "distance";
    if (arriveAt === null) {
      const minutes = link.metres / M_PER_MIN;
      const ahead = (departAt - now) / 60_000 + minutes;
      arriveAt = departAt + minutes * 60_000 + bias(ahead) * 1000 - bias((departAt - now) / 60_000) * 1000;
    }
    out.push({ arrival: a, link, departAt, arriveAt, source });
  }
  return out.sort((x, y) => x.arriveAt - y.arriveAt).slice(0, 3);
}

function walkM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const kx = 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot((a.lon - b.lon) * kx, (a.lat - b.lat) * 110_540);
}

export interface ResolvedJourney {
  from: string;
  to: string;
  /** Metres from the stop you asked for to the one actually used (0 when it is the same). */
  walkFrom: number;
  walkTo: number;
}

/**
 * The way back usually stops on the other side of the street (another stop id), so a journey
 * reversed as-is often has no direct bus. When that happens, look for the nearest pair of stops
 * (each within 300 m of the asked ones) joined by a direct bus, fewest metres walked first.
 */
export function resolveJourney(
  lines: BusLine[],
  stops: BusStop[],
  stopById: Map<string, BusStop>,
  from: string,
  to: string,
  radius = 300,
): ResolvedJourney | null {
  if (directLinks(lines, stopById, from, to).length > 0) return { from, to, walkFrom: 0, walkTo: 0 };
  const a = stopById.get(from);
  const b = stopById.get(to);
  if (!a || !b) return null;
  const near = (p: BusStop) =>
    stops
      .map((s) => ({ s, d: walkM(p, s) }))
      .filter((x) => x.d <= radius)
      .sort((x, y) => x.d - y.d)
      .slice(0, 8);
  let best: ResolvedJourney | null = null;
  for (const o of near(a))
    for (const t of near(b)) {
      if (o.s.id === t.s.id) continue;
      const walked = o.d + t.d;
      if (best && walked >= best.walkFrom + best.walkTo) continue;
      if (directLinks(lines, stopById, o.s.id, t.s.id).length > 0)
        best = { from: o.s.id, to: t.s.id, walkFrom: Math.round(o.d), walkTo: Math.round(t.d) };
    }
  return best;
}
