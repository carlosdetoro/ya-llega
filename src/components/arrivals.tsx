"use client";

import Link from "next/link";
import type { StopArrival, StopArrivals } from "@/lib/domain";
import { formatClock, minutesUntil } from "@/lib/time";
import { useTransit } from "./transit-context";
import { useApi } from "./use-api";
import { Empty, ErrorNote, LineBadge, Skeleton, Updated } from "./ui";
import { lineHref } from "@/lib/routes";

const ARRIVALS_POLL_MS = 20_000;

export function useArrivals(stopId: string | null) {
  return useApi<StopArrivals>(stopId ? `arrivals:${stopId}` : null, ARRIVALS_POLL_MS);
}

/** The first arrival of a line reads big; the ones after it stay quiet beside it. */
function Minutes({ a, now, lead }: { a: StopArrival; now: number; lead: boolean }) {
  if (a.cancelled) {
    return <span className="text-[14px] font-medium text-amber line-through">{formatClock(a.scheduledAt)}</span>;
  }
  const m = minutesUntil(a.expectedAt, now);
  const live = a.kind === "live";
  const label = live
    ? `${m === 0 ? "llegando" : `${m} minutos`}, estimado en directo${a.predictionInaccurate ? ", aproximado" : ""}`
    : `a las ${formatClock(a.scheduledAt)}, según horario`;
  if (!live) {
    return (
      <span aria-label={label} className={`tnum font-medium text-ink-2 ${lead ? "text-[16px]" : "text-[14px]"}`}>
        {formatClock(a.scheduledAt)}
      </span>
    );
  }
  const approx = a.predictionInaccurate && m > 0 ? <span className="mr-px font-normal text-ink-3">≈</span> : null;
  if (!lead) {
    return (
      <span aria-label={label} className="tnum text-[15px] text-ink-2">
        {approx}
        {m === 0 ? "Ya" : m}
      </span>
    );
  }
  return (
    <span aria-label={label} className="tnum inline-flex items-baseline">
      {m === 0 ? (
        <span className="text-[22px] font-bold leading-none tracking-[-0.02em] text-accent">Ya</span>
      ) : (
        <>
          <span className="text-[22px] font-bold leading-none tracking-[-0.02em]">
            {approx}
            {m}
          </span>
          <span className="ml-0.5 text-[12px] font-medium text-ink-2">min</span>
        </>
      )}
    </span>
  );
}

interface Group {
  key: string;
  lineId: string;
  headsign: string | null;
  items: StopArrival[];
}

function group(arrivals: StopArrival[]): Group[] {
  const map = new Map<string, Group>();
  for (const a of arrivals) {
    const key = `${a.lineId}|${a.direction ?? "?"}`;
    const g = map.get(key) ?? { key, lineId: a.lineId, headsign: a.headsign, items: [] };
    g.items.push(a);
    map.set(key, g);
  }
  return [...map.values()].sort(
    (x, y) => Date.parse(x.items[0].expectedAt) - Date.parse(y.items[0].expectedAt),
  );
}

export function ArrivalsBoard({ stopId, limit }: { stopId: string; limit?: number }) {
  const { lineById, now } = useTransit();
  const res = useArrivals(stopId);

  if (res.loading && !res.data) return <Skeleton rows={3} />;
  if (res.error && !res.data) return <ErrorNote onRetry={res.refresh}>{res.error}</ErrorNote>;
  const upcoming = (res.data?.arrivals ?? []).filter((a) => Date.parse(a.expectedAt) >= now - 60_000);
  if (upcoming.length === 0) {
    return (
      <Empty title="Sin autobuses en los próximos 90 minutos">
        Puede que el servicio haya terminado por hoy. Consulta el horario de cada línea.
      </Empty>
    );
  }
  const groups = group(upcoming).slice(0, limit);

  return (
    <div>
      <ul className="list-card">
        {groups.map((g) => {
          const line = lineById.get(g.lineId);
          return (
            <li key={g.key} className="flex min-h-[56px] items-center gap-3 px-3.5 py-2.5">
              {line ? (
                <Link href={lineHref(line.id)} aria-label={`Línea ${line.code}`} className="shrink-0">
                  <LineBadge line={line} size={15} />
                </Link>
              ) : (
                <span className="badge bg-rule text-ink">{g.lineId}</span>
              )}
              <span className="min-w-0 flex-1 truncate text-[16px] font-medium">
                {g.headsign ? g.headsign : "Sentido desconocido"}
              </span>
              <span className="flex shrink-0 items-baseline gap-3.5">
                {g.items.slice(0, 2).map((a, i) => (
                  <span key={`${a.expectedAt}-${i}`} className={i === 1 ? "min-w-[26px] text-right" : ""}>
                    <Minutes a={a} now={now} lead={i === 0} />
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[12px] text-ink-2">
        <span>Minutos en directo; horas, según horario; ≈, aproximado.</span>
        <Updated iso={res.data?.fetchedAt ?? null} now={now} />
      </div>
      {res.stale && (
        <p className="mt-2 text-[12px] text-amber">El servicio municipal no responde; se muestran los últimos datos.</p>
      )}
    </div>
  );
}
