// End-to-end test of the optional local AI on the CyberPower PC against a MOCK Ollama on
// 127.0.0.1. The browser only ever talks to the Miku Home server (same origin); the server's
// relay talks to the mock. No real Ollama, no CyberPower PC and no external requests are used.
import { chromium } from "playwright-core";
import { createMikuServer } from "../server/server.js";
import { createMockOllama } from "./mock-ollama.mjs";

const exe = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const ollama = createMockOllama(); const ollamaUrl = await ollama.start();
const listen = async (srv) => { await new Promise((r) => srv.listen(0, "127.0.0.1", r)); return "http://127.0.0.1:" + srv.address().port + "/"; };
const relayServer = createMikuServer({ haUrl: "", ollamaUrl, aiAnswerTimeoutMs: 6000 }); const base = await listen(relayServer);
const plainServer = createMikuServer({ haUrl: "", ollamaUrl: "" }); const plainBase = await listen(plainServer);
// A relay pointed at a port where nothing listens: the CyberPower PC is "asleep".
const asleepServer = createMikuServer({ haUrl: "", ollamaUrl: "http://127.0.0.1:9" }); const asleepBase = await listen(asleepServer);
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const results = [], consoleErrors = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? "  — " + detail : "")); };

async function open(url, { prefs } = {}) {
  const ctx = await browser.newContext();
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
  await page.evaluate(() => { document.getElementById("ai-settings").open = true; });
  return { ctx, page, external };
}
const captions = (page) => page.$$eval("#caption-log li", (ls) => ls.map((l) => l.textContent));
const live = (page) => page.evaluate(() => window.__live.slice());
const waitLive = (page, re, timeout = 4000) => page.waitForFunction((src) => window.__live.some((t) => new RegExp(src).test(t)), re.source, { timeout }).then(() => true, () => false);
const waitCaption = (page, re, timeout = 15000) => page.waitForFunction((src) => [...document.querySelectorAll("#caption-log li")].some((l) => new RegExp(src).test(l.textContent)), re.source, { timeout }).then(() => true, () => false);
const countLive = async (page, re) => (await live(page)).filter((t) => re.test(t)).length;
async function say(page, text) { await page.fill("#text-input", text); await page.press("#text-input", "Enter"); }

