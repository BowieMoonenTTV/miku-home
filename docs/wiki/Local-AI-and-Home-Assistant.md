---
title: Local AI and Home Assistant
last_reviewed: 2026-12-30
---

# Local AI and Home Assistant

Miku Home works on its own, with no server. Two optional add-ons connect it to servers you run yourself. Both are **off by default**. Both go through the Miku Home server on your home network or Tailscale, so the app's security policy does not change: the browser only talks to the address it loaded the app from.

Keep Home Assistant and Ollama on your home network or Tailscale. Never put them on the public internet.

The public website, the staging mirror, the Android app (no INTERNET permission), and the Flatpak (no network) cannot reach these servers. Open the app from your own Miku Home server instead.

## Home Assistant (v0.2, released in v0.2.0-alpha)

When you turn it on, what you say or type goes to your own Home Assistant Assist pipeline, and nowhere else.

1. Start the Miku Home server with your Home Assistant address:

   ```bash
   MIKU_HA_URL=http://homeassistant.local:8123 PORT=8080 node server/server.js
   ```

2. In Home Assistant, open your profile, the Security tab, and create a long-lived access token. Never share it in chat and never commit it.
3. Open Miku Home from that server. In Settings, open "Home Assistant (optional add-on, off by default)", tick "Use my Home Assistant", and keep "Through the Miku Home server".
4. Paste the token, press "Save Home Assistant settings", then "Test connection".

The server passes on only a short list of Assist and speech requests, stores no token, and refuses requests from other websites. The token stays in this browser only, under `miku.haToken`. "Forget token" removes it.

Under "Where Miku's voice plays when Home Assistant is on" you can choose this device's voice, Home Assistant's Piper voice on this device, or a Cast or Google Home speaker. "Say hi on the speaker" tests the speaker. Every action and error is captioned and sent once to the screen reader and braille display. In screen reader mode, Miku's voice and Piper stay silent.

More detail: [docs/addons/home-assistant.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/docs/addons/home-assistant.md).

## Local AI on the CyberPower PC (v0.3, first step, on main since 18 December 2026)

This is merged on main and live on the website and staging mirror. It is included in the v0.2.1-alpha release of 18 December 2026 and in the v0.3.0-alpha prerelease of 29 December 2026.

1. Start the Miku Home server with the CyberPower PC's Ollama address. You can set `MIKU_HA_URL` in the same command:

   ```bash
   MIKU_OLLAMA_URL=http://cyberpower.local:11434 PORT=8080 node server/server.js
   ```

2. Open Miku Home from that server. In Settings, open "Local AI on the CyberPower PC (optional, off by default)" and tick "Use the local AI on my CyberPower PC".
3. Check the model name in "Local AI model name" (usually `llama3.2:3b`), press "Save local AI model", then "Check the CyberPower PC".

The relay forwards only three Ollama requests: list models, generate, and chat. It stores nothing, passes no cookies or sign-in headers, turns streaming off, and limits request size.

What Miku tells you, captioned and announced once to the screen reader and braille display:

- Checking: "Checking the CyberPower PC…"
- Waiting, if the answer takes a moment: "Waiting for the CyberPower PC to answer…"
- Awake: "The CyberPower PC is awake and the local AI is ready."
- Asleep or off: "The CyberPower PC is asleep or switched off."
- Too slow: "The CyberPower PC took too long to answer. It may be waking up or busy."
- Not set up: this copy of Miku Home is not set up to reach the CyberPower PC.

If the CyberPower PC is asleep, slow, or not set up, Miku says so and answers on this device instead. If Home Assistant is on, Home Assistant answers first. Typing always works.

### Wake the CyberPower PC (optional)

Start the server with the CyberPower PC's MAC address as well. The address is read only by the server and is never stored in the app:

```bash
MIKU_OLLAMA_URL=http://cyberpower.local:11434 MIKU_WOL_MAC=aa:bb:cc:dd:ee:ff PORT=8080 node server/server.js
```

Optional: `MIKU_WOL_BROADCAST` (default `255.255.255.255`) and `MIKU_WOL_PORT` (default 9). Wake-on-LAN must also be switched on in the CyberPower PC's BIOS and network adapter settings; Ethernet is much more reliable than Wi-Fi.

In Settings, tick "Allow waking the CyberPower PC with Wake-on-LAN (optional, off by default)". Then press "Wake the CyberPower PC", or type "wake the cyberpower pc". While the opt-in is off, both send nothing and Miku says "Wake-on-LAN is off." Miku checks whether it is already awake, sends one wake signal, then checks for up to 90 seconds. Each state is captioned and announced once: sent, still waiting, awake, already awake, too soon (one signal every 10 seconds at most), not set up, or gave up. The button is never disabled, and typing always works. If the CyberPower PC doesn't wake, Miku keeps answering on this device.

Wake-on-LAN is in the v0.3.0-alpha prerelease, off by default. Still to come: wake from Home Assistant, and setup on the real CyberPower PC. Wake-on-LAN has been tested only against a mock listener, not a real CyberPower PC.

More detail: [docs/addons/llm.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/docs/addons/llm.md).

## Local speech recognition on the CyberPower PC (v0.3, optional, off by default)

1. Start faster-whisper on the CyberPower PC with an OpenAI-compatible server such as faster-whisper-server or speaches.
2. Start the Miku Home server with that address. You can set `MIKU_OLLAMA_URL` and `MIKU_HA_URL` in the same command:

   ```bash
   MIKU_WHISPER_URL=http://cyberpower.local:8000 PORT=8080 node server/server.js
   ```

3. Open Miku Home from that server. In Settings, open "Local speech recognition on the CyberPower PC (faster-whisper, optional, off by default)" and tick "Use faster-whisper on my CyberPower PC".
4. Optionally set the model and language, press "Save local speech settings", then "Check the CyberPower PC".

The relay forwards only health, the model list and transcriptions. It stores and logs no audio or transcripts, passes no cookies, and limits request size.

What Miku tells you, captioned and announced once:

- Checking: "Checking the CyberPower PC for speech recognition…"
- Awake: "The CyberPower PC is awake and faster-whisper is ready."
- Listening and transcribing, while a recording is sent.
- Asleep or off, too slow, or not set up: Miku says so and falls back to on-device speech recognition or typing.

Faster-whisper is in the v0.3.0-alpha prerelease, off by default. Still to come: setup on the real CyberPower PC.

More detail: [docs/addons/speech-servers.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/docs/addons/speech-servers.md).

## Testing status

These add-ons passed automated tests against mock servers: a mock Home Assistant, a mock Ollama server and a mock faster-whisper server. None has been tested with a real Home Assistant, a real Cast speaker, the real CyberPower PC, Orca, braille, or Bowie's own speech.
