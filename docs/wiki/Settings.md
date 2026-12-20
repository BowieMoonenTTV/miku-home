---
title: Settings
last_reviewed: 2026-12-18
---

# Settings

Settings are on the main page, under the heading Settings. They are stored in this browser under `miku.prefs`, except the Home Assistant token, which has its own key. Nothing in this list is sent to BowieMoonen.

## Voice

**Miku's voice (from this device).** A list of voices with `localService` set. Each option is the voice name and language. Since v0.2.1-alpha, if no voice is marked local, as can happen on Android Chrome or the Android app, the list falls back to the available voices or the device's default system voice, instead of staying silent. If none exist, the only option is "No on-device voice found: captions only".

The app picks one voice and saves it: the saved voice, otherwise the device's default English voice, otherwise an `en-US` voice, otherwise any English voice, otherwise the first voice when sorted by name. The same list always gives the same voice. The choice is saved after voices finish loading, so later replies do not switch voice.

## Auto-stop listening after silence

Since v0.2.1-alpha, the list labelled "Auto-stop listening after silence" has four choices: "2 seconds", "3 seconds (default)", "4 seconds", and "Off (press Speak again to stop)". The help under it says: Stops listening automatically after a pause so you do not have to find the Stop button. Choose a longer pause if you need more time between words. A gentle local chime plays when listening starts and when it stops. The chimes are made on the device, with no sound files.

## Speaking speed

The slider is labelled "Speaking speed". The range in the page is 0.5 to 1.6, step 0.1, starting at 1. The text next to it reads like "1.0 times". The saved value is clamped to that range. A missing or invalid value becomes 1. The unit test checks that. The same speed is applied to every reply, including long replies, which are split into chunks of at most 180 characters. The utterance language is set to the voice's language.

On Android builds from current source, the same speed is passed to Android's text-to-speech. The v0.1.0-beta APK does not include that path.

## Two checkboxes for who speaks

**Speak replies aloud with Miku's voice.** On by default, unless screen reader mode is on.

**Let my screen reader read replies.** Off by default. Turning it on stops Miku's voice and turns the other checkbox off. Turning Miku's voice back on turns this one off. Captions stay either way. See [[Accessibility|Accessibility]].

## Vibration and visual alerts

Pull request 28, merged on 18 December 2026, adds a disclosure labelled "Vibration and visual alerts (optional, off by default)". It is live on the website and the staging mirror. It is not in a released download yet; the newest release, v0.2.1-alpha, came before it.

- **Vibrate replies in Morse code.** Off by default. Each Miku reply is also sent as International Morse code vibrations: a short buzz is a dot and a longer buzz is a dash. Long replies vibrate only their first 120 characters.
- **Morse code speed.** "Slow (120 ms dot)", "Medium (80 ms dot, default)", or "Fast (55 ms dot)".
- **Test Morse vibration** sends "HI" in Morse code. **Stop vibration** stops a vibration that is running.
- If the device or browser cannot vibrate, the page says "This device or browser does not support vibration output; captions and voice still work."
- **Vibrate for status alerts.** Off by default. Short, different vibrations for listening started (one short buzz), reply ready (two short buzzes), and error or attention (two long buzzes).
- **Visual flash alert on reply.** Off by default. Shows a calm, high-contrast "New reply" banner above the captions when Miku replies. It does not blink or strobe, and it stays still when your device asks for reduced motion. It is a visual alert only; it does not recognise sign language.

Captions, voice, and screen reader announcements keep working as usual.

## ALS & Switch Access Helper

The checkbox "ALS & Switch Access Helper" is off by default. It was added in pull request 28 and is not in a released download yet. When it is on, a section "ALS & Switch Access Helper" appears with a "Quick phrases" board. The nine built-in phrases are Yes, No, Help, Water, Pain / Uncomfortable, Tired, Lights, What time is it?, and Repeat that.

Under "Your own phrases", the field "New phrase" and the button "Add phrase" save your own phrases on this device only, up to 30. Each custom phrase has a Remove button. The help says: Saved only on this device. Press Enter or Add phrase.

The disclosure "ALS / Motor & Switch Access Helper options" has:

