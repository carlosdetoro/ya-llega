/**
 * Internal data model. Every provider (live API, demo, a future GTFS feed) normalises into
 * these types, so the interface never sees the shape of any upstream.
 */

export type DataMode = "live" | "demo";

/** How trustworthy a piece of information is right now. */
export type DataState = "live" | "scheduled" | "stale" | "unavailable";

export type DirectionId = "ida" | "vuelta";

export type LngLat = [number, number];

export interface LineColour {
  /** Official colour as published by the operator. */
  official: string;
  /** Colour for badge backgrounds and route strokes (official, unchanged). */
  fill: string;
  /** Text colour that reaches WCAG AA contrast on `fill`. */
  onFill: string;
  /** Official hue darkened when needed so it reads as text on the light UI background. */
  ink: string;
}

export interface LineDirection {
  id: DirectionId;
  /** Where the bus is going: the last stop of this direction. */
  headsign: string;
  /** Stop ids in travel order. */
  stopIds: string[];
  /** Street geometry of the whole direction, from the operator. */
  shape: LngLat[];
}

export interface BusLine {
  id: string;
  /** Public identifier printed on the bus: "1", "10", "B1". */
  code: string;
  /** Termini as published, e.g. "Lardero – Hospital San Pedro". */
  name: string;
  isNight: boolean;
  colour: LineColour;
  directions: LineDirection[];
}

export interface BusStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  lineIds: string[];
}

export interface Network {
  lines: BusLine[];
  stops: BusStop[];
  fetchedAt: string;
}

export interface BusVehicle {
  id: string;
  lineId: string;
  direction: DirectionId | null;
  lat: number;
  lon: number;
  nextStopId: string | null;
  /** Estimated arrival at the next stop (UTC ISO). Field-tested accurate to about ±30 s. */
  nextStopExpectedAt: string | null;
  /** Timetabled arrival at the next stop (UTC ISO). */
  nextStopScheduledAt: string | null;
  /** More than 150 m from its own line: detour, or on its way to or from the depot. */
  offRoute: boolean;
  /** When the GPS position was recorded (UTC ISO). */
  recordedAt: string;
  delaySeconds: number;
  predictionInaccurate: boolean;
  state: Extract<DataState, "live" | "stale">;
}

export interface VehicleSnapshot {
  vehicles: BusVehicle[];
  /** Vehicles dropped because their position was hours or days old, or their line unknown. */
  discarded: number;
  fetchedAt: string;
}

export interface StopArrival {
  stopId: string;
  lineId: string;
  direction: DirectionId | null;
  headsign: string | null;
  vehicleId: string | null;
  scheduledAt: string;
  expectedAt: string;
  delaySeconds: number;
  cancelled: boolean;
  predictionInaccurate: boolean;
  /** "live" when a tracked bus backs the estimate, "scheduled" when it is a timetable fill-in. */
  kind: Extract<DataState, "live" | "scheduled">;
}

export interface StopArrivals {
  stopId: string;
  arrivals: StopArrival[];
  fetchedAt: string;
}

export interface FrequencyBand {
  first: string;
  last: string;
  intervalMinutes: number;
  intervalMaxMinutes: number | null;
}

export interface DirectionTimetable {
  direction: DirectionId;
  headsign: string;
  /** Departures from the first stop, "HH:MM" local time (may run past 24:00). */
  departures: string[];
  frequencies: FrequencyBand[];
}

export interface LineTimetable {
  lineId: string;
  /** Service day, YYYY-MM-DD in Europe/Madrid. */
  serviceDate: string;
  directions: DirectionTimetable[];
  fetchedAt: string;
}

export interface ServiceAlert {
  id: string;
  title: string;
  body: string;
  lineIds: string[];
  publishedAt: string;
  updatedAt: string;
  url?: string;
}

export interface Favourites {
  stops: string[];
  lines: string[];
  /** Optional per-stop details: a name ("Casa") and the lines and directions that matter there. */
  labels?: Record<string, FavouriteLabel>;
  /** Stop the installed app opens on. */
  startStop?: string;
  /** Saved direct journeys ("Casa → Trabajo"). */
  journeys?: { id: string; name: string; from: string; to: string }[];
}

export interface FavouriteLabel {
  name?: string;
  /** "lineId|direction" keys; missing or empty means every bus at the stop. */
  only?: string[];
}

/** Envelope every /api route returns, so the UI always knows the mode and freshness. */
export interface Envelope<T> {
  mode: DataMode;
  data: T;
  /** True when the server served a cached copy because the upstream failed. */
  stale: boolean;
  /** Demo only: the moment the recorded data describes. Countdowns run from here, not from now. */
  referenceTime: string | null;
}

