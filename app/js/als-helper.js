// Opt-in ALS / Motor & Switch Access Helper: quick-phrase AAC board, single-switch
// auto-scan, eye-gaze / dwell click, and a Cerebral Palsy / motor tremor tap guard.
// Everything stays on this device (phrases are saved in localStorage only).
// There are no timeouts that hide, close or expire anything in this helper: the only
// timers are the scan step, the dwell hold and the tap guard, all started by the user.

export const DEFAULT_PHRASES = Object.freeze(["Yes", "No", "Help", "Water", "Pain / Uncomfortable", "Tired", "Lights", "What time is it?", "Repeat that"]);
export const CUSTOM_KEY = "miku.als.customPhrases";
export const MAX_PHRASE_LENGTH = 60;
export const MAX_CUSTOM_PHRASES = 30;
export const SCAN_SPEEDS = Object.freeze([1500, 2500, 4000]);
export const DEFAULT_SCAN_MS = 2500;
export const DWELL_TIMES = Object.freeze([0, 1200, 2000]);
export const DEBOUNCE_TIMES = Object.freeze([0, 500, 900]);

export function clampScanMs(v) { const n = Number(v); return SCAN_SPEEDS.includes(n) ? n : DEFAULT_SCAN_MS; }
export function clampDwellMs(v) { const n = Number(v); return DWELL_TIMES.includes(n) ? n : 0; }
export function clampDebounceMs(v) { const n = Number(v); return DEBOUNCE_TIMES.includes(n) ? n : 0; }

export function cleanPhrase(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_PHRASE_LENGTH);
}

export function loadCustomPhrases(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(CUSTOM_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const p of raw) {
      const c = cleanPhrase(typeof p === "string" ? p : "");
      if (c && !out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c);
    }
    return out.slice(0, MAX_CUSTOM_PHRASES);
  } catch { return []; }
}

export function saveCustomPhrases(list, storage = globalThis.localStorage) {
  try { storage.setItem(CUSTOM_KEY, JSON.stringify(list)); return true; } catch { return false; }
}

// Returns { ok, list, message }. Built-in phrases cannot be duplicated or removed.
export function addCustomPhrase(list, text) {
  const c = cleanPhrase(text);
  if (!c) return { ok: false, list, message: "Type a phrase first, then press Add phrase." };
  const all = [...DEFAULT_PHRASES, ...list];
  if (all.some((x) => x.toLowerCase() === c.toLowerCase())) return { ok: false, list, message: `"${c}" is already on the board.` };
  if (list.length >= MAX_CUSTOM_PHRASES) return { ok: false, list, message: `The board already has ${MAX_CUSTOM_PHRASES} custom phrases. Remove one first.` };
  return { ok: true, list: [...list, c], message: `Added "${c}" to the board.` };
}

export function removeCustomPhrase(list, text) {
  const c = cleanPhrase(text);
  if (!list.some((x) => x === c)) return { ok: false, list, message: `"${c}" is not a custom phrase.` };
  return { ok: true, list: list.filter((x) => x !== c), message: `Removed "${c}" from the board.` };
}

// Tap guard for tremor: ignores a press that comes within ms of the last accepted press
// on the same button. ms = 0 turns it off. Pure apart from the clock passed in.
export function createTapGuard(now = () => Date.now()) {
  const last = new WeakMap();
  return {
    accept(key, ms) {
      if (!ms) return true;
      const t = now();
      const prev = last.get(key);
      if (prev !== undefined && t - prev < ms) return false;
      last.set(key, t);
      return true;
    },
  };
}

