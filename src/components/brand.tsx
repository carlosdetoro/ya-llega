/**
 * Brand "Trazo": the tilde of the ñ drawn as a route, with a bus (the lime dot) at its tip.
 * Geometry on a 100 × 100 grid, shared by the in-app mark, the wordmark and the app icons.
 */
export const TRAZO = "M20 56 C 30 36, 44 36, 50 50 S 70 64, 80 44";

/** The symbol on its own: the route in brand blue (or white on blue) with the bus dot. */
export function TrazoMark({ size = 28, onBlue = false }: { size?: number; onBlue?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="shrink-0">
      <path d={TRAZO} fill="none" stroke={onBlue ? "#fff" : "var(--accent)"} strokeWidth="12" strokeLinecap="round" />
      <circle cx="80" cy="44" r="10" fill="var(--live)" stroke={onBlue ? "none" : "var(--ink)"} strokeWidth="4" />
    </svg>
  );
}

/** The app icon: white route on a blue squircle. */
export function AppIcon({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="shrink-0">
      <rect width="100" height="100" rx="23" fill="var(--accent)" />
      <path d={TRAZO} fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" />
      <circle cx="80" cy="44" r="9.5" fill="var(--live)" />
    </svg>
  );
}

/**
 * "logroño" in Geist, lowercase, with the ñ's tilde replaced by the route. The real ñ stays in the
 * accessible name; the drawn letters are hidden from screen readers.
 */
export function Wordmark({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      className={`font-brand inline-flex items-baseline font-semibold leading-none ${className}`}
      style={{ fontSize: size, letterSpacing: "-0.055em" }}
      aria-label="logroño"
      role="img"
    >
      <span aria-hidden>logro</span>
      <span aria-hidden className="relative inline-block">
        n
        <svg
          viewBox="0 0 58 26"
          aria-hidden
          className="absolute"
          // Spans the width of the n and sits just above its x-height.
          style={{ left: "4%", width: "92%", height: "auto", top: "0.02em", overflow: "visible" }}
        >
          <path d="M5 18 C 11 6, 20 6, 27 13 S 44 21, 50 8" fill="none" stroke="currentColor" strokeWidth="9.5" strokeLinecap="round" />
          <circle cx="50" cy="8" r="7" fill="var(--live)" stroke="var(--ink)" strokeWidth="2" />
        </svg>
      </span>
      <span aria-hidden>o</span>
    </span>
  );
}

/** Loading state in the brand: the route draws itself and the bus appears at its tip. */
export function TrazoLoader({ size = 56, label = "Cargando" }: { size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label} className="trazo-loader">
      <path d={TRAZO} pathLength={90} fill="none" stroke="var(--accent)" strokeWidth="11" strokeLinecap="round" />
      <circle cx="80" cy="44" r="10" fill="var(--live)" stroke="var(--ink)" strokeWidth="4" />
    </svg>
  );
}
