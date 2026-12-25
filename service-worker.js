const CACHE_VERSION = "emerald-factory-v2";
const APP_CACHE = CACHE_VERSION + "-app";
const RUNTIME_CACHE = CACHE_VERSION + "-runtime";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./js/stat-calculator.js",
  "./js/damage-calculator.js",
  "./data/factory-rentals-ja-with-items.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(APP_CACHE)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("emerald-factory-") &&
          key !== APP_CACHE && key !== RUNTIME_CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response && (response.ok || response.type === "opaque")) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const cache = await caches.open(RUNTIME_CACHE);
  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) {
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === "navigate") {
      event.respondWith(networkFirst(request).catch(() => caches.match("./index.html")));
    } else {
      event.respondWith(networkFirst(request));
    }
    return;
  }

  // PokeAPIのポケモン情報はオンライン優先、通信できない場合は保存済みデータを利用
  if (url.hostname === "pokeapi.co") {
    event.respondWith(networkFirst(request));
    return;
  }

  // ポケモンのドット絵は一度取得した画像を優先して再利用
  if (request.destination === "image" ||
      url.hostname === "raw.githubusercontent.com") {
    event.respondWith(cacheFirst(request));
  }
});
