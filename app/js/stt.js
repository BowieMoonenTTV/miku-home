// On-device speech recognition with Vosk (vosk-browser, WASM). The model is served from
// this app's own origin. No audio ever leaves the device.
// The model is stored as numbered parts (under 5 MB each) so any static host can serve it.
// scripts/split-model.mjs creates the parts and models/model.json lists them.
const MODEL_INDEX = "models/model.json";
let modelPromise = null;
let Vosk = null;

export const DEFAULT_SILENCE_SECONDS = 3;
export const ALLOWED_SILENCE_SECONDS = [0, 2, 3, 4];

/** Clamp a saved or selected silence pause (seconds) to the allowed dropdown values; 0 = off. */
export function clampSilenceSeconds(value) {
  if (value === null || value === undefined || value === "") return DEFAULT_SILENCE_SECONDS;
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_SILENCE_SECONDS;
  return ALLOWED_SILENCE_SECONDS.includes(n) ? n : DEFAULT_SILENCE_SECONDS;
}

/**
 * Pure silence monitor for hands-free auto-stop.
 * - If silenceMs <= 0, auto-stop is off.
 * - Once speech activity is seen, fires onTimeout after silenceMs of quiet.
 * - If no speech is ever heard, fires onTimeout after initialTimeoutMs (default max(silenceMs * 2, 6000)).
 */
export function createSilenceMonitor({ silenceMs = DEFAULT_SILENCE_SECONDS * 1000, initialTimeoutMs, onTimeout, now = () => Date.now() } = {}) {
  const startedAt = now();
  let lastActivity = startedAt;
  let heardSpeech = false;
  let done = false;
  const initialLimit = initialTimeoutMs ?? Math.max(silenceMs * 2, 6000);

  return {
    markActivity() {
      if (done) return;
      heardSpeech = true;
      lastActivity = now();
    },
    tick() {
      if (done || silenceMs <= 0) return false;
      const t = now();
      const elapsed = heardSpeech ? (t - lastActivity) : (t - startedAt);
      const limit = heardSpeech ? silenceMs : initialLimit;
      if (elapsed >= limit) {
        done = true;
        onTimeout && onTimeout();
        return true;
      }
      return false;
    },
    stop() { done = true; },
    get heardSpeech() { return heardSpeech; },
  };
}

/**
 * Gentle, local Web Audio API chime (pure oscillator tones, zero external assets, CSP-safe).
 * kind: "start" (ascending C5 -> E5) or "stop" (descending E5 -> A4).
 * Safe no-op if AudioContext is unavailable or blocked.
 */
export function playChime(kind) {
  try {
    const AudioCtx = globalThis.window && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    const notes = kind === "stop" ? [659.25, 440.0] : [523.25, 659.25];
    const start = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = start + i * 0.085;
      const t1 = t0 + 0.085;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.08, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t1 + 0.01);
    });
    setTimeout(() => { ctx.close().catch(() => {}); }, 350);
    return true;
  } catch {
    return false;
  }
}

async function loadVoskLib() {
  if (Vosk) return Vosk;
  await new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "vendor/vosk-browser/vosk.js";
    s.onload = resolve; s.onerror = () => reject(new Error("Could not load the speech engine"));
    document.head.append(s);
  });
  Vosk = window.Vosk;
  return Vosk;
}
export function sttSupported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly && window.AudioContext && window.isSecureContext);
}
export async function loadModel(onStatus) {
  if (!modelPromise) {
    modelPromise = (async () => {
      onStatus && onStatus("Loading the on-device speech model, about 40 MB, once.");
      const V = await loadVoskLib();
      const index = await (await fetch(MODEL_INDEX)).json();
      const parts = await Promise.all(index.parts.map(async (p) => {
        const r = await fetch("models/" + p);
        if (!r.ok) throw new Error("Speech model part missing: " + p);
        return r.blob();
      }));
      const blob = new Blob(parts, { type: "application/gzip" });
      if (blob.size !== index.size) throw new Error("Speech model download incomplete");
      const url = URL.createObjectURL(blob);
      const model = await V.createModel(url);
      onStatus && onStatus("Speech model ready.");
      return model;
    })().catch((e) => { modelPromise = null; throw e; });
  }
  return modelPromise;
}
export async function startListening({ onPartial, onFinal, onStatus, silenceMs = DEFAULT_SILENCE_SECONDS * 1000, onAutoStop } = {}) {
  const model = await loadModel(onStatus);
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  const ctx = new AudioContext();
  const rec = new model.KaldiRecognizer(ctx.sampleRate);
  let text = "";
  let stopped = false;
  let silenceTimer = null;

  const monitor = createSilenceMonitor({
    silenceMs,
    onTimeout: () => {
      if (stopped) return;
      if (onAutoStop) onAutoStop();
      else stop();
    },
  });

  rec.on("result", (m) => {
    const t = m.result && m.result.text;
    if (t) { text = (text + " " + t).trim(); monitor.markActivity(); }
  });
  rec.on("partialresult", (m) => {
    const p = m.result && m.result.partial;
    if (p) {
      monitor.markActivity();
      if (onPartial) onPartial((text + " " + p).trim());
    }
  });
  const src = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  node.onaudioprocess = (ev) => {
    try {
      rec.acceptWaveform(ev.inputBuffer);
      if (monitor.heardSpeech && silenceMs > 0) {
        const data = ev.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        if (Math.sqrt(sum / data.length) > 0.025) monitor.markActivity();
      }
    } catch { /* ignore */ }
  };
  src.connect(node); node.connect(ctx.destination);
  if (silenceMs > 0) {
    silenceTimer = setInterval(() => monitor.tick(), 200);
  }

  async function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(silenceTimer);
    monitor.stop();
    node.disconnect(); src.disconnect(); stream.getTracks().forEach((t) => t.stop());
    await new Promise((r) => setTimeout(r, 400));
    try { rec.retrieveFinalResult(); } catch { /* older builds */ }
    await new Promise((r) => setTimeout(r, 300));
    try { rec.remove(); } catch { /* ignore */ }
    await ctx.close();
    onFinal && onFinal(text.trim());
  }
  return stop;
}
