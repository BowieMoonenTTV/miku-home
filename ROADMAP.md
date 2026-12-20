# Roadmap

Every phase has exit criteria and an **accessibility gate**. A phase is not done until its gate passes. Self-hosting and headless operation are planned in [docs/HEADLESS.md](docs/HEADLESS.md).

## v0.1 Standalone PWA

- Exit: installable PWA works offline; typed and on-device speech input; captions; staging over HTTPS; CI green with zero external requests.
- A11y gate: axe and pa11y 0 errors; keyboard-only run; VoiceOver (iPhone) and TalkBack (Android) walkthrough by Bowie: say hi, read caption, repeat.

## v0.2 Home Assistant and Piper

- Exit: app talks to the user's Home Assistant Assist pipeline; Piper voice through HA; "say hi" plays on a Google Home / Cast speaker with a caption.
- A11y gate: every HA action is confirmed in captions; errors are spoken and captioned; token entry usable with a screen reader.
- Status (8 December 2026): code merged, off by default, tested in CI only against a mock Home Assistant.
  - Done in code: Assist through `conversation/process`; Piper through Home Assistant on this device; "say hi" on a Cast or Google Home speaker with a caption; the local relay in `server/server.js`, so the CSP is unchanged.
  - Gate, automated: confirmations and errors are captioned, announced once and spoken; the token field has a label, a password field, a Show token toggle and inline error text; axe and pa11y report 0 with the settings open.
  - Still open: a real Home Assistant, a real Cast speaker, and an Orca and braille walkthrough by Bowie. The Android app and Flatpak stay offline until Bowie decides.

## v0.3 Whisper and Ollama on the CyberPower PC

- Exit: faster-whisper and Ollama run as services on the C machine; wake-on-LAN from the app or HA; local fallback when it sleeps.
- A11y gate: wake and wait states announced; speech recognition accuracy tested with Bowie's own speech; typed fallback always works.
- Status (18 December 2026), first increment: the local AI relay and the opt-in app setting are merged in code, off by default, and tested in CI only against a mock Ollama server.
  - Done in code: `server/server.js` passes only three Ollama requests (list models, generate, chat) to the CyberPower PC when started with `MIKU_OLLAMA_URL`, so the CSP is unchanged. It stores nothing, passes no cookies, and answers "sleeping" when the CyberPower PC is asleep or off.
  - Done in code: Settings has "Local AI on the CyberPower PC (optional, off by default)" with a model name, Save and "Check the CyberPower PC". Checking, waiting, awake, asleep and fallback states are captioned and sent once to the screen reader and braille display. If the CyberPower PC is asleep, slow or not set up, Miku says so and answers on this device. Typing always works.
- Status (19 December 2026), speech increment: opt-in faster-whisper speech recognition and an opt-in confirm-and-retry step are in code, both off by default, and tested in CI only against a mock faster-whisper server.
  - Done in code: `server/server.js` passes only health, model list and transcription requests to the CyberPower PC when started with `MIKU_WHISPER_URL`, so the CSP is unchanged. It stores and logs no audio or transcripts, passes no cookies, limits body size, and answers "sleeping" when the CyberPower PC is asleep or off.
  - Done in code: Settings has "Local speech recognition on the CyberPower PC (faster-whisper, optional, off by default)" with an enable toggle, optional model and language, Save and "Check the CyberPower PC". Checking, awake, listening, transcribing, sleeping, timeout and fallback states are captioned and sent once to the screen reader and braille display. If the CyberPower PC is asleep, slow or not set up, Miku says so and falls back to on-device speech recognition or typing.
  - Done in code: Settings has "Confirm what Miku heard before sending" (off by default). When on, after speech recognition Miku pauses, captions and announces what she heard, and waits with large Send, Edit, Try again and Cancel buttons. There is no timeout.
  - Still open: the real CyberPower PC (hardware setup through Me Gusta), and Orca, braille and speech testing by Bowie, including faster-whisper accuracy with his own speech. Automated CI against the mock server is not that hardware or speech testing.
- Status (20 December 2026), second increment: wake-on-LAN is in code, off by default. Tested only against a mock UDP listener and a mock Ollama.
  - Done in code: `server/server.js` sends one wake-on-LAN magic packet, only to the one MAC address set with `MIKU_WOL_MAC` (optional `MIKU_WOL_BROADCAST`, `MIKU_WOL_PORT`), through a same-origin `POST wol/wake`. The browser cannot choose the address, repeats are limited to one every 10 seconds, and nothing is stored or logged. The CSP is unchanged.
  - Done in code: Settings has "Allow waking the CyberPower PC with Wake-on-LAN (optional, off by default)". While it is off, the wake button and the typed command "wake the cyberpower pc" send nothing and say "Wake-on-LAN is off." The wake route accepts only requests whose Origin is this server.
  - Done in code: Settings has "Wake the CyberPower PC". Miku first checks whether it is already awake, then sends the wake signal and checks for up to 90 seconds. Sent, still waiting, awake, already awake, too soon, not set up and gave-up states are captioned and sent once to the screen reader and braille display. The button is never disabled, a second press while waiting sends nothing, and typing always works.
  - Still open: a real wake-on-LAN packet waking the real CyberPower PC (BIOS and network adapter settings, Ethernet), wake from Home Assistant, and Orca, braille and speech testing by Bowie.

