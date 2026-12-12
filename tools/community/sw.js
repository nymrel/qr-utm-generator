// The production packager substitutes a digest of the complete asset set.
const cacheName = "nymrel-community-development";
const root = new URL("./", self.location.href);
const offline = [
  "./",
  "index.html",
  "community.js",
  "sharing.js",
  "support.js",
  "languages.js",
  "community.css",
  "rail.js",
  "app.webmanifest",
  "app-192.png",
  "app-512.png",
];
if (root.pathname === "/")
  offline.push(
    "emergency-card/index.html",
    "emergency-card/card.js",
    "assets/vendor/qrcode.js",
  );
const assets = new Set(offline.map((path) => new URL(path, root).href));
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          [...assets].map((url) => new Request(url, { cache: "reload" })),
        ),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("nymrel-community-") && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  url.hash = "";
  if (event.request.method !== "GET" || !assets.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url.href)) || fetch(event.request);
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window" });
      if (event.notification.tag.startsWith("contact-")) {
        const view = windows.find((client) =>
          new URL(client.url).hash.startsWith(
            "#watch=" + event.notification.tag.slice(8),
          ),
        );
        if (view) await view.focus();
        return;
      }
      const app = windows.find(
        (client) => new URL(client.url).pathname === root.pathname,
      );
      if (app) {
        app.postMessage("show-check-in");
        await app.focus();
      } else await self.clients.openWindow(new URL("#safereturn", root).href);
    })(),
  );
});
