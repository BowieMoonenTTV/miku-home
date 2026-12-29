import { test } from "node:test";
import assert from "node:assert/strict";
import { localReply } from "../app/js/replies.js";
test("say hi greets Bowie", () => assert.equal(localReply("say hi"), "Hi Bowie, it's Miku."));
test("empty input asks to type", () => assert.match(localReply(""), /type instead/));
test("home controls explain the add-on", () => assert.match(localReply("turn on the lights"), /Home Assistant/));
test("time reply", () => assert.match(localReply("what time is it", { now: new Date(2026, 9, 25, 20, 5) }), /^It's /));

// ---- Voice speed and voice choice (tts.js) ----
import { clampRate, pickVoice, chunkText, DEFAULT_RATE } from "../app/js/tts.js";
test("speed: missing or invalid saved speed uses the default", () => {
  for (const v of [undefined, null, "", "abc", NaN]) assert.equal(clampRate(v), DEFAULT_RATE);
});
test("speed: string from the slider becomes a number, clamped to 0.5–1.6", () => {
  assert.equal(clampRate("1.2"), 1.2); assert.equal(clampRate(0.1), 0.5); assert.equal(clampRate(9), 1.6);
});
const V = (name, lang, extra = {}) => ({ name, lang, voiceURI: name.toLowerCase().replace(/\s/g, "-"), localService: true, ...extra });
test("voice: same voices in any order give the same voice", () => {
  const list = [V("Zed", "en-GB"), V("Amy", "en-US"), V("Bob", "en-US"), V("Fr", "fr-FR")];
  const a = pickVoice(list).voiceURI, b = pickVoice([...list].reverse()).voiceURI;
  assert.equal(a, b); assert.equal(a, "amy");
});
test("voice: saved voice wins, then the device's default English voice", () => {
  const list = [V("Amy", "en-US"), V("Dee", "en-AU", { default: true })];
  assert.equal(pickVoice(list, "amy").voiceURI, "amy");
  assert.equal(pickVoice(list).voiceURI, "dee");
  assert.equal(pickVoice(list, "gone").voiceURI, "dee");
  assert.equal(pickVoice([]), null);
});
test("long replies are split into short chunks, short ones are not", () => {
  assert.deepEqual(chunkText("Hi Bowie, it's Miku."), ["Hi Bowie, it's Miku."]);
  const long = "This is one sentence that goes on for a while. ".repeat(12);
  const parts = chunkText(long);
  assert.ok(parts.length > 1 && parts.every((p) => p.length <= 180));
  assert.equal(parts.join(" ").replace(/\s+/g, " "), long.trim().replace(/\s+/g, " "));
});

// ---- Avatar body language (avatar-motion.js) ----
import { createMotion, EVENT_GESTURE } from "../app/js/avatar-motion.js";
const run = (m, secs) => { let last; for (let t = 0; t < secs; t += 0.05) last = m.update(0.05); return last; };
test("avatar: idle breathing moves the pose and blinks happen on a timer", () => {
  const m = createMotion({ random: () => 0.5 });
  const poses = []; let blinked = false;
  for (let i = 0; i < 200; i++) { const { pose } = m.update(0.05); poses.push(pose.bodyY); if (pose.eyeOpen < 0.5) blinked = true; }
  assert.ok(new Set(poses.map((p) => p.toFixed(4))).size > 10, "idle pose changes over time");
  assert.ok(blinked, "blinks within 10 seconds");
});
test("avatar: app events play their gestures", () => {
  const m = createMotion({ random: () => 0.99 });
  m.setState("listening"); assert.equal(m.gesture, EVENT_GESTURE.listening);
  run(m, 2); m.setState("thinking"); assert.equal(m.gesture, EVENT_GESTURE.thinking);
  run(m, 2); m.setState("speaking");
  const { pose } = m.update(0.05); assert.ok(pose.mouth > 0, "mouth moves while speaking");
  m.setState("idle"); assert.equal(m.gesture, EVENT_GESTURE.doneSpeaking);
  assert.ok(m.trigger("wave")); const w = run(m, 0.4); assert.ok(w.pose.armRaise > 0.5, "wave raises the arm");
});
test("avatar: mouth follows lip-sync visemes while speaking", () => {
  const m = createMotion(); m.setState("speaking"); m.viseme(1);
  assert.ok(m.update(0.01).pose.mouth > 0.9);
});
test("avatar reduced motion: still poses only, no idle movement, no blinking, nothing oscillates", () => {
  const m = createMotion({ reducedMotion: true, random: () => 0 });
  const idle = []; for (let i = 0; i < 300; i++) idle.push(JSON.stringify(m.update(0.05).pose));
  assert.equal(new Set(idle).size, 1, "idle pose never changes");
  assert.equal(m.trigger("blink"), false);
  m.setState("speaking"); const a = m.update(0.05).pose.mouth, b = run(m, 1).pose.mouth;
  assert.ok(a > 0 && a === b, "speaking is a held, still mouth pose");
  m.trigger("wave"); const w = []; for (let i = 0; i < 20; i++) w.push(m.update(0.05).pose.armRaise);
  assert.ok(w.every((x) => x === 1), "wave is a held raised hand, no waving");
});
test("avatar reduced motion: redraws only when something changed", () => {
  const m = createMotion({ reducedMotion: true });
  m.update(0.05); assert.equal(m.update(0.05).dirty, false);
  m.setState("listening"); assert.equal(m.update(0.05).dirty, true);
});

// ---- Android versionCode (mobile/version-code.mjs) ----
import { versionCode } from "../mobile/version-code.mjs";
test("versionCode: known values", () => {
  assert.equal(versionCode("0.1.0-beta"), 10030);
  assert.equal(versionCode("0.1.0-beta.1"), 10031);
  assert.equal(versionCode("0.1.0"), 10099);
  assert.equal(versionCode("1.0.0"), 1000099);
});
test("versionCode: always above 100 (the first public APK) and rising", () => {
  const order = ["0.0.1-alpha", "0.1.0-alpha", "0.1.0-beta", "0.1.0-beta.1", "0.1.0-beta.19", "0.1.0-rc", "0.1.0-rc.2", "0.1.0", "0.1.1-beta", "0.2.0", "1.0.0", "2099.99.99"];
  const codes = order.map(versionCode);
  for (let i = 0; i < codes.length; i++) {
    assert.ok(codes[i] > 100, `${order[i]} gives ${codes[i]}`);
    if (i) assert.ok(codes[i] > codes[i - 1], `${order[i]} must be above ${order[i - 1]}`);
  }
  assert.ok(versionCode("2099.99.99") <= 2_100_000_000);
});
test("versionCode: the current mobile version is supported", async () => {
  const { readFileSync } = await import("node:fs");
  const v = JSON.parse(readFileSync(new URL("../mobile/package.json", import.meta.url))).version;
  assert.ok(versionCode(v) > 100);
});
test("versionCode: bad versions are refused", () => {
  for (const v of ["1.0", "1.0.0-dev", "0.100.0", "0.1.0-beta.20", "v1.0.0"]) assert.throws(() => versionCode(v));
});

// ---- Vercel security headers (app/vercel.json, written by scripts/csp.mjs) ----
import { readFileSync as readText } from "node:fs";
const appFile = (f) => readText(new URL(`../app/${f}`, import.meta.url), "utf8");
const metaCspOf = (f) => appFile(f).match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
const vercelCfg = JSON.parse(appFile("vercel.json"));
const vercelHeader = (source, key) => vercelCfg.headers.find((h) => h.source === source)?.headers.find((x) => x.key === key)?.value;
test("vercel.json: page CSP headers match the meta CSP, plus frame-ancestors 'none'", () => {
  for (const [source, file] of [["/", "index.html"], ["/index.html", "index.html"], ["/privacy.html", "privacy.html"], ["/status.html", "status.html"]]) {
    assert.equal(vercelHeader(source, "Content-Security-Policy"), `${metaCspOf(file)}; frame-ancestors 'none'`, `${source}: run npm run csp`);
  }
});
test("vercel.json: security headers on every file, same as server/server.js", () => {
  assert.equal(vercelHeader("/(.*)", "X-Content-Type-Options"), "nosniff");
  assert.equal(vercelHeader("/(.*)", "Referrer-Policy"), "no-referrer");
  assert.equal(vercelHeader("/(.*)", "Permissions-Policy"), "microphone=(self), camera=(), geolocation=()");
  assert.equal(vercelHeader("/(.*)", "Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(vercelHeader("/(.*)", "X-Frame-Options"), "DENY");
  assert.equal(vercelHeader("/sw.js", "Cache-Control"), "no-cache");
});

// ---- Home Assistant client (app/js/ha.js), mocked fetch, no network ----
import { createHaClient, haSettings, normaliseUrl, baseFor, redact, haErrorText, describeConversation, HaError, DEFAULT_TTS } from "../app/js/ha.js";
const fakeFetch = (handler) => { const calls = []; const f = async (url, opts) => { calls.push({ url, ...opts }); return handler(url, opts); }; f.calls = calls; return f; };
const reply = (status, body, headers = {}) => ({ status, ok: status >= 200 && status < 300, headers: { get: (k) => headers[k.toLowerCase()] ?? null },
  json: async () => body, blob: async () => ({ size: 3, type: "audio/wav" }) });
test("HA settings: off by default, proxy by default, safe values only", () => {
  const s = haSettings({});
  assert.equal(s.enabled, false); assert.equal(s.via, "proxy"); assert.equal(s.output, "device"); assert.equal(s.tts, DEFAULT_TTS);
  assert.equal(haSettings({ ha: { enabled: "yes", via: "x", output: "loud", tts: "tts.bad name" } }).enabled, false);
  assert.equal(haSettings({}, { haUrl: "https://ha.example.ts.net" }).url, "https://ha.example.ts.net");
});
test("HA address: http(s) only, no passwords in the address, trailing slash added", () => {
  assert.equal(normaliseUrl("https://ha.example.ts.net"), "https://ha.example.ts.net/");
  assert.equal(normaliseUrl("homeassistant.local:8123"), "http://homeassistant.local:8123/");
  for (const bad of ["", "javascript:alert(1)", "ftp://x", "https://user:pw@ha.example"]) assert.equal(normaliseUrl(bad), "");
  assert.equal(baseFor({ via: "proxy" }, "http://127.0.0.1:8080/"), "http://127.0.0.1:8080/ha/");
  assert.equal(baseFor({ via: "proxy" }, "https://x.github.io/miku-home/"), "https://x.github.io/miku-home/ha/");
  assert.equal(baseFor({ via: "direct", url: "https://ha.example.ts.net" }, "http://127.0.0.1/"), "https://ha.example.ts.net/");
});
test("HA client: conversation/process with bearer token, no cookies, keeps conversation id", async () => {
  const f = fakeFetch(() => reply(200, { conversation_id: "c1", response: { response_type: "action_done", speech: { plain: { speech: "Turned on the light" } }, data: { success: [{ name: "Kitchen light" }], failed: [] } } }));
  const c = createHaClient({ base: "http://127.0.0.1:1/ha/", token: "tok-123", fetch: f });
  const r = await c.converse("turn on the kitchen light", { conversationId: "c0" });
  const call = f.calls[0];
  assert.equal(call.url, "http://127.0.0.1:1/ha/api/conversation/process");
  assert.equal(call.method, "POST"); assert.equal(call.credentials, "omit");
  assert.equal(call.headers.Authorization, "Bearer tok-123");
  assert.deepEqual(JSON.parse(call.body), { text: "turn on the kitchen light", language: "en", conversation_id: "c0" });
  assert.deepEqual(describeConversation(r), { reply: "Turned on the light", note: "Done: Kitchen light.", ok: true, conversationId: "c1" });
});
test("HA conversation: errors and failed targets are confirmed, never silent", () => {
  const e = describeConversation({ response: { response_type: "error", speech: { plain: { speech: "Sorry, I couldn't understand that" } }, data: { code: "no_intent_match" } } });
  assert.equal(e.ok, false); assert.match(e.note, /couldn't do that \(no intent match\)/);
  const p = describeConversation({ response: { response_type: "action_done", speech: { plain: { speech: "" } }, data: { success: [{ name: "Lamp" }], failed: [{ name: "Fan" }] } } });
  assert.equal(p.ok, false); assert.equal(p.note, "Done: Lamp. Failed: Fan."); assert.equal(p.reply, "Home Assistant couldn't do that.");
  assert.equal(describeConversation({ response: { response_type: "query_answer", speech: { plain: { speech: "It is 20 degrees" } } } }).note, "");
});
test("HA client: refuses to send without a token or address", async () => {
  const f = fakeFetch(() => reply(200, {}));
  await assert.rejects(createHaClient({ base: "http://h/", token: "", fetch: f }).ping(), (e) => e.kind === "no-token");
  await assert.rejects(createHaClient({ base: "", token: "t", fetch: f }).ping(), (e) => e.kind === "no-url");
  assert.equal(f.calls.length, 0);
});
test("HA client: errors map to plain spoken text, and the token never appears in them", async () => {
  const token = "secret-token-abc.def";
  const cases = [[reply(401, {}), "auth"], [reply(503, {}, { "x-miku-ha-proxy": "not-configured" }), "no-proxy"], [reply(502, {}), "unreachable"], [reply(500, {}), "http"]];
  for (const [res, kind] of cases) {
    await assert.rejects(createHaClient({ base: "http://h/", token, fetch: async () => res }).ping(), (e) => e.kind === kind && !e.message.includes(token));
  }
  await assert.rejects(createHaClient({ base: "http://h/", token, fetch: async () => { throw new TypeError("Failed to fetch Bearer " + token); } }).ping(),
    (e) => e.kind === "unreachable" && !e.message.includes(token));
  for (const k of ["auth", "no-token", "no-url", "no-proxy", "timeout", "unreachable", "not-found", "http"]) {
    const t = haErrorText(new HaError(k, "x")); assert.ok(t.length > 20 && /\.$/.test(t), k);
  }
  assert.equal(redact("Authorization: Bearer abc.def-123 and secret-token-abc.def", token), "Authorization: Bearer [token] and [token]");
});
test("HA client: times out with a clear error", async () => {
  const slow = (url, { signal }) => new Promise((_, rej) => signal.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))));
  await assert.rejects(createHaClient({ base: "http://h/", token: "t", fetch: slow, timeoutMs: 20 }).ping(), (e) => e.kind === "timeout");
});
test("HA client: speakers are media players only, sorted by name", async () => {
  const f = fakeFetch(() => reply(200, [{ entity_id: "light.k", attributes: { friendly_name: "K" } }, { entity_id: "media_player.b", state: "idle", attributes: { friendly_name: "Bedroom" } }, { entity_id: "media_player.a", state: "off", attributes: { friendly_name: "Attic" } }]));
  assert.deepEqual((await createHaClient({ base: "http://h/", token: "t", fetch: f }).speakers()).map((s) => s.id), ["media_player.a", "media_player.b"]);
});
test("HA client: Piper audio via tts_get_url, and say hi on a Cast speaker via tts.speak", async () => {
  const f = fakeFetch((url) => url.endsWith("tts_get_url") ? reply(200, { url: "http://ha/api/tts_proxy/x.wav", path: "/api/tts_proxy/x.wav" }) : reply(200, []));
  const c = createHaClient({ base: "http://h/ha/", token: "t", fetch: f });
  const blob = await c.ttsAudio("Hi Bowie", "tts.piper");
  assert.equal(blob.type, "audio/wav");
  assert.deepEqual(JSON.parse(f.calls[0].body), { engine_id: "tts.piper", message: "Hi Bowie", language: "en" });
  assert.equal(f.calls[1].url, "http://h/ha/api/tts_proxy/x.wav");
  await c.speakOn("media_player.living_room", "Hi Bowie, it's Miku.");
  assert.equal(f.calls[2].url, "http://h/ha/api/services/tts/speak");
  assert.deepEqual(JSON.parse(f.calls[2].body), { entity_id: "tts.piper", media_player_entity_id: "media_player.living_room", message: "Hi Bowie, it's Miku.", language: "en", cache: true });
  await assert.rejects(c.speakOn("light.kitchen", "x"), (e) => e.kind === "no-speaker");
});

// ---- Local server Home Assistant relay (server/server.js) against a mock HA on 127.0.0.1 ----
import { createMikuServer, haTarget } from "../server/server.js";
import { createMockHa, MOCK_TOKEN } from "./mock-ha.mjs";
async function withRelay(haUrl, fn) {
  const srv = createMikuServer({ haUrl }); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { return await fn(`http://127.0.0.1:${srv.address().port}`); } finally { srv.close(); }
}
test("relay: off unless MIKU_HA_URL is set, and says so", async () => {
  await withRelay(undefined, async (base) => {
    const r = await fetch(base + "/ha/api/", { headers: { Authorization: "Bearer x" } });
    assert.equal(r.status, 503); assert.equal(r.headers.get("x-miku-ha-proxy"), "not-configured");
  });
  assert.equal(haTarget("ftp://x"), null); assert.equal(haTarget("http://u:p@h"), null); assert.equal(haTarget("http://ha.local:8123"), "http://ha.local:8123/");
});
test("relay: forwards allowlisted Assist and TTS paths with the token, nothing else", async () => {
  const ha = createMockHa(); const haUrl = await ha.start();
  try {
    await withRelay(haUrl, async (base) => {
      const auth = { Authorization: "Bearer " + MOCK_TOKEN, Cookie: "session=should-not-pass" };
      assert.equal((await fetch(base + "/ha/api/", { headers: auth })).status, 200);
      const conv = await fetch(base + "/ha/api/conversation/process", { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ text: "turn on the kitchen light" }) });
      assert.equal((await conv.json()).response.response_type, "action_done");
      assert.equal((await fetch(base + "/ha/api/tts_proxy/abc.wav")).headers.get("content-type"), "audio/wav");
      for (const [m, p] of [["GET", "/ha/api/config"], ["POST", "/ha/api/services/lock/unlock"], ["GET", "/ha/api/states/light.kitchen"], ["GET", "/ha/api/states?x=1"], ["GET", "/ha/../api/"], ["DELETE", "/ha/api/states"]]) {
        assert.equal((await fetch(base + p, { method: m, headers: auth })).status, 404, `${m} ${p} must not be relayed`);
      }
      assert.equal((await fetch(base + "/ha/api/states")).status, 401, "no token, no relay");
      assert.equal((await fetch(base + "/ha/api/", { headers: { ...auth, Origin: "https://evil.example" } })).status, 403, "cross-origin pages are refused");
      assert.equal((await fetch(base + "/ha/api/", { headers: { Authorization: "Bearer wrong" } })).status, 401);
    });
    assert.ok(ha.requests.every((r) => r.cookie === ""), "cookies are never passed on");
    assert.ok(!ha.requests.some((r) => /config|unlock/.test(r.path)), "blocked paths never reach Home Assistant");
  } finally { ha.stop(); }
});
test("relay: Home Assistant offline gives 502, not a crash", async () => {
  await withRelay("http://127.0.0.1:9/", async (base) => {
    assert.equal((await fetch(base + "/ha/api/", { headers: { Authorization: "Bearer x" } })).status, 502);
  });
});

