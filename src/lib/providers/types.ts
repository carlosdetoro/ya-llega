import type { DataMode, LineTimetable, Network, StopArrivals, VehicleSnapshot } from "../domain";

/**
 * Anything that can feed the app. The live municipal API is one implementation, the recorded
 * demo is another; a GTFS / GTFS-RT feed would be a third without touching the interface.
 */
export interface TransitProvider {
  readonly mode: DataMode;
  network(): Promise<Network>;
  vehicles(network: Network): Promise<VehicleSnapshot>;
  arrivals(network: Network, stopId: string): Promise<StopArrivals>;
  timetable(network: Network, lineId: string): Promise<LineTimetable>;
}

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}
