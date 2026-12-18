"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrivalsBoard } from "@/components/arrivals";
import {
  NearbyStops,
  SearchField,
  StopList,
  searchStops,
} from "@/components/stops";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, LineBadge, SectionTitle, Skeleton } from "@/components/ui";
import { setQuery, useQuery, useSearching } from "@/components/ui-store";
import { Onboarding } from "@/components/onboarding";
import { JourneyCard } from "@/components/journey";
import { PayLink } from "@/components/pay-link";
import { clearRecents, useRecentStops } from "@/components/recents-store";
import { InstallHint } from "@/components/install-hint";
import { useSettings } from "@/components/settings-store";
import { stopHref, lineHref } from "@/lib/routes";
import {
  distanceM,
  requestLocation,
  useLocation,
} from "@/components/location-store";
import type { BusStop } from "@/lib/domain";

/** A favourite closer than this counts as "where you are"; the nearest stop is not needed. */
const NEAR_FAVOURITE_M = 400;
/** Further than this, the nearest stop is not a walk away: not worth showing first. */
const NEAREST_MAX_M = 1200;
/** The stop across the street (other direction) usually sits this close. */
const ALSO_NEAR_M = 200;
/** A stop this much further but with more lines is the better pick (about two minutes' walk). */
const CHOICE_SLACK_M = 150;

/** The stop to send someone to: closest, or one a couple of minutes further with more lines. */
function pickNearest(stops: BusStop[], here: { lat: number; lon: number }) {
  const ranked = stops
    .map((s) => ({ s, d: distanceM(here, s) }))
    .sort((a, b) => a.d - b.d);
  const closest = ranked[0];
  const pick = closest
    ? ranked
        .filter((r) => r.d - closest.d <= CHOICE_SLACK_M)
        .sort((a, b) => b.s.lineIds.length - a.s.lineIds.length || a.d - b.d)[0]
    : undefined;
  return { ranked, closest, pick };
}

const LAUNCH_KEY = "logrono-bus:launched";

/**
 * Where the app opens: shortcuts from the icon (?abrir=favorita, ?abrir=cerca) and, for the
 * installed app, the stop chosen with "Abrir la app en esta parada" (once per launch).
 */
function useLaunchTarget() {
  const { network, favourites, favouritesReady } = useTransit();
  const geo = useLocation();
  const router = useRouter();
  const [wantNearest, setWantNearest] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || !network || !favouritesReady) return;
    handled.current = true;
    const ask = new URLSearchParams(window.location.search).get("abrir");
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      nav.standalone === true;
    let firstOpen = false;
    try {
      firstOpen = !sessionStorage.getItem(LAUNCH_KEY);
      sessionStorage.setItem(LAUNCH_KEY, "1");
    } catch {
      /* ignore */
    }
    if (
      ask === "favorita" ||
      (!ask && standalone && firstOpen && favourites.startStop)
    ) {
      const target = favourites.startStop ?? favourites.stops[0];
      router.replace(target ? stopHref(target) : "/favoritas/");
    } else if (ask === "cerca") {
      requestLocation();
      setWantNearest(true);
    }
  }, [network, favourites, favouritesReady, router]);

  useEffect(() => {
    if (!wantNearest || !network) return;
    if (geo.status === "ok") {
      setWantNearest(false);
      const { pick } = pickNearest(network.stops, geo);
      if (pick && pick.d <= NEAREST_MAX_M) router.replace(stopHref(pick.s.id));
      else router.replace("/");
    } else if (
      geo.status === "denied" ||
      geo.status === "error" ||
      geo.status === "unsupported"
    ) {
      setWantNearest(false);
      router.replace("/");
    }
  }, [wantNearest, geo, network, router]);
}

