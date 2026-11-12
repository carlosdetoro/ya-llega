"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiError, DataMode, Envelope } from "@/lib/domain";

export interface ApiState<T> {
  data: T | null;
  mode: DataMode | null;
  referenceTime: string | null;
  /** Served from the server's last good copy because the municipal API failed. */
  stale: boolean;
  error: string | null;
  loading: boolean;
  /** Client time of the last successful response. */
  lastOk: number | null;
  /** Increments on every successful refresh (drives the one-shot "live" tick). */
  tick: number;
  refresh: () => void;
}

/**
 * Fetches an /api route and, with `intervalMs`, keeps it fresh. Polling pauses while the tab is
 * hidden and resumes with an immediate refresh, so a phone in a pocket costs nothing.
 */
export function useApi<T>(
  url: string | null,
  intervalMs?: number,
  options: { httpCache?: boolean } = {},
): ApiState<T> {
  const httpCache = options.httpCache ?? false;
  const [state, setState] = useState<Omit<ApiState<T>, "refresh">>({
    data: null,
    mode: null,
    referenceTime: null,
    stale: false,
    error: null,
    loading: url !== null,
    lastOk: null,
    tick: 0,
  });
  const urlRef = useRef(url);
  urlRef.current = url;

  const load = useCallback(async () => {
    const target = urlRef.current;
    if (!target) return;
    try {
      const res = await fetch(target, { cache: httpCache ? "default" : "no-store" });
      const body = (await res.json()) as Envelope<T> | ApiError;
      if (urlRef.current !== target) return;
      if (!res.ok || "error" in body) {
        setState((s) => ({
          ...s,
          mode: body.mode ?? s.mode,
          error: "error" in body ? body.error : `Error ${res.status}`,
          loading: false,
        }));
        return;
      }
      setState((s) => ({
        data: body.data,
        mode: body.mode,
        referenceTime: body.referenceTime,
        stale: body.stale,
        error: null,
        loading: false,
        lastOk: Date.now(),
        tick: s.tick + 1,
      }));
    } catch {
      if (urlRef.current !== target) return;
      setState((s) => ({ ...s, error: "Sin conexión. Reintentando…", loading: false }));
    }
  }, [httpCache]);

  useEffect(() => {
    setState((s) => ({ ...s, data: null, error: null, loading: url !== null }));
    if (!url) return;
    void load();
    if (!intervalMs) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) timer = setInterval(() => void load(), intervalMs);
    };
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        void load();
        start();
      }
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [url, intervalMs, load]);

  return { ...state, refresh: load };
}

/** A clock that re-renders every `ms` so countdowns stay right between data refreshes. */
export function useNow(ms = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
