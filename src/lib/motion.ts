/**
 * Moves buses along their route between GPS fixes.
 *
 * The municipal feed refreshes every ~10 s and each fix is already ~4 s old, so a bus drawn at its
 * last fix trails the real one by ~40 m on average. Here each bus advances along its own route
 * geometry at the speed measured between its last two fixes. Guard rails keep the estimate honest:
 * it never passes the next stop on the route (buses stop there), never runs more than
 * MAX_EXTRAPOLATION_S beyond the fix, and a bus that is stopped, stale, off route or without a
 * known direction is not moved at all. When a new fix arrives the drawn bus glides to it.
 */
import type { BusLine, BusStop, BusVehicle, DirectionId, LngLat } from "./domain";

export const MAX_EXTRAPOLATION_S = 20;
const MAX_SPEED_MS = 14; // ~50 km/h, the urban limit
const BLEND_MS = 1500;

interface RouteIndex {
  pts: { x: number; y: number }[];
  /** Cumulative metres at each vertex. */
  cum: number[];
  /** Metres along the route of each stop of the direction, by stop id. */
  stopAlong: Map<string, number>;
  origin: LngLat;
  kx: number;
  ky: number;
}

export function buildIndex(shape: LngLat[], stopIds: string[], stops: Map<string, BusStop>): RouteIndex | null {
  if (shape.length < 2) return null;
  const origin = shape[0];
  const kx = 111_320 * Math.cos((origin[1] * Math.PI) / 180);
  const ky = 110_540;
  const pts = shape.map(([lon, lat]) => ({ x: (lon - origin[0]) * kx, y: (lat - origin[1]) * ky }));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const index: RouteIndex = { pts, cum, stopAlong: new Map(), origin, kx, ky };
  // Stops are visited in order, so each is searched for after the previous one.
  let from = 0;
  for (const id of stopIds) {
    const s = stops.get(id);
    if (!s) continue;
    const p = project(index, s.lon, s.lat, { after: from }, 40);
    if (p) {
      index.stopAlong.set(id, p.along);
      from = p.along;
    }
  }
  return index;
}

/**
 * Point of the route matching (lon, lat). A route can use the same street twice (a loop at a
 * terminus, a stretch shared by both ways), so the match is constrained to a window:
 * `after` = not behind this many metres (buses move forward), `before` = not past this point
 * (the bus has not reached its next stop yet). Within the window the closest match wins.
 */
export function project(
  r: RouteIndex,
  lon: number,
  lat: number,
  window: { after?: number; before?: number } = {},
  tolerance = 30,
) {
  const px = (lon - r.origin[0]) * r.kx;
  const py = (lat - r.origin[1]) * r.ky;
  const lo = window.after ?? -Infinity;
  const hi = window.before ?? Infinity;
  let best: { d: number; along: number } | null = null;
  let bestAny: { d: number; along: number } | null = null;
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1];
    const b = r.pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const segLen = r.cum[i] - r.cum[i - 1];
    // Clamp the foot of the perpendicular to the allowed window inside this segment.
    let t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
    const tLo = segLen > 0 ? (lo - r.cum[i - 1]) / segLen : 0;
    const tHi = segLen > 0 ? (hi - r.cum[i - 1]) / segLen : 1;
    const any = Math.max(0, Math.min(1, t));
    const dAny = Math.hypot(px - a.x - any * dx, py - a.y - any * dy);
    if (!bestAny || dAny < bestAny.d) bestAny = { d: dAny, along: r.cum[i - 1] + any * segLen };
    if (tHi < 0 || tLo > 1) continue;
    t = Math.max(0, tLo, Math.min(1, tHi, t));
    const d = Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
    if (!best || d < best.d) best = { d, along: r.cum[i - 1] + t * segLen };
  }
  if (best && best.d <= tolerance) return best;
  // Nothing fits the window: trust the geometry alone if it is a clean match.
  return bestAny && bestAny.d <= tolerance ? bestAny : null;
}

/** Point and heading (degrees from north) at `along` metres. */
export function pointAt(r: RouteIndex, along: number): { lngLat: LngLat; bearing: number } {
  const total = r.cum.at(-1) ?? 0;
  const s = Math.max(0, Math.min(total, along));
  let lo = 1;
  let hi = r.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (r.cum[mid] < s) lo = mid + 1;
    else hi = mid;
  }
  const a = r.pts[lo - 1];
  const b = r.pts[lo];
  const seg = r.cum[lo] - r.cum[lo - 1] || 1;
  const t = (s - r.cum[lo - 1]) / seg;
  const x = a.x + t * (b.x - a.x);
  const y = a.y + t * (b.y - a.y);
  const bearing = ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360;
  return { lngLat: [r.origin[0] + x / r.kx, r.origin[1] + y / r.ky], bearing };
}

interface Track {
  key: string; // line|direction
  along: number; // metres along at the fix
  fixAt: number; // ms, GPS time of the fix
  receivedAt: number; // ms, client clock when it arrived
  ageAtReceipt: number; // ms, how old the fix already was when it arrived
  speed: number; // m/s
  cap: number; // never draw beyond this (the next stop)
  moving: boolean;
  /** Where the bus was drawn when this fix arrived, to glide from there. */
  from: { along: number; at: number } | null;
}

export interface Drawn {
  lngLat: LngLat;
  bearing: number | null;
  /** True when the drawn point is an estimate ahead of the last fix. */
  estimated: boolean;
}

