// A tiny fake Home Assistant for tests. Listens on 127.0.0.1 only; no real Home Assistant and
// no external requests are ever used in CI. The token below is a made-up test value.
import { createServer } from "node:http";

export const MOCK_TOKEN = "mock-long-lived-token-for-tests-only-0123456789";
// 44-byte WAV header + a few silent samples, so the browser has real audio to decode.
export function silentWav(samples = 800) {
  const b = Buffer.alloc(44 + samples * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + samples * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(samples * 2, 40);
  return b;
}

export function createMockHa() {
  const requests = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString();
      let body = null; try { body = raw ? JSON.parse(raw) : null; } catch { /* not JSON */ }
      const url = new URL(req.url, "http://x");
      requests.push({ method: req.method, path: url.pathname, auth: req.headers.authorization || "", cookie: req.headers.cookie || "", body });
      const json = (status, obj) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
      if (url.pathname.startsWith("/api/tts_proxy/")) { res.writeHead(200, { "Content-Type": "audio/wav" }); return res.end(silentWav()); }
      if (req.headers.authorization !== "Bearer " + MOCK_TOKEN) return json(401, { message: "Unauthorized" });
      if (req.method === "GET" && url.pathname === "/api/") return json(200, { message: "API running." });
      if (req.method === "GET" && url.pathname === "/api/states") return json(200, [
        { entity_id: "light.kitchen", state: "off", attributes: { friendly_name: "Kitchen light" } },
        { entity_id: "media_player.living_room_speaker", state: "idle", attributes: { friendly_name: "Living Room speaker" } },
        { entity_id: "media_player.bedroom_nest", state: "off", attributes: { friendly_name: "Bedroom Nest Mini" } },
      ]);
      if (req.method === "POST" && url.pathname === "/api/conversation/process") {
        const t = String(body?.text || "").toLowerCase();
        if (/kitchen light/.test(t)) return json(200, { conversation_id: "conv-1", response: { response_type: "action_done", language: "en",
          speech: { plain: { speech: "Turned on the light" } }, data: { targets: [], success: [{ name: "Kitchen light", type: "entity", id: "light.kitchen" }], failed: [] } } });
        if (/hi|hello/.test(t)) return json(200, { conversation_id: "conv-1", response: { response_type: "query_answer", language: "en",
          speech: { plain: { speech: "Hello from Home Assistant." } }, data: { success: [], failed: [] } } });
        return json(200, { conversation_id: "conv-1", response: { response_type: "error", language: "en",
          speech: { plain: { speech: "Sorry, I couldn't understand that" } }, data: { code: "no_intent_match" } } });
      }
      if (req.method === "POST" && url.pathname === "/api/tts_get_url") return json(200, { url: "http://ha.invalid/api/tts_proxy/abc123_en_piper.wav", path: "/api/tts_proxy/abc123_en_piper.wav" });
      if (req.method === "POST" && url.pathname === "/api/services/tts/speak") {
        if (body?.media_player_entity_id === "media_player.bedroom_nest") return json(500, { message: "Speaker offline" });
        return json(200, []);
      }
      json(404, { message: "Not found" });
    });
  });
  return {
    server, requests,
    async start() { await new Promise((r) => server.listen(0, "127.0.0.1", r)); return `http://127.0.0.1:${server.address().port}/`; },
    stop() { server.close(); },
  };
}
