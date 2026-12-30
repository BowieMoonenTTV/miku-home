---
title: Privacy and local only
last_reviewed: 2026-12-30
---

# Privacy and local only

The privacy notice in the app is a draft in plain language. It says it is not legal advice. The short version in `PRIVACY.md` is: no data leaves your device or your own server. BowieMoonen and contributors do not receive anything from the app.

`PRIVACY.md` was last updated on 25 October 2026. The behaviour below is what the current source does.

## Speech and replies

When you press Speak, Vosk in the browser processes the audio on the device, unless you turn on faster-whisper on your CyberPower PC. In that case a recording is sent only to your own faster-whisper server through the Miku Home relay, and it is not stored by Miku Home. The speech model is loaded from the same site that served the app.

Spoken replies prefer voices the system marks as on-device (`localService`). When any voice is marked local, a network voice, such as one the code comment names "Google US English" in Chrome, is not chosen. Since v0.2.1-alpha, if no voice is marked local, as can happen with built-in voices on Android Chrome or the Android app, Miku falls back to the available voices or the device's default system voice instead of staying silent. The code comment says the app never makes network requests itself. The unit test checks that a saved voice and a default English voice are chosen. If no voice exists at all, replies stay in captions and the mode line says so.

## What stays on the device

The privacy notice and the code store these things in the browser on this device:

- Settings, under the local storage key `miku.prefs`. That object can hold the voice, the speaking speed, whether Miku's voice is on, whether screen reader mode is on, and whether the avatar is on.
- The Home Assistant token, only if you save one, under `miku.haToken`. It is sent only to your Home Assistant, through the Miku Home server relay or, in a direct tailnet build, to the address you enter.
- The error log, under `miku.crashLog`, at most 50 entries. The log stores the time, a short kind, the error message, and a source location. The code comment says it does not store audio, transcripts, or what you typed. Messages are scrubbed: an email-shaped token becomes `[email]`, and an `http` address becomes `[url]`. Each stored message is cut at 500 characters.
- Captions, in the page, until you clear them or close the page.
- The speech model, in the browser cache, after the first download from this origin.
- Since pull request 28, your own ALS & Switch Access Helper phrases, under `miku.als.customPhrases`, only if you add some. They stay on this device.

Clearing the site's data in the browser removes the stored items. The privacy notice says that.

The error log can be viewed, copied, or saved as `miku-home-error-log.txt`. It is not sent. To report a problem, you copy it yourself and attach it to a GitHub issue.

## What the app does not do

`PRIVACY.md` says there are no accounts, no analytics, no ads, no crash reporting service, no CDNs, no web fonts, and no third-party scripts. The Content Security Policy allows the app's own origin plus addresses you add. The end-to-end test fails if the page requests any other origin.

The in-app support link opens `SUPPORT.md` on GitHub only when you choose it. `SUPPORT.md` says the app never asks for money and never contacts a payment site, and that no donation link is active yet.

## Optional servers you configure

If you turn on Home Assistant and save a token, what you say or type is sent to your own Home Assistant. If you turn on the local AI, it is sent to the Ollama model on your CyberPower PC. If you turn on faster-whisper, a recording of what you say is sent to that speech server on your CyberPower PC. These go through the Miku Home server on your home network or Tailscale, which passes on only a short list of requests, stores nothing, and refuses requests from other websites. The privacy page says those servers are yours. With these settings off, as shipped, those requests are not made.

The Android app has no INTERNET permission and the Flatpak has no network, so neither can reach these servers. Pull request 28 adds the normal VIBRATE permission to the Android build so the opt-in vibrations can work. INTERNET stays removed. The v0.3.0-alpha APK includes the vibration permission.

If you rebuild the Content Security Policy with your own server addresses (`npm run csp` with `MIKU_CONNECT` set), `docs/vercel.md` says not to deploy that build to the public mirror.

## Hosting

If you open a hosted copy, that host serves the files and may keep its own server logs, such as an IP address and a time, under its own policy. `PRIVACY.md` names GitHub Pages and a preview host. After the first load, the app can work offline. To avoid a host, run it yourself. See [[Building-from-Source|Building from source]].

Checked on 30 December 2026:

- The staging mirror at <https://miku-home.vercel.app/> served service worker cache `miku-v0.3.0-1`, the same as main, and sent Content-Security-Policy (with `connect-src 'self'` and `frame-ancestors 'none'`), X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, and Cross-Origin-Opener-Policy.
- GitHub Pages at <https://bowiemoonenttv.github.io/miku-home/> served the same cache `miku-v0.3.0-1`. GitHub Pages cannot send custom headers, so that copy relies on the Content-Security-Policy meta tag in the page, as `docs/vercel.md` says.

The local server and `app/vercel.json` set `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, and `Cross-Origin-Opener-Policy: same-origin`. The Vercel file also sets `X-Frame-Options: DENY` and adds `frame-ancestors 'none'` to the policy. A unit test checks that the Vercel policy matches the meta tag plus `frame-ancestors 'none'`.

## Android backup

The Android source turns backup off (`allowBackup=false` and related extraction rules). A Home Assistant token stored in the app is not copied to Google's cloud backup or to a new phone. The v0.3.0-alpha, v0.2.1-alpha, v0.2.0-alpha, and v0.1.1-beta APKs are built from source with this change. The v0.1.0-beta APK predates it.

## Children

`PRIVACY.md` says the app collects nothing, so there is nothing to collect from children.

## Contact

Open an issue at <https://github.com/BowieMoonenTTV/miku-home/issues>. For a security report, use the private vulnerability report on the Security tab. `SECURITY.md` says not to open a public issue for a vulnerability. Supported scope is the latest release only.
