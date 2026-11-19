"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MODE, request } from "@/lib/client-data";
import type { DataMode, Envelope } from "@/lib/domain";
import { UpstreamError } from "@/lib/providers/types";

export interface ApiState<T> {
  data: T | null;
  mode: DataMode | null;
  referenceTime: string | null;
  /** Served from the last good copy because the municipal API failed. */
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
 * Loads a data key ("network", "vehicles", "arrivals:<stop>", "timetable:<line>", see
 * lib/client-data.ts) and, with `intervalMs`, keeps it fresh. Polling pauses while the tab is
 * hidden and resumes with an immediate refresh, so a phone in a pocket costs nothing.
 */
export function useApi<T>(
  url: string | null,
  intervalMs?: number,
): ApiState<T> {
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
  // After a failure, try again by itself (20 s, 40 s, then every 60 s) while the screen is on,
  // so a hiccup of the city service heals without anyone tapping "Reintentar".
  const retry = useRef<{ timer: ReturnType<typeof setTimeout> | null; n: number }>({ timer: null, n: 0 });

  const load = useCallback(async () => {
    const target = urlRef.current;
    if (!target) return;
    try {
      const body = (await request(target)) as Envelope<T>;
      if (urlRef.current !== target) return;
      retry.current.n = 0;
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
    } catch (err) {
      if (urlRef.current !== target) return;
      const message = !navigator.onLine
        ? "Sin conexión: el móvil no está conectado a internet. Se actualizará en cuanto vuelva."
        : err instanceof UpstreamError
          ? err.message
          : "No se pudieron cargar los datos";
      setState((s) => ({
        ...s,
        mode: s.mode ?? MODE,
        error: message,
        loading: false,
      }));
      if (retry.current.timer === null && navigator.onLine) {
        const wait = [20_000, 40_000][retry.current.n] ?? 60_000;
        retry.current.n++;
        retry.current.timer = setTimeout(() => {
          retry.current.timer = null;
          if (!document.hidden && urlRef.current === target) void load();
        }, wait);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    // Back online: refresh at once instead of waiting for the next tick.
    const onOnline = () => void load();
    window.addEventListener("online", onOnline);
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
      if (retry.current.timer !== null) clearTimeout(retry.current.timer);
      retry.current = { timer: null, n: 0 };
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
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
