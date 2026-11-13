/**
 * Does the app get it right? Watches the live network for a while and compares what the app
 * would have said ("bus 1 in 4 min at this stop") with when that bus actually went past the stop,
 * read from its own GPS track.
 *
 *   npx tsx scripts/measure-accuracy.ts --minutes 60 --stops 30 --out public/accuracy.json
 *
 * It uses the app's own code (provider, normalisation and the merge with approaching buses), so it
 * measures exactly what people see. Load on the city API: one vehicle request every 10 s and each
 * sampled stop once a minute, about what a handful of people using the app make.
 *
 * Method
 * - Predictions: every minute, for each sampled stop, the list the app shows (stop feed merged
 *   with approaching buses) and, separately, the raw stop feed. Only live entries (a tracked bus
 *   behind them) can be checked against reality.
 * - Reality: each bus's GPS track. The moment it passes a stop is its closest approach to it
 *   (under 50 m), interpolated between readings.
 * - Error = real passing time minus predicted time (positive: the bus came later than said).
 * - Coverage: of the buses seen passing a sampled stop, how many the list showed 2 to 5 minutes
 *   before. This is where the raw feed fails and the merge helps.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { BusStop, BusVehicle, Network, StopArrivals } from "../src/lib/domain";
import { logronoProvider as api } from "../src/lib/providers/logrono";
import { mergeApproachingVehicles } from "../src/lib/providers/normalize";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const MINUTES = Number(arg("minutes", "60"));
const STOP_COUNT = Number(arg("stops", "30"));
const OUT = arg("out", "public/accuracy.json");
const RAW = arg("raw", "");
/** Optional file that keeps every run's errors, so the published figures are the sum of all runs. */
const HISTORY = arg("history", "");
/** With --history: once this many runs are kept, stop measuring (keeps CI minutes in check). */
const MAX_RUNS = Number(arg("max-runs", "0"));

const VEHICLE_MS = 10_000;
const STOP_ROUND_MS = 60_000;
const PASS_RADIUS_M = 50;

type Source = "app" | "feed";
interface Prediction {
  source: Source;
  stopId: string;
  vehicleId: string;
  lineId: string;
  madeAt: number;
  predicted: number;
}
interface Fix {
  t: number;
  lat: number;
  lon: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = (b.lat - a.lat) * 111_320;
  const dLon = (b.lon - a.lon) * 111_320 * Math.cos(a.lat * (Math.PI / 180));
  return Math.hypot(dLat, dLon);
}

/** Stops spread over every line and direction, busiest first, so each line is measured. */
function pickStops(net: Network, n: number): BusStop[] {
  const byId = new Map(net.stops.map((s) => [s.id, s]));
  const chosen = new Set<string>();
  for (const l of net.lines) {
    for (const d of l.directions) {
      // Away from the termini, where buses wait and the first stop has no "arrival".
      for (const f of [0.45]) {
        const id = d.stopIds[Math.floor(d.stopIds.length * f)];
        if (id && byId.has(id)) chosen.add(id);
      }
    }
  }
  const rest = [...net.stops].sort((a, b) => b.lineIds.length - a.lineIds.length);
  for (const s of rest) {
    if (chosen.size >= n) break;
    chosen.add(s.id);
  }
  return [...chosen].slice(0, Math.max(n, 1)).map((id) => byId.get(id)!);
}

