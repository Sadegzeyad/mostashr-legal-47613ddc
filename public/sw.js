const CACHE_VERSION = "almostashar-pwa-v4";
const STATIC_ASSETS = [
  "/",
  "/favicon.svg",
  "/assets/aistudio/________________d893f8e2.png",
  "/__l5e/assets-v1/e3dbb213-5c3c-4355-ab82-55c60e8f8f52/icons-icon-192.png",
  "/__l5e/assets-v1/44cfedb5-dbba-412d-aa6c-1b3dd0a7f11a/icons-icon-512.png",
  "/__l5e/assets-v1/0c0d23b5-f998-478e-bdf1-4aa9a839b5bb/icons-icon-maskable-512.png",
  "/__l5e/assets-v1/aecbf1e8-7f24-4322-91c5-63eb3b2c2a47/icons-apple-touch-icon.png",
  "/__l5e/assets-v1/1b2c0c0a-47a3-402a-8768-a0d68d9ecbb4/icons-pwa-splash-royal.jpg",
];

function isBypassedDevOrModuleRequest(url) {
  return (
    url.pathname.startsWith("/~oauth") ||
    url.pathname.startsWith("/@") ||
    url.pathname.startsWith("/node_modules/") ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/_aistudio") ||
    url.pathname === "/warmup.html" ||
    /\.(ts|tsx|jsx|mts|cts)(\?|$)/.test(url.pathname) ||
    url.searchParams.has("v") ||
    url.searchParams.has("t") ||
    url.searchParams.has("import")
  );
}

function isCacheableStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    STATIC_ASSETS.includes(url.pathname) ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/__l5e/assets-v1/155dca2d-44b0-4755-898d-280dcf6cff81/og-cover.jpg"
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(STATIC_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isBypassedDevOrModuleRequest(url)) return;

  // لا نُخزّن استدعاءات الـ API والبيان الديناميكي وأيقونة الشعار ذات النسخ المتجددة كاشاً أعمى، إلا إذا فقدنا الشبكة
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const ct = res.headers.get("content-type") || "";
          const isValidBrandIcon =
            url.pathname === "/api/brand-icon" &&
            !res.redirected &&
            res.status === 200 &&
            ct.startsWith("image/");
          const isValidManifest = url.pathname === "/api/manifest" && res.ok;
          if (isValidBrandIcon || isValidManifest) {
            const copy = res.clone();
            caches
              .open(CACHE_VERSION)
              .then((c) => c.put(request, copy))
              .catch(() => undefined);
          }
          return res;
        })
        .catch(async () => (await caches.match(request)) || Response.error()),
    );
    return;
  }

  // استراتيجية Network-First لصفحات التنقل HTML حتى تظهر التحديثات مباشرة مع بقاء وضع عدم الاتصال متاحاً
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const ct = res.headers.get("content-type") || "";
          if (res.ok && ct.includes("text/html")) {
            const copy = res.clone();
            caches
              .open(CACHE_VERSION)
              .then((c) => c.put(request, copy))
              .catch(() => undefined);
          }
          return res;
        })
        .catch(
          async () =>
            (await caches.match(request)) || (await caches.match("/")) || Response.error(),
        ),
    );
    return;
  }

  if (!isCacheableStaticAsset(url)) return;

  // Stale-While-Revalidate للأصول الثابتة (JS / CSS / Fonts / Icons)
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          const ct = res.headers.get("content-type") || "";
          if (res.ok && !ct.includes("text/html")) {
            const copy = res.clone();
            caches
              .open(CACHE_VERSION)
              .then((c) => c.put(request, copy))
              .catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    }),
  );
});
