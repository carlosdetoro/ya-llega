"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useJourneys, useStopLabel } from "@/components/journey";
import { distanceM, useLocation } from "@/components/location-store";
import { SearchSections } from "@/components/search-results";
import { SearchField, StopDestinations, useRepeatedNames } from "@/components/stops";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, LineBadge, PageBack, Skeleton } from "@/components/ui";
import type { BusStop } from "@/lib/domain";
import { directLinks, reachableFrom } from "@/lib/journey";
import { searchSections } from "@/lib/stop-search";

/**
 * New journey: where you get on, where you get off, a name. Only stops reachable without
 * changing are offered as destinations, so a journey that cannot be made is never saved.
 */

function Pick({
  title,
  chosen,
  onClear,
  candidates,
  onPick,
  suggestions,
  placeholder,
}: {
  title: string;
  chosen: BusStop | undefined;
  onClear: () => void;
  candidates: BusStop[];
  onPick: (s: BusStop) => void;
  suggestions: { stop: BusStop; why: string }[];
  placeholder: string;
}) {
  const [q, setQ] = useState("");
  const label = useStopLabel();
  const repeated = useRepeatedNames();
  if (chosen) {
    return (
      <div className="list-card flex items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">{title}</span>
          <span className="block truncate text-[17px] font-semibold">{label(chosen.id)}</span>
          {label(chosen.id) !== chosen.name && <span className="block truncate text-[13px] text-ink-2">{chosen.name}</span>}
        </span>
        <button type="button" onClick={onClear} className="min-h-[44px] px-2 text-[15px] font-medium text-accent">
          Cambiar
        </button>
      </div>
    );
  }
  const sections = searchSections(candidates, q, 8);
  const row = (stop: BusStop, why: string, detail?: string) => (
    <li key={stop.id}>
      <button
        type="button"
        onClick={() => onPick(stop)}
        className="flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left"
      >
        <span className="tnum w-9 shrink-0 text-right text-[12px] text-ink-3">{stop.id}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{label(stop.id)}</span>
          {why && <span className="block truncate text-[12px] text-ink-3">{why}</span>}
          {repeated.has(stop.name) && <StopDestinations stop={stop} />}
        </span>
        {detail && <span className="tnum shrink-0 text-[12px] text-ink-2">{detail}</span>}
      </button>
    </li>
  );
  return (
    <div>
      <p className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">{title}</p>
      <SearchField value={q} onChange={setQ} placeholder={placeholder} />
      <div className="mt-2">
        {!q.trim() ? (
          <ul className="list-card">{suggestions.map(({ stop, why }) => row(stop, why))}</ul>
        ) : sections.length > 0 ? (
          <SearchSections sections={sections}>
            {(stops, detail) => <ul className="list-card">{stops.map((s) => row(s, "", detail?.(s)))}</ul>}
          </SearchSections>
        ) : (
          <p className="list-card px-4 py-3 text-[14px] text-ink-2">
            Ninguna parada coincide{title === "Hasta" ? " entre las que tienen autobús directo" : ""}.
          </p>
        )}
      </div>
    </div>
  );
}

function NewJourney() {
  const params = useSearchParams();
  const router = useRouter();
  const { network, networkError, stopById, lineById, favourites } = useTransit();
  const geo = useLocation();
  const label = useStopLabel();
  const { add } = useJourneys();
  const [fromId, setFrom] = useState<string | null>(params.get("from"));
  const [toId, setTo] = useState<string | null>(params.get("to"));
  const [name, setName] = useState<string | null>(null);

  const reachable = useMemo(
    () => (network && fromId ? reachableFrom(network.lines, fromId) : new Set<string>()),
    [network, fromId],
  );
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={5} />;

  const from = fromId ? stopById.get(fromId) : undefined;
  const to = toId ? stopById.get(toId) : undefined;
  const links = from && to ? directLinks(network.lines, stopById, from.id, to.id) : [];

  // Suggestions before typing: your favourites first, then the stops next to you.
  const favs = favourites.stops.map((id) => stopById.get(id)).filter((s): s is BusStop => !!s);
  const near =
    geo.status === "ok"
      ? [...network.stops].sort((a, b) => distanceM(geo, a) - distanceM(geo, b)).slice(0, 3)
      : [];
  const suggest = (pool: (s: BusStop) => boolean) => {
    const out: { stop: BusStop; why: string }[] = [];
    for (const s of favs) if (pool(s)) out.push({ stop: s, why: "Favorita" });
    for (const s of near)
      if (pool(s) && !out.some((o) => o.stop.id === s.id)) out.push({ stop: s, why: "Cerca de ti" });
    return out.slice(0, 6);
  };

  const defaultName = from && to ? `${label(from.id)} → ${label(to.id)}` : "";
  const canSave = from && to && links.length > 0;

  return (
    <div className="pb-4">
      <PageBack href="/favoritas">Volver</PageBack>
      <h1 className="brand-title mb-1 px-1 text-[28px]">Nuevo trayecto</h1>
      <p className="mb-5 px-1 text-[15px] text-ink-2">
        Dónde subes y dónde bajas. La app te dirá cuándo sale tu autobús y a qué hora llegas.
      </p>

      <Pick
        title="Desde"
        chosen={from}
        onClear={() => {
          setFrom(null);
          setTo(null);
        }}
        candidates={network.stops}
        onPick={(s) => setFrom(s.id)}
        suggestions={suggest(() => true)}
        placeholder="Parada donde subes"
      />

      {from && (
        <div className="mt-4">
          <Pick
            title="Hasta"
            chosen={to}
            onClear={() => setTo(null)}
            candidates={network.stops.filter((s) => reachable.has(s.id))}
            onPick={(s) => setTo(s.id)}
            suggestions={suggest((s) => reachable.has(s.id))}
            placeholder="Parada donde bajas"
          />
          {!to && reachable.size === 0 && (
            <p className="mt-2 px-1 text-[14px] text-ink-2">Desde esta parada no sale ningún autobús.</p>
          )}
        </div>
      )}

      {from && to && (
        <div className="mt-4">
          <div className="list-card px-4 py-3">
            {links.map((l) => {
              const line = lineById.get(l.lineId);
              return (
                <p key={`${l.lineId}-${l.direction}`} className="flex items-center gap-2 py-1 text-[14px]">
                  {line && <LineBadge line={line} size={13} />}
                  Directo · {l.stops} {l.stops === 1 ? "parada" : "paradas"}
                </p>
              );
            })}
          </div>
          <label className="mt-4 block">
            <span className="mb-1.5 block px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">Nombre</span>
            <input
              value={name ?? defaultName}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              className="h-12 w-full rounded-[14px] bg-surface px-4 text-[16px] ring-1 ring-rule focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </label>
          <button
            type="button"
            disabled={!canSave}
            onClick={() => {
              add({ name: (name ?? defaultName).trim() || defaultName, from: from.id, to: to.id });
              router.push("/");
            }}
            className="mt-4 min-h-[48px] w-full rounded-full bg-accent text-[16px] font-semibold text-on-accent disabled:opacity-40"
          >
            Guardar trayecto
          </button>
          <p className="mt-2 px-1 text-[12px] text-ink-3">Aparecerá arriba en Inicio. Con las flechas ves la vuelta.</p>
        </div>
      )}
    </div>
  );
}

/** useSearchParams needs a Suspense boundary in a static export. */
export default function NewJourneyPage() {
  return (
    <Suspense fallback={<Skeleton rows={5} />}>
      <NewJourney />
    </Suspense>
  );
}
