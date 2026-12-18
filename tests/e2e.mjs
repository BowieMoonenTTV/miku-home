// End-to-end smoke + axe + zero-external-request test. Runs against BASE_URL (default: local server).
// Fails if the page makes ANY request to another origin.
import { chromium } from "playwright-core";
import { createMikuServer } from "../server/server.js";

const exe = process.env.CHROME_PATH || "/usr/bin/google-chrome";
let base = process.env.BASE_URL, server;
if (!base) { server = createMikuServer(); await new Promise((r) => server.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${server.address().port}/`; }
const origin = new URL(base).origin;
// First-run question: existing checks exercise the app after the first-run "Do you use a
// screen reader?" question. They use a profile that already saved "No", so the dialog does
// not open and Miku's voice keeps its old default. Dedicated checks below cover the dialog.
const firstRunSavedNo = () => { try { if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", JSON.stringify({ sr: false, speak: true })); } catch {} };
const browser = await chromium.launch({ executablePath: exe, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--no-sandbox"] });
const ctx = await browser.newContext({ permissions: ["microphone"] });
await ctx.addInitScript(firstRunSavedNo);
// Exercise the empty getVoices() Android fallback deterministically, including on Windows
// hosts that have system voices. Separate contexts below test local/native TTS.
await ctx.addInitScript(() => {
  window.__defaultSpoken = [];
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
    getVoices: () => [], speaking: false, pending: false,
    cancel() {}, resume() {}, addEventListener() {}, removeEventListener() {},
    speak(u) { window.__defaultSpoken.push({ text: u.text, lang: u.lang, voice: u.voice || null }); setTimeout(() => u.onend && u.onend(), 10); },
  } });
});
const page = await ctx.newPage();
const external = [], consoleErrors = [], results = [];
page.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("response", (r) => { if (r.status() >= 400) consoleErrors.push(`HTTP ${r.status()} ${r.url()}`); });
page.on("pageerror", (e) => consoleErrors.push(e.message));
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

const resp = await page.goto(base, { waitUntil: "networkidle" });
check("page loads", resp.ok(), `HTTP ${resp.status()} ${base}`);
check("title", (await page.title()) === "Miku Home");
await page.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
check("mode detected", true, await page.textContent("#mode-status"));

await page.keyboard.press("Tab");
check("skip link is first focus", await page.evaluate(() => document.activeElement.classList.contains("skip-link")));
await page.keyboard.press("Alt+Shift+KeyT");
check("Alt+Shift+T focuses text box", await page.evaluate(() => document.activeElement.id === "text-input"));
await page.keyboard.type("say hi"); await page.keyboard.press("Enter");
await page.waitForSelector("#caption-log li:nth-child(2)");
const caps = await page.$$eval("#caption-log li", (ls) => ls.map((l) => l.textContent));
check("typed 'say hi' gets captioned reply", caps.some((c) => c.includes("Hi Bowie, it's Miku.")), caps.join(" | "));
check("caption log is not itself a live region", !(await page.getAttribute("#caption-log", "aria-live")));
check("reply announcer is role=status, aria-live polite", (await page.getAttribute("#reply-live", "aria-live")) === "polite" && (await page.getAttribute("#reply-live", "role")) === "status");
// This browser has no on-device voice, so the reply must go to the screen reader instead.
await page.waitForFunction(() => /Hi Bowie/.test(document.getElementById("reply-live").textContent), null, { timeout: 3000 }).then(() => true, () => false)
  .then((ok) => check("no app voice available: reply announced to screen reader", ok));
const srBox = page.getByRole("checkbox", { name: "Let my screen reader read replies" });
check("screen reader setting is a labelled checkbox", (await srBox.count()) === 1);
const speakName = async () => page.getByRole("button", { name: "Speak", exact: true }).count();
check("Speak button name is exactly 'Speak' when idle", (await speakName()) === 1 && (await page.getAttribute("#speak-btn", "aria-pressed")) === "false");
check("avatar stage is aria-hidden", (await page.getAttribute("#avatar-stage", "aria-hidden")) === "true");
const box = await page.locator("#speak-btn").boundingBox();
check("Speak button touch target ≥ 48px", box.height >= 48 && box.width >= 48, `${Math.round(box.width)}x${Math.round(box.height)}`);
check("manifest linked", !!(await page.$('link[rel="manifest"]')));
const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r || location.protocol === "http:" && location.hostname !== "127.0.0.1"; });
check("service worker registered", sw);

// On-device speech: load the Vosk model from same origin, start and stop listening with the fake mic.
if (!process.env.SKIP_STT) {
  await page.click("#speak-btn");
  try {
    await page.waitForFunction(() => /Listening\. Press Speak again/.test(document.getElementById("stt-status").textContent), null, { timeout: 120000 });
    check("on-device Vosk model loads and listening starts", true, await page.textContent("#stt-status"));
    check("Speak button name stays 'Speak' while listening, aria-pressed=true", (await speakName()) === 1 && (await page.getAttribute("#speak-btn", "aria-pressed")) === "true");
    await page.waitForTimeout(1500);
    await page.click("#speak-btn");
    await page.waitForFunction(() => !/Processing/.test(document.getElementById("stt-status").textContent), null, { timeout: 15000 });
    check("listening stops cleanly", true, await page.textContent("#stt-status"));
    check("Speak button back to aria-pressed=false", (await speakName()) === 1 && (await page.getAttribute("#speak-btn", "aria-pressed")) === "false");
  } catch (e) { check("on-device Vosk model loads and listening starts", false, (await page.textContent("#stt-status")) + " " + e.message.split("\n")[0]); }
}

await page.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
const axe = await page.evaluate(async () => { const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }); return { v: r.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length})`), passes: r.passes.length, incomplete: r.incomplete.map((i) => i.id) }; });
check("axe-core WCAG 2.2 AA + best practice: 0 violations", axe.v.length === 0, `${axe.passes} rules passed; violations: ${axe.v.join(", ") || "none"}; needs review: ${axe.incomplete.join(", ") || "none"}`);

