"use client";

import Link from "next/link";
import { distanceM } from "./location-store";
import { sheet } from "./sheet-store";
import { StopList } from "./stops";
import { useTransit } from "./transit-context";
import { setQuery } from "./ui-store";
import type { BusStop } from "@/lib/domain";
import { type SearchSection, searchSections } from "@/lib/stop-search";

const metresText = (d: number) =>
  d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`;

/** Headings only when a place matched: a plain search by name stays a plain list. */
export function SearchSections({
  sections,
  children,
}: {
  sections: SearchSection[];
  children: (stops: BusStop[], detail?: (s: BusStop) => string) => React.ReactNode;
}) {
  const anyPlace = sections.some((s) => s.place);
  return (
    <div className="space-y-4">
      {sections.map(({ place, stops }) => {
        const at = place?.at;
        const title = place?.title ?? "Paradas con ese nombre";
        return (
          <section key={`${title}-${stops[0].id}`}>
            {anyPlace && <h2 className="mb-1.5 px-1 text-[14px] font-semibold text-ink">{title}</h2>}
            {children(stops, at ? (s) => metresText(distanceM(at, s)) : undefined)}
          </section>
        );
      })}
    </div>
  );
}

/** What the search found: stops by name or number, and the stops near the places that match. */
export function SearchResults({ q, max, empty = true }: { q: string; max?: number; empty?: boolean }) {
  const { network } = useTransit();
  if (!network) return null;
  const sections = searchSections(network.stops, q, max);
  if (sections.length > 0) {
    return (
      <SearchSections sections={sections}>
        {(stops, detail) => <StopList stops={stops} detail={detail} tellApart />}
      </SearchSections>
    );
  }
  if (!empty) return null;
  return (
    <div className="text-[14px] leading-relaxed text-ink-2">
      <p className="font-medium text-ink">No encuentro «{q.trim()}».</p>
      <p className="mt-1">
        Prueba con el número que aparece en el poste de la parada (por ejemplo, 105), con el número de una línea o
        búscala en el mapa.
      </p>
      <div className="mt-1 flex flex-wrap gap-x-5">
        <button
          type="button"
          onClick={() => {
            setQuery("");
            sheet.request("hidden");
          }}
          className="min-h-[44px] font-medium text-accent md:hidden"
        >
          Ver el mapa
        </button>
        <Link
          href="/paradas"
          onClick={() => setQuery("")}
          className="inline-flex min-h-[44px] items-center font-medium text-accent"
        >
          Ver las paradas cerca de mí
        </Link>
      </div>
    </div>
  );
}
