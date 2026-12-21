"use strict";

/*
 * The service worker: lets the site open when there is no connection, and
 * makes it installable as an app.
 *
 * On install it pre-caches the core app shell (home, topics index, profile,
 * shared CSS/JS, and catalogue data) so navigation works immediately offline.
 * For every page and puzzle on this site it asks the network first and keeps
 * a copy of what comes back; only when the network fails does it answer from
 * the copies. So a player who is online always gets the newest version.
 *
 * It never touches requests to other sites (sign-in, the database,
 * Wikipedia), and never anything but GET.
 */

const CACHE = "coolmaths-v2";
/** Roughly: the app shell, shared files, and several hundred visited games. */
const MAX_ENTRIES = 650;

const APP_SHELL = [
  "./",
  "index.html",
  "topics/index.html",
  "profile/index.html",
  "manifest.webmanifest",
  "assets/site.css",
  "assets/site.js",
  "assets/games.js",
  "assets/concepts.js",
  "assets/taxonomy.js",
  "assets/topics.js",
  "assets/recommend.js",
  "assets/progress.js",
  "assets/home.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

async function remember(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  const keys = await cache.keys();
  // Oldest first: drop the overflow.
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) await cache.delete(old);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") event.waitUntil(remember(request, response.clone()));
        return response;
      } catch (err) {
        const cached = await caches.match(request, { ignoreSearch: request.mode === "navigate" });
        if (cached) return cached;
        throw err;
      }
    })(),
  );
});
