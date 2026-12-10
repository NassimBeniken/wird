/* Wird service worker: offline reading.
 * - Quran data and fonts never change for a given version: cache first.
 * - Next static assets are content-hashed: cache first.
 * - Pages (HTML): network first, cached copy when offline.
 */
const VERSION = "wird-v1";
const DATA = `${VERSION}-data`;
const ASSETS = `${VERSION}-assets`;
const PAGES = `${VERSION}-pages`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES).then((c) => c.addAll(["/", "/lire", "/sourates", "/progres", "/signets"]).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const url = new URL(request.url);
    return (
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match(url.pathname)) ||
      (await cache.match("/")) ||
      Response.error()
    );
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/data/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(cacheFirst(DATA, request));
  } else if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(ASSETS, request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});

// The settings screen can ask to download the whole Quran for offline use.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "download-all") return;
  const port = event.ports[0];
  event.waitUntil(
    (async () => {
      const cache = await caches.open(DATA);
      let done = 0;
      const pages = Array.from({ length: 604 }, (_, i) => `/data/pages/${i + 1}.json`);
      const queue = [...pages];
      await Promise.all(
        Array.from({ length: 6 }, async () => {
          while (queue.length) {
            const url = queue.shift();
            if (!(await cache.match(url))) {
              try {
                const res = await fetch(url);
                if (res.ok) await cache.put(url, res);
              } catch {}
            }
            done++;
            if (done % 20 === 0 || done === pages.length) port?.postMessage({ done, total: pages.length });
          }
        }),
      );
    })(),
  );
});

// Daily reminder sent by the server (see src/lib/server/reminders.ts).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title || "Wird", {
      body: data.body || "Ton wird du jour t’attend.",
      icon: "/pwa/192",
      badge: "/pwa/192",
      tag: "wird-reminder",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) return open.focus().then((w) => w.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
