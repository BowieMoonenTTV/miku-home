// End-to-end test of optional faster-whisper speech recognition and confirm-and-retry
// against a MOCK faster-whisper server on 127.0.0.1. The browser only talks to the Miku Home
// server (same origin). No real faster-whisper, CyberPower PC, Orca, braille or Bowie speech.
import { chromium } from "playwright-core";
import { createMikuServer } from "../server/server.js";
import { createMockWhisper } from "./mock-whisper.mjs";

const exe = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const whisper = createMockWhisper(); const whisperUrl = await whisper.start();
const listen = async (srv) => { await new Promise((r) => srv.listen(0, "127.0.0.1", r)); return "http://127.0.0.1:" + srv.address().port + "/"; };
const relayServer = createMikuServer({ haUrl: "", ollamaUrl: "", whisperUrl, whisperTranscribeTimeoutMs: 6000 }); const base = await listen(relayServer);
const plainServer = createMikuServer({ haUrl: "", ollamaUrl: "", whisperUrl: "" }); const plainBase = await listen(plainServer);
const asleepServer = createMikuServer({ haUrl: "", ollamaUrl: "", whisperUrl: "http://127.0.0.1:9" }); const asleepBase = await listen(asleepServer);
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const results = [], consoleErrors = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? "  — " + detail : "")); };

async function open(url, { prefs } = {}) {
  const ctx = await browser.newContext({ permissions: ["microphone"] });
  await ctx.addInitScript((p) => {
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [], speaking: false, pending: false, cancel() {}, addEventListener() {}, removeEventListener() {}, speak() {} } });
    window.__live = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { if (el.textContent) window.__live.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    const seeded = { sr: false, speak: true, ...(p || {}) };
    if (!sessionStorage.getItem("seeded")) { if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", JSON.stringify(seeded)); sessionStorage.setItem("seeded", "1"); }
  }, prefs || null);
  const page = await ctx.newPage();
  const own = new URL(url).origin, external = [];
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(own) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  page.on("pageerror", (e) => consoleErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) consoleErrors.push(m.text()); });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  await page.evaluate(() => { document.getElementById("whisper-settings").open = true; });
  return { ctx, page, external };
}
const captions = (page) => page.$$eval("#caption-log li", (ls) => ls.map((l) => l.textContent));
const live = (page) => page.evaluate(() => window.__live.slice());
const waitLive = (page, re, timeout = 4000) => page.waitForFunction((src) => window.__live.some((t) => new RegExp(src).test(t)), re.source, { timeout }).then(() => true, () => false);
const waitCaption = (page, re, timeout = 15000) => page.waitForFunction((src) => [...document.querySelectorAll("#caption-log li")].some((l) => new RegExp(src).test(l.textContent)), re.source, { timeout }).then(() => true, () => false);
const countLive = async (page, re) => (await live(page)).filter((t) => re.test(t)).length;
async function say(page, text) { await page.fill("#text-input", text); await page.press("#text-input", "Enter"); }
async function speakOnce(page) {
  await page.click("#speak-btn");
  await page.waitForFunction(() => document.getElementById("speak-btn").getAttribute("aria-pressed") === "true", null, { timeout: 10000 });
  await page.waitForTimeout(800);
  await page.click("#speak-btn");
}

