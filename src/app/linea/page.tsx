"use client";

import { NoticeBanner } from "@/components/notices";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { type PlacedVehicle, useTransit } from "@/components/transit-context";
import { useApi } from "@/components/use-api";
import { BackLink, Empty, ErrorNote, FavouriteButton, LineBadge, SectionTitle, Skeleton } from "@/components/ui";
import type { BusLine, DirectionId, LineTimetable } from "@/lib/domain";
import { serviceStatus, statusCopy } from "@/lib/service";
import { ago, clockToMinutes, displayClock, minutesUntil, nowMinutesLocal } from "@/lib/time";
import { stopHref } from "@/lib/routes";

function DirectionSwitch({ line }: { line: BusLine }) {
  const { lineDirection, setLineDirection } = useTransit();
  if (line.directions.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="Sentido" className="mt-4 grid grid-cols-2 gap-1 rounded-[20px] bg-ink/[0.07] p-[3px]">
      {line.directions.map((d) => {
        const on = d.id === lineDirection;
        return (
          <button
            key={d.id}
            role="radio"
            aria-checked={on}
            onClick={() => setLineDirection(d.id)}
            className={`min-h-[48px] rounded-[17px] px-3 py-2 text-left text-[14px] leading-tight md:text-[13px] ${
              on ? "bg-white/95 font-semibold shadow-[0_2px_8px_rgb(20_24_27/0.12)]" : "text-ink-2 hover:text-ink"
            }`}
          >
            <span className="block text-[11px] font-normal text-ink-3">Hacia</span>
            {d.headsign}
          </button>
        );
      })}
    </div>
  );
}

