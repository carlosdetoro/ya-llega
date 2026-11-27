"use client";

import { recolour } from "@/lib/cvd";
import { useSettings } from "./settings-store";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  BusLine,
  BusStop,
  BusVehicle,
  DataMode,
  DataState,
  DirectionId,
  FavouriteLabel,
  Favourites,
  Network,
  VehicleSnapshot,
} from "@/lib/domain";
import { useApi, useNow } from "./use-api";

/** Matches the server TTL and the official site's own refresh rate. */
const VEHICLE_POLL_MS = 10_000;
/** No successful refresh for this long → everything on the map is shown as STALE. */
const CLIENT_STALE_MS = 45_000;

export interface PlacedVehicle extends BusVehicle {
  /** Degrees clockwise from north, from the last observed movement; null until it moves. */
  bearing: number | null;
}

interface TransitValue {
  mode: DataMode | null;
  referenceTime: string | null;
  network: Network | null;
  networkError: string | null;
  retryNetwork: () => void;
  lineById: Map<string, BusLine>;
  stopById: Map<string, BusStop>;
  vehicles: PlacedVehicle[];
  vehiclesState: DataState;
  vehiclesUpdatedAt: string | null;
  vehiclesError: string | null;
  discardedVehicles: number;
  tick: number;
  /** "Now" for countdowns: the recording time in demo mode, the real clock otherwise. */
  now: number;
  hiddenLines: Set<string>;
  toggleLine: (id: string) => void;
  showAllLines: () => void;
  selectedVehicleId: string | null;
  selectVehicle: (id: string | null) => void;
  /** Direction shown on the line page; the map highlights only that one. */
  lineDirection: DirectionId;
  setLineDirection: (d: DirectionId) => void;
  favourites: Favourites;
  toggleFavouriteStop: (id: string) => void;
  toggleFavouriteLine: (id: string) => void;
  setFavouriteLabel: (stopId: string, label: FavouriteLabel) => void;
  setStartStop: (stopId: string | null) => void;
  /** Replaces all favourites at once (bringing them from another phone). */
  replaceFavourites: (next: Favourites) => void;
  /** Favourites have been read from the device (they start empty until then). */
  favouritesReady: boolean;
}

const TransitContext = createContext<TransitValue | null>(null);

const FAV_KEY = "logrono-bus:favourites:v1";
const NET_KEY = "logrono-bus:network:v1";
const NET_MAX_AGE_MS = 7 * 24 * 3_600_000;

function bearingBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
  const x =
    Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = (b.lat - a.lat) * 111_320;
  const dLon = (b.lon - a.lon) * 111_320 * Math.cos(a.lat * (Math.PI / 180));
  return Math.hypot(dLat, dLon);
}

