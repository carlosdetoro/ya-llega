"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrivalsBoard } from "@/components/arrivals";
import { useTransit } from "@/components/transit-context";
import { BackLink, Empty, ErrorNote, FavouriteButton, LineBadge, Skeleton } from "@/components/ui";
import { lineHref } from "@/lib/routes";

type Tab = "next" | "lines";

function StopPage() {
  const id = useSearchParams().get("id") ?? "";
  const { network, networkError, stopById, lineById, favourites, toggleFavouriteStop } = useTransit();
  const [tab, setTab] = useState<Tab>("next");
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={6} />;
  const stop = stopById.get(id);
  if (!stop) {
    return (
      <>
        <div className="hidden md:block">
          <BackLink href="/paradas">Paradas</BackLink>
        </div>
        <Empty title={`No existe la parada ${id}`}>Busca la parada por su nombre en el directorio.</Empty>
      </>
    );
  }
  const lines = stop.lineIds
    .map((l) => lineById.get(l))
    .filter((l) => l !== undefined)
    .sort((a, b) => Number(a.isNight) - Number(b.isNight) || a.code.localeCompare(b.code, "es", { numeric: true }));

  return (
    <div>
      {/* On phones, back and favourite float over the map (top bar). */}
      <div className="hidden md:block">
        <BackLink href="/paradas">Paradas</BackLink>
      </div>
      <div className="flex items-start gap-3 px-1">
        <h1 className="min-w-0 flex-1 text-[30px] font-bold leading-[1.05] tracking-[-0.025em]">{stop.name}</h1>
        <div className="hidden md:block">
          <FavouriteButton
            active={favourites.stops.includes(stop.id)}
            onClick={() => toggleFavouriteStop(stop.id)}
            label={`la parada ${stop.name}`}
          />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1">
        <span className="tnum mr-1 text-[14px] text-ink-2">Parada {stop.id}</span>
        {lines.map((l) => (
          <LineBadge key={l.id} line={l} size={12} />
        ))}
      </div>

      <div role="tablist" aria-label="Vista de la parada" className="mt-4 grid h-10 grid-cols-2 rounded-full bg-ink/[0.07] p-[3px]">
        {(
          [
            ["next", "Próximos"],
            ["lines", "Líneas"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full text-[14px] transition-colors ${
              tab === key ? "bg-white/95 font-semibold text-ink shadow-[0_2px_8px_rgb(20_24_27/0.12)]" : "font-medium text-ink-2"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3" role="tabpanel">
        {tab === "next" ? (
          <ArrivalsBoard stopId={stop.id} />
        ) : (
          <ul className="list-card">
            {lines.map((l) => (
              <li key={l.id}>
                <Link href={lineHref(l.id)} className="flex min-h-[52px] items-center gap-3 px-3.5 py-2.5 hover:bg-white/60">
                  <LineBadge line={l} />
                  <span className="text-[15px]">{l.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** useSearchParams needs a Suspense boundary in a static export. */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <StopPage />
    </Suspense>
  );
}
