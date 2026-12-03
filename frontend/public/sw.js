// WebPulse Service Worker — caches the app shell & static assets for full offline reload
const CACHE_NAME = "webpulse-shell-v2";
const APP_SHELL_ASSETS = ["/", "/index.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin HTTP GET requests; never cache /api calls
  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Vite dev HMR client scripts are not needed offline; return empty JS if offline
  if (url.pathname.includes("@vite/client") || url.pathname.includes("@react-refresh")) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response("export default {}; export const injectIntoGlobalHook = () => {};", {
            status: 200,
            headers: { "Content-Type": "application/javascript" },
          })
      )
    );
    return;
  }

  // Network-first with cache fallback so online edits are always fresh
  // and cached app shell + JS/CSS bundles load seamlessly offline.
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(request, { ignoreSearch: true });
        if (cachedResponse) {
          return cachedResponse;
        }
        if (request.mode === "navigate") {
          return caches.match("/index.html");
        }
        return Response.error();
      })
  );
});
