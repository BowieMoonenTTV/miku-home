# Changelog

## [Unreleased]

## [0.3.0-alpha] - 2026-12-29 (prerelease, automated tests only)

### Added

- Opt-in faster-whisper speech recognition on the CyberPower PC, off by default (v0.3 speech increment): Settings has "Local speech recognition on the CyberPower PC (faster-whisper, optional, off by default)" with an enable toggle, optional model and language, Save and "Check the CyberPower PC". It reaches faster-whisper only through the local Miku Home server started with `MIKU_WHISPER_URL`, so the security policy does not change. Checking, awake, listening, transcribing, sleeping, timeout and fallback states are captioned and announced once. If the CyberPower PC is asleep, slow or not set up, Miku says so and falls back to on-device speech recognition or typing. Tested only against a mock faster-whisper server; not yet tried on the real CyberPower PC, with Orca or braille, or with Bowie's own speech.
- `server/server.js` speech relay: forwards only `GET health`, `GET v1/models` and `POST v1/audio/transcriptions` to the one faster-whisper address, passes no cookies or authorization, never stores or logs audio or transcripts, limits request size, and answers "sleeping" (503) or "timeout" (504) instead of failing.
- Opt-in "Confirm what Miku heard before sending", off by default: after speech recognition, Miku pauses, captions and announces what she heard, and waits with large Send, Edit, Try again and Cancel buttons. There is no timeout. Typing is unchanged.
- Service worker cache bumped to `miku-v0.2.1-4`; `js/whisper.js`, `js/whisper-ui.js` and `js/speech-confirm.js` are precached. The speech relay path is never cached. Turning faster-whisper off during a recording does not upload that recording. Speak waits while a transcription is still running.

- Opt-in Morse code vibration replies: Settings has "Vibration and visual alerts" with "Vibrate replies in Morse code", a speed choice (Slow 120 ms, Medium 80 ms default, Fast 55 ms), "Test Morse vibration" and "Stop vibration". When on, every Miku reply also vibrates in International Morse code on devices that support vibration. Long replies use their first 120 characters. Devices without vibration show "This device or browser does not support vibration output; captions and voice still work." Captions, voice and screen reader announcements are unchanged.
- Opt-in "Vibrate for status alerts": short, different vibrations for listening started, reply ready, and error or attention.
- Opt-in "Visual flash alert on reply": a calm, high-contrast "New reply" banner above the captions. It never blinks or strobes, including with reduced motion. It is a visual alert only and does not recognise sign language.
- Opt-in "ALS & Switch Access Helper": a large quick-phrase board (Yes, No, Help, Water, Pain / Uncomfortable, Tired, Lights, What time is it?, Repeat that) with custom phrases saved on this device. Phrases can be spoken aloud or sent to Miku. Single-switch auto-scan (1.5, 2.5 default or 4 seconds) is chosen with the Switch trigger, Space or Enter. Eye-gaze dwell click (Off default, 1.2 or 2 seconds) chooses a phrase after resting on it. A tremor guard (Off default, 0.5 or 0.9 seconds) ignores accidental repeat taps, and "Extra-spaced large buttons" adds bigger buttons and gaps. Nothing in the helper closes or expires on a timer.
- Android: the build adds the normal `VIBRATE` permission so the opt-in vibrations can work in the Android app. `INTERNET` stays removed.
- The caption list can now be reached with the keyboard when it scrolls (`tabindex="0"`), fixing an accessibility check failure on long caption lists.
- Service worker cache bumped to `miku-v0.2.1-2`; `js/morse.js` and `js/als-helper.js` are precached.
- Tested with automated tests only. Not yet tried with real Android vibration, a switch, an eye tracker, Orca, TalkBack or braille.