export class MotionModel {
  private indexes = new Map<string, RouteIndex | null>();
  private tracks = new Map<string, Track>();
  private lines: Map<string, BusLine>;
  private stops: Map<string, BusStop>;

  constructor(lines: BusLine[], stops: BusStop[]) {
    this.lines = new Map(lines.map((l) => [l.id, l]));
    this.stops = new Map(stops.map((s) => [s.id, s]));
  }

  private index(lineId: string, dir: DirectionId): RouteIndex | null {
    const key = `${lineId}|${dir}`;
    if (!this.indexes.has(key)) {
      const d = this.lines.get(lineId)?.directions.find((x) => x.id === dir);
      this.indexes.set(key, d ? buildIndex(d.shape, d.stopIds, this.stops) : null);
    }
    return this.indexes.get(key) ?? null;
  }

  /**
   * Feed a new snapshot. `serverTime` is when the server read the feed (its clock matches the GPS
   * clock far better than the phone's), `receivedAt` the client clock on arrival.
   */
  update(vehicles: BusVehicle[], serverTime: number, receivedAt: number) {
    const seen = new Set<string>();
    for (const v of vehicles) {
      seen.add(v.id);
      const prev = this.tracks.get(v.id);
      const fixAt = Date.parse(v.recordedAt);
      if (!v.direction || v.offRoute || v.state !== "live") {
        this.tracks.delete(v.id);
        continue;
      }
      const r = this.index(v.lineId, v.direction);
      if (!r) {
        this.tracks.delete(v.id);
        continue;
      }
      const key = `${v.lineId}|${v.direction}`;
      const sameTrip = prev && prev.key === key;
      if (sameTrip && prev.fixAt === fixAt) continue; // nothing new for this bus
      const nextStopAlong = v.nextStopId ? r.stopAlong.get(v.nextStopId) : undefined;
      // The bus is behind its next stop, and (on the same trip) not behind where it was.
      const p = project(r, v.lon, v.lat, {
        after: sameTrip ? prev.along - 30 : undefined,
        before: nextStopAlong !== undefined ? nextStopAlong + 10 : undefined,
      });
      if (!p) {
        this.tracks.delete(v.id);
        continue;
      }
      // Speed along the route between the last two fixes. Field test (2 Nov 2026, 514 fixes):
      // this, capped at the next stop on the route, cut the gap to the bus's real position from
      // 36 m to 23 m on average. Smoothing it, or trusting the feed's own next stop (it lags the
      // position), did worse, so neither is used.
      let speed = 0;
      if (sameTrip && fixAt > prev.fixAt) {
        const ds = p.along - prev.along;
        // A big jump backwards is a new trip or a bad fix: start again.
        if (ds > -40) speed = Math.max(0, Math.min(MAX_SPEED_MS, ds / ((fixAt - prev.fixAt) / 1000)));
      }
      // Buses stop at stops: never draw one past the next stop along its route.
      let cap = r.cum.at(-1) ?? p.along;
      for (const a of r.stopAlong.values()) if (a > p.along + 15 && a < cap) cap = a;
      const moving = speed > 0 && cap > p.along;
      const drawnNow = prev && sameTrip ? this.alongAt(prev, performance.now()) : null;
      this.tracks.set(v.id, {
        key,
        along: p.along,
        fixAt,
        receivedAt,
        ageAtReceipt: Math.max(0, serverTime - fixAt),
        speed,
        cap: moving ? cap : p.along,
        moving,
        // Glide only over short gaps; a large correction is shown as is.
        from: drawnNow !== null && Math.abs(drawnNow - p.along) < 250 ? { along: drawnNow, at: receivedAt } : null,
      });
    }
    for (const id of this.tracks.keys()) if (!seen.has(id)) this.tracks.delete(id);
  }

  private alongAt(t: Track, now: number): number {
    let target = t.along;
    if (t.moving) {
      const elapsed = Math.min(MAX_EXTRAPOLATION_S, (t.ageAtReceipt + (now - t.receivedAt)) / 1000);
      target = Math.min(t.cap, t.along + t.speed * Math.max(0, elapsed));
    }
    if (t.from) {
      const k = Math.min(1, (now - t.from.at) / BLEND_MS);
      const ease = 1 - (1 - k) ** 3;
      return t.from.along + (target - t.from.along) * ease;
    }
    return target;
  }

  /** Where to draw this bus at `now` (performance.now()), or null to draw it at its raw fix. */
  draw(v: BusVehicle, now: number): Drawn | null {
    const t = this.tracks.get(v.id);
    if (!t || !v.direction) return null;
    const r = this.index(v.lineId, v.direction);
    if (!r) return null;
    const along = this.alongAt(t, now);
    const { lngLat, bearing } = pointAt(r, along);
    return { lngLat, bearing, estimated: Math.abs(along - t.along) > 1 };
  }

  /** True while any bus is still gliding or advancing, so the animation loop can sleep otherwise. */
  isAnimating(now: number): boolean {
    for (const t of this.tracks.values()) {
      if (t.from && now - t.from.at < BLEND_MS) return true;
      if (t.moving && (t.ageAtReceipt + (now - t.receivedAt)) / 1000 < MAX_EXTRAPOLATION_S) {
        if (t.along + t.speed * ((t.ageAtReceipt + (now - t.receivedAt)) / 1000) < t.cap) return true;
      }
    }
    return false;
  }
}