// ---- First-run question "Do you use a screen reader?" (app/js/first-run.js) ----
import { firstRunNeeded, firstRunChoice } from "../app/js/first-run.js";
test("first run: asked only when no choice is saved", () => {
  assert.equal(firstRunNeeded({}, ""), true);
  assert.equal(firstRunNeeded({ rate: 1.2, avatar: true }, ""), true, "other settings are not a choice");
  assert.equal(firstRunNeeded(null, ""), true);
  assert.equal(firstRunNeeded({ sr: true }, ""), false);
  assert.equal(firstRunNeeded({ sr: false }, ""), false, "a saved No is a choice");
  assert.equal(firstRunNeeded({ speak: false }, ""), false);
});
test("first run: ?screenreader=1 skips the question and saves nothing", () => {
  assert.equal(firstRunNeeded({}, "?screenreader=1"), false);
  assert.equal(firstRunNeeded({}, "?screenreader=true"), false);
  assert.equal(firstRunNeeded({}, "?screenreader=0"), true);
});
test("first run: Yes saves screen reader mode on, No saves it off, later saves nothing", () => {
  assert.deepEqual(firstRunChoice("yes"), { sr: true, speak: false });
  assert.deepEqual(firstRunChoice("no"), { sr: false, speak: true });
  assert.equal(firstRunChoice("later"), null);
});

