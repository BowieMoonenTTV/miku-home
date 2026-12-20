import { config } from "./config.js";
import { localReply, welcomeGreeting } from "./replies.js";
import { speak, stopSpeaking, whenVoicesReady, localVoices, pickVoice, clampRate, engineName, unlockSpeech, onVoicesChanged } from "./tts.js";
import { sttSupported, startListening, clampSilenceSeconds, playChime } from "./stt.js";
import { setupFirstRun, firstRunNeeded } from "./first-run.js";
import { installLocalCrashLog, logAsText, clearLog, record } from "./crash.js";
import { setupHa } from "./ha-ui.js";
import { setupAi } from "./ai-ui.js";
import { setupWhisper } from "./whisper-ui.js";
import { setupSpeechConfirm } from "./speech-confirm.js";
import { recorderSupported, startRecording, whisperStateText } from "./whisper.js";
import { vibrateMorse, vibrateAlert, stopMorseVibration, vibrationSupported, clampMorseSpeed, textToMorse, UNSUPPORTED_NOTE } from "./morse.js";
import { setupAlsHelper } from "./als-helper.js";

installLocalCrashLog();
const $ = (id) => document.getElementById(id);
const els = {
  mode: $("mode-status"), speak: $("speak-btn"), speakState: document.querySelector(".speak-state"), input: $("text-input"), send: $("send-btn"),
  log: $("caption-log"), repeat: $("repeat-btn"), clear: $("clear-btn"), voice: $("voice-select"), silence: $("silence-select"), rate: $("rate-input"),
  rateOut: $("rate-value"), speakToggle: $("speak-toggle"), srToggle: $("sr-toggle"), replyLive: $("reply-live"), avatarToggle: $("avatar-toggle"), stage: $("avatar-stage"),
  axe: $("axe-btn"), axeOut: $("axe-result"), sttStatus: $("stt-status"), crashView: $("crash-view"), crashText: $("crash-text"),
  crashCopy: $("crash-copy"), crashExport: $("crash-export"), crashClear: $("crash-clear"), avatarState: $("avatar-state"),
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastReply = "";
let stopRec = null;
let avatar = null;
let ha = null;
let ai = null;
let whisper = null;
let confirmSpeech = null;
let greeted = false;
let listenMode = "device"; // device | whisper
let speechBusy = false; // true while a recording is being transcribed or otherwise processed
let speechSession = 0;

const prefs = JSON.parse(localStorage.getItem("miku.prefs") || "{}");
function savePrefs() { localStorage.setItem("miku.prefs", JSON.stringify(prefs)); }

function addCaption(who, text) {
  const li = document.createElement("li");
  const w = document.createElement("span"); w.className = "who"; w.textContent = who + ": ";
  const t = document.createElement("span"); t.textContent = text;
  const time = document.createElement("time"); const now = new Date(); time.dateTime = now.toISOString();
  time.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  li.append(w, t, time); els.log.append(li);
  els.log.scrollTop = els.log.scrollHeight;
}

async function getReply(text) {
  // Optional local AI on the CyberPower PC (off by default). If it is asleep, off or slow,
  // Miku falls back to the on-device reply below, with a caption that says so.
  if (ai && ai.active()) {
    const r = await ai.ask(text, { assistant: config.assistantName, name: config.userName, onWaiting: (m) => notify("Local AI", m) });
    if (r.reply) return { reply: r.reply, note: "" };
    return { reply: localReply(text, { name: config.userName, assistant: config.assistantName }), note: r.note };
  }
  if (config.ollamaUrl) {
    try {
      const r = await fetch(new URL("/api/generate", config.ollamaUrl), { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: config.ollamaModel, prompt: `You are ${config.assistantName}, a kind, brief home assistant for ${config.userName}, who is blind. Answer in one or two short sentences.\n\nUser: ${text}`, stream: false }) });
      if (r.ok) { const j = await r.json(); if (j.response) return { reply: j.response.trim(), note: "" }; }
    } catch (e) { record("ollama", e.message); }
  }
  return { reply: localReply(text, { name: config.userName, assistant: config.assistantName }), note: "" };
}

