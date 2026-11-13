"use client";

import { useSyncExternalStore } from "react";

/**
 * Small per-device settings: colour-blind mode and whether the first-run introduction was seen.
 * Kept in localStorage; every read is guarded (private mode, blocked storage).
 */
type Settings = { colourBlind: boolean; onboarded: boolean };
const KEY = "logrono-bus:settings:v1";

let state: Settings = { colourBlind: false, onboarded: true };
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    // No settings yet means a first visit: show the introduction.
    state = raw ? { colourBlind: false, onboarded: false, ...JSON.parse(raw) } : { colourBlind: false, onboarded: false };
  } catch {
    state = { colourBlind: false, onboarded: true };
  }
  apply();
}

function apply() {
  if (typeof document === "undefined") return;
  if (state.colourBlind) document.documentElement.dataset.cvd = "on";
  else delete document.documentElement.dataset.cvd;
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
    () => ({ colourBlind: false, onboarded: true }),
  );
}

export const settings = {
  setColourBlind: (on: boolean) => save({ colourBlind: on }),
  finishOnboarding: () => save({ onboarded: true }),
  replayOnboarding: () => save({ onboarded: false }),
};
