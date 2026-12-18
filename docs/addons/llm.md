---
title: Ollama and llama.cpp add-on
last_reviewed: 2026-10-25
owner: Miku (weekly review)
---

# Ollama or llama.cpp

1. Run Ollama on your own machine and pull a small model (default `llama3.2:3b`).
2. Allow the app's origin: set `OLLAMA_ORIGINS` to the app's URL.
3. Set `ollamaUrl` in `app/js/config.js`, add it to `MIKU_CONNECT`, rebuild the CSP.
4. When Home Assistant is not set, open questions go to Ollama's `/api/generate`; simple commands still answer locally.

llama.cpp's server can be used through an Ollama-compatible proxy; native support is on the roadmap.

## Through the Miku Home server (recommended, no CSP change)

Start the Miku Home server on your home network or tailnet with the CyberPower PC's Ollama address:

`MIKU_OLLAMA_URL=http://cyberpower.local:11434 PORT=8080 node server/server.js`

Then, in the app, open Settings, "Local AI on the CyberPower PC", and turn on "Use the local AI on my CyberPower PC". The app only calls the same-origin relay, which forwards just the model list, generate and chat requests. If the CyberPower PC is asleep or off, Miku says so and answers on this device. Keep Ollama on your home network or Tailscale; never put it on the public internet.

The older direct method above (`ollamaUrl` in `app/js/config.js` plus `MIKU_CONNECT`) still works only in a build whose security policy allows that address.
