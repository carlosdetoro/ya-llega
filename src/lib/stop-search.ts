import type { BusLine, BusStop } from "./domain";
import { PLACES, type Place } from "./places";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const wordsOf = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

/** A block of results: the stops near a place, or (place null) those found by name or number. */
export interface SearchSection {
  place: Place | null;
  stops: BusStop[];
}

/** "Gran Vía", "estación de autobuses": every word typed starts a word of one of its names. */
function matchesPlace(place: Place, words: string[]): boolean {
  // "de", "la" or "centro" alone would match half the list.
  if (!words.some((w) => w.length >= 3 && w !== "centro")) return false;
  return place.names.some((n) => {
    const own = wordsOf(n);
    return words.every((w) => own.some((o) => o.startsWith(w)));
  });
}

/** Exact name, then names that start with it, then names with a word that starts so, then the rest. */
function rank(name: string, query: string): number {
  const n = fold(name);
  if (n === query) return 0;
  if (n.startsWith(query)) return 1;
  return wordsOf(name).some((w) => w.startsWith(query.split(/\s+/)[0])) ? 2 : 3;
}

export function searchSections(stops: BusStop[], q: string, max = 12): SearchSection[] {
  const query = fold(q.trim()).replace(/\s+/g, " ");
  if (!query) return [];
  if (/^\d+$/.test(query)) {
    const exact = stops.filter((s) => s.id === String(Number(query)));
    const partial = stops.filter((s) => s.id.startsWith(query) && !exact.includes(s));
    const found = [...exact, ...partial].slice(0, max);
    return found.length ? [{ place: null, stops: found }] : [];
  }
  const words = query.split(" ");
  const named = stops
    .filter((s) => words.every((w) => fold(s.name).includes(w)))
    .map((s) => ({ s, r: rank(s.name, query) }))
    .sort((a, b) => a.r - b.r);
  const byId = new Map(stops.map((s) => [s.id, s]));
  const places = PLACES.filter((p) => matchesPlace(p, wordsOf(query)))
    .map((place) => ({ place, stops: place.stops.map((id) => byId.get(id)).filter((s) => s !== undefined) }))
    .filter((p) => p.stops.length > 0);
  const close = named.filter((n) => n.r <= 1).map((n) => n.s);
  const rest = named.filter((n) => n.r > 1).map((n) => n.s);
  const blocks: SearchSection[] = [
    ...places.filter((p) => p.place.first),
    { place: null, stops: close },
    ...places.filter((p) => !p.place.first),
    { place: null, stops: rest },
  ];
  // A stop already listed is not repeated by name, nor a place that adds no new stop.
  const out: SearchSection[] = [];
  const seen = new Set<string>();
  let left = max;
  for (const b of blocks) {
    const own = (b.place ? b.stops : b.stops.filter((s) => !seen.has(s.id))).slice(0, b.place ? undefined : Math.max(0, left));
    if (own.length === 0 || (b.place && own.every((s) => seen.has(s.id)))) continue;
    for (const s of own) seen.add(s.id);
    left -= own.length;
    const last = out.at(-1);
    if (!b.place && last && !last.place) last.stops = [...last.stops, ...own];
    else out.push({ place: b.place, stops: own });
  }
  return out;
}

/** Names that more than one stop has: those are the ones that need telling apart. */
export function repeatedNames(stops: BusStop[]): Set<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const s of stops) (seen.has(s.name) ? twice : seen).add(s.name);
  return twice;
}

export interface StopDestination {
  /** Null when the lines end here, or when the operator lists them but their route does not pass. */
  headsign: string | null;
  ends: boolean;
  lines: BusLine[];
}

/** Where the buses of a stop go: one entry per destination, the one with most day lines first. */
export function destinations(stop: BusStop, lines: BusLine[]): StopDestination[] {
  const by = new Map<string, BusLine[]>();
  const ending: BusLine[] = [];
  const unknown: BusLine[] = [];
  for (const l of lines) {
    const passing = l.directions.filter((d) => d.stopIds.includes(stop.id));
    // Nobody gets on at the last stop of a direction.
    const leaving = passing.filter((d) => d.stopIds.indexOf(stop.id) < d.stopIds.length - 1);
    for (const headsign of new Set(leaving.map((d) => d.headsign))) {
      by.set(headsign, [...(by.get(headsign) ?? []), l]);
    }
    if (leaving.length > 0) continue;
    if (passing.length > 0) ending.push(l);
    else if (stop.lineIds.includes(l.id)) unknown.push(l);
  }
  const day = (d: StopDestination) => d.lines.filter((l) => !l.isNight).length;
  const out: StopDestination[] = [...by]
    .map(([headsign, ls]) => ({ headsign, ends: false, lines: ls }))
    .sort((a, b) => day(b) - day(a) || b.lines.length - a.lines.length);
  if (ending.length > 0) out.push({ headsign: null, ends: true, lines: ending });
  if (unknown.length > 0) out.push({ headsign: null, ends: false, lines: unknown });
  return out;
}