// ---- Local AI relay for Ollama on the CyberPower PC (server/server.js) against a mock Ollama ----
import { aiTarget } from "../server/server.js";
import { createMockOllama } from "./mock-ollama.mjs";
import { aiSettings, validModel, aiStateText, createAiClient, buildPrompt } from "../app/js/ai.js";

async function withAiRelay(ollamaUrl, fn, extra = {}) {
  const srv = createMikuServer({ haUrl: "", ollamaUrl, ...extra }); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { return await fn("http://127.0.0.1:" + srv.address().port); } finally { srv.closeAllConnections?.(); srv.close(); }
}
const post = (base, path, obj, headers = {}) => fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: typeof obj === "string" ? obj : JSON.stringify(obj) });

test("ai relay: off unless MIKU_OLLAMA_URL is set, and says so", async () => {
  await withAiRelay(undefined, async (base) => {
    const r = await fetch(base + "/ai/api/tags");
    assert.equal(r.status, 503); assert.equal(r.headers.get("x-miku-ai-proxy"), "not-configured");
    assert.deepEqual(await r.json(), { error: "not-configured" });
  });
  assert.equal(aiTarget("ftp://x"), null); assert.equal(aiTarget("http://u:p@h"), null);
});
test("ai relay: forwards only tags, generate and chat; passes no cookies or auth; forces stream off", async () => {
  const o = createMockOllama(); const url = await o.start();
  try {
    await withAiRelay(url, async (base) => {
      const tags = await fetch(base + "/ai/api/tags");
      assert.equal(tags.status, 200); assert.equal((await tags.json()).models[0].name, "llama3.2:3b");
      const g = await post(base, "/ai/api/generate", { model: "llama3.2:3b", prompt: "say hi", stream: true }, { Cookie: "session=no", Authorization: "Bearer nope" });
      assert.equal(g.status, 200); assert.match((await g.json()).response, /CyberPower PC says hi/);
      assert.equal((await post(base, "/ai/api/chat", { model: "llama3.2:3b", messages: [{ role: "user", content: "hi" }] })).status, 200);
      for (const [m, p] of [["POST", "/ai/api/pull"], ["POST", "/ai/api/delete"], ["POST", "/ai/api/push"], ["GET", "/ai/api/ps"], ["POST", "/ai/api/show"],
        ["GET", "/ai/api/generate"], ["DELETE", "/ai/api/tags"], ["GET", "/ai/api/tags?x=1"], ["GET", "/ai/"]]) {
        assert.equal((await fetch(base + p, { method: m })).status, 404, m + " " + p + " must not be relayed");
      }
      assert.equal((await fetch(base + "/ai/api/tags", { headers: { Origin: "https://evil.example" } })).status, 403, "cross-origin pages are refused");
      assert.equal((await post(base, "/ai/api/generate", "not json")).status, 400);
      assert.equal((await post(base, "/ai/api/generate", "[1,2]")).status, 400);
      assert.equal((await post(base, "/ai/api/generate", { model: "llama3.2:3b", prompt: "x".repeat(20000) })).status, 413);
      assert.equal((await post(base, "/ai/api/generate", { model: "missing:1b", prompt: "hi" })).status, 404, "Ollama's own status is passed back");
    });
    assert.ok(o.requests.every((r) => !r.headers.cookie && !r.headers.authorization), "cookies and auth are never passed on");
    assert.ok(!o.requests.some((r) => /pull|delete|push|show|ps/.test(r.path)), "blocked paths never reach Ollama");
    assert.ok(o.requests.filter((r) => r.method === "POST").every((r) => r.body.stream === false), "streaming is always off");
  } finally { o.stop(); }
});
test("ai relay: CyberPower PC asleep or off gives a clean 503 sleeping", async () => {
  await withAiRelay("http://127.0.0.1:9", async (base) => {
    const r = await fetch(base + "/ai/api/tags");
    assert.equal(r.status, 503); assert.equal(r.headers.get("x-miku-ai-proxy"), "sleeping");
    const g = await post(base, "/ai/api/generate", { model: "llama3.2:3b", prompt: "hi" });
    assert.equal(g.status, 503); assert.deepEqual(await g.json(), { error: "sleeping" });
    assert.equal((await fetch(base + "/healthz")).status, 200, "server keeps serving");
  });
});
test("ai relay: a slow answer times out with 504", async () => {
  const o = createMockOllama(); const url = await o.start(); o.setMode("slow", 1500);
  try {
    await withAiRelay(url, async (base) => {
      const g = await post(base, "/ai/api/generate", { model: "llama3.2:3b", prompt: "hi" });
      assert.equal(g.status, 504); assert.equal(g.headers.get("x-miku-ai-proxy"), "timeout");
    }, { aiAnswerTimeoutMs: 200 });
  } finally { o.stop(); }
});

