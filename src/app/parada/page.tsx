"use client";

import { NoticeBanner } from "@/components/notices";
import { ShareButton } from "@/components/share-button";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { rememberStop } from "@/components/recents-store";
import { ArrivalsBoard, useArrivals } from "@/components/arrivals";
import { SpeakButton, stopSpeech } from "@/components/speak";
import { useTransit } from "@/components/transit-context";
import { BackLink, Empty, ErrorNote, FavouriteButton, LineBadge, Skeleton } from "@/components/ui";
import { lineHref } from "@/lib/routes";
import { FavouriteEditor } from "@/components/favourite-editor";
import { FavouriteNotice } from "@/components/favourite-notice";
import type { Favourites } from "@/lib/domain";
import { editFavourite, useEditingFavourite } from "@/components/ui-store";

type Tab = "next" | "lines";

function StopPage() {
  const id = useSearchParams().get("id") ?? "";
  const { network, networkError, stopById, lineById, favourites, toggleFavouriteStop, replaceFavourites, now } = useTransit();
  const [tab, setTab] = useState<Tab>("next");
  const editing = useEditingFavourite();
  // What the star just did here. `before` is kept when removing, to bring back name and lines too.
  const [notice, setNotice] = useState<{ before: Favourites | null } | null>(null);
  const [said, setSaid] = useState("");
  const star = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setNotice(null);
    setSaid("");
  }, [id]);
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

  const saved = favourites.stops.includes(stop.id);
  const toggleSaved = () => {
    toggleFavouriteStop(stop.id);
    editFavourite(null);
    setSaid(saved ? "Parada quitada de Favoritas" : "Parada guardada en Favoritas");
  };
  const undo = () => {
    if (notice?.before) {
      // Only what removing it changed: its place in the list, its name and lines, and opening here.
      const { stops, labels, startStop } = notice.before;
      replaceFavourites({ ...favourites, stops, labels, startStop });
      setSaid("Parada guardada en Favoritas");
    } else toggleSaved();
    setNotice(null);
    // The button just pressed is gone: keep the focus next to it.
    star.current?.focus({ preventScroll: true });
  };

  // What you called it, and the way to change it. On a low screen it goes beside the buttons, so a
  // saved stop shows its first bus too.
  const label = saved && !notice && editing !== stop.id && (
    <button type="button" onClick={() => editFavourite(stop.id)} className="-my-1.5 inline-flex min-h-[44px] max-w-full items-center">
      <span className="inline-flex h-8 min-w-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-[13px] font-semibold text-accent">
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="shrink-0">
          <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor" />
        </svg>
        <span className="truncate">{favourites.labels?.[stop.id]?.name ?? "Favorita"}</span>
        <span className="shrink-0 font-normal">· Editar</span>
      </span>
    </button>
  );

  return (
    <div>
      {/* On phones, leaving is the sheet's X; the favourite sits by the name. */}
      <div className="hidden md:block">
        <BackLink href="/paradas">Paradas</BackLink>
      </div>
      <div className="flex items-start gap-3 px-1 pr-10 md:pr-1">
        <h1 className="min-w-0 flex-1 text-[30px] brand-title leading-[1.05] short:text-[26px]">{stop.name}</h1>
      </div>
      {/* Name on its own line; number, lines and Guardar underneath, Guardar to the right. */}
      {/* Number above, its lines below, the two buttons to the right of both: nothing wraps loose. */}
      <div className="mt-2 flex items-center justify-between gap-3 px-1 short:mt-1 short:flex-wrap short:gap-y-1.5">
        <div className="min-w-0 short:contents">
          {label && (
            <>
              <div className="hidden min-w-0 flex-1 short:block">{label}</div>
              {/* Line break: number and lines go under the label and the buttons. */}
              <span aria-hidden className="order-1 -mb-1.5 hidden basis-full short:block" />
            </>
          )}
          <p className={`tnum text-[14px] text-ink-2 ${label ? "short:order-2" : notice ? "short:mr-auto" : ""}`}>
            Parada {stop.id}
          </p>
          <div
            className={`mt-1 flex flex-wrap gap-1.5 short:order-last short:mt-0 ${
              // Just saved or removed: the notice takes this row's place (they are also under "Líneas").
              label ? "short:flex-1" : notice ? "short:hidden" : "short:basis-full"
            }`}
          >
            {lines.map((l) => (
              <LineBadge key={l.id} line={l} size={12} />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ShareButton stop={stop} />
        <FavouriteButton
          ref={star}
          active={saved}
          onClick={() => {
            // One tap saves; the name and the buses that matter are offered, not asked for.
            setNotice({ before: saved ? favourites : null });
            toggleSaved();
          }}
          label={`la parada ${stop.name}`}
        />
        </div>
      </div>

      <p role="status" className="sr-only">
        {said}
      </p>
      {notice && (
        <FavouriteNotice
          key={notice.before ? "removed" : "saved"}
          onEdit={
            notice.before
              ? undefined
              : () => {
                  setNotice(null);
                  editFavourite(stop.id);
                  requestAnimationFrame(() => editor.current?.focus({ preventScroll: true }));
                }
          }
          onUndo={undo}
        >
          {notice.before ? "Parada quitada" : "Parada guardada"}
        </FavouriteNotice>
      )}

      {label && <div className="mt-2.5 px-1 short:hidden">{label}</div>}

      {editing === stop.id && saved && (
        <div ref={editor} tabIndex={-1} className="mt-4 outline-none">
          <FavouriteEditor stop={stop} onDone={() => editFavourite(null)} />
        </div>
      )}

      <NoticeBanner lineIds={stop.lineIds} />

      <div role="tablist" aria-label="Vista de la parada" className="mt-4 grid h-[50px] short:mt-2.5 grid-cols-2 rounded-full bg-ink/[0.07] p-[3px]">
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

      <div className="mt-3 short:mt-1" role="tabpanel">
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