export function TransitProvider({ children }: { children: ReactNode }) {
  const net = useApi<Network>("network");
  // Last network seen on this device, so the map draws instantly on the next visit.
  const [cachedNetwork, setCachedNetwork] = useState<Network | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(NET_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { savedAt: number; mode: string; network: Network };
      if (Date.now() - saved.savedAt < NET_MAX_AGE_MS) setCachedNetwork(saved.network);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    if (!net.data || !net.mode) return;
    try {
      localStorage.setItem(NET_KEY, JSON.stringify({ savedAt: Date.now(), mode: net.mode, network: net.data }));
    } catch {
      /* storage full or private mode */
    }
  }, [net.data, net.mode]);
  // Colour-blind modes recolour the lines once, here, so map, badges and lists all follow.
  const { cvd } = useSettings();
  const rawNetwork = net.data ?? cachedNetwork;
  const network = useMemo(() => (rawNetwork ? recolour(rawNetwork, cvd) : rawNetwork), [rawNetwork, cvd]);
  const veh = useApi<VehicleSnapshot>(net.data || cachedNetwork ? "vehicles" : null, VEHICLE_POLL_MS);
  const clock = useNow(5_000);

  const [hiddenLines, setHiddenLines] = useState<Set<string>>(new Set());
  const [selectedVehicleId, selectVehicle] = useState<string | null>(null);
  const [lineDirection, setLineDirection] = useState<DirectionId>("ida");
  const [favourites, setFavourites] = useState<Favourites>({ stops: [], lines: [] });
  const [favouritesReady, setFavouritesReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) setFavourites({ stops: [], lines: [], ...JSON.parse(raw) });
    } catch {
      /* private mode: favourites live only in memory */
    }
    setFavouritesReady(true);
  }, []);

  const saveFavourites = useCallback((next: Favourites) => {
    setFavourites(next);
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleIn = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  // Remember the previous position of each bus to orient its marker.
  const previous = useRef(new Map<string, { lat: number; lon: number; bearing: number | null }>());
  const vehicles = useMemo<PlacedVehicle[]>(() => {
    const list = veh.data?.vehicles ?? [];
    return list.map((v) => {
      const prev = previous.current.get(v.id);
      let bearing = prev?.bearing ?? null;
      if (prev && metres(prev, v) > 12) bearing = bearingBetween(prev, v);
      previous.current.set(v.id, { lat: v.lat, lon: v.lon, bearing });
      return { ...v, bearing };
    });
  }, [veh.data]);

  const isDemo = (net.mode ?? veh.mode) === "demo";
  const referenceTime = net.referenceTime ?? veh.referenceTime;
  const now = isDemo && referenceTime ? Date.parse(referenceTime) : clock;

  let vehiclesState: DataState = "unavailable";
  if (veh.data) {
    const clientStale = veh.lastOk !== null && clock - veh.lastOk > CLIENT_STALE_MS;
    vehiclesState = veh.stale || clientStale ? "stale" : "live";
  }

  const value: TransitValue = {
    mode: net.mode ?? veh.mode,
    referenceTime,
    network,
    networkError: net.error,
    retryNetwork: net.refresh,
    lineById: useMemo(() => new Map((network?.lines ?? []).map((l) => [l.id, l])), [network]),
    stopById: useMemo(() => new Map((network?.stops ?? []).map((s) => [s.id, s])), [network]),
    vehicles: vehiclesState === "stale" ? vehicles.map((v) => ({ ...v, state: "stale" as const })) : vehicles,
    vehiclesState,
    vehiclesUpdatedAt: veh.data?.fetchedAt ?? null,
    vehiclesError: veh.error,
    discardedVehicles: veh.data?.discarded ?? 0,
    tick: veh.tick,
    now,
    hiddenLines,
    toggleLine: (id) => setHiddenLines((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id])),
    showAllLines: () => setHiddenLines(new Set()),
    selectedVehicleId,
    selectVehicle,
    lineDirection,
    setLineDirection,
    favourites,
    toggleFavouriteStop: (id) => {
      const removing = favourites.stops.includes(id);
      const labels = { ...(favourites.labels ?? {}) };
      if (removing) delete labels[id];
      const startStop = removing && favourites.startStop === id ? undefined : favourites.startStop;
      saveFavourites({ ...favourites, stops: toggleIn(favourites.stops, id), labels, startStop });
    },
    favouritesReady,
    setStartStop: (stopId) => saveFavourites({ ...favourites, startStop: stopId ?? undefined }),
    setFavouriteLabel: (stopId, label) => {
      const clean: FavouriteLabel = {};
      const name = label.name?.trim();
      if (name) clean.name = name.slice(0, 24);
      if (label.only && label.only.length > 0) clean.only = label.only;
      const labels = { ...(favourites.labels ?? {}) };
      if (clean.name || clean.only) labels[stopId] = clean;
      else delete labels[stopId];
      saveFavourites({ ...favourites, labels });
    },
    toggleFavouriteLine: (id) => saveFavourites({ ...favourites, lines: toggleIn(favourites.lines, id) }),
    replaceFavourites: saveFavourites,
  };

  return <TransitContext.Provider value={value}>{children}</TransitContext.Provider>;
}

export function useTransit(): TransitValue {
  const ctx = useContext(TransitContext);
  if (!ctx) throw new Error("useTransit fuera de TransitProvider");
  return ctx;
}
