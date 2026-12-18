---
title: Miku Home
last_reviewed: 2026-12-18
---

# Miku Home

Miku Home is a free, open-source voice assistant. You can speak or type. Every reply is written in a caption log. Speech recognition runs on the device with Vosk. Spoken replies use a voice the device marks as local. The project is MIT licensed.

BowieMoonen makes Miku Home. There are no ads, no accounts, and no paid tiers.

The app is built first for a blind user with a speech impediment. Each voice feature has a caption, a typed fallback, and a screen reader label.

## What you can do

Open the page, type, or press Speak. Miku answers with captions. After the first load, the installed web app can work offline.

On the first visit, the app asks once: "Do you use a screen reader?" with Yes, No, and Decide later. See [[Getting-Started|Getting started]].

Optional pieces stay off until you turn them on and point them at a server you run yourself. Those pieces are Home Assistant (with its Piper voice and Cast speakers) and the local AI (Ollama) on the CyberPower PC. The avatar is also off by default. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]] and [[Settings|Settings]].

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

The newest release is [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha), a prerelease published on 8 December 2026. It is marked as a prerelease, not as the latest stable release. It has six app files plus `SHA256SUMS`: the Android APK (no INTERNET permission, backup off), the Linux Flatpak (no network), the Linux AppImage, the Windows installer, and the macOS disk image and app archive. The desktop builds are unsigned.

v0.2.0-alpha adds the optional Home Assistant add-on (off by default) and the first-run question "Do you use a screen reader?" with Decide later.

Main has moved on since that release. It includes pull request 24 (15 December 2026, a security fix in a test-only package) and pull request 25 (18 December 2026, the first v0.3 step: the opt-in local AI relay for the CyberPower PC, off by default). These changes are live on the website and the staging mirror, but they are not in a released download yet.

Earlier prereleases are [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) and [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta). The changes are listed in [CHANGELOG.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/CHANGELOG.md), and the plan is in [ROADMAP.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/ROADMAP.md).

## Not yet verified

Automated tests pass, but none of these have been confirmed on real devices or with real assistive technology yet:

- A full walkthrough with the Orca screen reader on Linux.
- The Android app on a phone with TalkBack.
- VoiceOver on an iPhone, and a braille display.
- Windows, macOS, AppImage, and Flatpak on real computers.
- A real Home Assistant and a real Cast or Google Home speaker.
- The local AI on the real CyberPower PC.

Details are on [[Tests-and-Status|Tests and status]].
