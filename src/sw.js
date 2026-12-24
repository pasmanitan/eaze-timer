// Offline shell for eaze-timer: precache the app (html/css/js/favicon)
// and serve stale-while-revalidate so deploys refresh in the background.
// Bump CACHE when the shell changes to force a clean reinstall.
const CACHE = "eaze-timer-v2";
const CORE = [
  ".",
  "./index.html",
  "./index.css",
  "./index.js",
  "./favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      let cached = await cache.match(request, { ignoreSearch: true });
      if (!cached && request.mode === "navigate") {
        cached = await cache.match("./index.html", { ignoreSearch: true });
      }

      // Refresh the cache in the background for the next load.
      const network = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      });

      if (cached) {
        network.catch(() => {});
        return cached;
      }

      try {
        return await network;
      } catch {
        if (request.mode === "navigate") {
          const shell = await cache.match("./index.html", {
            ignoreSearch: true,
          });
          if (shell) return shell;
        }
        return Response.error();
      }
    })(),
  );
});
