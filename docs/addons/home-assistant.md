---
title: Home Assistant add-on
last_reviewed: 2026-12-08
owner: Miku (weekly review)
---

# Home Assistant

Optional and **off by default**. When you turn it on, what you say or type goes to your own Home Assistant Assist pipeline (`conversation/process`), and nowhere else. Keep Home Assistant on your home network or your tailnet. Never put it on the public internet.

## Recommended: through the Miku Home server

The app keeps its strict security policy (it may only talk to the address it was loaded from). The Miku Home server on your home computer or NAS passes a short list of Assist and speech requests on to your Home Assistant.

1. Start the server with your Home Assistant address:

   ```bash
   MIKU_HA_URL=http://homeassistant.local:8123 PORT=8080 node server/server.js
   ```

   Keep `HOST` at the default `127.0.0.1`, or use your LAN or Tailscale address. For HTTPS on your phone, put `tailscale serve` in front.
2. In Home Assistant, open your profile, the *Security* tab, and create a long-lived access token.
3. Open Miku Home from that server. In *Settings*, open *Home Assistant*, tick *Use my Home Assistant*, and keep *Through the Miku Home server*.
4. Paste the token into *Home Assistant long-lived access token*. Tick *Show token* if you want your screen reader to read it back. Press *Save Home Assistant settings*, then *Test connection*.
5. Every result is written in the captions, sent once to your screen reader and braille display, and spoken when Miku's voice is on.

The server holds no token. It forwards only these requests, only to `MIKU_HA_URL`, without cookies, and never logs them:

| Request | Used for |
| --- | --- |
| `GET /api/` | Test connection |
| `POST /api/conversation/process` | Assist answers and home controls |
| `GET /api/states` | Listing speakers |
| `POST /api/tts_get_url`, `GET /api/tts_proxy/…` | Piper voice played on this device |
| `POST /api/services/tts/speak` | Speaking on a Cast or Google Home speaker |

Requests from other websites are refused.

## Piper voice and Cast speakers

Under *Where Miku's voice plays when Home Assistant is on*:

- *On this device, with this device's voice*: the default.
- *On this device, with Home Assistant's voice (Piper)*: Home Assistant makes the audio and this device plays it. Screen reader mode turns it off, so there is no double speech.
- *On a speaker in my home (Cast or Google Home)*: press *Find speakers*, choose one in the *Speaker* list, then press *Say hi on the speaker* to test it. Replies then play on that speaker, and each one gets a caption such as "Played on Living Room speaker."

The voice entity is usually `tts.piper`. See [speech-servers.md](speech-servers.md).

## Direct, for your own tailnet build only

Choose *Directly at the address below* and type your Home Assistant address. This only works in a copy of Miku Home built to allow that address:

```bash
MIKU_CONNECT="https://homeassistant.your-tailnet.ts.net" node scripts/csp.mjs
```

Keep that build on your own tailnet. Do not deploy it to the public mirror. Home Assistant must also allow the app's address under `http: cors_allowed_origins`.

## Not available yet

The Android app has no network permission and the Flatpak has no network access, on purpose, so Home Assistant does not work in them. Use the web app from your Miku Home server instead.

## Token

Saved only in this browser's local storage under `miku.haToken`, never in settings, the error log or the repository. *Forget token* removes it. Clearing the site's data removes it too.
