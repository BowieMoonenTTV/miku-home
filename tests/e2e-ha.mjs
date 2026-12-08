// End-to-end test of the optional Home Assistant add-on against a MOCK Home Assistant on
// 127.0.0.1. The browser only ever talks to the Miku Home server (same origin); the server's
// relay talks to the mock. No real Home Assistant and no external requests are used.
import { chromium } from "playwright-core";
import { createMikuServer } from "../server/server.js";
import { createMockHa, MOCK_TOKEN } from "./mock-ha.mjs";

const exe = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const ha = createMockHa(); const haUrl = await ha.start();
const listen = async (srv) => { await new Promise((r) => srv.listen(0, "127.0.0.1", r)); return `http://127.0.0.1:${srv.address().port}/`; };
const relayServer = createMikuServer({ haUrl }); const base = await listen(relayServer);
const plainServer = createMikuServer({ haUrl: "" }); const plainBase = await listen(plainServer);
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const results = [], consoleErrors = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

async function open(url, { prefs } = {}) {
  const ctx = await browser.newContext();
  await ctx.addInitScript((p) => {
    // No on-device voice, so replies go to the screen reader live region (deterministic).
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [], speaking: false, pending: false, cancel() {}, addEventListener() {}, removeEventListener() {}, speak() {} } });
    window.__live = []; window.__played = [];
    const realPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); return realPlay.call(this); };
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("reply-live");
      new MutationObserver(() => { if (el.textContent) window.__live.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    // A saved "No" to the first-run "Do you use a screen reader?" question, so that question
    // does not open over these Home Assistant checks. Other saved settings are kept.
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
  await page.evaluate(() => { document.getElementById("ha-settings").open = true; });
  return { ctx, page, external };
}
const captions = (page) => page.$$eval("#caption-log li", (ls) => ls.map((l) => l.textContent));
const lastLive = (page) => page.evaluate(() => window.__live.join(" | "));
const waitLive = (page, re, timeout = 3000) => page.waitForFunction((src) => window.__live.some((t) => new RegExp(src).test(t)), re.source, { timeout }).then(() => true, () => false);
const waitCaption = (page, re, timeout = 5000) => page.waitForFunction((src) => [...document.querySelectorAll("#caption-log li")].some((l) => new RegExp(src).test(l.textContent)), re.source, { timeout }).then(() => true, () => false);

// 1. Off by default; token field is a labelled password field with a show toggle.
{
  const { ctx, page, external } = await open(base);
  check("HA: off by default", !(await page.isChecked("#ha-enabled")) && /Standalone/.test(await page.textContent("#mode-status")));
  check("HA: token field has a label and is a password field", (await page.getAttribute("#ha-token", "type")) === "password" &&
    (await page.evaluate(() => document.getElementById("ha-token").labels[0].textContent)) === "Home Assistant long-lived access token");
  await page.check("#ha-token-show");
  const shown = await page.getAttribute("#ha-token", "type");
  await page.uncheck("#ha-token-show");
  check("HA: Show token toggles the field between hidden and visible", shown === "text" && (await page.getAttribute("#ha-token", "type")) === "password");
  await page.fill("#text-input", "say hi"); await page.press("#text-input", "Enter");
  await waitCaption(page, /Hi Bowie, it's Miku/);
  check("HA: while off, nothing is sent to Home Assistant", ha.requests.length === 0, `${ha.requests.length} requests`);

  // 2. Turn on, bad token: clear error text, marked invalid, captioned and announced.
  await page.check("#ha-enabled");
  await page.fill("#ha-token", "short"); await page.click("#ha-save");
  check("HA: a partial token is refused with clear error text", /Error: .*whole token/.test(await page.textContent("#ha-token-error")) && (await page.getAttribute("#ha-token", "aria-invalid")) === "true"
    && (await page.evaluate(() => document.activeElement.id)) === "ha-token");
  await page.fill("#ha-token", "wrong-token-but-long-enough-0000000000"); await page.click("#ha-save");
  await page.click("#ha-test");
  const refused = await waitCaption(page, /did not accept the token/);
  check("HA: wrong token is explained in the captions, the live region and next to the field", refused && await waitLive(page, /did not accept/) && /Error: Home Assistant did not accept/.test(await page.textContent("#ha-token-error")),
    await page.textContent("#ha-token-error"));

  // 3. Good token: saved, field cleared, connection confirmed.
  await page.fill("#ha-token", MOCK_TOKEN); await page.click("#ha-save");
  check("HA: saving clears the field and says a token is saved", (await page.inputValue("#ha-token")) === "" && /A token is saved/.test(await page.textContent("#ha-token-saved")));
  await page.click("#ha-test");
  check("HA: Test connection is confirmed in captions and the live region", await waitCaption(page, /Home Assistant: Connected/) && await waitLive(page, /Home Assistant: Connected/));
  check("HA: mode line shows Home Assistant through the Miku Home server", await page.waitForFunction(() => /Home Assistant \(through the Miku Home server\)/.test(document.getElementById("mode-status").textContent), null, { timeout: 5000 }).then(() => true, () => false), await page.textContent("#mode-status"));

  // 4. Assist pipeline: an action is confirmed in captions and the live region.
  await page.fill("#text-input", "turn on the kitchen light"); await page.press("#text-input", "Enter");
  const ok = await waitCaption(page, /Home Assistant: Done: Kitchen light\./);
  const caps = await captions(page);
  check("HA: action reply and confirmation are both captioned", ok && caps.some((c) => /^Miku: Turned on the light/.test(c)), caps.slice(-2).join(" | "));
  check("HA: action confirmation reaches the screen reader once, with the reply", await waitLive(page, /^Miku: Turned on the light Home Assistant: Done: Kitchen light\.$/) && (await page.evaluate(() => window.__live.filter((t) => /Kitchen light/.test(t)).length)) === 1, await lastLive(page));
  const conv = ha.requests.filter((r) => r.path === "/api/conversation/process");
  check("HA: text went to conversation/process with the token, via the relay", conv.length === 1 && conv[0].auth === "Bearer " + MOCK_TOKEN && conv[0].body.text === "turn on the kitchen light");

  // 5. Errors from Home Assistant are captioned and announced.
  await page.fill("#text-input", "make me a sandwich"); await page.press("#text-input", "Enter");
  check("HA: an Assist error is captioned with a confirmation line", await waitCaption(page, /Home Assistant: Home Assistant couldn't do that \(no intent match\)/));
  check("HA: conversation id is kept for follow-ups", ha.requests.filter((r) => r.path === "/api/conversation/process").at(-1).body.conversation_id === "conv-1");

  // 5b. Cast / Google Home: find speakers, choose one, say hi; all confirmed.
  await page.click("#ha-find-speakers");
  check("Speakers: found and listed in captions", await waitCaption(page, /Found 2 speakers: Bedroom Nest Mini, Living Room speaker\./));
  check("Speakers: only media players are offered", JSON.stringify(await page.$$eval("#ha-speaker option", (o) => o.map((x) => x.value))) === JSON.stringify(["", "media_player.bedroom_nest", "media_player.living_room_speaker"]));
  await page.click("#ha-say-hi");
  check("Say hi without a speaker: clear error, captioned", await waitCaption(page, /No speaker is chosen yet/));
  await page.selectOption("#ha-speaker", "media_player.living_room_speaker");
  await page.click("#ha-say-hi");
  const hi = await waitCaption(page, /Home Assistant: Said hi on Living Room speaker: "Hi Bowie, it's Miku\."/);
  const speak = ha.requests.filter((r) => r.path === "/api/services/tts/speak").at(-1);
  check("Say hi plays on the Cast speaker through tts.speak with Piper, and is captioned and announced", hi && await waitLive(page, /Said hi on Living Room speaker/) &&
    speak && speak.body.entity_id === "tts.piper" && speak.body.media_player_entity_id === "media_player.living_room_speaker" && speak.body.message === "Hi Bowie, it's Miku.", JSON.stringify(speak && speak.body));
  await page.check("#ha-out-speaker");
  await page.fill("#text-input", "say hi"); await page.press("#text-input", "Enter");
  const onSpeaker = await waitCaption(page, /Home Assistant: Played on Living Room speaker\./);
  check("Typed 'say hi' with speaker output: Home Assistant's reply plays on the speaker, with a caption", onSpeaker && (await captions(page)).some((c) => /^Miku: Hello from Home Assistant\./.test(c)) &&
    ha.requests.filter((r) => r.path === "/api/services/tts/speak").at(-1).body.message === "Hello from Home Assistant.");
  check("Speaker output: this device does not also play audio", (await page.evaluate(() => window.__played.length)) === 0);
  await page.selectOption("#ha-speaker", "media_player.bedroom_nest");
  await page.fill("#text-input", "say hi"); await page.press("#text-input", "Enter");
  check("Speaker failure is captioned and announced", await waitCaption(page, /couldn't play on Bedroom Nest Mini/) && await waitLive(page, /couldn't play on Bedroom Nest Mini/));
  // Piper voice on this device.
  await page.check("#ha-out-piper");
  await page.fill("#text-input", "say hi"); await page.press("#text-input", "Enter");
  await waitCaption(page, /Miku: Hello from Home Assistant/);
  const piper = await page.waitForFunction(() => window.__played.some((u) => u.startsWith("blob:")), null, { timeout: 5000 }).then(() => true, () => false);
  check("Piper: Home Assistant's voice plays on this device (tts_get_url, then the audio file)", piper && ha.requests.some((r) => r.path === "/api/tts_get_url" && r.body.engine_id === "tts.piper") &&
    ha.requests.some((r) => r.path.startsWith("/api/tts_proxy/")));
  await page.check("#sr-toggle");
  const playedBefore = await page.evaluate(() => window.__played.length);
  await page.fill("#text-input", "say hi"); await page.press("#text-input", "Enter");
  await page.waitForTimeout(800);
  check("Piper: screen reader mode means no Piper audio (no double speech)", (await page.evaluate(() => window.__played.length)) === playedBefore);
  await page.uncheck("#sr-toggle"); await page.check("#ha-out-device");
  await page.fill("#ha-tts", "not a voice"); await page.press("#ha-tts", "Tab");
  check("Voice entity: an invalid name is refused with a spoken, captioned error", await waitCaption(page, /voice name isn't valid/) && (await page.inputValue("#ha-tts")) === "tts.piper");

  // 6. Token stays local: not in prefs, not in the error log, not in the page text.
  const leak = await page.evaluate((t) => ({ prefs: (localStorage.getItem("miku.prefs") || "").includes(t), log: JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== "miku.haToken")).includes(t), page: document.body.innerText.includes(t) }), MOCK_TOKEN);
  check("HA: token only in its own local storage key; not in settings, error log or page", !leak.prefs && !leak.log && !leak.page, JSON.stringify(leak));
  check("HA: browser made zero requests outside its own origin", external.length === 0, external.join(", ") || "none");

  // 7. Forget token.
  const sentBefore = ha.requests.length;
  await page.click("#ha-forget");
  check("HA: Forget token removes it and confirms", await waitCaption(page, /token was removed/) && !(await page.evaluate(() => localStorage.getItem("miku.haToken"))));
  await page.fill("#text-input", "turn on the kitchen light"); await page.press("#text-input", "Enter");
  check("HA: with no token, the error is spoken and captioned, nothing sent", await waitCaption(page, /no Home Assistant token saved/) && ha.requests.length === sentBefore);
  await ctx.close();
}

// 8. A copy of Miku Home without the relay (like the public staging site) explains itself.
{
  const { ctx, page, external } = await open(plainBase, { prefs: { ha: { enabled: true } } });
  await page.evaluate((t) => localStorage.setItem("miku.haToken", t), MOCK_TOKEN);
  await page.click("#ha-test");
  check("HA: without the relay, a plain explanation is captioned", await waitCaption(page, /isn't set up to reach Home Assistant/));
  // Direct mode to an address the CSP does not allow: blocked by the browser, explained clearly.
  await page.check("#ha-via-direct"); await page.fill("#ha-url", haUrl); await page.click("#ha-save");
  const before = ha.requests.length;
  await page.click("#ha-test");
  check("HA: direct to a non-allowed address is blocked by the CSP and explained", await waitCaption(page, /isn't allowed to contact it/) && ha.requests.length === before, `${ha.requests.length - before} reached mock`);
  await page.check("#ha-via-direct"); await page.fill("#ha-url", "javascript:alert(1)"); await page.click("#ha-save");
  check("HA: a bad address shows error text next to the field", /Error: That address isn't valid/.test(await page.textContent("#ha-url-error")) && (await page.getAttribute("#ha-url", "aria-invalid")) === "true");
  check("HA (no relay): zero external requests left the page", external.length === 0, external.join(", ") || "none");
  await ctx.close();
}

// 9. axe on the open Home Assistant settings.
{
  const { ctx, page } = await open(base);
  await page.check("#ha-enabled");
  await page.addScriptTag({ url: base + "vendor/axe-core/axe.min.js" });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => x.id));
  check("HA settings open: axe 0 violations", v.length === 0, v.join(", ") || "none");
  await ctx.close();
}

check("HA: no console errors", consoleErrors.filter((e) => !/Content Security Policy|connect-src/.test(e)).length === 0, consoleErrors.join(" | ").slice(0, 400));
await browser.close(); relayServer.close(); plainServer.close(); ha.stop();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} Home Assistant checks passed`);
process.exit(failed ? 1 : 0);
