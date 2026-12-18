---
title: Tests and status
last_reviewed: 2026-12-08
---

# Tests and status

This page records what the test scripts, the workflow, the releases, and a check of the public sites showed on 8 December 2026. It does not treat an automated pass as a pass on a real screen reader or a real phone.

## How to run the tests

From the README, with Node installed:

```bash
npm ci
npm test
```

`npm test` runs, in order:

1. `npm run test:html`. html-validate on `app/index.html`, `app/privacy.html`, and `app/status.html`.
2. `npm run test:unit`. Node's test runner on `tests/unit.test.mjs`. That file contains 20 `test()` calls. They cover standalone replies, speaking speed, voice choice, reply chunking, avatar motion, Android version codes, and the Vercel security headers.
3. `npm run test:e2e`. Playwright against the local server, or against `BASE_URL` if that is set. It fails if the page requests another origin. It checks typing, captions, the live region, the Speak button name, the screen reader setting, voice speed, the avatar, a fake Android speech bridge, axe-core, and the privacy and status pages.
4. `npm run test:pa11y`. pa11y with HTML_CodeSniffer and axe, standard WCAG2AA, on the main page, `privacy.html`, and `status.html`.

CI uses Node 22 and Chrome at `/usr/bin/google-chrome`. The workflow file is `.github/workflows/a11y.yml`. It runs on every push and pull request.

The run on main commit `e63ea32` finished with success on 8 December 2026: <https://github.com/BowieMoonenTTV/miku-home/actions/runs/48138803993>. The same commit on the tag `v0.1.1-beta` also finished with success: <https://github.com/BowieMoonenTTV/miku-home/actions/runs/48139145747>. The line-by-line totals inside those GitHub logs were not copied onto this page.

On the same day, `npm test` was run against this commit's source on a Linux machine with Node and Chrome at `/usr/bin/google-chrome`. html-validate passed. The unit file reported 20 passed and 0 failed. The end-to-end script reported 55 of 55 checks passed, including zero requests to another origin and axe-core with 0 violations. pa11y reported 0 errors on the main page, `privacy.html`, and `status.html`. That run is one machine. It is not a test with Orca, NVDA, TalkBack, VoiceOver, or a braille display.

The v0.1.0-beta release notes gave counts for that older build only: html-validate, 4 of 4 unit tests, 19 of 19 end-to-end checks, and 3 of 3 pa11y pages, plus zero requests to any other server. Those counts are not the current test file.

## What is still pending

The README and changelog say these are pending:

- A full walkthrough with Orca on Linux.
- The Android APK on a real phone with TalkBack.
- Windows, macOS, AppImage, and Flatpak on real machines.
- VoiceOver and braille.

`GOLDEN_SOURCES.md` (26 October 2026) also says the PR 5 APK and the Flatpak were not yet tested on a real device. That statement is older than v0.1.1-beta. A newer device test is Not yet verified.

## Releases

| Tag | What it is | Notes |
| --- | --- | --- |
| [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) | Prerelease, 8 December 2026, commit `e63ea32` | Release notes on the GitHub page were empty. Changelog lists the screen reader, braille live region, speaking speed, avatar, Android speech, Android backup, and Flatpak proxy fixes. A later check the same day found four desktop files: the Windows installer, the Linux AppImage, `Miku.Home_0.1.1-beta_universal.dmg`, and `Miku.Home_universal.app.tar.gz`. No APK, Flatpak, `.deb`, or `SHA256SUMS` was attached. |
| [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta) | Prerelease, 26 October 2026 | APK, Flatpak, `.deb`, AppImage, Windows installer, macOS disk image, and `SHA256SUMS`. The README says the Windows, macOS, and AppImage files were not built by CI from this tag. The APK, Flatpak, and `.deb` were uploaded by hand. These files predate the screen reader mode, the speaking-speed and avatar changes, and Android speech. |
| [v0.1.0-beta-pr5](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta-pr5) | Test prerelease, 26 October 2026 | The release notes say it is unverified on a real device. |

`package.json` at the repository root still says version `0.1.0`. `mobile/package.json` and the Tauri config say `0.1.1-beta`. The changelog heading is 0.1.1-beta.

The in-app status page, `app/status.html`, still calls 0.1.0-beta the current release and still lists some pull requests as open work. The changelog and the git history on main include the 0.1.1-beta release and the merged fixes. Treat the changelog and the release tags as the newer record. The status page's open-work list is stale relative to main on 8 December 2026.

## Public sites

Checked on 8 December 2026:

- <https://bowiemoonenttv.github.io/miku-home/> included "Let my screen reader read replies" and served `sw.js` cache `miku-v0.1.0-6`.
- <https://miku-home.vercel.app/> included the same setting and served `sw.js` cache `miku-v0.1.0-4`. The security headers from `app/vercel.json` were not on the response.

## One README sentence disagrees with the code

The features list in the README says replies are announced to screen readers only when Miku's voice is not speaking. `app/js/app.js`, the setting help, a later README paragraph, and the 0.1.1-beta changelog say every reply is announced once even when the voice is on. The tests check the live-region behaviour in the code.
