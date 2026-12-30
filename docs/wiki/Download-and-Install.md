---
title: Download and install
last_reviewed: 2026-12-30
---

# Download and install

Use Miku Home from the website, or install a file from the [releases page](https://github.com/BowieMoonenTTV/miku-home/releases).

The newest release is [v0.3.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.3.0-alpha), a prerelease published on 29 December 2026. It is marked as a prerelease, not as the latest stable release. GitHub has no latest stable release for this project. It includes the optional Morse vibration, haptic and visual alerts, ALS & Switch Access Helper, faster-whisper speech recognition, confirm-before-send, and Wake-on-LAN features that were on main after v0.2.1-alpha. Those optional features stay off until you turn them on. It has been checked by automated tests only. A test on a real phone or computer, or with Orca, braille, TalkBack, or VoiceOver, is still pending.

There is no iOS app. On an iPhone, open the website and choose Install or Add to Home Screen. VoiceOver on a phone is Not yet verified.

App stores: nothing has been submitted to Flathub, winget, Homebrew, Google Play, or Decky. Flathub is planned and parked.

## Before you install a file

The Windows, macOS, and Linux AppImage builds are unsigned. Windows can show "Windows protected your PC". macOS can say the app cannot be opened or is from an unidentified developer. The release notes also say the Apple silicon part of the macOS app has only an ad-hoc signature, which does not identify a verified developer. Install them only from this repository's release page, and only when the checksum matches the checksum file on the release (`SHA256SUMS`, or `SHA256SUMS.txt` on v0.2.1-alpha and v0.3.0-alpha).

Windows: choose More info, then Run anyway.

macOS: open System Settings, Privacy and Security, and choose Open Anyway. You can also right-click (Control-click) the app, choose Open, then Open.

Linux AppImage: run `chmod +x` on the file, then run it.

## Web app (any computer or phone with a browser)

Open <https://bowiemoonenttv.github.io/miku-home/> and use the browser's Install or Add to Home Screen control. The staging mirror is at <https://miku-home.vercel.app/>.

On 30 December 2026 both the GitHub Pages copy and the staging mirror served the current app from main, with service worker cache name `miku-v0.3.0-1`. The staging mirror sent its security headers, including the Content-Security-Policy. GitHub Pages cannot send those headers, so that copy relies on the Content-Security-Policy written into the page.

The web app works offline after the first load. The microphone works on `https://` or `localhost`. To use the microphone from a phone at home, serve the app over HTTPS on your own network, for example with `tailscale serve`.

The optional Home Assistant and local AI features need your own Miku Home server. The public website and the staging mirror cannot reach your home servers. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

Automated tests for the web app pass in CI. An Orca walkthrough is Not yet verified.

## Android

The Android app is a Capacitor wrapper in `mobile/`. It asks for the microphone. It does not have the INTERNET permission, so it works offline and cannot reach Home Assistant or the CyberPower PC. Backup and device transfer of app data are turned off, so app data is not copied to Google's cloud backup or to a new phone. It speaks replies with Android's own on-device text-to-speech.

- [miku-home-0.3.0-alpha.apk](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.3.0-alpha/miku-home-0.3.0-alpha.apk)

The release notes say this APK is signed with the BowieMoonenTTV project key, has version code 30010, has no INTERNET permission, and has backup disabled. They also say it requests microphone access, audio settings, and vibration permissions. Its SHA-256 is listed in `SHA256SUMS.txt` on the release. Download the APK, allow the browser to install unknown apps, and open the file. Allow the microphone when asked. A phone test with TalkBack is Not yet verified.

Older APKs are on the [v0.2.1-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.1-alpha), [v0.2.0-alpha](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.2.0-alpha), [v0.1.1-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.1-beta) and [v0.1.0-beta](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta) releases. The v0.2.1-alpha APK does not include the pull request 28 vibration options. The v0.1.0-beta APK predates Android speech, the screen reader mode, and the backup change.

There is also a test prerelease, [v0.1.0-beta-pr5](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta-pr5). Its notes say it is unverified on a real device. It is a test file, not the release to start with.

## Linux Flatpak

The v0.3.0-alpha release has no Flatpak file. The newest Flatpak is from v0.2.0-alpha:

- [miku-home-0.2.0-alpha.flatpak](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.2.0-alpha/miku-home-0.2.0-alpha.flatpak)

It is not on Flathub, and the sandbox has no network permission.

```bash
flatpak install --user miku-home-0.2.0-alpha.flatpak
```

That command needs the Flathub remote so the GNOME 51 runtime can be installed. A test on a real desktop with Orca is Not yet verified.

## Linux AppImage

- [Miku.Home_0.3.0-alpha_amd64.AppImage](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.3.0-alpha/Miku.Home_0.3.0-alpha_amd64.AppImage)

The file is unsigned. A run on a real desktop is Not yet verified.

```bash
chmod +x Miku.Home_0.3.0-alpha_amd64.AppImage
./Miku.Home_0.3.0-alpha_amd64.AppImage
```

## Windows

- [Miku.Home_0.3.0-alpha_x64-setup.exe](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.3.0-alpha/Miku.Home_0.3.0-alpha_x64-setup.exe)

This is an NSIS installer. It is unsigned, so Windows will warn you. A run on a real PC is Not yet verified.

## macOS

- [Miku.Home_0.3.0-alpha_universal.dmg](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.3.0-alpha/Miku.Home_0.3.0-alpha_universal.dmg), for Intel and Apple silicon
- [Miku.Home_universal.app.tar.gz](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.3.0-alpha/Miku.Home_universal.app.tar.gz)

The files are unsigned. A run on a real Mac is Not yet verified.

## Linux Debian and Ubuntu package

There is no `.deb` in v0.3.0-alpha, v0.2.1-alpha, v0.2.0-alpha, or v0.1.1-beta. The only `.deb` is on the older [v0.1.0-beta release](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta):

- [miku-home_0.1.0-beta_amd64.deb](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.0-beta/miku-home_0.1.0-beta_amd64.deb)

```bash
sudo apt install ./miku-home_0.1.0-beta_amd64.deb
```

That older package predates the screen reader mode and later fixes. A test with Orca is Not yet verified.

## Steam Deck and SteamOS

Switch to Desktop Mode, open the site in a browser and install it, or add the browser as a non-Steam game with the site URL. Orca and braille on SteamOS are not update-safe, because the system image is read-only and is replaced on update. A test on a Steam Deck is Not yet verified.

## Check a download

Compare each file with the checksum file on the same release page. v0.2.0-alpha, v0.1.1-beta, and v0.1.0-beta include `SHA256SUMS`. v0.2.1-alpha includes a file named `SHA256SUMS.txt`, and that file lists only the Android APK. v0.3.0-alpha includes `SHA256SUMS.txt`, and that file lists all five download files. The release page also shows a digest for each file.

The v0.3.0-alpha checksums in `SHA256SUMS.txt` are:

- `Miku.Home_0.3.0-alpha_amd64.AppImage`: `61ea5a5b138b6fe7b68db9828abff5a12eb1891eb3f98bd2bcac6b09b0f05cd3`
- `Miku.Home_0.3.0-alpha_universal.dmg`: `3c9958e8de54251f796a275a5616903284fb9bafd89c77c3676c9e550f7ee0f0`
- `Miku.Home_0.3.0-alpha_x64-setup.exe`: `b662e2260a180e9969d1e7c51e373427df63d74a46f79bc75b33b7704ee86f37`
- `Miku.Home_universal.app.tar.gz`: `ad818f2b76fcf0f647aabe7ca63b7f75bea9299b516143568c27612f1647b779`
- `miku-home-0.3.0-alpha.apk`: `56d5a82c9f2ebd7d4a4e37353633ec9715e1fad26b2985a213772bf36140d7e4`

## Run it yourself

```bash
npm ci
npm start
```

That serves the app at `http://127.0.0.1:8080`. You can also copy the `app/` folder to a static web server that uses HTTPS. See [[Building-from-Source|Building from source]].