// Avatar state, shown as plain visible text next to the (aria-hidden) avatar. It is not a
// live region, so screen readers are not interrupted; captions carry the real content.
const AVATAR_TEXT = { idle: "Avatar: resting.", listening: "Avatar: listening.", thinking: "Avatar: thinking.", speaking: "Avatar: talking." };
let avatarTimer = null;
function avatarState(s) {
  clearTimeout(avatarTimer);
  if (avatar) avatar.setState(s);
  if (els.avatarState && !els.avatarState.hidden) els.avatarState.textContent = AVATAR_TEXT[s] || AVATAR_TEXT.idle;
}
const isGreeting = (t) => /^\s*(say\s+)?(hi|hello|hey|good (morning|afternoon|evening))\b/i.test(t);

async function handle(text) {
  text = String(text || "").trim();
  if (!text) return;
  addCaption(config.userName, text);
  // Typed or spoken "wake the cyberpower pc": same Wake-on-LAN opt-in as the button.
  if (ai && ai.isWakeCommand && ai.isWakeCommand(text)) {
    await ai.wake();
    avatarState("idle");
    return;
  }
  avatarState("thinking");
  if (ha && ha.active()) {
    // Home Assistant is on: its Assist pipeline answers. Errors are captioned, announced and
    // spoken; Miku does not silently switch to another brain.
    let d;
    try { d = await ha.converse(text); } catch (e) { ha.log("converse", e); avatarState("idle"); notify("Home Assistant", ha.errorText(e), { error: true }); return; }
    if (avatar && isGreeting(text)) avatar.gesture("wave");
    const out = ha.output();
    if (out === "speaker") {
      // Plays on the home speaker instead of this device; the result is confirmed either way.
      const s = await ha.replyOnSpeaker(d.reply);
      respond(d.reply, { note: [d.note, s.note].filter(Boolean).join(" "), deviceVoice: false });
    } else respond(d.reply, { note: d.note, play: out === "piper" ? ha.playPiper : null });
    return;
  }
  const { reply, note } = await getReply(text);
  if (avatar && isGreeting(text)) avatar.gesture("wave");
  respond(reply, { note, noteWho: "Local AI" });
}

// Status and confirmation lines (for example from Home Assistant): captioned, announced once to
// the screen reader and braille, and spoken with Miku's voice when that is on.
function notify(who, text, { error = false } = {}) {
  addCaption(who, text);
  announce(who + ": " + text);
  if (els.speakToggle.checked && !els.srToggle.checked) speak(text, { voiceURI: prefs.voice, rate: clampRate(prefs.rate), onError: (err) => record("tts", (err && (err.error || err.message)) || "speech failed") });
  if (error) { els.sttStatus.textContent = text; hapticAlert("error"); }
}

// Screen reader and braille announcement for replies. The visible caption log is NOT a live
// region, so every reply is announced here, exactly once, whether or not Miku's own voice is
// speaking it. Braille displays only get what the screen reader is given, so skipping this
// while Miku talks would leave braille users with nothing (BUG-01).
let liveTimer = null, liveSetTimer = null;
function announce(text) {
  clearTimeout(liveTimer); clearTimeout(liveSetTimer);
  els.replyLive.textContent = "";
  // Re-set after a short delay so a repeated, identical reply is still announced.
  // setTimeout, not requestAnimationFrame: animation frames pause in background or hidden windows.
  liveSetTimer = setTimeout(() => { els.replyLive.textContent = text; }, 100);
  // Clear afterwards so the hidden copy does not show up twice when browsing the page.
  liveTimer = setTimeout(() => { els.replyLive.textContent = ""; }, 7000);
}

