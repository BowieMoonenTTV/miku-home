// Settings and wiring for the optional local AI on the CyberPower PC. Off by default.
// Wake, wait, sleeping and fallback states are captioned, announced once to the screen reader
// and braille live region, and spoken with Miku's voice only when screen reader mode is off.
import { createAiClient, aiSettings, aiStateText, wakeStateText, validModel, WAKE_WINDOW_SECONDS } from "./ai.js";

export function setupAi({ prefs, savePrefs, config, notify, record, onChange = () => {}, fetch: doFetch, waitNoticeMs = 1500,
  wakePollMs = 5000, wakeWindowMs = WAKE_WINDOW_SECONDS * 1000, wakeNoticeMs = 30000 } = {}) {
  const $ = (id) => document.getElementById(id);
  const el = { enabled: $("ai-enabled"), wol: $("wol-enabled"), model: $("ai-model"), modelError: $("ai-model-error"), save: $("ai-save"), check: $("ai-check"), wake: $("ai-wake"), status: $("ai-status") };
  const settings = () => aiSettings(prefs, config);
  const client = () => createAiClient({ base: new URL("ai/", document.baseURI).href, wolBase: new URL("wol/", document.baseURI).href, ...(doFetch ? { fetch: doFetch } : {}) });
  let waking = false;
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  let state = "unknown"; // unknown | awake | sleeping | timeout | no-relay | no-model | error
  let lastFallbackNotice = 0;

  const wolOn = () => prefs.wol === true;
  function render() { const s = settings(); el.enabled.checked = s.enabled; el.model.value = s.model; el.wol.checked = wolOn(); }
  function store(patch) { prefs.ai = { ...settings(), ...patch }; savePrefs(); onChange(); }
  const setState = (s, text) => { state = s; el.status.textContent = text; };

  el.enabled.addEventListener("change", () => {
    store({ enabled: el.enabled.checked });
    if (!el.enabled.checked) setState("unknown", "Local AI: off.");
    notify("Local AI", el.enabled.checked
      ? "Local AI on the CyberPower PC is on. Press Check the CyberPower PC to see if it is awake. If it is asleep, Miku answers on this device instead."
      : "Local AI on the CyberPower PC is off. Miku answers on this device only.");
  });

  el.wol.addEventListener("change", () => {
    prefs.wol = el.wol.checked; savePrefs(); onChange();
    notify("Local AI", el.wol.checked
      ? "Wake-on-LAN is on. Press Wake the CyberPower PC, or type wake the cyberpower pc, to send one wake signal."
      : "Wake-on-LAN is off.");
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

  // Wake the CyberPower PC (wake-on-LAN through the Miku Home server). Every state is captioned and
  // announced once; a second press while waiting never starts a second wait or a second packet.
  // The button is never disabled, so keyboard focus stays where it is. Typing always works.
  async function wake() {
    // In-app opt-in, off by default. While off, nothing is sent or checked.
    if (!wolOn()) {
      setState("off", "Local AI: Wake-on-LAN is off.");
      notify("Local AI", "Wake-on-LAN is off.");
      return false;
    }
    if (waking) { notify("Local AI", wakeStateText("already-waiting")); return false; }
    waking = true;
    try {
      setState("checking", "Local AI: checking whether the CyberPower PC is already awake…");
      notify("Local AI", wakeStateText("checking"));
      let canCheck = true;
      try {
        await client().status();
        setState("awake", "Local AI: the CyberPower PC is awake.");
        notify("Local AI", wakeStateText("already-awake"));
        return true;
      } catch (e) { canCheck = e.kind !== "no-relay"; /* asleep, off or not set up: send the wake signal */ }
      // Consent may have been withdrawn while the status check was pending.
      if (!wolOn()) { setState("off", "Local AI: Wake-on-LAN is off."); return false; }
      try { await client().wake(); } catch (e) {
        const kind = e.kind || "wake-failed";
        record("ai", "wake: " + kind);
        setState(kind, "Local AI: " + (kind === "no-wol" ? "not set up to wake the CyberPower PC." : kind === "too-soon" ? "a wake signal was just sent." : "couldn't send the wake signal."));
        notify("Local AI", wakeStateText(kind), { error: true });
        return false;
      }
      if (!canCheck) {
        // The wake signal went out, but this server has no local AI address, so Miku can't see when it is awake.
        setState("unknown", "Local AI: wake signal sent. This server can't check the local AI.");
        notify("Local AI", wakeStateText("sent-unchecked"));
        return true;
      }
      setState("waking", "Local AI: waiting for the CyberPower PC to wake up…");
      notify("Local AI", wakeStateText("sent"));
      const started = Date.now();
      let longNotice = false;
      while (Date.now() - started < wakeWindowMs) {
        await pause(wakePollMs);
        if (!wolOn()) { setState("off", "Local AI: Wake-on-LAN is off."); return false; }
        try {
          await client().status();
          setState("awake", "Local AI: the CyberPower PC is awake.");
          notify("Local AI", aiStateText("awake"));
          return true;
        } catch { /* still asleep */ }
        if (!longNotice && Date.now() - started >= wakeNoticeMs) { longNotice = true; notify("Local AI", wakeStateText("waiting-long")); }
      }
      record("ai", "wake: gave up");
      setState("sleeping", "Local AI: the CyberPower PC did not wake up; answering on this device.");
      notify("Local AI", wakeStateText("gave-up"), { error: true });
      return false;
    } finally { waking = false; }
  }
  el.wake.addEventListener("click", wake);
  render();
  if (!settings().enabled) el.status.textContent = "Local AI: off.";

  return {
    active: () => settings().enabled,
    state: () => state,
    settings, check, wake, wakeEnabled: wolOn,
    isWakeCommand: (t) => /^\s*wake\s+(?:up\s+)?(?:the\s+)?cyber\s*power\s+pc[\s.!?]*$/i.test(String(t || "")),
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
