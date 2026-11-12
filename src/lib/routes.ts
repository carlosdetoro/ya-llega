"use client";

import { usePathname, useSearchParams } from "next/navigation";

/**
 * Detail pages take the id as a query parameter (/parada/?id=61) instead of a path segment, so the
 * static export on GitLab Pages needs one HTML file per kind of page, not one per stop: a stop
 * the city adds tomorrow works without a rebuild.
 */
export const stopHref = (id: string) => `/parada?id=${encodeURIComponent(id)}`;
export const lineHref = (id: string) => `/linea?id=${encodeURIComponent(id)}`;

/** Prefix for files in /public, which next/link adds by itself but plain URLs do not. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => `${BASE_PATH}${path}`;

export type Detail = { kind: "stop" | "line"; id: string } | { kind: null; id: null };

/** Which detail page is open, if any. Must render inside a <Suspense> (static export rule). */
export function useDetail(): Detail {
  const pathname = usePathname();
  const params = useSearchParams();
  const id = params.get("id");
  if (id && /^\/parada\/?$/.test(pathname)) return { kind: "stop", id };
  if (id && /^\/linea\/?$/.test(pathname)) return { kind: "line", id };
  return { kind: null, id: null };
}
