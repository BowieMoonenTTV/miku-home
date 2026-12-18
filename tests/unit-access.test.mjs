import { test } from "node:test";
import assert from "node:assert/strict";
// ---- Morse code vibration and haptic alerts (morse.js) ----
import { MORSE, MORSE_SPEEDS, textToMorse, morseToPattern, capMorseText, patternDuration, clampMorseSpeed, vibrateMorse, vibrateAlert, stopMorseVibration, vibrationSupported, ALERT_PATTERNS, MAX_MORSE_CHARS, UNSUPPORTED_NOTE } from "../app/js/morse.js";

test("morse: letters, digits and basic punctuation encode to International Morse", () => {
  assert.equal(textToMorse("SOS"), "... --- ...");
  assert.equal(textToMorse("hi"), ".... ..");
  assert.equal(textToMorse("Hi Bowie"), ".... .. / -... --- .-- .. .");
  assert.equal(textToMorse("A1?"), ".- .---- ..--..");
  assert.equal(MORSE["0"], "-----"); assert.equal(MORSE.E, ".");
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") assert.ok(MORSE[c], c);
});
test("morse: accents, curly quotes and unknown characters are handled safely", () => {
  assert.equal(textToMorse("caf\u00e9"), "-.-. .- ..-. .");
  assert.equal(textToMorse("it\u2019s"), ".. - .----. ...");
  assert.equal(textToMorse("\ud83d\ude00 !!!"), "-.-.-- -.-.-- -.-.--");
  assert.equal(textToMorse(""), ""); assert.equal(textToMorse(null), "");
});
test("morse: pattern timing follows 1/3/1/3/7 dot units at each speed", () => {
  // E = "." -> [dot]; T = "-" -> [3 dot]
  assert.deepEqual(morseToPattern("E"), [80]);
  assert.deepEqual(morseToPattern("T"), [240]);
  // A = ".-" -> dot, intra gap, dash
  assert.deepEqual(morseToPattern("A"), [80, 80, 240]);
  // ET: letter gap 3 dots
  assert.deepEqual(morseToPattern("ET"), [80, 240, 240]);
  // E E: word gap 7 dots
  assert.deepEqual(morseToPattern("E E"), [80, 560, 80]);
  assert.deepEqual(morseToPattern("A", { speed: "slow" }), [120, 120, 360]);
  assert.deepEqual(morseToPattern("A", { speed: "fast" }), [55, 55, 165]);
  assert.deepEqual(MORSE_SPEEDS, { slow: 120, medium: 80, fast: 55 });
  assert.equal(clampMorseSpeed("fast"), "fast"); assert.equal(clampMorseSpeed("warp"), "medium"); assert.equal(clampMorseSpeed(undefined), "medium");
  const p = morseToPattern("HI");
  assert.ok(p.every((n, i) => (i % 2 === 0 ? n > 0 : n > 0)));
  assert.equal(p.length % 2, 1, "pattern starts and ends with a vibration");
  assert.equal(patternDuration([40]), 40);
});
test("morse: long replies are capped to 120 characters at a word boundary", () => {
  const long = ("hello world ").repeat(40);
  const c = capMorseText(long);
  assert.equal(c.truncated, true);
  assert.ok(c.text.length <= MAX_MORSE_CHARS);
  assert.ok(!/\s$/.test(c.text));
  assert.equal(capMorseText("short").truncated, false);
  const full = morseToPattern(long);
  const capped = morseToPattern(long.slice(0, MAX_MORSE_CHARS));
  assert.ok(patternDuration(full) < patternDuration(morseToPattern(long, { maxChars: 10000 })));
  assert.ok(patternDuration(morseToPattern(long, { speed: "slow" })) < 180000);
});
test("morse: vibration calls navigator.vibrate and stop calls vibrate(0)", () => {
  const calls = [];
  const nav = { vibrate: (p) => { calls.push(p); return true; } };
  assert.equal(vibrationSupported(nav), true);
  const r = vibrateMorse("HI", { nav });
  assert.equal(r.ok, true); assert.deepEqual(calls[0], morseToPattern("HI"));
  assert.equal(vibrateAlert("listening", { nav }).ok, true); assert.deepEqual(calls[1], [40]);
  vibrateAlert("reply", { nav }); assert.deepEqual(calls[2], [60, 60, 60]);
  vibrateAlert("error", { nav }); assert.deepEqual(calls[3], [150, 80, 150]);
  assert.deepEqual(ALERT_PATTERNS.reply, [60, 60, 60]);
  assert.equal(vibrateAlert("nope", { nav }).ok, false);
  assert.equal(stopMorseVibration(nav), true); assert.equal(calls.at(-1), 0);
});
test("morse: missing or throwing navigator.vibrate falls back without errors", () => {
  for (const nav of [undefined, {}, { vibrate: undefined }]) {
    assert.equal(vibrationSupported(nav), false);
    assert.deepEqual([vibrateMorse("HI", { nav }).supported, vibrateMorse("HI", { nav }).ok], [false, false]);
    assert.equal(vibrateAlert("reply", { nav }).ok, false);
    assert.equal(stopMorseVibration(nav), false);
  }
  const boom = { vibrate: () => { throw new Error("nope"); } };
  assert.equal(vibrateMorse("HI", { nav: boom }).ok, false);
  assert.equal(vibrateAlert("error", { nav: boom }).ok, false);
  assert.equal(stopMorseVibration(boom), false);
  assert.equal(vibrateMorse("", { nav: { vibrate: () => true } }).ok, false);
  assert.match(UNSUPPORTED_NOTE, /^This device or browser does not support vibration output; captions and voice still work\.$/);
});

