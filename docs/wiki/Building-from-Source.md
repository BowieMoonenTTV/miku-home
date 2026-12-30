---
title: Building from source
last_reviewed: 2026-12-30
---

# Building from source

These are the commands written in the README and the desktop and Android readmes. CI uses Node 22. The comment in `server/server.js` says the local server needs Node 18 or newer. A build on a machine other than the CI images is Not yet verified beyond those files.

## Web app

```bash
npm ci
npm start
```

`npm start` runs `node server/server.js`. The server listens on `127.0.0.1` and port 8080 unless `HOST` or `PORT` is set. It prints `Miku Home on http://127.0.0.1:8080`. It serves the `app/` folder and adds the security headers described in [[Privacy-and-Local-Only|Privacy and local only]]. `GET /healthz` returns `{"ok":true}`.

```bash
npm test
```

runs the checks on [[Tests-and-Status|Tests and status]].

You can also copy the `app/` folder to any static server. The microphone needs HTTPS, except on localhost.

To allow your own Home Assistant or Ollama origin, `docs/addons/README.md` shows this command. Replace the two placeholder addresses with your own HTTPS addresses:

```bash
MIKU_CONNECT="https://ha.<your-tailnet>.ts.net https://ollama.<your-tailnet>.ts.net" node scripts/csp.mjs
```

The command rewrites the Content Security Policy. The recommended way needs no policy change: start the server with `MIKU_HA_URL`, `MIKU_OLLAMA_URL` or `MIKU_WHISPER_URL`, as described on [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]]. `docs/vercel.md` says not to deploy a build that contains your own addresses to the public mirror.

## Android

From `mobile/README.md`. It says the build needs Node 22, JDK 21, and the Android SDK (platform 36, build-tools 36).

```bash
cd mobile
npm ci
npm run android:init
cd android && ./gradlew assembleRelease
```

`android:init` is for the first time. It generates `android/`, which is not committed. Later syncs use `npm run android:sync` from `mobile/`. The version name comes from `mobile/package.json` (`0.3.0-alpha`). The version code is computed. The v0.3.0-alpha release notes give version code 30010. The v0.2.1-alpha release notes give version code 20110. For `0.2.0-alpha` the formula gives 20010, and for `0.1.1-beta` the formula in `mobile/version-code.mjs` and the changelog both give 10130. The unit test checks the formula, including `versionCode("0.1.0-beta") === 10030` and `versionCode("0.3.0-alpha") === 30010`. The first published APK used version code 100 under an older formula.

The APK is signed only when the Android signing secrets exist. Otherwise CI uploads an unsigned APK and the workflow says that file is not installable. See `docs/signing.md` for the secret names. Do not commit a keystore.

The app bundles the web files and the speech model. It requests the microphone and `MODIFY_AUDIO_SETTINGS`. It does not request INTERNET. Since pull request 28, the build also adds the normal VIBRATE permission for the opt-in vibrations. The v0.3.0-alpha APK includes that permission. The v0.2.1-alpha APK came before that change. Backup of app data is off in the current source.

## Desktop (Windows, macOS, Linux)

From `desktop/README.md`. The wrapper is Tauri 2. The product name is Miku Home. The version in `desktop/src-tauri/tauri.conf.json` is `0.3.0-alpha`. The app id is `io.github.bowiemoonenttv.miku-home`.

```bash
cd desktop
npm ci
npx tauri icon ../app/icons/icon-512.png
npx tauri build
```

The icon command is for the first time. Linux needs `libwebkit2gtk-4.1-dev`, `librsvg2-dev`, and `patchelf`.

CI (`.github/workflows/release.yml`) builds three packages: Windows NSIS, macOS universal, and Linux AppImage. The workflow comment says MSI and RPM reject the `-beta` version, so the `.deb` is built locally. Builds are unsigned unless the signing secrets in `docs/signing.md` are set. Those secrets were not applied, according to that file (reviewed 25 October 2026). Whether a certificate has been added since then is Not yet verified.

## Flatpak

The manifest is `packaging/flatpak/io.github.bowiemoonenttv.miku-home.yml`. The runtime is GNOME 51, runtime version 51. The sandbox has PulseAudio and display sockets. It does not have network permission. The launcher serves the bundled `app/` folder on `127.0.0.1` inside the sandbox and shows it in a WebKitGTK window. Microphone permission requests are the only ones the launcher is written to allow.

CI builds this manifest in `.github/workflows/flatpak.yml`. A copy-paste local `flatpak-builder` command is not written in the README. Not yet verified as a single command on this page. The install command for the published bundle is on [[Download-and-Install|Download and install]].

## What CI does not publish by itself

The Android workflow stores the APK as an artifact. Its comment says the maintainer attaches the release APK. The Flatpak workflow, as written, does not upload the bundle to the GitHub release. The v0.1.0-beta APK, Flatpak, and `.deb` were uploaded by hand.
