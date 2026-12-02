const CACHE_NAME = "8shift-shell-v2";
const MEDIA_CACHE = "8shift-media-v1";
const PRECACHE_URLS = [
  "/",
  "/programs",
  "/library",
  "/leaderboard",
  "/generate",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== MEDIA_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (event.data?.type === "CACHE_URLS" && Array.isArray(event.data.urls)) {
    const urls = Array.from(
      new Set(event.data.urls.filter((u) => typeof u === "string" && u.length > 0))
    );
    event.waitUntil(
      (async () => {
        const mediaCache = await caches.open(MEDIA_CACHE);
        const shellCache = await caches.open(CACHE_NAME);
        for (const rawUrl of urls) {
          try {
            const parsed = new URL(rawUrl, self.location.origin);
            const targetCache =
              parsed.origin === self.location.origin ? shellCache : mediaCache;
            const existing = await targetCache.match(parsed.href);
            if (existing) continue;
            const resp = await fetch(parsed.href, {
              mode: parsed.origin === self.location.origin ? "same-origin" : "cors",
            });
            if (resp && resp.status === 200) {
              await targetCache.put(parsed.href, resp);
            }
          } catch {
            // Best-effort offline cache; continue remaining assets
          }
        }
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.headers.has("range")) return;

  const url = new URL(request.url);

  // Cache-first for Cloudinary exercise demos (GIF/MP4/PNG thumbnails)
  if (url.hostname === "res.cloudinary.com" || url.hostname.endsWith(".cloudinary.com")) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const resp = await fetch(request);
          if (resp && resp.status === 200) {
            cache.put(request, resp.clone());
          }
          return resp;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Network-first with offline fallback for program templates & catalog
  if (url.pathname === "/api/program" || url.pathname === "/api/programs") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (url.pathname.startsWith("/api/")) return;

  // Network-first for HTML navigations so fresh data loads when online, cache fallback offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match("/"))
        )
    );
    return;
  }

  // Stale-while-revalidate for static JS/CSS/icons
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
