"use client";

import Link from "next/link";
import type { StopArrival, StopArrivals } from "@/lib/domain";
import { formatClock, minutesUntil } from "@/lib/time";
import { useTransit } from "./transit-context";
import { useApi } from "./use-api";
import { Empty, ErrorNote, LineBadge, Skeleton, Updated } from "./ui";
import { lineHref } from "@/lib/routes";
import { type Catch, canCatch, distanceM, requestLocation, useLocation, walkMinutes } from "./location-store";

/** Beyond this, walking is not the plan: no per-bus advice. */
const MAX_WALK_MIN = 25;
/** Closer than this, you are at the stop. */
const AT_STOP_M = 60;

function WalkIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <circle cx="13.5" cy="4.5" r="2" fill="currentColor" />
      <path
        d="M10 21l2-6 3 3v3M8.5 12.5l1.5-4.5 4 1.5 2 3.5M10 8l-2.5 1.5-1 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/** The strip above the list: how far the stop is, or the button that turns this on. */
function WalkStrip({ walk, metres, status }: { walk: number | null; metres: number | null; status: string }) {
  if (status === "ok" && metres !== null && walk !== null) {
    const text =
      metres < AT_STOP_M
        ? "Estás en la parada"
        : walk > MAX_WALK_MIN
          ? `Estás a ${formatDistance(metres)}: demasiado lejos para ir andando`
          : `${walk} min andando · ${formatDistance(metres)}`;
    return (
      <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-medium text-ink-2">
        <WalkIcon />
        {text}
      </p>
    );
  }
  if (status === "idle" || status === "error") {
    return (
      <button
        type="button"
        onClick={requestLocation}
        className="-mt-1 mb-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-1 text-[13px] font-semibold text-accent"
      >
        <WalkIcon />
        ¿Me da tiempo? Usar mi ubicación
      </button>
    );
  }
  if (status === "asking") {
    return <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] text-ink-3"><WalkIcon />Buscando tu ubicación…</p>;
  }
  return null;
}

function catchCopy(c: Catch): { text: string; tone: string } {
  switch (c.kind) {
    case "leave-in":
      return { text: `Sal en ${c.minutes} min`, tone: "text-ink-2" };
    case "leave-now":
      return { text: "Sal ya", tone: "font-semibold text-accent" };
    case "tight":
      return { text: "Vas justo: date prisa", tone: "font-semibold text-amber" };
    case "miss":
      return { text: "No llegas", tone: "text-ink-3" };
  }
}

/** Advice for one line at this stop: the first bus you can still make. */
function CatchHint({ items, walk, now }: { items: StopArrival[]; walk: number; now: number }) {
  const usable = items.filter((a) => !a.cancelled);
  if (usable.length === 0) return null;
  const first = canCatch(minutesUntil(usable[0].expectedAt, now), walk);
  let { text, tone } = catchCopy(first);
  // This one is gone: point at the next one you can make instead.
  if (first.kind === "miss" && usable[1]) {
    const next = catchCopy(canCatch(minutesUntil(usable[1].expectedAt, now), walk));
    if (next.text !== "No llegas") {
      text = `Siguiente: ${next.text.charAt(0).toLowerCase()}${next.text.slice(1)}`;
      tone = next.tone;
    }
  }
  return <span className={`block truncate text-[12.5px] leading-tight ${tone}`}>{text}</span>;
}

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
  const approx = a.predictionInaccurate && m > 0 ? <span className="mr-px font-normal opacity-60">≈</span> : null;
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
        <span className="live-chip brand-title text-[20px] leading-none">ya</span>
      ) : (
        <span className="live-chip">
          <span className="brand-title text-[20px] leading-none">
            {approx}
            {m}
          </span>
          <span className="text-[12px] font-medium">min</span>
        </span>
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
  const { lineById, stopById, now } = useTransit();
  const res = useArrivals(stopId);
  const geo = useLocation();
  const stop = stopById.get(stopId);
  const metres = geo.status === "ok" && stop ? distanceM(geo, stop) : null;
  const walk = metres !== null ? walkMinutes(metres) : null;
  // Per-bus advice only when walking there makes sense.
  const advise = walk !== null && metres !== null && metres >= AT_STOP_M && walk <= MAX_WALK_MIN ? walk : null;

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
      <WalkStrip walk={walk} metres={metres} status={geo.status} />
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
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-medium">
                  {g.headsign ? g.headsign : "Sentido desconocido"}
                </span>
                {advise !== null && <CatchHint items={g.items} walk={advise} now={now} />}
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
