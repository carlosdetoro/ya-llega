import type { BusLine, BusStop } from "./domain";

/**
 * Where the buses of a stop go next: the headsign of every direction that passes it and carries on.
 * 86 of the 147 stop names are shared, often by the two sides of one street, and a name and a
 * number do not tell them apart. The headsigns come from the operator's own routes; nothing is guessed.
 */
export function towards(stop: BusStop, lineById: Map<string, BusLine>): string[] {
  const seen = new Set<string>();
  const lines = stop.lineIds
    .map((id) => lineById.get(id))
    .filter((l): l is BusLine => l !== undefined)
    .sort((a, b) => Number(a.isNight) - Number(b.isNight) || a.code.localeCompare(b.code, "es", { numeric: true }));
  for (const line of lines) {
    for (const d of line.directions) {
      const at = d.stopIds.indexOf(stop.id);
      if (at === -1 || at === d.stopIds.length - 1) continue;
      const h = d.headsign.trim();
      if (h && h !== stop.name) seen.add(h);
    }
  }
  return [...seen];
}

/** «Hacia A», «Hacia A y B», «Hacia A, B y C», «Hacia A, B, C y 2 más». */
export function towardsLabel(heads: string[]): string | null {
  if (heads.length === 0) return null;
  const shown = heads.length > 4 ? heads.slice(0, 3) : heads;
  const rest = heads.length - shown.length;
  const items = rest > 0 ? [...shown, `${rest} más`] : shown;
  const text = items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
  return `Hacia ${text}`;
}

/** Names that more than one stop uses: only those need the extra line. */
const cache = new WeakMap<BusStop[], Set<string>>();
export function sharedNames(stops: BusStop[]): Set<string> {
  const hit = cache.get(stops);
  if (hit) return hit;
  const count = new Map<string, number>();
  for (const s of stops) count.set(s.name, (count.get(s.name) ?? 0) + 1);
  const names = new Set([...count].filter(([, n]) => n > 1).map(([name]) => name));
  cache.set(stops, names);
  return names;
}