- Wake the CyberPower PC, off by default (v0.3, second increment): Settings has "Allow waking the CyberPower PC with Wake-on-LAN (optional, off by default)" and "Wake the CyberPower PC". While the opt-in is off, the button and the typed command "wake the cyberpower pc" send nothing and caption and announce "Wake-on-LAN is off." once. Miku checks whether it is already awake, sends one wake-on-LAN signal, then checks for up to 90 seconds. Sent, still waiting, awake, already awake, too soon, not set up and gave-up states are captioned and announced once. The button is never disabled, a second press while waiting sends nothing, and typing always works. If it doesn't wake, Miku keeps answering on this device and says what to check (wake-on-LAN in the BIOS and network adapter). Tested only against a mock UDP listener and a mock Ollama; not yet tried on the real CyberPower PC or with Orca or braille.
- `server/server.js` wake route: `POST wol/wake` sends one magic packet, only to the MAC address set with `MIKU_WOL_MAC` (optional `MIKU_WOL_BROADCAST`, `MIKU_WOL_PORT`). The browser cannot choose the address, repeats are limited to one every 10 seconds, other websites and requests without this server's Origin are refused, and nothing is stored or logged. The security policy does not change. Service worker cache bumped to `miku-v0.2.1-5`; the wake route is never cached.
- Tests: `tests/mock-wol.mjs` (a UDP listener on 127.0.0.1), 9 new unit tests and `tests/e2e-wake.mjs` (43 checks, including the opt-in and the typed command). The mock Ollama can now be asleep.
- Local AI on the CyberPower PC, off by default (v0.3, first increment): Settings has "Local AI on the CyberPower PC" with a model name, Save and "Check the CyberPower PC". It reaches Ollama only through the local Miku Home server started with `MIKU_OLLAMA_URL`, so the security policy does not change. Checking, waiting, awake, asleep and fallback states are captioned and announced once. If the CyberPower PC is asleep, slow or not set up, Miku says so and answers on this device. Tested only against a mock Ollama server; not yet tried on the real CyberPower PC or with Orca or braille.
- `server/server.js` local AI relay: forwards only `GET api/tags`, `POST api/generate` and `POST api/chat` to the one Ollama address, passes no cookies or authorization, turns streaming off, limits request size, and answers "sleeping" (503) or "timeout" (504) instead of failing. Service worker cache bumped to `miku-v0.2.0-3`.

### Maintenance

- Updated development and build dependencies in the root and mobile lockfiles to address security advisories.
- Corrected the README and accessibility wiki: every reply is sent to screen readers and braille displays once, even when Miku's voice is on.
- Service worker cache bumped to `miku-v0.3.0-1`; Android versionCode is `30010`.

## [0.2.1-alpha] - 2026-12-18 (prerelease, Android phone hotfix, automated tests only — awaiting re-test on real Android phone, Orca, braille, TalkBack, Home Assistant and CyberPower PC)

### Fixed

- Android silent voice bug ("No on-device voice found: captions only"): `app/js/tts.js` still prefers `localService === true` voices when present (so desktop browsers never pick cloud voices), and now falls back cleanly to available voices or the device's default system voice when Android Chrome / WebView reports `localService === false` or an initially empty `getVoices()` list. Speech synthesis unlocks on user interaction (including tapping "No" on the first-run dialog, Speak, or Send), and listens to `voiceschanged` to refresh the voice picker. Screen reader mode still keeps Miku's voice muted.
- Standalone "today" date matcher bug: tightened the date matcher in `app/js/replies.js` so questions like "what is the weather today" or "what else has happened today and the news" no longer reply with today's date, and added honest offline replies explaining Miku Home runs locally without internet.

### Added

- Proactive launch greeting: Miku introduces Miku Home on launch, explains that everything runs locally on this device with no phoning home, and invites the user to speak or type right away. Tapping "No" on the first-run screen-reader dialog immediately unlocks mobile speech and speaks the welcome aloud; tapping "Yes" announces it once via the accessible live region with no double speech.
- Hands-free accessible mobile voice input: configurable auto-stop after silence in Settings (default 3 seconds, with 2 seconds, 3 seconds, 4 seconds, and Off / manual stop) plus gentle local Web Audio API start and stop chimes (pure oscillator tones, zero external assets, CSP-safe).
- Service worker cache bumped to `miku-v0.2.1-1`; Android versionCode bumped to `20110`.

