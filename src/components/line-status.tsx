"use client";

import type { BusLine, LineTimetable } from "@/lib/domain";
import { serviceStatus, statusCopy } from "@/lib/service";
import { nowMinutesLocal } from "@/lib/time";
import { useTransit } from "./transit-context";
import { useApi } from "./use-api";

/** "En servicio, cada 12 min", "Terminado por hoy"… from today's timetable. */
export function LineStatus({ line }: { line: BusLine }) {
  const { now } = useTransit();
  const t = useApi<LineTimetable>(`timetable:${line.id}`);
  if (t.loading) return <span className="text-ink-3">Consultando horario…</span>;
  if (!t.data) return <span className="text-ink-3">Horario no disponible</span>;
  const s = serviceStatus(t.data, nowMinutesLocal(new Date(now)));
  return <span className={s.kind === "running" ? "text-ink-2" : "text-ink-3"}>{statusCopy(s)}</span>;
}
