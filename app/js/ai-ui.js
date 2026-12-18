// Settings and wiring for the optional local AI on the CyberPower PC. Off by default.
// Wake, wait, sleeping and fallback states are captioned, announced once to the screen reader
// and braille live region, and spoken with Miku's voice only when screen reader mode is off.
import { createAiClient, aiSettings, aiStateText, validModel } from "./ai.js";

export function setupAi({ prefs, savePrefs, config, notify, record, onChange = () => {}, fetch: doFetch, waitNoticeMs = 1500 } = {}) {
  const $ = (id) => document.getElementById(id);
  const el = { enabled: $("ai-enabled"), model: $("ai-model"), modelError: $("ai-model-error"), save: $("ai-save"), check: $("ai-check"), status: $("ai-status") };
  const settings = () => aiSettings(prefs, config);
  const client = () => createAiClient({ base: new URL("ai/", document.baseURI).href, ...(doFetch ? { fetch: doFetch } : {}) });
  let state = "unknown"; // unknown | awake | sleeping | timeout | no-relay | no-model | error
  let lastFallbackNotice = 0;

  function render() { const s = settings(); el.enabled.checked = s.enabled; el.model.value = s.model; }
  function store(patch) { prefs.ai = { ...settings(), ...patch }; savePrefs(); onChange(); }
  const setState = (s, text) => { state = s; el.status.textContent = text; };

  el.enabled.addEventListener("change", () => {
    store({ enabled: el.enabled.checked });
    if (!el.enabled.checked) setState("unknown", "Local AI: off.");
    notify("Local AI", el.enabled.checked
      ? "Local AI on the CyberPower PC is on. Press Check the CyberPower PC to see if it is awake. If it is asleep, Miku answers on this device instead."
      : "Local AI on the CyberPower PC is off. Miku answers on this device only.");
  });

  el.save.addEventListener("click", () => {
    const m = el.model.value.trim();
    if (!validModel(m)) {
      el.modelError.textContent = "Error: That model name isn't valid. It should look like llama3.2:3b, with no spaces.";
      el.model.setAttribute("aria-invalid", "true"); el.model.focus();
      notify("Local AI", "Settings not saved. " + el.modelError.textContent, { error: true });
      return;
    }
    el.modelError.textContent = ""; el.model.removeAttribute("aria-invalid");
    store({ model: m }); render();
    notify("Local AI", "Local AI model saved: " + m + ".");
  });

  async function check() {
    setState("checking", "Local AI: checking the CyberPower PC…");
    notify("Local AI", "Checking the CyberPower PC…");
    try {
      const models = await client().status();
      const want = settings().model;
      if (models.length && !models.includes(want)) {
        setState("no-model", "Local AI: awake, but the model " + want + " is not installed.");
        notify("Local AI", aiStateText("no-model") + " Installed models: " + models.join(", ") + ".", { error: true });
        return false;
      }
      setState("awake", "Local AI: the CyberPower PC is awake.");
      notify("Local AI", aiStateText("awake"));
      return true;
    } catch (e) {
      const kind = e.kind || "error";
      record("ai", "check: " + kind);
      setState(kind, "Local AI: " + (kind === "sleeping" ? "the CyberPower PC is asleep or switched off." : kind === "no-relay" ? "not set up on this server." : kind === "timeout" ? "the CyberPower PC did not answer in time." : "couldn't check."));
      notify("Local AI", aiStateText(kind), { error: true });
      return false;
    }
  }
  el.check.addEventListener("click", check);
  render();
  if (!settings().enabled) el.status.textContent = "Local AI: off.";

  return {
    active: () => settings().enabled,
    state: () => state,
    settings, check,
    // Asks the local AI. Returns { reply } on success, or { fallback: true, note } so the
    // caller answers on this device. The fallback note is only included when the state
    // changed or a minute has passed, so repeated questions don't repeat the same notice.
    async ask(text, { assistant, name, onWaiting = () => {} } = {}) {
      // Wait state: if the CyberPower PC hasn't answered after a moment, say so once.
      const waitTimer = setTimeout(() => {
        el.status.textContent = "Local AI: waiting for the CyberPower PC…";
        onWaiting("Waiting for the CyberPower PC to answer…");
      }, waitNoticeMs);
      try {
        const reply = await client().generate(text, settings().model, { assistant, name });
        state = "awake"; el.status.textContent = "Local AI: the CyberPower PC is awake.";
        return { reply };
      } catch (e) {
        const kind = e.kind || "error";
        record("ai", "ask: " + kind);
        const changed = state !== kind || Date.now() - lastFallbackNotice > 60000;
        state = kind; lastFallbackNotice = changed ? Date.now() : lastFallbackNotice;
        el.status.textContent = "Local AI: " + (kind === "sleeping" ? "the CyberPower PC is asleep or switched off; answering on this device." : "not available; answering on this device.");
        return { fallback: true, kind, note: changed ? aiStateText(kind, { fallback: true }) : "" };
      } finally { clearTimeout(waitTimer); }
    },
  };
}
