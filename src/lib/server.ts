import "server-only";
import type { DataMode, Envelope, Network } from "./domain";
import { DEMO_REFERENCE_TIME, demoProvider } from "./providers/demo";
import { logronoProvider } from "./providers/logrono";
import type { TransitProvider } from "./providers/types";
import { UpstreamError } from "./providers/types";

export const MODE: DataMode = process.env.DATA_MODE === "demo" ? "demo" : "live";
export const provider: TransitProvider = MODE === "demo" ? demoProvider : logronoProvider;

interface Entry<T> {
  value: T;
  at: number;
}

const store = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * In-memory TTL cache with single-flight loading and stale-if-error. However many people have the
 * map open, one server instance asks the municipal API at most once per TTL per key. If the
 * upstream fails, the last good copy is served (flagged stale) for up to `staleFor` ms.
 */
export async function cached<T>(
  key: string,
  ttl: number,
  staleFor: number,
  load: () => Promise<T>,
): Promise<{ value: T; stale: boolean }> {
  const hit = store.get(key) as Entry<T> | undefined;
  const now = Date.now();
  if (hit && now - hit.at < ttl) return { value: hit.value, stale: false };

  let pending = inflight.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = load()
      .then((value) => {
        store.set(key, { value, at: Date.now() });
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  try {
    return { value: await pending, stale: false };
  } catch (err) {
    if (hit && now - hit.at < ttl + staleFor) return { value: hit.value, stale: true };
    throw err;
  }
}

const HOUR = 3_600_000;

export function getNetwork() {
  return cached<Network>("network", 6 * HOUR, 48 * HOUR, () => provider.network());
}

export function envelope<T>(data: T, stale: boolean): Envelope<T> {
  return { mode: MODE, data, stale, referenceTime: MODE === "demo" ? DEMO_REFERENCE_TIME : null };
}

/** JSON response with CDN caching tuned to the data's real update rate. */
export function json<T>(body: Envelope<T>, maxAge: number, browserMaxAge = 0): Response {
  return Response.json(body, {
    headers: {
      "Cache-Control": `public, max-age=${browserMaxAge}, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}`,
    },
  });
}

export function errorResponse(err: unknown): Response {
  const status = err instanceof UpstreamError && err.status === 404 ? 404 : 503;
  const message =
    err instanceof UpstreamError ? err.message : "Error inesperado al consultar el servicio de autobuses";
  if (status !== 404) console.error("[logrono-bus]", err);
  return Response.json({ mode: MODE, error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
