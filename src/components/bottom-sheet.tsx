"use client";

import { useSheetBack } from "./ui-store";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Snap, sheet } from "./sheet-store";

const ORDER: Snap[] = ["peek", "half", "full"];
/** Space kept clear above a full sheet for the floating search (top inset + 50 px field + gap). */
const TOP_RESERVE = 12 + 50 + 10;
/** Gap between the floating sheet and the tab bar under it. */
const ABOVE_TABS = 14;
/** Same position in CSS, so the gap holds even before measuring or when Safari's bars move. */
const SHEET_BOTTOM = `calc(var(--tab-total) + ${ABOVE_TABS}px)`;
const PEEK = 148;

function heights(viewport: number, nav: number, safeTop: number, low: boolean) {
  const full = Math.max(PEEK + 120, viewport - nav - TOP_RESERVE - safeTop);
  // On a low screen 46 % is all heading: a little more, so the first bus is always in view.
  const share = low ? 0.58 : 0.46;
  const half = Math.min(full, Math.max(PEEK + 80, Math.round(viewport * share)));
  return { hidden: 0, peek: PEEK, half, full } as Record<Snap, number>;
}

function safeTopPx(): number {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden";
  document.body.appendChild(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}

/**
 * Mobile bottom sheet with three resting heights. Drag the grabber (or tap it, or use the arrow
 * keys on it) to move between them; the map keeps everything above the sheet in view.
 */
export function BottomSheet({
  children,
  navRef,
  onClose,
  closeLabel = "Cerrar",
  tone,
}: {
  children: ReactNode;
  navRef: React.RefObject<HTMLElement | null>;
  /** Detail cards (a stop, a line, a bus) can be closed; the browse sheet only shrinks. */
  onClose?: () => void;
  closeLabel?: string;
  /** "brand": the blue panel, kept for following a bus. */
  tone?: "brand";
}) {
  const back = useSheetBack();
  const [snap, setSnap] = useState<Snap>(sheet.snap);
  const [sizes, setSizes] = useState<Record<Snap, number>>({ hidden: 0, peek: PEEK, half: 360, full: 600 });
  const [dragH, setDragH] = useState<number | null>(null);
  const drag = useRef<{ y: number; h: number; t: number; moved: boolean } | null>(null);
  const navH = useRef(64);

  const measure = useCallback(() => {
    // Everything from the top of the floating tab bar down belongs to it.
    const nav = navRef.current;
    // Wide layout: there is no sheet and the bar is not drawn. Measured again when it comes back.
    if (nav && nav.getClientRects().length === 0) return;
    const area = nav?.parentElement?.getBoundingClientRect();
    const top = nav?.getBoundingClientRect().top;
    const bottom = area?.bottom ?? window.innerHeight;
    navH.current = top !== undefined ? Math.round(bottom - top + ABOVE_TABS) : 104;
    // Same limit as the "short" variant in globals.css.
    const low = window.matchMedia("(max-height: 700px)").matches;
    setSizes(heights(area?.height ?? window.innerHeight, navH.current, safeTopPx(), low));
  }, [navRef]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    // The area can settle without a window resize (Safari's bars while a tab opens, folding).
    const area = navRef.current?.parentElement;
    const seen = new ResizeObserver(measure);
    if (area) seen.observe(area);
    return () => {
      window.removeEventListener("resize", measure);
      seen.disconnect();
    };
  }, [measure, navRef]);

  useEffect(() => sheet.subscribe(setSnap), []);

  // Map controls hide behind a full sheet instead of peeking out above it.
  useEffect(() => {
    document.documentElement.dataset.sheet = snap;
  }, [snap]);

  const height = dragH ?? sizes[snap];
  useEffect(() => {
    sheet.setSizes(sizes, navH.current);
  }, [sizes]);

  const go = (s: Snap) => sheet.request(s);
  const close = () => (onClose ? onClose() : go("hidden"));

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, h: sizes[snap], t: performance.now(), moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 6) d.moved = true;
    if (d.moved) setDragH(Math.min(sizes.full, Math.max(sizes.peek - 110, d.h - dy)));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragH(null);
    if (!d) return;
    if (!d.moved) {
      // Tap: open one step, or drop back from full.
      go(snap === "full" ? "half" : ORDER[ORDER.indexOf(snap) + 1]);
      return;
    }
    const dy = e.clientY - d.y;
    const velocity = dy / Math.max(1, performance.now() - d.t); // px per ms, + is down
    const target = d.h - dy;
    // Pulled well below its smallest height, or flicked down from it: a card closes, the browse
    // panel hides.
    if (target < sizes.peek - 60 || (snap === "peek" && velocity > 0.45)) {
      close();
      return;
    }
    let next: Snap;
    if (Math.abs(velocity) > 0.45) {
      const i = ORDER.indexOf(snap) + (velocity < 0 ? 1 : -1);
      next = ORDER[Math.min(2, Math.max(0, i))];
    } else {
      next = ORDER.reduce((best, s) => (Math.abs(sizes[s] - target) < Math.abs(sizes[best] - target) ? s : best), snap);
    }
    go(next);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = Math.max(0, ORDER.indexOf(snap));
    if (e.key === "ArrowUp") go(ORDER[Math.min(2, i + 1)]);
    else if (e.key === "ArrowDown") go(ORDER[Math.max(0, i - 1)]);
    else return;
    e.preventDefault();
  };

  const label = { hidden: "Panel cerrado", peek: "Panel reducido", half: "Panel a media altura", full: "Panel ampliado" }[snap];
  const hidden = snap === "hidden" && dragH === null;

  return (
    <>
    {/* Closed: just the map. Any tab, including the current one, opens the panel again. */}
    <section
      aria-label="Información"
      data-tone={tone}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      className="sheet glass-strong absolute inset-x-[10px] z-10 flex flex-col overflow-hidden rounded-[34px] md:hidden"
      style={{
        bottom: SHEET_BOTTOM,
        height,
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? "none" : undefined,
        transition:
          dragH === null ? "height 260ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 200ms ease" : "none",
      }}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
          setDragH(null);
        }}
        onKeyDown={onKeyDown}
        aria-label={`${label}. Arrastra, toca o usa las flechas para cambiar su altura`}
        className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
      >
        <span className="h-[5px] w-9 rounded-full bg-ink/20" />
      </button>
      {back && (
        <button
          type="button"
          onClick={back.go}
          aria-label={`Volver a ${back.label}`}
          className="absolute left-1.5 top-1 z-10 grid h-11 w-11 place-items-center rounded-full"
        >
          <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-ink/[0.08] text-ink-2">
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
      )}
      {
        <button
          type="button"
          onClick={close}
          aria-label={onClose ? closeLabel : "Ocultar el panel"}
          className="absolute right-1.5 top-1 z-10 grid h-11 w-11 place-items-center rounded-full"
        >
          <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-ink/[0.08] text-ink-2">
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden>
              <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </span>
        </button>
      }
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-[18px] pb-5 pt-3 short:pt-1">{children}</div>
    </section>
    </>
  );
}