- **When a phrase is chosen:** "Speak phrase aloud" (the default) or "Ask Miku".
- **Scanning speed:** 1.5, 2.5 (default), or 4 seconds per phrase. Press "Start scanning", then press "Switch trigger", Space, or Enter to choose the highlighted phrase.
- **Eye-gaze dwell click:** Off (default), 1.2 seconds, or 2 seconds. It chooses a phrase when the pointer or eye-gaze cursor rests on it for that long. Moving away cancels.
- **Tremor guard: ignore accidental repeat taps:** Off (default), 0.5 seconds, or 0.9 seconds.
- **Extra-spaced large buttons.**

Nothing in the helper closes or expires on a timer.

All of these options passed automated tests only. They are Not yet verified with real vibration on an Android phone, a real switch, a real eye tracker, Orca, TalkBack, or braille.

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

A disclosure labelled "Local AI on the CyberPower PC (optional, off by default)". Tick "Use the local AI on my CyberPower PC" to turn it on. The model name field is "Local AI model name" (usually `llama3.2:3b`). There is also "Allow waking the CyberPower PC with Wake-on-LAN (optional, off by default)". The buttons are "Save local AI model", "Check the CyberPower PC" and "Wake the CyberPower PC". While the Wake-on-LAN opt-in is off, the wake button and typing "wake the cyberpower pc" send nothing and Miku says "Wake-on-LAN is off." Wake needs the server started with `MIKU_WOL_MAC` and wake-on-LAN switched on in the CyberPower PC's BIOS; it is tested only against a mock, not the real CyberPower PC. A status line under them starts as "Local AI: off." and then says whether the CyberPower PC is being checked, waiting, awake, asleep, or not set up.

It works only through the Miku Home server on your home network or Tailscale, started with `MIKU_OLLAMA_URL`. If the CyberPower PC is asleep, slow, or not set up, Miku says so and answers on this device. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

The older direct setting, `ollamaUrl` in `app/js/config.js`, is empty in the published file and only works in a build whose security policy allows that address.

## Confirm what Miku heard before sending

The checkbox "Confirm what Miku heard before sending" is off by default. When it is on, after speech recognition Miku shows what she heard and waits. The buttons are Send, Edit, Try again and Cancel. Edit puts the words in the message box and focuses it. There is no time limit. Typing is sent as usual.

## Local speech recognition on the CyberPower PC

A disclosure labelled "Local speech recognition on the CyberPower PC (faster-whisper, optional, off by default)". Tick "Use faster-whisper on my CyberPower PC" to turn it on. Optional fields are "Speech model name" and "Speech language". The buttons are "Save local speech settings" and "Check the CyberPower PC". A status line starts as "Local speech: off."

It works only through the Miku Home server on your home network or Tailscale, started with `MIKU_WHISPER_URL`. If the CyberPower PC is asleep, slow, or not set up, Miku says so and falls back to on-device speech recognition or typing. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

This setting passed automated tests against a mock faster-whisper server only. Real CyberPower PC, Orca, braille and Bowie speech accuracy testing is Not yet verified.

## Piper and Whisper

Piper is used through Home Assistant, as described above. Direct faster-whisper on the CyberPower PC is the optional setting above, off by default.

## Error log

A disclosure labelled "Error log (stays on this device)" contains a read-only box, "Recorded errors". The buttons are "Copy error log", "Save error log as a file", and "Clear error log".

If the log is empty, the box says "No errors recorded." Copy says "Error log copied." If the clipboard is blocked, the text is selected and the status says "Select-all done; copy with Control C." Clear says "Error log cleared." Save downloads `miku-home-error-log.txt`.

The note on the page says the log never contains audio, what you said, or what you typed.

## About and the local accessibility check

A disclosure labelled "About, privacy and accessibility check" links to the in-app privacy notice and to `SUPPORT.md`. The button "Run accessibility check on this page" runs vendored axe-core on the device and writes the result under the button.

## Name used in captions

The Settings section has no name field. Captions and the greeting use `userName` and `assistantName` from `app/js/config.js`. The published values are Bowie and Miku. Changing them means editing that file and reloading. The file comment says not to put secrets in it.
