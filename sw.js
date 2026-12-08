const CACHE = "zika-v83";
const CORE = ["./", "index.html", "hanzi-writer.min.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  /* alte App-Versionen löschen, Schriften behalten */
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "zika-fonts").map(k => caches.delete(k)))));
  self.clients.claim();
});
const put = (name, req, res) => { if (res && res.ok) caches.open(name).then(c => c.put(req, res)); };
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  /* Schriftdateien ändern sich nie: aus dem Speicher, sonst laden und merken */
  if (url.hostname === "fonts.gstatic.com"){
    e.respondWith(caches.open("zika-fonts").then(c => c.match(req).then(hit => hit || fetch(req).then(r => { put("zika-fonts", req, r.clone()); return r; }))));
    return;
  }
  /* Schrift-Stylesheet: erst Netz, offline die gespeicherte Version */
  if (url.hostname === "fonts.googleapis.com"){
    e.respondWith(fetch(req).then(r => { put("zika-fonts", req, r.clone()); return r; })
      .catch(() => caches.open("zika-fonts").then(c => c.match(req)).then(hit => hit || Response.error())));
    return;
  }
  /* App-Dateien: erst Netz (max. 3 s, damit Updates ankommen), sonst gespeicherte Version */
  e.respondWith(new Promise(resolve => {
    let done = false;
    const fallback = () => caches.match(req, {ignoreSearch: true}).then(hit => { if (!done && hit){ done = true; resolve(hit); } return hit; });
    const timer = setTimeout(fallback, 3000);
    fetch(req).then(r => {
      clearTimeout(timer); put(CACHE, req, r.clone());
      if (!done){ done = true; resolve(r); }
    }).catch(() => { clearTimeout(timer); fallback().then(hit => { if (!done){ done = true; resolve(hit || Response.error()); } }); });
  }));
});
