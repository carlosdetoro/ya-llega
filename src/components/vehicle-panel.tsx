"use client";

import Link from "next/link";
import { ago, formatClock, minutesUntil } from "@/lib/time";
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
