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

export const mapActions: { locate: () => void } = {
  locate: () => {},
};