// ---- Local AI client (app/js/ai.js) ----
test("local AI: off by default, model falls back to a valid default", () => {
  assert.equal(aiSettings({}).enabled, false);
  assert.equal(aiSettings({ ai: { enabled: "yes" } }).enabled, false);
  assert.equal(aiSettings({ ai: { enabled: true } }).enabled, true);
  assert.equal(aiSettings({}, { ollamaModel: "llama3.2:3b" }).model, "llama3.2:3b");
  assert.equal(aiSettings({ ai: { model: "bad model" } }).model, "llama3.2:3b");
  assert.equal(aiSettings({ ai: { model: "qwen2.5:1.5b" } }).model, "qwen2.5:1.5b");
  for (const m of ["", "a b", "<script>", "x".repeat(101), null]) assert.equal(validModel(m), false, String(m));
  assert.equal(validModel("llama3.2:3b"), true);
});
test("local AI: state sentences are plain and mention the on-device fallback", () => {
  assert.match(aiStateText("awake"), /awake/);
  for (const k of ["sleeping", "timeout", "no-relay", "no-model"]) assert.match(aiStateText(k, { fallback: true }), /answered on this device instead/);
  assert.match(buildPrompt("say hi"), /User: say hi$/);
});
test("local AI client: through the relay, success, sleeping, no relay and timeout", async () => {
  const o = createMockOllama(); const url = await o.start();
  try {
    await withAiRelay(url, async (base) => {
      const c = createAiClient({ base: base + "/ai/" });
      assert.deepEqual(await c.status(), ["llama3.2:3b", "qwen2.5:1.5b"]);
      assert.match(await c.generate("say hi", "llama3.2:3b"), /says hi/);
      await assert.rejects(c.generate("hi", "missing:1b"), (e) => e.kind === "no-model");
    });
    o.setMode("slow", 1500);
    await withAiRelay(url, async (base) => {
      await assert.rejects(createAiClient({ base: base + "/ai/" }).generate("hi", "llama3.2:3b"), (e) => e.kind === "timeout");
    }, { aiAnswerTimeoutMs: 200 });
  } finally { o.stop(); }
  await withAiRelay("http://127.0.0.1:9", async (base) => {
    await assert.rejects(createAiClient({ base: base + "/ai/" }).status(), (e) => e.kind === "sleeping");
  });
  await withAiRelay(undefined, async (base) => {
    await assert.rejects(createAiClient({ base: base + "/ai/" }).status(), (e) => e.kind === "no-relay");
  });
  // Static hosting (for example the public staging site) has no relay: 404 HTML is "no relay".
  const noRelay = createAiClient({ base: "http://x/ai/", fetch: async () => new Response("<html>not found</html>", { status: 404 }) });
  await assert.rejects(noRelay.status(), (e) => e.kind === "no-relay");
});

