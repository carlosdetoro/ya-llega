"use client";

import { headlineError, loadAccuracy } from "@/lib/accuracy";
import Link from "next/link";
import type {
  BusLine,
  BusStop,
  DirectionId,
  LineTimetable,
  StopArrival,
  StopArrivals,
} from "@/lib/domain";
import { useEffect, useState } from "react";
import { endWait, sameRow, startWait, useWait } from "./wait-store";
import { request } from "@/lib/client-data";
import { firstBusAtStop, lastBusAtStop, localMinutes } from "@/lib/last-bus";
import { displayClock, nowMinutesLocal, serviceDate } from "@/lib/time";
import { minutesToClock } from "@/lib/service";
import { formatClock, minutesUntil } from "@/lib/time";
import { useTransit } from "./transit-context";
import { useApi } from "./use-api";
import { Empty, ErrorNote, LineBadge, Skeleton, Updated } from "./ui";
import { lineHref } from "@/lib/routes";
import {
  type Catch,
  canCatch,
  distanceM,
  requestLocation,
  useLocation,
  walkMinutes,
} from "./location-store";

/** Beyond this, walking is not the plan: no per-bus advice. */
const MAX_WALK_MIN = 25;
/** Closer than this, you are at the stop. */
const AT_STOP_M = 60;

function WalkIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      aria-hidden
      className="shrink-0"
    >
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
  return m < 1000
    ? `${Math.round(m / 10) * 10} m`
    : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/** The strip above the list: how far the stop is, or the button that turns this on. */
function WalkStrip({
  walk,
  metres,
  status,
}: {
  walk: number | null;
  metres: number | null;
  status: string;
}) {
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
    return (
      <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] text-ink-3">
        <WalkIcon />
        Buscando tu ubicación…
      </p>
    );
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
      return {
        text: "Vas justo: date prisa",
        tone: "font-semibold text-amber",
      };
    case "miss":
      return { text: "No llegas", tone: "text-ink-3" };
  }
}

/** Advice for one line at this stop: the first bus you can still make. */
function catchFor(
  items: StopArrival[],
  walk: number,
  now: number,
): { text: string; tone: string } | null {
  const usable = items.filter((a) => !a.cancelled);
  if (usable.length === 0) return null;
  const first = canCatch(minutesUntil(usable[0].expectedAt, now), walk);
  let { text, tone } = catchCopy(first);
  // This one is gone: point at the next one you can make instead.
  if (first.kind === "miss" && usable[1]) {
    const next = catchCopy(
      canCatch(minutesUntil(usable[1].expectedAt, now), walk),
    );
    if (next.text !== "No llegas") {
      text = `Siguiente: ${next.text.charAt(0).toLowerCase()}${next.text.slice(1)}`;
      tone = next.tone;
    }
  }
  return { text, tone };
}

/** What sits under the destination: last-bus warning first, then walking advice. */
function Subline({ parts }: { parts: { text: string; tone: string }[] }) {
  if (parts.length === 0) return null;
  return (
    <span className="block truncate text-[12.5px] leading-tight">
      {parts.map((p, i) => (
        <span key={i} className={p.tone}>
          {i > 0 && <span className="text-ink-3"> · </span>}
          {p.text}
        </span>
      ))}
    </span>
  );
}

/**
 * Says in words what each time is, on every row: no legend to learn. A located bus is a minute
 * estimate; otherwise it is the timetable. The next bus of the same line reads as "luego".
 */
function RowStatus({ items, now }: { items: StopArrival[]; now: number }) {
  const first = items[0];
  if (!first || first.cancelled) return null;
  const live = first.kind === "live";
  const next = items[1];
  const after = next
    ? next.kind === "live"
      ? `luego ${minutesUntil(next.expectedAt, now)} min`
      : `luego a las ${formatClock(next.scheduledAt)}`
    : null;
  return (
    <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">
      {live ? (
        <span aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-full bg-located align-[1px]" />
      ) : (
        <svg
          aria-hidden
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="mr-1 inline align-[-1px]"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      )}
      {live ? "Autobús localizado" : "Según horario"}
      {after && ` · ${after}`}
    </span>
  );
}

const ARRIVALS_POLL_MS = 20_000;

