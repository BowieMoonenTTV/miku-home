// Offline-first service worker. Same-origin only; never caches or proxies third-party requests.
const VERSION = "miku-v0.2.1-5";
const CORE = ["./", "index.html", "privacy.html", "status.html", "styles.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png",
  "js/app.js", "js/config.js", "js/replies.js", "js/tts.js", "js/stt.js", "js/crash.js", "js/ha.js", "js/ha-ui.js", "js/ai.js", "js/ai-ui.js", "js/whisper.js", "js/whisper-ui.js", "js/speech-confirm.js", "js/avatar.js", "js/avatar-motion.js", "js/first-run.js", "js/morse.js", "js/als-helper.js", "vendor/vosk-browser/vosk.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Home Assistant relay (ha/api/...): always live, never cached, never answered offline.
  if (url.pathname.includes("/ha/api/")) return;
  // Local AI relay (ai/api/...): always live, never cached, never answered offline.
  if (url.pathname.includes("/ai/api/")) return;
  // Local speech relay (stt/...): always live, never cached, never answered offline.
  if (url.pathname.includes("/stt/")) return;
  // Wake-on-LAN route (wol/...): always live, never cached.
  if (url.pathname.includes("/wol/")) return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match("index.html"))));
});
