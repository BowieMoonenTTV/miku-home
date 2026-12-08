// Optional Home Assistant add-on client. OFF by default; used only after the owner turns it on
// in Settings. Pure and dependency-free so it can be unit-tested with a mocked fetch.
//
// Two ways to reach Home Assistant:
//   "proxy"  (recommended): same-origin requests to ha/ on the Miku Home server running on this
//            computer or home network (server/server.js started with MIKU_HA_URL). Works under
//            the strict CSP (connect-src 'self'); the server holds no token and forwards only a
//            short allowlist of Assist and TTS paths to that one Home Assistant address.
//   "direct": requests straight to the Home Assistant address. Only works in a build whose CSP
//            allows that origin (MIKU_CONNECT, see docs/addons/home-assistant.md).
//
// The long-lived token is entered on the device, kept in this browser's local storage only,
// and only ever sent in the Authorization header to the user's own Home Assistant (or the
// same-origin proxy in front of it). It is never logged; error messages are redacted.

export const TOKEN_KEY = "miku.haToken";
export const DEFAULT_TTS = "tts.piper";
export const OUTPUTS = ["device", "piper", "speaker"];

export function haSettings(prefs = {}, config = {}) {
  const h = prefs.ha || {};
  return {
    enabled: h.enabled === true,
    via: h.via === "direct" ? "direct" : "proxy",
    url: typeof h.url === "string" && h.url ? h.url : (config.haUrl || ""),
    output: OUTPUTS.includes(h.output) ? h.output : "device",
    speaker: typeof h.speaker === "string" ? h.speaker : "",
    speakerName: typeof h.speakerName === "string" ? h.speakerName : "",
    tts: typeof h.tts === "string" && /^tts\.[a-z0-9_]+$/.test(h.tts) ? h.tts : DEFAULT_TTS,
  };
}

