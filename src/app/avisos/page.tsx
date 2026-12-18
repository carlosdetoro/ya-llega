"use client";

import { useEffect } from "react";
import { useNotices } from "@/components/notices";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, LineBadge, PageBack, Skeleton } from "@/components/ui";
import { OFFICIAL_NOTICES_URL, isCurrent, rangeCopy, type ServiceNotice } from "@/lib/notices";

const published = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });

function Notice({ n }: { n: ServiceNotice }) {
  const { network } = useTransit();
  const lines = n.lines.map((c) => network?.lines.find((l) => l.code === c)).filter((l) => !!l);
  const when = rangeCopy(n);
  return (
    <article id={`aviso-${n.id}`} className="list-card scroll-mt-4 px-4 py-3.5">
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">
        {n.kind === "aviso" ? "Aviso" : "Información"}
        {when ? ` · ${when}` : ""}
      </p>
      <h2 className="mt-1 text-[17px] font-semibold leading-snug text-ink">{n.title}</h2>
      {lines.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {lines.map((l) => (
            <LineBadge key={l!.id} line={l!} size={12} />
          ))}
        </div>
      )}
      {n.summary && <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{n.summary}</p>}
      {n.paragraphs.length > 0 && (
        <details className="group mt-2">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-1 text-[14px] font-medium text-accent [&::-webkit-details-marker]:hidden">
            Leer completo
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden className="transition-transform group-open:rotate-180">
              <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </summary>
          <div className="space-y-2 pb-1 text-[14px] leading-relaxed text-ink-2">
            {n.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </details>
      )}
      <p className="mt-2 text-[12px] text-ink-3">Publicado el {published.format(new Date(n.publishedAt))}</p>
    </article>
  );
}

/**
 * The city's "Noticias y avisos", read from its own CMS. Current disruptions first; the rest
 * (past disruptions, general information) below.
 */
export default function AlertsPage() {
  const { all, loading, error, refresh } = useNotices();
  const current = all.filter((n) => isCurrent(n));
  const rest = all.filter((n) => !isCurrent(n));

  // Opening /avisos#aviso-… from a line: scroll to it once the list is in.
  useEffect(() => {
    if (!all.length || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [all.length]);

  return (
    <div>
      <PageBack href="/">Volver</PageBack>
      <h1 className="mb-1 px-1 text-[28px] brand-title">Avisos del servicio</h1>
      <p className="mb-4 px-1 text-[14px] leading-relaxed text-ink-2">
        Desvíos, cambios e información que publica el Ayuntamiento. Cuando un aviso afecta a una línea, también sale en su
        ficha y en sus paradas.
      </p>

      {loading && !all.length ? (
        <Skeleton rows={3} />
      ) : error && !all.length ? (
        <ErrorNote onRetry={refresh}>{error}</ErrorNote>
      ) : (
        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">Ahora</h2>
            {current.length ? (
              current.map((n) => <Notice key={n.id} n={n} />)
            ) : (
              <p className="px-1 text-[15px] text-ink-2">No hay desvíos ni cambios publicados para hoy ni para los próximos días.</p>
            )}
          </section>
          {rest.length > 0 && (
            <section className="space-y-2">
              <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">Anteriores e información</h2>
              {rest.map((n) => (
                <Notice key={n.id} n={n} />
              ))}
            </section>
          )}
        </div>
      )}

      <p className="mt-6 px-1 text-[13px] leading-relaxed text-ink-3">
        Fuente: «Noticias y avisos» de{" "}
        <a href={OFFICIAL_NOTICES_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-accent">
          transporteurbano.logrono.es
        </a>
        . Si un aviso no se publica allí, la app no puede saberlo; los autobuses del mapa sí muestran su recorrido real.
      </p>
    </div>
  );
}
