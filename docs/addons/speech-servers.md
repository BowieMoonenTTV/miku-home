---
title: Piper and Whisper add-on
last_reviewed: 2026-12-08
owner: Miku (weekly review)
---

# Piper and Whisper servers

Run Piper (text-to-speech) and faster-whisper (speech-to-text) as Wyoming services and add them to your Home Assistant Assist pipeline. Miku then uses them through the [Home Assistant add-on](home-assistant.md). In Settings, Home Assistant, choose *On this device, with Home Assistant's voice (Piper)* or *On a speaker in my home*, and set the voice entity (usually `tts.piper`). A browser-side Piper WASM voice is a roadmap item.

## faster-whisper through the Miku Home server (v0.3, optional, off by default)

Start an OpenAI-API compatible faster-whisper server on the CyberPower PC (for example faster-whisper-server or speaches). Then start the Miku Home server with that address:

`MIKU_WHISPER_URL=http://cyberpower.local:8000 PORT=8080 node server/server.js`

You can set `MIKU_OLLAMA_URL` and `MIKU_HA_URL` in the same command. In the app, open Settings, "Local speech recognition on the CyberPower PC (faster-whisper, optional, off by default)", and turn on "Use faster-whisper on my CyberPower PC". The app records audio on this device and posts it only to the same-origin `stt/` relay. The relay forwards just `GET health`, `GET v1/models` and `POST v1/audio/transcriptions` to that one address, stores and logs no audio or transcripts, and passes no cookies. If the CyberPower PC is asleep, slow or not set up, Miku says so and falls back to on-device speech recognition or typing.

Keep faster-whisper on your home network or Tailscale; never put it on the public internet. This path is tested in CI only against a mock faster-whisper server. Real CyberPower PC, Orca, braille and Bowie speech accuracy testing is still pending.