// The ONE place Miku speaks. Every reply (typed, spoken, repeated) uses the same saved
// speed and the same voice, so the speaking speed is the same everywhere in the app.
function respond(reply, { note = "", play = null, deviceVoice = true, noteWho = "Home Assistant", prefixAnnouncement = "", skipAnnounce = false } = {}) {
  lastReply = reply;
  addCaption(config.assistantName, reply);
  // A Home Assistant confirmation ("Done: Kitchen light.") is its own caption line and is part
  // of the same single announcement, so the screen reader hears both, once.
  if (note) addCaption(noteWho, note);
  outputAlerts(reply);
  // Always, and only once per reply: this is what reaches the screen reader and braille.
  if (!skipAnnounce) {
    const body = config.assistantName + ": " + reply + (note ? " " + noteWho + ": " + note : "");
    announce(prefixAnnouncement ? prefixAnnouncement + " " + body : body);
  }
  const rate = clampRate(prefs.rate);
  if (avatar) avatar.setRate(rate);
  const appVoice = deviceVoice && els.speakToggle.checked && !els.srToggle.checked && (play || speak)(reply, {
    voiceURI: prefs.voice, rate,
    onStart: () => avatarState("speaking"),
    onBoundary: (e) => { if (avatar && e.name === "word") avatar.sayWord(reply.substr(e.charIndex, e.charLength || reply.slice(e.charIndex).search(/\s|$/))); },
    onEnd: () => avatarState("idle"),
    onError: (err) => { avatarState("idle"); record("tts", (err && (err.error || err.message)) || "speech failed"); els.sttStatus.textContent = "Miku's voice failed on this device; captions still work."; },
  });
  if (appVoice) { avatarState("speaking"); return; }
  // No app voice (screen reader mode, voice off, or no on-device voice): the avatar still
  // "talks" for about as long as the reply takes to read, then rests.
  avatarState("speaking");
  const words = reply.split(/\s+/).filter(Boolean).length;
  avatarTimer = setTimeout(() => avatarState("idle"), Math.min(8000, 600 + words * 330 / rate));
}

function showLaunchGreeting({ speakAloud = false, prefixAnnouncement = "", skipAnnounce = false } = {}) {
  if (greeted) return;
  greeted = true;
  const greeting = welcomeGreeting({ assistant: config.assistantName });
  respond(greeting, { deviceVoice: speakAloud, prefixAnnouncement, skipAnnounce });
}

function setListening(on) {
  els.speak.setAttribute("aria-pressed", on ? "true" : "false");
  // The accessible name stays "Speak"; state is exposed only through aria-pressed.
  els.speakState.textContent = on ? "Listening, press again to stop" : "";
  avatarState(on ? "listening" : "idle");
}

function afterSpeech(t) {
  const text = String(t || "").trim();
  els.sttStatus.textContent = text ? "Heard you." : "I didn't hear anything. You can type instead.";
  if (!text) return;
  if (confirmSpeech && confirmSpeech.offer(text)) return;
  handle(text);
}

async function startOnDeviceListening() {
  if (!sttSupported()) { els.sttStatus.textContent = "Voice input isn't available in this browser or page. Please type instead."; hapticAlert("error"); els.input.focus(); return; }
  const silenceSec = clampSilenceSeconds(prefs.silenceSeconds);
  listenMode = "device";
  setListening(true);
  stopRec = await startListening({
    silenceMs: silenceSec * 1000,
    onAutoStop: () => { stopListening({ auto: true }); },
    onStatus: (m) => { els.sttStatus.textContent = m; },
    onPartial: () => { els.sttStatus.textContent = "Listening…"; },
    onFinal: (t) => { afterSpeech(t); },
  });
  playChime("start");
  hapticAlert("listening");
  els.sttStatus.textContent = silenceSec > 0
    ? `Listening. Press Speak again to stop, or pause for ${silenceSec} seconds.`
    : "Listening. Press Speak again when you're done.";
}

async function startWhisperListening() {
  const silenceSec = clampSilenceSeconds(prefs.silenceSeconds);
  listenMode = "whisper";
  setListening(true);
  whisper.noteListening();
  const stopRecFn = await startRecording({
    silenceMs: silenceSec * 1000,
    onAutoStop: () => { stopListening({ auto: true }); },
    onStatus: (m) => { els.sttStatus.textContent = m; },
  });
  stopRec = stopRecFn;
  playChime("start");
  hapticAlert("listening");
  els.sttStatus.textContent = silenceSec > 0
    ? `Listening. Press Speak again to stop, or pause for ${silenceSec} seconds.`
    : "Listening. Press Speak again when you're done.";
}

