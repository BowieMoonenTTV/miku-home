---
title: Troubleshooting and FAQ
last_reviewed: 2026-12-08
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

The v0.1.0-beta Android APK does not speak replies. Current source does, through Android text-to-speech. No v0.1.1-beta APK was published when this page was written. Behaviour of that unpublished APK is Not yet verified.

## I hear the reply twice

The README says that with Miku's voice on, a screen reader that speaks will also say the reply. Turn on "Let my screen reader read replies" so only the screen reader speaks. Captions stay. A test with a real screen reader is Not yet verified.

When you turn that setting off, the status says "Your screen reader will no longer read replies." The code still places the reply in the polite live region. See [Accessibility](Accessibility.md).

## The caption list is empty after I come back

Captions are kept only while the page is open. Clear captions, or closing the page, removes them.

## What can I type?

See the table on [Getting started](Getting-Started.md). In standalone mode the help text suggests "say hi", "what time is it", and "help". Home controls answer that Home Assistant is not connected, unless you have configured it.

## Windows or macOS blocks the installer

That matches the unsigned builds. Use the steps on [Download and install](Download-and-Install.md). Install only from the release page. For v0.1.0-beta, compare the file with `SHA256SUMS`. A `SHA256SUMS` file on v0.1.1-beta was Not yet verified at the time of writing, because it was not attached yet.

## The Flatpak window shows a sandbox error

The changelog says an older Flatpak showed "This call is not available inside the sandbox" instead of the app. Current source sets WebKit to use no proxy. Whether the file on the v0.1.0-beta release still shows the error is Not yet verified. No v0.1.1-beta Flatpak was on the release page.

## The avatar is missing

It is off until you check "Show the animated avatar". If it fails, the page says "The avatar couldn't start on this device. Everything else works; captions are unchanged." Captions do not depend on it.

## How do I save the error log?

Open "Error log (stays on this device)". Use "Copy error log" or "Save error log as a file". Remove anything private before you put it on a GitHub issue. The log is not uploaded for you.

## The public site and the mirror disagree

On 8 December 2026, GitHub Pages was serving service worker `miku-v0.1.0-6`. The Vercel mirror was serving `miku-v0.1.0-4`, and its response did not include the security headers from `app/vercel.json`. Use the GitHub Pages address, or run the app yourself, if you need the copy that matches main. See [Privacy and local only](Privacy-and-Local-Only.md).

## Where do I report a problem?

A bug report: <https://github.com/BowieMoonenTTV/miku-home/issues/new/choose>

The bug form asks what happened, the device and browser, the assistive technology, and an optional error log. The accessibility form asks what is hard to do, and the assistive technology and version.

For a vulnerability, use GitHub's private report on the Security tab. Do not open a public issue for that.
