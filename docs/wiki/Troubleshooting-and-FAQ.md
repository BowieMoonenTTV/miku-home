---
title: Troubleshooting and FAQ
last_reviewed: 2026-12-30
---

# Troubleshooting and FAQ

The answers below are the messages and limits in the source, the README, and the release notes. Where a real device has not been tried, the line says Not yet verified.

## The microphone does nothing

The status can say "Voice input isn't available in this browser or page. Please type instead." Listening requires `getUserMedia`, WebAssembly, `AudioContext`, and a secure context. Use `https://` or `localhost`.

If permission was denied, the status says "Voice input couldn't start (microphone permission was denied). Please type instead."

On Android, the app asks for the microphone when you press Speak. A test of that prompt on a phone is Not yet verified.

## I pressed Speak and it is taking a long time

The first listen loads the on-device model. The status says "Loading the on-device speech model, about 40 MB, once." Later listens reuse it. If a model part is missing, the error is "Speech model part missing:" plus the part name, or "Speech model download incomplete" if the size does not match.

## Miku does not speak

The mode line says "Spoken replies: off, no on-device voice found, captions only" when no local voice exists. Captions still appear.

Check "Speak replies aloud with Miku's voice". If "Let my screen reader read replies" is on, Miku's voice is off on purpose.

The v0.1.0-beta Android APK does not speak replies. The v0.1.1-beta, v0.2.0-alpha, v0.2.1-alpha, and v0.3.0-alpha APKs and current source speak through Android text-to-speech.

On 18 December 2026, BowieMoonen's Android phone test found Miku silent, with "No on-device voice found: captions only". v0.2.1-alpha fixes this: Miku still prefers voices marked local, and falls back to the available voices or the device's default voice when Android reports none as local. Speech also unlocks when you tap the screen, for example No on the first-run dialog, Speak, or Send. The fix has passed automated tests only. A re-test on a real phone is Not yet verified.

## Listening stops by itself

Since v0.2.1-alpha, listening stops after a short silence, 3 seconds by default, and a gentle chime plays. If you need more time between words, choose 4 seconds or "Off (press Speak again to stop)" under "Auto-stop listening after silence" in Settings.

## I asked about the weather today and got the date

That was a bug before v0.2.1-alpha. Since then, weather and news questions that say "today" get an honest offline reply, because Miku Home runs locally with no internet access. Date and day questions still answer with the date.

## The phone does not vibrate

The vibration options from pull request 28 are off by default. They are in the v0.3.0-alpha APK and on the website and staging mirror. They are not in the v0.2.1-alpha APK. The setting help names Android phones as devices that support vibration. If the device cannot vibrate, the page says "This device or browser does not support vibration output; captions and voice still work." Real vibration on a phone is Not yet verified.

If "Let my screen reader read replies" is on, or you answered Yes to the first-run question, Miku's voice is off on purpose.

## I hear the reply twice

The README says that with Miku's voice on, a screen reader that speaks will also say the reply. Turn on "Let my screen reader read replies" so only the screen reader speaks. Captions stay. A test with a real screen reader is Not yet verified.

When you turn that setting off, the status says "Your screen reader will no longer read replies." The code still places the reply in the polite live region. See [[Accessibility|Accessibility]].

## The caption list is empty after I come back

Captions are kept only while the page is open. Clear captions, or closing the page, removes them.

## What can I type?

See the table on [[Getting-Started|Getting started]]. In standalone mode the help text suggests "say hi", "what time is it", and "help". Home controls answer that Home Assistant is not connected, unless you have configured it.

## Windows or macOS blocks the installer

That matches the unsigned builds. Use the steps on [[Download-and-Install|Download and install]]. Install only from the release page, and compare the file with the checksum file on the same release. The newest release, v0.3.0-alpha, includes a checksum file named `SHA256SUMS.txt`, which lists all five download files. v0.2.1-alpha also includes `SHA256SUMS.txt`, and that file lists only the APK. The release page also shows a digest for each file. v0.2.0-alpha includes `SHA256SUMS`.

## The Flatpak window shows a sandbox error

The changelog says an older Flatpak showed "This call is not available inside the sandbox" instead of the app. Current source sets WebKit to use no proxy. The fix is in the v0.1.1-beta and v0.2.0-alpha Flatpaks. Use the newest one. Whether the file on the v0.1.0-beta release still shows the error is Not yet verified.

## The avatar is missing

It is off until you check "Show the animated avatar". If it fails, the page says "The avatar couldn't start on this device. Everything else works; captions are unchanged." Captions do not depend on it.

## How do I save the error log?

Open "Error log (stays on this device)". Use "Copy error log" or "Save error log as a file". Remove anything private before you put it on a GitHub issue. The log is not uploaded for you.

## The public site and the mirror disagree

On 30 December 2026, both GitHub Pages and the Vercel staging mirror served service worker `miku-v0.3.0-1`, the same as main, and the mirror sent its security headers. If an installed copy looks old, close it and open it again while online so it can pick up the new cache. See [[Privacy-and-Local-Only|Privacy and local only]].

## Home Assistant or the local AI does not connect

These are off by default and need your own Miku Home server on your home network or Tailscale. The public website, the staging mirror, the Android app, and the Flatpak cannot reach them. If the local AI status says the CyberPower PC is asleep or not set up, Miku answers on this device instead. If faster-whisper is on and the CyberPower PC is asleep or not set up, Miku says so and listens on this device or asks you to type. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

## The app asks "Do you use a screen reader?" every time

That happens if you chose "Decide later" or pressed Escape, because nothing is saved. Choose Yes or No to save an answer. You can change it later in Settings.

## Where do I report a problem?

A bug report: <https://github.com/BowieMoonenTTV/miku-home/issues/new/choose>

The bug form asks what happened, the device and browser, the assistive technology, and an optional error log. The accessibility form asks what is hard to do, and the assistive technology and version.

For a vulnerability, use GitHub's private report on the Security tab. Do not open a public issue for that.
