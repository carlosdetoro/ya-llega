/**
 * Data access for a static site (GitLab Pages): the browser talks to the municipal API directly,
 * which allows it (CORS `*` on every endpoint, checked 12 Nov 2026), the same way the official web
 * does. A small in-tab cache with single-flight loading and stale-if-error replaces the server
 * cache the app used to have, so the map, the stop boards and the line pages share one request.
 */
import type { DataMode, Envelope, LineTimetable, Network, StopArrivals, VehicleSnapshot } from "./domain";
import { logronoProvider } from "./providers/logrono";
import { mergeApproachingVehicles } from "./providers/normalize";
import { correctArrivals, loadAccuracy } from "./accuracy";
import type { TransitProvider } from "./providers/types";
import { serviceDate } from "./time";

export const MODE: DataMode = process.env.NEXT_PUBLIC_DATA_MODE === "demo" ? "demo" : "live";

let demo: Promise<{ provider: TransitProvider; referenceTime: string }> | null = null;
/** The demo data (recorded real responses) is only downloaded in a demo build. */
function loadDemo() {
  demo ??= import("./providers/demo").then((m) => ({ provider: m.demoProvider, referenceTime: m.DEMO_REFERENCE_TIME }));
  return demo;
}

async function provider(): Promise<TransitProvider> {
  return MODE === "demo" ? (await loadDemo()).provider : logronoProvider;
}

interface Entry {
  value: unknown;
  at: number;
}
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

async function cached<T>(key: string, ttl: number, staleFor: number, load: () => Promise<T>) {
  const hit = store.get(key);
  const now = Date.now();
  if (hit && now - hit.at < ttl) return { value: hit.value as T, stale: false };
  let pending = inflight.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = load()
      .then((value) => {
        store.set(key, { value, at: Date.now() });
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  try {
    return { value: await pending, stale: false };
  } catch (err) {
    if (hit && now - hit.at < ttl + staleFor) return { value: hit.value as T, stale: true };
    throw err;
  }
}

const HOUR = 3_600_000;
/** The official site refreshes positions every 10 s; never ask more often than that. */
// A bit shorter than the 10 s poll: with equal values, every other poll found the last answer still
// "fresh" and positions renewed only every 20 s.
const VEHICLES_TTL = 8_000;

async function envelope<T>(value: T, stale: boolean): Promise<Envelope<T>> {
  const referenceTime = MODE === "demo" ? (await loadDemo()).referenceTime : null;
  return { mode: MODE, data: value, stale, referenceTime };
}

async function network() {
  const p = await provider();
  return cached<Network>("network", 6 * HOUR, 48 * HOUR, () => p.network());
}

async function vehicles() {
  const p = await provider();
  const { value: net } = await network();
  return cached<VehicleSnapshot>("vehicles", VEHICLES_TTL, 60_000, () => p.vehicles(net));
}

/**
 * Keys the hooks ask for: "network", "vehicles", "arrivals:<stopId>", "timetable:<lineId>" or "timetable:<lineId>:<YYYY-MM-DD>".
 * Each answers with the same envelope the server routes used to return.
 */
export async function request(key: string): Promise<Envelope<unknown>> {
  const p = await provider();
  if (key === "network") {
    const { value, stale } = await network();
    return envelope(value, stale);
  }
  if (key === "vehicles") {
    const { value, stale } = await vehicles();
    return envelope(value, stale);
  }
  if (key === "notices") {
    // Notices change a few times a month: 15 minutes fresh, usable for 6 hours if the CMS fails.
    const net = (await network()).value;
    const { value, stale } = await cached("notices", 15 * 60_000, 6 * 3600_000, () => p.notices(net));
    return envelope(value, stale);
  }
  if (key === "recharge") {
    // A list of shops: a day fresh, a week usable if the service fails.
    const { value, stale } = await cached("recharge", 24 * HOUR, 7 * 24 * HOUR, () => p.rechargePoints());
    return envelope(value, stale);
  }
  const [kind, id, date] = key.split(":");
  if (kind === "arrivals" && id) {
    const { value: net } = await network();
    const [stop, fleet, accuracy] = await Promise.all([
      cached<StopArrivals>(`arrivals:${id}`, 15_000, 60_000, () => p.arrivals(net, id)),
      // The stop feed often misses the bus about to arrive; live positions fill it in.
      vehicles().catch(() => null),
      // Measured bias, if the last measurement found one worth correcting.
      MODE === "demo" ? null : loadAccuracy(),
    ]);
    const now = MODE === "demo" ? Date.parse(fleet?.value.fetchedAt ?? "") || Date.now() : Date.now();
    const merged = fleet ? mergeApproachingVehicles(stop.value, fleet.value.vehicles, net, now) : stop.value;
    const data = correctArrivals(merged, accuracy, now);
    return envelope(data, stop.stale);
  }
  if (kind === "timetable" && id) {
    const { value: net } = await network();
    // One request per line and service day.
    const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
    const { value, stale } = await cached<LineTimetable>(`timetable:${id}:${day ?? serviceDate()}`, 6 * HOUR, 0, () =>
      p.timetable(net, id, day),
    );
    return envelope(value, stale);
  }
  throw new Error(`Dato desconocido: ${key}`);
}
