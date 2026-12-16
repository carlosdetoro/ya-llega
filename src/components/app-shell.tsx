"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { AppIcon, TrazoLoader, Wordmark } from "./brand";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Component, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { requestLocation } from "./location-store";
import { BottomSheet } from "./bottom-sheet";
import { useOnline } from "./online-store";
import { sheet } from "./sheet-store";
import { useTransit } from "./transit-context";
import { DemoBanner, StatusPill, notePageView } from "./ui";
import {
  editFavourite,
  isSearching,
  mapActions,
  setQuery,
  setSearching,
  useQuery,
} from "./ui-store";
import { useDetail } from "@/lib/routes";
import { VehiclePanel } from "./vehicle-panel";
import { TripBanner } from "./trip";
import { WaitBanner } from "./wait-alert";

const MapView = dynamic(() => import("./map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center bg-paper">
      <TrazoLoader label="Cargando mapa" />
    </div>
  ),
});

/**
 * The map is the heaviest part of the app (≈290 KB compressed). Loaded at once, it competed with
 * the arrivals for the connection and the processor, so on a modest phone the times people came
 * for appeared later. Now it starts once the network (lines and stops) is in and the browser is
 * free, or after 2.5 s at the latest.
 */
function DeferredMap() {
  const { network } = useTransit();
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (go) return;
    const late = setTimeout(() => setGo(true), 2500);
    if (!network) return () => clearTimeout(late);
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => setGo(true), { timeout: 800 })
      : window.setTimeout(() => setGo(true), 200);
    return () => {
      clearTimeout(late);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else clearTimeout(idle as number);
    };
  }, [network, go]);
  const [attempt, setAttempt] = useState(0);
  if (!go) return <div className="absolute inset-0 bg-paper" aria-hidden />;
  // Without WebGL2 MapLibre throws while building the map, and an uncaught throw there took the
  // whole app down: lines, stops and arrivals included (seen with WebGL turned off, 16 Dec 2026).
  // The map is now fenced off: if it cannot be drawn, the rest keeps working.
  if (!canDrawMap()) return <MapUnavailable />;
  return (
    <MapBoundary key={attempt} fallback={<MapUnavailable onRetry={() => setAttempt((n) => n + 1)} />}>
      <MapView />
    </MapBoundary>
  );
}

function canDrawMap() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

class MapBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("Mapa no disponible:", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function MapUnavailable({ onRetry }: { onRetry?: () => void }) {
  // The locate button on the map has nothing to centre: it still finds the nearest stop.
  useEffect(() => {
    mapActions.locate = requestLocation;
    return () => {
      mapActions.locate = () => {};
    };
  }, []);
  return (
    <div className="absolute inset-0 bg-paper">
      <div
        role="status"
        className="absolute inset-x-4 top-[calc(var(--top-inset)+72px)] rounded-[20px] bg-paper-raised p-5 shadow-sm ring-1 ring-rule md:top-4 md:mx-auto md:max-w-md"
      >
        <p className="text-[17px] font-semibold text-ink">No podemos mostrar el mapa</p>
        <p className="mt-1.5 text-[15px] leading-snug text-ink-2">
          Este móvil no puede dibujarlo. Puedes seguir consultando paradas, líneas y llegadas.
        </p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-3 min-h-[44px] text-[15px] font-medium text-accent">
            Volver a cargar el mapa
          </button>
        )}
      </div>
    </div>
  );
}

const ICONS = {
  map: "M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14",
  lines: "M5 7h14M5 12h14M5 17h9",
  stops:
    "M12 21s-6-5.5-6-11a6 6 0 1112 0c0 5.5-6 11-6 11zm0-8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  settings:
    "M4 7h9.8M18.2 7H20M4 17h3.8M12.2 17H20M18.2 7a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 1 1 4.4 0M12.2 17a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 1 1 4.4 0",
};

const GLASS_STYLES = ["cristal", "transparente", "lente", "iris"];

const NAV = [
  { href: "/", label: "Mapa", icon: ICONS.map },
  { href: "/lineas", label: "Líneas", icon: ICONS.lines },
  { href: "/paradas", label: "Paradas", icon: ICONS.stops },
  // Until route planning exists, this place holds favourites (usability report, U2).
  { href: "/favoritas", label: "Favoritas", icon: ICONS.star },
] as const;

/* On the phone, Ajustes is a tab with its name: behind the logo nobody found it (usability report, roadmap 50).
   On desktop it stays as the icon in the panel header. */