## [0.2.0-alpha] - 2026-12-08 (prerelease, unsigned desktop builds, not yet tested with Orca, braille, TalkBack, a real Home Assistant or a Cast speaker)

### Added

- Home Assistant add-on, off by default: Miku can send what you say or type to your own Home Assistant Assist pipeline, speak with Home Assistant's Piper voice, and say hi on a Cast or Google Home speaker. It needs the local Miku Home server started with `MIKU_HA_URL`. Every action and error is captioned and sent once to the screen reader and braille display. In screen reader mode Miku's voice and Piper stay silent.
- Accessible Home Assistant token entry: labelled password field with Show token, inline errors, Test connection and Forget token. The token stays in this browser only.
- One-time first-run question: "Do you use a screen reader?" with Yes, No and Decide later. Decide later saves nothing and asks again next launch.

### Changed

- CI: GitHub's actions run on Node 24. The Android build caches Gradle and uses a mirror of Maven Central, so it is less likely to fail when Maven Central is rate-limited.

### Removed

- The unused home-assistant-js-websocket copy in `app/vendor/haws/` and the unused npm dependency.

- Removed the unused `home-assistant-js-websocket` npm dependency from `package.json` and `package-lock.json`; nothing imports it.

- Removed the unused copy of home-assistant-js-websocket in `app/vendor/haws/` (nothing loaded it; the Home Assistant add-on uses its own small client). Its row in the third-party notices and its README credit are removed. Service worker cache bumped to `miku-v0.1.0-12`.

- First-run question: a visible "Decide later" button, the third button in the dialog. It does exactly what Escape does: saves nothing, closes the question and asks again next launch. The dialog text and announcement mention it. Service worker cache bumped to `miku-v0.1.0-11`. Not yet tested with real Orca or braille.

