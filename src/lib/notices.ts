/**
 * Service notices: the "Noticias y avisos" the city publishes on transporteurbano.logrono.es
 * (`api/cms/news`, public, open to other sites). Some are disruptions ("Desvío de líneas 3 y 9"),
 * others general information (tickets, cards). The app reads them, finds which lines they name
 * and on which day they apply, so a disruption can be shown on its line and its stops while it is
 * current.
 *
 * The body comes as HTML pasted from office documents; it is reduced to plain paragraphs and never
 * inserted as HTML.
 */

export interface ServiceNotice {
  id: string;
  title: string;
  summary: string;
  /** Plain-text paragraphs of the body. */
  paragraphs: string[];
  /** ISO time it was published. */
  publishedAt: string;
  /** Line codes named in the title or summary ("3", "9", "B1"). */
  lines: string[];
  /** Day range it applies to (YYYY-MM-DD, Logroño), when the text gives one. */
  from: string | null;
  to: string | null;
  /** "aviso": affects the service; "info": general information. */
  kind: "aviso" | "info";
}

/** Where the official site lists them (it has no page per notice). */
export const OFFICIAL_NOTICES_URL = "https://transporteurbano.logrono.es/news-and-notices";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const DISRUPTION = /desv[ií]o|desviad|corte|cortad|suprim|huelga|servicios? m[ií]nimos|cambio de (horario|recorrido|parada)|parada provisional|no (prestar|circular)|obras/i;

/** "líneas 3 y 9", "línea B1", "líneas 1, 2 y 10" → ["3","9"], ["B1"], ["1","2","10"]. */
export function linesNamed(text: string, known: Set<string>): string[] {
  const out = new Set<string>();
  const re = /l[ií]neas?\s+((?:B?\d{1,2})(?:\s*(?:,|y|e|-)\s*B?\d{1,2})*)/gi;
  for (const m of text.matchAll(re)) {
    for (const code of m[1].split(/\s*(?:,|y|e|-)\s*/i)) {
      const c = code.trim().toUpperCase();
      if (known.has(c)) out.add(c);
    }
  }
  return [...out];
}

/**
 * "Domingo 25 de octubre", "del 3 al 5 de noviembre", "25 y 26 de octubre" → day range. The year is
 * the one that puts the date nearest to (and normally after) publication.
 */
export function daysNamed(text: string, publishedAt: string): { from: string | null; to: string | null } {
  const m = text.match(/(\d{1,2})(?:\s*(?:y|al|a|-)\s*(\d{1,2}))?\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?/i);
  if (!m) return { from: null, to: null };
  const month = MONTHS.indexOf(m[3].toLowerCase());
  const pub = new Date(publishedAt);
  let year = m[4] ? Number(m[4]) : pub.getUTCFullYear();
  // A notice published in December about "3 de enero" is for next year.
  if (!m[4] && month < pub.getUTCMonth() - 6) year += 1;
  const iso = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  // "desde el 1 de febrero": starts that day and goes on (no end).
  const since = /desde\s+(?:el\s+)?(?:\w+\s+)?$/i.test(text.slice(0, m.index ?? 0));
  return { from: iso(Math.min(a, b)), to: since ? null : iso(Math.max(a, b)) };
}

/** HTML from the CMS → plain paragraphs (bullets kept as "• "). Browser only. */
export function htmlToParagraphs(html: string): string[] {
  if (typeof DOMParser === "undefined") return [];
  const marked = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr)[^>]*>/gi, "\n");
  const text = new DOMParser().parseFromString(marked, "text/html").body.textContent ?? "";
  return text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0 && l !== "•");
}

type RawNotice = {
  id?: number;
  documentId?: string;
  title?: string;
  description?: string;
  publishedAt?: string;
  text?: { children?: { text?: string }[] }[];
};

export function normaliseNotices(payload: unknown, lineCodes: string[]): ServiceNotice[] {
  const data = (payload as { data?: RawNotice[] })?.data ?? [];
  const known = new Set(lineCodes.map((c) => c.toUpperCase()));
  return data
    .filter((n) => n.title)
    .map((n) => {
      const title = n.title!.trim();
      const summary = (n.description ?? "").trim();
      const html = (n.text ?? []).flatMap((b) => (b.children ?? []).map((c) => c.text ?? "")).join("\n");
      const head = `${title}. ${summary}`;
      const lines = linesNamed(head, known);
      const { from, to } = daysNamed(head, n.publishedAt ?? new Date().toISOString());
      return {
        id: String(n.documentId ?? n.id),
        title,
        summary,
        paragraphs: htmlToParagraphs(html),
        publishedAt: n.publishedAt ?? "",
        lines,
        from,
        to,
        kind: lines.length > 0 || DISRUPTION.test(head) ? "aviso" : "info",
      } satisfies ServiceNotice;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Today in Logroño, YYYY-MM-DD. */
export function todayMadrid(now = Date.now()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(now));
}

/**
 * Current (shown on lines and stops): a disruption whose days have not ended, including upcoming
 * ones; an open-ended change ("desde el 1 de febrero") for 30 days from its start; without a day
 * in the text, one published in the last 7 days.
 */
export function isCurrent(n: ServiceNotice, now = Date.now()): boolean {
  if (n.kind !== "aviso") return false;
  const today = todayMadrid(now);
  if (n.to) return n.to >= today;
  if (n.from) return Date.parse(`${n.from}T12:00:00Z`) + 30 * 24 * 3600_000 >= now;
  return now - Date.parse(n.publishedAt) < 7 * 24 * 3600_000;
}

/** "domingo 25 oct", "del 3 al 5 nov" for a range. */
export function rangeCopy(n: ServiceNotice): string | null {
  if (!n.from) return null;
  const f0 = (iso: string) =>
    new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
  if (!n.to) return `desde el ${f0(n.from)}`;
  const f = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-ES", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
  if (n.from === n.to) return f(n.from, { weekday: "long", day: "numeric", month: "short" });
  return `del ${f(n.from, { day: "numeric" })} al ${f(n.to!, { day: "numeric", month: "short" })}`;
}
