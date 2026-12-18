"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, type Ref, useEffect } from "react";
import { setSheetBack } from "./ui-store";
import { Texture, type TextureId } from "./textures";
import type { BusLine, DataState } from "@/lib/domain";
import { ago } from "@/lib/time";

export function LineBadge({ line, size = 14 }: { line: BusLine; size?: number }) {
  return (
    <span
      className="badge"
      data-night={line.isNight}
      style={{ background: line.colour.fill, color: line.colour.onFill, fontSize: size }}
    >
      {/* Read as "Línea 3", seen as "3": a label on a plain span is not announced everywhere. */}
      <span className="sr-only">Línea </span>
      {line.code}
    </span>
  );
}

const STATE_COPY: Record<DataState, string> = {
  live: "En directo",
  scheduled: "Programado",
  stale: "Sin actualizar",
  unavailable: "No disponible",
};

/**
 * The one indicator that says how much to trust what is on screen. Shape and words carry the
 * meaning as well as colour: a filled dot for live, a ring for scheduled, a dash for stale.
 */
export function StatusPill({ state, tick }: { state: DataState; tick?: number }) {
  const tone = {
    live: "bg-live text-on-live",
    scheduled: "bg-paper text-ink-2 ring-1 ring-rule-strong",
    stale: "bg-amber-soft text-amber",
    unavailable: "bg-paper text-ink-3 ring-1 ring-rule",
  }[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium ${tone}`}>
      {state === "live" && <span key={tick} className="live-dot" data-tick={tick ? "true" : "false"} aria-hidden />}
      {state === "scheduled" && <span className="h-2 w-2 rounded-full ring-[1.5px] ring-current" aria-hidden />}
      {state === "stale" && <span className="h-[2px] w-2.5 bg-current" aria-hidden />}
      {STATE_COPY[state]}
    </span>
  );
}

export function DemoTag() {
  return (
    <span className="rounded bg-amber px-1.5 py-px text-[11px] font-bold tracking-wide text-on-amber">DEMO</span>
  );
}

export function DemoBanner({ referenceTime }: { referenceTime: string | null }) {
  const when = referenceTime
    ? new Date(referenceTime).toLocaleString("es-ES", {
        timeZone: "Europe/Madrid",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return (
    <div role="status" className="flex items-center gap-2 bg-amber-soft px-4 py-2 text-[13px] text-amber">
      <strong className="rounded bg-amber px-1.5 py-px text-[11px] font-bold tracking-wide text-on-amber">DEMO</strong>
      <span>Datos reales grabados el {when}. Nada se mueve ni es en directo.</span>
    </div>
  );
}

/** Timetable times carry a clock: told apart from a located bus without relying on colour or the legend. */
export function ClockMark({ size }: { size: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      className="mr-[3px] inline shrink-0 align-[-1.5px]"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function Updated({ iso, now }: { iso: string | null; now: number }) {
  if (!iso) return null;
  return <span className="tnum text-[12px] text-ink-3">Actualizado {ago(iso, now)}</span>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-baseline justify-between gap-3 px-1 first:mt-0">
      <h2 className="brand-title text-[17px] text-ink">{children}</h2>
      {aside}
    </div>
  );
}

export function Empty({ title, children, texture }: { title: string; children?: ReactNode; texture?: TextureId }) {
  if (texture) {
    // With a strip of texture on top: softens "no buses" without hiding the message.
    return (
      <div className="list-card overflow-hidden text-[14px]">
        <div className="h-[34px]">
          <Texture id={texture} />
        </div>
        <div className="px-4 py-3.5">
          <p className="font-medium text-ink">{title}</p>
          {children && <div className="mt-1 text-ink-2">{children}</div>}
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-[var(--radius-m)] border border-dashed border-rule-strong px-4 py-5 text-[14px]">
      <p className="font-medium text-ink">{title}</p>
      {children && <div className="mt-1 text-ink-2">{children}</div>}
    </div>
  );
}

export function ErrorNote({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-[var(--radius-m)] bg-amber-soft px-4 py-3 text-[14px] text-amber">
      {children}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 font-semibold underline underline-offset-2">
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-11 animate-pulse rounded-[var(--radius-s)] bg-rule/50" />
      ))}
    </div>
  );
}

export function FavouriteButton({
  active,
  onClick,
  label,
  ref,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? `Quitar ${label} de Favoritas` : `Guardar ${label} en Favoritas`}
      // Next to the title, with a word: a lone star in a corner went unnoticed.
      className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium ${
        active ? "bg-accent-soft text-accent" : "border border-rule-strong text-ink hover:bg-white/60 active:bg-white/60"
      }`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"
          fill={active ? "var(--accent)" : "none"}
          stroke={active ? "var(--accent)" : "currentColor"}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
      {active ? "Guardada" : "Guardar"}
    </button>
  );
}

/**
 * Back for secondary pages (Ajustes, Sobre la app, Daltonismo, Estado de la red), so going one
 * step back never means closing and reopening the panel. Goes back in history when the person
 * got here from another screen of the app; opened directly (a link, a reload), it goes to `href`.
 */
let pagesSeen = 0;
/** Called by the shell on every route change. */
export function notePageView() {
  pagesSeen++;
}
function navigatedInApp(): boolean {
  return pagesSeen > 1;
}

export function PageBack({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();
  const label = typeof children === "string" ? children : "Volver";
  // On phones the sheet shows it in its top-left corner, mirroring the close button.
  useEffect(() => {
    setSheetBack({
      label,
      go: () => (navigatedInApp() ? router.back() : router.push(href)),
    });
    return () => setSheetBack(null);
  }, [href, label, router]);
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (navigatedInApp()) {
          e.preventDefault();
          router.back();
        }
      }}
      className="-ml-1 mb-2 hidden min-h-[44px] items-center gap-1 px-1 text-[14px] text-ink-2 hover:text-ink md:inline-flex"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
      {children}
    </Link>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-ml-1 mb-1 inline-flex min-h-[44px] items-center gap-1 px-1 text-[14px] text-ink-2 hover:text-ink md:mb-2 md:min-h-0 md:text-[13px]">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
      {children}
    </Link>
  );
}
