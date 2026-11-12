/*
 * Logroño Bus service worker: the app opens without a connection.
 *
 * - Pages: network first, the last copy when offline (any /parada/?id=… uses the same page).
 * - Build files (/_next/static, hashed) and the map worker: cache first.
 * - Map tiles: the last copy seen, refreshed in the background (capped).
 * - Municipal API: lines, stops and timetables network first with the last copy as fallback;
 *   live positions and arrivals are never served from cache (they would lie).
 */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const STATIC = `static-${VERSION}`;
const TILES = `tiles-${VERSION}`;
const API = `api-${VERSION}`;
const TILE_LIMIT = 800;

const scope = new URL(self.registration.scope);
const base = scope.pathname.replace(/\/$/, "");
const SHELL = ["/", "/lineas/", "/paradas/", "/favoritas/", "/parada/", "/linea/", "/acerca/", "/manifest.webmanifest"].map(
  (p) => base + p,
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((c) => c.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(cacheName, request, matchOptions) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request, matchOptions);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i]);
}

async function staleWhileRevalidate(cacheName, request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const fresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone()).then(() => trim(cacheName, TILE_LIMIT));
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    // A stop or line page is the same file for every id: match without the query.
    event.respondWith(networkFirst(PAGES, request, { ignoreSearch: true }));
    return;
  }
  if (url.origin === self.location.origin) {
    if (url.pathname.includes("/_next/static/") || url.pathname.includes("/maplibre/") || url.pathname.includes("/shortcuts/")) {
      event.respondWith(cacheFirst(STATIC, request));
    } else if (/\.(png|svg|webmanifest|woff2?)$/.test(url.pathname)) {
      event.respondWith(networkFirst(STATIC, request));
    }
    return;
  }
  if (url.hostname === "tiles.openfreemap.org") {
    event.respondWith(staleWhileRevalidate(TILES, request));
    return;
  }
  if (url.hostname === "transporteurbano.logrono.es") {
    if (/\/api\/(linesDiscovery|productionTimetable)\//.test(url.pathname)) {
      event.respondWith(networkFirst(API, request));
    }
    // vehicleMonitoring and estimatedTimetable: network only.
  }
});