/** When the track passes the stop: closest approach under 50 m, interpolated on the segment. */
function passages(track: Fix[], stop: BusStop): number[] {
  const out: number[] = [];
  for (let i = 1; i < track.length - 1; i++) {
    const d = metres(track[i], stop);
    if (d > PASS_RADIUS_M) continue;
    if (d > metres(track[i - 1], stop) || d > metres(track[i + 1], stop)) continue;
    // A bus waiting at the stop gives several equal readings: keep the first.
    if (metres(track[i - 1], stop) === d) continue;
    let best = track[i].t;
    let bestD = d;
    for (const [a, b] of [
      [track[i - 1], track[i]],
      [track[i], track[i + 1]],
    ]) {
      const kx = 111_320 * Math.cos(stop.lat * (Math.PI / 180));
      const ax = a.lon * kx, ay = a.lat * 111_320, bx = b.lon * kx, by = b.lat * 111_320;
      const px = stop.lon * kx, py = stop.lat * 111_320;
      const dx = bx - ax, dy = by - ay;
      const len = dx * dx + dy * dy;
      if (len === 0) continue;
      const f = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
      const pd = Math.hypot(ax + f * dx - px, ay + f * dy - py);
      if (pd < bestD) {
        bestD = pd;
        best = a.t + f * (b.t - a.t);
      }
    }
    if (out.length === 0 || best - out[out.length - 1] > 5 * 60_000) out.push(best);
  }
  return out;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

const BUCKETS: [string, number, number][] = [
  ["0–2 min", 0, 2],
  ["2–5 min", 2, 5],
  ["5–10 min", 5, 10],
  ["10–20 min", 10, 20],
];

function summarise(errors: { horizon: number; error: number }[]) {
  return BUCKETS.map(([label, lo, hi]) => {
    const e = errors.filter((x) => x.horizon >= lo && x.horizon < hi).map((x) => x.error);
    const abs = e.map(Math.abs).sort((a, b) => a - b);
    const signed = [...e].sort((a, b) => a - b);
    const bias = Math.round(quantile(signed, 0.5)) || 0;
    return {
      horizon: label,
      samples: e.length,
      medianAbsSeconds: Math.round(quantile(abs, 0.5)) || 0,
      p90AbsSeconds: Math.round(quantile(abs, 0.9)) || 0,
      withinOneMinutePct: e.length ? Math.round((100 * abs.filter((x) => x <= 60).length) / e.length) : 0,
      biasSeconds: bias,
      // Hit rate if every prediction were shifted by the bias (what the app does when it helps).
      correctedWithinOneMinutePct: e.length ? Math.round((100 * e.filter((x) => Math.abs(x - bias) <= 60).length) / e.length) : 0,
    };
  });
}

interface Run {
  start: number;
  finishedAt: number;
  stops: BusStop[];
  lineById: Map<string, Network["lines"][number]>;
  tracks: Map<string, Fix[]>;
  vehicleInfo: Map<string, Pick<BusVehicle, "lineId" | "direction">>;
  predictions: Prediction[];
  /** When each stop was asked; missing in old raw files (then every window counts). */
  polledAt: Map<string, number[]> | null;
  errors: number;
}

/**
 * The stop feed names buses by fleet number ("38") and the positions by GPS unit ("0841"). The
 * pairing is learnt: a fleet number predicted at a stop is, again and again, followed by the same
 * GPS unit of that line passing it within 3 minutes. Kept only with 3+ votes and a clear majority.
 */
function learnFleet(run: Run, passBy: Map<string, number[]>): Map<string, string> {
  const votes = new Map<string, Map<string, number>>();
  for (const p of run.predictions) {
    if (run.tracks.has(p.vehicleId)) continue;
    const h = (p.predicted - p.madeAt) / 60_000;
    if (h < 0 || h > 3) continue;
    const candidates: string[] = [];
    for (const [vid, info] of run.vehicleInfo) {
      if (info.lineId !== p.lineId) continue;
      const ts = passBy.get(`${vid}|${p.stopId}`) ?? [];
      if (ts.some((t) => Math.abs(t - p.predicted) <= 3 * 60_000)) candidates.push(vid);
    }
    const v = votes.get(p.vehicleId) ?? new Map<string, number>();
    for (const c of candidates) v.set(c, (v.get(c) ?? 0) + 1 / candidates.length);
    votes.set(p.vehicleId, v);
  }
  const map = new Map<string, string>();
  for (const [fleet, v] of votes) {
    const total = [...v.values()].reduce((a, b) => a + b, 0);
    const [best, n] = [...v.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    if (n >= 3 && n / total >= 0.6) map.set(fleet, best);
  }
  return map;
}

function analyse(run: Run) {
  const { start, finishedAt, stops, lineById, tracks, vehicleInfo, predictions, polledAt } = run;

  // Passings of every bus at every sampled stop on its own direction.
  const passBy = new Map<string, number[]>(); // `${vehicleId}|${stopId}`
  const seenPassings: { vehicleId: string; stopId: string; t: number }[] = [];
  for (const [vid, track] of tracks) {
    const info = vehicleInfo.get(vid);
    const line = info && lineById.get(info.lineId);
    if (!line) continue;
    for (const s of stops) {
      const onRoute = line.directions.some((d) => (info.direction === null || d.id === info.direction) && d.stopIds.includes(s.id));
      if (!onRoute) continue;
      const ts = passages(track, s);
      if (ts.length === 0) continue;
      passBy.set(`${vid}|${s.id}`, ts);
      for (const t of ts) seenPassings.push({ vehicleId: vid, stopId: s.id, t });
    }
  }

  const fleet = learnFleet(run, passBy);
  const gps = (id: string) => (tracks.has(id) ? id : fleet.get(id) ?? null);

  // Match each prediction with the first passing after it was made.
  const errorsBy: Record<Source, { horizon: number; error: number }[]> = { app: [], feed: [] };
  let unmatched = 0;
  for (const p of predictions) {
    const horizon = (p.predicted - p.madeAt) / 60_000;
    if (horizon < -1 || horizon >= 20) continue;
    // Too late in the run to have seen the bus arrive: leave it out.
    if (p.predicted + 10 * 60_000 > finishedAt) continue;
    const vid = gps(p.vehicleId);
    const ts = vid ? passBy.get(`${vid}|${p.stopId}`) ?? [] : [];
    const t = ts.find((x) => x >= p.madeAt - 60_000 && x <= p.predicted + 20 * 60_000);
    if (t === undefined) {
      if (p.source === "app") unmatched++;
      continue;
    }
    errorsBy[p.source].push({ horizon: Math.max(0, horizon), error: (t - p.predicted) / 1000 });
  }

  // Coverage: was the bus on the list 2 to 5 minutes before it went past?
  const coverage = (source: Source) => {
    let shown = 0;
    let total = 0;
    for (const pass of seenPassings) {
      if (pass.t - 5 * 60_000 < start || pass.t > finishedAt) continue;
      // Only count windows in which the stop was actually asked.
      if (polledAt && !(polledAt.get(pass.stopId) ?? []).some((t) => t >= pass.t - 5 * 60_000 && t <= pass.t - 2 * 60_000)) continue;
      total++;
      if (
        predictions.some(
          (p) =>
            p.source === source &&
            p.stopId === pass.stopId &&
            gps(p.vehicleId) === pass.vehicleId &&
            p.madeAt >= pass.t - 5 * 60_000 &&
            p.madeAt <= pass.t - 2 * 60_000,
        )
      )
        shown++;
    }
    return { passings: total, shownPct: total ? Math.round((100 * shown) / total) : 0 };
  };

  return {
    errorsBy,
    measuredFrom: new Date(start).toISOString(),
    measuredTo: new Date(finishedAt).toISOString(),
    minutes: Math.round((finishedAt - start) / 60_000),
    stops: stops.length,
    buses: tracks.size,
    passings: seenPassings.length,
    fleetNumbersPaired: fleet.size,
    checkedPredictions: errorsBy.app.length,
    notSeenArriving: unmatched,
    requestErrors: run.errors,
    app: summarise(errorsBy.app),
    feed: summarise(errorsBy.feed),
    coverage: { app: coverage("app"), feed: coverage("feed") },
  };
}

type Errors = { horizon: number; error: number }[];
interface HistoryRun {
  from: string;
  to: string;
  stops: number;
  buses: number;
  /** [minutes ahead (1 decimal), error in seconds] */
  app: [number, number][];
  feed: [number, number][];
}

function readHistory(): HistoryRun[] {
  if (!HISTORY || !existsSync(HISTORY)) return [];
  try {
    const h = JSON.parse(readFileSync(HISTORY, "utf8"));
    return Array.isArray(h.runs) ? h.runs : [];
  } catch {
    return [];
  }
}

const pack = (e: Errors): [number, number][] => e.map((x) => [Math.round(x.horizon * 10) / 10, Math.round(x.error)]);
const unpack = (e: [number, number][]): Errors => e.map(([horizon, error]) => ({ horizon, error }));

/**
 * The run as published: alone, or (with --history) added to the earlier runs and summed. A run
 * replaces any earlier copy of itself (partial saves every 5 minutes).
 */
function publish(analysis: ReturnType<typeof analyse>) {
  const { errorsBy, ...result } = analysis;
  if (!HISTORY) return result;
  const runs = readHistory().filter((r) => r.from !== result.measuredFrom);
  runs.push({ from: result.measuredFrom, to: result.measuredTo, stops: result.stops, buses: result.buses, app: pack(errorsBy.app), feed: pack(errorsBy.feed) });
  runs.sort((a, b) => a.from.localeCompare(b.from));
  writeFileSync(HISTORY, JSON.stringify({ runs }) + "\n");
  const app = runs.flatMap((r) => unpack(r.app));
  const feed = runs.flatMap((r) => unpack(r.feed));
  return {
    ...result,
    measuredFrom: runs[0].from,
    measuredTo: runs[runs.length - 1].to,
    minutes: runs.reduce((n, r) => n + Math.round((Date.parse(r.to) - Date.parse(r.from)) / 60_000), 0),
    runs: runs.map((r) => ({ from: r.from, to: r.to })),
    buses: Math.max(...runs.map((r) => r.buses)),
    checkedPredictions: app.length,
    app: summarise(app),
    feed: summarise(feed),
  };
}

function writeRaw(run: Run) {
  if (!RAW) return;
  writeFileSync(
    RAW,
    JSON.stringify({
      start: run.start,
      finishedAt: run.finishedAt,
      stops: run.stops.map((s) => s.id),
      predictions: run.predictions,
      tracks: Object.fromEntries(run.tracks),
      vehicles: Object.fromEntries(run.vehicleInfo),
      polledAt: run.polledAt ? Object.fromEntries(run.polledAt) : null,
    }),
  );
}

/** Re-analyse a raw file from an earlier run (`--analyse raw.json`), without watching again. */
async function reanalyse(file: string) {
  const net = await api.network();
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const stopById = new Map(net.stops.map((s) => [s.id, s]));
  const predictions: Prediction[] = raw.predictions;
  const tracks = new Map<string, Fix[]>(Object.entries(raw.tracks));
  const times = [...predictions.map((p) => p.madeAt), ...[...tracks.values()].flat().map((f) => f.t)];
  const run: Run = {
    start: raw.start ?? Math.min(...predictions.map((p) => p.madeAt)),
    finishedAt: raw.finishedAt ?? Math.max(...times),
    stops: (raw.stops as string[]).map((id) => stopById.get(id)!).filter(Boolean),
    lineById: new Map(net.lines.map((l) => [l.id, l])),
    tracks,
    vehicleInfo: new Map(Object.entries(raw.vehicles ?? {})),
    predictions,
    polledAt: raw.polledAt ? new Map(Object.entries(raw.polledAt)) : null,
    errors: 0,
  };
  const result = publish(analyse(run));
  writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
}

async function main() {
  const again = arg("analyse", "");
  if (again) return reanalyse(again);

  if (MAX_RUNS && readHistory().length >= MAX_RUNS) {
    log(`Ya hay ${MAX_RUNS} mediciones guardadas: no se mide más.`);
    return;
  }

  const net = await api.network();
  const stops = pickStops(net, STOP_COUNT);
  log(`Red: ${net.lines.length} líneas, ${net.stops.length} paradas. Midiendo ${stops.length} paradas durante ${MINUTES} min.`);

  const start = Date.now();
  const end = start + MINUTES * 60_000;
  const run: Run = {
    start,
    finishedAt: start,
    stops,
    lineById: new Map(net.lines.map((l) => [l.id, l])),
    tracks: new Map(),
    vehicleInfo: new Map(),
    predictions: [],
    polledAt: new Map(),
    errors: 0,
  };
  let latest: BusVehicle[] = [];

  // Written every 5 minutes as well as at the end, so an interrupted run still leaves a result.
  const save = (final: boolean) => {
    run.finishedAt = Date.now();
    const result = publish(analyse(run));
    writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
    writeRaw(run);
    if (final) {
      log("Hecho.");
      console.log(JSON.stringify(result, null, 2));
    }
  };

  const pollVehicles = async () => {
    while (Date.now() < end) {
      const t0 = Date.now();
      try {
        const snap = await api.vehicles(net);
        latest = snap.vehicles;
        for (const v of snap.vehicles) {
          if (v.state !== "live" || v.offRoute) continue;
          const t = Date.parse(v.recordedAt);
          const tr = run.tracks.get(v.id) ?? [];
          if (tr.length === 0 || tr[tr.length - 1].t !== t) tr.push({ t, lat: v.lat, lon: v.lon });
          run.tracks.set(v.id, tr);
          run.vehicleInfo.set(v.id, { lineId: v.lineId, direction: v.direction });
        }
      } catch {
        run.errors++;
      }
      await sleep(Math.max(0, VEHICLE_MS - (Date.now() - t0)));
    }
  };

  const record = (source: Source, list: StopArrivals, madeAt: number) => {
    for (const a of list.arrivals) {
      if (a.kind !== "live" || !a.vehicleId || a.cancelled) continue;
      run.predictions.push({
        source,
        stopId: list.stopId,
        vehicleId: a.vehicleId,
        lineId: a.lineId,
        madeAt,
        predicted: Date.parse(a.expectedAt),
      });
    }
  };

  const pollStops = async () => {
    let round = 0;
    while (Date.now() < end) {
      const t0 = Date.now();
      for (const s of stops) {
        if (Date.now() >= end) break;
        try {
          const feed = await api.arrivals(net, s.id);
          const madeAt = Date.now();
          run.polledAt!.set(s.id, [...(run.polledAt!.get(s.id) ?? []), madeAt]);
          record("feed", feed, madeAt);
          record("app", mergeApproachingVehicles(feed, latest, net, madeAt), madeAt);
        } catch {
          run.errors++;
        }
        // Spread the stops over the minute instead of a burst.
        await sleep(STOP_ROUND_MS / stops.length / 2);
      }
      round++;
      if (round % 5 === 0) {
        if (round >= 15) save(false);
        log(`${Math.round((Date.now() - start) / 60_000)} min · ${run.predictions.length} predicciones · ${run.tracks.size} autobuses · ${run.errors} errores`);
      }
      await sleep(Math.max(0, STOP_ROUND_MS - (Date.now() - t0)));
    }
  };

  await Promise.all([pollVehicles(), pollStops()]);
  save(true);
}

void main();
