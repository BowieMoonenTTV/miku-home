---
title: Download and install
last_reviewed: 2026-12-08
---

# Download and install

Install Miku Home from the website, or from a file on the [releases page](https://github.com/BowieMoonenTTV/miku-home/releases). This page lists only the platforms the source, README, and release files actually cover.

Checked again on 8 December 2026, after the desktop workflow had uploaded its files. Look at the release page before you install. A later upload can add a checksum file or another package.

There is no iOS app in this repository. On an iPhone, the v0.1.0-beta release notes say to open the website and choose Install or Add to Home Screen. VoiceOver on a phone is Not yet verified.

App stores: `docs/stores.md` (reviewed 25 October 2026) says nothing has been submitted to Flathub, winget, Homebrew, Google Play, or Decky. A new store search on 8 December 2026 is Not yet verified.

## Before you install a file

The Windows and macOS builds are unsigned. Windows can show "Windows protected your PC". macOS can say the app cannot be opened or is from an unidentified developer. The README says to install them only from this repository's release page, and only when the checksum matches `SHA256SUMS` when that file is on the release.

Windows, from the README: choose More info, then Run anyway.

macOS, from the README: open System Settings, Privacy and Security, and choose Open Anyway. `docs/signing.md` also says you can right-click (Control-click) the app, choose Open, then Open.

Linux AppImage, from `docs/signing.md`: run `chmod +x` on the file, then run it.

## Web app (any computer or phone with a browser)

Open <https://bowiemoonenttv.github.io/miku-home/> and use the browser's Install or Add to Home Screen control. A mirror is at <https://miku-home.vercel.app/>.

On 8 December 2026 the GitHub Pages copy was serving the current app: the page included the screen reader setting, and `sw.js` used cache name `miku-v0.1.0-6`, the same name as `app/sw.js` on main. The Pages response headers that were checked did not include a Content-Security-Policy header. The page itself carries a Content-Security-Policy meta tag. GitHub Pages ignores `app/vercel.json`.

The same check of the Vercel mirror found the screen reader setting in the page, and an older service worker cache name, `miku-v0.1.0-4`. The response headers that were checked did not include the security headers listed in `app/vercel.json`. The changelog says the mirror has to be redeployed before those headers are used.

The web app works offline after the first load. The microphone works on `https://` or `localhost`. To use the microphone from a phone at home, the README says to serve the app over HTTPS on your own network. One example it gives is `tailscale serve`.

Automated tests for the web app pass in CI. An Orca walkthrough is Not yet verified.

## Android

The Android app is a Capacitor wrapper in `mobile/`. It asks for the microphone. It does not request the INTERNET permission. Backup and device transfer of app data are turned off in the current source, so a saved Home Assistant token is not copied to Google's cloud backup or to a new phone.

Published file, from the v0.1.0-beta release:

- [miku-home-0.1.0-beta.apk](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.0-beta/miku-home-0.1.0-beta.apk)

The v0.1.0-beta release notes say this APK is signed, asks only for the microphone, and was built on the maintainer's machine and uploaded by hand. The README says that APK predates Android speech, the screen reader mode, and the speaking-speed and avatar changes. On that APK, replies are captions. TalkBack can still read them. The current source speaks with Android's own on-device text-to-speech.

No v0.1.1-beta APK was on the release page at the time of writing. The Android workflow keeps its APK as a build artifact. The workflow comment says the release APK is attached by the maintainer. A phone test with TalkBack is Not yet verified.

Install, from the v0.1.0-beta release notes: download the APK, allow the browser to install unknown apps, and open the file. Allow the microphone when asked.

There is also a test prerelease, [v0.1.0-beta-pr5](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta-pr5). Its notes say it is unverified on a real device, and that its version code is still 100, the same as v0.1.0-beta, so it may not install over that APK. Uninstall the existing app first if you need to. It is a test file, not the release to start with.

## Linux Flatpak

Published file, from the v0.1.0-beta release:

- [miku-home-0.1.0-beta.flatpak](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.0-beta/miku-home-0.1.0-beta.flatpak)

It is not on Flathub. The v0.1.0-beta release notes say:

```bash
flatpak install --user miku-home-0.1.0-beta.flatpak
```

That command needs the Flathub remote so the GNOME 51 runtime can be installed. The bundle was built by hand. A test on a real desktop with Orca is Not yet verified.

The current source tells the Flatpak's WebKit not to use a proxy, because the sandbox has no network. The changelog says the older window showed "This call is not available inside the sandbox" instead of the app. Whether the published 0.1.0-beta bundle still shows that message is Not yet verified. No v0.1.1-beta Flatpak file was on the release page at the time of writing. The Flatpak workflow builds and lints a bundle. It does not, in the workflow file, upload that bundle to the release.

## Linux Debian and Ubuntu package

Published file, from the v0.1.0-beta release:

- [miku-home_0.1.0-beta_amd64.deb](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.0-beta/miku-home_0.1.0-beta_amd64.deb)

The release notes say:

```bash
sudo apt install ./miku-home_0.1.0-beta_amd64.deb
```

The package was built by hand. The release notes say the window opened on the build machine. A test with Orca is Not yet verified. The desktop workflow comment says the `.deb` is built locally, and that CI ships an AppImage for Linux. No v0.1.1-beta `.deb` was on the release page.

## Linux AppImage

On the v0.1.1-beta release, at the time of writing:

- [Miku.Home_0.1.1-beta_amd64.AppImage](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.1-beta/Miku.Home_0.1.1-beta_amd64.AppImage) (123,886,072 bytes)

The desktop workflow for tag v0.1.1-beta builds this from that tag. The file is unsigned. A run on a real desktop is Not yet verified. No `SHA256SUMS` file was attached to v0.1.1-beta yet.

An older AppImage is on the [v0.1.0-beta release](https://github.com/BowieMoonenTTV/miku-home/releases/tag/v0.1.0-beta). The README says that file was not built by CI from the v0.1.0-beta tag. It was added by a manual desktop workflow run from `main`.

Make the file executable, then run it:

```bash
chmod +x Miku.Home_0.1.1-beta_amd64.AppImage
./Miku.Home_0.1.1-beta_amd64.AppImage
```

## Windows

On the v0.1.1-beta release, at the time of writing:

- [Miku.Home_0.1.1-beta_x64-setup.exe](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.1-beta/Miku.Home_0.1.1-beta_x64-setup.exe) (45,434,239 bytes)

This is an NSIS installer from the desktop workflow (`--bundles nsis`). It is unsigned. Windows will warn you. A run on a real PC is Not yet verified. No `SHA256SUMS` file was attached to v0.1.1-beta yet.

An older installer, [Miku.Home_0.1.0-beta_x64-setup.exe](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.0-beta/Miku.Home_0.1.0-beta_x64-setup.exe), is on the v0.1.0-beta release. The README says it was not built by CI from that tag, and it has not been run on a real PC.

## macOS

On the v0.1.1-beta release, at the later check on 8 December 2026:

- [Miku.Home_0.1.1-beta_universal.dmg](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.1-beta/Miku.Home_0.1.1-beta_universal.dmg) (91,072,549 bytes), for Intel and Apple silicon
- [Miku.Home_universal.app.tar.gz](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.1-beta/Miku.Home_universal.app.tar.gz) (90,967,304 bytes)

The desktop workflow builds the universal app with `--target universal-apple-darwin`. The files are unsigned. A run on a real Mac is Not yet verified. No `SHA256SUMS` file was attached to v0.1.1-beta at that check.

The README's install note for the older disk image still applies: open System Settings, Privacy and Security, and choose Open Anyway. `docs/signing.md` also says you can right-click (Control-click) the app, choose Open, then Open.

The older disk image is on v0.1.0-beta:

- [Miku.Home_0.1.0-beta_universal.dmg](https://github.com/BowieMoonenTTV/miku-home/releases/download/v0.1.0-beta/Miku.Home_0.1.0-beta_universal.dmg)

The README says that file is unsigned, was not built by CI from the v0.1.0-beta tag, and has not been run on a real Mac. The same release also has `Miku.Home_universal.app.tar.gz`.

## Steam Deck and SteamOS

The README says: switch to Desktop Mode, open the site in a browser and install it, or add the browser as a non-Steam game with the site URL. Orca and braille on SteamOS are not update-safe, because the system image is read-only and is replaced on update. A test on a Steam Deck is Not yet verified.

## Check a download

On v0.1.0-beta and v0.1.0-beta-pr5, compare the file with `SHA256SUMS` on that release page.

On v0.1.1-beta, a `SHA256SUMS` file was not attached at the time of writing. Not yet verified.

## Run it yourself

From the README:

```bash
npm ci
npm start
```

That serves the app at <http://127.0.0.1:8080>. You can also copy the `app/` folder to a static web server that uses HTTPS. See [Building from source](Building-from-Source.md).
