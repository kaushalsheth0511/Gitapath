// Gita Path offline cache: app shell + verse data up front, audio cached as it is played.
const SHELL = "gitapath-shell-v28", AUDIO = "gitapath-audio-v2";
const FILES = ["./", "index.html", "gita.json", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "cloud.js", "trivia.json","stories.json"];
self.addEventListener("install", e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![SHELL, AUDIO].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === location.origin && url.pathname.includes("/audio/")) {
    e.respondWith(caches.open(AUDIO).then(async c => {
      const hit = await c.match(url.pathname);
      if (hit) return hit;
      const r = await fetch(url.pathname);
      if (r.ok && r.status === 200) c.put(url.pathname, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin === location.origin) {
    // network first so updates arrive; cache fallback for offline
    e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r => { if (r.ok) caches.open(SHELL).then(c => c.put(e.request, r.clone())); return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match("index.html"))));
  }
});