async function stopListening({ auto = false } = {}) {
  if (!stopRec || speechBusy) return;
  const s = stopRec;
  const session = speechSession;
  stopRec = null;
  speechBusy = true;
  setListening(false);
  playChime("stop");
  els.sttStatus.textContent = auto ? "Paused after silence. Processing what you said…" : "Processing what you said…";
  try {
    if (listenMode === "whisper") {
      const blob = await s();
      if (session !== speechSession) return;
      if (!blob || blob.size < 32) { afterSpeech(""); return; }
      // Consent can change while recording: never upload after faster-whisper is turned off.
      if (!whisper || !whisper.active()) {
        notify("Local speech", "Local speech recognition on the CyberPower PC is off. The recording was not sent. Speak again to listen on this device, or type instead.");
        return;
      }
      const result = await whisper.transcribe(blob);
      if (session !== speechSession) return;
      if (result.fallback) {
        notify("Local speech", result.note, { error: true });
        try { await startOnDeviceListening(); }
        catch (e) {
          stopRec = null; setListening(false); record("stt", e.message); hapticAlert("error");
          els.sttStatus.textContent = whisperStateText(result.kind, { fallback: true }) + " Please type instead.";
          els.input.focus();
        }
        return;
      }
      afterSpeech(result.text);
      return;
    }
    await s();
  } finally {
    if (session === speechSession) speechBusy = false;
  }
}

async function toggleListening() {
  unlockSpeech();
  if (speechBusy) {
    els.sttStatus.textContent = "Still processing what you said. Please wait, then speak or type.";
    return;
  }
  if (stopRec) { await stopListening({ auto: false }); return; }
  if (confirmSpeech) confirmSpeech.hide();
  stopSpeaking();
  speechSession += 1;
  try {
    if (whisper && whisper.active() && recorderSupported()) await startWhisperListening();
    else await startOnDeviceListening();
  } catch (e) {
    stopRec = null; setListening(false); record("stt", e.message); hapticAlert("error");
    els.sttStatus.textContent = "Voice input couldn't start (" + (e.name === "NotAllowedError" ? "microphone permission was denied" : e.message) + "). Please type instead.";
    els.input.focus();
  }
}

function sendTyped() { unlockSpeech(); if (confirmSpeech) confirmSpeech.hide(); const v = els.input.value; els.input.value = ""; handle(v); }

els.speak.addEventListener("click", toggleListening);
els.send.addEventListener("click", sendTyped);
els.input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); sendTyped(); } });
els.repeat.addEventListener("click", () => { unlockSpeech(); if (lastReply) respond(lastReply); else els.sttStatus.textContent = "There's no reply to repeat yet."; });
els.clear.addEventListener("click", () => { els.log.textContent = ""; els.sttStatus.textContent = "Captions cleared."; });
// One speaking-speed setting, saved on this device, applied to every utterance.
prefs.rate = clampRate(prefs.rate);
els.rate.value = String(prefs.rate); els.rateOut.textContent = prefs.rate.toFixed(1) + " times";
els.rate.addEventListener("input", () => { prefs.rate = clampRate(els.rate.value); els.rateOut.textContent = prefs.rate.toFixed(1) + " times"; savePrefs(); });
// Auto-stop silence pause setting (default 3 seconds, generous for speech impediments).
prefs.silenceSeconds = clampSilenceSeconds(prefs.silenceSeconds);
if (els.silence) {
  els.silence.value = String(prefs.silenceSeconds);
  els.silence.addEventListener("change", () => {
    prefs.silenceSeconds = clampSilenceSeconds(els.silence.value);
    els.silence.value = String(prefs.silenceSeconds);
    savePrefs();
  });
}
// A web page cannot detect a screen reader, and guessing would silence Miku's voice for people
// who do not use one. So screen reader mode starts on only when the page address says so
// (for example a shortcut or bookmark ending in ?screenreader=1), and never over a choice the
// user has already saved. The default is not saved; turning Miku's voice on saves that choice.
const savedVoiceChoice = prefs.sr !== undefined || prefs.speak !== undefined;
const srAddress = new URLSearchParams(location.search).get("screenreader");
els.srToggle.checked = prefs.sr === true || (!savedVoiceChoice && (srAddress === "1" || srAddress === "true"));
els.speakToggle.checked = prefs.speak !== false && !els.srToggle.checked;
els.speakToggle.addEventListener("change", () => {
  unlockSpeech();
  prefs.speak = els.speakToggle.checked;
  if (els.speakToggle.checked && els.srToggle.checked) { els.srToggle.checked = false; prefs.sr = false; }
  savePrefs();
});
els.srToggle.addEventListener("change", () => {
  prefs.sr = els.srToggle.checked;
  if (els.srToggle.checked) { stopSpeaking(); els.speakToggle.checked = false; prefs.speak = false; }
  savePrefs();
  els.sttStatus.textContent = els.srToggle.checked ? "Your screen reader will read replies. Miku's voice is off." : "Your screen reader will no longer read replies.";
});
els.voice.addEventListener("change", () => { prefs.voice = els.voice.value; savePrefs(); });

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { stopSpeaking(); stopMorseVibration(); if (ha) ha.stopAudio(); avatarState("idle"); if (stopRec) stopListening({ auto: false }); return; }
  if (!(e.altKey && e.shiftKey)) return;
  const k = e.code;
  if (k === "KeyS") { e.preventDefault(); toggleListening(); }
  else if (k === "KeyT") { e.preventDefault(); els.input.focus(); }
  else if (k === "KeyL") { e.preventDefault(); $("captions-heading").focus(); }
  else if (k === "KeyR") { e.preventDefault(); els.repeat.click(); }
});