// 1. Off by default, labelled controls, keyboard reachable, nothing sent to Ollama.
{
  const { ctx, page, external } = await open(base);
  check("AI: off by default", !(await page.isChecked("#ai-enabled")) && /Standalone/.test(await page.textContent("#mode-status")) && /Local AI: off/.test(await page.textContent("#ai-status")));
  const labels = await page.evaluate(() => ({
    toggle: document.getElementById("ai-enabled").labels[0]?.textContent, model: document.getElementById("ai-model").labels[0]?.textContent,
    summary: document.querySelector("#ai-settings summary").textContent, model: document.getElementById("ai-model").labels[0]?.textContent,
  }));
  check("AI: checkbox and model field have labels; summary says off by default", /Use the local AI on my CyberPower PC/.test(labels.toggle) && labels.model === "Local AI model name" && /off by default/.test(labels.summary), JSON.stringify(labels));
  check("AI: default model shown", (await page.inputValue("#ai-model")) === "llama3.2:3b");
  // Keyboard: Tab from the summary reaches the checkbox, then the model field and buttons.
  await page.evaluate(() => document.querySelector("#ai-settings summary").focus());
  const order = [];
  for (let i = 0; i < 5; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => document.activeElement.id)); }
  check("AI: settings reachable by keyboard in order", JSON.stringify(order) === JSON.stringify(["ai-enabled", "wol-enabled", "ai-model", "ai-save", "ai-check"]), order.join(", "));
  await say(page, "say hi");
  await waitCaption(page, /Hi Bowie, it's Miku/);
  check("AI: while off, nothing is sent to the local AI relay", ollama.requests.length === 0, ollama.requests.length + " requests");
  check("AI: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 2. Turn on, check awake, ask; answer comes from the mock Ollama, announced once.
{
  const { ctx, page, external } = await open(base);
  await page.focus("#ai-enabled"); await page.keyboard.press("Space");
  check("AI: turning on is confirmed in captions and announced once", await waitCaption(page, /Local AI: Local AI on the CyberPower PC is on/) && await waitLive(page, /Local AI on the CyberPower PC is on/)
    && (await countLive(page, /CyberPower PC is on/)) === 1);
  check("AI: mode line shows Local AI", await page.waitForFunction(() => /Local AI \(CyberPower PC\)/.test(document.getElementById("mode-status").textContent), null, { timeout: 5000 }).then(() => true, () => false), await page.textContent("#mode-status"));
  await page.click("#ai-check");
  // A fast check may replace "Checking" before it is read; the result must be announced, once.
  check("AI: check result 'awake' is captioned and announced once", await waitCaption(page, /The CyberPower PC is awake and the local AI is ready/)
    && await waitLive(page, /is awake and the local AI is ready/) && (await countLive(page, /Checking the CyberPower PC/)) <= 1 && (await countLive(page, /is awake and the local AI is ready/)) === 1, (await live(page)).join(" | "));
  check("AI: status text shows awake", /awake/.test(await page.textContent("#ai-status")));
  await say(page, "tell me something");
  const answered = await waitCaption(page, /Miku: Here is a local AI answer from the CyberPower PC\./);
  await page.waitForTimeout(300);
  check("AI: answer from the local AI is captioned", answered, (await captions(page)).slice(-1)[0]);
  check("AI: answer announced exactly once", (await countLive(page, /Here is a local AI answer/)) === 1, (await live(page)).join(" | "));
  const gen = ollama.requests.filter((r) => r.path === "/api/generate");
  check("AI: request went through the relay with the saved model and stream off", gen.length === 1 && gen[0].body.model === "llama3.2:3b" && gen[0].body.stream === false && /User: tell me something/.test(gen[0].body.prompt), JSON.stringify(gen[0]?.body));
  // Model name validation.
  await page.fill("#ai-model", "bad model"); await page.click("#ai-save");
  check("AI: invalid model name shows error text next to the field and moves focus there", /Error: That model name isn't valid/.test(await page.textContent("#ai-model-error"))
    && (await page.getAttribute("#ai-model", "aria-invalid")) === "true" && (await page.evaluate(() => document.activeElement.id)) === "ai-model");
  await page.fill("#ai-model", "qwen2.5:1.5b"); await page.click("#ai-save");
  await say(page, "and now");
  await waitCaption(page, /Miku: Here is a local AI answer/);
  check("AI: saved model is used", await page.waitForFunction(() => true).then(() => ollama.requests.filter((r) => r.path === "/api/generate").at(-1).body.model === "qwen2.5:1.5b"));
  check("AI: saved in prefs on this device", /"ai":\{"enabled":true,"model":"qwen2.5:1.5b"\}/.test(await page.evaluate(() => localStorage.getItem("miku.prefs"))), await page.evaluate(() => localStorage.getItem("miku.prefs")));
  // Model not installed.
  await page.fill("#ai-model", "notinstalled:1b"); await page.click("#ai-save");
  await page.click("#ai-check");
  check("AI: missing model is explained with the installed models", await waitCaption(page, /doesn't have that model yet\. Installed models: llama3.2:3b, qwen2.5:1.5b/));
  await say(page, "say hi");
  check("AI: missing model falls back to the on-device reply, with a caption", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./) && await waitCaption(page, /Local AI: The CyberPower PC is awake, but it doesn't have that model yet\. Miku answered on this device instead/));
  check("AI: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 3. Slow answer: wait state announced once, then the reply.
{
  const { ctx, page } = await open(base, { prefs: { ai: { enabled: true, model: "llama3.2:3b" } } });
  ollama.setMode("slow", 2200);
  await say(page, "slow question");
  const waiting = await waitLive(page, /Local AI: Waiting for the CyberPower PC to answer/);
  const answered = await waitCaption(page, /Miku: Here is a local AI answer/);
  await page.waitForTimeout(300);
  check("AI: slow answer: 'waiting' announced once, then the reply announced once", waiting && answered && (await countLive(page, /Waiting for the CyberPower PC/)) === 1 && (await countLive(page, /Here is a local AI answer/)) === 1, (await live(page)).join(" | "));
  ollama.setMode("ok");
  await ctx.close();
}

// 4. Answer slower than the relay timeout: fallback to the on-device reply.
{
  const { ctx, page } = await open(base, { prefs: { ai: { enabled: true, model: "llama3.2:3b" } } });
  ollama.setMode("slow", 8000);
  await say(page, "say hi");
  const fb = await waitCaption(page, /Local AI: The CyberPower PC took too long to answer/);
  check("AI: timeout falls back to the on-device reply, captioned and announced once", fb && (await captions(page)).some((c) => /^Miku: Hi Bowie, it's Miku\./.test(c))
    && await waitLive(page, /Miku: Hi Bowie, it's Miku\. Local AI: The CyberPower PC took too long/) && (await countLive(page, /Miku: Hi Bowie, it's Miku\. Local AI: The CyberPower PC took too long/)) === 1, (await live(page)).join(" | "));
  ollama.setMode("ok");
  await ctx.close();
}

// 5. CyberPower PC asleep: fallback, typed input keeps working, notice not repeated every time.
{
  const { ctx, page, external } = await open(asleepBase, { prefs: { ai: { enabled: true, model: "llama3.2:3b" } } });
  await page.click("#ai-check");
  check("AI: check while asleep says asleep, captioned and announced", await waitCaption(page, /Local AI: The CyberPower PC is asleep or switched off\./) && /asleep/.test(await page.textContent("#ai-status")));
  await say(page, "say hi");
  const fb = await waitCaption(page, /Local AI: The CyberPower PC is asleep or switched off\. Miku answered on this device instead\. You can keep typing or speaking\./);
  check("AI: asleep: on-device reply plus fallback caption", fb && (await captions(page)).some((c) => /^Miku: Hi Bowie, it's Miku\./.test(c)), (await captions(page)).slice(-2).join(" | "));
  check("AI: asleep fallback announced once, together with the reply", await waitLive(page, /Miku: Hi Bowie, it's Miku\. Local AI: The CyberPower PC is asleep/) && (await countLive(page, /Miku: Hi Bowie, it's Miku\. Local AI: The CyberPower PC is asleep/)) === 1, (await live(page)).join(" | "));
  await say(page, "what time is it");
  await waitCaption(page, /Miku: It's /);
  await page.waitForTimeout(300);
  check("AI: typed fallback keeps working; the same sleeping notice is not repeated", (await captions(page)).filter((c) => /Miku answered on this device instead/.test(c)).length === 1);
  await say(page, "help");
  check("AI: still answers on this device while asleep", await waitCaption(page, /Miku: In standalone mode/));
  check("AI: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 6. Server without the relay (and the public staging site): clear "not set up" message and fallback.
{
  const { ctx, page } = await open(plainBase, { prefs: { ai: { enabled: true, model: "llama3.2:3b" } } });
  await page.click("#ai-check");
  check("AI: no relay: check explains it needs the Miku Home server", await waitCaption(page, /isn't set up to reach the CyberPower PC/));
  await say(page, "say hi");
  check("AI: no relay: falls back to the on-device reply", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./) && await waitCaption(page, /Local AI: This copy of Miku Home isn't set up/));
  await ctx.close();
}

// 7. Screen reader mode: states are announced to the live region, Miku's voice stays silent.
{
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    window.__spoken = [];
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [{ name: "Test voice", lang: "en-US", voiceURI: "test", localService: true, default: true }], speaking: false, pending: false, cancel() {}, addEventListener() {}, removeEventListener() {},
      speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend({}), 10); } } });
    window.__live = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { if (el.textContent) window.__live.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", JSON.stringify({ sr: true, speak: false, ai: { enabled: true, model: "llama3.2:3b" } }));
  });
  const page = await ctx.newPage();
  await page.goto(asleepBase, { waitUntil: "networkidle" });
  await page.evaluate(() => { document.getElementById("ai-settings").open = true; });
  await page.click("#ai-check");
  await waitCaption(page, /asleep or switched off/);
  await say(page, "say hi");
  await waitCaption(page, /Miku answered on this device instead/);
  await page.waitForTimeout(400);
  const spoken = await page.evaluate(() => window.__spoken);
  check("AI: screen reader mode: asleep and fallback states reach the live region", await waitLive(page, /asleep or switched off/) && await waitLive(page, /answered on this device instead/));
  check("AI: screen reader mode: Miku's voice never speaks (no double speech)", spoken.length === 0, spoken.join(" | "));
  await ctx.close();
}

// 8. Turning off returns to on-device replies.
{
  const { ctx, page } = await open(base, { prefs: { ai: { enabled: true, model: "llama3.2:3b" } } });
  const before = ollama.requests.length;
  await page.uncheck("#ai-enabled");
  await say(page, "say hi");
  check("AI: turning off is confirmed and stops using the local AI", await waitCaption(page, /Local AI on the CyberPower PC is off/) && await waitCaption(page, /Miku: Hi Bowie, it's Miku\./) && ollama.requests.length === before);
  await ctx.close();
}

// 9. axe with the local AI settings open and turned on.
{
  const { ctx, page } = await open(base, { prefs: { ai: { enabled: true } } });
  await page.fill("#ai-model", "bad model"); await page.click("#ai-save");
  await page.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => x.id));
  check("AI settings open (with an error shown): axe 0 violations", v.length === 0, v.join(", ") || "none");
  await ctx.close();
}

// 10. Service worker never caches relay answers.
{
  const sw = await (await fetch(base + "sw.js")).text();
  check("AI: service worker skips ai/api/ and precaches the new modules", /\/ai\/api\//.test(sw) && /js\/ai\.js/.test(sw) && /js\/ai-ui\.js/.test(sw));
}

check("AI: no console errors", consoleErrors.length === 0, consoleErrors.join(" | ").slice(0, 400));
await browser.close(); relayServer.close(); plainServer.close(); asleepServer.close(); ollama.stop();
const failed = results.filter((r) => !r.ok).length;
console.log("\n" + (results.length - failed) + "/" + results.length + " local AI checks passed");
process.exit(failed ? 1 : 0);
