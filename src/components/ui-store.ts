"use client";

import { useSyncExternalStore } from "react";

/**
 * Small shared UI state: the search query (typed in the floating search on mobile or in the page
 * field on desktop, read by the pages that show results) and actions the map exposes to the
 * floating controls.
 */
let query = "";
const listeners = new Set<() => void>();

export function setQuery(q: string) {
  query = q;
  for (const l of listeners) l();
}

export function useQuery(): string {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => query,
    () => "",
  );
}

/** The search field has focus: the sheet shows a search start view, not the page underneath. */
let searching = false;
const searchListeners = new Set<() => void>();

export function setSearching(on: boolean) {
  if (searching === on) return;
  searching = on;
  for (const l of searchListeners) l();
}

export function isSearching(): boolean {
  return searching;
}

export function useSearching(): boolean {
  return useSyncExternalStore(
    (l) => {
      searchListeners.add(l);
      return () => searchListeners.delete(l);
    },
    () => searching,
    () => false,
  );
}

/** The stop whose favourite details are being edited (opened right after tapping the star). */
let editing: string | null = null;
const editListeners = new Set<() => void>();

export function editFavourite(stopId: string | null) {
  editing = stopId;
  for (const l of editListeners) l();
}

export function useEditingFavourite(): string | null {
  return useSyncExternalStore(
    (l) => {
      editListeners.add(l);
      return () => editListeners.delete(l);
    },
    () => editing,
    () => null,
  );
}

export const mapActions: { locate: () => void } = {
  locate: () => {},
};
