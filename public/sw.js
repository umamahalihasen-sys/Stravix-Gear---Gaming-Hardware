/**
 * Stravix Gear Service Worker (v2)
 * Privacy-safe, same-origin only PWA worker.
 * - Never precaches hashed Next.js build chunks.
 * - Never intercepts external origins.
 * - Never caches API, auth, account, admin, cart, checkout, payment, or order routes.
 * - Provides a clean /offline fallback for public document navigations.
 */

const CACHE_VERSION = "stravix-gear-v2";
const STATIC_ASSETS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/favicon.ico",
  "/manifest.webmanifest",
];

const SENSITIVE_PREFIXES = [
  "/api/",
  "/admin",
  "/account",
  "/cart",
  "/checkout",
  "/pay",
  "/invoice",
  "/order-tracking",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/warranty",
  "/support",
  "/quotation",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all(
          STATIC_ASSETS.map((asset) =>
            cache.add(asset).catch(() => {
              // Skip any optional asset that fails temporarily without aborting SW install.
            }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests.
  if (url.origin !== self.location.origin) return;
  // Never cache Next.js data/internal routes or sensitive application paths.
  if (url.pathname.startsWith("/_next/")) return;
  if (SENSITIVE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  // Public HTML navigations: network-first, falling back to /offline (never caching dynamic user HTML).
  if (request.mode === "navigate" || request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      fetch(request).catch(async () => {
        const offline = await caches.match("/offline");
        return offline || new Response("You are offline.", { status: 503, headers: { "Content-Type": "text/plain" } });
      }),
    );
    return;
  }

  // Static icon / manifest assets: cache-first with background refresh.
  if (STATIC_ASSETS.includes(url.pathname) || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((resp) => {
            if (resp.ok) {
              const copy = resp.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
            }
            return resp;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "skipWaiting") {
    self.skipWaiting();
  }
});
