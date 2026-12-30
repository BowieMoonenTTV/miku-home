---
title: Installation
last_reviewed: 2026-12-30
---

# Installation

Short install steps for each platform. Download links, checksums, and the older releases are on [[Download-and-Install|Download and install]].

The newest release is [v0.3.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.3.0-alpha), a prerelease published on 29 December 2026. It is marked as a prerelease, not as the latest stable release. None of these files has been tested yet on a real phone or computer, or with Orca, TalkBack, VoiceOver, or braille. The optional Morse vibration, alerts, ALS & Switch Access Helper, faster-whisper, confirm-before-send, and Wake-on-LAN features are in this release and stay off until you turn them on.

## Web app (recommended, free)

Open <https://bowiemoonenttv.github.io/miku-home/>, or the staging mirror <https://miku-home.vercel.app/>, and choose Install or Add to Home Screen. It works offline after the first load. The microphone needs HTTPS.

The optional Home Assistant and local AI features only work when you open the app from your own Miku Home server on your home network or Tailscale. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

## Android APK

Download `miku-home-0.3.0-alpha.apk` from the [v0.3.0-alpha release](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.3.0-alpha), allow your browser to install unknown apps, and open the file. Allow the microphone when asked. The app has no INTERNET permission and backup is off, so it works offline and cannot reach Home Assistant or the CyberPower PC. The release notes say it also requests vibration permission.

## Linux Flatpak

The v0.3.0-alpha release has no Flatpak file. Download `miku-home-0.2.0-alpha.flatpak` from the [v0.2.0-alpha release](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha) and run `flatpak install --user miku-home-0.2.0-alpha.flatpak`. The sandbox has no network, on purpose. It is not on Flathub.

## Windows, macOS, Linux desktop (Tauri)

The AppImage, Windows installer, and macOS disk image are unsigned for now. See [signing](https://github.com/BowieMoonenTTV/miku-home/blob/main/docs/signing.md) for the SmartScreen and Gatekeeper steps.

## Steam Deck / SteamOS

In Desktop Mode, open the web app in a browser and install it, or add the browser as a non-Steam game with the app URL. Orca and braille on SteamOS are not update-safe.

## Self-host

`npm ci && npm start`, or copy `app/` to any static web server with HTTPS. To use Home Assistant, the local AI or faster-whisper, start the server with `MIKU_HA_URL`, `MIKU_OLLAMA_URL` or `MIKU_WHISPER_URL`. See [[Building-from-Source|Building from source]].
