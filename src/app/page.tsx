"use client";

import Link from "next/link";
import { ArrivalsBoard } from "@/components/arrivals";
import { NearbyStops, SearchField, StopList, searchStops } from "@/components/stops";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, LineBadge, SectionTitle, Skeleton } from "@/components/ui";
import { setQuery, useQuery } from "@/components/ui-store";
import { stopHref, lineHref } from "@/lib/routes";

function LineLegend() {
  const { network, vehicles, hiddenLines, toggleLine, showAllLines } = useTransit();
  if (!network) return null;
  const counts = new Map<string, number>();
  for (const v of vehicles) if (v.state === "live") counts.set(v.lineId, (counts.get(v.lineId) ?? 0) + 1);
  return (
    <>
      <SectionTitle
        aside={
          hiddenLines.size > 0 && (
            <button onClick={showAllLines} className="text-[12px] font-medium text-ink-2 underline underline-offset-2">
              Mostrar todas
            </button>
          )
        }
      >
        Líneas en el mapa
      </SectionTitle>
      <ul className="list-card">
        {network.lines.map((l) => {
          const on = !hiddenLines.has(l.id);
          const n = counts.get(l.id) ?? 0;
          return (
            <li key={l.id} className="flex min-h-[52px] items-center gap-1 pr-3">
              <button
                type="button"
                onClick={() => toggleLine(l.id)}
                aria-pressed={on}
                aria-label={on ? `Ocultar línea ${l.code} en el mapa` : `Mostrar línea ${l.code} en el mapa`}
                className="grid h-[52px] w-12 shrink-0 place-items-center text-ink-2 hover:text-ink"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                  {on ? (
                    <>
                      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" strokeWidth="1.6" />
                      <circle cx="12" cy="12" r="3" fill="currentColor" />
                    </>
                  ) : (
                    <path d="M3 3l18 18M10.6 5.6A10 10 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 01-3 3.8M6.3 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5a9.7 9.7 0 004.4-1" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  )}
                </svg>
              </button>
              <Link
                href={lineHref(l.id)}
                className={`flex min-w-0 flex-1 items-center gap-3 self-stretch active:bg-white/60 ${on ? "" : "opacity-45"}`}
              >
                <LineBadge line={l} size={13} />
                <span className="min-w-0 flex-1 truncate text-[14px]">{l.name}</span>
                <span className="tnum shrink-0 text-[12px] text-ink-3" title="Autobuses con posición en directo">
                  {n > 0 ? `${n} en ruta` : "—"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[12px] text-ink-3">El ojo muestra u oculta cada línea en el mapa. Las búho tienen la insignia redonda y el trazado discontinuo.</p>
    </>
  );
}

export default function HomePage() {
  const { network, networkError, stopById, favourites } = useTransit();
  // Typed in the floating search on phones, in the field below on desktop.
  const q = useQuery();

  if (networkError && !network) {
    return <ErrorNote>No se pudo cargar la red de autobuses. {networkError}</ErrorNote>;
  }
  if (!network) return <Skeleton rows={6} />;

  const results = searchStops(network.stops, q);
  const favStops = favourites.stops.map((id) => stopById.get(id)).filter((s) => s !== undefined);
  const lineHits = q.trim()
    ? network.lines.filter((l) => l.code.toLowerCase() === q.trim().toLowerCase())
    : [];

  return (
    <div>
      <div className="mb-4 hidden md:block">
        <SearchField value={q} onChange={setQuery} placeholder="Busca una parada o su número" />
      </div>

      {q.trim() ? (
        <div className="pt-1">
          {lineHits.map((l) => (
            <Link
              key={l.id}
              href={lineHref(l.id)}
              className="list-card mb-2 flex items-center gap-3 px-3.5 py-3 hover:bg-white/70"
            >
              <LineBadge line={l} />
              <span className="text-[14px] font-medium">{l.name}</span>
            </Link>
          ))}
          {results.length > 0 ? (
            <StopList stops={results} />
          ) : (
            lineHits.length === 0 && <p className="text-[14px] text-ink-2">Ninguna parada coincide con «{q}».</p>
          )}
        </div>
      ) : (
        <>
          {favStops.length > 0 ? (
            favStops.map((s, i) => (
              <section key={s.id} className={i > 0 ? "mt-6" : ""}>
                <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
                  <h2 className="text-[22px] font-bold tracking-[-0.02em]">
                    <Link href={stopHref(s.id)}>{s.name}</Link>
                  </h2>
                  <span className="text-[13px] text-ink-2">{i === 0 ? "Tu parada favorita" : "Favorita"}</span>
                </div>
                <ArrivalsBoard stopId={s.id} limit={4} />
              </section>
            ))
          ) : (
            <>
              <SectionTitle>Cerca de ti</SectionTitle>
              <NearbyStops />
              <p className="mt-2 text-[12px] text-ink-3">
                Guarda una parada con la estrella y verás aquí sus próximos autobuses.
              </p>
            </>
          )}
          <LineLegend />
        </>
      )}
    </div>
  );
}
