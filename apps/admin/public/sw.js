// Lalibela Wonders Admin service worker. Pages always come from the network, so nobody sees stale or
// another session's data; when the network is down a page request gets the offline page. Only
// Next.js's fingerprinted build files and icons are cached. API calls are never touched.
const VERSION = "lw-admin-v2";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon.svg", "/icons/icon-192.png", "/icons/badge-96.png"];
// Build files are fingerprinted, so each deploy adds new ones: keep the newest few hundred.
const MAX_ENTRIES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  if (isStatic(url)) {
    event.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response.clone());
          const keys = await cache.keys();
          const extra = keys.filter((key) => !PRECACHE.includes(new URL(key.url).pathname)).slice(0, Math.max(0, keys.length - MAX_ENTRIES));
          await Promise.all(extra.map((key) => cache.delete(key)));
        }
        return response;
      }),
    );
  }
});

// Web Push from the platform (docs/modules/notifications): show it, and open its link when tapped.
// Only links on this admin are opened.
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : "" }; }
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title || "Lalibela Wonders", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag || undefined,
      data: { url: data.url || "/en/notifications" },
    }),
    // A dot on the installed app's icon until the bell is opened (the page sets the exact count).
    self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => undefined) : Promise.resolve(),
  ]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/en/notifications", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : new URL("/en/notifications", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
