import type { Network } from "../domain";
import { normaliseArrivals, normaliseNetwork, normaliseTimetable, normaliseVehicles } from "./normalize";
import { type TransitProvider, UpstreamError } from "./types";
import { normaliseNotices } from "../notices";
import { normaliseRecharge } from "../recharge";

const BASE_URL = process.env.NEXT_PUBLIC_LOGRONO_API_BASE ?? "https://transporteurbano.logrono.es/api/";

async function get(path: string, params?: Record<string, string>): Promise<unknown> {
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
  let res: Response;
  try {
    res = await fetch(url, {
      // Only CORS-safelisted headers: the browser then sends a simple request, no preflight.
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch (err) {
    // Plain words for people; the technical cause stays in the console.
    console.warn("[api]", url, err);
    throw new UpstreamError("No se pudo conectar con el servicio de autobuses del Ayuntamiento.");
  }
  if (!res.ok) {
    console.warn("[api]", url, res.status);
    throw new UpstreamError("El servicio de autobuses del Ayuntamiento no responde ahora mismo.", res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new UpstreamError("El servicio de autobuses del Ayuntamiento ha enviado datos que no se pueden leer.");
  }
}

/** The real-time API behind transporteurbano.logrono.es (operated by Indra for the city). */
export const logronoProvider: TransitProvider = {
  mode: "live",

  async network() {
    const [lines, stops] = await Promise.all([get("linesDiscovery/lines"), get("linesDiscovery/stops")]);
    return normaliseNetwork(lines, stops);
  },

  async vehicles(network: Network) {
    return normaliseVehicles(await get("vehicleMonitoring/all"), network);
  },

  async arrivals(network: Network, stopId: string) {
    const stop = network.stops.find((s) => s.id === stopId);
    if (!stop) throw new UpstreamError(`La parada ${stopId} no existe`, 404);
    // Without `lines` the API always answers with an empty list.
    const payload = await get(`estimatedTimetable/byStop/${encodeURIComponent(stopId)}`, {
      lines: stop.lineIds.join(","),
      previewMinutes: "90",
    });
    return normaliseArrivals(payload, network, stopId);
  },

  async timetable(network: Network, lineId: string, date?: string) {
    // `date` gives another day's timetable (checked: Saturday 14 Nov differs from Thursday's).
    const payload = await get(`productionTimetable/byLine/${encodeURIComponent(lineId)}`, date ? { date } : undefined);
    return normaliseTimetable(payload, network, lineId, date);
  },

  async notices(network: Network) {
    // The same "Noticias y avisos" the official site shows (its CMS, open to other sites).
    const payload = await get("cms/news", { page: "1", pageSize: "20" });
    return normaliseNotices(payload, network.lines.map((l) => l.code));
  },

  async rechargePoints() {
    // The list the official site shows under "Puntos de recarga" (public, no login).
    return normaliseRecharge(await get("tscs/recharge-points"));
  },
};