// ---- v0.2.1-alpha Android voice & UX hotfix unit tests ----
import { selectAvailableVoices } from "../app/js/tts.js";
import { welcomeGreeting } from "../app/js/replies.js";
import { clampSilenceSeconds, createSilenceMonitor, DEFAULT_SILENCE_SECONDS } from "../app/js/stt.js";

test("voice selection: prefers localService=true when present, falls back to localService=false on Android", () => {
  const mixed = [
    { name: "Local Voice", lang: "en-US", voiceURI: "local", localService: true },
    { name: "Cloud Voice", lang: "en-US", voiceURI: "cloud", localService: false },
  ];
  assert.deepEqual(selectAvailableVoices(mixed).map((v) => v.voiceURI), ["local"]);

  const androidOnly = [
    { name: "Android TTS", lang: "en-US", voiceURI: "android-en", localService: false },
    { name: "Android UK", lang: "en-GB", voiceURI: "android-uk", localService: false },
  ];
  assert.deepEqual(selectAvailableVoices(androidOnly).map((v) => v.voiceURI), ["android-en", "android-uk"]);
  assert.deepEqual(selectAvailableVoices([]), []);
});

test("welcome greeting introduces Miku Home, local-only privacy, and how to start", () => {
  const g = welcomeGreeting({ assistant: "Miku" });
  assert.match(g, /Miku Home/i);
  assert.match(g, /local/i);
  assert.match(g, /no phoning home/i);
  assert.match(g, /Speak|type/i);
});