const PHONE_NAV = [...NAV, { href: "/ajustes", label: "Ajustes", icon: ICONS.settings }] as const;

/** Pages reached from Ajustes keep its tab lit. */
const SETTINGS_PAGES = /^\/(ajustes|acerca|daltonismo|caso|sistema)(\/|$)/;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  // A stop or line page belongs to its list's tab.
  if (href === "/paradas" && /^\/parada\/?$/.test(pathname)) return true;
  if (href === "/lineas" && /^\/linea\/?$/.test(pathname)) return true;
  if (href === "/ajustes") return SETTINGS_PAGES.test(pathname);
  return pathname.startsWith(href);
}

function Icon({
  d,
  size = 22,
  width = 1.8,
}: {
  d: string;
  size?: number;
  width?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={width}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HomeWordmark() {
  return (
    <Link
      href="/"
      className="flex min-h-[40px] items-center gap-2.5"
      aria-label="Ya llega, inicio"
    >
      <AppIcon size={32} />
      <Wordmark size={21} />
    </Link>
  );
}

function LiveStatus() {
  const { vehiclesState, tick, mode, vehicles } = useTransit();
  if (mode === "demo") return null;
  const count = vehicles.filter((v) => v.state === "live").length;
  return (
    <div className="flex items-center gap-2">
      <StatusPill state={vehiclesState} tick={tick} />
      {vehiclesState === "live" && (
        <span className="tnum text-[13px] text-ink-3">{count} {count === 1 ? "autobús" : "autobuses"}</span>
      )}
    </div>
  );
}

/** The live chip under the floating search: one line, one meaning. */
/** Said plainly, on every screen: no connection means nothing on screen is live. */
function OfflineChip() {
  return (
    <div
      role="status"
      className="pointer-events-auto mx-auto mt-2 flex w-max max-w-full items-center gap-2 rounded-full bg-amber px-3.5 py-1.5 text-[13px] font-semibold text-on-amber shadow-[0_8px_24px_rgb(0_0_0/0.18)]"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        aria-hidden
        className="shrink-0"
      >
        <path
          d="M2 8.5a15 15 0 0120 0M5.5 12a10 10 0 0113 0M9 15.5a5 5 0 016 0M12 19h.01M3 3l18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      Sin conexión · el móvil no está conectado
    </div>
  );
}

function LiveChip() {
  const { vehiclesState, tick, mode, vehicles } = useTransit();
  const online = useOnline();
  if (!online) return <OfflineChip />;
  if (mode === "demo") return null;
  const count = vehicles.filter((v) => v.state === "live").length;
  const copy = {
    live: `En directo, ${count} ${count === 1 ? "autobús" : "autobuses"}`,
    stale: "Posiciones sin actualizar",
    unavailable: "Posiciones no disponibles",
    scheduled: "Según horario",
  }[vehiclesState];
  // Tapping the chip opens the state of the whole network.
  return (
    <Link
      href="/red"
      aria-label={`${copy}. Ver el estado de la red`}
      onClick={() => sheet.snap === "hidden" && sheet.request("half")}
      className={`tap glass tnum pointer-events-auto mx-auto flex h-[30px] w-max items-center gap-2 rounded-full px-3 text-[13px] font-medium ${
        vehiclesState === "live" ? "text-ink" : "text-amber"
      }`}
    >
      {vehiclesState === "live" ? (
        <span
          key={tick}
          className="live-dot"
          data-tick={tick ? "true" : "false"}
          aria-hidden
        />
      ) : (
        <span className="h-[2px] w-2.5 bg-current" aria-hidden />
      )}
      {copy}
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="-mr-0.5 text-ink-3">
        <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </Link>
  );
}

const roundButton =
  "glass pointer-events-auto grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full text-ink active:scale-95 transition-transform";

/** Mobile top: search + locate on browse screens, back + favourite on detail screens. */
function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const q = useQuery();
  const {
    stopById,
    lineById,
    favourites,
    toggleFavouriteStop,
    toggleFavouriteLine,
    selectVehicle,
  } = useTransit();
  const detail = useDetail();
  const online = useOnline();

  if (detail.kind) {
    const { id } = detail;
    const stop = detail.kind === "stop" ? stopById.get(id) : undefined;
    const line = detail.kind === "line" ? lineById.get(id) : undefined;
    const fav = stop
      ? favourites.stops.includes(stop.id)
      : line
        ? favourites.lines.includes(line.id)
        : false;
    const name = stop
      ? `la parada ${stop.name}`
      : line
        ? `la línea ${line.code}`
        : "";
    return (
      // Leaving a card is the sheet's X (or a swipe down); no second "back" with another destination.
      <>
        {!online && <OfflineChip />}
      </>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5">
        <label className="glass pointer-events-auto flex h-[50px] min-w-0 flex-1 items-center gap-2.5 rounded-full pl-[18px] pr-2 focus-within:ring-2 focus-within:ring-ink/70">
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            aria-hidden
            className="shrink-0"
          >
            <circle
              cx="11"
              cy="11"
              r="6.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            />
            <path
              d="M16 16l4.5 4.5"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
          <span className="sr-only">Buscar parada o línea</span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQuery(e.target.value);
              if (pathname !== "/" && pathname !== "/paradas") router.push("/");
            }}
            onFocus={() => {
              selectVehicle(null);
              setSearching(true);
              // Searching happens on the map tab, with the whole sheet for results.
              if (pathname !== "/") router.push("/");
              sheet.request("full");
            }}
            onBlur={() => {
              // Let a tap on a suggestion land before the start view goes away.
              window.setTimeout(() => setSearching(false), 200);
            }}
            placeholder="Parada o línea"
            autoComplete="off"
            enterKeyHint="search"
            // 17px: iOS never zooms a field at 16px or more.
            className="h-full min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-2 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Borrar búsqueda"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2"
            >
              <Icon d="M7 7l10 10M17 7L7 17" size={16} width={2} />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={() => mapActions.locate()}
          aria-label="Mi ubicación"
          className={roundButton}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            <path d="M20 4L4 11l7 2 2 7z" fill="currentColor" />
          </svg>
        </button>
      </div>
      <LiveChip />
    </div>
  );
}

