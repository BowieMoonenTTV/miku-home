// Optional faster-whisper client for speech recognition on the CyberPower PC. OFF by default;
// used only after the owner turns it on in Settings. Pure and dependency-free so it can be
// unit-tested with a mocked fetch.
//
// The browser only ever talks to the same-origin "stt/" relay on the Miku Home server
// (server/server.js started with MIKU_WHISPER_URL). That keeps the strict CSP
// (connect-src 'self') unchanged. Audio is recorded on this device and posted to that relay
// only. If the CyberPower PC is asleep, off, slow or not set up, the caller falls back to
// on-device speech recognition or typing. Audio and transcripts are never stored.

import { createSilenceMonitor, DEFAULT_SILENCE_SECONDS } from "./stt.js";

export const DEFAULT_WHISPER_MODEL = "Systran/faster-whisper-small";
const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,99}$/;
const LANG_RE = /^[a-z]{2}(-[A-Za-z]{2})?$/;

export function validWhisperModel(name) { return name === "" || (typeof name === "string" && MODEL_RE.test(name)); }
export function validLanguage(lang) { return lang === "" || (typeof lang === "string" && LANG_RE.test(lang)); }

export function whisperSettings(prefs = {}) {
  const w = prefs.whisper || {};
  const model = w.model === "" ? "" : (validWhisperModel(w.model) && w.model ? w.model : DEFAULT_WHISPER_MODEL);
  return {
    enabled: w.enabled === true,
    model,
    language: validLanguage(w.language) ? (w.language || "") : "",
  };
}

export function confirmSpeechEnabled(prefs = {}) { return prefs.confirmSpeech === true; }

export function confirmHeardText(text) {
  return "Miku heard: " + String(text || "").trim() + ". Send, Edit, Try again, or Cancel. There is no time limit.";
}

export class WhisperError extends Error {
  constructor(kind, message, status = 0) { super(message); this.name = "WhisperError"; this.kind = kind; this.status = status; }
}

export function whisperStateText(kind, { fallback = false } = {}) {
  const tail = fallback ? " Miku will listen on this device instead. You can also type." : "";
  if (kind === "checking") return "Checking the CyberPower PC for speech recognition…";
  if (kind === "awake") return "The CyberPower PC is awake and faster-whisper is ready.";
  if (kind === "listening") return "Listening. Recording on this device for the CyberPower PC.";
  if (kind === "transcribing") return "Transcribing what you said on the CyberPower PC…";
  if (kind === "sleeping") return "The CyberPower PC is asleep or switched off." + tail;
  if (kind === "timeout") return "The CyberPower PC took too long to transcribe. It may be waking up or busy." + tail;
  if (kind === "no-relay") return "This copy of Miku Home isn't set up to reach faster-whisper on the CyberPower PC. That needs the Miku Home server on your home network or Tailscale, started with the CyberPower PC's speech address." + tail;
  if (kind === "empty") return "The CyberPower PC sent back an empty transcript. You can try again or type instead.";
  return "Something went wrong talking to faster-whisper on the CyberPower PC." + tail;
}

export function recorderSupported() {
  return !!(typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia
    && typeof MediaRecorder !== "undefined" && typeof window !== "undefined" && window.isSecureContext);
}

function pickMime() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return "";
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

export async function startRecording({ silenceMs = DEFAULT_SILENCE_SECONDS * 1000, onAutoStop, onStatus } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  const mime = pickMime();
  const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.start(250);
  onStatus && onStatus(whisperStateText("listening"));

  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  src.connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let stopped = false;
  let silenceTimer = null;
  const monitor = createSilenceMonitor({
    silenceMs,
    onTimeout: () => { if (!stopped && onAutoStop) onAutoStop(); },
  });
  if (silenceMs > 0) {
    silenceTimer = setInterval(() => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
      if (Math.sqrt(sum / data.length) > 0.025) monitor.markActivity();
      monitor.tick();
    }, 200);
  }

  async function stop() {
    if (stopped) return new Blob(chunks, { type: rec.mimeType || "audio/webm" });
    stopped = true;
    clearInterval(silenceTimer);
    monitor.stop();
    const blob = await new Promise((resolve) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      try { rec.stop(); } catch { resolve(new Blob(chunks, { type: rec.mimeType || "audio/webm" })); }
    });
    src.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    await ctx.close().catch(() => {});
    return blob;
  }
  return stop;
}

export function createWhisperClient({ base, fetch: doFetch = globalThis.fetch.bind(globalThis), statusTimeoutMs = 6000, transcribeTimeoutMs = 35000 } = {}) {
  async function call(method, path, { body, headers, timeoutMs } = {}) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    let res;
    try {
      res = await doFetch(new URL(path, base).href, {
        method, signal: ctl?.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
        headers: headers || {}, body,
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new WhisperError("timeout", "timed out");
      throw new WhisperError("sleeping", "unreachable");
    } finally { if (timer) clearTimeout(timer); }
    const proxy = res.headers?.get?.("x-miku-stt-proxy") || "";
    if (proxy === "not-configured" || (res.status === 404 && (path === "health" || path === "v1/models"))) throw new WhisperError("no-relay", "relay not configured", res.status);
    if (res.status === 504 || proxy === "timeout") throw new WhisperError("timeout", "relay timed out", res.status);
    if (res.status === 502 || res.status === 503 || proxy === "sleeping") throw new WhisperError("sleeping", "CyberPower PC asleep", res.status);
    if (res.status === 404) throw new WhisperError(path === "health" || path === "v1/models" ? "no-relay" : "http", "not found", 404);
    if (!res.ok) throw new WhisperError("http", "HTTP " + res.status, res.status);
    return res;
  }

  return {
    async status() {
      let healthOk = false;
      try {
        const h = await call("GET", "health", { timeoutMs: statusTimeoutMs });
        healthOk = h.ok;
      } catch (e) {
        if (e.kind === "no-relay" || e.kind === "http") { /* try models below */ }
        else throw e;
      }
      let models = [];
      try {
        const m = await call("GET", "v1/models", { timeoutMs: statusTimeoutMs });
        const j = await m.json().catch(() => ({}));
        models = (Array.isArray(j?.data) ? j.data : []).map((x) => String(x?.id || "")).filter(Boolean);
      } catch (e) {
        if (!healthOk) throw e;
      }
      if (!healthOk && !models.length) throw new WhisperError("no-relay", "not ready");
      return { ok: true, models };
    },
    async transcribe(blob, { model = "", language = "" } = {}) {
      const fd = new FormData();
      const name = (blob && blob.type && /ogg/.test(blob.type)) ? "clip.ogg" : (blob && blob.type && /mp4/.test(blob.type)) ? "clip.mp4" : "clip.webm";
      fd.append("file", blob, name);
      if (model) fd.append("model", model);
      if (language) fd.append("language", language);
      const res = await call("POST", "v1/audio/transcriptions", { body: fd, timeoutMs: transcribeTimeoutMs });
      let j;
      try { j = await res.json(); } catch { throw new WhisperError("no-relay", "not JSON", res.status); }
      const text = String(j?.text ?? "").trim();
      if (!text) throw new WhisperError("empty", "empty transcript");
      return text;
    },
  };
}
