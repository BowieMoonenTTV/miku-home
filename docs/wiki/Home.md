---
title: Miku Home
last_reviewed: 2026-12-30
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

The newest release is [v0.3.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.3.0-alpha), a prerelease published on 29 December 2026. It is marked as a prerelease, not as the latest stable release. GitHub has no latest stable release for this project. It has five app files plus `SHA256SUMS.txt`: the Android APK (signed with the project key, version code 30010, no INTERNET permission, backup off, vibration permission added), the Linux AppImage, the Windows installer, and the macOS disk image and app archive. The desktop builds are unsigned. There is no Flatpak file and no `.deb` file in this release. The newest Flatpak is on [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha).

v0.3.0-alpha includes the changes that were on main after v0.2.1-alpha:

- Opt-in Morse code vibration replies, haptic status alerts, a visual "New reply" alert, and the ALS & Switch Access Helper (pull request 28).
- Opt-in faster-whisper speech recognition on the CyberPower PC, through the local server relay, and opt-in "Confirm what Miku heard before sending" with Send, Edit, Try again, and Cancel buttons (pull request 31).
- Opt-in Wake-on-LAN for the CyberPower PC, by a Settings button or by typing "wake the cyberpower pc" (pull request 32).
- Development and build dependency updates for security advisories (pull request 35).
- The README and accessibility wording that every reply is sent to screen readers and braille displays once, even when Miku's voice is on (pull request 36).

These optional features stay off until you turn them on. The Android APK cannot reach Home Assistant or the CyberPower PC, because it has no INTERNET permission. Use those server features from the web app served by your own Miku Home server. See [[Settings|Settings]], [[Accessibility|Accessibility]], and [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

v0.3.0-alpha was checked by automated tests only. A test on a real phone or computer, with Orca, braille, TalkBack, VoiceOver, a real Home Assistant, or the real CyberPower PC, is still pending.

The earlier prerelease [v0.2.1-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.1-alpha) was an Android phone hotfix published on 18 December 2026. It fixed four issues from BowieMoonen's Android phone test: the silent Android voice, a launch greeting, the standalone "today" matcher, and hands-free voice input that stops after a silence. Those fixes are also in v0.3.0-alpha.

Earlier prereleases are [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha), [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) and [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta). The changes are listed in [CHANGELOG.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/CHANGELOG.md), and the plan is in [ROADMAP.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/ROADMAP.md).

## Not yet verified

Automated tests pass, but none of these have been confirmed on real devices or with real assistive technology yet:

- A full walkthrough with the Orca screen reader on Linux.
- A re-test of the Android app on a phone with TalkBack. BowieMoonen's Android test on 18 December 2026 found the issues that v0.2.1-alpha fixes. The v0.3.0-alpha APK has passed automated tests only.
- The pull request 28 vibration, switch, and eye-gaze options with real vibration, switches, and eye trackers.
- VoiceOver on an iPhone, and a braille display.
- Windows, macOS, AppImage, and Flatpak on real computers.
- A real Home Assistant and a real Cast or Google Home speaker.
- The local AI (Ollama), faster-whisper speech recognition, and Wake-on-LAN on the real CyberPower PC, and speech recognition accuracy with Bowie's own speech.

Details are on [[Tests-and-Status|Tests and status]].
