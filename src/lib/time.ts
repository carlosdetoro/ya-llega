export const TIME_ZONE = "Europe/Madrid";

const clock = new Intl.DateTimeFormat("es-ES", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "19:52" in Logroño time. */
export function formatClock(iso: string | Date): string {
  return clock.format(typeof iso === "string" ? new Date(iso) : iso);
}

/** Service date YYYY-MM-DD in Logroño. */
export function serviceDate(at: Date = new Date()): string {
  return dayFmt.format(at);
}

/** Whole minutes from now until `iso`, never negative. */
export function minutesUntil(iso: string, now: number = Date.now()): number {
  return Math.max(0, Math.floor((new Date(iso).getTime() - now) / 60000));
}

/** "hace 8 s", "hace 3 min". */
export function ago(iso: string, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

/** Minutes since local midnight for "HH:MM" (accepts 24:xx–29:xx for after-midnight trips). */
export function clockToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Minutes since midnight right now in Logroño. */
export function nowMinutesLocal(at: Date = new Date()): number {
  const [h, m] = clock.format(at).split(":").map(Number);
  return h * 60 + m;
}

/** "24:15" → "00:15" for display. */
export function displayClock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${String(h % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