/** The route as a vertical strip in the line's colour, with each tracked bus placed before its next stop. */
function StopStrip({ line, direction, vehicles }: { line: BusLine; direction: DirectionId; vehicles: PlacedVehicle[] }) {
  const { stopById, selectVehicle, now } = useTransit();
  const dir = line.directions.find((d) => d.id === direction);
  if (!dir) return null;
  const byNextStop = new Map<string, PlacedVehicle[]>();
  for (const v of vehicles) {
    if (v.direction !== direction || !v.nextStopId || v.offRoute) continue;
    byNextStop.set(v.nextStopId, [...(byNextStop.get(v.nextStopId) ?? []), v]);
  }
  return (
    <ol className="relative">
      {dir.stopIds.map((id, i) => {
        const stop = stopById.get(id);
        const buses = byNextStop.get(id) ?? [];
        const terminal = i === 0 || i === dir.stopIds.length - 1;
        return (
          <li key={`${id}-${i}`} className="relative pl-9">
            {/* rail */}
            <span
              aria-hidden
              className="absolute left-[13px] w-[5px]"
              style={{
                background: line.colour.fill,
                top: i === 0 ? "50%" : 0,
                bottom: i === dir.stopIds.length - 1 ? "50%" : 0,
              }}
            />
            {buses.map((v) => (
              <button
                key={v.id}
                onClick={() => selectVehicle(v.id)}
                className="relative -ml-9 flex min-h-[44px] w-full items-center gap-2 py-1 pl-[5px] text-left text-[12px] text-ink-2"
                aria-label={`Autobús ${v.id} llegando a ${stop?.name ?? id}`}
              >
                <span className="badge relative z-[1] text-[11px]" data-night={line.isNight} style={{ background: line.colour.fill, color: line.colour.onFill, boxShadow: "0 0 0 2px var(--paper-raised)" }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
                    <path d="M5 16V7a3 3 0 013-3h8a3 3 0 013 3v9M5 16h14M5 16v2m14-2v2M8 13h.01M16 13h.01M5 10h14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
                <span className={v.state === "stale" ? "text-amber" : "tnum"}>
                  {v.state === "stale"
                    ? `Sin actualizar, ${ago(v.recordedAt, now)}`
                    : v.nextStopExpectedAt
                      ? minutesUntil(v.nextStopExpectedAt, now) === 0
                        ? "Llegando a la parada"
                        : `Llega en ${minutesUntil(v.nextStopExpectedAt, now)} min`
                      : "En camino"}
                </span>
              </button>
            ))}
            <Link href={stopHref(id)} className="group flex min-h-[44px] items-center gap-3 py-2 active:bg-white/60">
              <span
                aria-hidden
                className={`absolute left-[9px] z-[1] rounded-full bg-surface ${terminal ? "h-[13px] w-[13px] border-[3px]" : "h-[11px] w-[11px] border-[2.5px]"}`}
                style={{ borderColor: line.colour.ink, marginLeft: terminal ? 0 : 1 }}
              />
              <span className={`flex-1 text-[14px] group-hover:underline ${terminal ? "font-semibold" : ""}`}>
                {stop?.name ?? `Parada ${id}`}
              </span>
              <span className="tnum text-[12px] text-ink-3">{id}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function Timetable({ timetable, direction }: { timetable: LineTimetable; direction: DirectionId }) {
  const { now } = useTransit();
  const [showAll, setShowAll] = useState(false);
  const d = timetable.directions.find((x) => x.direction === direction) ?? timetable.directions[0];
  if (!d) return <Empty title="Hoy no hay salidas programadas" />;
  const nowMin = nowMinutesLocal(new Date(now));
  const nextIdx = d.departures.findIndex((t) => clockToMinutes(t) >= nowMin);
  const upcoming = nextIdx === -1 ? [] : d.departures.slice(nextIdx);
  const shown = showAll ? d.departures : upcoming.slice(0, 12);
  // The city timetable sometimes has 0-minute bands: leave them out.
  const bands = d.frequencies.filter((f) => f.intervalMinutes > 0);

  return (
    <div>
      {bands.length > 0 && (
        <ul className="mb-3 space-y-1 text-[14px]">
          {bands.map((f, i) => (
            <li key={i} className="tnum flex justify-between gap-3">
              <span className="text-ink-2">
                {displayClock(f.first)}–{displayClock(f.last)}
              </span>
              <span className="font-medium">
                cada {f.intervalMinutes}
                {f.intervalMaxMinutes && f.intervalMaxMinutes !== f.intervalMinutes ? `–${f.intervalMaxMinutes}` : ""} min
              </span>
            </li>
          ))}
        </ul>
      )}
      {shown.length === 0 ? (
        <p className="text-[14px] text-ink-2">No quedan salidas hoy en este sentido.</p>
      ) : (
        <ul className="tnum grid grid-cols-5 gap-x-2 gap-y-1.5 text-[14px]">
          {shown.map((t, i) => {
            const past = clockToMinutes(t) < nowMin;
            const next = !showAll ? i === 0 : i === nextIdx;
            return (
              <li key={`${t}-${i}`} className={`${past ? "text-ink-3" : ""} ${next ? "font-semibold text-accent" : ""}`}>
                {displayClock(t)}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 flex items-center justify-between text-[12px] text-ink-3">
        <span>Salidas desde la primera parada del recorrido, según el horario de hoy.</span>
        {d.departures.length > 12 && (
          <button onClick={() => setShowAll((s) => !s)} className="font-medium text-ink-2 underline underline-offset-2">
            {showAll ? "Ver próximas" : `Ver las ${d.departures.length}`}
          </button>
        )}
      </div>
    </div>
  );
}

/** "112 salidas" for the summary row of the timetable. */
function timetableSummary(timetable: LineTimetable, direction: DirectionId): string {
  const d = timetable.directions.find((x) => x.direction === direction) ?? timetable.directions[0];
  if (!d || d.departures.length === 0) return "Sin salidas";
  return `${displayClock(d.departures[0])}–${displayClock(d.departures[d.departures.length - 1])} · ${d.departures.length} salidas`;
}

function LinePage() {
  const id = useSearchParams().get("id") ?? "";
  const { network, networkError, lineById, vehicles, lineDirection, setLineDirection, favourites, toggleFavouriteLine, now, vehiclesState, mode } =
    useTransit();
  const line = lineById.get(id);
  const timetable = useApi<LineTimetable>(line ? `timetable:${line.id}` : null);

  useEffect(() => {
    if (line && !line.directions.some((d) => d.id === lineDirection)) setLineDirection(line.directions[0]?.id ?? "ida");
  }, [line, lineDirection, setLineDirection]);

  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={8} />;
  if (!line) {
    return (
      <>
        <div className="hidden md:block">
          <BackLink href="/lineas">Líneas</BackLink>
        </div>
        <Empty title={`No existe la línea ${id}`}>Puede que haya cambiado tras una reorganización del servicio.</Empty>
      </>
    );
  }

  const mine = vehicles.filter((v) => v.lineId === line.id);
  const inDir = mine.filter((v) => v.direction === lineDirection);
  const status = timetable.data ? serviceStatus(timetable.data, nowMinutesLocal(new Date(now))) : null;

  return (
    <div>
      <div className="hidden md:block">
        <BackLink href="/lineas">Líneas</BackLink>
      </div>
      <div className="flex items-start gap-3 px-1 pr-10 md:pr-1">
        <LineBadge line={line} size={26} />
        <h1 className="min-w-0 flex-1 text-[24px] brand-title leading-[1.1]">{line.name}</h1>
      </div>
      {/* Name on its own line; service status and Guardar underneath, Guardar to the right. */}
      <div className="mt-2 flex items-start justify-between gap-3 px-1">
        <p className="tnum min-w-0 pt-2.5 text-[13px] text-ink-2">
          {status ? statusCopy(status) : timetable.loading ? "Consultando horario…" : "Horario no disponible"}
        </p>
        <FavouriteButton
          active={favourites.lines.includes(line.id)}
          onClick={() => toggleFavouriteLine(line.id)}
          label={`la línea ${line.code}`}
        />
      </div>
      {/* A current disruption on this line (official notices), only when there is one. */}
      <NoticeBanner lineIds={[line.id]} />

      <DirectionSwitch line={line} />

      <SectionTitle
        aside={
          <span className="tnum text-[12px] text-ink-3">
            {mode === "demo"
              ? `${inDir.length} en la grabación`
              : vehiclesState === "unavailable"
                ? "Posiciones no disponibles"
                : `${inDir.length} ${inDir.length === 1 ? "autobús" : "autobuses"} en este sentido`}
          </span>
        }
      >
        Recorrido
      </SectionTitle>
      <StopStrip line={line} direction={lineDirection} vehicles={mine} />

      {/* The full day stays one quiet row until asked for: the live strip above is what matters. */}
      {timetable.data ? (
        <details className="group mt-5 list-card">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
            <span>Horario de hoy</span>
            <span className="tnum flex items-center gap-2 text-[13px] font-normal text-ink-3">
              {timetableSummary(timetable.data, lineDirection)}
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden className="transition-transform group-open:rotate-180">
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
          </summary>
          <div className="border-t border-rule px-4 pb-4 pt-3">
            <Timetable timetable={timetable.data} direction={lineDirection} />
          </div>
        </details>
      ) : timetable.error ? (
        <div className="mt-5">
          <ErrorNote onRetry={timetable.refresh}>{timetable.error}</ErrorNote>
        </div>
      ) : null}
    </div>
  );
}

/** useSearchParams needs a Suspense boundary in a static export. */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton rows={8} />}>
      <LinePage />
    </Suspense>
  );
}
