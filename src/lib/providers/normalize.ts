/**
 * Turns raw payloads of the city bus API (transporteurbano.logrono.es/api) into the domain
 * model. The API is undocumented, so every field is read defensively. Shared by the live and the
 * demo providers: the demo replays real recorded responses through the same code.
 */
import { lineColour } from "../colour";
import type {
  BusLine,
  BusStop,
  BusVehicle,
  DirectionId,
  DirectionTimetable,
  LineDirection,
  LineTimetable,
  LngLat,
  Network,
  StopArrival,
  StopArrivals,
  VehicleSnapshot,
} from "../domain";
import { serviceDate } from "../time";
import { UpstreamError } from "./types";

/** Positions older than this are shown as STALE. */
export const STALE_AFTER_S = 120;
/** Positions older than this are not shown at all (the API keeps ghosts from months ago). */
export const DISCARD_AFTER_S = 30 * 60;
/** Further than this from its own route, a bus is flagged as off route. */
export const OFF_ROUTE_M = 150;

const madridParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Madrid",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Offset of Europe/Madrid from UTC at `ms`, in ms (+1 h in winter, +2 h in summer). */
function madridOffset(ms: number): number {
  const p = Object.fromEntries(madridParts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}

/**
 * The vehicle feed writes `nextStop*ArrivalTime` as Logroño wall-clock time but labels it UTC
 * ("19:46:59Z" means 19:46:59 in Logroño). Read the digits as local time and return real UTC.
 */
export function madridWallClockToIso(labelled: string): string | null {
  const m = labelled.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  let real = asUtc - madridOffset(asUtc);
  real = asUtc - madridOffset(real); // settle DST changeover hours
  return new Date(real).toISOString();
}

/** Metres from point p to the polyline, using a local flat projection (fine at city scale). */
function distanceToShape(lon: number, lat: number, shape: LngLat[]): number {
  const kx = 111_320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110_540;
  let best = Infinity;
  for (let i = 1; i < shape.length; i++) {
    const ax = (shape[i - 1][0] - lon) * kx;
    const ay = (shape[i - 1][1] - lat) * ky;
    const bx = (shape[i][0] - lon) * kx;
    const by = (shape[i][1] - lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function result(payload: unknown, key: string): unknown[] {
  if (!isObj(payload) || !isObj(payload.result)) throw new UpstreamError("Respuesta sin `result`");
  const list = payload.result[key];
  if (!Array.isArray(list)) throw new UpstreamError(`Respuesta sin \`result.${key}\``);
  return list;
}

/** Ids arrive as 21, "21" or "0021": all become "21". */
export function id(v: unknown): string {
  if (typeof v === "number") return String(v);
  if (typeof v === "string") {
    const t = v.trim();
    return /^\d+$/.test(t) ? String(Number(t)) : t;
  }
  return "";
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** 5 decimals ≈ 1 m: plenty for a street map, and a third less to download on a phone. */
const coord = (v: number) => Math.round(v * 1e5) / 1e5;
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

const SMALL_WORDS = new Set(["de", "del", "la", "las", "el", "los", "y"]);

/** "HOSPITAL SAN PEDRO" → "Hospital San Pedro". */
export function titleCase(s: string): string {
  return s
    .toLocaleLowerCase("es")
    .split(/(\s+)/)
    .map((w, i) =>
      i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toLocaleUpperCase("es") + w.slice(1),
    )
    .join("");
}

const DIRECTION_KEYS: Record<DirectionId, "asc" | "desc"> = { ida: "asc", vuelta: "desc" };

export function direction(v: unknown): DirectionId | null {
  const s = str(v).toLowerCase();
  return s === "ida" ? "ida" : s === "vuelta" ? "vuelta" : null;
}

export function normaliseNetwork(linesPayload: unknown, stopsPayload: unknown): Network {
  const stops: BusStop[] = [];
  for (const raw of result(stopsPayload, "stops")) {
    if (!isObj(raw)) continue;
    const lat = num(raw.lat);
    const lon = num(raw.lng);
    if (lat === null || lon === null) continue;
    stops.push({
      id: id(raw.id),
      name: str(raw.name),
      lat,
      lon,
      lineIds: Array.isArray(raw.lines) ? raw.lines.map(id).filter(Boolean) : [],
    });
  }

  const lines: BusLine[] = [];
  for (const raw of result(linesPayload, "lines")) {
    if (!isObj(raw)) continue;
    // Known misspelling in the operator's line names.
    const full = str(raw.name).replace(/PRADOVIEJOO/i, "PRADOVIEJO");
    const dash = full.indexOf("-");
    const code = dash > 0 ? full.slice(0, dash) : id(raw.id);
    const termini = (dash > 0 ? full.slice(dash + 1) : full).split("-").map((t) => titleCase(t.trim()));
    const stopsObj = isObj(raw.stops) ? raw.stops : {};

    const directions: LineDirection[] = [];
    for (const dir of ["ida", "vuelta"] as DirectionId[]) {
      const list = stopsObj[DIRECTION_KEYS[dir]];
      if (!Array.isArray(list) || list.length === 0) continue;
      const stopIds: string[] = [];
      const shape: LngLat[] = [];
      for (const s of list) {
        if (!isObj(s)) continue;
        stopIds.push(id(s.id));
        const lat = num(s.lat);
        const lon = num(s.lng);
        if (lat !== null && lon !== null) shape.push([coord(lon), coord(lat)]);
        if (Array.isArray(s.onwardShape)) {
          for (const p of s.onwardShape) {
            if (!isObj(p)) continue;
            const plat = num(p.lat);
            const plon = num(p.lng);
            if (plat !== null && plon !== null) {
              const prev = shape.at(-1);
              const point: LngLat = [coord(plon), coord(plat)];
              // Drop repeated points: stops and shapes often share their first vertex.
              if (!prev || prev[0] !== point[0] || prev[1] !== point[1]) shape.push(point);
            }
          }
        }
      }
      const last = list.at(-1);
      directions.push({
        id: dir,
        headsign: isObj(last) ? str(last.name) : termini.at(-1) ?? "",
        stopIds,
        shape,
      });
    }

    lines.push({
      id: id(raw.id),
      code,
      name: termini.join(" – "),
      isNight: /^B\d/i.test(code),
      colour: lineColour(str(raw.color)),
      directions,
    });
  }

  // Day lines in numeric order, then night lines.
  lines.sort((a, b) => Number(a.isNight) - Number(b.isNight) || a.code.localeCompare(b.code, "es", { numeric: true }));
  return { lines, stops, fetchedAt: new Date().toISOString() };
}

export function normaliseVehicles(payload: unknown, network: Network, now = Date.now()): VehicleSnapshot {
  const lines = new Map(network.lines.map((l) => [l.id, l]));
  const vehicles: BusVehicle[] = [];
  let discarded = 0;
  for (const raw of result(payload, "activities")) {
    if (!isObj(raw)) continue;
    const lineId = id(raw.lineRef);
    const lat = num(raw.latitude);
    const lon = num(raw.longitude);
    const recordedAt = str(raw.locationRecordedAtTime);
    const age = (now - Date.parse(recordedAt)) / 1000;
    const line = lines.get(lineId);
    if (!line || lat === null || lon === null || !Number.isFinite(age) || age > DISCARD_AFTER_S) {
      discarded++;
      continue;
    }
    const nextStop = id(raw.nextStopRef);
    const recordedMs = Date.parse(recordedAt);
    // Keep an estimate only if it is plausible next to the position it came with.
    const plausible = (iso: string | null) => {
      if (!iso) return null;
      const d = (Date.parse(iso) - recordedMs) / 1000;
      return d > -180 && d < 3600 ? iso : null;
    };
    const offRoute = distanceToShape(lon, lat, line.directions.flatMap((d) => d.shape)) > OFF_ROUTE_M;
    vehicles.push({
      id: id(raw.vehicleRef) || id(raw.vehicleMonitoringRef),
      lineId,
      direction: direction(raw.directionRef),
      lat,
      lon,
      nextStopId: nextStop || null,
      nextStopExpectedAt: offRoute ? null : plausible(madridWallClockToIso(str(raw.nextStopExpectedArrivalTime))),
      nextStopScheduledAt: plausible(madridWallClockToIso(str(raw.nextStopAimedArrivalTime))),
      offRoute,
      recordedAt,
      delaySeconds: num(raw.delaySeconds) ?? 0,
      predictionInaccurate: raw.predictionInaccurate === true,
      state: age > STALE_AFTER_S ? "stale" : "live",
    });
  }
  return { vehicles, discarded, fetchedAt: new Date(now).toISOString() };
}

function arrivalTime(raw: Obj, kind: "aimed" | "expected"): string {
  return str(raw[`${kind}ArrivalTime`]) || str(raw[`${kind}DepartureTime`]);
}

/** Which way is this arrival going? Uses the stop's position on each direction, never guesses. */
function arrivalDirection(line: BusLine | undefined, stopId: string, order: number | null): DirectionId | null {
  if (!line) return null;
  const matches = line.directions.filter((d) => d.stopIds.includes(stopId));
  if (matches.length === 1) return matches[0].id;
  if (order !== null) {
    const byOrder = matches.filter((d) => d.stopIds[order - 1] === stopId);
    if (byOrder.length === 1) return byOrder[0].id;
  }
  return null;
}

export function normaliseArrivals(payload: unknown, network: Network, stopId: string): StopArrivals {
  const lines = new Map(network.lines.map((l) => [l.id, l]));
  const arrivals: StopArrival[] = [];
  for (const raw of result(payload, "arrivals")) {
    if (!isObj(raw)) continue;
    const scheduledAt = arrivalTime(raw, "aimed");
    const expectedAt = arrivalTime(raw, "expected") || scheduledAt;
    if (!scheduledAt) continue;
    const lineId = id(raw.lineRef);
    const line = lines.get(lineId);
    const dir = arrivalDirection(line, stopId, num(raw.order));
    const vehicleId = id(raw.vehicleRef) || null;
    arrivals.push({
      stopId,
      lineId,
      direction: dir,
      headsign: dir ? line?.directions.find((d) => d.id === dir)?.headsign ?? null : null,
      vehicleId,
      scheduledAt,
      expectedAt,
      delaySeconds: num(raw.delaySeconds) ?? 0,
      cancelled: raw.cancellation === true,
      predictionInaccurate: raw.predictionInaccurate === true,
      kind: vehicleId ? "live" : "scheduled",
    });
  }
  arrivals.sort((a, b) => Date.parse(a.expectedAt) - Date.parse(b.expectedAt));
  return { stopId, arrivals, fetchedAt: new Date().toISOString() };
}

const clock = (v: unknown): string | null => {
  const m = str(v).match(/^(\d{1,2}):(\d{2})$/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
};

export function normaliseTimetable(payload: unknown, network: Network, lineId: string, date?: string): LineTimetable {
  if (!isObj(payload) || !isObj(payload.result)) throw new UpstreamError("Horario sin `result`");
  const freqs = isObj(payload.result.frequenciesByDirection) ? payload.result.frequenciesByDirection : {};
  const passes = isObj(payload.result.passesByDirection) ? payload.result.passesByDirection : {};
  const line = network.lines.find((l) => l.id === lineId);
  const directions: DirectionTimetable[] = [];
  for (const key of new Set([...Object.keys(passes), ...Object.keys(freqs)])) {
    const dir = direction(key);
    if (!dir) continue;
    const bands = Array.isArray(freqs[key]) ? (freqs[key] as unknown[]) : [];
    const deps = Array.isArray(passes[key]) ? (passes[key] as unknown[]) : [];
    directions.push({
      direction: dir,
      headsign: line?.directions.find((d) => d.id === dir)?.headsign ?? key,
      departures: deps.map(clock).filter((c): c is string => c !== null),
      frequencies: bands.filter(isObj).flatMap((b) => {
        const first = clock(b.firstPass);
        const last = clock(b.lastPass);
        const every = num(b.intervalMinutes);
        if (!first || !last || every === null) return [];
        return [{ first, last, intervalMinutes: every, intervalMaxMinutes: num(b.intervalMinutesMax) }];
      }),
    });
  }
  directions.sort((a, b) => a.direction.localeCompare(b.direction));
  return { lineId, serviceDate: date ?? serviceDate(), directions, fetchedAt: new Date().toISOString() };
}

/**
 * The stop feed often leaves out the bus that is about to arrive (field test, 1 Nov 2026: 4 of 5
 * buses due within 90 s were missing; the list began with the following bus, 20–30 min later).
 * Vehicle positions do carry that bus and an estimate accurate to about ±30 s, so every live,
 * on-route bus heading to this stop is added unless the stop feed already lists it.
 */
export function mergeApproachingVehicles(
  arrivals: StopArrivals,
  vehicles: BusVehicle[],
  network: Network,
  now = Date.now(),
): StopArrivals {
  const lines = new Map(network.lines.map((l) => [l.id, l]));
  const extra: StopArrival[] = [];
  for (const v of vehicles) {
    if (v.nextStopId !== arrivals.stopId || !v.nextStopExpectedAt || v.offRoute || v.state !== "live") continue;
    const at = Date.parse(v.nextStopExpectedAt);
    if (at < now - 60_000) continue;
    const listed = arrivals.arrivals.some(
      (a) =>
        a.lineId === v.lineId &&
        a.kind === "live" &&
        (a.direction === null || v.direction === null || a.direction === v.direction) &&
        Math.abs(Date.parse(a.expectedAt) - at) < 120_000,
    );
    if (listed) continue;
    const line = lines.get(v.lineId);
    extra.push({
      stopId: arrivals.stopId,
      lineId: v.lineId,
      direction: v.direction,
      headsign: line?.directions.find((d) => d.id === v.direction)?.headsign ?? null,
      vehicleId: v.id,
      scheduledAt: v.nextStopScheduledAt ?? v.nextStopExpectedAt,
      expectedAt: v.nextStopExpectedAt,
      delaySeconds: v.delaySeconds,
      cancelled: false,
      predictionInaccurate: v.predictionInaccurate,
      kind: "live",
    });
  }
  const all = [...arrivals.arrivals, ...extra];
  // A timetabled entry that a tracked bus already covers is the same trip: keep only the live one.
  const live = all.filter((a) => a.kind === "live");
  const merged = all
    .filter(
      (a) =>
        a.kind === "live" ||
        !live.some(
          (l) =>
            l.lineId === a.lineId &&
            (l.direction === null || a.direction === null || l.direction === a.direction) &&
            Math.abs(Date.parse(l.scheduledAt) - Date.parse(a.scheduledAt)) < 4 * 60_000,
        ),
    )
    .sort((a, b) => Date.parse(a.expectedAt) - Date.parse(b.expectedAt));
  return { ...arrivals, arrivals: merged };
}