export function setupAlsHelper({ prefs, savePrefs, speakPhrase, askMiku, repeatLast, unlock }) {
  const $ = (id) => document.getElementById(id);
  const els = {
    toggle: $("als-toggle"), settings: $("als-settings"), section: $("als-helper"),
    outSpeak: $("als-out-speak"), outAsk: $("als-out-ask"),
    board: $("als-board"), customList: $("als-custom-list"), newPhrase: $("als-new-phrase"), add: $("als-add-phrase"),
    phraseStatus: $("als-phrase-status"),
    scanToggle: $("als-scan-toggle"), scanSpeed: $("als-scan-speed"), scanIndicator: $("als-scan-indicator"), trigger: $("als-switch-trigger"),
    dwell: $("als-dwell"), dwellIndicator: $("als-dwell-indicator"),
    debounce: $("als-debounce"), spaced: $("als-spaced"),
    status: $("als-status"),
  };
  let custom = loadCustomPhrases();
  let scanning = false, scanIndex = 0, scanTimer = null;
  let dwellTimer = null, dwellTarget = null;
  const guard = createTapGuard();

  const debounceMs = () => clampDebounceMs(prefs.alsDebounceMs);
  // Status text is visible and is a polite live region, but it only changes on real
  // actions (start, stop, activation), never on every scan tick.
  function status(text) { els.status.textContent = text; }

  function phraseButtons() { return [...els.board.querySelectorAll("button[data-phrase]")]; }

  function makeButton(label, attrs = {}) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    return b;
  }

  function renderBoard() {
    const hadFocus = els.board.contains(document.activeElement) || els.customList.contains(document.activeElement);
    els.board.textContent = "";
    for (const p of DEFAULT_PHRASES) {
      const li = document.createElement("li");
      li.append(makeButton(p, { "data-phrase": p }));
      els.board.append(li);
    }
    for (const p of custom) {
      const li = document.createElement("li");
      li.append(makeButton(p, { "data-phrase": p, "data-custom": "true" }));
      els.board.append(li);
    }
    els.customList.textContent = "";
    if (!custom.length) {
      const li = document.createElement("li"); li.textContent = "No custom phrases yet."; els.customList.append(li);
    }
    for (const p of custom) {
      const li = document.createElement("li");
      const rm = makeButton(`Remove "${p}"`, { "data-remove": p });
      li.append(rm);
      els.customList.append(li);
    }
    if (scanning) { scanIndex = Math.min(scanIndex, phraseButtons().length - 1); highlight(); }
    if (hadFocus && !document.activeElement.closest("#als-helper")) els.board.querySelector("button")?.focus();
  }

  function outputMode() { return prefs.alsOutput === "ask" ? "ask" : "aloud"; }

  function activatePhrase(phrase, how) {
    unlock && unlock();
    if (phrase === "Repeat that" && outputMode() === "ask") {
      repeatLast();
      status(`${how}: Repeat that.`);
      return;
    }
    if (outputMode() === "ask") { askMiku(phrase); status(`${how}: asked Miku "${phrase}".`); }
    else { speakPhrase(phrase); status(`${how}: spoke "${phrase}" aloud.`); }
  }

  // ---- Single-switch auto-scan ----
  function highlight() {
    const btns = phraseButtons();
    btns.forEach((b, i) => {
      const on = scanning && i === scanIndex;
      b.classList.toggle("als-scan", on);
      if (on) b.setAttribute("data-scanning", "true"); else b.removeAttribute("data-scanning");
    });
    const cur = btns[scanIndex];
    els.scanIndicator.textContent = scanning && cur ? `Scanning: ${cur.dataset.phrase}` : "Scanning: off";
  }
  function step() {
    const btns = phraseButtons();
    if (!btns.length) return;
    scanIndex = (scanIndex + 1) % btns.length;
    highlight();
  }
  function scheduleScan() {
    clearInterval(scanTimer);
    scanTimer = setInterval(step, clampScanMs(prefs.alsScanMs));
  }
  function startScan() {
    scanning = true; scanIndex = 0;
    els.scanToggle.textContent = "Pause scanning";
    els.scanToggle.setAttribute("aria-pressed", "true");
    highlight(); scheduleScan();
    status("Scanning started. Press the Switch trigger, Space or Enter to choose the highlighted phrase.");
  }
  function stopScan(reason = "Scanning paused.") {
    if (!scanning) return;
    scanning = false; clearInterval(scanTimer); scanTimer = null;
    els.scanToggle.textContent = "Start scanning";
    els.scanToggle.setAttribute("aria-pressed", "false");
    highlight();
    status(reason);
  }
  function triggerSwitch() {
    if (!scanning) { status("Scanning is off. Press Start scanning first, or choose a phrase directly."); return; }
    const cur = phraseButtons()[scanIndex];
    if (!cur) return;
    if (!guard.accept(cur, debounceMs())) return;
    activatePhrase(cur.dataset.phrase, "Switch");
    // Restart the step timer so the chosen phrase stays highlighted briefly? No: keep moving.
    scheduleScan();
  }

  els.scanToggle.addEventListener("click", () => { if (scanning) stopScan(); else startScan(); });
  els.trigger.addEventListener("click", () => { if (!guard.accept(els.trigger, debounceMs())) return; triggerSwitch(); });
  document.addEventListener("keydown", (e) => {
    if (!scanning || els.section.hidden) return;
    if (e.key !== " " && e.key !== "Enter" && e.code !== "Space") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    // Leave typing fields, selects and the scan/settings controls alone.
    if (t && (t.closest("input, textarea, select") || t === els.scanToggle)) return;
    if (t && t.closest("dialog")) return;
    e.preventDefault();
    if (e.repeat) return;
    triggerSwitch();
  });

  // ---- Phrase presses (tap, keyboard, dwell) ----
  function guarded(btn) { return guard.accept(btn, debounceMs()); }
  els.board.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-phrase]");
    if (!b || !guarded(b)) return;
    activatePhrase(b.dataset.phrase, "Phrase");
  });
  els.customList.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-remove]");
    if (!b || !guarded(b)) return;
    const r = removeCustomPhrase(custom, b.dataset.remove);
    if (r.ok) { custom = r.list; saveCustomPhrases(custom); renderBoard(); }
    els.phraseStatus.textContent = r.message;
    els.newPhrase.focus();
  });
  function addPhrase() {
    if (!guarded(els.add)) return;
    const r = addCustomPhrase(custom, els.newPhrase.value);
    if (r.ok) { custom = r.list; saveCustomPhrases(custom); els.newPhrase.value = ""; renderBoard(); }
    els.phraseStatus.textContent = r.message;
  }
  els.add.addEventListener("click", addPhrase);
  els.newPhrase.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); addPhrase(); } });

  // ---- Eye-gaze / dwell click ----
  function cancelDwell() {
    clearTimeout(dwellTimer); dwellTimer = null;
    if (dwellTarget) dwellTarget.classList.remove("als-dwell");
    dwellTarget = null;
    els.dwellIndicator.textContent = clampDwellMs(prefs.alsDwellMs) ? "Dwell: waiting for a phrase to be pointed at." : "Dwell: off";
  }
  els.board.addEventListener("pointerenter", (e) => {
    const ms = clampDwellMs(prefs.alsDwellMs);
    const b = e.target.closest && e.target.closest("button[data-phrase]");
    if (!ms || !b) return;
    cancelDwell();
    dwellTarget = b; b.classList.add("als-dwell");
    els.dwellIndicator.textContent = `Dwell: holding on "${b.dataset.phrase}"…`;
    dwellTimer = setTimeout(() => {
      const target = dwellTarget;
      dwellTimer = null;
      if (target) target.classList.remove("als-dwell");
      dwellTarget = null;
      els.dwellIndicator.textContent = `Dwell: chose "${b.dataset.phrase}".`;
      if (guarded(b)) activatePhrase(b.dataset.phrase, "Dwell");
    }, ms);
  }, true);
  els.board.addEventListener("pointerleave", (e) => {
    const b = e.target.closest && e.target.closest("button[data-phrase]");
    if (b && b === dwellTarget) cancelDwell();
  }, true);

  // ---- Settings ----
  function showSection(on) {
    els.section.hidden = !on;
    els.settings.hidden = !on;
    if (!on) { stopScan("Scanning paused."); cancelDwell(); }
  }
  prefs.alsHelper = prefs.alsHelper === true;
  els.toggle.checked = prefs.alsHelper;
  els.toggle.addEventListener("change", () => {
    prefs.alsHelper = els.toggle.checked; savePrefs(); showSection(prefs.alsHelper);
    if (prefs.alsHelper) status("ALS and Switch Access Helper is on.");
  });

  prefs.alsOutput = prefs.alsOutput === "ask" ? "ask" : "aloud";
  els.outSpeak.checked = prefs.alsOutput !== "ask";
  els.outAsk.checked = prefs.alsOutput === "ask";
  for (const r of [els.outSpeak, els.outAsk]) r.addEventListener("change", () => {
    if (!r.checked) return;
    prefs.alsOutput = r.value === "ask" ? "ask" : "aloud"; savePrefs();
    status(r.value === "ask" ? "Phrases now ask Miku." : "Phrases are now spoken aloud.");
  });

  prefs.alsScanMs = clampScanMs(prefs.alsScanMs);
  els.scanSpeed.value = String(prefs.alsScanMs);
  els.scanSpeed.addEventListener("change", () => { prefs.alsScanMs = clampScanMs(els.scanSpeed.value); els.scanSpeed.value = String(prefs.alsScanMs); savePrefs(); if (scanning) scheduleScan(); });

  prefs.alsDwellMs = clampDwellMs(prefs.alsDwellMs);
  els.dwell.value = String(prefs.alsDwellMs);
  els.dwell.addEventListener("change", () => { prefs.alsDwellMs = clampDwellMs(els.dwell.value); els.dwell.value = String(prefs.alsDwellMs); savePrefs(); cancelDwell(); });

  prefs.alsDebounceMs = clampDebounceMs(prefs.alsDebounceMs);
  els.debounce.value = String(prefs.alsDebounceMs);
  els.debounce.addEventListener("change", () => { prefs.alsDebounceMs = clampDebounceMs(els.debounce.value); els.debounce.value = String(prefs.alsDebounceMs); savePrefs(); });

  prefs.alsSpaced = prefs.alsSpaced === true;
  els.spaced.checked = prefs.alsSpaced;
  els.section.classList.toggle("als-spaced", prefs.alsSpaced);
  els.spaced.addEventListener("change", () => { prefs.alsSpaced = els.spaced.checked; savePrefs(); els.section.classList.toggle("als-spaced", prefs.alsSpaced); });

  renderBoard();
  highlight();
  cancelDwell();
  showSection(prefs.alsHelper);

  return {
    isScanning: () => scanning,
    customPhrases: () => [...custom],
  };
}
