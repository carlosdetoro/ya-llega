import type { Network } from "../domain";
import { normaliseArrivals, normaliseNetwork, normaliseTimetable, normaliseVehicles } from "./normalize";
import { type TransitProvider, UpstreamError } from "./types";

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
    throw new UpstreamError(`No se pudo conectar con el servicio municipal (${(err as Error).name})`);
  }
  if (!res.ok) throw new UpstreamError(`El servicio municipal respondió ${res.status}`, res.status);
  try {
    return await res.json();
  } catch {
    throw new UpstreamError("El servicio municipal devolvió una respuesta no válida");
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
};
