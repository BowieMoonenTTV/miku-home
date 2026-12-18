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
  - Still open: faster-whisper speech recognition, wake-on-LAN, the real CyberPower PC (hardware setup through Me Gusta), and Orca, braille and speech testing by Bowie, including accuracy with his own speech.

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
