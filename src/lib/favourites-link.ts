import type { FavouriteLabel, Favourites } from "./domain";

/**
 * Your favourites in a link, to take them to another phone without an account: the link carries
 * them (stops, lines, names, filters and the stop the app opens on) and nothing goes through a
 * server. JSON in base64url: short enough for a message, readable by any version that knows v1.
 */
interface Packed {
  v: 1;
  s: string[];
  l: string[];
  n?: Record<string, FavouriteLabel>;
  h?: string;
}

const ID = /^[\w-]{1,16}$/;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function packFavourites(f: Favourites): string {
  const p: Packed = { v: 1, s: f.stops, l: f.lines };
  const labels = Object.fromEntries(Object.entries(f.labels ?? {}).filter(([id]) => f.stops.includes(id)));
  if (Object.keys(labels).length > 0) p.n = labels;
  if (f.startStop) p.h = f.startStop;
  return toBase64Url(JSON.stringify(p));
}

/** Reads a link's favourites, keeping only well-formed ids and labels; null if it is not one. */
export function unpackFavourites(code: string): Favourites | null {
  try {
    const p = JSON.parse(fromBase64Url(code)) as Partial<Packed>;
    if (p.v !== 1 || !Array.isArray(p.s) || !Array.isArray(p.l)) return null;
    const stops = p.s.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, 100);
    const lines = p.l.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, 50);
    const labels: Record<string, FavouriteLabel> = {};
    for (const [id, raw] of Object.entries(p.n ?? {})) {
      if (!stops.includes(id) || !raw || typeof raw !== "object") continue;
      const label: FavouriteLabel = {};
      if (typeof raw.name === "string" && raw.name.trim()) label.name = raw.name.trim().slice(0, 24);
      if (Array.isArray(raw.only)) label.only = raw.only.filter((k): k is string => typeof k === "string" && k.length < 40).slice(0, 30);
      if (label.name || label.only?.length) labels[id] = label;
    }
    const startStop = typeof p.h === "string" && stops.includes(p.h) ? p.h : undefined;
    return { stops, lines, labels, startStop };
  } catch {
    return null;
  }
}

/** Adds incoming favourites to yours: nothing of yours is removed or renamed. */
export function mergeFavourites(mine: Favourites, incoming: Favourites): Favourites {
  const stops = [...mine.stops, ...incoming.stops.filter((id) => !mine.stops.includes(id))];
  const lines = [...mine.lines, ...incoming.lines.filter((id) => !mine.lines.includes(id))];
  const labels = { ...(incoming.labels ?? {}), ...(mine.labels ?? {}) };
  return { stops, lines, labels, startStop: mine.startStop ?? incoming.startStop };
}
