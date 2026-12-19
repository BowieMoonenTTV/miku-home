// End-to-end checks for opt-in Morse vibration, haptic status alerts, visual reply alert
// and the ALS / Motor & Switch Access Helper. Runs against BASE_URL (default: local server).
import { chromium } from "playwright-core";
import { createMikuServer } from "../server/server.js";
import { morseToPattern } from "../app/js/morse.js";

const exe = process.env.CHROME_PATH || "/usr/bin/google-chrome";
let base = process.env.BASE_URL, server;
if (!base) { server = createMikuServer(); await new Promise((r) => server.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${server.address().port}/`; }
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: exe, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--no-sandbox"] });
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

async function openPage({ vibrate = true, reducedMotion = "no-preference" } = {}) {
  const ctx = await browser.newContext({ reducedMotion });
  await ctx.addInitScript((hasVibrate) => {
    try { if (!localStorage.getItem("miku.prefs")) localStorage.setItem("miku.prefs", JSON.stringify({ sr: false, speak: true })); } catch {}
    window.__vibes = [];
    if (hasVibrate) Object.defineProperty(navigator, "vibrate", { configurable: true, value: (p) => { window.__vibes.push(p); return true; } });
    else { try { Object.defineProperty(navigator, "vibrate", { configurable: true, value: undefined }); } catch {} }
    window.__spoken = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ name: "Local", lang: "en-US", voiceURI: "local", localService: true, default: true }],
      speaking: false, pending: false, cancel() {}, resume() {}, addEventListener() {}, removeEventListener() {},
      speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); },
    } });
  }, vibrate);
  const page = await ctx.newPage();
  const external = [], errors = [];
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !/starting/.test(document.getElementById("mode-status").textContent));
  return { ctx, page, external, errors };
}
const vibes = (page) => page.evaluate(() => window.__vibes);
const ask = async (page, text) => { await page.fill("#text-input", text); await page.press("#text-input", "Enter"); await page.waitForTimeout(300); };
const axeViolations = async (page) => {
  await page.evaluate(async () => { if (!window.axe) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/axe-core/axe.min.js"; s.onload = res; s.onerror = rej; document.head.append(s); }); });
  return page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => x.id));
};
const allExternal = [], allErrors = [];
const done = (o) => { allExternal.push(...o.external); allErrors.push(...o.errors); };

// 1. Defaults: everything opt-in is off, helper hidden.
{
  const o = await openPage(); const { page } = o;
  check("access: Morse, alerts and visual alert are off by default", !(await page.isChecked("#morse-toggle")) && !(await page.isChecked("#haptic-alerts-toggle")) && !(await page.isChecked("#visual-alert-toggle")));
  check("access: ALS helper is off by default and its panel is hidden", !(await page.isChecked("#als-toggle")) && await page.isHidden("#als-helper"));
  check("access: Morse speed defaults to Medium (80 ms)", (await page.inputValue("#morse-speed")) === "medium");
  await page.click("#haptic-settings summary");
  check("access: settings are labelled", (await page.getByRole("checkbox", { name: "Vibrate replies in Morse code" }).count()) === 1 && (await page.getByRole("checkbox", { name: "ALS & Switch Access Helper" }).count()) === 1);
  await ask(page, "say hi");
  check("access: with options off, a reply does not vibrate", (await vibes(page)).length === 0);
  check("access: with options off, no visual banner", await page.isHidden("#visual-alert"));
  const sw = await (await fetch(base + "sw.js")).text();
  check("access: service worker cache miku-v0.2.1-4 precaches morse.js and als-helper.js", /miku-v0\.2\.1-4/.test(sw) && /js\/morse\.js/.test(sw) && /js\/als-helper\.js/.test(sw));
  done(o); await o.ctx.close();
}

// 2. Morse replies, test button, stop button, persistence.
{
  const o = await openPage(); const { page } = o;
  await page.click("#haptic-settings summary");
  await page.check("#morse-toggle");
  check("access: turning Morse on shows a status", /Morse code vibration for replies is on/.test(await page.textContent("#morse-status")));
  await ask(page, "say hi");
  let v = await vibes(page);
  const reply = await page.textContent("#caption-log li:last-child");
  const replyText = reply.replace(/^Miku: /, "").replace(/\d{1,2}:\d{2}.*$/, "").trim();
  check("access: reply vibrates in Morse code", v.length === 1 && JSON.stringify(v[0]) === JSON.stringify(morseToPattern(replyText)), JSON.stringify({ v, replyText }));
  check("access: captions still show the reply with Morse on", /Hi Bowie, it's Miku\./.test(reply), reply);
  check("access: Stop vibration button appears while vibrating", await page.isVisible("#morse-stop"));
  await page.click("#morse-stop");
  v = await vibes(page);
  check("access: Stop vibration calls vibrate(0)", v.at(-1) === 0 && /Vibration stopped/.test(await page.textContent("#morse-status")) && await page.isHidden("#morse-stop"));
  await page.evaluate(() => { window.__vibes = []; });
  await page.click("#morse-test");
  v = await vibes(page);
  check("access: Test Morse vibration vibrates HI and reports status", v.length === 1 && JSON.stringify(v[0]) === JSON.stringify(morseToPattern("HI")) && /Test vibration sent: HI/.test(await page.textContent("#morse-status")), JSON.stringify(v));
  await page.selectOption("#morse-speed", "slow");
  await page.evaluate(() => { window.__vibes = []; });
  await page.click("#morse-test");
  v = await vibes(page);
  check("access: Slow speed uses a 120 ms dot", JSON.stringify(v[0]) === JSON.stringify(morseToPattern("HI", { speed: "slow" })), JSON.stringify(v));
  await page.reload({ waitUntil: "networkidle" });
  check("access: Morse on and Slow speed persist after reload", await page.isChecked("#morse-toggle") && (await page.inputValue("#morse-speed")) === "slow");
  await page.click("#repeat-btn"); await page.waitForTimeout(200);
  check("access: Repeat last reply also vibrates in Morse", (await vibes(page)).some((p) => Array.isArray(p) && p.length > 3));
  done(o); await o.ctx.close();
}

// 3. No vibration support: plain note, no errors.
{
  const o = await openPage({ vibrate: false }); const { page } = o;
  await page.click("#haptic-settings summary");
  const supported = await page.evaluate(() => typeof navigator.vibrate === "function");
  await page.check("#morse-toggle");
  await page.click("#morse-test");
  const note = "This device or browser does not support vibration output; captions and voice still work.";
  check("access: unsupported device shows the plain-language note", !supported && await page.isVisible("#morse-support") && (await page.textContent("#morse-support")) === note && (await page.textContent("#morse-status")) === note, JSON.stringify({ supported, status: await page.textContent("#morse-status") }));
  await ask(page, "say hi");
  check("access: unsupported device still captions replies", /Hi Bowie/.test(await page.textContent("#caption-log")));
  done(o); await o.ctx.close();
}

// 4. Haptic status alerts and visual reply alert.
{
  const o = await openPage(); const { page } = o;
  await page.click("#haptic-settings summary");
  await page.check("#haptic-alerts-toggle");
  let v = await vibes(page);
  check("access: turning alerts on gives the short listening pattern", JSON.stringify(v.at(-1)) === "[40]", JSON.stringify(v));
  await page.evaluate(() => { window.__vibes = []; });
  await ask(page, "say hi");
  v = await vibes(page);
  check("access: reply ready alert is [60, 60, 60]", v.length === 1 && JSON.stringify(v[0]) === "[60,60,60]", JSON.stringify(v));
  await page.check("#morse-toggle");
  await page.evaluate(() => { window.__vibes = []; });
  await ask(page, "say hi");
  await page.waitForTimeout(500);
  v = await vibes(page);
  check("access: alerts and Morse together: alert first, then Morse reply", v.length === 2 && JSON.stringify(v[0]) === "[60,60,60]" && JSON.stringify(v[1]) === JSON.stringify(morseToPattern("Hi Bowie, it's Miku.")), JSON.stringify(v));
  await page.check("#visual-alert-toggle");
  check("access: visual banner hidden until the next reply", await page.isHidden("#visual-alert"));
  await ask(page, "say hi");
  const banner = await page.textContent("#visual-alert");
  check("access: visual alert shows 'New reply' banner with the reply text", await page.isVisible("#visual-alert") && /^\s*New reply/.test(banner) && /Hi Bowie/.test(banner), banner);
  const anim = await page.evaluate(() => { const s = getComputedStyle(document.getElementById("visual-alert")); return s.animationName + "|" + s.transitionProperty; });
  check("access: visual alert does not blink or animate", /^none\|/.test(anim), anim);
  let viol = await axeViolations(page);
  check("access: axe 0 violations with banner, Morse and alerts on", viol.length === 0, viol.join(", ") || "none");
  await page.uncheck("#visual-alert-toggle");
  check("access: turning the visual alert off hides the banner", await page.isHidden("#visual-alert"));
  done(o); await o.ctx.close();
}
{
  const o = await openPage({ reducedMotion: "reduce" }); const { page } = o;
  await page.click("#haptic-settings summary");
  await page.check("#visual-alert-toggle");
  await ask(page, "say hi");
  const anim = await page.evaluate(() => getComputedStyle(document.getElementById("visual-alert")).animationName);
  check("access: reduced motion: visual alert is a calm static banner", await page.isVisible("#visual-alert") && anim === "none", anim);
  done(o); await o.ctx.close();
}

// 5. ALS helper: board, speak / ask, custom phrases, persistence.
{
  const o = await openPage(); const { page } = o;
  await page.check("#als-toggle");
  check("access: ALS helper panel appears when turned on", await page.isVisible("#als-helper") && await page.isVisible("#als-settings"));
  const labels = await page.$$eval("#als-board button", (b) => b.map((x) => x.textContent));
  check("access: board shows the nine essential phrases", JSON.stringify(labels) === JSON.stringify(["Yes", "No", "Help", "Water", "Pain / Uncomfortable", "Tired", "Lights", "What time is it?", "Repeat that"]), labels.join(" | "));
  const sizes = await page.$$eval("#als-board button, #als-switch-trigger, #als-scan-toggle", (b) => b.map((x) => x.getBoundingClientRect().height));
  check("access: AAC and switch buttons are at least 56px tall", sizes.every((h) => h >= 56), sizes.map(Math.round).join(","));
  await page.evaluate(() => { window.__spoken = []; });
  await page.click('#als-board button[data-phrase="Water"]');
  await page.waitForTimeout(200);
  let caps = await page.$$eval("#caption-log li", (l) => l.map((x) => x.textContent));
  check("access: Speak phrase aloud captions and speaks the phrase", caps.some((c) => /^Phrase: Water/.test(c)) && (await page.evaluate(() => window.__spoken)).includes("Water"), caps.join(" | "));
  await page.click("#als-settings summary");
  await page.check("#als-out-ask");
  await page.click('#als-board button[data-phrase="What time is it?"]');
  await page.waitForTimeout(300);
  caps = await page.$$eval("#caption-log li", (l) => l.map((x) => x.textContent));
  check("access: Ask Miku sends the phrase through Miku's reply pipeline", caps.some((c) => /^Bowie: What time is it\?/.test(c)) && /It's/.test(caps.at(-1)), caps.slice(-2).join(" | "));
  await page.fill("#als-new-phrase", "Call Kathaleen");
  await page.click("#als-add-phrase");
  check("access: custom phrase added to the board", (await page.$$eval("#als-board button", (b) => b.map((x) => x.textContent))).includes("Call Kathaleen") && /Added "Call Kathaleen"/.test(await page.textContent("#als-phrase-status")));
  await page.fill("#als-new-phrase", "call kathaleen"); await page.press("#als-new-phrase", "Enter");
  check("access: duplicate custom phrase is refused", /already on the board/.test(await page.textContent("#als-phrase-status")));
  await page.reload({ waitUntil: "networkidle" });
  check("access: helper on, Ask Miku mode and custom phrase persist after reload", await page.isVisible("#als-helper") && await page.isChecked("#als-out-ask") && (await page.$$eval("#als-board button", (b) => b.map((x) => x.textContent))).includes("Call Kathaleen"));
  await page.click('button[data-remove="Call Kathaleen"]');
  check("access: custom phrase removed", !(await page.$$eval("#als-board button", (b) => b.map((x) => x.textContent))).includes("Call Kathaleen") && /Removed/.test(await page.textContent("#als-phrase-status")));
  let viol = await axeViolations(page);
  check("access: axe 0 violations with the ALS helper open", viol.length === 0, viol.join(", ") || "none");
  done(o); await o.ctx.close();
}

// 6. Single-switch auto-scan with Space, and tremor guard.
{
  const o = await openPage(); const { page } = o;
  await page.check("#als-toggle");
  check("access: scanning defaults to 2.5 s, dwell off, tremor guard off", await page.evaluate(() => document.getElementById("als-scan-speed").value === "2500" && document.getElementById("als-dwell").value === "0" && document.getElementById("als-debounce").value === "0"));
  await page.click("#als-scan-toggle");
  check("access: Start scanning highlights the first phrase and shows text", (await page.textContent("#als-scan-indicator")) === "Scanning: Yes" && (await page.getAttribute("#als-scan-toggle", "aria-pressed")) === "true" && (await page.textContent("#als-scan-toggle")) === "Pause scanning");
  await page.waitForFunction(() => document.getElementById("als-scan-indicator").textContent === "Scanning: No", null, { timeout: 5000 });
  check("access: scan moves to the next phrase", true, await page.textContent("#als-scan-indicator"));
  check("access: only one phrase is highlighted", (await page.$$("#als-board button.als-scan")).length === 1);
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.__spoken = []; });
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  let caps = await page.$$eval("#caption-log li", (l) => l.map((x) => x.textContent));
  check("access: Space activates the highlighted phrase", caps.some((c) => /^Phrase: No/.test(c)) && /Switch: spoke "No"/.test(await page.textContent("#als-status")), caps.join(" | "));
  await page.click("#als-switch-trigger");
  await page.waitForTimeout(200);
  caps = await page.$$eval("#caption-log li", (l) => l.map((x) => x.textContent));
  check("access: Switch trigger button activates the highlighted phrase", caps.filter((c) => /^Phrase: /.test(c)).length === 2, caps.join(" | "));
  await page.click("#als-scan-toggle");
  check("access: Pause scanning stops and says Scanning: off", (await page.textContent("#als-scan-indicator")) === "Scanning: off" && (await page.textContent("#als-scan-toggle")) === "Start scanning");

  // Tremor guard: rapid repeat taps on the same phrase are ignored.
  await page.click("#als-settings summary");
  await page.selectOption("#als-debounce", "900");
  const before = (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: Help/.test(x.textContent)).length));
  await page.click('#als-board button[data-phrase="Help"]');
  await page.click('#als-board button[data-phrase="Help"]', { delay: 0 });
  await page.click('#als-board button[data-phrase="Help"]', { delay: 0 });
  await page.waitForTimeout(150);
  let after = (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: Help/.test(x.textContent)).length));
  check("access: tremor guard 900 ms ignores rapid repeat taps", after - before === 1, `${before} -> ${after}`);
  await page.click('#als-board button[data-phrase="Tired"]');
  await page.waitForTimeout(100);
  check("access: tremor guard still allows a different button straight away", (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: Tired/.test(x.textContent)).length)) === 1);
  await page.waitForTimeout(1000);
  await page.click('#als-board button[data-phrase="Help"]');
  await page.waitForTimeout(100);
  after = (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: Help/.test(x.textContent)).length));
  check("access: after the guard window the same button works again", after - before === 2, `${before} -> ${after}`);
  await page.selectOption("#als-debounce", "0");
  await page.click('#als-board button[data-phrase="Lights"]');
  await page.click('#als-board button[data-phrase="Lights"]');
  await page.waitForTimeout(100);
  check("access: tremor guard off allows quick repeat taps", (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: Lights/.test(x.textContent)).length)) === 2);

  await page.check("#als-spaced");
  const sp = await page.evaluate(() => { const b = document.querySelector("#als-board button"); const g = getComputedStyle(document.getElementById("als-board")); return { h: b.getBoundingClientRect().height, gap: parseFloat(g.rowGap) }; });
  check("access: extra-spaced layout: buttons at least 68px with 16px+ gaps", sp.h >= 68 && sp.gap >= 16, JSON.stringify(sp));
  await page.reload({ waitUntil: "networkidle" });
  check("access: extra-spaced layout persists", await page.evaluate(() => document.getElementById("als-helper").classList.contains("als-spaced")));
  done(o); await o.ctx.close();
}

// 7. Eye-gaze / dwell click.
{
  const o = await openPage(); const { page } = o;
  await page.check("#als-toggle");
  await page.hover('#als-board button[data-phrase="Yes"]');
  await page.waitForTimeout(1500);
  check("access: dwell off does not activate on hover", (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: /.test(x.textContent)).length)) === 0);
  await page.click("#als-settings summary");
  await page.selectOption("#als-dwell", "1200");
  await page.hover("#als-heading");
  await page.hover('#als-board button[data-phrase="Yes"]');
  await page.waitForTimeout(300);
  check("access: dwell shows holding feedback", /Dwell: holding on "Yes"/.test(await page.textContent("#als-dwell-indicator")) && (await page.$$("#als-board button.als-dwell")).length === 1, await page.textContent("#als-dwell-indicator"));
  await page.hover("#als-heading");
  await page.waitForTimeout(1400);
  check("access: moving away cancels dwell", (await page.$$eval("#caption-log li", (l) => l.filter((x) => /^Phrase: /.test(x.textContent)).length)) === 0 && (await page.$$("#als-board button.als-dwell")).length === 0);
  await page.hover('#als-board button[data-phrase="Water"]');
  await page.waitForTimeout(1600);
  const caps = await page.$$eval("#caption-log li", (l) => l.map((x) => x.textContent));
  check("access: dwelling 1.2 s on a phrase activates it", caps.some((c) => /^Phrase: Water/.test(c)) && /Dwell: spoke "Water"/.test(await page.textContent("#als-status")), caps.join(" | "));
  await page.uncheck("#als-toggle");
  check("access: turning the helper off hides the panel and options", await page.isHidden("#als-helper") && await page.isHidden("#als-settings"));
  done(o); await o.ctx.close();
}

check("access: zero external requests", allExternal.length === 0, allExternal.join(", "));
check("access: no console errors", allErrors.length === 0, allErrors.join(" | ").slice(0, 500));
await browser.close(); server?.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} accessibility option checks passed`);
process.exit(failed ? 1 : 0);
