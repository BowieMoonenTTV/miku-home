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
2. `npm run test:unit`. Node's test runner on `tests/unit.test.mjs`. It covers standalone replies, speaking speed, voice choice, reply chunking, avatar motion, Android version codes, the Vercel security headers, the first-run question, the Home Assistant client and relay, and the local AI client and relay.
3. `npm run test:e2e`. Three Playwright scripts: the main app (`tests/e2e.mjs`), Home Assistant against a mock Home Assistant (`tests/e2e-ha.mjs`), and the local AI against a mock Ollama server (`tests/e2e-ai.mjs`). They fail if the page requests another origin. They check typing, captions, the live region, the Speak button name, the screen reader setting and first-run question, voice speed, the avatar, a fake Android speech bridge, Home Assistant, the local AI fallbacks, axe-core, and the privacy and status pages.
4. `npm run test:pa11y`. pa11y with HTML_CodeSniffer and axe, standard WCAG2AA, on the main page, `privacy.html`, and `status.html`, including with the settings open.

The Docs workflow also runs markdownlint on every Markdown file and a link check.

CI runs the accessibility and privacy tests on every push and pull request.

## Latest results

On 18 December 2026, the Accessibility and privacy tests and Docs workflows on main commit `6595121` (the merge of pull request 25, the local AI relay) finished with success. On the same code, the local suite passed: html-validate, 42 unit tests, 95 end-to-end checks, 34 Home Assistant checks, 35 local AI checks, and pa11y with 0 errors. The live staging mirror also passed 95 of 95 end-to-end checks with 0 accessibility errors. These are automated results only.

The v0.2.0-alpha release notes reported, for that release, 35 unit tests, 95 end-to-end checks, 34 Home Assistant checks, and pa11y passing.

## What is still pending

None of these has been done yet:

- A full walkthrough with Orca on Linux, and with braille.
- The Android APK on a real phone with TalkBack.
- VoiceOver on an iPhone.
- Windows, macOS, AppImage, and Flatpak on real machines.
- A real Home Assistant, with its Piper voice, and a real Cast or Google Home speaker.
- The local AI on the real CyberPower PC, and speech recognition accuracy with Bowie's own speech.
- The first-run question in a fresh browser profile with a real screen reader.

## Releases

| Tag | What it is | Notes |
| --- | --- | --- |
| [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha) | Prerelease, 8 December 2026, not latest | Android APK, Flatpak, AppImage, Windows installer, macOS disk image and app archive, and `SHA256SUMS`. Built by CI from its tag. Adds the optional Home Assistant add-on and the first-run screen reader question. |
| [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) | Prerelease, 8 December 2026 | Android APK, Flatpak, AppImage, Windows installer, macOS disk image and app archive, and `SHA256SUMS`. |
| [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta) | Prerelease, 26 October 2026 | APK, Flatpak, `.deb`, AppImage, Windows installer, macOS disk image, and `SHA256SUMS`. Predates the screen reader mode and later fixes. |
| [v0.1.0-beta-pr5](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta-pr5) | Test prerelease, 26 October 2026 | The release notes say it is unverified on a real device. |

## Changes on main since v0.2.0-alpha

- Pull request 24, 15 December 2026: updated `ws`, a package only the automated tests use, to fix a memory exhaustion advisory. The app itself did not change.
- Pull request 25, 18 December 2026: the first v0.3 step, the opt-in local AI relay for Ollama on the CyberPower PC, off by default. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

These are on the website and the staging mirror. They are not in a released download yet. No new release has been made.

`desktop/src-tauri/tauri.conf.json` and `mobile/package.json` say version `0.2.0-alpha`. The root `package.json` still says `0.1.0`.

## Public sites

Checked on 18 December 2026:

- <https://bowiemoonenttv.github.io/miku-home/> served `sw.js` cache `miku-v0.2.0-3`.
- <https://miku-home.vercel.app/> served `sw.js` cache `miku-v0.2.0-3`, with its security headers.

## One README sentence disagrees with the code

The features list in the README says replies are announced to screen readers only when Miku's voice is not speaking. `app/js/app.js`, the setting help, a later README paragraph, and the changelog say every reply is announced once even when the voice is on. The tests check the live-region behaviour in the code.
