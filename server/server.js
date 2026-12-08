// Minimal, dependency-free static server for the NAS (or any machine). Node 18+.
// Serves ../app with security headers. It holds no secrets.
// Usage: PORT=8080 node server/server.js   (put Tailscale Serve or Caddy in front for HTTPS)
//
// Optional Home Assistant relay (off unless MIKU_HA_URL is set):
//   MIKU_HA_URL=http://homeassistant.local:8123 PORT=8080 node server/server.js
// The app then reaches Home Assistant through same-origin ha/... requests, so the strict CSP
// (connect-src 'self') never has to change. The relay forwards ONLY a short allowlist of Assist
// and text-to-speech paths to that ONE address, never stores or logs the token, and passes no
// cookies. Keep this server on 127.0.0.1, your home network or your tailnet; never expose it or
// Home Assistant to the public internet.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../app/", import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "127.0.0.1";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".gz": "application/gzip", ".vrm": "model/gltf-binary", ".glb": "model/gltf-binary", ".txt": "text/plain; charset=utf-8" };
const SECURITY = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Permissions-Policy": "microphone=(self), camera=(), geolocation=()", "Cross-Origin-Opener-Policy": "same-origin" };

// [method, path regex] pairs the relay will forward. Everything else gets 404.
export const HA_ALLOW = [
  ["GET", /^api\/$/],
  ["POST", /^api\/conversation\/process$/],
  ["GET", /^api\/states$/],
  ["POST", /^api\/tts_get_url$/],
  ["GET", /^api\/tts_proxy\/[A-Za-z0-9_.-]+$/],
  ["POST", /^api\/services\/tts\/speak$/],
];
const MAX_BODY = 64 * 1024;

export function haTarget(raw) {
  if (!raw) return null;
  try { const u = new URL(raw); if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null; return u.origin + u.pathname.replace(/\/*$/, "/"); } catch { return null; }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks))); req.on("error", reject);
  });
}

async function relay(req, res, url, target, fetchImpl) {
  const json = (status, obj, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...SECURITY, ...extra }); res.end(JSON.stringify(obj)); };
  if (!target) return json(503, { error: "not-configured" }, { "X-Miku-HA-Proxy": "not-configured" });
  // Same-origin only: a page on another site must not be able to drive this relay.
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) return json(403, { error: "cross-origin" });
  const path = url.pathname.slice(4); // strip "/ha/"
  if (!HA_ALLOW.some(([m, re]) => m === req.method && re.test(path)) || url.search) return json(404, { error: "not-allowed" });
  const isAudio = path.startsWith("api/tts_proxy/");
  if (!isAudio && !req.headers.authorization) return json(401, { error: "no-token" });
  let body;
  if (req.method === "POST") { try { body = await readBody(req); } catch { return json(413, { error: "too-large" }); } }
  const headers = {};
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;
  if (body) headers["Content-Type"] = "application/json";
  let up;
  try {
    up = await fetchImpl(new URL(path, target), { method: req.method, headers, body, redirect: "manual", signal: AbortSignal.timeout(20000) });
  } catch { return json(502, { error: "unreachable" }); }
  const buf = Buffer.from(await up.arrayBuffer());
  res.writeHead(up.status, { "Content-Type": up.headers.get("content-type") || "application/octet-stream", "Cache-Control": "no-store", ...SECURITY });
  res.end(buf);
}

export function createMikuServer({ haUrl = process.env.MIKU_HA_URL, fetch: fetchImpl = globalThis.fetch } = {}) {
  const target = haTarget(haUrl);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://x");
      if (url.pathname === "/healthz") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end('{"ok":true}'); }
      if (url.pathname.startsWith("/ha/")) return await relay(req, res, url, target, fetchImpl);
      let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
      let file = join(ROOT, path);
      if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, "index.html");
      const body = await readFile(file);
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", ...SECURITY, "Cache-Control": file.endsWith("sw.js") ? "no-cache" : "public, max-age=300" });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch { if (!res.headersSent) { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found"); } else res.end(); }
  });
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const t = haTarget(process.env.MIKU_HA_URL);
  createMikuServer().listen(PORT, HOST, () => console.log(`Miku Home on http://${HOST}:${PORT}${t ? " (Home Assistant relay on)" : ""}`));
}
