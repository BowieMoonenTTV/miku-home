// A tiny fake faster-whisper server for tests. Listens on 127.0.0.1 only; no real
// faster-whisper, no CyberPower PC and no external requests are ever used in CI.
// Speaks the OpenAI-compatible paths used by faster-whisper-server and speaches.
import { createServer } from "node:http";

export function createMockWhisper({ models = ["Systran/faster-whisper-small"], transcript = "say hi" } = {}) {
  const requests = [];
  let mode = "ok"; // ok | slow
  let delayMs = 2500;
  let text = transcript;
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const raw = Buffer.concat(chunks);
      const url = new URL(req.url, "http://x");
      // Record size and headers only. Never keep the audio bytes or the transcript body.
      requests.push({
        method: req.method, path: url.pathname,
        headers: { cookie: req.headers.cookie, authorization: req.headers.authorization, "content-type": req.headers["content-type"] },
        size: raw.length,
        multipart: /multipart\/form-data/i.test(req.headers["content-type"] || ""),
      });
      const json = (status, obj) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
      if (req.method === "GET" && (url.pathname === "/health" || url.pathname === "/healthz")) return json(200, { status: "ok" });
      if (req.method === "GET" && url.pathname === "/v1/models") return json(200, { data: models.map((id) => ({ id, object: "model" })) });
      if (req.method === "POST" && url.pathname === "/v1/audio/transcriptions") {
        if (mode === "slow") await new Promise((r) => setTimeout(r, delayMs));
        return json(200, { text });
      }
      json(404, { error: "not found" });
    });
  });
  return {
    server, requests,
    setMode(m, ms = 2500) { mode = m; delayMs = ms; },
    setTranscript(t) { text = t; },
    async start() { await new Promise((r) => server.listen(0, "127.0.0.1", r)); return "http://127.0.0.1:" + server.address().port; },
    stop() { server.closeAllConnections?.(); server.close(); },
  };
}