export function useArrivals(stopId: string | null) {
  return useApi<StopArrivals>(
    stopId ? `arrivals:${stopId}` : null,
    ARRIVALS_POLL_MS,
  );
}

/** The first arrival of a line reads big; the next one is said in words below the destination. */
function Minutes({ a, now }: { a: StopArrival; now: number }) {
  if (a.cancelled) {
    return (
      <span className="text-[14px] font-medium text-amber line-through">
        {formatClock(a.scheduledAt)}
      </span>
    );
  }
  const m = minutesUntil(a.expectedAt, now);
  const live = a.kind === "live";
  const label = live
    ? `${m === 0 ? "llegando" : `${m} minutos`}, estimado en directo`
    : `a las ${formatClock(a.scheduledAt)}, según horario`;
  if (!live) {
    return (
      <span
        aria-label={label}
        className="tnum text-[16px] font-medium text-ink-2"
      >
        {formatClock(a.scheduledAt)}
      </span>
    );
  }
  // The API flags every live estimate as "inaccurate" (42 of 42 in a sample, 12 Nov 2026), so the
  // flag says nothing and is not shown. Measured error with a located bus: about ±30 s.
  return (
    <span aria-label={label} className="tnum inline-flex items-baseline">
      {m === 0 ? (
        <span className="live-chip brand-title text-[20px] leading-none">
          ya
        </span>
      ) : (
        <span className="live-chip">
          <span className="brand-title text-[20px] leading-none">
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
  direction: DirectionId | null;
  headsign: string | null;
  items: StopArrival[];
}

function group(arrivals: StopArrival[]): Group[] {
  const map = new Map<string, Group>();
  for (const a of arrivals) {
    const key = `${a.lineId}|${a.direction ?? "?"}`;
    const g = map.get(key) ?? {
      key,
      lineId: a.lineId,
      direction: a.direction,
      headsign: a.headsign,
      items: [],
    };
    g.items.push(a);
    map.set(key, g);
  }
  return [...map.values()].sort(
    (x, y) =>
      Date.parse(x.items[0].expectedAt) - Date.parse(y.items[0].expectedAt),
  );
}

/** Today's timetable of every line at the stop (one request per line and day, shared cache). */
/** Line id → its timetable, or null when it could not be loaded (so callers know it has answered). */
function useStopTimetables(
  stop: BusStop | undefined,
  date?: string | null,
): Map<string, LineTimetable | null> {
  const [tables, setTables] = useState<Map<string, LineTimetable | null>>(
    new Map(),
  );
  // date === null: not wanted (yet); undefined: today.
  const ids = date === null ? "" : (stop?.lineIds.join(",") ?? "");
  useEffect(() => {
    let alive = true;
    setTables(new Map());
    for (const id of ids ? ids.split(",") : []) {
      request(date ? `timetable:${id}:${date}` : `timetable:${id}`)
        .then((env) => {
          if (alive)
            setTables((m) => new Map(m).set(id, env.data as LineTimetable));
        })
        .catch(() => {
          // No timetable: no last-bus warning or first-bus time for that line.
          if (alive) setTables((m) => new Map(m).set(id, null));
        });
    }
    return () => {
      alive = false;
    };
  }, [ids, date]);
  return tables;
}

const toLocal = (iso: string) => nowMinutesLocal(new Date(iso));

/** When the last bus of a line and direction passes this stop today, if known. */
function lastFor(
  line: BusLine | undefined,
  direction: DirectionId | null,
  stop: BusStop | undefined,
  tables: Map<string, LineTimetable | null>,
  items: StopArrival[],
  nowMin: number,
) {
  if (!line || !direction || !stop) return null;
  const dir = line.directions.find((d) => d.id === direction);
  const tdir = tables
    .get(line.id)
    ?.directions.find((d) => d.direction === direction);
  if (!dir || !tdir) return null;
  return lastBusAtStop(tdir, dir, stop, items, nowMin, toLocal);
}

/**
 * Taxi lines, listed in La Rioja's public directory of transport services and on Camino guides.
 * Kept to the two city-wide dispatch numbers; a number that stops working is easy to swap here.
 */
const TAXIS = [
  { name: "Radio Taxi", tel: "+34941222122", shown: "941 22 21 22" },
  { name: "Tele Taxi", tel: "+34941505050", shown: "941 50 50 50" },
];

/** When no bus is coming: a taxi, or another way to get there. */
function Alternatives({ stop }: { stop: BusStop }) {
  const at = `${stop.lat},${stop.lon}`;
  const row =
    "flex min-h-[48px] items-center gap-3 px-4 text-[15px] font-medium text-ink active:bg-white/50";
  return (
    <section className="mt-4" aria-labelledby="alt-title">
      <h3 id="alt-title" className="brand-title mb-2 px-1 text-[17px]">
        Otras formas de ir
      </h3>
      <ul className="list-card">
        {TAXIS.map((t) => (
          <li key={t.tel}>
            <a href={`tel:${t.tel}`} className={row}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                aria-hidden
                className="shrink-0 text-accent"
              >
                <path
                  d="M5 16v-4l2-5h10l2 5v4M5 16h14M5 16v2m14-2v2M7.5 13.5h.01M16.5 13.5h.01M10 7V5h4v2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="min-w-0 flex-1">Llamar a {t.name}</span>
              <span className="tnum text-[14px] text-ink-2">{t.shown}</span>
            </a>
          </li>
        ))}
        <li>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${at}`}
            target="_blank"
            rel="noopener noreferrer"
            className={row}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              aria-hidden
              className="shrink-0 text-accent"
            >
              <path
                d="M12 21s-6-5.5-6-11a6 6 0 1112 0c0 5.5-6 11-6 11z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <circle cx="12" cy="10" r="2.2" fill="currentColor" />
            </svg>
            <span className="min-w-0 flex-1">
              Cómo llegar desde aquí en Google Maps
            </span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              aria-hidden
              className="shrink-0 text-ink-3"
            >
              <path
                d="M8 16L16 8M9 8h7v7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </a>
        </li>
      </ul>
    </section>
  );
}

/** The measured typical error in minutes, loaded only where the legend is shown. */
function useHeadlineRate(on: boolean): number | null {
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    void loadAccuracy().then((a) => alive && setRate(headlineError(a)));
    return () => {
      alive = false;
    };
  }, [on]);
  return rate;
}

/** How long before the last bus the warning appears. */
const LAST_WARN_MIN = Number(process.env.NEXT_PUBLIC_LAST_WARN_MIN) || 90;

function BellMark() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-label="Con aviso" role="img" className="mr-1 inline -translate-y-px text-accent">
      <path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0" fill="currentColor" />
    </svg>
  );
}

/** On the stop page a row opens (tap anywhere on it) to set a wait alert; elsewhere it is static. */
function RowBody({
  expandable,
  expanded,
  onToggle,
  children,
}: {
  expandable: boolean;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  if (!expandable) return <>{children}</>;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="-my-2.5 flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
    >
      {children}
    </button>
  );
}

/**
 * For screen readers: the next bus, announced when it changes. Exact minutes once it is 5 or less,
 * rounded to five before that, so VoiceOver speaks every few minutes rather than every minute.
 */
function SpokenNext({ arrivals }: { arrivals: StopArrival[] }) {
  const { lineById, now } = useTransit();
  const next = arrivals
    .filter((a) => !a.cancelled && Date.parse(a.expectedAt) >= now - 30_000)
    .sort((a, b) => Date.parse(a.expectedAt) - Date.parse(b.expectedAt))[0];
  let text = "";
  if (next) {
    const m = minutesUntil(next.expectedAt, now);
    const when =
      m === 0 ? "está llegando" : m <= 5 ? `llega en ${m} ${m === 1 ? "minuto" : "minutos"}` : `llega en unos ${Math.round(m / 5) * 5} minutos`;
    const code = lineById.get(next.lineId)?.code ?? next.lineId;
    text = `Próximo autobús: línea ${code}${next.headsign ? `, hacia ${next.headsign}` : ""}, ${when}${next.kind === "live" ? "" : ", según horario"}.`;
  }
  return (
    <p className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </p>
  );
}

const WAIT_OPTIONS = [3, 5, 10];

/** "Avísame cuando falten 3 / 5 / 10 min": follows the first bus that is still further away than that. */
function WaitPicker({ stopId, g, now }: { stopId: string; g: Group; now: number }) {
  const wait = useWait();
  if (sameRow(wait, stopId, g.lineId, g.direction) && wait) {
    return (
      <div className="flex items-center justify-between gap-3 px-3.5 pb-3 text-[14px]">
        <span className="text-ink-2">
          Te aviso cuando falten <b className="whitespace-nowrap font-semibold text-ink">{wait.minutes} min</b>.
        </span>
        <button
          type="button"
          onClick={endWait}
          aria-label="Quitar el aviso"
          className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-2 font-semibold text-accent"
        >
          Quitar
        </button>
      </div>
    );
  }
  const options = WAIT_OPTIONS.map((m) => ({
    m,
    bus: g.items.find((a) => !a.cancelled && Date.parse(a.expectedAt) - now > m * 60_000 + 30_000),
  }));
  const any = options.some((o) => o.bus);
  return (
    <div className="px-3.5 pb-3">
      <p className="text-[13px] text-ink-2">
        {any ? "Avísame cuando falten" : "Llega enseguida: no da tiempo a avisarte."}
      </p>
      {any && (
        <div className="mt-1.5 flex gap-2">
          {options.map(({ m, bus }) => (
            <button
              key={m}
              type="button"
              disabled={!bus}
              onClick={() =>
                bus &&
                startWait({
                  stopId,
                  lineId: g.lineId,
                  direction: g.direction,
                  headsign: g.headsign,
                  minutes: m,
                  expectedAt: Date.parse(bus.expectedAt),
                  scheduled: bus.kind !== "live",
                })
              }
              className="tnum min-h-[44px] flex-1 rounded-full bg-accent-soft text-[15px] font-semibold text-accent disabled:opacity-40"
            >
              {m} min
            </button>
          ))}
        </div>
      )}
      {any && options.some((o) => o.bus && o.bus !== g.items[0]) && (
        <p className="mt-1.5 text-[12px] text-ink-3">Si el primero llega antes, te aviso del siguiente.</p>
      )}
    </div>
  );
}

export function ArrivalsBoard({
  stopId,
  limit,
  only,
  legend = false,
  alternatives = true,
  alerts = false,
}: {
  stopId: string;
  limit?: number;
  only?: string[];
  /** How to read the times; shown once, on the stop page, not under every board. */
  legend?: boolean;
  /** Taxis and Google Maps when no bus is coming; once per screen. */
  alternatives?: boolean;
  /** Rows open to "avísame cuando falten X min" (the stop page). */
  alerts?: boolean;
}) {
  // A favourite can keep just some lines and directions ("lineId|direction").
  const keep = (lineId: string, direction: DirectionId | null) =>
    !only ||
    only.length === 0 ||
    only.includes(`${lineId}|${direction}`) ||
    (direction === null && only.some((k) => k.startsWith(`${lineId}|`)));
  const { lineById, stopById, now } = useTransit();
  const res = useArrivals(stopId);
  const rate = useHeadlineRate(legend);
  const wait = useWait();
  const [open, setOpen] = useState<string | null>(null);
  const geo = useLocation();
  const stop = stopById.get(stopId);
  const tables = useStopTimetables(stop);
  // Service-day frame: after midnight, keep counting from yesterday (24:xx) like the timetable does.
  const rawNowMin = nowMinutesLocal(new Date(now));
  const nowMin = rawNowMin < 4 * 60 ? rawNowMin + 24 * 60 : rawNowMin;
  // The next service day, asked for only in the evening and at night (when lines start to finish).
  const afterMidnight = rawNowMin < 4 * 60;
  const nextDay = afterMidnight
    ? serviceDate(new Date(now))
    : serviceDate(new Date(now + 24 * 3_600_000));
  const nextTables = useStopTimetables(
    stop,
    rawNowMin >= 19 * 60 || afterMidnight ? nextDay : null,
  );
  const nextWord = afterMidnight ? "hoy" : "mañana";
  const metres = geo.status === "ok" && stop ? distanceM(geo, stop) : null;
  const walk = metres !== null ? walkMinutes(metres) : null;
  // Per-bus advice only when walking there makes sense.
  const advise =
    walk !== null &&
    metres !== null &&
    metres >= AT_STOP_M &&
    walk <= MAX_WALK_MIN
      ? walk
      : null;

  if (res.loading && !res.data) return <Skeleton rows={3} />;
  if (res.error && !res.data)
    return <ErrorNote onRetry={res.refresh}>{res.error}</ErrorNote>;
  const upcoming = (res.data?.arrivals ?? []).filter(
    (a) =>
      Date.parse(a.expectedAt) >= now - 60_000 && keep(a.lineId, a.direction),
  );
  const allGroups = group(upcoming);
  // Lines that will not pass again today: their last bus has gone (finished), or they do not run
  // today at all (noService, e.g. the night buses on a weekday, whose timetable comes empty).
  // Kept apart: "ya no pasan" in the morning wrongly suggests the owl buses already went by.
  const finished: BusLine[] = [];
  const noService: BusLine[] = [];
  if (stop) {
    for (const id of stop.lineIds) {
      const line = lineById.get(id);
      const t = tables.get(id);
      if (!line || !t || allGroups.some((g) => g.lineId === id)) continue;
      if (only && only.length > 0 && !only.some((k) => k.startsWith(`${id}|`)))
        continue;
      if (t.directions.every((d) => d.departures.length === 0)) {
        noService.push(line);
        continue;
      }
      const lasts = line.directions
        .filter(
          (d) =>
            d.stopIds.includes(stop.id) &&
            d.stopIds[d.stopIds.length - 1] !== stop.id,
        )
        .map((d) => lastFor(line, d.id, stop, tables, [], nowMin));
      if (
        lasts.length > 0 &&
        lasts.every((l) => l === null || l.at < nowMin - 3)
      )
        finished.push(line);
    }
  }
  // First bus of the next service day for each finished line (approximate: distance-based).
  const firstNext = new Map<string, number>();
  if (stop) {
    for (const line of finished) {
      const t = nextTables.get(line.id);
      if (!t) continue;
      const times = line.directions
        .filter(
          (d) =>
            d.stopIds.includes(stop.id) &&
            d.stopIds[d.stopIds.length - 1] !== stop.id,
        )
        .map((d) => {
          const td = t.directions.find((x) => x.direction === d.id);
          return td ? firstBusAtStop(td, d, stop) : null;
        })
        .filter((m): m is number => m !== null);
      if (times.length > 0) firstNext.set(line.id, Math.min(...times));
    }
  }
  // Wait for every finished line's next-day timetable: a partial answer would name the wrong first bus.
  const nextReady = finished.every((l) => nextTables.has(l.id));
  const firstRow =
    nextReady && firstNext.size > 0 ? (
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>Primero {nextWord}, aprox.:</span>
        {finished
          .filter((l) => firstNext.has(l.id))
          .sort((a, b) => firstNext.get(a.id)! - firstNext.get(b.id)!)
          .map((l) => (
            <span key={l.id} className="inline-flex items-center gap-1">
              <LineBadge line={l} size={11} />
              <span className="tnum font-medium text-ink">
                {displayClock(minutesToClock(firstNext.get(l.id)!))}
              </span>
            </span>
          ))}
      </p>
    ) : null;
  const finishedNote =
    finished.length > 0 || noService.length > 0 ? (
      <div className="mt-2 space-y-1 px-1 text-[12.5px] text-ink-2">
        {finished.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5">
            Ya no pasan hoy:
            {finished.map((l) => (
              <LineBadge key={l.id} line={l} size={11} />
            ))}
          </p>
        )}
        {finished.length > 0 && firstRow}
        {noService.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5">
            {noService.every((l) => l.isNight) ? "Hoy no circulan los búhos:" : "Hoy no circulan:"}
            {noService.map((l) => (
              <LineBadge key={l.id} line={l} size={11} />
            ))}
          </p>
        )}
      </div>
    ) : null;
  const earliest = nextReady
    ? [...firstNext.entries()].sort((a, b) => a[1] - b[1])[0]
    : undefined;
  if (upcoming.length === 0) {
    const watched =
      only && only.length > 0
        ? new Set(only.map((k) => k.split("|")[0])).size
        : stop?.lineIds.length;
    const allDone = stop && finished.length + noService.length === watched;
    const noneToday = stop && noService.length === watched;
    return (
      <>
        <Empty
          title={
            noneToday
              ? "Hoy no pasan autobuses por esta parada"
              : allDone
              ? only && only.length > 0
                ? "Tus autobuses ya no pasan hoy por esta parada"
                : "Ya no pasan más autobuses hoy por esta parada"
              : "Sin autobuses en los próximos 90 minutos"
          }
        >
          {allDone
            ? earliest
              ? `El primero de ${nextWord} pasa hacia las ${displayClock(minutesToClock(earliest[1]))} (línea ${lineById.get(earliest[0])?.code ?? earliest[0]}).`
              : "Mañana vuelven a pasar; consulta el horario de cada línea."
            : "Puede que el servicio haya terminado por hoy. Consulta el horario de cada línea."}
        </Empty>
        {/* Everything has finished: the title says so; only the next day's first buses remain. */}
        {allDone
          ? firstRow && (
              <div className="mt-2 px-1 text-[12.5px] text-ink-2">
                {firstRow}
              </div>
            )
          : finishedNote}
        {stop && alternatives && <Alternatives stop={stop} />}
      </>
    );
  }
  const groups = allGroups.slice(0, limit);

  return (
    <div>
      {legend && <SpokenNext arrivals={upcoming} />}
      <WalkStrip walk={walk} metres={metres} status={geo.status} />
      <ul className="list-card">
        {groups.map((g) => {
          const line = lineById.get(g.lineId);
          const parts: { text: string; tone: string }[] = [];
          const last = lastFor(
            line,
            g.direction,
            stop,
            tables,
            g.items,
            nowMin,
          );
          if (
            last &&
            last.at - nowMin <= LAST_WARN_MIN &&
            last.at >= nowMin - 3
          ) {
            // Is one of the buses on screen the last one? Learnt times match to the minute.
            const tol = last.learnt ? 2 : 6;
            const shown = g.items
              .slice(0, 2)
              .map((a) => localMinutes(a.scheduledAt, nowMin, toLocal));
            const latest = Math.max(
              ...g.items.map((a) =>
                localMinutes(a.scheduledAt, nowMin, toLocal),
              ),
            );
            const match = shown.findIndex(
              (m) => Math.abs(m - last.at) <= tol && m >= latest - tol,
            );
            const when = displayClock(minutesToClock(last.at));
            const text =
              match === 0
                ? "Último del día"
                : match === 1
                  ? "El siguiente es el último"
                  : `Último: ${last.learnt ? "" : "≈ "}${when}`;
            parts.push({ text, tone: "font-semibold text-amber" });
          }
          const advice =
            advise !== null ? catchFor(g.items, advise, now) : null;
          const waiting = sameRow(wait, stopId, g.lineId, g.direction);
          if (advice) parts.push(advice);
          return (
            <li key={g.key}>
            <div className="flex min-h-[56px] items-center gap-3 px-3.5 py-2.5">
              {line ? (
                <Link
                  href={lineHref(line.id)}
                  aria-label={`Línea ${line.code}`}
                  className="tap shrink-0"
                >
                  <LineBadge line={line} size={15} />
                </Link>
              ) : (
                <span className="badge bg-rule text-ink">{g.lineId}</span>
              )}
              <RowBody
                expandable={alerts}
                expanded={open === g.key}
                onToggle={() => setOpen(open === g.key ? null : g.key)}
              >
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block text-[16px] font-medium leading-tight">
                    {waiting && <BellMark />}
                    {g.headsign ? g.headsign : "Sentido desconocido"}
                  </span>
                  <RowStatus items={g.items} now={now} />
                  <Subline parts={parts} />
                </span>
                <span className="shrink-0">
                  {g.items[0] && <Minutes a={g.items[0]} now={now} />}
                </span>
              </RowBody>
            </div>
            {alerts && open === g.key && <WaitPicker stopId={stopId} g={g} now={now} />}
            </li>
          );
        })}
      </ul>
      {finishedNote}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[12px] text-ink-2">
        {legend && rate !== null && <span>Los minutos son una estimación: suelen fallar ±{rate} min.</span>}
        <Updated iso={res.data?.fetchedAt ?? null} now={now} />
      </div>
      {res.stale && (
        <p className="mt-2 text-[12px] text-amber">
          El servicio municipal no responde; se muestran los últimos datos.
        </p>
      )}
    </div>
  );
}
