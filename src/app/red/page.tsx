"use client";

import { PayLink } from "@/components/pay-link";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTransit, type PlacedVehicle } from "@/components/transit-context";
import { useNotices } from "@/components/notices";
import { LineStatus } from "@/components/line-status";
import { useApi } from "@/components/use-api";
import { ErrorNote, LineBadge, PageBack, SectionTitle, Skeleton } from "@/components/ui";
import type { BusLine, LineTimetable } from "@/lib/domain";
import { lineHref } from "@/lib/routes";
import { biasFor, loadAccuracy, type Accuracy } from "@/lib/accuracy";
import { ago, clockToMinutes, nowMinutesLocal } from "@/lib/time";

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** "Puntual", "+2 min", "−1 min": delay against the timetable as the API reports it. */
function delayCopy(seconds: number | null): string | null {
  if (seconds === null) return null;
  const m = Math.round(seconds / 60);
  if (m === 0) return "Puntual";
  return m > 0 ? `+${m} min` : `−${-m} min`;
}

function seconds(s: number): string {
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
}

/** "1:09" for the table. */
function mmss(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Tile({ value, label, tone }: { value: string; label: string; tone?: "warn" }) {
  return (
    <div className="list-card px-3.5 py-3">
      <p className={`tnum font-brand text-[26px] font-semibold leading-none tracking-[-0.02em] ${tone === "warn" ? "text-amber" : "text-ink"}`}>
        {value}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug text-ink-2">{label}</p>
    </div>
  );
}

function LineRow({ line, buses }: { line: BusLine; buses: PlacedVehicle[] }) {
  const { now } = useTransit();
  // Same cache key as LineStatus: one request per line and day.
  const t = useApi<LineTimetable>(`timetable:${line.id}`);
  const nowMin = nowMinutesLocal(new Date(now));
  // A bus should be on the road if one left a terminus in the last half hour (not just "in service":
  // an hourly line can be between trips).
  const recentDeparture = t.data
    ? t.data.directions.some((d) =>
        d.departures.some((c) => {
          const m = clockToMinutes(c);
          const n = nowMin < 5 * 60 && m >= 24 * 60 ? nowMin + 24 * 60 : nowMin;
          return m <= n - 2 && m >= n - 30;
        }),
      )
    : false;
  const live = buses.filter((v) => v.state === "live");
  const stale = buses.length - live.length;
  const ida = live.filter((v) => v.direction === "ida").length;
  const vuelta = live.filter((v) => v.direction === "vuelta").length;
  const delay = delayCopy(median(live.map((v) => v.delaySeconds)));
  const missing = recentDeparture && live.length === 0;

  return (
    <li>
      <Link href={lineHref(line.id)} className="flex min-h-[64px] items-start gap-3 px-3.5 py-3 hover:bg-white/60 active:bg-white/60">
        <LineBadge line={line} size={16} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug">{line.name}</span>
          <span className="tnum mt-0.5 block text-[13px]">
            <LineStatus line={line} />
          </span>
          {missing && (
            <span className="mt-1 block text-[13px] font-medium text-amber">Debería haber un autobús en marcha y no se localiza</span>
          )}
          {stale > 0 && (
            <span className="mt-1 block text-[13px] text-ink-3">
              {stale} {stale === 1 ? "autobús" : "autobuses"} sin actualizar
            </span>
          )}
        </span>
        <span className="tnum shrink-0 text-right text-[12px] leading-snug text-ink-3">
          {live.length > 0 ? (
            <>
              <span className="block text-[15px] font-semibold text-accent">{live.length}</span>
              <span className="block">
                {ida} ida · {vuelta} vuelta
              </span>
              {delay && <span className="block">{delay}</span>}
            </>
          ) : (
            <span className="block">Sin buses</span>
          )}
        </span>
      </Link>
    </li>
  );
}

function AccuracySection() {
  const [acc, setAcc] = useState<Accuracy | null | "none">(null);
  useEffect(() => {
    void loadAccuracy().then((a) => setAcc(a ?? "none"));
  }, []);

  if (acc === null) return <Skeleton rows={2} />;
  if (acc === "none") return <p className="px-1 text-[14px] text-ink-3">Todavía no hay ninguna medición publicada.</p>;

  const day = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(new Date(acc.measuredFrom));
  const lastDay = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(new Date(acc.measuredTo));
  const clock = (iso: string) =>
    new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(iso));
  const rows = acc.app.filter((b) => b.samples >= 5);
  const headline = acc.app.find((b) => b.horizon === "2–5 min" && b.samples >= 5) ?? rows[0];
  // Horizons where the app shifts its live minutes by the measured bias.
  const mid: Record<string, number> = { "0–2 min": 1, "2–5 min": 3, "5–10 min": 7, "10–20 min": 15 };
  const corrected = acc.app.filter((b) => biasFor(acc, mid[b.horizon] ?? -1) !== 0);

  return (
    <div className="space-y-3">
      {headline && (
        <div className="list-card px-4 py-3.5">
          <p className="text-[15px] leading-snug text-ink">
            Cuando la app dice que el autobús llega en {headline.horizon.replace("–", " a ")}, el error típico es de{" "}
            <span className="tnum font-semibold">{seconds(headline.medianAbsSeconds)}</span>, y acierta al minuto en el{" "}
            <span className="tnum font-semibold">{headline.withinOneMinutePct} %</span> de los casos.
          </p>
          <p className="mt-1 text-[13px] text-ink-3">
            {acc.runs && acc.runs.length > 1
              ? `${acc.runs.length} mediciones de media hora a una hora, del ${day} al ${lastDay}, a distintas horas: `
              : `Medido el ${day}, de ${clock(acc.measuredFrom)} a ${clock(acc.measuredTo)}: `}
            {acc.stops} paradas, {acc.checkedPredictions} predicciones comprobadas con el paso real de cada autobús.
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="list-card overflow-hidden">
          <table className="tnum w-full text-left text-[13px]">
            <caption className="sr-only">Precisión por antelación</caption>
            <thead className="text-ink-3">
              <tr>
                <th className="px-3.5 pb-1.5 pt-3 font-medium">Antelación</th>
                <th className="whitespace-nowrap px-2 pb-1.5 pt-3 font-medium">Al minuto</th>
                <th className="px-2 pb-1.5 pt-3 font-medium">Error</th>
                <th className="whitespace-nowrap px-3.5 pb-1.5 pt-3 text-right font-medium">Peor 10 %</th>
              </tr>
            </thead>
            <tbody className="text-ink">
              {rows.map((b) => (
                <tr key={b.horizon} className="border-t border-rule">
                  <td className="whitespace-nowrap px-3.5 py-2.5">{b.horizon}</td>
                  <td className="px-2 py-2.5 font-semibold">{b.withinOneMinutePct} %</td>
                  <td className="whitespace-nowrap px-2 py-2.5">± {mmss(b.medianAbsSeconds)}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 text-right text-ink-2">{mmss(b.p90AbsSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {corrected.length > 0 ? (
        <p className="px-1 text-[14px] leading-relaxed text-ink-2">
          Los autobuses tienden a llegar más tarde de lo que dice el servicio municipal, y más cuanto más lejos están. Por eso la
          app ya corrige los minutos en directo{" "}
          {corrected.map((b) => `a ${b.horizon.replace("–", " a ")} vista (+${seconds(b.biasSeconds)}, del ${b.withinOneMinutePct} % al ${b.correctedWithinOneMinutePct} % de aciertos al minuto)`).join(" y ")}
          .
        </p>
      ) : null}
      <p className="px-1 text-[13px] leading-relaxed text-ink-3">
        Cómo se mide: cada minuto se guarda lo que la app muestra en cada parada y se compara con el momento en que ese
        autobús pasa de verdad junto a ella, según su propio GPS.
      </p>
    </div>
  );
}

/** Official notices: how many disruptions are current, and the way to all of them. */
function NoticesRow() {
  const { current, loading } = useNotices();
  const n = current.length;
  return (
    <Link
      href="/avisos"
      className={`mb-3 flex min-h-[52px] items-center justify-between gap-3 rounded-[var(--radius-m)] px-4 py-3 text-[15px] font-medium ${
        n > 0 ? "bg-amber-soft text-amber" : "list-card text-ink"
      }`}
    >
      <span>
        Avisos del servicio
        <span className={`block text-[13px] font-normal ${n > 0 ? "" : "text-ink-3"}`}>
          {loading && !n ? "Consultando…" : n === 0 ? "Ningún desvío ni cambio publicado ahora" : n === 1 ? "1 aviso activo" : `${n} avisos activos`}
        </span>
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0">
        <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </Link>
  );
}

export default function NetworkPage() {
  const { network, networkError, vehicles, vehiclesState, vehiclesUpdatedAt, discardedVehicles, now } = useTransit();
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={8} />;

  const live = vehicles.filter((v) => v.state === "live");
  const stale = vehicles.length - live.length;
  const offRoute = live.filter((v) => v.offRoute).length;
  const linesWithBuses = new Set(live.map((v) => v.lineId)).size;
  const delay = delayCopy(median(live.map((v) => v.delaySeconds)));
  const byLine = (id: string) => vehicles.filter((v) => v.lineId === id);
  const day = network.lines.filter((l) => !l.isNight);
  const night = network.lines.filter((l) => l.isNight);

  const dataCopy =
    vehiclesState === "live"
      ? `Posiciones al día, ${vehiclesUpdatedAt ? ago(vehiclesUpdatedAt, now) : "ahora"}`
      : vehiclesState === "stale"
        ? "Las posiciones no se actualizan: lo que ves puede estar desfasado"
        : "El servicio municipal no da posiciones ahora mismo";

  return (
    <div>
      <PageBack href="/">Volver</PageBack>
      <h1 className="mb-1 px-1 text-[28px] brand-title">Estado de la red</h1>
      <p className={`mb-4 px-1 text-[14px] ${vehiclesState === "live" ? "text-ink-2" : "font-medium text-amber"}`}>{dataCopy}</p>

      <NoticesRow />
      <PayLink className="mb-3" />

      <div className="grid grid-cols-2 gap-2">
        <Tile value={String(live.length)} label={live.length === 1 ? "autobús en directo" : "autobuses en directo"} />
        <Tile value={`${linesWithBuses} de ${network.lines.length}`} label="líneas con autobuses" />
        <Tile value={delay ?? "—"} label="retraso típico frente al horario" />
        <Tile value={String(stale + offRoute)} label="sin actualizar o fuera de recorrido" tone={stale + offRoute > 0 ? "warn" : undefined} />
      </div>
      {discardedVehicles > 0 && (
        <p className="mt-2 px-1 text-[13px] text-ink-3">
          Se descartan {discardedVehicles} posiciones antiguas que el servicio municipal sigue enviando.
        </p>
      )}

      <SectionTitle>Líneas</SectionTitle>
      <ul className="list-card">
        {day.map((l) => (
          <LineRow key={l.id} line={l} buses={byLine(l.id)} />
        ))}
      </ul>
      {night.length > 0 && (
        <>
          <SectionTitle>Búhos</SectionTitle>
          <ul className="list-card">
            {night.map((l) => (
              <LineRow key={l.id} line={l} buses={byLine(l.id)} />
            ))}
          </ul>
        </>
      )}

      <SectionTitle>¿Acierta la app?</SectionTitle>
      <AccuracySection />
    </div>
  );
}
