import type { DirectionTimetable, LineTimetable } from "./domain";
import { clockToMinutes, displayClock } from "./time";

export type ServiceStatus =
  | { kind: "running"; every: string; last: string }
  | { kind: "not-started"; first: string }
  | { kind: "finished" }
  | { kind: "no-service" };

function every(d: DirectionTimetable, now: number): string | null {
  // The city timetable sometimes carries a band with a 0-minute interval: ignore those.
  const bands = d.frequencies.filter((f) => f.intervalMinutes > 0);
  const band = bands.find((f) => clockToMinutes(f.first) <= now && now <= clockToMinutes(f.last)) ?? bands[0];
  if (!band) return null;
  return band.intervalMaxMinutes && band.intervalMaxMinutes !== band.intervalMinutes
    ? `${band.intervalMinutes}–${band.intervalMaxMinutes} min`
    : `${band.intervalMinutes} min`;
}

/**
 * Where a line stands right now, from today's departures at its first stops. Times are departures
 * from the head of each direction, not passing times at a given stop.
 */
export function serviceStatus(t: LineTimetable, nowMin: number): ServiceStatus {
  const all = t.directions.flatMap((d) => d.departures.map(clockToMinutes));
  if (all.length === 0) return { kind: "no-service" };
  const first = Math.min(...all);
  const last = Math.max(...all);
  // After-midnight trips are written 24:xx+; compare in the same frame.
  const now = nowMin < 5 * 60 && last >= 24 * 60 ? nowMin + 24 * 60 : nowMin;
  if (now < first) return { kind: "not-started", first: displayClock(minutesToClock(first)) };
  if (now > last) return { kind: "finished" };
  const freq = t.directions.map((d) => every(d, now)).find(Boolean);
  return { kind: "running", every: freq ?? "", last: displayClock(minutesToClock(last)) };
}

export function minutesToClock(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function statusCopy(s: ServiceStatus): string {
  switch (s.kind) {
    case "running":
      return s.every ? `Cada ${s.every}, último a las ${s.last}` : `Hasta las ${s.last}`;
    case "not-started":
      return `Empieza a las ${s.first}`;
    case "finished":
      return "Terminado por hoy";
    case "no-service":
      return "Sin servicio hoy";
  }
}
