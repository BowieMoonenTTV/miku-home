---
title: Tests and status
last_reviewed: 2026-12-18
---

# Tests and status

This page records what the tests, the releases, and a check of the public sites showed on 18 December 2026. An automated pass is not a pass on a real screen reader, a real phone, or a real home server.

## How to run the tests

With Node installed:

```bash
npm ci
npm test
```

`npm test` runs, in order:

1. `npm run test:html`. html-validate on `app/index.html`, `app/privacy.html`, and `app/status.html`.
2. `npm run test:unit`. Node's test runner on `tests/unit.test.mjs`, `tests/unit-access.test.mjs` and `tests/unit-speech.test.mjs`. It covers standalone replies, speaking speed, voice choice, reply chunking, avatar motion, Android version codes, the Vercel security headers, the first-run question, the Home Assistant client and relay, the local AI client and relay, the faster-whisper speech relay, client and confirm-and-retry helpers, and wake-on-LAN packets and route.
3. `npm run test:e2e`. Six Playwright scripts: the main app (`tests/e2e.mjs`), Home Assistant against a mock Home Assistant (`tests/e2e-ha.mjs`), the local AI against a mock Ollama server (`tests/e2e-ai.mjs`), access options (`tests/e2e-access.mjs`), faster-whisper plus confirm-and-retry against a mock faster-whisper server (`tests/e2e-speech.mjs`), and wake-on-LAN against a mock UDP listener (`tests/e2e-wake.mjs`). They fail if the page requests another origin. They check typing, captions, the live region, the Speak button name, the screen reader setting and first-run question, voice speed, the avatar, a fake Android speech bridge, Home Assistant, the local AI fallbacks, speech relay fallbacks, confirm-and-retry, wake-on-LAN, axe-core, and the privacy and status pages.
4. `npm run test:pa11y`. pa11y with HTML_CodeSniffer and axe, standard WCAG2AA, on the main page, `privacy.html`, and `status.html`, including with the settings open.

The Docs workflow also runs markdownlint on every Markdown file and a link check.

CI runs the accessibility and privacy tests on every push and pull request.

## Latest results

On 18 December 2026, the Accessibility and privacy tests, Docs, and Deploy staging workflows on main commit `4c01249` (the merge of pull request 29) finished with success. The same workflows also succeeded on the merges of pull request 27 (v0.2.1-alpha) and pull request 28.

The pull request 27 description reported: html-validate 0 errors, 48 of 48 unit tests, 105 of 105 end-to-end checks (axe 0 violations, 0 external requests), 34 of 34 Home Assistant checks, 35 of 35 local AI checks, and pa11y with 0 WCAG2AA errors on 5 views.

The pull request 28 description reported: html-validate clean, 59 of 59 unit tests, 105 of 105 main end-to-end checks, 34 of 34 Home Assistant checks, 35 of 35 local AI checks, 57 of 57 checks in the new access end-to-end test, and pa11y with 0 WCAG2AA errors on 6 views.

These are automated results only. They do not confirm the app on a real device.

The v0.2.0-alpha release notes reported, for that release, 35 unit tests, 95 end-to-end checks, 34 Home Assistant checks, and pa11y passing.

## What is still pending

None of these has been done yet:

- A full walkthrough with Orca on Linux, and with braille.
- A re-test of the v0.2.1-alpha Android APK on a real phone with TalkBack. BowieMoonen's Android test on 18 December 2026 found the four issues that v0.2.1-alpha fixes. The fixes have passed automated tests only.
- The pull request 28 options with real Android vibration, a real switch, and a real eye tracker.
- VoiceOver on an iPhone.
- Windows, macOS, AppImage, and Flatpak on real machines.
- A real Home Assistant, with its Piper voice, and a real Cast or Google Home speaker.
- The local AI on the real CyberPower PC, and speech recognition accuracy with Bowie's own speech.
- The first-run question in a fresh browser profile with a real screen reader.

## Releases

| Tag | What it is | Notes |
| --- | --- | --- |
| [v0.2.1-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.1-alpha) | Prerelease, 18 December 2026, newest, not latest stable | Android APK (signed, no INTERNET, backup off), AppImage, Windows installer, macOS disk image and app archive, and `SHA256SUMS.txt` (which lists only the APK). No Flatpak file. Android phone hotfix. Automated tests only; re-test pending. |
| [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha) | Prerelease, 8 December 2026 | Android APK, Flatpak, AppImage, Windows installer, macOS disk image and app archive, and `SHA256SUMS`. Built by CI from its tag. Adds the optional Home Assistant add-on and the first-run screen reader question. |
| [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) | Prerelease, 8 December 2026 | Android APK, Flatpak, AppImage, Windows installer, macOS disk image and app archive, and `SHA256SUMS`. |
| [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta) | Prerelease, 26 October 2026 | APK, Flatpak, `.deb`, AppImage, Windows installer, macOS disk image, and `SHA256SUMS`. Predates the screen reader mode and later fixes. |
| [v0.1.0-beta-pr5](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta-pr5) | Test prerelease, 26 October 2026 | The release notes say it is unverified on a real device. |

## Changes before v0.2.1-alpha

These were merged after v0.2.0-alpha and are included in v0.2.1-alpha:

- Pull request 24, 15 December 2026: updated `ws`, a package only the automated tests use, to fix a memory exhaustion advisory. The app itself did not change.
- Pull request 25, 18 December 2026: the first v0.3 step, the opt-in local AI relay for Ollama on the CyberPower PC, off by default. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].
- Pull request 26, 18 December 2026: updated the wiki in `docs/wiki`.

## Changes on main since v0.2.1-alpha

- Pull request 28, 18 December 2026, merged at `44a16f3`: opt-in Morse code vibration replies, haptic status alerts, the visual "New reply" alert, and the ALS & Switch Access Helper. The Android build adds the normal VIBRATE permission; INTERNET stays removed. See [[Settings|Settings]] and [[Accessibility|Accessibility]].
- Pull request 29, 18 December 2026: adds two sections to [ROADMAP.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/ROADMAP.md). "Shipped and verified today" records pull request 28. "5-to-10-year long-term vision (planned, not built yet)" lists permanent core guarantees (MIT, free, local-only, zero cloud, zero telemetry, remote access only through Tailscale), store and device parity after real-device accessibility gates, deeper local-only assistive technology, future on-device ASL and camera research, and a paid disabled-led testing and contributor program. Nothing in the vision section is built yet.

Pull request 28 is on the website and the staging mirror. It is not in a released download yet. No new Android APK includes it; the newest release is still v0.2.1-alpha.

The root `package.json`, `mobile/package.json`, and `desktop/src-tauri/tauri.conf.json` say version `0.2.1-alpha`.

## Public sites

Checked on 18 December 2026:

- <https://bowiemoonenttv.github.io/miku-home/> served `sw.js` cache `miku-v0.2.1-2`.
- <https://miku-home.vercel.app/> served `sw.js` cache `miku-v0.2.1-2`.

Both match the cache name on main after pull request 28.

## One README sentence disagrees with the code

The features list in the README says replies are announced to screen readers only when Miku's voice is not speaking. `app/js/app.js`, the setting help, a later README paragraph, and the changelog say every reply is announced once even when the voice is on. The tests check the live-region behaviour in the code.
