// Settings and wiring for the optional Home Assistant add-on. Off by default.
// Every Home Assistant action and every error is confirmed through notify(), which writes a
// caption, sends it once to the screen reader and braille live region, and speaks it when
// Miku's own voice is on.
import { createHaClient, haSettings, baseFor, normaliseUrl, haErrorText, redact, describeConversation, TOKEN_KEY } from "./ha.js";

export function setupHa({ prefs, savePrefs, config, notify, record, onChange = () => {}, fetch: doFetch } = {}) {
  const $ = (id) => document.getElementById(id);
  const el = {
    enabled: $("ha-enabled"), viaProxy: $("ha-via-proxy"), viaDirect: $("ha-via-direct"), url: $("ha-url"), urlError: $("ha-url-error"),
    token: $("ha-token"), show: $("ha-token-show"), saved: $("ha-token-saved"), tokenError: $("ha-token-error"),
    save: $("ha-save"), test: $("ha-test"), forget: $("ha-forget"), status: $("ha-status"),
    outputs: [...document.querySelectorAll('input[name="ha-out"]')], tts: $("ha-tts"), speaker: $("ha-speaker"),
    find: $("ha-find-speakers"), sayHi: $("ha-say-hi"),
  };
  let audio = null;
  let conversationId = null;
  const token = () => localStorage.getItem(TOKEN_KEY) || "";
  const settings = () => haSettings(prefs, config);
  const client = () => createHaClient({ base: baseFor(settings(), document.baseURI), token: token(), ...(doFetch ? { fetch: doFetch } : {}) });
  const log = (where, e) => record("ha", where + ": " + redact((e && (e.kind || e.message)) || "error", token()));

  function setError(input, errorEl, text) {
    errorEl.textContent = text ? "Error: " + text : "";
    if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
  }
  function render() {
    const s = settings();
    el.enabled.checked = s.enabled;
    el.viaProxy.checked = s.via === "proxy"; el.viaDirect.checked = s.via === "direct";
    el.url.value = s.url;
    el.saved.textContent = token() ? "A token is saved on this device." : "No token saved on this device.";
    for (const r of el.outputs) r.checked = r.value === s.output;
    el.tts.value = s.tts;
    if (s.speaker && ![...el.speaker.options].some((o) => o.value === s.speaker)) el.speaker.add(new Option(s.speakerName || s.speaker, s.speaker));
    el.speaker.value = s.speaker;
  }
  const speakerName = () => settings().speakerName || settings().speaker || "the speaker";
  function store(patch) { prefs.ha = { ...settings(), ...patch }; savePrefs(); onChange(); }

  el.show.addEventListener("change", () => { el.token.type = el.show.checked ? "text" : "password"; });
  el.enabled.addEventListener("change", () => {
    store({ enabled: el.enabled.checked });
    notify("Home Assistant", el.enabled.checked ? "Home Assistant is on. Press Test connection to check it." : "Home Assistant is off. Miku answers on this device only.");
  });

  function saveSettings() {
    const via = el.viaDirect.checked ? "direct" : "proxy";
    const rawUrl = el.url.value.trim();
    const url = normaliseUrl(rawUrl);
    setError(el.url, el.urlError, "");
    setError(el.token, el.tokenError, "");
    if (via === "direct" && !url) {
      setError(el.url, el.urlError, rawUrl ? "That address isn't valid. It should start with https:// or http://." : "Type your Home Assistant address, or choose the Miku Home server instead.");
      el.url.focus();
      notify("Home Assistant", "Settings not saved. " + el.urlError.textContent);
      return false;
    }
    const t = el.token.value.trim();
    if (t) {
      if (/\s/.test(t) || t.length < 20) {
        setError(el.token, el.tokenError, "That doesn't look like a whole token. Long-lived tokens are one long line with no spaces. Copy it again.");
        el.token.focus();
        notify("Home Assistant", "Settings not saved. " + el.tokenError.textContent);
        return false;
      }
      localStorage.setItem(TOKEN_KEY, t);
    }
    el.token.value = ""; el.show.checked = false; el.token.type = "password";
    store({ via, url: url || rawUrl });
    render();
    notify("Home Assistant", "Home Assistant settings saved on this device" + (t ? ", including the token." : "."));
    return true;
  }
  el.save.addEventListener("click", saveSettings);

  el.forget.addEventListener("click", () => {
    localStorage.removeItem(TOKEN_KEY); conversationId = null; render(); onChange();
    notify("Home Assistant", "The Home Assistant token was removed from this device.");
  });

  async function test() {
    el.status.textContent = "Checking Home Assistant…";
    try {
      await client().ping();
      setError(el.token, el.tokenError, "");
      el.status.textContent = "Connected to Home Assistant.";
      notify("Home Assistant", "Connected. Home Assistant accepted the token.");
      return true;
    } catch (e) {
      log("test", e);
      const msg = haErrorText(e, settings().via);
      if (e.kind === "auth" || e.kind === "no-token") setError(el.token, el.tokenError, msg);
      el.status.textContent = "Not connected.";
      notify("Home Assistant", msg, { error: true });
      return false;
    }
  }
  el.test.addEventListener("click", test);

  // Where Miku's voice plays. Saved as soon as it changes.
  for (const r of el.outputs) r.addEventListener("change", () => {
    if (!r.checked) return;
    store({ output: r.value });
    const where = { device: "on this device, with this device's voice", piper: "on this device, with Home Assistant's voice", speaker: "on " + speakerName() };
    notify("Home Assistant", "Miku's replies will play " + where[r.value] + "." + (r.value === "speaker" && !settings().speaker ? " Choose a speaker first: press Find speakers." : ""));
  });
  el.tts.addEventListener("change", () => {
    const v = el.tts.value.trim();
    if (!/^tts\.[a-z0-9_]+$/.test(v)) { el.tts.value = settings().tts; notify("Home Assistant", "That voice name isn't valid. It should look like tts.piper. Kept " + settings().tts + ".", { error: true }); return; }
    store({ tts: v }); notify("Home Assistant", "Home Assistant voice set to " + v + ".");
  });
  el.speaker.addEventListener("change", () => {
    const o = el.speaker.selectedOptions[0];
    store({ speaker: el.speaker.value, speakerName: el.speaker.value ? o.textContent : "" });
    notify("Home Assistant", el.speaker.value ? "Speaker chosen: " + o.textContent + "." : "No speaker chosen.");
  });
  el.find.addEventListener("click", async () => {
    el.status.textContent = "Looking for speakers…";
    try {
      const list = await client().speakers();
      const keep = settings().speaker;
      el.speaker.textContent = ""; el.speaker.add(new Option("No speaker chosen", ""));
      for (const s of list) el.speaker.add(new Option(s.name, s.id));
      el.speaker.value = list.some((s) => s.id === keep) ? keep : "";
      el.status.textContent = list.length + " speakers found.";
      notify("Home Assistant", list.length ? `Found ${list.length} speaker${list.length === 1 ? "" : "s"}: ${list.map((s) => s.name).join(", ")}. Choose one in the Speaker list.` : "Home Assistant has no speakers set up.");
    } catch (e) { log("speakers", e); el.status.textContent = "Couldn't list speakers."; notify("Home Assistant", haErrorText(e, settings().via), { error: true }); }
  });

  // Says hi on the chosen Cast / Google Home speaker; the result is always confirmed.
  async function sayOnSpeaker(message) {
    const s = settings();
    if (!s.speaker) throw Object.assign(new Error("no speaker"), { kind: "no-speaker" });
    await client().speakOn(s.speaker, message, s.tts);
    return speakerName();
  }
  function speakerErrorText(e) {
    if (e.kind === "no-speaker") return "No speaker is chosen yet. Press Find speakers, then choose one in the Speaker list.";
    if (e.kind === "http" || e.kind === "not-found") return `Home Assistant couldn't play on ${speakerName()}. Check that the speaker is switched on and that ${settings().tts} exists.`;
    return haErrorText(e, settings().via);
  }
  el.sayHi.addEventListener("click", async () => {
    const msg = `Hi ${config.userName || "there"}, it's ${config.assistantName || "Miku"}.`;
    try { const name = await sayOnSpeaker(msg); notify("Home Assistant", `Said hi on ${name}: "${msg}"`); }
    catch (e) { log("say-hi", e); notify("Home Assistant", speakerErrorText(e), { error: true }); }
  });

  render();

  return {
    active: () => settings().enabled,
    label: () => (settings().via === "direct" ? "Home Assistant (direct)" : "Home Assistant (through the Miku Home server)"),
    settings, client, token, test,
    errorText: (e) => haErrorText(e, settings().via),
    log,
    output: () => settings().output,
    // Plays a reply on the chosen speaker. Returns the confirmation (or error) line for captions.
    async replyOnSpeaker(reply) {
      try { return { ok: true, note: `Played on ${await sayOnSpeaker(reply)}.` }; }
      catch (e) { log("speaker", e); return { ok: false, note: speakerErrorText(e) }; }
    },
    // Piper (Home Assistant's voice) played on this device. Same callbacks as tts.js speak().
    playPiper(text, { onStart = () => {}, onEnd = () => {}, onError = () => {} } = {}) {
      (async () => {
        let url = "";
        try {
          const blob = await client().ttsAudio(text, settings().tts);
          url = URL.createObjectURL(blob);
          if (audio) audio.pause();
          const a = audio = new Audio(url);
          a.onended = () => { URL.revokeObjectURL(url); onEnd(); };
          await a.play();
          onStart();
        } catch (e) {
          if (url) URL.revokeObjectURL(url);
          log("piper", e); onError(e);
          notify("Home Assistant", "Home Assistant's voice couldn't play. " + (e.kind ? haErrorText(e, settings().via) : "Your browser blocked the audio.") + " The reply is in the captions.", { error: true });
        }
      })();
      return true;
    },
    stopAudio() { if (audio) { audio.pause(); audio = null; } },
    // Sends text to the Home Assistant Assist pipeline. Returns { reply, note, ok }; throws HaError.
    async converse(text) {
      const result = await client().converse(text, { conversationId });
      const d = describeConversation(result);
      conversationId = d.conversationId || conversationId;
      return d;
    },
  };
}