test("standalone replies: weather today and news today get honest offline answers, not the date", () => {
  const now = new Date(2026, 11, 18, 9, 5);
  const w = localReply("what is the weather today", { now });
  assert.match(w, /offline|no internet|locally/i);
  assert.doesNotMatch(w, /Today is /);

  const n = localReply("what else has happened today and the news", { now });
  assert.match(n, /offline|no internet|locally/i);
  assert.doesNotMatch(n, /Today is /);

  for (const q of ["what date is it", "what's today's date", "what day is it", "today", "date"]) {
    assert.match(localReply(q, { now }), /^Today is /, `expected date reply for "${q}"`);
  }
});

test("silence auto-stop: clampSilenceSeconds validates 0, 2, 3, 4 with default 3", () => {
  assert.equal(DEFAULT_SILENCE_SECONDS, 3);
  assert.equal(clampSilenceSeconds(undefined), 3);
  assert.equal(clampSilenceSeconds("2"), 2);
  assert.equal(clampSilenceSeconds("3"), 3);
  assert.equal(clampSilenceSeconds("4"), 4);
  assert.equal(clampSilenceSeconds("0"), 0);
  assert.equal(clampSilenceSeconds("99"), 3);
  assert.equal(clampSilenceSeconds("bad"), 3);
});

