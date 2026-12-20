// Optional local AI client for Ollama on the CyberPower PC. OFF by default; used only after the
// owner turns it on in Settings. Pure and dependency-free so it can be unit-tested with a
// mocked fetch.
//
// The browser only ever talks to the same-origin "ai/" relay on the Miku Home server
// (server/server.js started with MIKU_OLLAMA_URL). That keeps the strict CSP
// (connect-src 'self') unchanged, and the server forwards only a short allowlist to that ONE
// Ollama address. No token is needed or stored. If the CyberPower PC is asleep, off or slow,
// the caller falls back to the on-device reply.

export const DEFAULT_MODEL = "llama3.2:3b";
const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,99}$/;

export function validModel(name) { return typeof name === "string" && MODEL_RE.test(name); }

export function aiSettings(prefs = {}, config = {}) {
  const a = prefs.ai || {};
  const fallback = validModel(config.ollamaModel) ? config.ollamaModel : DEFAULT_MODEL;
  return {
    enabled: a.enabled === true,
    model: validModel(a.model) ? a.model : fallback,
  };
}

export class AiError extends Error {
  constructor(kind, message, status = 0) { super(message); this.name = "AiError"; this.kind = kind; this.status = status; }
}

// Plain, screen-reader-friendly sentences. "fallback" says what Miku did instead.
export function aiStateText(kind, { fallback = false } = {}) {
  const tail = fallback ? " Miku answered on this device instead. You can keep typing or speaking." : "";
  if (kind === "awake") return "The CyberPower PC is awake and the local AI is ready.";
  if (kind === "sleeping") return "The CyberPower PC is asleep or switched off." + tail;
  if (kind === "timeout") return "The CyberPower PC took too long to answer. It may be waking up or busy." + tail;
  if (kind === "no-relay") return "This copy of Miku Home isn't set up to reach the CyberPower PC. That needs the Miku Home server on your home network or Tailscale, started with the CyberPower PC's Ollama address." + tail;
  if (kind === "no-model") return "The CyberPower PC is awake, but it doesn't have that model yet." + tail;
  if (kind === "empty") return "The local AI sent back an empty answer." + tail;
  return "Something went wrong talking to the local AI on the CyberPower PC." + tail;
}

// Plain sentences for the wake button. Each is captioned and announced once.
export const WAKE_WINDOW_SECONDS = 90;
export function wakeStateText(kind) {
  if (kind === "checking") return "Checking whether the CyberPower PC is already awake…";
  if (kind === "sent") return "Wake signal sent. Miku will check for up to " + WAKE_WINDOW_SECONDS + " seconds. You can keep typing or speaking.";
  if (kind === "sent-unchecked") return "Wake signal sent. This server isn't set up to check the local AI, so Miku can't tell when the CyberPower PC is awake.";
  if (kind === "waiting-long") return "Still waiting for the CyberPower PC to wake up…";
  if (kind === "already-awake") return "The CyberPower PC is already awake.";
  if (kind === "already-waiting") return "Already waiting for the CyberPower PC to wake up.";
  if (kind === "no-wol") return "This copy of Miku Home isn't set up to wake the CyberPower PC. That needs the Miku Home server on your home network or Tailscale, started with the CyberPower PC's wake address.";
  if (kind === "too-soon") return "A wake signal was just sent. Wait ten seconds, then press Wake the CyberPower PC again.";
  if (kind === "gave-up") return "The CyberPower PC didn't wake within " + WAKE_WINDOW_SECONDS + " seconds. Miku keeps answering on this device. You can try again, and check that wake-on-LAN is switched on in the CyberPower PC's BIOS and network adapter settings.";
  return "Miku couldn't send the wake signal to the CyberPower PC. Miku keeps answering on this device.";
}

export function buildPrompt(text, { assistant = "Miku", name = "Bowie" } = {}) {
  return `You are ${assistant}, a kind, brief home assistant for ${name}, who is blind. Answer in one or two short sentences.\n\nUser: ${text}`;
}

export function createAiClient({ base, wolBase, fetch: doFetch = globalThis.fetch.bind(globalThis), statusTimeoutMs = 6000, answerTimeoutMs = 65000, wakeTimeoutMs = 10000 } = {}) {
  // Asks the Miku Home server to send ONE wake-on-LAN packet. The browser never sends an address:
  // the server only wakes the one machine it was started with. Throws AiError kind
  // "no-wol", "too-soon" or "wake-failed".
  async function wake() {
    let res;
    // Bounded wait: if the server never answers, fail after wakeTimeoutMs so the user can retry.
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), wakeTimeoutMs) : null;
    try {
      res = await doFetch(new URL("wake", wolBase || new URL("../wol/", base)).href, { method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", ...(ctl ? { signal: ctl.signal } : {}) });
    } catch { throw new AiError("wake-failed", "unreachable or timed out"); }
    finally { if (timer) clearTimeout(timer); }
    const proxy = res.headers?.get?.("x-miku-wol-proxy") || "";
    if (proxy === "not-configured" || res.status === 503 || res.status === 404 || res.status === 405) throw new AiError("no-wol", "wake not configured", res.status);
    if (res.status === 429) throw new AiError("too-soon", "too soon", 429);
    if (!res.ok) throw new AiError("wake-failed", "HTTP " + res.status, res.status);
    return true;
  }
  async function call(method, path, body, timeoutMs) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    let res;
    try {
      res = await doFetch(new URL(path, base).href, {
        method, signal: ctl?.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
        headers: body !== undefined ? { "Content-Type": "application/json" } : {},
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new AiError("timeout", "timed out");
      throw new AiError("sleeping", "unreachable");
    } finally { if (timer) clearTimeout(timer); }
    const proxy = res.headers?.get?.("x-miku-ai-proxy") || "";
    if (proxy === "not-configured" || res.status === 404 && path === "api/tags") throw new AiError("no-relay", "relay not configured", res.status);
    if (res.status === 504 || proxy === "timeout") throw new AiError("timeout", "relay timed out", res.status);
    if (res.status === 502 || res.status === 503 || proxy === "sleeping") throw new AiError("sleeping", "CyberPower PC asleep", res.status);
    if (res.status === 404) throw new AiError(path === "api/tags" ? "no-relay" : "no-model", "not found", 404);
    if (!res.ok) throw new AiError("http", "HTTP " + res.status, res.status);
    try { return await res.json(); } catch { throw new AiError("no-relay", "not JSON", res.status); }
  }
  return {
    wake,
    // Is the CyberPower PC awake? Returns the list of model names it has.
    async status() {
      const j = await call("GET", "api/tags", undefined, statusTimeoutMs);
      return (Array.isArray(j?.models) ? j.models : []).map((m) => String(m?.name || m?.model || "")).filter(Boolean);
    },
    async generate(text, model, promptOpts) {
      const j = await call("POST", "api/generate", { model, prompt: buildPrompt(text, promptOpts), stream: false }, answerTimeoutMs);
      const reply = String(j?.response ?? "").trim();
      if (!reply) throw new AiError("empty", "empty answer");
      return reply;
    },
  };
}