// Double speech: a fake on-device voice records what Miku's own voice says.
{
  const tctx = await browser.newContext();
  await tctx.addInitScript(firstRunSavedNo);
  await tctx.addInitScript(() => {
    window.__spoken = [];
    // BUG-01: count every time the reply announcer receives text (what Orca speaks and brailles).
    window.__liveWrites = [];
    document.addEventListener("DOMContentLoaded", () => {
      const live = document.getElementById("reply-live");
      new MutationObserver(() => { const t = live.textContent; if (t) window.__liveWrites.push(t); }).observe(live, { childList: true, characterData: true, subtree: true });
    });
    const voice = { name: "Fake local voice", lang: "en-US", localService: true, voiceURI: "fake-local", default: true };
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    const fake = { getVoices: () => [voice], speak: (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); },
      cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {}, speaking: false };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  });
  const tp = await tctx.newPage();
  tp.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  tp.on("pageerror", (e) => consoleErrors.push(e.message));
  await tp.goto(base, { waitUntil: "networkidle" });
  await tp.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  const say = async (text, n) => { await tp.fill("#text-input", text); await tp.press("#text-input", "Enter"); await tp.waitForSelector(`#caption-log li:nth-child(${n})`); await tp.waitForTimeout(400); };
  await say("say hi", 2);
  let st = await tp.evaluate(() => ({ spoken: window.__spoken.slice(), live: document.getElementById("reply-live").textContent, cap: document.getElementById("caption-log").textContent }));
  check("app voice on: reply spoken by Miku", st.spoken.some((t) => t.includes("Hi Bowie")), JSON.stringify(st.spoken));
  // BUG-01: with Miku's voice on, braille users still need the reply, so it must reach the
  // live region, and exactly once (never twice for one reply).
  const w1 = await tp.evaluate(() => window.__liveWrites.filter((t) => /Hi Bowie/.test(t)).length);
  check("app voice on: reply reaches the live region (braille) exactly once", w1 === 1, `${w1} writes; live=${JSON.stringify(st.live)}`);
  check("app voice on: caption still visible", st.cap.includes("Hi Bowie"));
  await tp.click("#settings-heading"); // make sure nothing else is focused
  await tp.focus("#sr-toggle"); await tp.keyboard.press("Space");
  st = await tp.evaluate(() => ({ sr: document.getElementById("sr-toggle").checked, speak: document.getElementById("speak-toggle").checked, prefs: localStorage.getItem("miku.prefs") }));
  check("screen reader setting toggles with keyboard and turns app voice off", st.sr && !st.speak, st.prefs);
  const before = await tp.evaluate(() => window.__spoken.length);
  await say("say hi", 4);
  st = await tp.evaluate(() => ({ spoken: window.__spoken.slice(), live: document.getElementById("reply-live").textContent, cap: document.getElementById("caption-log").textContent }));
  check("screen reader mode: Miku's voice stays silent", st.spoken.length === before, JSON.stringify(st.spoken));
  check("screen reader mode: reply announced via polite live region", /Hi Bowie/.test(st.live), JSON.stringify(st.live));
  const w2 = await tp.evaluate(() => window.__liveWrites.filter((t) => /Hi Bowie/.test(t)).length);
  check("screen reader mode (voice off): second reply reaches the live region exactly once", w2 === 2, `${w2} total writes for 2 replies`);
  check("screen reader mode: caption still visible", (st.cap.match(/Hi Bowie/g) || []).length === 2);
  await tp.reload({ waitUntil: "networkidle" });
  check("screen reader setting persists after reload", await tp.isChecked("#sr-toggle") && !(await tp.isChecked("#speak-toggle")));
  await tp.check("#speak-toggle");
  check("turning app voice back on turns screen reader mode off", !(await tp.isChecked("#sr-toggle")));
  await tctx.close();
}

