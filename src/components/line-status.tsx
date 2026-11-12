"use client";

import type { BusLine, LineTimetable } from "@/lib/domain";
import { minutesToClock, serviceStatus, statusCopy } from "@/lib/service";
import { clockToMinutes, displayClock, nowMinutesLocal, serviceDate } from "@/lib/time";
import { useTransit } from "./transit-context";
import { useApi } from "./use-api";

/**
 * "Cada 12 min, último a las 22:30", "Terminado por hoy · mañana desde las 06:50"… from today's
 * timetable, and tomorrow's once the line has finished.
 */
export function LineStatus({ line }: { line: BusLine }) {
  const { now } = useTransit();
  const t = useApi<LineTimetable>(`timetable:${line.id}`);
  const nowMin = nowMinutesLocal(new Date(now));
  const s = t.data ? serviceStatus(t.data, nowMin) : null;
  const done = s?.kind === "finished" || s?.kind === "no-service";
  // After midnight the next service day is today; otherwise tomorrow.
  const afterMidnight = nowMin < 4 * 60;
  const nextDay = afterMidnight ? serviceDate(new Date(now)) : serviceDate(new Date(now + 24 * 3_600_000));
  const next = useApi<LineTimetable>(done ? `timetable:${line.id}:${nextDay}` : null);

  if (t.loading) return <span className="text-ink-3">Consultando horario…</span>;
  if (!t.data || !s) return <span className="text-ink-3">Horario no disponible</span>;
  let copy = statusCopy(s);
  if (done && next.data) {
    const deps = next.data.directions.flatMap((d) => d.departures.map(clockToMinutes));
    if (deps.length > 0) {
      copy += ` · ${afterMidnight ? "hoy" : "mañana"} desde las ${displayClock(minutesToClock(Math.min(...deps)))}`;
    } else {
      copy += ` · ${afterMidnight ? "hoy" : "mañana"} sin servicio`;
    }
  }
  return <span className={s.kind === "running" ? "text-ink-2" : "text-ink-3"}>{copy}</span>;
}
