// Settings and wiring for optional faster-whisper speech recognition on the CyberPower PC.
// Off by default. Checking, awake, listening, transcribing, sleeping, timeout and fallback
// states are captioned, announced once to the screen reader and braille live region, and
// spoken with Miku's voice only when screen reader mode is off.
import { createWhisperClient, whisperSettings, whisperStateText, validWhisperModel, validLanguage } from "./whisper.js";

export function setupWhisper({ prefs, savePrefs, notify, record, onChange = () => {}, fetch: doFetch } = {}) {
  const $ = (id) => document.getElementById(id);
  const el = {
    enabled: $("whisper-enabled"), model: $("whisper-model"), modelError: $("whisper-model-error"),
    language: $("whisper-language"), languageError: $("whisper-language-error"),
    save: $("whisper-save"), check: $("whisper-check"), status: $("whisper-status"),
  };
  const settings = () => whisperSettings(prefs);
  const client = () => createWhisperClient({ base: new URL("stt/", document.baseURI).href, ...(doFetch ? { fetch: doFetch } : {}) });
  let state = "unknown";
  let lastFallbackNotice = 0;

  function render() { const s = settings(); el.enabled.checked = s.enabled; el.model.value = s.model; el.language.value = s.language; }
  function store(patch) { prefs.whisper = { ...settings(), ...patch }; savePrefs(); onChange(); }
  const setState = (s, text) => { state = s; el.status.textContent = text; };

  el.enabled.addEventListener("change", () => {
    store({ enabled: el.enabled.checked });
    if (!el.enabled.checked) setState("unknown", "Local speech: off.");
    notify("Local speech", el.enabled.checked
      ? "Local speech recognition on the CyberPower PC is on. Press Check the CyberPower PC to see if it is awake. If it is asleep, Miku listens on this device instead."
      : "Local speech recognition on the CyberPower PC is off. Miku listens on this device only.");
  });

  el.save.addEventListener("click", () => {
    const m = el.model.value.trim();
    const lang = el.language.value.trim();
    if (!validWhisperModel(m)) {
      el.modelError.textContent = "Error: That model name isn't valid. It should look like Systran/faster-whisper-small, with no spaces. Leave it empty to use the server default.";
      el.model.setAttribute("aria-invalid", "true"); el.model.focus();
      notify("Local speech", "Settings not saved. " + el.modelError.textContent, { error: true });
      return;
    }
    if (!validLanguage(lang)) {
      el.languageError.textContent = "Error: That language isn't valid. Use a short code such as en or en-US, or leave it empty.";
      el.language.setAttribute("aria-invalid", "true"); el.language.focus();
      notify("Local speech", "Settings not saved. " + el.languageError.textContent, { error: true });
      return;
    }
    el.modelError.textContent = ""; el.model.removeAttribute("aria-invalid");
    el.languageError.textContent = ""; el.language.removeAttribute("aria-invalid");
    store({ model: m, language: lang }); render();
    notify("Local speech", "Local speech settings saved.");
  });

  async function check() {
    setState("checking", "Local speech: checking the CyberPower PC…");
    notify("Local speech", whisperStateText("checking"));
    try {
      await client().status();
      setState("awake", "Local speech: the CyberPower PC is awake.");
      notify("Local speech", whisperStateText("awake"));
      return true;
    } catch (e) {
      const kind = e.kind || "error";
      record("stt", "whisper check: " + kind);
      setState(kind, "Local speech: " + (kind === "sleeping" ? "the CyberPower PC is asleep or switched off." : kind === "no-relay" ? "not set up on this server." : kind === "timeout" ? "the CyberPower PC did not answer in time." : "couldn't check."));
      notify("Local speech", whisperStateText(kind), { error: true });
      return false;
    }
  }
  el.check.addEventListener("click", check);
  render();
  if (!settings().enabled) el.status.textContent = "Local speech: off.";

  return {
    active: () => settings().enabled,
    state: () => state,
    settings, check,
    noteListening() {
      el.status.textContent = "Local speech: listening…";
    },
    async transcribe(blob) {
      setState("transcribing", "Local speech: transcribing on the CyberPower PC…");
      notify("Local speech", whisperStateText("transcribing"));
      try {
        const s = settings();
        const text = await client().transcribe(blob, { model: s.model, language: s.language });
        state = "awake"; el.status.textContent = "Local speech: the CyberPower PC is awake.";
        return { text };
      } catch (e) {
        const kind = e.kind || "error";
        record("stt", "whisper transcribe: " + kind);
        const changed = state !== kind || Date.now() - lastFallbackNotice > 60000;
        state = kind; lastFallbackNotice = changed ? Date.now() : lastFallbackNotice;
        el.status.textContent = "Local speech: " + (kind === "sleeping" ? "the CyberPower PC is asleep or switched off; listening on this device." : "not available; listening on this device.");
        return { fallback: true, kind, note: changed ? whisperStateText(kind, { fallback: true }) : whisperStateText(kind, { fallback: true }) };
      }
    },
  };
}