// Avatar is opt-in and decorative. Reduced motion no longer switches it off (that left it
// unchecked on every load); it gets calm, still poses instead of animation.
els.avatarToggle.checked = !!prefs.avatar;
function showAvatarUi(on) { els.stage.hidden = !on; els.avatarState.hidden = !on; if (on) els.avatarState.textContent = AVATAR_TEXT[avatar ? avatar.state : "idle"]; }
showAvatarUi(els.avatarToggle.checked);
let avatarLoading = null;
async function ensureAvatar() {
  if (avatar || !els.avatarToggle.checked) return;
  if (avatarLoading) return avatarLoading;
  avatarLoading = (async () => {
    try {
      const m = await import("./avatar.js");
      avatar = await m.createAvatar(els.stage, { vrmPath: config.vrmPath, reducedMotion });
      avatar.setRate(clampRate(prefs.rate));
      avatar.gesture("wave"); // hello
    } catch (e) {
      record("avatar", e.message); els.stage.hidden = true;
      els.avatarState.hidden = false; els.avatarState.textContent = "The avatar couldn't start on this device. Everything else works; captions are unchanged.";
    } finally { avatarLoading = null; }
  })();
  return avatarLoading;
}
els.avatarToggle.addEventListener("change", () => { prefs.avatar = els.avatarToggle.checked; savePrefs(); showAvatarUi(els.avatarToggle.checked); ensureAvatar(); });
ensureAvatar();


// ---- Opt-in haptic output (Morse code replies, status alerts) and visual reply alert ----
const hx = {
  morse: $("morse-toggle"), speed: $("morse-speed"), test: $("morse-test"), stop: $("morse-stop"),
  status: $("morse-status"), support: $("morse-support"), alerts: $("haptic-alerts-toggle"),
  visual: $("visual-alert-toggle"), banner: $("visual-alert"), bannerText: $("visual-alert-text"),
};
let morseActiveTimer = null;
function setMorseActive(duration) {
  clearTimeout(morseActiveTimer);
  hx.stop.hidden = false;
  morseActiveTimer = setTimeout(() => { hx.stop.hidden = true; }, duration + 300);
}
function hapticAlert(kind) {
  if (prefs.hapticAlerts !== true) return;
  vibrateAlert(kind);
}
function outputAlerts(reply) {
  if (prefs.hapticAlerts === true) vibrateAlert("reply");
  if (prefs.morse === true) {
    // When both are on, the short reply-ready alert plays first, then the Morse reply.
    const start = () => {
      const r = vibrateMorse(reply, { speed: prefs.morseSpeed });
      if (r.ok) setMorseActive(r.duration);
    };
    if (prefs.hapticAlerts === true && vibrationSupported()) setTimeout(start, 260); else start();
  }
  if (prefs.visualAlert === true) {
    hx.bannerText.textContent = reply;
    hx.banner.hidden = false;
  }
}
prefs.morseSpeed = clampMorseSpeed(prefs.morseSpeed);
hx.speed.value = prefs.morseSpeed;
hx.morse.checked = prefs.morse === true;
hx.alerts.checked = prefs.hapticAlerts === true;
hx.visual.checked = prefs.visualAlert === true;
if (!vibrationSupported()) {
  hx.support.hidden = false;
  if (hx.morse.checked || hx.alerts.checked) hx.status.textContent = UNSUPPORTED_NOTE;
}
hx.morse.addEventListener("change", () => {
  prefs.morse = hx.morse.checked; savePrefs();
  if (!hx.morse.checked) { stopMorseVibration(); clearTimeout(morseActiveTimer); hx.stop.hidden = true; }
  hx.status.textContent = !vibrationSupported() && hx.morse.checked ? UNSUPPORTED_NOTE
    : (hx.morse.checked ? "Morse code vibration for replies is on." : "Morse code vibration for replies is off.");
});
hx.speed.addEventListener("change", () => { prefs.morseSpeed = clampMorseSpeed(hx.speed.value); hx.speed.value = prefs.morseSpeed; savePrefs(); });
hx.alerts.addEventListener("change", () => {
  prefs.hapticAlerts = hx.alerts.checked; savePrefs();
  hx.status.textContent = !vibrationSupported() && hx.alerts.checked ? UNSUPPORTED_NOTE
    : (hx.alerts.checked ? "Vibration for status alerts is on." : "Vibration for status alerts is off.");
  if (hx.alerts.checked) hapticAlert("listening");
});
hx.visual.addEventListener("change", () => {
  prefs.visualAlert = hx.visual.checked; savePrefs();
  if (!hx.visual.checked) hx.banner.hidden = true;
});
hx.test.addEventListener("click", () => {
  if (!vibrationSupported()) { hx.status.textContent = UNSUPPORTED_NOTE; return; }
  const r = vibrateMorse("HI", { speed: prefs.morseSpeed });
  if (r.ok) { setMorseActive(r.duration); hx.status.textContent = `Test vibration sent: HI in Morse code (${textToMorse("HI")}).`; }
  else hx.status.textContent = "This device did not start the vibration. Captions and voice still work.";
});
hx.stop.addEventListener("click", () => {
  stopMorseVibration();
  clearTimeout(morseActiveTimer);
  hx.stop.hidden = true;
  hx.status.textContent = "Vibration stopped.";
});

