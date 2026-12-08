---
title: Miku Home
last_reviewed: 2026-12-08
---

# Miku Home

Miku Home is a free, open-source voice assistant. You can speak or type. Every reply is written in a caption log. Speech recognition runs on the device with Vosk. Spoken replies use a voice the device marks as local. The project is MIT licensed.

BowieMoonen makes Miku Home. There are no ads, no accounts, and no paid tiers.

Six AI leads with a nightly audit support the project (Not yet verified in this repository).

The app is built first for a blind user with a speech impediment. Each voice feature has a caption, a typed fallback, and a screen reader label.

## What you can do

Open the page, type, or press Speak. Miku answers with captions. After the first load, the installed web app can work offline.

Optional pieces stay off until you point them at a server you run yourself. Those pieces are Home Assistant, an Ollama address, and an avatar. Piper or Whisper are described only as Home Assistant add-ons. See [Settings](Settings.md).

## Start here

- [Download and install](Download-and-Install.md)
- [Getting started](Getting-Started.md)
- [Accessibility](Accessibility.md)
- [Privacy and local only](Privacy-and-Local-Only.md)
- [Settings](Settings.md)
- [Troubleshooting and FAQ](Troubleshooting-and-FAQ.md)
- [Tests and status](Tests-and-Status.md)
- [Building from source](Building-from-Source.md)
- [Contributing](Contributing.md)
- [License](License.md)

Source code: <https://github.com/BowieMoonenTTV/miku-home>

Website: <https://bowiemoonenttv.github.io/miku-home/>

Mirror: <https://miku-home.vercel.app/>

## Releases

The newest prerelease tag is [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta), published on 8 December 2026. The release notes on that GitHub page were empty at the time this wiki was written. The changes are listed in [CHANGELOG.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/CHANGELOG.md).

The earlier prerelease [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta) still has the Android, Flatpak, and Debian packages. The project status page in the app still names 0.1.0-beta as the current release.

## Not yet verified

These items are named in the README and changelog, and a real-device check is still pending:

- A full walkthrough with the Orca screen reader on Linux.
- The Android app on a phone with TalkBack.
- Windows, macOS, AppImage, and Flatpak on real computers.
- VoiceOver and a braille display.

Automated tests do not prove those checks. Details are on [Tests and status](Tests-and-Status.md).
