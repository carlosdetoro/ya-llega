"use client";

import { NearbyStops, SearchField, StopList, searchStops } from "@/components/stops";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, SectionTitle, Skeleton } from "@/components/ui";
import { setQuery, useQuery } from "@/components/ui-store";

export default function StopsPage() {
  const { network, networkError, stopById, favourites } = useTransit();
  const q = useQuery();
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={8} />;

  const results = q.trim() ? searchStops(network.stops, q, 40) : [];
  const favStops = favourites.stops.map((id) => stopById.get(id)).filter((s) => s !== undefined);
  const all = [...network.stops].sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <div>
      <h1 className="mb-3 px-1 text-[28px] brand-title">Paradas</h1>
      <div className="hidden md:block">
        <SearchField value={q} onChange={setQuery} placeholder="Nombre o número de parada" />
      </div>
      {q.trim() ? (
        <div className="mt-4">
          {results.length ? <StopList stops={results} /> : <p className="text-[14px] text-ink-2">Ninguna parada se llama «{q}». Prueba con el número del poste de la parada.</p>}
        </div>
      ) : (
        <>
          {favStops.length > 0 && (
            <>
              <SectionTitle>Favoritas</SectionTitle>
              <StopList stops={favStops} />
            </>
          )}
          <SectionTitle>Cerca de ti</SectionTitle>
          <NearbyStops />
          <SectionTitle aside={<span className="tnum text-[12px] text-ink-3">{all.length}</span>}>Todas las paradas</SectionTitle>
          <StopList stops={all} />
        </>
      )}
    </div>
  );
}