// ---- Opt-in ALS / Motor & Switch Access Helper ----
// "Speak phrase aloud" captions the phrase, announces it once and speaks it with the
// device voice (unless Miku's voice is off or screen reader mode is on).
function speakPhraseAloud(phrase) {
  let text = phrase;
  if (phrase === "Repeat that") text = lastReply || "There is no reply to repeat yet.";
  addCaption("Phrase", text);
  announce("Phrase: " + text);
  if (els.speakToggle.checked && !els.srToggle.checked) speak(text, { voiceURI: prefs.voice, rate: clampRate(prefs.rate), onError: (err) => record("tts", (err && (err.error || err.message)) || "speech failed") });
}
setupAlsHelper({
  prefs, savePrefs, unlock: unlockSpeech,
  speakPhrase: speakPhraseAloud,
  askMiku: (phrase) => handle(phrase),
  repeatLast: () => {
    if (lastReply) { respond(lastReply); return; }
    addCaption(config.assistantName, "There's no reply to repeat yet.");
    announce("There's no reply to repeat yet.");
  },
});
// Local crash log
function refreshCrash() { els.crashText.value = logAsText(); }
els.crashView.addEventListener("toggle", refreshCrash);
els.crashCopy.addEventListener("click", async () => { refreshCrash(); try { await navigator.clipboard.writeText(els.crashText.value); els.sttStatus.textContent = "Error log copied."; } catch { els.crashText.select(); els.sttStatus.textContent = "Select-all done; copy with Control C."; } });
els.crashExport.addEventListener("click", () => { refreshCrash(); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([els.crashText.value], { type: "text/plain" })); a.download = "miku-home-error-log.txt"; a.click(); URL.revokeObjectURL(a.href); });
els.crashClear.addEventListener("click", () => { clearLog(); refreshCrash(); els.sttStatus.textContent = "Error log cleared."; });

// Optional Home Assistant add-on (off by default; token stored only on this device)
ha = setupHa({ prefs, savePrefs, config, notify, record, onChange: () => detectMode() });

// Optional local AI on the CyberPower PC (off by default; reached only through the local relay)
ai = setupAi({ prefs, savePrefs, config, notify, record, onChange: () => detectMode() });

// Optional faster-whisper on the CyberPower PC (off by default; reached only through the local relay)
whisper = setupWhisper({ prefs, savePrefs, notify, record, onChange: () => detectMode() });

// Opt-in confirm-and-retry after speech (off by default)
confirmSpeech = setupSpeechConfirm({
  prefs, savePrefs, notify,
  onSend: (t) => handle(t),
  onRetry: () => { toggleListening(); },
  input: els.input,
});

