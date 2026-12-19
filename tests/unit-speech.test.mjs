// Unit tests for the faster-whisper speech relay, the client, and confirm-and-retry helpers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createMikuServer, sttTarget, STT_MAX_BODY } from "../server/server.js";
import { createMockWhisper } from "./mock-whisper.mjs";
import {
  whisperSettings, validWhisperModel, validLanguage, whisperStateText, createWhisperClient,
  DEFAULT_WHISPER_MODEL, confirmSpeechEnabled, confirmHeardText,
} from "../app/js/whisper.js";

async function withSttRelay(whisperUrl, fn, extra = {}) {
  const srv = createMikuServer({ haUrl: "", ollamaUrl: "", whisperUrl, ...extra });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { return await fn("http://127.0.0.1:" + srv.address().port); }
  finally { srv.closeAllConnections?.(); srv.close(); }
}

function formBody(bytes = 32) {
  const boundary = "----MikuTestBoundary";
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="clip.webm"\r\nContent-Type: audio/webm\r\n\r\n`),
    Buffer.alloc(bytes, 1),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return { payload, type: `multipart/form-data; boundary=${boundary}` };
}

test("speech relay: off unless MIKU_WHISPER_URL is set, and says so without a sleeping marker", async () => {
  await withSttRelay(undefined, async (base) => {
    const r = await fetch(base + "/stt/health");
    assert.equal(r.status, 503);
    assert.equal(r.headers.get("x-miku-stt-proxy"), "not-configured");
    assert.deepEqual(await r.json(), { error: "not-configured" });
  });
  assert.equal(sttTarget("ftp://x"), null);
  assert.equal(sttTarget("http://u:p@h"), null);
});

test("speech relay: forwards only health, models and transcriptions; same-origin; no cookies", async () => {
  const w = createMockWhisper(); const url = await w.start();
  try {
    await withSttRelay(url, async (base) => {
      const health = await fetch(base + "/stt/health");
      assert.equal(health.status, 200);
      assert.equal((await health.json()).status, "ok");
      const models = await fetch(base + "/stt/v1/models");
      assert.equal(models.status, 200);
      assert.equal((await models.json()).data[0].id, "Systran/faster-whisper-small");
      const { payload, type } = formBody();
      const tr = await fetch(base + "/stt/v1/audio/transcriptions", {
        method: "POST", headers: { "Content-Type": type, Cookie: "session=no", Authorization: "Bearer nope" }, body: payload,
      });
      assert.equal(tr.status, 200);
      assert.equal((await tr.json()).text, "say hi");
      for (const [m, p] of [["POST", "/stt/health"], ["GET", "/stt/v1/audio/transcriptions"], ["POST", "/stt/v1/audio/translations"],
        ["GET", "/stt/v1/models?x=1"], ["DELETE", "/stt/v1/models"], ["GET", "/stt/"], ["POST", "/stt/v1/models"]]) {
        assert.equal((await fetch(base + p, { method: m })).status, 404, m + " " + p + " must not be relayed");
      }
      assert.equal((await fetch(base + "/stt/health", { headers: { Origin: "https://evil.example" } })).status, 403, "cross-origin pages are refused");
      const huge = formBody(STT_MAX_BODY + 10);
      assert.equal((await fetch(base + "/stt/v1/audio/transcriptions", { method: "POST", headers: { "Content-Type": huge.type }, body: huge.payload })).status, 413);
    });
    assert.ok(w.requests.every((r) => !r.headers.cookie && !r.headers.authorization), "cookies and auth are never passed on");
    assert.ok(!w.requests.some((r) => /translations/.test(r.path)), "blocked paths never reach faster-whisper");
    assert.ok(w.requests.filter((r) => r.method === "POST").every((r) => r.multipart && r.size > 0), "audio is forwarded as multipart");
  } finally { w.stop(); }
});

test("speech relay: CyberPower PC asleep or off gives a clean 503 sleeping", async () => {
  await withSttRelay("http://127.0.0.1:9", async (base) => {
    const r = await fetch(base + "/stt/health");
    assert.equal(r.status, 503);
    assert.equal(r.headers.get("x-miku-stt-proxy"), "1");
    assert.deepEqual(await r.json(), { error: "sleeping" });
    const { payload, type } = formBody();
    const tr = await fetch(base + "/stt/v1/audio/transcriptions", { method: "POST", headers: { "Content-Type": type }, body: payload });
    assert.equal(tr.status, 503);
    assert.deepEqual(await tr.json(), { error: "sleeping" });
    assert.equal((await fetch(base + "/healthz")).status, 200, "server keeps serving");
  });
});

test("speech relay: a slow transcription times out with 504", async () => {
  const w = createMockWhisper(); const url = await w.start(); w.setMode("slow", 1500);
  try {
    await withSttRelay(url, async (base) => {
      const { payload, type } = formBody();
      const tr = await fetch(base + "/stt/v1/audio/transcriptions", { method: "POST", headers: { "Content-Type": type }, body: payload });
      assert.equal(tr.status, 504);
      assert.equal(tr.headers.get("x-miku-stt-proxy"), "timeout");
    }, { whisperTranscribeTimeoutMs: 200 });
  } finally { w.stop(); }
});

test("faster-whisper settings: off by default; model and language validated", () => {
  assert.equal(whisperSettings({}).enabled, false);
  assert.equal(whisperSettings({ whisper: { enabled: "yes" } }).enabled, false);
  assert.equal(whisperSettings({ whisper: { enabled: true } }).enabled, true);
  assert.equal(whisperSettings({}).model, DEFAULT_WHISPER_MODEL);
  assert.equal(whisperSettings({ whisper: { model: "bad model" } }).model, DEFAULT_WHISPER_MODEL);
  assert.equal(whisperSettings({ whisper: { model: "" } }).model, "");
  assert.equal(whisperSettings({ whisper: { language: "en" } }).language, "en");
  assert.equal(whisperSettings({ whisper: { language: "nope!" } }).language, "");
  for (const m of ["a b", "<script>", "x".repeat(101), null]) assert.equal(validWhisperModel(m), false, String(m));
  assert.equal(validWhisperModel(""), true);
  assert.equal(validWhisperModel("Systran/faster-whisper-small"), true);
  assert.equal(validLanguage(""), true);
  assert.equal(validLanguage("en"), true);
  assert.equal(validLanguage("en-US"), true);
  assert.equal(validLanguage("english"), false);
});

test("faster-whisper: state sentences are plain and mention the on-device or typed fallback", () => {
  assert.match(whisperStateText("awake"), /awake/);
  assert.match(whisperStateText("checking"), /Checking/);
  assert.match(whisperStateText("listening"), /Listening|Recording/i);
  assert.match(whisperStateText("transcribing"), /Transcrib/i);
  for (const k of ["sleeping", "timeout", "no-relay"]) {
    assert.match(whisperStateText(k, { fallback: true }), /on this device|type instead/i);
  }
});

test("faster-whisper client: through the relay, success, sleeping, no relay and timeout", async () => {
  const w = createMockWhisper(); const url = await w.start();
  try {
    await withSttRelay(url, async (base) => {
      const c = createWhisperClient({ base: base + "/stt/" });
      const st = await c.status();
      assert.equal(st.ok, true);
      assert.ok(st.models.includes("Systran/faster-whisper-small"));
      const blob = new Blob([new Uint8Array(64)], { type: "audio/webm" });
      assert.equal(await c.transcribe(blob, { model: "Systran/faster-whisper-small", language: "en" }), "say hi");
    });
    w.setMode("slow", 1500);
    await withSttRelay(url, async (base) => {
      const blob = new Blob([new Uint8Array(64)], { type: "audio/webm" });
      await assert.rejects(createWhisperClient({ base: base + "/stt/", transcribeTimeoutMs: 400 }).transcribe(blob), (e) => e.kind === "timeout");
    }, { whisperTranscribeTimeoutMs: 200 });
  } finally { w.stop(); }
  await withSttRelay("http://127.0.0.1:9", async (base) => {
    await assert.rejects(createWhisperClient({ base: base + "/stt/" }).status(), (e) => e.kind === "sleeping");
  });
  await withSttRelay(undefined, async (base) => {
    await assert.rejects(createWhisperClient({ base: base + "/stt/" }).status(), (e) => e.kind === "no-relay");
  });
  const noRelay = createWhisperClient({ base: "http://x/stt/", fetch: async () => new Response("<html>not found</html>", { status: 404 }) });
  await assert.rejects(noRelay.status(), (e) => e.kind === "no-relay");
});

test("confirm-and-retry: off by default; heard text is a plain sentence", () => {
  assert.equal(confirmSpeechEnabled({}), false);
  assert.equal(confirmSpeechEnabled({ confirmSpeech: "yes" }), false);
  assert.equal(confirmSpeechEnabled({ confirmSpeech: true }), true);
  assert.match(confirmHeardText("say hi"), /Miku heard: say hi/);
  assert.match(confirmHeardText("say hi"), /Send, Edit, Try again, or Cancel/);
});