/** Tab bar: one glass capsule with the four places. */
function TabBar({
  innerRef,
}: {
  innerRef: React.RefObject<HTMLElement | null>;
}) {
  const pathname = usePathname();
  return (
    <nav
      ref={innerRef}
      aria-label="Principal"
      className="absolute inset-x-[6px] z-20 min-[360px]:inset-x-[10px] md:hidden"
      style={{
        bottom: "max(var(--tab-gap), calc(env(safe-area-inset-bottom) + 8px))",
      }}
    >
      {/* One capsule for the five places, Favoritas and Ajustes included. */}
      {/* At 320 px (iPhone SE) five 13 px names only fit without the gaps and a hair tighter. */}
      <ul className="glass grid h-[var(--tab-h)] grid-cols-5 gap-0 rounded-full p-1 tracking-[-0.01em] min-[360px]:gap-1 min-[360px]:tracking-normal">
        {PHONE_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const star = item.href === "/favoritas";
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={(e) => {
                  // The tab of the screen you are on works as a switch: open panel closes, closed opens.
                  // On a stop or line page it still goes back to the list.
                  const here = pathname.replace(/\/$/, "") === item.href || (item.href === "/" && pathname === "/");
                  if (here && sheet.snap !== "hidden") {
                    e.preventDefault();
                    sheet.request("hidden");
                  } else if (sheet.snap === "hidden") {
                    sheet.request("half");
                  }
                }}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[13px] transition-colors ${
                  active
                    ? "bg-white/60 font-semibold text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.95),0_2px_10px_rgb(20_24_27/0.12)]"
                    : "font-medium text-ink active:bg-white/40"
                }`}
              >
                {star ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
                    <path
                      d={item.icon}
                      fill={active ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <Icon d={item.icon} />
                )}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const detail = useDetail();
  const { mode, referenceTime, selectedVehicleId, selectVehicle } =
    useTransit();
  const navRef = useRef<HTMLElement>(null);

  // A new screen starts with the sheet at mid height and no bus selected.
  useEffect(() => {
    sheet.request(isSearching() ? "full" : "half");
    selectVehicle(null);
  }, [pathname, detail.id, selectVehicle]);

  // Glass style: ?glass=transparente|lente|iris|cristal in the address, remembered on this device.
  const params = useSearchParams();
  useEffect(() => {
    const KEY = "logrono-bus:glass";
    const asked = params.get("glass");
    let style = "cristal";
    try {
      if (asked && GLASS_STYLES.includes(asked))
        localStorage.setItem(KEY, asked);
      style = localStorage.getItem(KEY) ?? style;
    } catch {
      style = asked && GLASS_STYLES.includes(asked) ? asked : style;
    }
    if (style === "cristal") delete document.documentElement.dataset.glass;
    else document.documentElement.dataset.glass = style;
  }, [params]);

  // Cards (a bus, a stop, a line) close back to the map; the browse sheet can only shrink.
  const router = useRouter();
  const closeCard = selectedVehicleId
    ? () => selectVehicle(null)
    : detail.kind
      ? () => router.push("/")
      : undefined;
  const closeLabel = selectedVehicleId
    ? "Cerrar autobús"
    : detail.kind === "stop"
      ? "Cerrar parada"
      : "Cerrar línea";

  // A tapped bus opens its card at mid height.
  useEffect(() => {
    if (selectedVehicleId) sheet.request("half");
  }, [selectedVehicleId]);

  return (
    <div className="flex h-dvh flex-col">
      {mode === "demo" && <DemoBanner referenceTime={referenceTime} />}
      <div className="relative flex min-h-0 flex-1">
        {/* Desktop: the same language as the phone. A floating glass panel over a full-bleed map,
            clear of the edges, instead of a flat column beside it. */}
        <aside className="glass-strong absolute bottom-4 left-4 top-4 z-10 hidden w-[var(--sidebar)] flex-col overflow-hidden rounded-[28px] md:flex">
          <header className="flex items-center justify-between px-5 pb-3 pt-4">
            <HomeWordmark />
            <div className="flex items-center gap-2">
              {/* On desktop there is no logo button over the map: settings live here. */}
              <Link
                href="/ajustes"
                aria-label="Ajustes"
                title="Ajustes"
                className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-white/60 hover:text-ink"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
                  <path
                    d="M4 7h10M18 7h2M4 17h4M12 17h8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </Link>
            </div>
          </header>
          <div className="whitespace-nowrap px-5 pb-3">
            <LiveStatus />
          </div>
          <nav aria-label="Principal" className="px-4">
            {/* Tabs in one capsule, like the phone's tab bar. */}
            <ul className="flex gap-1 rounded-full bg-ink/[0.05] p-1">
              {NAV.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="flex-1">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-full px-2 text-[14px] font-medium ${
                        active
                          ? "bg-accent-soft text-accent"
                          : "text-ink-2 hover:bg-white/60 hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-5">
            {children}
          </div>
          <footer className="flex gap-4 border-t border-rule px-5 py-3 text-[13px] text-ink-3">
            <Link href="/avisos" className="hover:text-ink">
              Avisos del servicio
            </Link>
            <Link href="/ajustes" className="hover:text-ink">
              Ajustes
            </Link>
            <Link href="/acerca" className="hover:text-ink">
              Sobre la app
            </Link>
          </footer>
        </aside>

        {/* Map */}
        <main className="relative min-w-0 flex-1">
          <DeferredMap />
          <div
            className="pointer-events-none absolute inset-x-4 top-0 z-10 md:hidden"
            style={{ paddingTop: "var(--top-inset)" }}
          >
            <TopBar />
            {/* A trip in progress or a bus you are waiting for stays in sight on every screen. */}
            <div className="mt-2 flex flex-col gap-2">
              <TripBanner />
              <WaitBanner />
            </div>
          </div>
          <div className="pointer-events-none absolute left-[calc(var(--sidebar)+40px)] top-4 z-10 hidden w-[380px] flex-col gap-2 md:flex">
            <TripBanner />
            <WaitBanner />
          </div>
          {/* Selected bus: floating card on desktop */}
          {selectedVehicleId && (
            <div className="pointer-events-none absolute bottom-6 left-[calc(var(--sidebar)+40px)] hidden md:block">
              <VehiclePanel />
            </div>
          )}
        </main>

        {/* Mobile: floating glass sheet over the floating tab bar */}
        <BottomSheet
          navRef={navRef}
          onClose={closeCard}
          closeLabel={closeLabel}
          tone={selectedVehicleId ? "brand" : undefined}
        >
          {selectedVehicleId ? <VehiclePanel /> : children}
        </BottomSheet>
        <TabBar innerRef={navRef} />
      </div>
    </div>
  );
}

/** The shell reads the query string (which stop or line is open): a Suspense boundary is required. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Counts screens seen, so the back buttons know whether there is somewhere in the app to go back to.
  useEffect(() => notePageView(), [pathname]);
  // The design system is a document, not a map screen: it gets the whole page.
  if (/^\/(sistema|caso)\/?$/.test(pathname)) {
    return <div className="h-dvh overflow-y-auto bg-paper text-ink">{children}</div>;
  }
  return (
    <Suspense>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
