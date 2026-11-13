"use client";

import { useSyncExternalStore } from "react";
import type { CvdMode } from "@/lib/cvd";

/**
 * Small per-device settings: theme, colour-blind mode and whether the first-run introduction was seen.
 * Kept in localStorage; every read is guarded (private mode, blocked storage).
 */
export type Theme = "auto" | "light" | "dark";
type Settings = { cvd: CvdMode; theme: Theme; onboarded: boolean; installHidden: boolean };
const SERVER: Settings = { cvd: "off", theme: "auto", onboarded: true, installHidden: true };
const KEY = "logrono-bus:settings:v1";

let state: Settings = SERVER;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    // No settings yet means a first visit: show the introduction.
    const fresh: Settings = { cvd: "off", theme: "auto", onboarded: false, installHidden: false };
    const saved = raw ? JSON.parse(raw) : {};
    // The first version had a single on/off switch: "on" becomes mode 1, the most common.
    if (saved.colourBlind === true && !saved.cvd) saved.cvd = "deutan";
    delete saved.colourBlind;
    state = { ...fresh, ...saved };
  } catch {
    state = SERVER;
  }
  apply();
}

function apply() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (state.cvd !== "off") html.dataset.cvd = state.cvd;
  else delete html.dataset.cvd;
  // "auto" follows the system; light and dark override it (globals.css reads data-theme).
  if (state.theme !== "auto") html.dataset.theme = state.theme;
  else delete html.dataset.theme;
}

function save(next: Partial<Settings>) {
  state = { ...state, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  apply();
  for (const l of listeners) l();
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (load(), state),
    () => SERVER,
  );
}

export const settings = {
  setCvd: (cvd: CvdMode) => save({ cvd }),
  setTheme: (theme: Theme) => save({ theme }),
  finishOnboarding: () => save({ onboarded: true }),
  replayOnboarding: () => save({ onboarded: false }),
  hideInstall: () => save({ installHidden: true }),
};
