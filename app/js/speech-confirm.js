// Opt-in confirm-and-retry after speech recognition. Off by default so existing flows stay
// the same. When on, Miku pauses after a transcript, shows what she heard, and waits with
// no timeout. Send, Edit, Try again and Cancel are large, labelled and keyboard-usable.
import { confirmSpeechEnabled, confirmHeardText } from "./whisper.js";

export function setupSpeechConfirm({ prefs, savePrefs, notify, onSend, onRetry, input } = {}) {
  const $ = (id) => document.getElementById(id);
  const el = {
    toggle: $("confirm-speech"),
    panel: $("speech-confirm"),
    heard: $("speech-confirm-text"),
    send: $("speech-confirm-send"),
    edit: $("speech-confirm-edit"),
    retry: $("speech-confirm-retry"),
    cancel: $("speech-confirm-cancel"),
  };
  let pending = "";

  function hide() {
    pending = "";
    el.panel.hidden = true;
    el.heard.textContent = "";
  }

  function show(text) {
    pending = String(text || "").trim();
    el.heard.textContent = pending;
    el.panel.hidden = false;
    notify("Heard", confirmHeardText(pending));
    el.send.focus();
  }

  el.toggle.addEventListener("change", () => {
    prefs.confirmSpeech = el.toggle.checked;
    savePrefs();
    if (!el.toggle.checked) hide();
    notify("Speech", el.toggle.checked
      ? "Confirm what Miku heard before sending is on. After you speak, Miku will wait for Send, Edit, Try again, or Cancel. There is no time limit."
      : "Confirm what Miku heard before sending is off. Spoken messages are sent as soon as Miku hears them.");
  });

  el.send.addEventListener("click", () => {
    const t = pending;
    hide();
    if (t) onSend(t);
  });
  el.edit.addEventListener("click", () => {
    const t = pending;
    hide();
    input.value = t;
    input.focus();
    notify("Heard", "The words Miku heard are in the message box. Edit them, then press Send or Enter.");
  });
  el.retry.addEventListener("click", () => {
    hide();
    notify("Heard", "Listening again. Speak when you are ready.");
    onRetry();
  });
  el.cancel.addEventListener("click", () => {
    hide();
    notify("Heard", "Cancelled. Nothing was sent. You can speak or type when you are ready.");
  });

  el.toggle.checked = confirmSpeechEnabled(prefs);

  return {
    enabled: () => confirmSpeechEnabled(prefs),
    pending: () => pending,
    hide,
    // Returns true when the transcript is held for confirmation instead of being sent.
    offer(text) {
      if (!confirmSpeechEnabled(prefs)) return false;
      const t = String(text || "").trim();
      if (!t) return false;
      show(t);
      return true;
    },
  };
}