## v0.4 Raspberry Pi and Cast

- Exit: a Pi voice satellite or kiosk survives reboot and power loss; Cast output works.
- A11y gate: audible start-up and error cues; no screen required.

## v0.5 Avatar

- Exit: VRM avatar with lip-sync, user-supplied model, opt-in.
- A11y gate: off by default; reduced motion respected; no information only shown visually.

## v0.6 Native wrappers

- Exit: Android APK (CI, sideload), Flatpak on Flathub, Tauri desktop builds, iOS when the Apple fee is approved.
- A11y gate: TalkBack, VoiceOver, Orca labels verified on each build; mic permission prompts explained.

## v1.0

- Exit: all above stable for 30 days; docs complete; signed Windows and macOS builds if funded.
- A11y gate: an external accessibility review or community testing round with blind users.

## Shipped and verified today

Status (18 December 2026). "Verified" here means merged and checked by automated tests. It does not mean tested with real people or real assistive devices.

- [Pull request 28](https://github.com/BowieMoonenTTV/miku-home/pull/28) was merged into `main` at `44a16f3` on 18 December 2026. It is live on the staging mirror, <https://miku-home.vercel.app>, which serves service worker cache `miku-v0.2.1-2`.
- Morse code vibration replies (opt-in, off by default): replies vibrate in International Morse code, with Slow, Medium or Fast speed, and Test and Stop buttons.
- Haptic status alerts (opt-in, off by default): different short vibrations for listening started, reply ready, and error or attention.
- Visual reply alert (opt-in, off by default): a calm, high-contrast "New reply" banner that never blinks. It is a visual alert only and does not recognise sign language.
- ALS and Switch Access Helper (opt-in, off by default): nine built-in quick phrases and custom phrases saved on the device, single-switch auto-scan, eye-gaze dwell click, a tremor guard for accidental repeat taps, extra-spaced large buttons, and no timeouts.
- The Android build adds the normal `VIBRATE` permission. `INTERNET` stays removed. No new Android download has been released with these changes yet. The newest release is still v0.2.1-alpha, which came before pull request 28.
- Automated tests: unit, end-to-end with axe, and pa11y passed in CI with zero accessibility errors.
- Still pending on real hardware: testing on real phones, with Orca, TalkBack, VoiceOver and braille displays, and with real switches and eye trackers.

## 5-to-10-year long-term vision (planned, not built yet)

This section is Bowie's planned long-term direction for Miku Home. Nothing in it is built or shipped today unless an earlier section says so. Each item still has to pass its accessibility gate on real devices before it counts as done.

### Permanent core guarantees

- MIT licensed and free, with no ads, no accounts and no paid tiers.
- Local-only: speech, replies and settings stay on the user's own devices and home servers.
- Zero cloud and zero telemetry: no analytics, no tracking and no outside services.
- Remote access only through Tailscale, on the user's own tailnet.

### Cross-platform store and device parity

Planned once the real-device accessibility gates pass for each build:

- Google Play for Android.
- Apple App Store and iOS, with VoiceOver.
- Flathub for Linux (parked, owner Bowie).
- winget for Windows and Homebrew for macOS.
- Raspberry Pi kiosks and voice satellites.
- Steam Deck, including Decky.

### Deeper local-only assistive technology

- Speech-impediment-tolerant local voice models, so speech recognition works better for people who speak differently, with a typed fallback always available.
- Full parity for braille displays, Orca, TalkBack and VoiceOver, so every feature works the same with each of them.
- Home Assistant and local Ollama or local AI home control, all on the user's own hardware.
- Expanded ALS, switch, eye-gaze and tremor-safe AAC communication.
- Expanded haptic and Morse code communication.

### Future on-device ASL and camera accessibility research

- Future research only: on-device, local-only American Sign Language (ASL) and camera-based accessibility. This is not built today. The current visual reply alert does not use a camera and does not recognise sign language.

### Paid disabled-led testing and contributor program

- A formal, paid testing and contributor program led by disabled people, so blind, deaf, motor-impaired and speech-impaired users co-design and verify every release on real hardware.
