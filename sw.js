
const CACHE_NAME = "view-sky-tonight-v6";

const CORE_FILES = [
  "./",
  "./index.html"
];

const OPTIONAL_FILES = [
  "./manifest.webmanifest",
  "./icon-192.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(CORE_FILES);

      await Promise.all(
        OPTIONAL_FILES.map((file) =>
          cache.add(file).catch(() => {
            console.warn("Não foi possível armazenar no cache:", file);
          })
        )
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            const indexUrl = new URL("./index.html", self.registration.scope);
            await cache.put(indexUrl, response.clone());
          }

          return response;
        } catch (error) {
          const indexUrl = new URL("./index.html", self.registration.scope);
          const cached =
            (await caches.match(indexUrl)) ||
            (await caches.match(new URL("./", self.registration.scope)));

          if (cached) return cached;

          return new Response(
            "O aplicativo não está disponível offline. Conecte-se à internet e tente novamente.",
            {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            }
          );
        }
      })()
    );

    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      const networkRequest = fetch(request)
        .then(async (response) => {
          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkRequest;
    })()
  );
});
