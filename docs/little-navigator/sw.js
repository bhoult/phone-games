// Offline cache for Little Navigator. The whole game is a handful of static
// files, so they are all fetched at install time; after that no network is
// needed. e15e69f08db7 is replaced by build.sh so each build gets a fresh
// cache.
const PREFIX = "little-navigator-";
const CACHE = PREFIX + "e15e69f08db7";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "game.js",
  "manifest.webmanifest",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

// Only this game's old caches are cleared. Other games served from the same
// site keep theirs: cache storage is shared by everything on one origin.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first: the build id in the cache name is what rolls out updates.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true, cacheName: CACHE }).then((hit) => hit || fetch(req))
  );
});
