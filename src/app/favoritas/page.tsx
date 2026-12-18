"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrivalsBoard } from "@/components/arrivals";
import { LineStatus } from "@/components/line-status";
import { distanceM, useLocation } from "@/components/location-store";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, LineBadge, Skeleton } from "@/components/ui";
import { lineHref, stopHref } from "@/lib/routes";
import { FavouriteEditor } from "@/components/favourite-editor";
import { FavouriteNotice } from "@/components/favourite-notice";
import type { Favourites } from "@/lib/domain";
import { FavouritesImport, FavouritesShare } from "@/components/favourites-transfer";
import { JourneysManager } from "@/components/journey";
import { editFavourite, useEditingFavourite } from "@/components/ui-store";

function StarButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent active:bg-white/50"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
          fill={on ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export default function FavouritesPage() {
  const { network, networkError, stopById, lineById, favourites, toggleFavouriteStop, toggleFavouriteLine, replaceFavourites } = useTransit();
  const geo = useLocation();
  const editing = useEditingFavourite();
  // The stop just removed keeps its place in the list, as a strip to bring it back.
  const [removed, setRemoved] = useState<{ id: string; before: Favourites } | null>(null);
  const [said, setSaid] = useState("");
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={6} />;

  const ids =
    removed && !favourites.stops.includes(removed.id)
      ? removed.before.stops.filter((id) => id === removed.id || favourites.stops.includes(id))
      : favourites.stops;
  const remove = (id: string) => {
    setRemoved({ id, before: { ...favourites, stops: ids } });
    toggleFavouriteStop(id);
    if (editing === id) editFavourite(null);
    setSaid("Parada quitada de Favoritas");
  };
  const undo = () => {
    if (!removed) return;
    const { id, before } = removed;
    const label = before.labels?.[id];
    replaceFavourites({
      ...favourites,
      stops: ids,
      labels: label ? { ...favourites.labels, [id]: label } : favourites.labels,
      startStop: before.startStop === id ? id : favourites.startStop,
    });
    setRemoved(null);
    setSaid("Parada guardada en Favoritas");
    // The button just pressed is gone: keep the focus on the stop it brought back.
    requestAnimationFrame(() =>
      [...document.querySelectorAll<HTMLElement>(`[data-fav="${id}"]`)].find((e) => e.offsetParent)?.focus({ preventScroll: true }),
    );
  };

  let stops = ids.map((id) => stopById.get(id)).filter((s) => s !== undefined);
  // Nearest first when we know where you are.
  if (geo.status === "ok") stops = [...stops].sort((a, b) => distanceM(geo, a) - distanceM(geo, b));
  const lines = favourites.lines.map((id) => lineById.get(id)).filter((l) => l !== undefined);

  return (
    <div className="pb-2">
      <h1 className="brand-title mb-4 px-1 text-[28px] leading-none">Favoritas</h1>
      <p role="status" className="sr-only">
        {said}
      </p>
      <FavouritesImport />
      <JourneysManager />

      {stops.map((s, i) => {
        const label = favourites.labels?.[s.id];
        if (!favourites.stops.includes(s.id)) {
          return (
            <div key={s.id} className="mb-6">
              <FavouriteNotice onUndo={undo}>{`Has quitado ${removed?.before.labels?.[s.id]?.name ?? s.name}`}</FavouriteNotice>
            </div>
          );
        }
        return (
        <section key={s.id} className="mb-6">
          <div className="mb-2 flex items-center gap-2 px-1">
            <Link href={stopHref(s.id)} data-fav={s.id} className="tap min-w-0 flex-1">
              <h2 className="brand-title truncate text-[21px] leading-tight">{label?.name ?? s.name}</h2>
              {label?.name && <p className="truncate text-[13px] text-ink-2">{s.name}</p>}
            </Link>
            <button
              type="button"
              onClick={() => editFavourite(editing === s.id ? null : s.id)}
              className="min-h-[44px] shrink-0 rounded-full px-2 text-[13px] font-semibold text-accent"
            >
              Editar
            </button>
            {geo.status === "ok" && (
              <span className="shrink-0 text-[12.5px] text-ink-3">
                {(() => {
                  const m = distanceM(geo, s);
                  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
                })()}
              </span>
            )}
            <StarButton on label={`Quitar ${s.name} de favoritas`} onClick={() => remove(s.id)} />
          </div>
          {editing === s.id && <FavouriteEditor stop={s} onDone={() => editFavourite(null)} />}
          <ArrivalsBoard stopId={s.id} limit={4} only={label?.only} alternatives={i === 0} />
        </section>
        );
      })}

      {favourites.stops.length === 0 && lines.length === 0 && (
        <div className="list-card px-5 py-6 text-center">
          <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden className="mx-auto text-accent">
            <path
              d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
              fill="var(--accent-soft)"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <p className="brand-title mt-3 text-[19px]">Tus paradas y líneas, a mano</p>
          <p className="mx-auto mt-1.5 max-w-[280px] text-[14px] leading-snug text-ink-2">
            Toca la estrella en una parada o en una línea y aparecerá aquí con sus próximos autobuses.
          </p>
          <Link
            href="/paradas"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent"
          >
            Buscar una parada
          </Link>
        </div>
      )}

      {lines.length > 0 && (
        <section className="mb-4">
          <h2 className="brand-title mb-2 px-1 text-[17px]">Líneas</h2>
          <ul className="list-card divide-y divide-rule/70">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3 pl-3.5 pr-2">
                <Link href={lineHref(l.id)} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2.5">
                  <LineBadge line={l} size={16} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{l.name}</span>
                    <span className="block truncate text-[13px]">
                      <LineStatus line={l} />
                    </span>
                  </span>
                </Link>
                <StarButton on label={`Quitar la línea ${l.code} de favoritas`} onClick={() => toggleFavouriteLine(l.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <FavouritesShare />
    </div>
  );
}
