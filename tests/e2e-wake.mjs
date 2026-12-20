// End-to-end test of "Wake the CyberPower PC" against a MOCK wake-on-LAN listener (UDP on 127.0.0.1)
// and a MOCK Ollama that can be asleep. The browser only talks to the Miku Home server (same
// origin). No real CyberPower PC, no real network wake and no external requests are used.
import { chromium } from "playwright-core";
import { createMikuServer } from "../server/server.js";
import { createMockOllama } from "./mock-ollama.mjs";
import { createMockWol, isMagicPacket } from "./mock-wol.mjs";

const MAC = "aa:bb:cc:dd:ee:ff";
const exe = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const listen = async (srv) => { await new Promise((r) => srv.listen(0, "127.0.0.1", r)); return "http://127.0.0.1:" + srv.address().port + "/"; };

// A mock Ollama that is asleep until the mock wake listener gets a magic packet (about 0.4 s later).
const ollama = createMockOllama(); const ollamaUrl = await ollama.start(); ollama.setAsleep(true);
const wol = createMockWol({ onPacket: () => setTimeout(() => ollama.setAsleep(false), 400) }); const wolPort = await wol.start();
const wolOpts = { wolMac: MAC, wolBroadcast: "127.0.0.1", wolPort: String(wolPort) };

// A. Wakes the sleeping mock; the packet limit is short so a second wake later in the run is allowed.
const wakeServer = createMikuServer({ haUrl: "", ollamaUrl, ...wolOpts, wolMinGapMs: 300 }); const wakeBase = await listen(wakeServer);
// B. A sleeping Ollama that never wakes, with a long packet limit (for give-up and "too soon").
const deadOllama = createMockOllama(); const deadUrl = await deadOllama.start(); deadOllama.setAsleep(true);
const deadWol = createMockWol(); const deadWolPort = await deadWol.start();
const neverServer = createMikuServer({ haUrl: "", ollamaUrl: deadUrl, wolMac: MAC, wolBroadcast: "127.0.0.1", wolPort: String(deadWolPort), wolMinGapMs: 600000 }); const neverBase = await listen(neverServer);
// C. Wake is not set up (no MIKU_WOL_MAC), Ollama asleep.
const noWolServer = createMikuServer({ haUrl: "", ollamaUrl: deadUrl, wolMac: "" }); const noWolBase = await listen(noWolServer);
// D. Wake is set up but this server has no Ollama address, so awake cannot be checked.
const noAiWol = createMockWol(); const noAiWolPort = await noAiWol.start();
const noAiServer = createMikuServer({ haUrl: "", ollamaUrl: "", wolMac: MAC, wolBroadcast: "127.0.0.1", wolPort: String(noAiWolPort) }); const noAiBase = await listen(noAiServer);
// E. Ollama already awake.
const awakeOllama = createMockOllama(); const awakeUrl = await awakeOllama.start();
const awakeWol = createMockWol(); const awakeWolPort = await awakeWol.start();
const awakeServer = createMikuServer({ haUrl: "", ollamaUrl: awakeUrl, wolMac: MAC, wolBroadcast: "127.0.0.1", wolPort: String(awakeWolPort) }); const awakeBase = await listen(awakeServer);

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const results = [], consoleErrors = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? "  — " + detail : "")); };

async function open(url, { prefs, clock = false, spoken = false } = {}) {
  const ctx = await browser.newContext();
  await ctx.addInitScript(({ p, spk }) => {
    window.__spoken = [];
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => spk ? [{ name: "Test voice", lang: "en-US", voiceURI: "test", localService: true, default: true }] : [], speaking: false, pending: false, cancel() {}, addEventListener() {}, removeEventListener() {},
      speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend({}), 10); } } });
    window.__live = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { if (el.textContent) window.__live.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    const seeded = { sr: false, speak: true, wol: true, ...(p || {}) };
    if (!sessionStorage.getItem("seeded")) { if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", JSON.stringify(seeded)); sessionStorage.setItem("seeded", "1"); }
  }, { p: prefs || null, spk: spoken });
  const page = await ctx.newPage();
  if (clock) await page.clock.install();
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
const countCaptions = async (page, re) => (await captions(page)).filter((t) => re.test(t)).length;
async function say(page, text) { await page.fill("#text-input", text); await page.press("#text-input", "Enter"); }