// In-app accessibility check (vendored axe-core, runs locally)
els.axe.addEventListener("click", async () => {
  els.axeOut.textContent = "Checking…";
  if (!window.axe) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/axe-core/axe.min.js"; s.onload = res; s.onerror = rej; document.head.append(s); });
  const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] });
  els.axeOut.textContent = r.violations.length ? `${r.violations.length} issue types found: ${r.violations.map((v) => v.id).join(", ")}` : `No automatic accessibility issues found (${r.passes.length} checks passed).`;
});

function renderVoiceAndMode(voices) {
  const parts = [];
  if (ha && ha.active()) parts.push(ha.label());
  if (ai && ai.active()) parts.push("Local AI (CyberPower PC)");
  else if (config.ollamaUrl) parts.push("Ollama brain");
  if (whisper && whisper.active()) parts.push("Local speech (CyberPower PC)");
  const engine = engineName();
  els.voice.textContent = "";
  if (!voices.length) {
    const label = engine === "none" ? "No on-device voice found: captions only" : "Device default voice";
    els.voice.add(new Option(label, ""));
  } else {
    // Pin one voice once voices have loaded, so every reply uses the same voice (and so the
    // same natural speed) instead of whichever voice happened to load first.
    const chosen = pickVoice(voices, prefs.voice);
    if (chosen && chosen.voiceURI !== prefs.voice) { prefs.voice = chosen.voiceURI; savePrefs(); }
    const sorted = [...voices].sort((a, b) => String(a.name).localeCompare(String(b.name)));
    for (const v of sorted) {
      const o = new Option(`${v.name} (${v.lang})`, v.voiceURI);
      if (chosen && v.voiceURI === chosen.voiceURI) o.selected = true;
      els.voice.add(o);
    }
  }
  const spokenText = voices.length
    ? "Spoken replies: on-device voice"
    : (engine === "none" ? "Spoken replies: off, no on-device voice found, captions only" : "Spoken replies: device default voice");
  const listen = (whisper && whisper.active() && recorderSupported())
    ? "Listening: faster-whisper on the CyberPower PC, with on-device fallback"
    : (sttSupported() ? "Listening: on this device" : "Listening: not available here, type instead");
  els.mode.textContent = `Mode: ${parts.length ? parts.join(" + ") : "Standalone"}. ${spokenText}. ${listen}.`;
}

async function detectMode() {
  const voices = await whenVoicesReady();
  renderVoiceAndMode(voices);
}
detectMode();
onVoicesChanged((voices) => { renderVoiceAndMode(voices); });

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch((e) => record("sw", e.message));
}
window.__miku = { handle, afterSpeech, localVoices, engineName, playChime, get avatar() { return avatar; }, get prefs() { return { ...prefs }; } };

// One-time first-run question: "Do you use a screen reader?" Only when nothing is saved,
// and not when the address says ?screenreader=1 (that default is used, but never saved).
{
  const firstRun = setupFirstRun({
    dialog: $("sr-ask"), yesButton: $("sr-ask-yes"), noButton: $("sr-ask-no"), laterButton: $("sr-ask-later"),
    prefs, savePrefs,
    // The page's live region sits behind the modal (inert), so the question uses its own
    // polite live region inside the dialog. After it closes, the page's live region is used.
    announce: (text) => { if ($("sr-ask").open) { const el = $("sr-ask-live"); el.textContent = ""; setTimeout(() => { el.textContent = text; }, 100); } else announce(text); },
    onAnswer: (a, _choice, confirmation) => {
      els.srToggle.checked = prefs.sr === true;
      els.speakToggle.checked = prefs.speak !== false && !els.srToggle.checked;
      if (a === "no") unlockSpeech();
      showLaunchGreeting({ speakAloud: a === "no", prefixAnnouncement: confirmation });
      return true;
    },
    onDecideLater: () => {
      showLaunchGreeting({ speakAloud: false, skipAnnounce: true });
    },
  });
  if (firstRunNeeded(prefs, location.search)) {
    // Let the page and its screen reader settle first, then move focus into the dialog.
    setTimeout(() => { if (firstRunNeeded(prefs, location.search)) firstRun.open(); }, 300);
  } else {
    showLaunchGreeting({ speakAloud: false });
  }
}
