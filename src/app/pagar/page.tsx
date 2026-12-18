"use client";

import { useState } from "react";
import { distanceM, requestLocation, useLocation } from "@/components/location-store";
import { ErrorNote, PageBack, SectionTitle, Skeleton } from "@/components/ui";
import { useApi } from "@/components/use-api";
import { inLogrono, type RechargePoint } from "@/lib/recharge";

/**
 * How to pay and where to top up, for visitors and for whoever runs out of trips. Prices are not
 * shown: the service publishes them behind a login and they change by ordinance, so the page says
 * how to pay and links to the official fares instead of copying numbers that would go stale.
 */
const OFFICIAL = "https://transporteurbano.logrono.es/";

function Way({ title, children, icon }: { title: string; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <li className="flex gap-3 px-4 py-3.5">
      <span aria-hidden className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold leading-snug">{title}</span>
        <span className="mt-0.5 block text-[14px] leading-relaxed text-ink-2">{children}</span>
      </span>
    </li>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

function Points() {
  const res = useApi<RechargePoint[]>("recharge");
  const geo = useLocation();
  const [all, setAll] = useState(false);
  if (res.loading && !res.data) return <Skeleton rows={4} />;
  if (res.error && !res.data) return <ErrorNote onRetry={res.refresh}>{res.error}</ErrorNote>;
  let points = (res.data ?? []).filter(inLogrono);
  if (points.length === 0) return <p className="px-1 text-[14px] text-ink-2">El servicio no publica puntos de recarga ahora mismo.</p>;
  const here = geo.status === "ok" ? geo : null;
  points = here
    ? [...points].sort((a, b) => distanceM(here, a) - distanceM(here, b))
    : [...points].sort((a, b) => a.address.localeCompare(b.address, "es"));
  const shown = all ? points : points.slice(0, here ? 5 : 8);

  return (
    <>
      {!here && (
        <button
          type="button"
          onClick={requestLocation}
          className="mb-2 inline-flex min-h-[44px] items-center gap-2 px-1 text-[15px] font-semibold text-accent"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 1113 0c0 5-6.5 11-6.5 11z" {...stroke} />
            <circle cx="12" cy="10" r="2.3" {...stroke} />
          </svg>
          {geo.status === "asking" ? "Buscando dónde estás…" : "Ver los más cercanos a ti"}
        </button>
      )}
      <ul className="list-card">
        {shown.map((p) => (
          <li key={p.id}>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[56px] items-center gap-3 px-4 py-2.5"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{p.address}</span>
                <span className="block truncate text-[13px] text-ink-2">
                  {p.type}
                  {p.name ? ` · ${p.name}` : ""}
                </span>
              </span>
              {here && <span className="tnum shrink-0 text-[13px] text-ink-3">{formatDistance(distanceM(here, p))}</span>}
              <span className="sr-only">(abre el mapa)</span>
            </a>
          </li>
        ))}
      </ul>
      {points.length > shown.length || all ? (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-1 inline-flex min-h-[44px] items-center px-1 text-[14px] font-medium text-accent"
        >
          {all ? "Ver menos" : `Ver los ${points.length} puntos de Logroño`}
        </button>
      ) : null}
      <p className="mt-1 px-1 text-[12px] text-ink-3">Lista del servicio municipal. Toca uno para verlo en el mapa.</p>
    </>
  );
}

export default function PayPage() {
  return (
    <div>
      <PageBack href="/red">Volver</PageBack>
      <h1 className="mb-1 px-1 text-[28px] brand-title">Pagar y recargar</h1>
      <p className="mb-4 px-1 text-[15px] text-ink-2">Cómo pagar el viaje y dónde recargar el bonobús.</p>

      <SectionTitle>Al subir</SectionTitle>
      <ul className="list-card divide-y divide-rule/70">
        <Way
          title="Con tarjeta bancaria"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24">
              <rect x="3" y="6" width="18" height="12" rx="2.5" {...stroke} />
              <path d="M3 10h18M7 14.5h3" {...stroke} />
            </svg>
          }
        >
          Todos los autobuses urbanos llevan datáfono desde 2026. Acerca la tarjeta al subir y pagas un billete sencillo.
        </Way>
        <Way
          title="Con el bonobús"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24">
              <rect x="5" y="3" width="14" height="18" rx="2.5" {...stroke} />
              <path d="M9 8h6M9 12h6" {...stroke} />
            </svg>
          }
        >
          La tarjeta del autobús: se valida al subir y cada viaje sale más barato que el billete sencillo. Hay tarjetas
          con descuento para estudiantes, mayores y otros colectivos.
        </Way>
        <Way
          title="Con un código QR en el móvil"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" {...stroke} />
            </svg>
          }
        >
          La app oficial del Ayuntamiento vende billetes: generas el código y vale 30 minutos en cualquier autobús
          urbano.
        </Way>
      </ul>
      <a
        href={OFFICIAL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-[44px] items-center px-1 text-[14px] font-semibold text-accent"
      >
        Precios y tarjetas con descuento, en la web oficial
      </a>

      <SectionTitle>Recargar el bonobús</SectionTitle>
      <p className="mb-3 px-1 text-[14px] leading-relaxed text-ink-2">
        En la app oficial, con el número de la tarjeta, o en estos comercios de Logroño.
      </p>
      <Points />
    </div>
  );
}
