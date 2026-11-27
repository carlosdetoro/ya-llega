/**
 * Demo provider: replays real API responses recorded on 30 Oct 2026 (src/data/demo). Nothing is
 * generated or animated. The interface labels everything from here as DEMO and counts minutes
 * from the recording time, never from the current time.
 */
import arrivals21 from "@/data/demo/arrivals-21.json";
import lines from "@/data/demo/lines.json";
import stops from "@/data/demo/stops.json";
import timetable2 from "@/data/demo/timetable-2.json";
import vehicles from "@/data/demo/vehicles.json";
import type { Network } from "../domain";
import { normaliseArrivals, normaliseNetwork, normaliseTimetable, normaliseVehicles } from "./normalize";
import { type TransitProvider, UpstreamError } from "./types";

const recorded = (vehicles.result.activities as { locationRecordedAtTime: string }[])
  .map((v) => Date.parse(v.locationRecordedAtTime))
  .filter((t) => t > Date.parse("2026-10-30T00:00:00Z"));

/** The moment the demo data describes. */
export const DEMO_REFERENCE_TIME = new Date(Math.max(...recorded)).toISOString();

const ARRIVALS: Record<string, unknown> = { "21": arrivals21 };
const TIMETABLES: Record<string, unknown> = { "2": timetable2 };

export const demoProvider: TransitProvider = {
  mode: "demo",

  async network() {
    return normaliseNetwork(lines, stops);
  },

  async vehicles(network: Network) {
    const snap = normaliseVehicles(vehicles, network, Date.parse(DEMO_REFERENCE_TIME));
    return { ...snap, fetchedAt: DEMO_REFERENCE_TIME };
  },

  async arrivals(network: Network, stopId: string) {
    const payload = ARRIVALS[stopId];
    if (!payload) {
      throw new UpstreamError(
        "En modo demo solo hay llegadas grabadas para la parada 21 (Daniel Trevijano)",
        404,
      );
    }
    return { ...normaliseArrivals(payload, network, stopId), fetchedAt: DEMO_REFERENCE_TIME };
  },

  async timetable(network: Network, lineId: string) {
    const payload = TIMETABLES[lineId];
    if (!payload) throw new UpstreamError("En modo demo solo hay horario grabado para la línea 2", 404);
    return { ...normaliseTimetable(payload, network, lineId), serviceDate: "2026-10-30" };
  },

  async notices() {
    return [];
  },

  async rechargePoints() {
    return [];
  },
};