// 1. Off by default, labelled controls, keyboard reachable, nothing sent to faster-whisper.
{
  const { ctx, page, external } = await open(base);
  check("speech: off by default", !(await page.isChecked("#whisper-enabled")) && !(await page.isChecked("#confirm-speech")) && /Local speech: off/.test(await page.textContent("#whisper-status")));
  const labels = await page.evaluate(() => ({
    toggle: document.getElementById("whisper-enabled").labels[0]?.textContent,
    model: document.getElementById("whisper-model").labels[0]?.textContent,
    language: document.getElementById("whisper-language").labels[0]?.textContent,
    summary: document.querySelector("#whisper-settings summary").textContent,
    confirm: document.getElementById("confirm-speech").labels[0]?.textContent,
  }));
  check("speech: checkbox, model, language and confirm have labels; summary says off by default",
    /Use faster-whisper on my CyberPower PC/.test(labels.toggle) && /Speech model name/.test(labels.model) && /Speech language/.test(labels.language)
    && /off by default/.test(labels.summary) && /Confirm what Miku heard before sending/.test(labels.confirm), JSON.stringify(labels));
  await page.evaluate(() => document.querySelector("#whisper-settings summary").focus());
  const order = [];
  for (let i = 0; i < 5; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => document.activeElement.id)); }
  check("speech: settings reachable by keyboard in order", JSON.stringify(order) === JSON.stringify(["whisper-enabled", "whisper-model", "whisper-language", "whisper-save", "whisper-check"]), order.join(", "));
  await say(page, "say hi");
  await waitCaption(page, /Hi Bowie, it's Miku/);
  check("speech: while off, nothing is sent to the speech relay", whisper.requests.length === 0, whisper.requests.length + " requests");
  check("speech: confirm panel hidden while off", await page.isHidden("#speech-confirm"));
  check("speech: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 2. Turn on, check awake, record, transcribe; answer from mock, announced once.
{
  const { ctx, page, external } = await open(base);
  await page.focus("#whisper-enabled"); await page.keyboard.press("Space");
  check("speech: turning on is confirmed in captions and announced once", await waitCaption(page, /Local speech recognition on the CyberPower PC is on/) && await waitLive(page, /Local speech recognition on the CyberPower PC is on/)
    && (await countLive(page, /CyberPower PC is on/)) === 1);
  check("speech: mode line shows local speech", await page.waitForFunction(() => /Local speech \(CyberPower PC\)/.test(document.getElementById("mode-status").textContent), null, { timeout: 5000 }).then(() => true, () => false), await page.textContent("#mode-status"));
  await page.click("#whisper-check");
  check("speech: check result 'awake' is captioned and announced once", await waitCaption(page, /The CyberPower PC is awake and faster-whisper is ready/)
    && await waitLive(page, /faster-whisper is ready/) && (await countLive(page, /faster-whisper is ready/)) === 1, (await live(page)).join(" | "));
  check("speech: status text shows awake", /awake/.test(await page.textContent("#whisper-status")));
  whisper.setTranscript("say hi");
  await speakOnce(page);
  const answered = await waitCaption(page, /Miku: Hi Bowie, it's Miku\./, 20000);
  check("speech: mock transcript is used and the reply is captioned", answered, (await captions(page)).slice(-3).join(" | "));
  check("speech: transcribing was captioned", (await captions(page)).some((c) => /Transcribing what you said/.test(c)));
  const posts = whisper.requests.filter((r) => r.path === "/v1/audio/transcriptions");
  check("speech: audio went through the same-origin relay as multipart", posts.length >= 1 && posts.at(-1).multipart && posts.at(-1).size > 0, JSON.stringify(posts.at(-1)));
  await page.fill("#whisper-model", "bad model"); await page.click("#whisper-save");
  check("speech: invalid model name shows error text next to the field and moves focus there", /Error: That model name isn't valid/.test(await page.textContent("#whisper-model-error"))
    && (await page.getAttribute("#whisper-model", "aria-invalid")) === "true" && (await page.evaluate(() => document.activeElement.id)) === "whisper-model");
  await page.fill("#whisper-model", "Systran/faster-whisper-small"); await page.fill("#whisper-language", "en"); await page.click("#whisper-save");
  check("speech: saved in prefs on this device", /"whisper":\{"enabled":true,"model":"Systran\/faster-whisper-small","language":"en"\}/.test(await page.evaluate(() => localStorage.getItem("miku.prefs"))), await page.evaluate(() => localStorage.getItem("miku.prefs")));
  check("speech: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 3. Slow transcription times out and falls back to on-device listening.
{
  const { ctx, page } = await open(base, { prefs: { whisper: { enabled: true, model: "Systran/faster-whisper-small", language: "" } } });
  whisper.setMode("slow", 8000);
  await speakOnce(page);
  const fb = await waitCaption(page, /took too long to transcribe/, 20000);
  check("speech: timeout is captioned and falls back toward on-device listening or typing", fb && ((await captions(page)).some((c) => /listen on this device instead|type instead|Loading the on-device speech model|Listening/.test(c))), (await captions(page)).slice(-4).join(" | "));
  whisper.setMode("ok");
  await ctx.close();
}

// 4. CyberPower PC asleep: fallback, typed input keeps working.
{
  const { ctx, page, external } = await open(asleepBase, { prefs: { whisper: { enabled: true, model: "Systran/faster-whisper-small", language: "" } } });
  await page.click("#whisper-check");
  check("speech: check while asleep says asleep, captioned and announced", await waitCaption(page, /The CyberPower PC is asleep or switched off/) && /asleep/.test(await page.textContent("#whisper-status")));
  await speakOnce(page);
  const fb = await waitCaption(page, /listen on this device instead/, 20000);
  check("speech: asleep: fallback caption after recording", fb, (await captions(page)).slice(-4).join(" | "));
  await say(page, "say hi");
  check("speech: typed fallback keeps working while asleep", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./));
  check("speech: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 5. Server without the relay: clear "not set up" message.
{
  const { ctx, page } = await open(plainBase, { prefs: { whisper: { enabled: true, model: "Systran/faster-whisper-small", language: "" } } });
  await page.click("#whisper-check");
  check("speech: no relay: check explains it needs the Miku Home server", await waitCaption(page, /isn't set up to reach faster-whisper/));
  await ctx.close();
}

// 6. Confirm-and-retry: Send, Edit, Try again, Cancel. Off by default already checked.
{
  const { ctx, page } = await open(base, { prefs: { confirmSpeech: true, speak: true, sr: false } });
  check("speech: confirm setting is on from prefs", await page.isChecked("#confirm-speech"));
  await page.evaluate(() => window.__miku.afterSpeech("say hi"));
  check("speech: confirm panel appears with the transcript and no timeout dismiss", await page.waitForSelector("#speech-confirm:not([hidden])").then(() => true, () => false)
    && /say hi/.test(await page.textContent("#speech-confirm-text")));
  check("speech: heard text is captioned and announced once", await waitCaption(page, /Miku heard: say hi/) && await waitLive(page, /Miku heard: say hi/) && (await countLive(page, /Miku heard: say hi/)) === 1);
  const names = await page.evaluate(() => ["speech-confirm-send", "speech-confirm-edit", "speech-confirm-retry", "speech-confirm-cancel"].map((id) => document.getElementById(id).textContent));
  check("speech: confirm buttons are Send, Edit, Try again, Cancel", JSON.stringify(names) === JSON.stringify(["Send", "Edit", "Try again", "Cancel"]), names.join(", "));
  const box = await page.locator("#speech-confirm-send").boundingBox();
  check("speech: confirm Send target is large", box && box.height >= 48 && box.width >= 48, box ? `${Math.round(box.width)}x${Math.round(box.height)}` : "missing");
  await page.waitForTimeout(1200);
  check("speech: confirm panel stays until a choice is made", !(await page.isHidden("#speech-confirm")));
  await page.click("#speech-confirm-cancel");
  check("speech: Cancel sends nothing", await waitCaption(page, /Cancelled. Nothing was sent/) && !(await captions(page)).some((c) => /^Bowie: say hi/.test(c)));
  await page.evaluate(() => window.__miku.afterSpeech("say hi"));
  await page.waitForSelector("#speech-confirm:not([hidden])");
  await page.click("#speech-confirm-edit");
  check("speech: Edit puts the transcript in the message box and focuses it", (await page.inputValue("#text-input")) === "say hi" && (await page.evaluate(() => document.activeElement.id)) === "text-input");
  await page.fill("#text-input", "");
  await page.evaluate(() => window.__miku.afterSpeech("what time is it"));
  await page.waitForSelector("#speech-confirm:not([hidden])");
  await page.click("#speech-confirm-retry");
  check("speech: Try again starts listening", await page.waitForFunction(() => document.getElementById("speak-btn").getAttribute("aria-pressed") === "true", null, { timeout: 120000 }).then(() => true, () => false), await page.textContent("#stt-status"));
  if ((await page.getAttribute("#speak-btn", "aria-pressed")) === "true") await page.click("#speak-btn");
  await page.waitForFunction(() => document.getElementById("speak-btn").getAttribute("aria-pressed") === "false", null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => window.__miku.afterSpeech("say hi"));
  await page.waitForSelector("#speech-confirm:not([hidden])");
  await page.focus("#speech-confirm-send"); await page.keyboard.press("Enter");
  check("speech: Send delivers the confirmed transcript", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./) && (await captions(page)).some((c) => /^Bowie: say hi/.test(c)));
  await say(page, "help");
  check("speech: typed messages skip confirm and send as usual", await waitCaption(page, /Miku: In standalone mode/) && await page.isHidden("#speech-confirm"));
  await ctx.close();
}

// 6b. Turning faster-whisper off during a recording does not upload the audio.
{
  const { ctx, page } = await open(base, { prefs: { whisper: { enabled: true, model: "Systran/faster-whisper-small", language: "" } } });
  const before = whisper.requests.filter((r) => r.path === "/v1/audio/transcriptions").length;
  await page.click("#speak-btn");
  await page.waitForFunction(() => document.getElementById("speak-btn").getAttribute("aria-pressed") === "true", null, { timeout: 10000 });
  await page.uncheck("#whisper-enabled");
  await page.waitForTimeout(600);
  await page.click("#speak-btn");
  check("speech: turning faster-whisper off during recording does not upload audio", await waitCaption(page, /recording was not sent/)
    && whisper.requests.filter((r) => r.path === "/v1/audio/transcriptions").length === before);
  await ctx.close();
}

// 6c. Speak during a pending transcription does not start a second recording.
{
  const { ctx, page } = await open(base, { prefs: { whisper: { enabled: true, model: "Systran/faster-whisper-small", language: "" } } });
  whisper.setMode("slow", 2500);
  await speakOnce(page);
  await page.click("#speak-btn");
  check("speech: Speak during transcription waits instead of starting another recording", /Still processing what you said/.test(await page.textContent("#stt-status"))
    && (await page.getAttribute("#speak-btn", "aria-pressed")) === "false");
  await waitCaption(page, /Miku: Hi Bowie, it's Miku\./, 20000);
  whisper.setMode("ok");
  await ctx.close();
}

// 7. Confirm stays off: speech transcript is sent immediately.
{
  const { ctx, page } = await open(base);
  await page.evaluate(() => window.__miku.afterSpeech("say hi"));
  check("speech: with confirm off, a transcript is sent without the confirm panel", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./) && await page.isHidden("#speech-confirm"));
  await ctx.close();
}

// 8. Screen reader mode: states reach the live region, Miku's voice stays silent.
{
  const ctx = await browser.newContext({ permissions: ["microphone"] });
  await ctx.addInitScript(() => {
    window.__spoken = [];
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [{ name: "Test voice", lang: "en-US", voiceURI: "test", localService: true, default: true }], speaking: false, pending: false, cancel() {}, addEventListener() {}, removeEventListener() {},
      speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend({}), 10); } } });
    window.__live = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { if (el.textContent) window.__live.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", JSON.stringify({ sr: true, speak: false, whisper: { enabled: true }, confirmSpeech: true }));
  });
  const page = await ctx.newPage();
  await page.goto(asleepBase, { waitUntil: "networkidle" });
  await page.evaluate(() => { document.getElementById("whisper-settings").open = true; });
  await page.click("#whisper-check");
  await waitCaption(page, /asleep or switched off/);
  const asleepLive = await waitLive(page, /asleep or switched off/);
  await page.evaluate(() => window.__miku.afterSpeech("say hi"));
  await waitCaption(page, /Miku heard: say hi/);
  const heardLive = await waitLive(page, /Miku heard: say hi/);
  await page.waitForTimeout(400);
  const spoken = await page.evaluate(() => window.__spoken);
  check("speech: screen reader mode: asleep and confirm states reach the live region", asleepLive && heardLive, (await live(page)).join(" | "));
  check("speech: screen reader mode: Miku's voice never speaks (no double speech)", spoken.length === 0, spoken.join(" | "));
  await ctx.close();
}

// 9. axe with speech settings and confirm panel open.
{
  const { ctx, page } = await open(base, { prefs: { whisper: { enabled: true }, confirmSpeech: true } });
  await page.fill("#whisper-model", "bad model"); await page.click("#whisper-save");
  await page.evaluate(() => window.__miku.afterSpeech("say hi"));
  await page.waitForSelector("#speech-confirm:not([hidden])");
  await page.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => x.id));
  check("speech settings and confirm panel open: axe 0 violations", v.length === 0, v.join(", ") || "none");
  await ctx.close();
}

// 10. Service worker never caches relay answers.
{
  const sw = await (await fetch(base + "sw.js")).text();
  check("speech: service worker skips stt/ and precaches the new modules", /\/stt\//.test(sw) && /js\/whisper\.js/.test(sw) && /js\/whisper-ui\.js/.test(sw) && /js\/speech-confirm\.js/.test(sw) && /miku-v0\.2\.1-5/.test(sw));
}

// 11. Direct relay checks: allowlist, same-origin, sleeping.
{
  const health = await fetch(base + "stt/health");
  check("speech: relay health is awake through same origin", health.ok);
  check("speech: blocked path is refused", (await fetch(base + "stt/v1/audio/translations", { method: "POST" })).status === 404);
  check("speech: cross-origin is refused", (await fetch(base + "stt/health", { headers: { Origin: "https://evil.example" } })).status === 403);
  const asleep = await fetch(asleepBase + "stt/health");
  check("speech: asleep relay returns 503 sleeping with marker", asleep.status === 503 && asleep.headers.get("x-miku-stt-proxy") === "1" && (await asleep.json()).error === "sleeping");
  const plain = await fetch(plainBase + "stt/health");
  check("speech: unset MIKU_WHISPER_URL is a clean not-configured error", plain.status === 503 && (await plain.json()).error === "not-configured");
}

check("speech: no console errors", consoleErrors.length === 0, consoleErrors.join(" | ").slice(0, 400));
await browser.close(); relayServer.close(); plainServer.close(); asleepServer.close(); whisper.stop();
const failed = results.filter((r) => !r.ok).length;
console.log("\n" + (results.length - failed) + "/" + results.length + " speech checks passed");
process.exit(failed ? 1 : 0);
