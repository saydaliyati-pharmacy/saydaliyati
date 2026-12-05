/* صيدليتي — service worker
   النسخة بتتغيّر مع كل بناء. الملفات بتتحمّل من الشبكة (cache: reload) عشان الكاش الجديد
   ميتليش بملفات قديمة، والـworker الجديد بياخد التحكم على طول. */
const VERSION = "v0-9";
const CACHE = "saydaliyati-" + VERSION;
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data/seed.js",
  "./vendor/zxing.min.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // كل ملف من الشبكة مباشرة، مش من كاش المتصفح
    await Promise.all(ASSETS.map(async (url) => {
      try {
        const res = await fetch(new Request(url, { cache: "reload" }), { cache: "reload" });
        if (res && res.ok) await c.put(url, res.clone());
      } catch (err) { /* ملف مش موجود — منكملش الباقي */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const sameOrigin = url.origin === self.location.origin;
  // صفحات التنقل: الشبكة الأول وبعدين الكاش، عشان أي تحديث يبان فوراً
  if (e.request.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(e.request, { cache: "reload" });
        if (fresh && fresh.ok) {
          const c = await caches.open(CACHE);
          c.put("./index.html", fresh.clone()).catch(() => {});
          return fresh;
        }
      } catch (err) {}
      return (await caches.match("./index.html")) || (await caches.match(e.request)) || Response.error();
    })());
    return;
  }
  if (!sameOrigin) return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request);
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res && res.ok) {
        const c = await caches.open(CACHE);
        c.put(e.request, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      return (await caches.match("./index.html")) || Response.error();
    }
  })());
});