// ---- ALS / Switch Access helper: custom phrases and tremor guard (als-helper.js) ----
import { DEFAULT_PHRASES, CUSTOM_KEY, loadCustomPhrases, saveCustomPhrases, addCustomPhrase, removeCustomPhrase, cleanPhrase, createTapGuard, clampScanMs, clampDwellMs, clampDebounceMs } from "../app/js/als-helper.js";
const memStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test("als: default board has the nine essential phrases", () => {
  assert.deepEqual([...DEFAULT_PHRASES], ["Yes", "No", "Help", "Water", "Pain / Uncomfortable", "Tired", "Lights", "What time is it?", "Repeat that"]);
});
test("als: custom phrases are added, de-duplicated, removed and persisted in localStorage", () => {
  const st = memStorage();
  assert.deepEqual(loadCustomPhrases(st), []);
  let r = addCustomPhrase([], "  Call   Kathaleen ");
  assert.equal(r.ok, true); assert.deepEqual(r.list, ["Call Kathaleen"]);
  assert.equal(addCustomPhrase(r.list, "call kathaleen").ok, false);
  assert.equal(addCustomPhrase(r.list, "yes").ok, false, "built-in phrase not duplicated");
  assert.equal(addCustomPhrase(r.list, "   ").ok, false);
  assert.equal(cleanPhrase("x".repeat(100)).length, 60);
  saveCustomPhrases(r.list, st);
  assert.deepEqual(loadCustomPhrases(st), ["Call Kathaleen"]);
  const rm = removeCustomPhrase(loadCustomPhrases(st), "Call Kathaleen");
  assert.equal(rm.ok, true); assert.deepEqual(rm.list, []);
  assert.equal(removeCustomPhrase([], "Nope").ok, false);
  saveCustomPhrases(rm.list, st);
  assert.deepEqual(loadCustomPhrases(st), []);
});
test("als: corrupt or hostile stored phrases are ignored safely", () => {
  assert.deepEqual(loadCustomPhrases(memStorage({ [CUSTOM_KEY]: "{bad json" })), []);
  assert.deepEqual(loadCustomPhrases(memStorage({ [CUSTOM_KEY]: '{"a":1}' })), []);
  assert.deepEqual(loadCustomPhrases(memStorage({ [CUSTOM_KEY]: '["Ok", 5, null, "ok", "Tea"]' })), ["Ok", "Tea"]);
  const throwing = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(loadCustomPhrases(throwing), []);
  assert.equal(saveCustomPhrases(["a"], throwing), false);
});
test("als: scan, dwell and tremor settings clamp to allowed values", () => {
  assert.equal(clampScanMs("1500"), 1500); assert.equal(clampScanMs(4000), 4000); assert.equal(clampScanMs("9"), 2500);
  assert.equal(clampDwellMs("1200"), 1200); assert.equal(clampDwellMs(2000), 2000); assert.equal(clampDwellMs("5"), 0);
  assert.equal(clampDebounceMs("500"), 500); assert.equal(clampDebounceMs(900), 900); assert.equal(clampDebounceMs("x"), 0);
});
test("als: tremor guard ignores rapid repeat taps on the same button only", () => {
  let t = 1000;
  const g = createTapGuard(() => t);
  const a = {}, b = {};
  assert.equal(g.accept(a, 500), true);
  t += 100; assert.equal(g.accept(a, 500), false, "jitter within 500 ms ignored");
  assert.equal(g.accept(b, 500), true, "a different button is not blocked");
  t += 450; assert.equal(g.accept(a, 500), true, "after the window, accepted");
  t += 10; assert.equal(g.accept(a, 0), true, "off means never ignored");
  t += 10; assert.equal(g.accept(a, 0), true);
  t += 1000; assert.equal(g.accept(a, 900), true);
  t += 800; assert.equal(g.accept(a, 900), false);
});
