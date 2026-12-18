"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Favourites } from "@/lib/domain";
import { directLinks, journeyOptions, resolveJourney, type JourneyOption, type SavedJourney } from "@/lib/journey";
import { stopHref } from "@/lib/routes";
import { formatClock, minutesUntil } from "@/lib/time";
import { useArrivals } from "./arrivals";
import { SpeakButton, spokenClock, spokenMinutes } from "./speak";
import { useTransit } from "./transit-context";
import { useBias } from "./trip";
import { LineBadge } from "./ui";

/** Saved journeys and the ways to change them (they live with the favourites). */
export function useJourneys() {
  const { favourites, replaceFavourites } = useTransit();
  const list = favourites.journeys ?? [];
  const save = (journeys: Favourites["journeys"]) => replaceFavourites({ ...favourites, journeys });
  return {
    list,
    add: (j: Omit<SavedJourney, "id">) =>
      save([...list, { ...j, id: `j${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` }]),
    remove: (id: string) => save(list.filter((j) => j.id !== id)),
    rename: (id: string, name: string) => save(list.map((j) => (j.id === id ? { ...j, name } : j))),
  };
}

/** The name you gave a stop, else its own. */
export function useStopLabel() {
  const { stopById, favourites } = useTransit();
  return (id: string) => favourites.labels?.[id]?.name ?? stopById.get(id)?.name ?? `parada ${id}`;
}

const clock = (ms: number) => formatClock(new Date(ms).toISOString());

function useOptions(from: string, to: string) {
  const { network, vehicles, lineById, stopById, now } = useTransit();
  const bias = useBias();
  const feed = useArrivals(from);
  const links = useMemo(
    () => (network ? directLinks(network.lines, stopById, from, to) : []),
    [network, stopById, from, to],
  );
  const options = useMemo(
    () =>
      feed.data ? journeyOptions(feed.data.arrivals, links, vehicles, lineById, stopById, to, now, bias) : [],
    [feed.data, links, vehicles, lineById, stopById, to, now, bias],
  );
  return { links, options, loading: feed.loading && !feed.data, error: feed.error && !feed.data ? feed.error : null };
}

function Departure({ o, now, lead }: { o: JourneyOption; now: number; lead: boolean }) {
  const m = minutesUntil(o.arrival.expectedAt, now);
  const live = o.arrival.kind === "live";
  if (!live) return <span className="tnum text-[15px] font-semibold text-ink-2">{clock(o.departAt)}</span>;
  return (
    <span className={`tnum inline-flex items-baseline rounded-[10px] px-2 py-0.5 ${lead ? "bg-live text-on-live" : ""}`}>
      <span className="brand-title text-[22px] leading-none">{m <= 0 ? "Ya" : m}</span>
      {m > 0 && <span className="ml-0.5 text-[12px] font-medium">min</span>}
    </span>
  );
}

/**
 * One saved journey: when your bus leaves and when you get there, with the next two as a fallback.
 * The arrows swap the direction for the way back.
 */
