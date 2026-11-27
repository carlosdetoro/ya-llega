import type { DataMode, LineTimetable, Network, StopArrivals, VehicleSnapshot } from "../domain";
import type { ServiceNotice } from "../notices";
import type { RechargePoint } from "../recharge";

/**
 * Anything that can feed the app. The live municipal API is one implementation, the recorded
 * demo is another; a GTFS / GTFS-RT feed would be a third without touching the interface.
 */
export interface TransitProvider {
  readonly mode: DataMode;
  network(): Promise<Network>;
  vehicles(network: Network): Promise<VehicleSnapshot>;
  arrivals(network: Network, stopId: string): Promise<StopArrivals>;
  /** `date` (YYYY-MM-DD, Logroño) for another service day; today when missing. */
  timetable(network: Network, lineId: string, date?: string): Promise<LineTimetable>;
  /** Service notices published by the operator (empty when the source has none). */
  notices(network: Network): Promise<ServiceNotice[]>;
  /** Shops where the bus card can be topped up (empty when the source has none). */
  rechargePoints(): Promise<RechargePoint[]>;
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
