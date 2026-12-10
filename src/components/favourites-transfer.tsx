"use client";

import { useEffect, useState } from "react";
import type { Favourites } from "@/lib/domain";
import { mergeFavourites, packFavourites, unpackFavourites } from "@/lib/favourites-link";
import { useTransit } from "./transit-context";

function count(f: Favourites): string {
  const parts: string[] = [];
  if (f.stops.length) parts.push(f.stops.length === 1 ? "1 parada" : `${f.stops.length} paradas`);
  if (f.lines.length) parts.push(f.lines.length === 1 ? "1 línea" : `${f.lines.length} líneas`);
  const j = f.journeys?.length ?? 0;
  if (j) parts.push(j === 1 ? "1 trayecto" : `${j} trayectos`);
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/** "Llevar mis favoritas a otro móvil": a link that carries them, shared or copied in the tap. */
export function FavouritesShare() {
  const { favourites } = useTransit();
  const [copied, setCopied] = useState(false);
  if (favourites.stops.length + favourites.lines.length + (favourites.journeys?.length ?? 0) === 0) return null;

  const send = () => {
    const url = `${location.origin}${location.pathname}?importar=${packFavourites(favourites)}`;
    // Called synchronously in the tap: iOS refuses a share that comes after an await.
    if (navigator.share) {
      navigator.share({ title: "Mis favoritas de Ya llega", url }).catch(() => undefined);
      return;
    }
    void navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => undefined);
  };

  return (
    <section className="mt-6">
      <button type="button" onClick={send} className="list-card flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="shrink-0 text-accent">
          <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 7v7M9 11l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{copied ? "Enlace copiado" : "Llevar mis favoritas a otro móvil"}</span>
          <span className="block text-[13px] text-ink-2">
            Un enlace con tus paradas, sus nombres y filtros, y tus trayectos. Ábrelo en el otro móvil. No hace falta cuenta.
          </span>
        </span>
      </button>
    </section>
  );
}

/** Opening a favourites link: say what it brings and add it to yours only if you say so. */
export function FavouritesImport() {
  const { favourites, favouritesReady, replaceFavourites, stopById, network } = useTransit();
  const [incoming, setIncoming] = useState<Favourites | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const code = new URLSearchParams(location.search).get("importar");
    if (code) setIncoming(unpackFavourites(code) ?? { stops: [], lines: [] });
  }, []);

  const clearLink = () => history.replaceState(null, "", location.pathname);

  if (done) {
    return (
      <p role="status" className="mb-4 rounded-[var(--radius-m)] bg-accent-soft px-4 py-3 text-[14px] font-medium text-accent">
        {done}
      </p>
    );
  }
  if (!incoming || !favouritesReady || !network) return null;

  // Stops the network no longer has are left out (an old link).
  const valid: Favourites = { ...incoming, stops: incoming.stops.filter((id) => stopById.has(id)) };
  const fresh: Favourites = {
    stops: valid.stops.filter((id) => !favourites.stops.includes(id)),
    lines: valid.lines.filter((id) => !favourites.lines.includes(id)),
    journeys: (valid.journeys ?? []).filter(
      (j) => stopById.has(j.from) && stopById.has(j.to) && !(favourites.journeys ?? []).some((m) => m.from === j.from && m.to === j.to),
    ),
  };
  const what = count(fresh);

  return (
    <section role="region" aria-label="Favoritas de otro móvil" className="list-card mb-5 px-4 py-4">
      <p className="brand-title text-[19px] leading-tight">Favoritas de otro móvil</p>
      <p className="mt-1 text-[14px] text-ink-2">
        {what
          ? `Este enlace trae ${what} que aún no tienes. Se añaden a las tuyas; no se borra ninguna.`
          : "Ya tienes todas las favoritas de este enlace (o el enlace está incompleto)."}
      </p>
      <div className="mt-3 flex gap-2">
        {what && (
          <button
            type="button"
            onClick={() => {
              replaceFavourites(mergeFavourites(favourites, valid));
              clearLink();
              setIncoming(null);
              setDone(`Añadidas ${what}.`);
            }}
            className="min-h-[44px] rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent"
          >
            Añadir
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            clearLink();
            setIncoming(null);
          }}
          className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold text-accent"
        >
          {what ? "Ahora no" : "Cerrar"}
        </button>
      </div>
    </section>
  );
}
