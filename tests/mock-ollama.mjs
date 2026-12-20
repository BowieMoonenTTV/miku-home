// A tiny fake Ollama for tests. Listens on 127.0.0.1 only; no real Ollama, no CyberPower PC and
// no external requests are ever used in CI.
import { createServer } from "node:http";

export function createMockOllama({ models = ["llama3.2:3b", "qwen2.5:1.5b"] } = {}) {
  const requests = [];
  let mode = "ok"; // ok | slow
  let delayMs = 2500;
  let asleep = false; // asleep: the connection is dropped, like a CyberPower PC that is off
  const server = createServer((req, res) => {
    if (asleep) { req.socket.destroy(); return; }
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const raw = Buffer.concat(chunks).toString();
      let body = null; try { body = raw ? JSON.parse(raw) : null; } catch { /* not JSON */ }
      const url = new URL(req.url, "http://x");
      requests.push({ method: req.method, path: url.pathname, headers: { ...req.headers }, body });
      const json = (status, obj) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
      if (req.method === "GET" && url.pathname === "/api/tags") return json(200, { models: models.map((name) => ({ name, model: name })) });
      if (req.method === "POST" && (url.pathname === "/api/generate" || url.pathname === "/api/chat")) {
        if (!models.includes(body?.model)) return json(404, { error: "model '" + body?.model + "' not found" });
        if (mode === "slow") await new Promise((r) => setTimeout(r, delayMs));
        const text = String(body.prompt || body.messages?.at(-1)?.content || "");
        const answer = /\b(hi|hello)\b/i.test(text.split("User: ").pop()) ? "Hello Bowie, the CyberPower PC says hi." : "Here is a local AI answer from the CyberPower PC.";
        if (url.pathname === "/api/chat") return json(200, { model: body.model, message: { role: "assistant", content: answer }, done: true });
        return json(200, { model: body.model, response: answer, done: true });
      }
      json(404, { error: "not found" });
    });
  });
  return {
    server, requests,
    setMode(m, ms = 2500) { mode = m; delayMs = ms; },
    setAsleep(v) { asleep = Boolean(v); },
    async start() { await new Promise((r) => server.listen(0, "127.0.0.1", r)); return "http://127.0.0.1:" + server.address().port; },
    stop() { server.closeAllConnections?.(); server.close(); },
  };
}
