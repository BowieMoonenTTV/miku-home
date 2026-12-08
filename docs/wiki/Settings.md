---
title: Settings
last_reviewed: 2026-12-08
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

**Let my screen reader read replies.** Off by default. Turning it on stops Miku's voice and turns the other checkbox off. Turning Miku's voice back on turns this one off. Captions stay either way. See [Accessibility](Accessibility.md).

## Keyboard shortcuts

A disclosure labelled "Keyboard shortcuts" lists the same shortcuts as [Accessibility](Accessibility.md).

## Avatar

**Show the animated avatar.** Off by default. The avatar section is above Settings. Turning it on loads a three.js figure. If a VRM file is present at `app/avatars/miku.vrm`, the avatar code can use it. No Hatsune Miku model is shipped. `docs/avatar.md` says the VRM gesture path has not been tested with a real model. Not yet verified.

The figure blinks, waves, tilts its head while listening, glances while thinking, moves its mouth while speaking, and nods when done. With reduced motion it holds still poses. If it cannot start, the text says "The avatar couldn't start on this device. Everything else works; captions are unchanged."

## Home Assistant

A disclosure labelled "Home Assistant (optional add-on)" says the token is used only when your own Home Assistant address is set in `config.js`, and that the token stays in this browser.

The field is "Home Assistant long-lived access token". The button is "Save token on this device". Saving says "Home Assistant token saved on this device only." An empty save removes the token and says "Home Assistant token removed."

The published `app/js/config.js` has an empty `haUrl`, so the token alone does not connect. To connect, set `haUrl` to your HTTPS Home Assistant address, add that origin when you rebuild the Content Security Policy, and save the token in the app. `docs/addons/home-assistant.md` describes those steps. The button label in that doc ("Save on this device") does not match the button in the page ("Save token on this device"). The page is the one to follow.

The app then calls Home Assistant `conversation/process` with your text. A successful empty answer becomes "Home Assistant had no answer." A real Home Assistant session is Not yet verified. The tests do not start one.

## Ollama

There is no Ollama control in the Settings section. The address is `ollamaUrl` in `app/js/config.js`. The published value is empty. When it is set, the mode line includes "Ollama brain", and text is posted to `/api/generate` on that address. The default model string in config is `llama3.2:3b`.

`docs/addons/llm.md` says llama.cpp can be used through an Ollama-compatible proxy, and that native llama.cpp support is a roadmap item. There is no separate llama.cpp client in `app/js`.

## Piper and Whisper

There is no Piper or Whisper control in the app. `docs/addons/speech-servers.md` says to run them as Wyoming services inside your Home Assistant Assist pipeline, so Miku would reach them only through the Home Assistant path above. A browser-side Piper voice is described there as a roadmap item. Not yet verified.

## Error log

A disclosure labelled "Error log (stays on this device)" contains a read-only box, "Recorded errors". The buttons are "Copy error log", "Save error log as a file", and "Clear error log".

If the log is empty, the box says "No errors recorded." Copy says "Error log copied." If the clipboard is blocked, the text is selected and the status says "Select-all done; copy with Control C." Clear says "Error log cleared." Save downloads `miku-home-error-log.txt`.

The note on the page says the log never contains audio, what you said, or what you typed.

## About and the local accessibility check

A disclosure labelled "About, privacy and accessibility check" links to the in-app privacy notice and to `SUPPORT.md`. The button "Run accessibility check on this page" runs vendored axe-core on the device and writes the result under the button.

## Name used in captions

The Settings section has no name field. Captions and the greeting use `userName` and `assistantName` from `app/js/config.js`. The published values are Bowie and Miku. Changing them means editing that file and reloading. The file comment says not to put secrets in it.
