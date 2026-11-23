"use client";

import Link from "next/link";
import { useState } from "react";
import type { BusVehicle } from "@/lib/domain";
import { ago, formatClock, minutesUntil } from "@/lib/time";
import { endTrip, startTrip, useTrip, useUpcoming } from "./trip";
import { useTransit } from "./transit-context";
import { DemoTag, LineBadge, StatusPill } from "./ui";
import { stopHref, lineHref } from "@/lib/routes";

// The API marks nearly every estimate as "inaccurate"; field tests put these within ±30 s, so the
// flag is not used to hedge the copy.
function delayCopy(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m >= 2) return `${m} min de retraso`;
  if (m <= -2) return `${-m} min adelantado`;
  return "A su hora";
}

function NextStopEta({ iso, now, rough }: { iso: string; now: number; rough: boolean }) {
  const m = minutesUntil(iso, now);
  const label = m === 0 ? `Llegando, hacia las ${formatClock(iso)}` : `Llega en ${m} minutos, a las ${formatClock(iso)}`;
  return (
    <span className="shrink-0 text-right" aria-label={label}>
      <span className="tnum brand-title block text-[24px] leading-none">
        {m === 0 ? "Ya" : `${rough ? "≈" : ""}${m}`}
        {m > 0 && <span className="ml-0.5 text-[12px] font-normal text-ink-2">min</span>}
      </span>
      <span className="tnum mt-1 block text-[12px] text-ink-3">{formatClock(iso)}</span>
    </span>
  );
}

function BellIcon({ on }: { on: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0"
        fill={on ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The stops still ahead of this bus with an estimated time, and a bell on each: "tell me when we
 * get there". Times past the next stop are estimates (average city speed plus the measured bias),
 * hence "hacia".
 */
function UpcomingStops({ v }: { v: BusVehicle }) {
  const upcoming = useUpcoming(v).slice(1); // the next stop has its own card above
  const trip = useTrip();
  const [all, setAll] = useState(false);
  if (upcoming.length === 0) return null;
  const shown = all ? upcoming : upcoming.slice(0, 4);
  const mine = trip && trip.vehicleId === v.id ? trip.stopId : null;
  return (
    <div className="mt-3">
      <p className="px-1 text-[12px] text-ink-3">
        Siguientes paradas · toca <span aria-hidden>la campana</span> para que te avise al llegar
      </p>
      <ul className="list-card mt-1.5">
        {shown.map((u) => {
          const on = mine === u.stop.id;
          return (
            <li key={u.stop.id} className="flex items-center gap-2 pl-3.5">
              <Link href={stopHref(u.stop.id)} className="min-w-0 flex-1 py-2.5">
                <span className="block truncate text-[15px]">{u.stop.name}</span>
                {on && <span className="block text-[12px] font-medium text-accent">Te aviso antes de llegar</span>}
              </Link>
              <span className="tnum shrink-0 text-[13px] text-ink-2" aria-label={`hacia las ${formatClock(new Date(u.at).toISOString())}`}>
                hacia {formatClock(new Date(u.at).toISOString())}
              </span>
              <button
                type="button"
                aria-pressed={on}
                aria-label={on ? `Quitar el aviso de ${u.stop.name}` : `Avísame al llegar a ${u.stop.name}`}
                onClick={() => (on ? endTrip() : startTrip(v, u.stop.id))}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${on ? "text-accent" : "text-ink-3 hover:text-ink"}`}
              >
                <BellIcon on={on} />
              </button>
            </li>
          );
        })}
      </ul>
      {upcoming.length > 4 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-1 inline-flex min-h-[44px] items-center px-1 text-[14px] font-medium text-accent"
        >
          {all ? "Ver menos" : `Ver las ${upcoming.length} paradas hasta el final`}
        </button>
      )}
    </div>
  );
}

export function VehiclePanel() {
  const { vehicles, selectedVehicleId, selectVehicle, lineById, stopById, now, mode } = useTransit();
  const v = vehicles.find((x) => x.id === selectedVehicleId);
  if (!v) return null;
  const line = lineById.get(v.lineId);
  if (!line) return null;
  const dir = line.directions.find((d) => d.id === v.direction);
  const next = v.nextStopId ? stopById.get(v.nextStopId) : undefined;
  const delay = delayCopy(v.delaySeconds);

  return (
    <section
      aria-label={`Autobús de la línea ${line.code}`}
      className="pointer-events-auto w-full pt-1 md:glass-strong md:max-w-[360px] md:rounded-[28px] md:p-4"
    >
      <div className="flex items-start gap-3 pr-9 md:pr-0">
        <LineBadge line={line} size={18} />
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-bold leading-tight tracking-[-0.01em]">
            {dir ? `Hacia ${dir.headsign}` : "Sentido desconocido"}
          </p>
          <p className="text-[13px] text-ink-2">{line.name}</p>
        </div>
        <button
          onClick={() => selectVehicle(null)}
          aria-label="Cerrar"
          className="-mr-2 -mt-2 hidden h-11 w-11 place-items-center rounded-full text-ink-2 hover:bg-white/60 md:grid"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
      </div>

      {v.offRoute ? (
        <p className="mt-4 rounded-[var(--radius-s)] bg-amber-soft px-3 py-2 text-[14px] text-amber">
          Fuera de su recorrido: puede ir desviado o hacia cocheras. No se estima su llegada.
        </p>
      ) : next ? (
        <Link
          href={stopHref(next.id)}
          className="list-card mt-4 flex items-center gap-3 px-3.5 py-3 hover:bg-white/70"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] text-ink-3">Próxima parada</span>
            <span className="block truncate text-[15px] font-semibold">{next.name}</span>
          </span>
          {v.nextStopExpectedAt && <NextStopEta iso={v.nextStopExpectedAt} now={now} rough={false} />}
        </Link>
      ) : (
        <p className="mt-4 text-[14px] text-ink-2">Detenido en una parada o sin dato de la siguiente.</p>
      )}

      {!v.offRoute && <UpcomingStops v={v} />}

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
        <dt className="text-ink-3">Puntualidad</dt>
        <dd>{delay}</dd>
        <dt className="text-ink-3">Posición GPS</dt>
        <dd className="tnum">{ago(v.recordedAt, now)}</dd>
        <dt className="text-ink-3">Vehículo</dt>
        <dd className="tnum">{v.id}</dd>
      </dl>

      <div className="mt-4 flex items-center justify-between">
        {mode === "demo" ? <DemoTag /> : <StatusPill state={v.state} />}
        <Link
          href={lineHref(line.id)}
          className="inline-flex min-h-[44px] items-center rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent hover:opacity-90 md:min-h-0 md:py-1.5 md:text-[13px]"
        >
          Ver línea {line.code}
        </Link>
      </div>
    </section>
  );
}