- Home Assistant add-on for v0.2 (off by default): Miku can send what you say or type to your own Home Assistant Assist pipeline, use Home Assistant's Piper voice on this device, and say hi on a Cast or Google Home speaker. Every action and error is captioned, sent once to the screen reader and braille display, and spoken when Miku's voice is on.
- Accessible token entry: a labelled password field with a Show token toggle, inline error text, Test connection and Forget token. The token stays in this browser only.
- `server/server.js` can pass a short list of Assist and speech requests to your Home Assistant when started with `MIKU_HA_URL`, so the app's security policy does not change. It stores no token and refuses other websites.
- Tests use a mock Home Assistant on 127.0.0.1 (unit, 34 end-to-end checks, pa11y with the settings open). Not yet tested with a real Home Assistant, a Cast speaker, Orca or braille.
- One-time first-run question: "Do you use a screen reader?" with two large word buttons, Yes and No. It appears only when no choice is saved. Yes turns on "Let my screen reader read replies" (Miku's voice off for replies, no double speech; braille still gets every reply once). No keeps Miku's voice on. Escape means decide later: nothing is saved and it asks again next launch. A native modal dialog (labelled and described), focus moves in on open and back after, and the page behind cannot take focus, and the question is announced through the live region, not by Miku's voice. `?screenreader=1` skips the question and saves nothing. You can change the answer later in Settings. Not yet tested with real Orca or braille.
- Service worker cache bumped to `miku-v0.1.0-10`.

- Screen reader default: opening the app with `?screenreader=1` in the address (a bookmark or shortcut) starts with "Let my screen reader read replies" on, so only the screen reader speaks and braille still gets every reply once. A saved choice is never overridden, the default is not saved, and Miku's voice can be turned back on. Browsers cannot detect a screen reader, so nothing is guessed. Help text and tests updated. Not yet tested with real Orca or braille.
- Status page and README updated for v0.1.1-beta; service worker cache bumped to `miku-v0.1.0-7`.

## [0.1.1-beta] - 2026-12-08 (prerelease, unsigned desktop builds, not yet tested with Orca or TalkBack)

### Also in this release

- Android: backup and device transfer of app data are turned off, so a saved Home Assistant token is never copied to Google's cloud or a new phone. The INTERNET permission stays removed.
- Android: version codes now come from the app version (0.1.1-beta gives 10130), always above the 100 used by v0.1.0-beta, so the new APK installs over the old one.
- Vercel: `app/vercel.json` sends the same security headers as the local server (CSP, frame-ancestors, nosniff, Referrer-Policy, Permissions-Policy). The Vercel mirror has to be redeployed to use them.
- CI: the desktop workflow has a "build only" option that never touches a release.
- README and status page state plainly how each v0.1.0-beta file was built and what is still untested.

### Documentation — 2026-11-14

- Refreshed the public status page with verified project URLs, repository paths, deployment/test history and a dated update log.
- Distinguished the original beta, PR5 test prerelease and current source. Recorded six open pull requests without claiming their fixes were merged.
- Kept manual screen-reader, braille and device testing pending; historical automated counts are no longer presented as current.
- Made the existing no-local-voice browser test deterministic on Windows; local/native voice behavior remains covered by separate fixtures.
- Bumped the service-worker cache to `miku-v0.1.0-status-20261114` so installed web apps can receive the new status page. No package release was created.

### Fixed

- No double speech with a screen reader: the caption log is no longer a live region; replies are announced through a separate polite live region. Turning on "Let my screen reader read replies" turns Miku's own voice off.
- Speak button keeps the accessible name "Speak" and uses `aria-pressed` only; the visible "listening" hint is hidden from screen readers.
- Inconsistent speaking speed: the voice is now chosen deterministically after voices finish loading and saved, so replies no longer switch between voices with different natural speeds; the saved speed is validated and applied to every utterance; the utterance language is set to match the voice; long replies are split into short chunks with the same voice and speed; speech after cancel waits a moment (Chrome bug).
- Android app had no app voice at all (the Android WebView has no Web Speech API), so replies were read by the screen reader at its own speed. It now speaks through Android's on-device text-to-speech with the same speed setting.
- Avatar was present but inert: it only moved its mouth on word-boundary events, which many engines (including Android) never send, did nothing while listening or thinking, and with reduced motion drew one frame and was switched off on every reload. It now reacts to listening, thinking and speaking.
- Replies did not reach braille displays when Miku's voice was on (BUG-01): the reply was only put in the live region when Miku's own voice was not speaking. Every reply now goes to the live region exactly once, voice on or off, on the web and in the Android app. A voice error no longer announces the reply a second time. With Miku's voice on, a speaking screen reader also says the reply; "Let my screen reader read replies" turns Miku's voice off for one voice only.
- Service worker cache bumped to `miku-v0.1.0-5` so installed copies pick up the fix.
- Flatpak: the window showed "This call is not available inside the sandbox" instead of the app. The sandbox has no network, so the proxy lookup was refused; the launcher now tells WebKit not to use a proxy for its own local server.

### Added

- Setting "Let my screen reader read replies": turns off Miku's voice and lets the screen reader read each reply. Captions stay visible.
- README warning that the Windows and macOS builds are unsigned.
- Avatar gestures: blink, wave hello, head tilt while listening, glance while thinking, nod when done, gentle breathing; still poses under reduced motion. Avatar state shown as plain text.
- Android: `@capacitor-community/text-to-speech` (MIT) for on-device speech.

## [0.1.0-beta] - 2026-10-25 (draft)

- Android wrapper (Capacitor 8, `mobile/`): mic permission only, no INTERNET permission.
- Desktop wrapper (Tauri 2, `desktop/`) and an offline Flatpak (`packaging/flatpak/`, GNOME 51 runtime, no network permission).
- Store status and Flathub policy notes in `docs/stores.md`.

### Added

- Standalone PWA: typed and on-device spoken input (Vosk), on-device voices, captions log, keyboard shortcuts.
- Optional avatar (three.js placeholder, VRM support, TalkingHead lip-sync).
- Optional Home Assistant and Ollama add-ons, configured on the device.
- Local error log with view, copy and export.
- Strict CSP, offline service worker, privacy page.
- Tests: html-validate, unit, Playwright end-to-end with a zero-external-request check, axe-core, pa11y.
- Web: <https://bowiemoonenttv.github.io/miku-home/> (GitHub Pages); mirror <https://miku-home.vercel.app/>.