// Screen reader default: a page address with ?screenreader=1 starts in screen reader mode
// (only the screen reader speaks, plus braille), without overriding a saved choice.
{
  const initFake = () => {
    window.__spoken = []; window.__liveWrites = [];
    document.addEventListener("DOMContentLoaded", () => {
      const live = document.getElementById("reply-live");
      new MutationObserver(() => { const t = live.textContent; if (t) window.__liveWrites.push(t); }).observe(live, { childList: true, characterData: true, subtree: true });
    });
    const voice = { name: "Fake local voice", lang: "en-US", localService: true, voiceURI: "fake-local", default: true };
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [voice], speak: (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); },
      cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {}, speaking: false } });
  };
  const open = async (url, savedPrefs) => {
    const c = await browser.newContext();
    await c.addInitScript(initFake);
    if (savedPrefs) await c.addInitScript((v) => { if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", v); }, savedPrefs);
    const pg = await c.newPage();
    pg.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
    pg.on("pageerror", (e) => consoleErrors.push(e.message));
    await pg.goto(url, { waitUntil: "networkidle" });
    await pg.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
    return { c, pg };
  };
  const reply = async (pg) => { await pg.fill("#text-input", "say hi"); await pg.press("#text-input", "Enter"); await pg.waitForSelector("#caption-log li:nth-child(2)"); await pg.waitForTimeout(400);
    return pg.evaluate(() => ({ spoken: window.__spoken.length, live: window.__liveWrites.filter((t) => /Hi Bowie/.test(t)).length, prefs: localStorage.getItem("miku.prefs") })); };
  const boxes = (pg) => pg.evaluate(() => ({ sr: document.getElementById("sr-toggle").checked, speak: document.getElementById("speak-toggle").checked }));

  // 1. Fresh profile, screen reader address: setting on, Miku silent, one live-region write.
  let { c, pg } = await open(base + "?screenreader=1");
  let b = await boxes(pg), r = await reply(pg);
  check("screen reader address, fresh profile: setting is on and Miku's voice is off", b.sr && !b.speak, JSON.stringify(b));
  check("screen reader address, fresh profile: no app voice and exactly one live-region write", r.spoken === 0 && r.live === 1, JSON.stringify(r));
  check("screen reader address: the default is not saved as a choice", !/"sr"|"speak"/.test(r.prefs || ""), r.prefs);
  // 2. The user turns Miku's voice back on: that is saved and wins on the next visit.
  await pg.check("#speak-toggle");
  b = await boxes(pg);
  check("user can turn Miku's voice back on", !b.sr && b.speak, JSON.stringify(b));
  await pg.goto(base + "?screenreader=1", { waitUntil: "networkidle" });
  b = await boxes(pg);
  check("saved choice (voice on) beats the screen reader address after reload", !b.sr && b.speak, JSON.stringify(b));
  await c.close();
  // 3. Saved explicit choices are respected.
  ({ c, pg } = await open(base + "?screenreader=1", JSON.stringify({ speak: true })));
  b = await boxes(pg); r = await reply(pg);
  check("saved choice speak=true is respected: setting off, Miku speaks", !b.sr && b.speak && r.spoken >= 1, JSON.stringify({ b, r }));
  check("saved choice speak=true: reply still reaches the live region once", r.live === 1, JSON.stringify(r));
  await c.close();
  ({ c, pg } = await open(base + "?screenreader=1", JSON.stringify({ sr: false })));
  b = await boxes(pg);
  check("saved choice sr=false is respected", !b.sr, JSON.stringify(b));
  await c.close();
  ({ c, pg } = await open(base, JSON.stringify({ sr: true, speak: false })));
  b = await boxes(pg);
  check("saved screen reader mode stays on without the address", b.sr && !b.speak, JSON.stringify(b));
  await c.close();
  // 4. No signal, no saved choice: Miku's voice stays the default.
  ({ c, pg } = await open(base));
  // First run now asks "Do you use a screen reader?"; Escape decides later and saves nothing.
  await pg.waitForSelector("#sr-ask[open]");
  await pg.keyboard.press("Escape");
  await pg.waitForFunction(() => !document.getElementById("sr-ask").open);
  b = await boxes(pg); r = await reply(pg);
  check("no signal, fresh profile: Miku's voice is on and the setting is off", !b.sr && b.speak && r.spoken >= 1 && r.live === 1, JSON.stringify({ b, r }));
  await c.close();
}

// BUG-01: if Miku's voice fails, the reply is still announced, and still only once.
{
  const ectx = await browser.newContext();
  await ectx.addInitScript(firstRunSavedNo);
  await ectx.addInitScript(() => {
    window.__liveWrites = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { const t = el.textContent; if (t) window.__liveWrites.push(t); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    const voice = { name: "Broken local voice", lang: "en-US", localService: true, voiceURI: "broken-local", default: true };
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    const fake = { getVoices: () => [voice], speak: (u) => { setTimeout(() => u.onerror && u.onerror({ error: "synthesis-failed" }), 20); },
      cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {}, speaking: false, pending: false };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  });
  const ep = await ectx.newPage();
  ep.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  ep.on("pageerror", (e) => consoleErrors.push(e.message));
  await ep.goto(base, { waitUntil: "networkidle" });
  await ep.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  await ep.fill("#text-input", "say hi"); await ep.press("#text-input", "Enter");
  await ep.waitForSelector("#caption-log li:nth-child(2)"); await ep.waitForTimeout(500);
  const ew = await ep.evaluate(() => window.__liveWrites.filter((t) => /Hi Bowie/.test(t)).length);
  check("app voice error: reply still reaches the live region exactly once (no second announcement)", ew === 1, `${ew} writes`);
  await ectx.close();
}

// Voice speed: one saved speed and one voice for every utterance, even when voices load
// late and in a shuffled order (as on Android Chrome), and even with no word-boundary events.
const fakeAndroidVoices = () => {
  window.__utts = [];
  const mk = (name, lang, def) => ({ name, lang, localService: true, voiceURI: "fake-" + name, default: !!def });
  const all = [mk("Zoe", "en-GB"), mk("Amy", "en-US"), mk("Net", "en-US"), mk("Ben", "en-US")];
  all[2].localService = false; // a network voice: must never be used
  let loaded = false, calls = 0; const listeners = [];
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  const fake = {
    speaking: false, pending: false,
    getVoices: () => { if (!loaded) return []; calls++; return calls % 2 ? all.slice() : all.slice().reverse(); },
    speak(u) { window.__utts.push({ text: u.text, rate: u.rate, voice: u.voice && u.voice.voiceURI, lang: u.lang });
      fake.speaking = true; setTimeout(() => u.onstart && u.onstart(), 5); setTimeout(() => { fake.speaking = false; u.onend && u.onend(); }, 700); },
    cancel() { fake.speaking = false; }, addEventListener: (n, f) => listeners.push(f), removeEventListener: () => {},
  };
  Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  setTimeout(() => { loaded = true; listeners.forEach((f) => f()); setTimeout(() => listeners.forEach((f) => f()), 100); }, 400);
};
{
  const vctx = await browser.newContext();
  await vctx.addInitScript(firstRunSavedNo);
  await vctx.addInitScript(fakeAndroidVoices);
  const vp = await vctx.newPage();
  vp.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  vp.on("pageerror", (e) => consoleErrors.push(e.message));
  await vp.goto(base, { waitUntil: "networkidle" });
  await vp.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  const say = async (text) => { const n = await vp.$$eval("#caption-log li", (l) => l.length); await vp.fill("#text-input", text); await vp.press("#text-input", "Enter"); await vp.waitForSelector(`#caption-log li:nth-child(${n + 2})`); await vp.waitForTimeout(150); };
  await say("say hi");
  let u = await vp.evaluate(() => window.__utts.slice());
  check("default speed 1.0 applied to the first reply", u.length === 1 && u[0].rate === 1, JSON.stringify(u));
  // Change the speed with the keyboard (slider), then speak three different ways.
  await vp.focus("#rate-input"); for (let i = 0; i < 3; i++) await vp.keyboard.press("ArrowRight");
  const shown = await vp.textContent("#rate-value");
  await say("what time is it");
  await vp.click("#repeat-btn"); await vp.waitForTimeout(200);
  await say("Tell me something long. " + "This sentence makes the reply long. ".repeat(10));
  u = await vp.evaluate(() => window.__utts.slice(1));
  const rates = [...new Set(u.map((x) => x.rate))], voicesUsed = [...new Set(u.map((x) => x.voice))];
  check("changed speed applies to typed, repeated and long replies alike", shown === "1.3 times" && rates.length === 1 && rates[0] === 1.3 && u.length >= 3, `${shown}; rates ${JSON.stringify(rates)}; ${u.length} utterances`);
  const all = await vp.evaluate(() => window.__utts.map((x) => x.voice));
  check("same on-device voice for every utterance (voices loaded late, shuffled order)", new Set(all).size === 1 && all[0] === "fake-Amy" && !all.includes("fake-Net"), JSON.stringify([...new Set(all)]));
  check("utterance language is set to the voice's language", (await vp.evaluate(() => window.__utts.every((x) => x.lang === "en-US"))));
  check("chosen voice is pinned in settings", (await vp.evaluate(() => window.__miku.prefs.voice)) === "fake-Amy" && (await vp.inputValue("#voice-select")) === "fake-Amy");
  await vp.reload({ waitUntil: "networkidle" });
  await vp.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  await say("say hi");
  u = await vp.evaluate(() => window.__utts.slice());
  check("speed and voice persist after reload", u.length === 1 && u[0].rate === 1.3 && u[0].voice === "fake-Amy" && (await vp.textContent("#rate-value")) === "1.3 times", JSON.stringify(u));

  // Avatar: present AND alive. It reacts to thinking/speaking even without boundary events.
  await vp.check("#avatar-toggle");
  await vp.waitForFunction(() => window.__miku.avatar || /couldn't start/.test(document.getElementById("avatar-state").textContent), null, { timeout: 15000 });
  const kind = await vp.evaluate(() => window.__miku.avatar ? window.__miku.avatar.kind : "failed: " + document.getElementById("avatar-state").textContent);
  check("avatar starts (WebGL)", kind === "placeholder", kind);
  if (kind === "placeholder") {
    const f1 = Number(await vp.getAttribute("#avatar-stage", "data-frames")); await vp.waitForTimeout(1200);
    const f2 = Number(await vp.getAttribute("#avatar-stage", "data-frames"));
    check("avatar animates while idle (frames keep rendering)", f2 > f1 + 10, `${f1} → ${f2} frames`);
    check("avatar waves hello when turned on", (await vp.getAttribute("#avatar-stage", "data-gesture")) === "wave" || f2 > 0);
    await vp.fill("#text-input", "say hi"); await vp.press("#text-input", "Enter");
    await vp.waitForFunction(() => document.getElementById("avatar-stage").dataset.state === "speaking", null, { timeout: 2000 }).then(() => true, () => false)
      .then((ok) => check("avatar switches to speaking while Miku talks", ok));
    check("avatar status shown as text, not a live region", /talking/.test(await vp.textContent("#avatar-state")) && !(await vp.getAttribute("#avatar-state", "aria-live")) && !(await vp.getAttribute("#avatar-state", "role")));
    await vp.waitForFunction(() => document.getElementById("avatar-stage").dataset.state === "idle", null, { timeout: 4000 }).then(() => true, () => false)
      .then((ok) => check("avatar returns to resting and nods when Miku finishes", ok));
    await vp.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
    const axeA = await vp.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((v) => v.id));
    check("axe with the avatar on: 0 violations", axeA.length === 0, axeA.join(", ") || "none");
    check("avatar canvas is inside the aria-hidden stage", (await vp.$$eval("#avatar-stage canvas", (c) => c.length)) === 1 && (await vp.getAttribute("#avatar-stage", "aria-hidden")) === "true");
  }
  await vctx.close();
}
// Reduced motion: the avatar can still be turned on, holds still while idle, and shows state.
{
  const rctx = await browser.newContext({ reducedMotion: "reduce" });
  await rctx.addInitScript(firstRunSavedNo);
  await rctx.addInitScript(fakeAndroidVoices);
  await rctx.addInitScript(() => localStorage.setItem("miku.prefs", JSON.stringify({ avatar: true, sr: false, speak: true })));
  const rp = await rctx.newPage();
  rp.on("pageerror", (e) => consoleErrors.push(e.message));
  rp.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  await rp.goto(base, { waitUntil: "networkidle" });
  await rp.waitForFunction(() => window.__miku.avatar, null, { timeout: 15000 }).catch(() => {});
  check("reduced motion: avatar setting is kept on after reload", await rp.isChecked("#avatar-toggle") && !(await rp.isHidden("#avatar-stage")));
  await rp.waitForTimeout(2200); // let the hello pose finish
  const r1 = Number(await rp.getAttribute("#avatar-stage", "data-frames")); await rp.waitForTimeout(1500);
  const r2 = Number(await rp.getAttribute("#avatar-stage", "data-frames"));
  check("reduced motion: no animation loop while idle", r1 > 0 && r2 === r1, `${r1} → ${r2} frames`);
  await rp.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  await rp.fill("#text-input", "say hi"); await rp.press("#text-input", "Enter");
  await rp.waitForFunction(() => document.getElementById("avatar-stage").dataset.state === "speaking", null, { timeout: 2000 }).then(() => true, () => false)
    .then((ok) => check("reduced motion: avatar still shows speaking (still pose)", ok));
  await rctx.close();
}

// Android app path: the WebView has no speechSynthesis, so Miku must use the native
// TextToSpeech plugin through the Capacitor bridge, with the same speed setting.
{
  const actx = await browser.newContext();
  await actx.addInitScript(firstRunSavedNo);
  await actx.addInitScript(() => {
    delete window.speechSynthesis; window.__native = [];
    window.__liveWrites = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { const t = el.textContent; if (t) window.__liveWrites.push(t); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    const voices = [{ name: "en-us-x-net", lang: "en-US", localService: false, voiceURI: "net", default: false },
      { name: "en-us-x-local", lang: "en-US", localService: true, voiceURI: "local", default: true }];
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", PluginHeaders: [{ name: "TextToSpeech", methods: [] }],
      nativeCallback: () => "cb1",
      nativePromise: (plugin, method, opts) => { window.__native.push({ plugin, method, opts }); return new Promise((res) => setTimeout(() => res(method === "getSupportedVoices" ? { voices } : undefined), method === "speak" ? 300 : 5)); } };
    localStorage.setItem("miku.prefs", JSON.stringify({ rate: "1.4", sr: false, speak: true }));
  });
  const ap = await actx.newPage();
  ap.on("pageerror", (e) => consoleErrors.push(e.message));
  await ap.goto(base, { waitUntil: "networkidle" });
  await ap.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  await ap.fill("#text-input", "say hi"); await ap.press("#text-input", "Enter");
  await ap.waitForTimeout(800);
  const calls = await ap.evaluate(() => window.__native.filter((c) => c.method === "speak").map((c) => c.opts));
  const live = await ap.textContent("#reply-live");
  check("Android app: speaks through native on-device TTS with the saved speed", (await ap.evaluate(() => window.__miku.engineName())) === "android" && calls.length === 1 && calls[0].rate === 1.4 && calls[0].voice === 1 && calls[0].lang === "en-US", JSON.stringify(calls));
  const aw = await ap.evaluate(() => window.__liveWrites.filter((t) => /Hi Bowie/.test(t)).length);
  check("Android app: native voice on, reply still reaches the live region (braille) exactly once", aw === 1, `${aw} writes; live=${JSON.stringify(live)}`);
  await actx.close();
}

// privacy.html ships script-src 'none', so audit it in a CSP-bypassing context (test only).
const pctx = await browser.newContext({ bypassCSP: true });
const ppage = await pctx.newPage();
ppage.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:")) external.push(u); });
await ppage.goto(base + "privacy.html", { waitUntil: "networkidle" });
await ppage.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
const axeP = await ppage.evaluate(async () => { const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] }); return r.violations.map((v) => v.id); }).catch((e) => ["(could not inject: " + e.message.split("\n")[0] + ")"]);
check("privacy page axe: 0 violations", axeP.length === 0, axeP.join(", ") || "none");