// Returns a normalised http(s) origin + path ending in "/", or "" if the address is not usable.
export function normaliseUrl(input) {
  const s = String(input || "").trim();
  if (!s) return "";
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(s) ? s : "http://" + s); } catch { return ""; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "";
  if (u.username || u.password) return "";
  return u.origin + u.pathname.replace(/\/*$/, "/");
}

export function baseFor(settings, pageUrl) {
  if (settings.via === "direct") return normaliseUrl(settings.url);
  return new URL("ha/", pageUrl).href;
}

export class HaError extends Error {
  constructor(kind, message, status = 0) { super(message); this.name = "HaError"; this.kind = kind; this.status = status; }
}

export function redact(text, token) {
  let s = String(text ?? "");
  if (token) s = s.split(token).join("[token]");
  return s.replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [token]").replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9._-]+/g, "[token]");
}

// Plain, screen-reader-friendly sentences for each failure.
export function haErrorText(err, via = "proxy") {
  const kind = err && err.kind;
  if (kind === "no-token") return "There's no Home Assistant token saved on this device yet. Paste one in Settings, Home Assistant, then press Save.";
  if (kind === "no-url") return "The Home Assistant address is missing or not valid. It should look like https://homeassistant.your-tailnet.ts.net.";
  if (kind === "auth") return "Home Assistant did not accept the token. Check that you copied all of it, or make a new long-lived token in your Home Assistant profile, Security tab.";
  if (kind === "no-proxy") return "This copy of Miku Home isn't set up to reach Home Assistant. Run the Miku Home server on your home network with your Home Assistant address. The guide is in the Home Assistant add-on docs.";
  if (kind === "timeout") return "Home Assistant took too long to answer. Check that it is switched on, then try again.";
  if (kind === "unreachable") return via === "direct"
    ? "Couldn't reach Home Assistant at that address. Either it's offline, or this copy of Miku Home isn't allowed to contact it. Using the Miku Home server on your home network usually fixes this."
    : "The Miku Home server couldn't reach Home Assistant. Check that Home Assistant is switched on and on the same network or tailnet.";
  if (kind === "not-found") return "Home Assistant doesn't have that feature turned on. For speech and speakers, check that the Assist and text-to-speech integrations are set up.";
  return "Something went wrong talking to Home Assistant" + (err && err.status ? ` (error ${err.status})` : "") + ". Please try again.";
}

export function createHaClient({ base, token, fetch: doFetch = globalThis.fetch.bind(globalThis), timeoutMs = 15000 } = {}) {
  async function call(method, path, body, { raw = false } = {}) {
    if (!base) throw new HaError("no-url", "missing address");
    if (!token) throw new HaError("no-token", "missing token");
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    let res;
    try {
      res = await doFetch(new URL(path, base).href, {
        method, signal: ctl?.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { Authorization: "Bearer " + token, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new HaError("timeout", "timed out");
      throw new HaError("unreachable", redact(e && e.message, token));
    } finally { if (timer) clearTimeout(timer); }
    if (res.status === 401 || res.status === 403) throw new HaError("auth", "token refused", res.status);
    if (res.headers?.get?.("x-miku-ha-proxy") === "not-configured") throw new HaError("no-proxy", "proxy not configured", res.status);
    if (res.status === 502 || res.status === 504) throw new HaError("unreachable", "proxy could not reach Home Assistant", res.status);
    if (res.status === 404) throw new HaError(path === "api/" ? "no-proxy" : "not-found", "not found", 404);
    if (!res.ok) throw new HaError("http", "HTTP " + res.status, res.status);
    if (raw) return res;
    try { return await res.json(); } catch { throw new HaError("http", "not JSON", res.status); }
  }
  return {
    async ping() { const j = await call("GET", "api/"); return j && typeof j.message === "string"; },
    async converse(text, { conversationId, language = "en", agentId } = {}) {
      const body = { text: String(text), language };
      if (conversationId) body.conversation_id = conversationId;
      if (agentId) body.agent_id = agentId;
      return call("POST", "api/conversation/process", body);
    },
    async speakers() {
      const states = await call("GET", "api/states");
      return (Array.isArray(states) ? states : [])
        .filter((s) => s && typeof s.entity_id === "string" && s.entity_id.startsWith("media_player."))
        .map((s) => ({ id: s.entity_id, name: String(s.attributes?.friendly_name || s.entity_id), state: String(s.state || "") }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    // Piper (or any HA TTS entity) rendered by Home Assistant, returned as audio for this device.
    async ttsAudio(message, engine = DEFAULT_TTS, language = "en") {
      const j = await call("POST", "api/tts_get_url", { engine_id: engine, message: String(message), language });
      let path = j && (j.path || (j.url && new URL(j.url).pathname));
      if (!path || !/^\/?api\/tts_proxy\//.test(path)) throw new HaError("http", "no audio path");
      const res = await call("GET", path.replace(/^\//, ""), undefined, { raw: true });
      return res.blob();
    },
    // Speak on a Cast / Google Home (any media_player) through Home Assistant's tts.speak.
    async speakOn(speaker, message, engine = DEFAULT_TTS, language = "en") {
      if (!/^media_player\.[a-z0-9_]+$/.test(speaker || "")) throw new HaError("no-speaker", "no speaker");
      await call("POST", "api/services/tts/speak", { entity_id: engine, media_player_entity_id: speaker, message: String(message), language, cache: true });
      return true;
    },
  };
}

// Turns an Assist conversation result into what Miku says plus a confirmation line for the
// captions and the screen reader. Every Home Assistant action gets a confirmation.
export function describeConversation(result) {
  const r = (result && result.response) || {};
  const speech = String(r.speech?.plain?.speech || "").trim();
  const data = r.data || {};
  const names = (list) => (Array.isArray(list) ? list : []).map((t) => t && t.name).filter(Boolean);
  const done = names(data.success), failed = names(data.failed);
  let note = "", ok = true;
  if (r.response_type === "error") {
    ok = false;
    note = "Home Assistant couldn't do that" + (data.code ? ` (${String(data.code).replace(/_/g, " ")})` : "") + ".";
  } else if (r.response_type === "action_done") {
    const parts = [];
    if (done.length) parts.push("Done: " + done.join(", ") + ".");
    if (failed.length) { ok = false; parts.push("Failed: " + failed.join(", ") + "."); }
    note = parts.join(" ") || "Action done.";
  }
  return { reply: speech || (ok ? "Done." : "Home Assistant couldn't do that."), note, ok, conversationId: result?.conversation_id || null };
}
