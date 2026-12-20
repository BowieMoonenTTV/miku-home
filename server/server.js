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
//
// Optional local AI relay for Ollama on the CyberPower PC (off unless MIKU_OLLAMA_URL is set):
//   MIKU_OLLAMA_URL=http://cyberpower.local:11434 PORT=8080 node server/server.js
// The app reaches Ollama through same-origin ai/... requests, so the CSP (connect-src 'self')
// never changes. Only GET api/tags (is it awake, which models) and POST api/generate or
// api/chat (answers) are forwarded, to that ONE address. No request headers are passed on
// (no cookies, no Authorization), streaming is always turned off, and nothing is stored or
// logged. If the CyberPower PC is asleep or off, the relay answers 503 {"error":"sleeping"}
// so the app can fall back to its on-device reply. Same network and tailnet rules as above.
//
// Optional faster-whisper speech relay on the CyberPower PC (off unless MIKU_WHISPER_URL is set):
//   MIKU_WHISPER_URL=http://cyberpower.local:8000 PORT=8080 node server/server.js
// The app reaches faster-whisper through same-origin stt/... requests, so the CSP
// (connect-src 'self') never changes. Only GET health, GET v1/models and POST
// v1/audio/transcriptions are forwarded, to that ONE address (OpenAI-API servers such as
// faster-whisper-server or speaches). No cookies or Authorization headers are passed on,
// audio and transcripts are never stored or logged, and the body is size-limited. If the
// CyberPower PC is asleep or off, the relay answers 503 {"error":"sleeping"} with
// X-Miku-STT-Proxy: 1 so the app can fall back to on-device speech or typing.
// Optional wake-on-LAN for the CyberPower PC (off unless MIKU_WOL_MAC is set):
//   MIKU_WOL_MAC=aa:bb:cc:dd:ee:ff PORT=8080 node server/server.js
//   (optional: MIKU_WOL_BROADCAST=<broadcast-address>, MIKU_WOL_PORT=9)
// The app sends POST wol/wake to this same server, so the CSP (connect-src 'self') never
// changes. The browser cannot choose the address: the server sends ONE magic packet, only to the
// MAC address set here, at most once every 10 seconds. It stores and logs nothing and passes no
// cookies. Same network and tailnet rules as above.
import { createServer } from "node:http";
import { createSocket } from "node:dgram";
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

// [method, path regex] pairs the local AI relay will forward. Everything else gets 404.
export const AI_ALLOW = [
  ["GET", /^api\/tags$/],
  ["POST", /^api\/generate$/],
  ["POST", /^api\/chat$/],
];
const AI_MAX_BODY = 16 * 1024;
export const AI_STATUS_TIMEOUT = 4000;
export const AI_ANSWER_TIMEOUT = 60000;

// Same rules as the Home Assistant address: http(s) only, no user name or password in it.
export const aiTarget = haTarget;

function readLimited(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    let tooLarge = false;
    // Too large: stop keeping the data but keep reading, so the 413 answer still reaches the browser.
    req.on("data", (c) => { size += c.length; if (size > max) tooLarge = true; if (!tooLarge) chunks.push(c); });
    req.on("end", () => (tooLarge ? reject(new Error("too large")) : resolve(Buffer.concat(chunks)))); req.on("error", reject);
  });
}

async function aiRelay(req, res, url, target, fetchImpl, timeouts) {
  const json = (status, obj, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...SECURITY, ...extra }); res.end(JSON.stringify(obj)); };
  if (!target) return json(503, { error: "not-configured" }, { "X-Miku-AI-Proxy": "not-configured" });
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) return json(403, { error: "cross-origin" });
  const path = url.pathname.slice(4); // strip "/ai/"
  if (!AI_ALLOW.some(([m, re]) => m === req.method && re.test(path)) || url.search) return json(404, { error: "not-allowed" });
  let body;
  if (req.method === "POST") {
    let raw;
    try { raw = await readLimited(req, AI_MAX_BODY); } catch { return json(413, { error: "too-large" }); }
    let parsed;
    try { parsed = JSON.parse(raw.toString("utf8")); } catch { return json(400, { error: "bad-json" }); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json(400, { error: "bad-json" });
    parsed.stream = false; // one JSON answer, never a stream
    body = JSON.stringify(parsed);
  }
  const isStatus = path === "api/tags";
  let up;
  try {
    up = await fetchImpl(new URL(path, target), { method: req.method, headers: body ? { "Content-Type": "application/json" } : {}, body,
      redirect: "manual", signal: AbortSignal.timeout(isStatus ? timeouts.status : timeouts.answer) });
  } catch (e) {
    // Asleep, off, or not reachable: a clear "sleeping" answer the app can fall back from.
    if (e && (e.name === "TimeoutError" || e.name === "AbortError")) return json(504, { error: "timeout" }, { "X-Miku-AI-Proxy": "timeout" });
    return json(503, { error: "sleeping" }, { "X-Miku-AI-Proxy": "sleeping" });
  }
  const buf = Buffer.from(await up.arrayBuffer());
  res.writeHead(up.status, { "Content-Type": up.headers.get("content-type") || "application/json", "Cache-Control": "no-store", ...SECURITY });
  res.end(buf);
}