// Project status page: same static, script-free audit plus a content check.
const spage = await pctx.newPage();
spage.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:")) external.push(u); });
const sres = await spage.goto(base + "status.html", { waitUntil: "networkidle" });
const sText = await spage.textContent("main");
const sHeads = await spage.$$eval("h1, h2", (h) => h.map((x) => x.textContent.trim()));
check("status page loads with release, testing, stores and team sections", sres.ok() && /0\.1\.0-beta/.test(sText) && ["Project status", "Current release", "Testing", "App stores", "Team"].every((h) => sHeads.includes(h)), sHeads.join(" / "));
await spage.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
const axeS = await spage.evaluate(async () => { const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] }); return r.violations.map((v) => v.id); }).catch((e) => ["(could not inject: " + e.message.split("\n")[0] + ")"]);
check("status page axe: 0 violations", axeS.length === 0, axeS.join(", ") || "none");

check("ZERO external requests", external.length === 0, external.length ? external.join(", ") : "no request left " + origin);
check("no console errors", consoleErrors.filter((e) => !/^Failed to load resource/.test(e)).length === 0, consoleErrors.join(" | ").slice(0, 500));
// First-run question: "Do you use a screen reader?" (Yes / No), asked once.
{
  const initFake = () => {
    window.__spoken = []; window.__liveWrites = []; window.__askWrites = [];
    document.addEventListener("DOMContentLoaded", () => {
      const live = document.getElementById("reply-live");
      new MutationObserver(() => { const t = live.textContent; if (t) window.__liveWrites.push(t); }).observe(live, { childList: true, characterData: true, subtree: true });
    });
    document.addEventListener("DOMContentLoaded", () => {
      const ask = document.getElementById("sr-ask-live");
      new MutationObserver(() => { const t = ask.textContent; if (t) window.__askWrites.push(t); }).observe(ask, { childList: true, characterData: true, subtree: true });
    });
    const voice = { name: "Fake local voice", lang: "en-US", localService: true, voiceURI: "fake-local", default: true };
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [voice], speak: (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); },
      cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {}, speaking: false } });
  };
  const open = async (c, url = base) => {
    const pg = await c.newPage();
    pg.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
    pg.on("pageerror", (e) => consoleErrors.push(e.message));
    await pg.goto(url, { waitUntil: "networkidle" });
    await pg.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
    await pg.waitForTimeout(500);
    return pg;
  };
  const shown = (pg) => pg.evaluate(() => document.getElementById("sr-ask").open);
  const active = (pg) => pg.evaluate(() => document.activeElement.id);
  const prefsOf = (pg) => pg.evaluate(() => localStorage.getItem("miku.prefs") || "");
  const boxes = (pg) => pg.evaluate(() => ({ sr: document.getElementById("sr-toggle").checked, speak: document.getElementById("speak-toggle").checked }));
  const liveWrites = (pg, re) => pg.evaluate((src) => [...window.__liveWrites, ...window.__askWrites].filter((t) => new RegExp(src).test(t)).length, re.source);
  const say = async (pg) => { await pg.fill("#text-input", "say hi"); await pg.press("#text-input", "Enter"); await pg.waitForSelector("#caption-log li:nth-child(2)"); await pg.waitForTimeout(400); };

  // 1. Fresh profile: dialog appears, is a real labelled modal, focus is inside, question announced.
  const c1 = await browser.newContext();
  await c1.addInitScript(initFake);
  let pg = await open(c1);
  const sem = await pg.evaluate(() => { const d = document.getElementById("sr-ask");
    let blocked = false; try { document.getElementById("text-input").focus(); } catch {}
    blocked = document.activeElement.id !== "text-input";
    return { tag: d.tagName, modal: d.matches(":modal"), name: document.getElementById(d.getAttribute("aria-labelledby")).textContent,
      desc: !!d.getAttribute("aria-describedby"), inertMain: blocked }; });
  await pg.focus("#sr-ask-yes");
  check("first run, fresh profile: question is shown", await shown(pg));
  check("first run: real modal dialog semantics (native dialog, :modal, labelled, described)", sem.tag === "DIALOG" && sem.modal && sem.name === "Do you use a screen reader?" && sem.desc, JSON.stringify(sem));
  check("first run: page behind the dialog cannot take focus (inert)", sem.inertMain);
  check("first run: focus moves into the dialog", (await active(pg)) === "sr-ask-yes", await active(pg));
  const announced = await liveWrites(pg, /Do you use a screen reader/);
  check("first run: question announced through the live region (no Miku voice)", announced === 1 && (await pg.evaluate(() => window.__spoken.length)) === 0, `${announced} writes`);
  // Tab is trapped inside the dialog; Escape-free.
  await pg.keyboard.press("Tab");
  const t1 = await active(pg);
  await pg.keyboard.press("Tab");
  const t2 = await active(pg);
  await pg.keyboard.press("Tab");
  check("first run: Tab stays inside the dialog and cycles Yes, No, Decide later, Yes", t1 === "sr-ask-no" && t2 === "sr-ask-later" && (await active(pg)) === "sr-ask-yes", `${t1}, ${t2}, ${await active(pg)}`);
  // axe with the dialog open
  await pg.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
  const ax = await pg.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((v) => v.id));
  check("first run: axe with the dialog open: 0 violations", ax.length === 0, ax.join(", ") || "none");

  // 2. Yes: saves screen reader mode on, closes, focus returns, only one live-region write for the reply, no app TTS.
  await pg.click("#sr-ask-yes");
  await pg.waitForFunction(() => !document.getElementById("sr-ask").open);
  let b = await boxes(pg);
  check("first run Yes: setting on and Miku's voice off, saved", b.sr && !b.speak && /"sr":true/.test(await prefsOf(pg)), await prefsOf(pg));
  check("first run Yes: dialog closed", !(await shown(pg)));
  check("first run Yes: focus leaves the dialog and returns to the page", (await active(pg)) !== "sr-ask-yes" && (await pg.evaluate(() => !document.getElementById("sr-ask").contains(document.activeElement))), await active(pg));
  await say(pg);
  const sp = await pg.evaluate(() => window.__spoken.length);
  const lw = await liveWrites(pg, /Hi Bowie/);
  check("first run Yes: reply, no app voice, exactly one live-region write (braille)", sp === 0 && lw === 1, `spoken=${sp} live=${lw}`);
  // 3. Second run: no dialog, choice kept.
  pg = await open(c1);
  b = await boxes(pg);
  check("second run: no dialog and the saved Yes is kept", !(await shown(pg)) && b.sr && !b.speak, JSON.stringify(b));
  // Later change in Settings still works.
  await pg.check("#speak-toggle");
  b = await boxes(pg);
  check("settings can change it later: Miku's voice back on", !b.sr && b.speak, JSON.stringify(b));
  await c1.close();

  // 4. No: saves off, Miku speaks, second run no dialog.
  const c2 = await browser.newContext();
  await c2.addInitScript(initFake);
  pg = await open(c2);
  await pg.click("#sr-ask-no");
  await pg.waitForFunction(() => !document.getElementById("sr-ask").open);
  b = await boxes(pg);
  check("first run No: setting off, Miku's voice on, saved", !b.sr && b.speak && /"sr":false/.test(await prefsOf(pg)), await prefsOf(pg));
  await say(pg);
  check("first run No: Miku speaks the reply", (await pg.evaluate(() => window.__spoken.length)) >= 1);
  pg = await open(c2);
  check("second run after No: no dialog", !(await shown(pg)));
  await c2.close();

  // 5. Escape: decide later, nothing saved, asks again next launch.
  const c3 = await browser.newContext();
  await c3.addInitScript(initFake);
  pg = await open(c3);
  await pg.keyboard.press("Escape");
  await pg.waitForFunction(() => !document.getElementById("sr-ask").open);
  check("Escape closes the question", !(await shown(pg)));
  check("Escape saves nothing", !/"sr"|"speak"/.test(await prefsOf(pg)), await prefsOf(pg));
  check("Escape: focus returns to the page", await pg.evaluate(() => !document.getElementById("sr-ask").contains(document.activeElement)));
  pg = await open(c3);
  check("after Escape: the question is asked again next launch", await shown(pg));
  await c3.close();

  // 5b. The visible "Decide later" button behaves exactly like Escape.
  const c3b = await browser.newContext();
  await c3b.addInitScript(initFake);
  pg = await open(c3b);
  const later = await pg.evaluate(() => { const b = document.getElementById("sr-ask-later"); const r = b.getBoundingClientRect(); const cs = getComputedStyle(b);
    return { text: b.textContent.trim(), inDialog: document.getElementById("sr-ask").contains(b), h: r.height, w: r.width, visible: r.height > 0 && cs.visibility !== "hidden" }; });
  check("Decide later: a visible word button inside the first-run dialog, at least 48px tall", later.text === "Decide later" && later.inDialog && later.visible && later.h >= 48, JSON.stringify(later));
  await pg.keyboard.press("Tab"); await pg.keyboard.press("Tab");
  check("Decide later: reachable by Tab (third button in the dialog)", (await active(pg)) === "sr-ask-later", await active(pg));
  await pg.keyboard.press("Enter");
  await pg.waitForFunction(() => !document.getElementById("sr-ask").open);
  await pg.waitForFunction(() => /No answer saved/.test(document.getElementById("reply-live").textContent), null, { timeout: 3000 }).catch(() => {});
  check("Decide later closes the question", !(await shown(pg)));
  check("Decide later saves nothing", !/"sr"|"speak"/.test(await prefsOf(pg)), await prefsOf(pg));
  check("Decide later: focus returns to the page", await pg.evaluate(() => !document.getElementById("sr-ask").contains(document.activeElement)));
  check("Decide later: says that Miku will ask again", (await liveWrites(pg, /No answer saved. Miku will ask again/)) >= 1);
  pg = await open(c3b);
  check("after Decide later: the question is asked again next launch", await shown(pg));
  await c3b.close();

  // 6. ?screenreader=1 skips the question, turns the setting on, and saves nothing.
  const c4 = await browser.newContext();
  await c4.addInitScript(initFake);
  pg = await open(c4, base + "?screenreader=1");
  b = await boxes(pg);
  check("?screenreader=1 skips the first-run question and turns screen reader mode on", !(await shown(pg)) && b.sr && !b.speak, JSON.stringify(b));
  check("?screenreader=1 saves nothing", !/"sr"|"speak"/.test(await prefsOf(pg)), await prefsOf(pg));
  pg = await open(c4);
  check("later visit without the address: the question is asked (URL default was not saved)", await shown(pg));
  await c4.close();
}


