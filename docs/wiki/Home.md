---
title: Miku Home
last_reviewed: 2026-12-20
---

# Miku Home

Miku Home is a free, open-source voice assistant. You can speak or type. Every reply is written in a caption log. Speech recognition runs on the device with Vosk. Spoken replies use a voice the device marks as local. The project is MIT licensed.

BowieMoonen makes Miku Home. There are no ads, no accounts, and no paid tiers.

The app is built first for a blind user with a speech impediment. Each voice feature has a caption, a typed fallback, and a screen reader label.

## What you can do

Open the page, type, or press Speak. Miku answers with captions. After the first load, the installed web app can work offline.

On the first visit, the app asks once: "Do you use a screen reader?" with Yes, No, and Decide later. See [[Getting-Started|Getting started]].

Optional pieces stay off until you turn them on and point them at a server you run yourself. Those pieces are Home Assistant (with its Piper voice and Cast speakers), the local AI (Ollama) on the CyberPower PC, faster-whisper local speech recognition on the CyberPower PC, confirm-before-send for speech, and Wake-on-LAN for the CyberPower PC. The avatar is also off by default. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]] and [[Settings|Settings]].

## Start here

- [[Download-and-Install|Download and install]]
- [[Installation|Installation]]
- [[Getting-Started|Getting started]]
- [[Accessibility|Accessibility]]
- [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]]
- [[Privacy-and-Local-Only|Privacy and local only]]
- [[Settings|Settings]]
- [[Troubleshooting-and-FAQ|Troubleshooting and FAQ]]
- [[Tests-and-Status|Tests and status]]
- [[Building-from-Source|Building from source]]
- [[Contributing|Contributing]]
- [[License|License]]

Source code: <https://github.com/BowieMoonenTTV/miku-home>

Website: <https://bowiemoonenttv.github.io/miku-home/>

Staging mirror: <https://miku-home.vercel.app/> (status page: <https://miku-home.vercel.app/status.html>)

## Releases

The newest release is [v0.2.1-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.1-alpha), a prerelease published on 18 December 2026. It is marked as a prerelease, not as the latest stable release. It is an Android phone hotfix. It has five app files plus `SHA256SUMS.txt`: the Android APK (signed with the project key, no INTERNET permission, backup off), the Linux AppImage, the Windows installer, and the macOS disk image and app archive. The desktop builds are unsigned. There is no Flatpak file in this release; the newest Flatpak is on [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha).

v0.2.1-alpha fixes four issues that BowieMoonen's Android phone test found on 18 December 2026:

- Android voice: Miku still prefers voices the device marks as local, and now falls back to the available voices or the device's default voice when Android reports no local voice, instead of staying silent with "No on-device voice found: captions only".
- A launch greeting: Miku introduces Miku Home on launch, says everything runs locally on this device with no phoning home, and invites you to speak or type.
- The standalone "today" matcher: weather or news questions that say "today" now get an honest offline reply instead of today's date.
- Hands-free voice input: listening stops by itself after a short silence (3 seconds by default), with gentle local start and stop chimes.

v0.2.1-alpha also includes the earlier changes that were on main: the opt-in local AI relay for the CyberPower PC (off by default). It was checked by automated tests only. A re-test on a real Android phone, with Orca, braille, and TalkBack, is still pending.

Main has moved on since that release. Pull request 28 (18 December 2026) adds opt-in Morse code vibration replies, haptic status alerts, a visual "New reply" alert, and the ALS & Switch Access Helper. Pull request 29 (18 December 2026) records this status in the roadmap and adds a planned 5-to-10-year vision. Pull request 31 (20 December 2026) adds opt-in faster-whisper speech recognition on the CyberPower PC (through the local server relay, off by default) and opt-in "Confirm what Miku heard before sending" with Send, Edit, Try again, and Cancel buttons. Pull request 32 (20 December 2026) adds opt-in Wake-on-LAN for the CyberPower PC (via a button in Settings or typing "wake the cyberpower pc", off by default). These changes are live on the website and the staging mirror (`miku-v0.2.1-5`), but they are not in a released download yet. No new Android APK includes pull requests 28, 31, or 32. See [[Settings|Settings]], [[Accessibility|Accessibility]], and [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

Earlier prereleases are [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha), [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) and [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta). The changes are listed in [CHANGELOG.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/CHANGELOG.md), and the plan is in [ROADMAP.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/ROADMAP.md).

## Not yet verified

Automated tests pass, but none of these have been confirmed on real devices or with real assistive technology yet:

- A full walkthrough with the Orca screen reader on Linux.
- A re-test of the v0.2.1-alpha Android app on a phone with TalkBack. BowieMoonen's Android test on 18 December 2026 found the issues that v0.2.1-alpha fixes; the fixes themselves have passed automated tests only.
- The pull request 28 vibration, switch, and eye-gaze options with real vibration, switches, and eye trackers.
- VoiceOver on an iPhone, and a braille display.
- Windows, macOS, AppImage, and Flatpak on real computers.
- A real Home Assistant and a real Cast or Google Home speaker.
- The local AI (Ollama), faster-whisper speech recognition, and Wake-on-LAN on the real CyberPower PC, and speech recognition accuracy with Bowie's own speech.

Details are on [[Tests-and-Status|Tests and status]].
