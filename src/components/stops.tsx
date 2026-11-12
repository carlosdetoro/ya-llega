"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { BusStop } from "@/lib/domain";
import { sheet } from "./sheet-store";
import { useTransit } from "./transit-context";
import { LineBadge } from "./ui";
import { stopHref } from "@/lib/routes";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function searchStops(stops: BusStop[], q: string, max = 12): BusStop[] {
  const query = fold(q.trim());
  if (!query) return [];
  if (/^\d+$/.test(query)) {
    const exact = stops.filter((s) => s.id === String(Number(query)));
    const partial = stops.filter((s) => s.id.startsWith(query) && !exact.includes(s));
    return [...exact, ...partial].slice(0, max);
  }
  const words = query.split(/\s+/);
  return stops
    .filter((s) => words.every((w) => fold(s.name).includes(w)))
    .sort((a, b) => Number(!fold(b.name).startsWith(words[0])) - Number(!fold(a.name).startsWith(words[0])))
    .slice(0, max);
}

export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

export function StopRow({ stop, detail }: { stop: BusStop; detail?: string }) {
  const { lineById } = useTransit();
  const lines = stop.lineIds
    .map((id) => lineById.get(id))
    .filter((l) => l !== undefined)
    .sort((a, b) => Number(a.isNight) - Number(b.isNight) || a.code.localeCompare(b.code, "es", { numeric: true }));
  return (
    <Link
      href={stopHref(stop.id)}
      // Lists can show hundreds of stops: no prefetching each one on a phone's data plan.
      prefetch={false}
      className="flex min-h-[56px] items-center gap-3 px-3.5 py-2.5 hover:bg-white/60 focus-visible:bg-white/60 active:bg-white/60"
    >
      <span className="tnum w-9 shrink-0 text-right text-[12px] text-ink-3">{stop.id}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{stop.name}</span>
        <span className="mt-1 flex flex-wrap gap-1">
          {lines.map((l) => (
            <LineBadge key={l.id} line={l} size={11} />
          ))}
        </span>
      </span>
      {detail && <span className="tnum shrink-0 text-[12px] text-ink-2">{detail}</span>}
    </Link>
  );
}

export function StopList({ stops, detail }: { stops: BusStop[]; detail?: (s: BusStop) => string }) {
  return (
    <ul className="list-card">
      {stops.map((s) => (
        <li key={s.id}>
          <StopRow stop={s} detail={detail?.(s)} />
        </li>
      ))}
    </ul>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // Typing needs the whole sheet: the keyboard takes the bottom half of the screen.
        onFocus={() => sheet.request("full")}
        placeholder={placeholder}
        // 16px or more, or iOS zooms the page when the field gets focus.
        className="h-12 w-full rounded-full bg-surface pl-10 pr-4 text-[16px] ring-1 ring-rule placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-ink md:h-11 md:text-[15px]"
        autoComplete="off"
        enterKeyHint="search"
      />
    </label>
  );
}

type GeoState = { status: "idle" | "asking" | "denied" | "error" } | { status: "ok"; lat: number; lon: number };

export function useNearby() {
  const [geo, setGeo] = useState<GeoState>({ status: "idle" });
  const locate = () => {
    if (!("geolocation" in navigator)) return setGeo({ status: "error" });
    setGeo({ status: "asking" });
    navigator.geolocation.getCurrentPosition(
      (p) => setGeo({ status: "ok", lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => setGeo({ status: e.code === e.PERMISSION_DENIED ? "denied" : "error" }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };
  return { geo, locate };
}

export function NearbyStops({ max = 5 }: { max?: number }) {
  const { network } = useTransit();
  const { geo, locate } = useNearby();
  const nearest = useMemo(() => {
    if (geo.status !== "ok" || !network) return [];
    return network.stops
      .map((s) => ({ s, d: distanceM(geo, s) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, max);
  }, [geo, network, max]);

  if (geo.status !== "ok") {
    return (
      <div className="list-card px-4 py-3">
        <button
          onClick={locate}
          disabled={geo.status === "asking"}
          className="-my-2 inline-flex min-h-[44px] items-center gap-2 text-[15px] font-medium text-ink hover:text-accent disabled:opacity-60"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="3.5" fill="currentColor" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          {geo.status === "asking" ? "Buscando tu ubicación…" : "Ver paradas cerca de mí"}
        </button>
        {geo.status === "denied" && (
          <p className="mt-1 text-[13px] text-ink-2">
            El navegador no permite usar tu ubicación. Actívala en los ajustes del sitio o busca la parada por su nombre.
          </p>
        )}
        {geo.status === "error" && (
          <p className="mt-1 text-[13px] text-ink-2">No se pudo obtener tu ubicación. Prueba de nuevo o busca por nombre.</p>
        )}
      </div>
    );
  }
  const far = nearest[0] && nearest[0].d > 3000;
  return (
    <>
      {far && <p className="mb-2 text-[13px] text-ink-2">Pareces estar fuera de Logroño; estas son las paradas más cercanas.</p>}
      <StopList
        stops={nearest.map((n) => n.s)}
        detail={(s) => {
          const d = nearest.find((n) => n.s.id === s.id)?.d ?? 0;
          return d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
        }}
      />
    </>
  );
}