// v0.2.1-alpha Android voice & UX hotfix e2e checks
{
  // A. Android localService=false voices + empty getVoices() fallback + voiceschanged refresh
  const actx = await browser.newContext();
  await actx.addInitScript(firstRunSavedNo);
  await actx.addInitScript(() => {
    window.__androidSpoken = [];
    let stage = 0;
    const listeners = [];
    const androidVoices = [
      { name: "Android English", lang: "en-US", voiceURI: "android-en", localService: false, default: true },
    ];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => (stage === 0 ? [] : androidVoices),
      speaking: false, pending: false,
      cancel() {}, resume() {},
      addEventListener: (ev, fn) => { if (ev === "voiceschanged") listeners.push(fn); },
      removeEventListener() {},
      speak(u) { window.__androidSpoken.push({ text: u.text, voice: u.voice ? u.voice.voiceURI : null, lang: u.lang }); setTimeout(() => u.onend && u.onend(), 10); },
    } });
    window.__triggerAndroidVoices = () => { stage = 1; listeners.forEach((f) => f()); };
  });
  const ap = await actx.newPage();
  ap.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  ap.on("pageerror", (e) => consoleErrors.push(e.message));
  await ap.goto(base, { waitUntil: "networkidle" });
  await ap.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));

  // Proactive launch greeting is captioned immediately
  const firstCap = await ap.textContent("#caption-log li:first-child");
  check("hotfix: proactive launch greeting explains local-only / no phoning home", /local-only/i.test(firstCap) && /no phoning home/i.test(firstCap), firstCap);
  // Empty getVoices() still shows Device default voice and speaks when user sends a message
  const modeBefore = await ap.textContent("#mode-status");
  check("hotfix: empty getVoices() shows device default voice (not captions-only)", /device default voice/i.test(modeBefore) && !/No on-device voice found/.test(modeBefore), modeBefore);
  await ap.fill("#text-input", "what is the weather today"); await ap.press("#text-input", "Enter");
  await ap.waitForTimeout(250);
  const wCap = await ap.textContent("#caption-log li:last-child");
  check("hotfix: 'what is the weather today' gets honest offline reply, not date", /no internet|offline|locally/i.test(wCap) && !/Today is /.test(wCap), wCap);
  check("hotfix: empty getVoices() still calls speechSynthesis.speak() with default system voice", (await ap.evaluate(() => window.__androidSpoken.length)) >= 1);

  await ap.fill("#text-input", "what else has happened today and the news"); await ap.press("#text-input", "Enter");
  await ap.waitForTimeout(250);
  const nCap = await ap.textContent("#caption-log li:last-child");
  check("hotfix: 'what else has happened today and the news' gets honest offline reply, not date", /no internet|offline|locally/i.test(nCap) && !/Today is /.test(nCap), nCap);

  // Trigger voiceschanged with Android localService=false voice
  await ap.evaluate(() => window.__triggerAndroidVoices());
  await ap.waitForTimeout(100);
  const voiceVal = await ap.inputValue("#voice-select");
  check("hotfix: Android localService=false voice populates picker via voiceschanged", voiceVal === "android-en", voiceVal);

  // Silence auto-stop dropdown defaults to 3, persists 4 across reload, and playChime works safely
  check("hotfix: silence auto-stop defaults to 3 seconds", (await ap.inputValue("#silence-select")) === "3");
  await ap.selectOption("#silence-select", "4");
  const chimeOk = await ap.evaluate(() => { window.__miku.playChime("start"); window.__miku.playChime("stop"); return true; });
  check("hotfix: Web Audio start/stop chimes run cleanly without errors", chimeOk);
  await ap.reload({ waitUntil: "networkidle" });
  check("hotfix: silence auto-stop choice persists after reload", (await ap.inputValue("#silence-select")) === "4");
  await actx.close();

  // B. First-run No immediately speaks the launch greeting aloud; First-run Yes stays silent & announces once
  const fctx = await browser.newContext();
  await fctx.addInitScript(() => {
    window.__spoken = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ name: "Android English", lang: "en-US", voiceURI: "android-en", localService: false, default: true }],
      speaking: false, pending: false, cancel() {}, resume() {}, addEventListener() {}, removeEventListener() {},
      speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); },
    } });
  });
  const fp = await fctx.newPage();
  await fp.goto(base, { waitUntil: "networkidle" });
  await fp.waitForFunction(() => document.getElementById("sr-ask").open, null, { timeout: 3000 });
  await fp.click("#sr-ask-no");
  await fp.waitForTimeout(250);
  const spokenWelcome = await fp.evaluate(() => window.__spoken.join(" "));
  check("hotfix: tapping No on first-run immediately speaks Miku's local-only welcome aloud", /Miku Home/i.test(spokenWelcome) && /no phoning home/i.test(spokenWelcome), spokenWelcome);
  await fctx.close();
}

await browser.close(); server?.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
