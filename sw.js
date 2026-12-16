// Offline support: fresh pages when online, cached copies when not.
const CACHE = "booking-system-v2";

// Stores the page and its files on the first visit, so one visit is enough to work offline.
async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch("./", { cache: "reload" });
  const html = await page.clone().text();
  await cache.put("./", page);
  await cache.addAll([...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => /^booking-system-/.test(key) && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;

  const fromNetwork = () =>
    fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    });

  // Built assets have hashed names, so a cached copy never goes stale.
  if (request.url.includes("/assets/")) {
    event.respondWith(caches.match(request).then((hit) => hit || fromNetwork()));
  } else {
    event.respondWith(
      fromNetwork().catch(() =>
        caches.match(request, { ignoreSearch: true }).then((hit) => hit || Response.error()),
      ),
    );
  }
});