// [method, path regex] pairs the faster-whisper relay will forward. Everything else gets 404.
export const STT_ALLOW = [
  ["GET", /^health$/],
  ["GET", /^v1\/models$/],
  ["POST", /^v1\/audio\/transcriptions$/],
];
export const STT_MAX_BODY = 12 * 1024 * 1024;
export const STT_STATUS_TIMEOUT = 4000;
export const STT_TRANSCRIBE_TIMEOUT = 30000;

export const sttTarget = haTarget;

async function sttRelay(req, res, url, target, fetchImpl, timeouts) {
  const json = (status, obj, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...SECURITY, ...extra }); res.end(JSON.stringify(obj)); };
  // Not configured: a clean error, not a "sleeping" relay answer.
  if (!target) return json(503, { error: "not-configured" }, { "X-Miku-STT-Proxy": "not-configured" });
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) return json(403, { error: "cross-origin" });
  const path = url.pathname.slice(5); // strip "/stt/"
  if (!STT_ALLOW.some(([m, re]) => m === req.method && re.test(path)) || url.search) return json(404, { error: "not-allowed" });
  let body;
  const headers = {};
  if (req.method === "POST") {
    const ct = String(req.headers["content-type"] || "");
    if (!/^multipart\/form-data\b/i.test(ct)) return json(400, { error: "bad-audio" });
    try { body = await readLimited(req, STT_MAX_BODY); } catch { return json(413, { error: "too-large" }); }
    headers["Content-Type"] = ct;
  }
  const isStatus = path === "health" || path === "v1/models";
  let up;
  try {
    up = await fetchImpl(new URL(path, target), { method: req.method, headers, body,
      redirect: "manual", signal: AbortSignal.timeout(isStatus ? timeouts.status : timeouts.transcribe) });
  } catch (e) {
    if (e && (e.name === "TimeoutError" || e.name === "AbortError")) return json(504, { error: "timeout" }, { "X-Miku-STT-Proxy": "timeout" });
    return json(503, { error: "sleeping" }, { "X-Miku-STT-Proxy": "1" });
  }
  const buf = Buffer.from(await up.arrayBuffer());
  res.writeHead(up.status, { "Content-Type": up.headers.get("content-type") || "application/json", "Cache-Control": "no-store", ...SECURITY, "X-Miku-STT-Proxy": "1" });
  res.end(buf);
}

// Wake-on-LAN. The magic packet is 6 bytes of 0xFF followed by the MAC address 16 times (102 bytes).
export const WOL_MIN_GAP_MS = 10000;
const MAC_RE = /^[0-9A-Fa-f]{2}([:-])(?:[0-9A-Fa-f]{2}\1){4}[0-9A-Fa-f]{2}$/;
const IPV4_RE = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

export function wolPacket(mac) {
  if (typeof mac !== "string" || !MAC_RE.test(mac)) return null;
  const bytes = Buffer.from(mac.replace(/[:-]/g, ""), "hex");
  return Buffer.concat([Buffer.alloc(6, 0xff), ...Array.from({ length: 16 }, () => bytes)]);
}

// One MAC address and one broadcast address from the server's own settings, or null (wake off).
export function wolTarget({ mac, broadcast, port } = {}) {
  const packet = wolPacket(mac);
  if (!packet) return null;
  const addr = broadcast ? String(broadcast) : "255.255.255.255";
  const p = port === undefined || port === "" ? 9 : Number(port);
  if (!IPV4_RE.test(addr) || !Number.isInteger(p) || p < 1 || p > 65535) return null;
  return { packet, addr, port: p };
}

