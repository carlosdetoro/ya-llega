"use client";

import { useSyncExternalStore } from "react";

/**
 * The last stops you opened, so the one you looked at yesterday is one tap away without saving it.
 * Kept on this device only (localStorage); five is enough to recognise, few enough to scan.
 */
const KEY = "logrono-bus:recent-stops:v1";
const MAX = 5;
let recents: string[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const EMPTY: string[] = [];

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    recents = Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch {
    recents = [];
  }
}

function save(next: string[]) {
  recents = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: they live for this visit only */
  }
  for (const l of listeners) l();
}

export function rememberStop(id: string) {
  load();
  if (recents[0] === id) return;
  save([id, ...recents.filter((x) => x !== id)].slice(0, MAX));
}

export function clearRecents() {
  save([]);
}

export function useRecentStops(): string[] {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => recents,
    () => EMPTY,
  );
}