function formatDistance(m: number): string {
  return m < 1000
    ? `${Math.round(m / 10) * 10} m`
    : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/** The stop you are standing next to, with its arrivals, and the one across the street. */
function NearestStop({
  stop,
  also,
}: {
  stop: BusStop;
  metres: number;
  also: { s: BusStop; d: number }[];
}) {
  const { lineById } = useTransit();
  const headsignAt = (lineId: string, stopId: string) =>
    lineById.get(lineId)?.directions.find((d) => d.stopIds.includes(stopId))
      ?.headsign ?? null;
  return (
    <section className="mb-6">
      <div className="mb-2.5 px-1">
        <p className="mb-0.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">Cerca de ti</p>
        <h2 className="min-w-0 truncate text-[22px] brand-title">
          <Link href={stopHref(stop.id)} className="tap">{stop.name}</Link>
        </h2>
      </div>
      <ArrivalsBoard stopId={stop.id} limit={4} />
      {also.length > 0 && (
        <div className="mt-2.5 px-1">
          <p className="mb-1 text-[12px] text-ink-3">También cerca</p>
          <ul className="flex flex-col gap-1">
            {also.map(({ s, d }) => (
              <li key={s.id}>
                <Link
                  href={stopHref(s.id)}
                  className="flex min-h-[36px] items-center gap-2 text-[14px]"
                >
                  <span className="shrink-0 font-medium text-accent">
                    {s.name}
                  </span>
                  <span className="flex min-w-0 items-center gap-1">
                    {s.lineIds.map((id) => {
                      const l = lineById.get(id);
                      return l ? (
                        <LineBadge key={id} line={l} size={10} />
                      ) : null;
                    })}
                    {/* Twin stops on each side of the street: say which way this one goes. */}
                    {s.lineIds.length === 1 &&
                      headsignAt(s.lineIds[0], s.id) && (
                        <span className="truncate text-[12px] text-ink-2">
                          hacia {headsignAt(s.lineIds[0], s.id)}
                        </span>
                      )}
                  </span>
                  <span className="ml-auto shrink-0 text-[12px] text-ink-3">
                    {formatDistance(d)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function LineLegend() {
  const { network, vehicles, hiddenLines, toggleLine, showAllLines } =
    useTransit();
  if (!network) return null;
  const counts = new Map<string, number>();
  for (const v of vehicles)
    if (v.state === "live")
      counts.set(v.lineId, (counts.get(v.lineId) ?? 0) + 1);
  return (
    <>
      <SectionTitle
        aside={
          hiddenLines.size > 0 && (
            <button
              onClick={showAllLines}
              className="text-[12px] font-medium text-ink-2 underline underline-offset-2"
            >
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
            <li
              key={l.id}
              className="flex min-h-[52px] items-center gap-1 pr-3"
            >
              <button
                type="button"
                onClick={() => toggleLine(l.id)}
                aria-pressed={on}
                aria-label={
                  on
                    ? `Ocultar línea ${l.code} en el mapa`
                    : `Mostrar línea ${l.code} en el mapa`
                }
                className="grid h-[52px] w-12 shrink-0 place-items-center text-ink-2 hover:text-ink"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                  {on ? (
                    <>
                      <path
                        d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <circle cx="12" cy="12" r="3" fill="currentColor" />
                    </>
                  ) : (
                    <path
                      d="M3 3l18 18M10.6 5.6A10 10 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 01-3 3.8M6.3 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5a9.7 9.7 0 004.4-1"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                  )}
                </svg>
              </button>
              <Link
                href={lineHref(l.id)}
                className={`flex min-w-0 flex-1 items-center gap-3 self-stretch active:bg-white/60 ${on ? "" : "opacity-45"}`}
              >
                <LineBadge line={l} size={13} />
                <span className="min-w-0 flex-1 truncate text-[14px]">
                  {l.name}
                </span>
                <span
                  className="tnum shrink-0 text-[12px] text-ink-3"
                  title="Autobuses con posición en directo"
                >
                  {n > 0 ? `${n} en ruta` : "—"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[12px] text-ink-3">
        El ojo muestra u oculta cada línea en el mapa. Las búho tienen la
        insignia redonda y el trazado discontinuo.
      </p>
    </>
  );
}

/** What the sheet shows while the search field is focused and still empty. */
function SearchStart() {
  const { network, stopById, favourites, lineById } = useTransit();
  const router = useRouter();
  const recentIds = useRecentStops();
  if (!network) return null;
  // Favourites already have their own list; recents are the ones you did not save.
  const recents = recentIds
    .filter((id) => !favourites.stops.includes(id))
    .map((id) => stopById.get(id))
    .filter((s) => s !== undefined);
  const favs = favourites.stops
    .map((id) => stopById.get(id))
    .filter((s) => s !== undefined);
  const lines = [...network.lines].sort(
    (a, b) =>
      Number(a.isNight) - Number(b.isNight) ||
      a.code.localeCompare(b.code, "es", { numeric: true }),
  );
  return (
    <div className="pt-1">
      <p className="px-1 text-[15px] text-ink-2">
        Escribe el nombre o el número de una parada, o el número de una línea.
      </p>
      {favs.length > 0 && (
        <>
          <SectionTitle>Tus favoritas</SectionTitle>
          <ul className="list-card">
            {favs.map((s) => (
              <li key={s.id}>
                <Link
                  href={stopHref(s.id)}
                  onMouseDown={(e) => e.preventDefault()}
                  className="flex min-h-[48px] items-center gap-3 px-4 text-[15px] font-medium"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {favourites.labels?.[s.id]?.name ?? s.name}
                  </span>
                  <span className="tnum text-[13px] text-ink-3">{s.id}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {recents.length > 0 && (
        <>
          <SectionTitle
            aside={
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={clearRecents}
                className="-my-3 min-h-[44px] px-1 text-[13px] font-medium text-ink-3"
              >
                Borrar
              </button>
            }
          >
            Vistas hace poco
          </SectionTitle>
          <ul className="list-card">
            {recents.map((s) => (
              <li key={s.id}>
                <Link
                  href={stopHref(s.id)}
                  onMouseDown={(e) => e.preventDefault()}
                  className="flex min-h-[48px] items-center gap-3 px-4 text-[15px]"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden className="shrink-0 text-ink-3">
                    <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="tnum text-[13px] text-ink-3">{s.id}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <SectionTitle>Líneas</SectionTitle>
      <div className="flex flex-wrap gap-2 px-1">
        {lines.map((l) => (
          <button
            key={l.id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => router.push(lineHref(l.id))}
            aria-label={`Línea ${l.code}: ${lineById.get(l.id)?.name ?? ""}`}
            className="grid min-h-[44px] min-w-[44px] place-items-center"
          >
            <LineBadge line={l} size={16} />
          </button>
        ))}
      </div>
      <PayLink className="mt-6" keepFocus />
    </div>
  );
}

export default function HomePage() {
  const { network, networkError, retryNetwork, stopById, favourites } = useTransit();
  const searching = useSearching();
  const { onboarded } = useSettings();
  useLaunchTarget();
  const geo = useLocation();
  // Typed in the floating search on phones, in the field below on desktop.
  const q = useQuery();

  if (networkError && !network) {
    return (
      <ErrorNote onRetry={retryNetwork}>
        {networkError} La app lo vuelve a intentar sola en unos segundos.
      </ErrorNote>
    );
  }
  if (!network) return <Skeleton rows={6} />;

  const results = searchStops(network.stops, q);
  let favStops = favourites.stops
    .map((id) => stopById.get(id))
    .filter((s) => s !== undefined);

  // Where you are decides what comes first: the favourite you are at, or the stop next to you.
  let nearest: {
    stop: BusStop;
    metres: number;
    also: { s: BusStop; d: number }[];
  } | null = null;
  if (geo.status === "ok") {
    const here = { lat: geo.lat, lon: geo.lon };
    favStops = [...favStops].sort(
      (a, b) => distanceM(here, a) - distanceM(here, b),
    );
    const atFavourite =
      favStops.length > 0 && distanceM(here, favStops[0]) <= NEAR_FAVOURITE_M;
    // Among the stops a couple of minutes' walk apart, the one with most lines is the useful one.
    const { ranked, closest, pick } = pickNearest(network.stops, here);
    if (
      !atFavourite &&
      pick &&
      pick.d <= NEAREST_MAX_M &&
      !favourites.stops.includes(pick.s.id)
    ) {
      const also = ranked
        .filter(
          (r) =>
            r.s.id !== pick.s.id &&
            r.d - closest.d <= ALSO_NEAR_M &&
            !favourites.stops.includes(r.s.id),
        )
        .slice(0, 2);
      nearest = { stop: pick.s, metres: pick.d, also };
    }
  }
  const lineHits = q.trim()
    ? network.lines.filter(
        (l) => l.code.toLowerCase() === q.trim().toLowerCase(),
      )
    : [];

  return (
    <div>
      <div className="mb-4 hidden md:block">
        <SearchField
          value={q}
          onChange={setQuery}
          placeholder="Busca una parada o su número"
        />
      </div>

      {searching && !q.trim() ? (
        <SearchStart />
      ) : q.trim() ? (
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
            lineHits.length === 0 && (
              <div className="text-[14px] leading-relaxed text-ink-2">
                <p className="font-medium text-ink">Ninguna parada se llama «{q}».</p>
                <p className="mt-1">
                  Prueba con el número que aparece en el poste de la parada (por ejemplo, 105) o con el número de una
                  línea.
                </p>
                <Link href="/paradas" className="mt-1 inline-flex min-h-[44px] items-center font-medium text-accent">
                  Ver las paradas cerca de mí
                </Link>
              </div>
            )
          )}
        </div>
      ) : (
        <>
          {!onboarded && <Onboarding />}
          <InstallHint />
          {/* Saved journeys first: they answer the question you open the app with. */}
          {(favourites.journeys?.length ?? 0) > 0 && (
            <div className="mb-6 space-y-3">
              {favourites.journeys!.map((j) => (
                <JourneyCard key={j.id} journey={j} />
              ))}
            </div>
          )}
          {nearest && (
            <NearestStop
              stop={nearest.stop}
              metres={nearest.metres}
              also={nearest.also}
            />
          )}
          {favStops.length > 0 ? (
            favStops.map((s, i) => (
              <section key={s.id} className={i > 0 ? "mt-6" : ""}>
                <div className="mb-2.5 px-1">
                  {/* What this stop is to you, as a small line above its name (it floated loose on the right). */}
                  <p className="tnum mb-0.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">
                    {geo.status === "ok"
                      ? `${i === 0 && !nearest ? "Favorita, la más cercana" : "Favorita"} · ${formatDistance(distanceM(geo, s))}`
                      : "Favorita"}
                  </p>
                  <Link href={stopHref(s.id)} className="tap block min-w-0">
                    <h2 className="truncate text-[22px] brand-title">
                      {favourites.labels?.[s.id]?.name ?? s.name}
                    </h2>
                    {favourites.labels?.[s.id]?.name && (
                      <p className="truncate text-[13px] text-ink-2">
                        {s.name}
                      </p>
                    )}
                  </Link>
                </div>
                <ArrivalsBoard
                  stopId={s.id}
                  limit={4}
                  only={favourites.labels?.[s.id]?.only}
                  alternatives={i === 0 && !nearest}
                />
              </section>
            ))
          ) : nearest ? (
            <p className="-mt-3 mb-6 px-1 text-[12px] text-ink-3">
              Guarda una parada con la estrella y verás aquí sus próximos
              autobuses.
            </p>
          ) : (
            <>
              <SectionTitle>Cerca de ti</SectionTitle>
              {geo.status === "ok" ? (
                <NearbyStops />
              ) : (
                <div className="list-card px-4 py-3">
                  <button
                    onClick={requestLocation}
                    disabled={geo.status === "asking"}
                    className="-my-2 inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-accent disabled:opacity-60"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
                      <circle
                        cx="12"
                        cy="12"
                        r="8"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                    </svg>
                    {geo.status === "asking"
                      ? "Buscando tu ubicación…"
                      : "Ver los autobuses de la parada más cercana"}
                  </button>
                  {geo.status === "denied" && (
                    <p className="mt-1 text-[13px] text-ink-2">
                      El navegador no permite usar tu ubicación. Actívala en los
                      ajustes del sitio o busca la parada por su nombre.
                    </p>
                  )}
                </div>
              )}
              <p className="mt-2 text-[12px] text-ink-3">
                Guarda una parada con la estrella y verás aquí sus próximos
                autobuses.
              </p>
            </>
          )}
          <LineLegend />
        </>
      )}
    </div>
  );
}