function sendPacket({ packet, addr, port }) {
  return new Promise((resolve, reject) => {
    const sock = createSocket("udp4");
    sock.once("error", (e) => { try { sock.close(); } catch { /* already closed */ } reject(e); });
    sock.bind(0, () => {
      try { sock.setBroadcast(true); } catch { /* a unicast address is fine */ }
      sock.send(packet, port, addr, (err) => { try { sock.close(); } catch { /* already closed */ } err ? reject(err) : resolve(); });
    });
  });
}

async function wolRoute(req, res, url, wol, state, send) {
  const json = (status, obj, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...SECURITY, ...extra }); res.end(JSON.stringify(obj)); };
  if (!wol) return json(503, { error: "not-configured" }, { "X-Miku-WOL-Proxy": "not-configured" });
  // Only the app's own same-origin POST is accepted. Browsers always send Origin on a POST
  // (fetch and forms), so a missing Origin means the request did not come from the app.
  const origin = req.headers.origin;
  if (origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) return json(403, { error: "cross-origin" });
  if (req.method !== "POST" || url.pathname !== "/wol/wake" || url.search) return json(404, { error: "not-allowed" });
  req.resume(); // the body, if any, is ignored: the browser never chooses what is sent
  const now = Date.now();
  if (now - state.last < state.minGapMs) return json(429, { error: "too-soon" });
  state.last = now;
  try { await send(wol); } catch { state.last = 0; return json(502, { error: "send-failed" }); }
  return json(200, { sent: true });
}

export function createMikuServer({ haUrl = process.env.MIKU_HA_URL, ollamaUrl = process.env.MIKU_OLLAMA_URL, whisperUrl = process.env.MIKU_WHISPER_URL, fetch: fetchImpl = globalThis.fetch,
  aiStatusTimeoutMs = AI_STATUS_TIMEOUT, aiAnswerTimeoutMs = AI_ANSWER_TIMEOUT,
  whisperStatusTimeoutMs = STT_STATUS_TIMEOUT, whisperTranscribeTimeoutMs = STT_TRANSCRIBE_TIMEOUT,
  wolMac = process.env.MIKU_WOL_MAC, wolBroadcast = process.env.MIKU_WOL_BROADCAST, wolPort = process.env.MIKU_WOL_PORT,
  wolMinGapMs = WOL_MIN_GAP_MS, wolSend = sendPacket } = {}) {
  const target = haTarget(haUrl);
  const ai = aiTarget(ollamaUrl);
  const stt = sttTarget(whisperUrl);
  const wol = wolTarget({ mac: wolMac, broadcast: wolBroadcast, port: wolPort });
  const wolState = { last: 0, minGapMs: wolMinGapMs };
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://x");
      if (url.pathname === "/healthz") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end('{"ok":true}'); }
      if (url.pathname.startsWith("/ha/")) return await relay(req, res, url, target, fetchImpl);
      if (url.pathname.startsWith("/ai/")) return await aiRelay(req, res, url, ai, fetchImpl, { status: aiStatusTimeoutMs, answer: aiAnswerTimeoutMs });
      if (url.pathname.startsWith("/stt/")) return await sttRelay(req, res, url, stt, fetchImpl, { status: whisperStatusTimeoutMs, transcribe: whisperTranscribeTimeoutMs });
      if (url.pathname.startsWith("/wol/")) return await wolRoute(req, res, url, wol, wolState, wolSend);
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
  const a = aiTarget(process.env.MIKU_OLLAMA_URL);
  const s = sttTarget(process.env.MIKU_WHISPER_URL);
  const w = wolTarget({ mac: process.env.MIKU_WOL_MAC, broadcast: process.env.MIKU_WOL_BROADCAST, port: process.env.MIKU_WOL_PORT });
  createMikuServer().listen(PORT, HOST, () => console.log(`Miku Home on http://${HOST}:${PORT}${t ? " (Home Assistant relay on)" : ""}${a ? " (local AI relay on)" : ""}${s ? " (speech relay on)" : ""}${w ? " (wake-on-LAN on)" : ""}`));
}
