"use client";

import Link from "next/link";
import { useTransit } from "@/components/transit-context";
import { useApi } from "@/components/use-api";
import { ErrorNote, LineBadge, Skeleton } from "@/components/ui";
import type { BusLine, LineTimetable } from "@/lib/domain";
import { serviceStatus, statusCopy } from "@/lib/service";
import { nowMinutesLocal } from "@/lib/time";
import { lineHref } from "@/lib/routes";

function LineStatus({ line }: { line: BusLine }) {
  const { now } = useTransit();
  const t = useApi<LineTimetable>(`timetable:${line.id}`);
  if (t.loading) return <span className="text-ink-3">Consultando horario…</span>;
  if (!t.data) return <span className="text-ink-3">Horario no disponible</span>;
  const s = serviceStatus(t.data, nowMinutesLocal(new Date(now)));
  return <span className={s.kind === "running" ? "text-ink-2" : "text-ink-3"}>{statusCopy(s)}</span>;
}

export default function LinesPage() {
  const { network, networkError, vehicles, favourites } = useTransit();
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={8} />;

  const live = new Map<string, number>();
  for (const v of vehicles) if (v.state === "live") live.set(v.lineId, (live.get(v.lineId) ?? 0) + 1);
  const ordered = [
    ...network.lines.filter((l) => favourites.lines.includes(l.id)),
    ...network.lines.filter((l) => !favourites.lines.includes(l.id)),
  ];

  const row = (l: BusLine) => {
    const stops = new Set(l.directions.flatMap((d) => d.stopIds)).size;
    const n = live.get(l.id) ?? 0;
    return (
      <li key={l.id}>
        <Link href={lineHref(l.id)} className="flex min-h-[60px] items-start gap-3 px-3.5 py-3 hover:bg-white/60 active:bg-white/60">
          <LineBadge line={l} size={16} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium leading-snug">{l.name}</span>
            <span className="tnum mt-0.5 block text-[13px]">
              <LineStatus line={l} />
            </span>
          </span>
          <span className="tnum shrink-0 text-right text-[12px] leading-snug text-ink-3">
            {n > 0 && (
              <span className="block font-medium text-accent">
                {n} {n === 1 ? "bus" : "buses"}
              </span>
            )}
            {stops} paradas
          </span>
        </Link>
      </li>
    );
  };

  const day = ordered.filter((l) => !l.isNight);
  const night = ordered.filter((l) => l.isNight);

  return (
    <div>
      <h1 className="mb-3 px-1 text-[28px] font-bold tracking-[-0.025em]">Líneas</h1>
      <ul className="list-card">
        {day.map(row)}
      </ul>
      {night.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold">Líneas búho (nocturnas)</h2>
          <ul className="list-card">
            {night.map(row)}
          </ul>
        </>
      )}
    </div>
  );
}
