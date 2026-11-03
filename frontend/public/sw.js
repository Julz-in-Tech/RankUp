/*
 * RankUp service worker: makes the app installable and lets it open without a connection.
 * See docs/features/14-installable-app.md.
 *
 * - The app itself (index.html + the /assets/* files it starts with) is saved,
 *   so the app opens offline.
 * - Pages: try the network first and refresh the saved app; offline, use the saved app.
 * - API answers and map tiles are NEVER saved. Transport information must be
 *   current, and we don't store anything location-related on the device.
 *
 * Change CACHE when you change this file, so old saved files are dropped.
 */
const CACHE = "rankup-v1";

/** The /assets/* files a built index.html needs (their names include a content hash). */
function assetsIn(html) {
  return [...new Set(html.match(/\/assets\/[^"'\s)]+/g) ?? [])];
}

/** Saves the latest app page and the files it uses, and forgets files from older versions. */
async function saveApp(html) {
  const cache = await caches.open(CACHE);
  const assets = assetsIn(html);
  await cache.put("/", new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  await cache.addAll(assets.filter((path) => path.endsWith(".js") || path.endsWith(".css")));
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/assets/") && !assets.includes(path)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch("/", { cache: "no-store" });
      await saveApp(await response.text());
      await (await caches.open(CACHE)).addAll(["/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png"]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith("rankup-") && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // always live, never saved

  if (request.mode === "navigate") {
    // Every page is the same single-page app, so offline we serve the saved "/".
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            event.waitUntil(response.clone().text().then(saveApp).catch(() => undefined));
          }
          return response;
        })
        .catch(async () => (await caches.match("/")) ?? Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    // Built files have a content hash in their name, so a saved copy never goes stale.
    event.respondWith(
      caches.match(request).then(
        (saved) =>
          saved ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
            }
            return response;
          }),
      ),
    );
  }
});