export function JourneyCard({ journey }: { journey: SavedJourney }) {
  const { network, stopById, lineById, now } = useTransit();
  const label = useStopLabel();
  const [back, setBack] = useState(false);
  const askedFrom = back ? journey.to : journey.from;
  const askedTo = back ? journey.from : journey.to;
  // The way back often leaves from the stop across the street: find it rather than give up.
  const resolved = useMemo(
    () => (network ? resolveJourney(network.lines, network.stops, stopById, askedFrom, askedTo) : null),
    [network, stopById, askedFrom, askedTo],
  );
  const from = resolved?.from ?? askedFrom;
  const to = resolved?.to ?? askedTo;
  const { links, options, loading, error } = useOptions(from, to);
  const title = back ? `${label(askedFrom)} → ${label(askedTo)}` : journey.name;
  const nameOf = (id: string) => stopById.get(id)?.name ?? `parada ${id}`;

  const speech = () => {
    if (links.length === 0) return `No hay autobús directo de ${label(askedFrom)} a ${label(askedTo)}.`;
    if (options.length === 0) return `Para ir a ${label(askedTo)} no veo ningún autobús próximo.`;
    const [first, ...rest] = options;
    const code = lineById.get(first.link.lineId)?.code ?? "";
    const walk = resolved && resolved.walkFrom > 0 ? ` Sube en ${nameOf(from)}, a ${resolved.walkFrom} metros.` : "";
    let t = `Para ir a ${label(askedTo)}.${walk} El ${code} sale ${
      first.arrival.kind === "live" ? spokenMinutes(minutesUntil(first.arrival.expectedAt, now)) : `a ${spokenClock(first.departAt)}`
    }, y llegas hacia ${spokenClock(first.arriveAt)}.`;
    if (rest[0]) t += ` Si coges el siguiente, llegas hacia ${spokenClock(rest[0].arriveAt)}.`;
    return t;
  };

  return (
    <section aria-label={`Trayecto ${title}`} className="list-card px-4 pb-3 pt-3.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">Trayecto{back ? " · vuelta" : ""}</p>
          <h2 className="brand-title truncate text-[21px] leading-tight">{title}</h2>
        </div>
        <button
          type="button"
          onClick={() => setBack(!back)}
          aria-label={back ? "Ver el trayecto de ida" : "Ver el trayecto de vuelta"}
          className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            <path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {resolved && (resolved.walkFrom > 0 || resolved.walkTo > 0) && (
        <p className="mt-1 text-[13px] leading-snug text-ink-2">
          {resolved.walkFrom > 0 && (
            <>
              Subes en <b className="font-semibold text-ink">{nameOf(from)}</b> ({from}), a {resolved.walkFrom} m.{" "}
            </>
          )}
          {resolved.walkTo > 0 && (
            <>
              Bajas en <b className="font-semibold text-ink">{nameOf(to)}</b> ({to}), a {resolved.walkTo} m.
            </>
          )}
        </p>
      )}
      {links.length === 0 ? (
        <p className="mt-2 text-[14px] text-ink-2">No hay ningún autobús directo en este sentido.</p>
      ) : loading ? (
        <p className="mt-2 text-[14px] text-ink-3">Buscando autobuses…</p>
      ) : error ? (
        <p className="mt-2 text-[14px] text-ink-2">{error}</p>
      ) : options.length === 0 ? (
        <p className="mt-2 text-[14px] text-ink-2">Ahora no hay autobuses previstos para este trayecto.</p>
      ) : (
        <ul className="mt-1.5">
          {options.map((o, i) => {
            const line = lineById.get(o.link.lineId);
            return (
              <li key={`${o.arrival.lineId}-${o.departAt}`} className={`flex items-center gap-3 py-2 ${i > 0 ? "border-t border-rule/60" : ""}`}>
                {line && <LineBadge line={line} size={i === 0 ? 15 : 13} />}
                <span className="min-w-0 flex-1">
                  <span className={`block ${i === 0 ? "text-[15px]" : "text-[14px] text-ink-2"}`}>
                    Llegas{" "}
                    <b className={`tnum font-semibold ${i === 0 ? "text-[19px] text-ink" : "text-ink"}`}>hacia las {clock(o.arriveAt)}</b>
                  </span>
                  <span className="block text-[12px] text-ink-3">
                    {o.arrival.kind === "live" ? "Sale" : "Sale según horario"} de {resolved && resolved.walkFrom > 0 ? nameOf(from) : label(from)} · {o.link.stops}{" "}
                    {o.link.stops === 1 ? "parada" : "paradas"}
                  </span>
                </span>
                <Departure o={o} now={now} lead={i === 0} />
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-1 flex items-center justify-between gap-2">
        <Link href={stopHref(from)} className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-accent">
          Ver la parada
        </Link>
        <SpeakButton text={speech} />
      </div>
    </section>
  );
}

/** In Favoritas: your journeys, to rename or remove, and the way to add one. */
export function JourneysManager() {
  const { list, remove, rename } = useJourneys();
  const label = useStopLabel();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  return (
    <section className="mb-6">
      <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">Trayectos</h2>
      {list.length === 0 ? (
        <p className="mb-2 px-1 text-[14px] text-ink-2">
          Guarda el viaje que haces a menudo y verás en Inicio cuándo sale tu autobús y a qué hora llegas.
        </p>
      ) : (
        <ul className="list-card mb-2">
          {list.map((j) => (
            <li key={j.id} className="flex items-center gap-2 px-4 py-2.5">
              {editing === j.id ? (
                <form
                  className="flex min-w-0 flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (draft.trim()) rename(j.id, draft.trim().slice(0, 40));
                    setEditing(null);
                  }}
                >
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={40}
                    aria-label="Nombre del trayecto"
                    className="h-11 min-w-0 flex-1 rounded-[12px] bg-surface px-3 text-[16px] ring-1 ring-rule focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                  <button type="submit" className="min-h-[44px] px-2 text-[15px] font-semibold text-accent">
                    Hecho
                  </button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{j.name}</span>
                    <span className="block truncate text-[12px] text-ink-3">
                      {label(j.from)} → {label(j.to)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(j.id);
                      setDraft(j.name);
                    }}
                    className="min-h-[44px] px-2 text-[14px] font-medium text-accent"
                    aria-label={`Cambiar el nombre de ${j.name}`}
                  >
                    Renombrar
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(j.id)}
                    className="min-h-[44px] px-2 text-[14px] font-medium text-ink-2"
                    aria-label={`Quitar el trayecto ${j.name}`}
                  >
                    Quitar
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <Link
        href="/trayecto/"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-accent-soft px-4 text-[15px] font-semibold text-accent"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        Nuevo trayecto
      </Link>
    </section>
  );
}