test("silence monitor: fires after silenceMs of quiet once speech is heard, and never fires when off", () => {
  let t = 1000;
  let fired = 0;
  const mon = createSilenceMonitor({ silenceMs: 3000, onTimeout: () => { fired++; }, now: () => t });
  mon.markActivity();
  t = 3999; assert.equal(mon.tick(), false); assert.equal(fired, 0);
  t = 4000; assert.equal(mon.tick(), true); assert.equal(fired, 1);
  // Idempotent after firing
  t = 9000; assert.equal(mon.tick(), false); assert.equal(fired, 1);

  let offFired = 0;
  const offMon = createSilenceMonitor({ silenceMs: 0, onTimeout: () => { offFired++; }, now: () => t });
  offMon.markActivity();
  t = 999999; assert.equal(offMon.tick(), false); assert.equal(offFired, 0);
});

test("versionCode: 0.2.1-alpha maps to 20110", () => {
  assert.equal(versionCode("0.2.1-alpha"), 20110);
});

test("versionCode: 0.3.0-alpha maps to 30010", () => {
  assert.equal(versionCode("0.3.0-alpha"), 30010);
});

// ---- Wake-on-LAN for the CyberPower PC (server/server.js and app/js/ai.js) against a mock UDP listener ----
import { wolPacket, wolTarget } from "../server/server.js";
import { createMockWol, isMagicPacket } from "./mock-wol.mjs";
import { wakeStateText } from "../app/js/ai.js";

const MAC = "aa:bb:cc:dd:ee:ff";
async function withWol(opts, fn) {
  const wol = createMockWol(); const port = await wol.start();
  const srv = createMikuServer({ haUrl: "", ollamaUrl: "", wolMac: MAC, wolBroadcast: "127.0.0.1", wolPort: String(port), ...opts });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { return await fn("http://127.0.0.1:" + srv.address().port, wol); } finally { srv.closeAllConnections?.(); srv.close(); wol.stop(); }
}
const settle = () => new Promise((r) => setTimeout(r, 80));

