"use client";

import { NoticeBanner } from "@/components/notices";
import { sheet } from "@/components/sheet-store";
import { ShareButton } from "@/components/share-button";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { rememberStop } from "@/components/recents-store";
import { ArrivalsBoard, useArrivals } from "@/components/arrivals";
import { SpeakButton, stopSpeech } from "@/components/speak";
import { useTransit } from "@/components/transit-context";
import { BackLink, Empty, ErrorNote, FavouriteButton, LineBadge, Skeleton } from "@/components/ui";
import { lineHref } from "@/lib/routes";
import { FavouriteEditor } from "@/components/favourite-editor";
import { editFavourite, useEditingFavourite } from "@/components/ui-store";

type Tab = "next" | "lines";

function StopPage() {
  const id = useSearchParams().get("id") ?? "";
  const { network, networkError, stopById, lineById, favourites, toggleFavouriteStop, now } = useTransit();
  const [tab, setTab] = useState<Tab>("next");
  const editing = useEditingFavourite();
  const known = stopById.has(id);
  // Same cached request as the board below: for "Escuchar".
  const feed = useArrivals(known ? id : null);
  useEffect(() => {
    if (known) rememberStop(id);
  }, [id, known]);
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
      {/* On phones, leaving is the sheet's X; the favourite sits by the name. */}
      <div className="hidden md:block">
        <BackLink href="/paradas">Paradas</BackLink>
      </div>
      <div className="flex items-start gap-3 px-1 pr-10 md:pr-1">
        <h1 className="min-w-0 flex-1 text-[30px] brand-title leading-[1.05]">{stop.name}</h1>
      </div>
      {/* Name on its own line; number, lines and Guardar underneath, Guardar to the right. */}
      {/* Number above, its lines below, the two buttons to the right of both: nothing wraps loose. */}
      <div className="mt-2 flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <p className="tnum text-[14px] text-ink-2">Parada {stop.id}</p>
          <div className="mt-1 flex flex-wrap gap-x-[3px] gap-y-1.5">
            {lines.map((l) => (
              <LineBadge key={l.id} line={l} size={13} />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ShareButton stop={stop} />
        <FavouriteButton
          active={favourites.stops.includes(stop.id)}
          onClick={() => {
            const adding = !favourites.stops.includes(stop.id);
            toggleFavouriteStop(stop.id);
            // Just saved: offer a name and the buses that matter here.
            editFavourite(adding ? stop.id : null);
            if (adding) sheet.request("full");
          }}
          label={`la parada ${stop.name}`}
        />
        </div>
      </div>

      {favourites.stops.includes(stop.id) && editing !== stop.id && (
        <div className="mt-2.5 px-1">
          <button type="button" onClick={() => editFavourite(stop.id)} className="-my-1.5 inline-flex min-h-[44px] items-center">
            <span className="inline-flex h-8 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-[13px] font-semibold text-accent">
              <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
                <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor" />
              </svg>
              {favourites.labels?.[stop.id]?.name ?? "Favorita"}
              <span className="font-normal">· Editar</span>
            </span>
          </button>
        </div>
      )}

      {editing === stop.id && favourites.stops.includes(stop.id) && (
        <div className="mt-4">
          <FavouriteEditor stop={stop} onDone={() => editFavourite(null)} />
        </div>
      )}

      <NoticeBanner lineIds={stop.lineIds} />

      <div role="tablist" aria-label="Vista de la parada" className="mt-4 grid h-[50px] grid-cols-2 rounded-full bg-ink/[0.07] p-[3px]">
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
          <>
            <ArrivalsBoard stopId={stop.id} legend alerts />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <SpeakButton
                text={() =>
                  stopSpeech(
                    favourites.labels?.[stop.id]?.name ?? stop.name,
                    feed.data?.arrivals ?? [],
                    (id) => lineById.get(id)?.code ?? id,
                    now,
                  )
                }
              />
              <Link href={`/trayecto/?from=${stop.id}`} className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-accent">
                Crear un trayecto desde aquí
              </Link>
            </div>
          </>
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
