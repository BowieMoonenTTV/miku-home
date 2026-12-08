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
  };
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
  }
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

  render();

  return {
    active: () => settings().enabled,
    label: () => (settings().via === "direct" ? "Home Assistant (direct)" : "Home Assistant (through the Miku Home server)"),
    settings, client, token, test,
    errorText: (e) => haErrorText(e, settings().via),
    log,
    // Sends text to the Home Assistant Assist pipeline. Returns { reply, note, ok }; throws HaError.
    async converse(text) {
      const result = await client().converse(text, { conversationId });
      const d = describeConversation(result);
      conversationId = d.conversationId || conversationId;
      return d;
    },
  };
}