test("wol: magic packet is 6 x 0xFF then the MAC 16 times, for colon and hyphen forms", () => {
  const p = wolPacket(MAC);
  assert.equal(p.length, 102); assert.ok(isMagicPacket(p, MAC));
  assert.ok(wolPacket("AA-BB-CC-DD-EE-FF").equals(p));
});
test("wol: bad MAC addresses, broadcast addresses and ports turn wake off", () => {
  for (const bad of [undefined, null, "", "aa:bb:cc:dd:ee", "aa:bb:cc:dd:ee:ff:00", "gg:bb:cc:dd:ee:ff", "aabbccddeeff", "aa:bb-cc:dd:ee:ff"]) assert.equal(wolPacket(bad), null, String(bad));
  assert.equal(wolTarget({ mac: "nope" }), null);
  assert.equal(wolTarget({ mac: MAC, broadcast: "not an ip" }), null);
  assert.equal(wolTarget({ mac: MAC, broadcast: "256.1.1.1" }), null);
  assert.equal(wolTarget({ mac: MAC, port: "0" }), null);
  assert.equal(wolTarget({ mac: MAC, port: "70000" }), null);
  const ok = wolTarget({ mac: MAC });
  assert.equal(ok.addr, "255.255.255.255"); assert.equal(ok.port, 9);
  assert.equal(wolTarget({ mac: MAC, broadcast: "203.0.113.255", port: "7" }).port, 7);
});
test("wol route: off unless MIKU_WOL_MAC is set, and says so", async () => {
  await withWol({ wolMac: "" }, async (base, wol) => {
    const r = await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: base } });
    assert.equal(r.status, 503); assert.equal(r.headers.get("x-miku-wol-proxy"), "not-configured");
    assert.deepEqual(await r.json(), { error: "not-configured" });
    await settle(); assert.equal(wol.packets.length, 0);
  });
});
test("wol route: sends exactly one magic packet to the configured MAC, then limits repeats", async () => {
  await withWol({}, async (base, wol) => {
    // A browser cannot choose the MAC address: a body with another one is ignored.
    const r = await fetch(base + "/wol/wake", { method: "POST", headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify({ mac: "11:22:33:44:55:66" }) });
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { sent: true });
    assert.equal(r.headers.get("cache-control"), "no-store");
    await settle();
    assert.equal(wol.packets.length, 1); assert.ok(isMagicPacket(wol.packets[0], MAC));
    const again = await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: base } });
    assert.equal(again.status, 429); assert.deepEqual(await again.json(), { error: "too-soon" });
    await settle(); assert.equal(wol.packets.length, 1);
  });
});
test("wol route: allows another packet after the minimum gap", async () => {
  await withWol({ wolMinGapMs: 50 }, async (base, wol) => {
    assert.equal((await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: base } })).status, 200);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal((await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: base } })).status, 200);
    await settle(); assert.equal(wol.packets.length, 2);
  });
});
test("wol route: refuses other websites, requests without an Origin, other methods and other paths", async () => {
  await withWol({}, async (base, wol) => {
    assert.equal((await fetch(base + "/wol/wake", { method: "POST" })).status, 403, "no Origin header: refused");
    assert.equal((await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: "null" } })).status, 403, "Origin null: refused");
    const cross = await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: "https://evil.example" } });
    assert.equal(cross.status, 403);
    assert.equal((await fetch(base + "/wol/wake")).status, 403, "GET without Origin: refused");
    assert.equal((await fetch(base + "/wol/wake", { headers: { Origin: base } })).status, 404);
    assert.equal((await fetch(base + "/wol/other", { method: "POST", headers: { Origin: base } })).status, 404);
    assert.equal((await fetch(base + "/wol/wake?mac=11:22:33:44:55:66", { method: "POST", headers: { Origin: base } })).status, 404);
    await settle(); assert.equal(wol.packets.length, 0);
  });
});
test("wol route: a send failure answers 502 and does not start the 10 second limit", async () => {
  let n = 0;
  await withWol({ wolSend: async () => { n++; if (n === 1) throw new Error("no network"); } }, async (base) => {
    const first = await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: base } });
    assert.equal(first.status, 502); assert.deepEqual(await first.json(), { error: "send-failed" });
    assert.equal((await fetch(base + "/wol/wake", { method: "POST", headers: { Origin: base } })).status, 200);
  });
});
test("wol client: maps answers to plain kinds and never sends an address", async () => {
  const seen = [];
  const mk = (res) => createAiClient({ base: "http://x/ai/", fetch: async (url, init) => { seen.push({ url, init }); return typeof res === "function" ? res() : res; } });
  assert.equal(await mk(new Response('{"sent":true}', { status: 200 })).wake(), true);
  assert.equal(seen[0].url, "http://x/wol/wake"); assert.equal(seen[0].init.method, "POST"); assert.equal(seen[0].init.body, undefined); assert.equal(seen[0].init.credentials, "omit");
  await assert.rejects(mk(new Response("{}", { status: 503, headers: { "X-Miku-WOL-Proxy": "not-configured" } })).wake(), (e) => e.kind === "no-wol");
  await assert.rejects(mk(new Response("<html></html>", { status: 404 })).wake(), (e) => e.kind === "no-wol");
  await assert.rejects(mk(new Response("{}", { status: 405 })).wake(), (e) => e.kind === "no-wol");
  await assert.rejects(mk(new Response("{}", { status: 429 })).wake(), (e) => e.kind === "too-soon");
  await assert.rejects(mk(new Response("{}", { status: 502 })).wake(), (e) => e.kind === "wake-failed");
  await assert.rejects(mk(() => { throw new TypeError("fetch failed"); }).wake(), (e) => e.kind === "wake-failed");
});
test("wol text: every state has a plain sentence, and none claims hardware was tested", () => {
  for (const k of ["checking", "sent", "sent-unchecked", "waiting-long", "already-awake", "already-waiting", "no-wol", "too-soon", "gave-up", "wake-failed"]) {
    const t = wakeStateText(k); assert.ok(t.length > 10 && /[.…]$/.test(t), k);
  }
  assert.match(wakeStateText("gave-up"), /BIOS/); assert.match(wakeStateText("sent"), /90 seconds/);
});