// 1. Labelled, described, reachable by keyboard right after "Check the CyberPower PC"; nothing sent until pressed.
{
  const { ctx, page, external } = await open(wakeBase);
  const info = await page.evaluate(() => { const b = document.getElementById("ai-wake"); return { name: b.textContent.trim(), type: b.type, disabled: b.disabled, help: document.getElementById(b.getAttribute("aria-describedby"))?.textContent || "" }; });
  check("Wake: button has a plain label, is not disabled, and is described", info.name === "Wake the CyberPower PC" && info.type === "button" && !info.disabled && /BIOS/.test(info.help) && /90 seconds/.test(info.help), JSON.stringify(info));
  await page.evaluate(() => document.getElementById("ai-check").focus());
  await page.keyboard.press("Tab");
  check("Wake: Tab from 'Check the CyberPower PC' reaches the wake button", (await page.evaluate(() => document.activeElement.id)) === "ai-wake");
  await page.waitForTimeout(200);
  check("Wake: nothing is sent until the button is pressed", wol.packets.length === 0, wol.packets.length + " packets");
  check("Wake: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 2. Real wake against the mock: packet sent once, states captioned and announced once, local AI then answers.
{
  const { ctx, page, external } = await open(wakeBase, { prefs: { ai: { enabled: true, model: "llama3.2:3b" } } });
  await page.focus("#ai-wake"); await page.keyboard.press("Enter");
  const sent = await waitCaption(page, /Wake signal sent\. Miku will check for up to 90 seconds\. You can keep typing or speaking\./);
  check("Wake: 'sent' is captioned and announced once", sent && await waitLive(page, /Wake signal sent/) && (await countLive(page, /Wake signal sent/)) === 1, (await live(page)).join(" | "));
  check("Wake: the mock CyberPower PC got exactly one valid magic packet for its MAC", wol.packets.length === 1 && isMagicPacket(wol.packets[0], MAC), wol.packets.length + " packets");
  // A second press while waiting: one short notice, no second wait, no second packet.
  await page.click("#ai-wake");
  check("Wake: a second press while waiting says so once and sends nothing", await waitCaption(page, /Already waiting for the CyberPower PC to wake up\./) && await waitLive(page, /Already waiting/) && (await countLive(page, /Already waiting/)) === 1 && wol.packets.length === 1);
  check("Wake: the button stays enabled and keeps focus while waiting", await page.evaluate(() => !document.getElementById("ai-wake").disabled && document.activeElement.id === "ai-wake"));
  // Typing keeps working while waiting (the on-device reply).
  await say(page, "what time is it");
  check("Wake: typing still gets an on-device reply while waiting", await waitCaption(page, /Miku: It's /));
  const awake = await waitCaption(page, /Local AI: The CyberPower PC is awake and the local AI is ready\./, 20000);
  check("Wake: 'awake' is captioned and announced once, after the mock wakes", awake && await waitLive(page, /is awake and the local AI is ready/) && (await countLive(page, /is awake and the local AI is ready/)) === 1, (await live(page)).join(" | "));
  check("Wake: the wait ended (no 'didn't wake' message)", (await countCaptions(page, /didn't wake/)) === 0);
  check("Wake: status text shows awake", /awake/.test(await page.textContent("#ai-status")));
  await say(page, "tell me something");
  check("Wake: after waking, answers come from the local AI", await waitCaption(page, /Miku: Here is a local AI answer from the CyberPower PC\./));
  check("Wake: zero external requests", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 3. Already awake: say so, send no packet.
{
  const { ctx, page } = await open(awakeBase);
  await page.click("#ai-wake");
  check("Wake: already awake is said once and no packet is sent", await waitCaption(page, /The CyberPower PC is already awake\./) && await waitLive(page, /already awake/) && (await countLive(page, /already awake/)) === 1 && awakeWol.packets.length === 0);
  await ctx.close();
}

// 4. Never wakes (fast-forwarded clock): one "still waiting", then a clear give-up, typed fallback works, and a quick second press is "too soon".
{
  const { ctx, page } = await open(neverBase, { clock: true });
  await page.clock.resume();
  await page.click("#ai-wake");
  check("Wake: never-waking mock still receives one packet", await waitCaption(page, /Wake signal sent/) && deadWol.packets.length === 1 && isMagicPacket(deadWol.packets[0], MAC));
  let still = false, gaveUp = false;
  for (let i = 0; i < 60 && !gaveUp; i++) {
    await page.clock.fastForward(5000);
    await page.waitForTimeout(120);
    gaveUp = (await countCaptions(page, /didn't wake within 90 seconds/)) > 0;
    still = still || (await countCaptions(page, /Still waiting for the CyberPower PC to wake up/)) > 0;
  }
  check("Wake: 'still waiting' appears once and the give-up message appears after 90 seconds", gaveUp && still && (await countCaptions(page, /Still waiting for the CyberPower PC/)) === 1 && (await countCaptions(page, /didn't wake within 90 seconds/)) === 1);
  check("Wake: give-up message says what to check (BIOS and network adapter) and that Miku keeps answering here", (await captions(page)).some((c) => /BIOS and network adapter settings/.test(c) && /keeps answering on this device/.test(c)));
  check("Wake: give-up is announced once", await waitLive(page, /didn't wake within 90 seconds/) && (await countLive(page, /didn't wake within 90 seconds/)) === 1);
  await say(page, "say hi");
  check("Wake: after giving up, typed input still gets an on-device reply", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./));
  await page.click("#ai-wake");
  check("Wake: pressing again right away is 'too soon' and sends no second packet", await waitCaption(page, /A wake signal was just sent\. Wait ten seconds/) && deadWol.packets.length === 1);
  await ctx.close();
}

// 5. Wake not set up on this server.
{
  const { ctx, page } = await open(noWolBase);
  await page.click("#ai-wake");
  check("Wake: not set up is explained once, captioned and announced", await waitCaption(page, /isn't set up to wake the CyberPower PC/) && await waitLive(page, /isn't set up to wake the CyberPower PC/) && (await countLive(page, /isn't set up to wake/)) === 1);
  await say(page, "say hi");
  check("Wake: not set up: typing still works", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./));
  await ctx.close();
}

// 6. Wake set up but no Ollama address: packet sent, and Miku says it can't tell when the PC is awake.
{
  const { ctx, page } = await open(noAiBase);
  await page.click("#ai-wake");
  check("Wake: without an Ollama address, the packet is sent and Miku says it can't tell when it is awake", await waitCaption(page, /Wake signal sent\. This server isn't set up to check the local AI/) && noAiWol.packets.length === 1 && isMagicPacket(noAiWol.packets[0], MAC));
  await page.waitForTimeout(300);
  check("Wake: that case does not wait or give up", (await countCaptions(page, /didn't wake/)) === 0);
  await ctx.close();
}

// 7. Static hosting (no server): 404 is "not set up", not a crash.
{
  const { ctx, page } = await open(noWolBase);
  await page.route("**/wol/wake", (r) => r.fulfill({ status: 404, contentType: "text/html", body: "<html>not found</html>" }));
  await page.route("**/ai/api/tags", (r) => r.fulfill({ status: 404, contentType: "text/html", body: "<html>not found</html>" }));
  await page.click("#ai-wake");
  check("Wake: a static host without the relay says wake isn't set up", await waitCaption(page, /isn't set up to wake the CyberPower PC/));
  await ctx.close();
}

// 8. Screen reader mode: states reach the live region and Miku's voice stays silent.
{
  const { ctx, page } = await open(awakeBase, { prefs: { sr: true, speak: false }, spoken: true });
  await page.click("#ai-wake");
  await waitCaption(page, /already awake/);
  await page.waitForTimeout(300);
  check("Wake: screen reader mode: the state reaches the live region", await waitLive(page, /already awake/));
  check("Wake: screen reader mode: Miku's voice never speaks (no double speech)", (await page.evaluate(() => window.__spoken)).length === 0);
  await ctx.close();
}

// 9. axe with the wake button and its help text on screen.
{
  const { ctx, page } = await open(wakeBase);
  await page.addScriptTag({ url: wakeBase + "vendor/axe-core/axe.min.js" });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => x.id));
  check("Wake settings open: axe 0 violations", v.length === 0, v.join(", ") || "none");
  await ctx.close();
}

// 9b. In-app opt-in, off by default: the button and the typed command send nothing and say "Wake-on-LAN is off." once.
{
  const { ctx, page } = await open(awakeBase, { prefs: { wol: false } });
  const box = await page.evaluate(() => { const c = document.getElementById("wol-enabled"); return { checked: c.checked, type: c.type, label: c.closest("label")?.textContent.trim() || "" }; });
  check("Wake opt-in: checkbox is off by default and has a plain label", box.checked === false && box.type === "checkbox" && /Allow waking the CyberPower PC with Wake-on-LAN/.test(box.label) && /off by default/.test(box.label), JSON.stringify(box));
  await page.click("#ai-wake");
  await page.waitForTimeout(400);
  check("Wake opt-in: off, pressing the button sends nothing", awakeWol.packets.length === 0, awakeWol.packets.length + " packets");
  check("Wake opt-in: off, pressing the button captions and announces 'Wake-on-LAN is off.' once", (await countCaptions(page, /Local AI: Wake-on-LAN is off\./)) === 1 && await waitLive(page, /Wake-on-LAN is off/) && (await countLive(page, /Wake-on-LAN is off/)) === 1, (await captions(page)).join(" | "));
  await say(page, "wake the cyberpower pc");
  await page.waitForTimeout(400);
  check("Wake opt-in: off, typing 'wake the cyberpower pc' sends nothing", awakeWol.packets.length === 0, awakeWol.packets.length + " packets");
  check("Wake opt-in: off, the typed command says 'Wake-on-LAN is off.' once more, with no chat reply", (await countCaptions(page, /Local AI: Wake-on-LAN is off\./)) === 2 && (await countLive(page, /Wake-on-LAN is off/)) === 2 && (await countCaptions(page, /^Miku: (?!Hi, I'm Miku)/)) === 0, (await captions(page)).join(" | "));
  // Tick the opt-in: it is saved, and the typed command now works (already awake here, so no packet).
  await page.check("#wol-enabled");
  check("Wake opt-in: ticking it is announced and saved", await waitCaption(page, /Wake-on-LAN is on\./) && (await page.evaluate(() => JSON.parse(localStorage.getItem("miku.prefs")).wol)) === true);
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(() => { document.getElementById("ai-settings").open = true; });
  check("Wake opt-in: stays on after a reload", await page.isChecked("#wol-enabled"));
  await say(page, "Wake the CyberPower PC.");
  check("Typed wake: opted in, 'Wake the CyberPower PC.' is handled as the wake command", await waitCaption(page, /The CyberPower PC is already awake\./) && (await countCaptions(page, /^Miku: (?!Hi, I'm Miku)/)) === 0, (await captions(page)).join(" | "));
  // Untick: off again.
  await page.uncheck("#wol-enabled");
  await page.click("#ai-wake");
  await page.waitForTimeout(400);
  check("Wake opt-in: unticking turns it off again and nothing is sent", (await page.evaluate(() => JSON.parse(localStorage.getItem("miku.prefs")).wol)) === false && awakeWol.packets.length === 0);
  await ctx.close();
}

// 9c. Typed command, opted in, against the sleeping mock: one packet, same states as the button.
{
  const before = noAiWol.packets.length;
  const { ctx, page } = await open(noAiBase);
  await say(page, "wake the cyberpower pc");
  check("Typed wake: opted in, sends exactly one valid magic packet", await waitCaption(page, /Wake signal sent\. This server isn't set up to check the local AI/) && noAiWol.packets.length === before + 1 && isMagicPacket(noAiWol.packets.at(-1), MAC), noAiWol.packets.length + " packets");
  check("Typed wake: announced once", await waitLive(page, /Wake signal sent/) && (await countLive(page, /Wake signal sent/)) === 1);
  await say(page, "say hi");
  check("Typed wake: other typed input still gets its normal reply", await waitCaption(page, /Miku: Hi Bowie, it's Miku\./));
  await ctx.close();
}

// 10. Service worker never caches the wake route.
{
  const sw = await (await fetch(wakeBase + "sw.js")).text();
  check("Wake: service worker skips wol/ and the cache name was bumped", /\/wol\//.test(sw) && /miku-v0\.2\.1-5/.test(sw));
}

check("Wake: no console errors", consoleErrors.length === 0, consoleErrors.join(" | ").slice(0, 400));
await browser.close();
for (const s of [wakeServer, neverServer, noWolServer, noAiServer, awakeServer]) { s.closeAllConnections?.(); s.close(); }
for (const m of [wol, deadWol, noAiWol, awakeWol]) m.stop();
for (const o of [ollama, deadOllama, awakeOllama]) o.stop();
const failed = results.filter((r) => !r.ok).length;
console.log("\n" + (results.length - failed) + "/" + results.length + " wake-on-LAN checks passed");
process.exit(failed ? 1 : 0);
