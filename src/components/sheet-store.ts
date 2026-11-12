"use client";

/**
 * Tiny shared state for the mobile bottom sheet. The map reads the sheet's height to frame routes
 * and stops in the part of the screen that is actually visible; pages and the map can ask the
 * sheet to move (search focus → full, tap on the map → peek, bus tapped → half).
 */
/** "hidden": closed, only a small button to bring it back. */
export type Snap = "hidden" | "peek" | "half" | "full";

type Listener = (snap: Snap) => void;

let current: Snap = "half";
let sizes: Record<Snap, number> = { hidden: 0, peek: 0, half: 0, full: 0 };
let navPx = 0;
const listeners = new Set<Listener>();

export const sheet = {
  get snap() {
    return current;
  },
  /**
   * Height the sheet plus the bottom navigation will cover once it settles, in px. Follows a
   * request immediately, so the map can frame for the new height before the sheet animates.
   */
  get height() {
    return sizes[current] + navPx;
  },
  setSizes(next: Record<Snap, number>, nav: number) {
    sizes = next;
    navPx = nav;
  },
  request(snap: Snap) {
    if (snap === current) return;
    current = snap;
    for (const l of listeners) l(snap);
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
}
