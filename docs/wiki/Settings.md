---
title: Settings
last_reviewed: 2026-12-18
---

# Settings

Settings are on the main page, under the heading Settings. They are stored in this browser under `miku.prefs`, except the Home Assistant token, which has its own key. Nothing in this list is sent to BowieMoonen.

## Voice

**Miku's voice (from this device).** A list of voices with `localService` set. Each option is the voice name and language. If none exist, the only option is "No on-device voice found: captions only".

The app picks one voice and saves it: the saved voice, otherwise the device's default English voice, otherwise an `en-US` voice, otherwise any English voice, otherwise the first voice when sorted by name. The same list always gives the same voice. The choice is saved after voices finish loading, so later replies do not switch voice.

## Speaking speed

The slider is labelled "Speaking speed". The range in the page is 0.5 to 1.6, step 0.1, starting at 1. The text next to it reads like "1.0 times". The saved value is clamped to that range. A missing or invalid value becomes 1. The unit test checks that. The same speed is applied to every reply, including long replies, which are split into chunks of at most 180 characters. The utterance language is set to the voice's language.

On Android builds from current source, the same speed is passed to Android's text-to-speech. The v0.1.0-beta APK does not include that path.

## Two checkboxes for who speaks

**Speak replies aloud with Miku's voice.** On by default, unless screen reader mode is on.

**Let my screen reader read replies.** Off by default. Turning it on stops Miku's voice and turns the other checkbox off. Turning Miku's voice back on turns this one off. Captions stay either way. See [[Accessibility|Accessibility]].

## Keyboard shortcuts

A disclosure labelled "Keyboard shortcuts" lists the same shortcuts as [[Accessibility|Accessibility]].

## Avatar

**Show the animated avatar.** Off by default. The avatar section is above Settings. Turning it on loads a three.js figure. If a VRM file is present at `app/avatars/miku.vrm`, the avatar code can use it. No Hatsune Miku model is shipped. `docs/avatar.md` says the VRM gesture path has not been tested with a real model. Not yet verified.

The figure blinks, waves, tilts its head while listening, glances while thinking, moves its mouth while speaking, and nods when done. With reduced motion it holds still poses. If it cannot start, the text says "The avatar couldn't start on this device. Everything else works; captions are unchanged."

## Home Assistant

A disclosure labelled "Home Assistant (optional add-on, off by default)". Nothing is sent to Home Assistant until you tick "Use my Home Assistant".

"How Miku reaches Home Assistant" has two choices: "Through the Miku Home server on this computer or home network (recommended)", and "Directly at the address below". Direct only works in a copy of Miku Home built to allow that address, for your own tailnet.

The token field is "Home Assistant long-lived access token", with a "Show token" checkbox. The buttons are "Save Home Assistant settings", "Test connection", and "Forget token". The token is saved only in this browser, under `miku.haToken`.

"Where Miku's voice plays when Home Assistant is on" offers this device's voice, Home Assistant's voice (Piper), or a speaker in your home (Cast or Google Home), with "Find speakers" and "Say hi on the speaker".

See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]]. Tested automatically against a mock Home Assistant. A real Home Assistant and a real Cast speaker are Not yet verified.

## Local AI on the CyberPower PC

A disclosure labelled "Local AI on the CyberPower PC (optional, off by default)". Tick "Use the local AI on my CyberPower PC" to turn it on. The model name field is "Local AI model name" (usually `llama3.2:3b`). The buttons are "Save local AI model" and "Check the CyberPower PC". A status line under them starts as "Local AI: off." and then says whether the CyberPower PC is being checked, waiting, awake, asleep, or not set up.

It works only through the Miku Home server on your home network or Tailscale, started with `MIKU_OLLAMA_URL`. If the CyberPower PC is asleep, slow, or not set up, Miku says so and answers on this device. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

The older direct setting, `ollamaUrl` in `app/js/config.js`, is empty in the published file and only works in a build whose security policy allows that address.

## Piper and Whisper

Piper is used through Home Assistant, as described above. There is no Whisper control in the app yet. faster-whisper speech recognition on the CyberPower PC is planned for v0.3 and is not built yet.

## Error log

A disclosure labelled "Error log (stays on this device)" contains a read-only box, "Recorded errors". The buttons are "Copy error log", "Save error log as a file", and "Clear error log".

If the log is empty, the box says "No errors recorded." Copy says "Error log copied." If the clipboard is blocked, the text is selected and the status says "Select-all done; copy with Control C." Clear says "Error log cleared." Save downloads `miku-home-error-log.txt`.

The note on the page says the log never contains audio, what you said, or what you typed.

## About and the local accessibility check

A disclosure labelled "About, privacy and accessibility check" links to the in-app privacy notice and to `SUPPORT.md`. The button "Run accessibility check on this page" runs vendored axe-core on the device and writes the result under the button.

## Name used in captions

The Settings section has no name field. Captions and the greeting use `userName` and `assistantName` from `app/js/config.js`. The published values are Bowie and Miku. Changing them means editing that file and reloading. The file comment says not to put secrets in it.
