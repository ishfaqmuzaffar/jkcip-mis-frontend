// Minimal app-shell service worker for the JKCIP MIS PWA.
//
// Scope is intentionally narrow: it exists so (a) the app is installable and (b) a tab
// that gets reloaded while offline shows the last-known page instead of a browser error.
// It never touches the backend API (different origin, and POST/PATCH go through the
// IndexedDB offline queue in src/lib/offline-queue.ts instead) - data freshness always
// comes from a live network request when one is possible.
const CACHE_NAME = "jkcip-shell-v1";
const APP_SHELL = ["/beneficiaries", "/offline", "/manifest.json", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // never intercept writes - those are the offline queue's job
  if (!req.url.startsWith(self.location.origin)) return; // backend API calls: always go straight to network

  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match("/offline"))),
  );
});
