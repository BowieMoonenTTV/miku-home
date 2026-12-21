---
title: Accessibility
last_reviewed: 2026-12-20
---

# Accessibility

The README states a target of WCAG 2.2 AA. That target is not a finished certification. Automated checks run on every push. Manual checks with a real screen reader, a phone, and a braille display are Not yet verified.

Please [open an accessibility issue](https://github.com/BowieMoonenTTV/miku-home/issues/new/choose) if something is hard to use.

## What the page provides

The source and styles do these things:

- A skip link, "Skip to the conversation", is the first stop when you press Tab. The end-to-end test checks that.
- A visible focus outline, 4 pixels, on `:focus-visible`.
- Under forced colours, Speak and other buttons keep a 2 pixel border in the ButtonText colour.
- Buttons, the text field, the voice list, the speed slider, checkboxes' labels, and disclosure summaries have a minimum size of 48 by 48 pixels. The Speak button is wider: it spans the row and its minimum height is 6rem. The end-to-end test checks that Speak is at least 48 by 48 pixels.
- The page follows the device colour scheme, dark or light.
- The font list is the system font, and it names Atkinson Hyperlegible if that font is already installed. The app does not ship or download a font file.
- Captions stay in a list that is not a live region. Each reply is also placed, once, in a visually hidden element with `role="status"` and `aria-live="polite"`. The announcement is "Miku: " plus the reply.
- Status text uses `role="status"`.
- The Speak button's name stays Speak. Listening is exposed with `aria-pressed`.
- `prefers-reduced-motion` turns off CSS animation. The avatar, if you turn it on, holds still poses instead of moving. The README says nothing flashes.
- The in-page text says every voice action has a typed equivalent.

## First-run question

On the first visit with no saved choice, a modal dialog asks "Do you use a screen reader?". It is labelled and described, focus moves into it and returns after it closes, and the page behind it cannot take focus. The question is announced through the live region, not by Miku's voice. The buttons are "Yes, I use a screen reader", "No, I don't use a screen reader", and "Decide later". Decide later does the same as Escape: nothing is saved and the question comes back next launch. A page address ending in `?screenreader=1` skips the question and starts with the screen reader setting on, unless a choice is already saved.

This is tested automatically. A walkthrough with real Orca, TalkBack, VoiceOver, or braille is Not yet verified.

## Screen readers

The setting is labelled "Let my screen reader read replies". The help under it says it turns off Miku's own voice so only the screen reader speaks replies, with no double speech. It also says every reply is always sent to the screen reader and braille display once, even with Miku's voice on, and that captions stay visible either way.

The README names Orca, NVDA, VoiceOver, and TalkBack as examples of screen readers this setting is for. The app does not contain a separate driver for any of those products. It uses the live region, labels, and button names above.

When the setting is on, the app stops Miku's voice, unchecks "Speak replies aloud with Miku's voice", and the status says "Your screen reader will read replies. Miku's voice is off." The end-to-end test checks that Miku's voice stays silent and that the reply still appears in the live region and in the captions. The setting is saved and is still on after a reload.

When the setting is turned off, the status says "Your screen reader will no longer read replies." The code still puts every reply in the live region once. With Miku's voice on, a screen reader that speaks can say the reply as well. The README says to turn the setting on to hear the reply only once. Whether a real screen reader speaks in either state is Not yet verified.

Turning "Speak replies aloud with Miku's voice" back on clears the screen reader setting. The end-to-end test checks that.

### Orca

Orca is the Linux example in the README. A full keyboard and screen reader walkthrough is pending. Not yet verified.

The README says Orca and braille on SteamOS are not update-safe, because the system image is read-only and is replaced on update.

### NVDA

NVDA is named in the README and in `CONTRIBUTING.md` as a screen reader you can report. There is no NVDA-specific code. A walkthrough with NVDA is Not yet verified.

### TalkBack

TalkBack is the Android example. The README and the v0.1.0-beta release notes say the APK has not been tested on a phone or with TalkBack. Not yet verified.

The v0.1.0-beta APK does not speak replies itself, because that build predates Android text-to-speech. Captions are still in the live region. Current source, including the v0.2.0-alpha and v0.2.1-alpha releases, speaks through Android's on-device text-to-speech at the saved speed. The end-to-end test checks that path with a fake Android bridge, not on a phone. BowieMoonen's Android phone test on 18 December 2026 found Miku silent, with "No on-device voice found: captions only". v0.2.1-alpha fixes that by falling back to the available voices or the device's default voice when Android reports no local voice. The v0.2.1-alpha APK is the newest on the release page. The fix has passed automated tests only; a re-test on a phone is Not yet verified.

### VoiceOver

VoiceOver is named for iOS in the README. The roadmap's v0.1 accessibility gate includes a VoiceOver walkthrough on an iPhone. That walkthrough is pending. Not yet verified. This repository has no iOS app. The v0.1.0-beta release notes say to open the website on a phone and choose Install or Add to Home Screen. A check of that path on an iPhone is Not yet verified.

### Braille displays

The app does not talk to a braille display directly. The code comment says a braille display only gets what the screen reader is given, so every reply is put in the live region once, whether or not Miku's voice is speaking. The end-to-end test checks that the reply is written to that region once when Miku's voice is on, once in screen reader mode, once when the voice errors, and once on the fake Android path.

A test with a real braille display is Not yet verified. The changelog calls the missing announcement "BUG-01" and says the current source sends the reply anyway.

One sentence in the README feature list still says replies are announced to screen readers only when Miku's voice is not speaking. The setting help, the later README paragraph, the changelog, and `app/js/app.js` say the reply is announced once even when the voice is on. The code is the one to trust.

## Keyboard

These shortcuts are in the page and in `app/js/app.js`. Alt+Shift+T is checked by the end-to-end test. The others are implemented in the same listener. A full keyboard-only walkthrough with a screen reader is Not yet verified.

| Shortcut | Action |
| --- | --- |
| Tab | Moves through the page. The skip link is first. |
| Alt+Shift+S | Start or stop listening. |
| Alt+Shift+T | Move to the typing box. |
| Alt+Shift+L | Move to the Captions heading. |
| Alt+Shift+R | Repeat the last reply. |
| Escape | Stop listening and stop speaking. |
| Enter | Send the typing box. |
| Space | Toggle the focused checkbox, including the screen reader setting. The end-to-end test checks that checkbox. |

The speaking-speed slider can be changed from the keyboard. The end-to-end test moves it with the Right arrow and checks that the shown speed becomes "1.3 times" after three steps from the default.

## Home Assistant and local AI messages

When Home Assistant, the local AI (Ollama), faster-whisper speech recognition, or Wake-on-LAN on the CyberPower PC is on, every result and error is written in the captions and sent once to the screen reader and braille display. Waiting, waking, asleep, slow, timeout, and fallback states for the CyberPower PC are announced once each, not repeated. Wake-on-LAN also works by typing "wake the cyberpower pc" when its opt-in setting is on. If the CyberPower PC cannot answer, Miku says why and answers on this device. In screen reader mode, Miku's voice and the Piper voice stay silent. Typing always works. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]].

These messages are tested automatically against mock servers. They are Not yet verified with a real screen reader, braille display, Home Assistant, or CyberPower PC.

## Launch greeting and hands-free listening

Since v0.2.1-alpha, Miku greets you on launch and says everything runs locally on this device. On the first visit, answering Yes to the screen reader question announces the greeting once through the live region, and answering No speaks it aloud. Listening can stop by itself after a silence pause, so you do not have to find the Stop button. The pause is 3 seconds by default and can be changed in Settings. Gentle local chimes mark the start and stop of listening. See [[Settings|Settings]].

These changes came from BowieMoonen's Android phone test on 18 December 2026. They have passed automated tests only. A re-test with a real phone, Orca, TalkBack, or braille is Not yet verified.

## Vibration, visual alerts, and switch access

Pull request 28, merged on 18 December 2026 and live on the website and staging mirror, adds optional accessibility features. All are off by default and stay on this device. None of them is in a released download yet.

- **Morse code vibration replies.** Replies also vibrate in International Morse code, at Slow, Medium, or Fast speed, with Test and Stop buttons.
- **Haptic status alerts.** Different short vibrations for listening started, reply ready, and error or attention.
- **Visual reply alert.** A calm, high-contrast "New reply" banner that never blinks or strobes, including with reduced motion. It is a visual alert only and does not recognise sign language.
- **ALS & Switch Access Helper.** Nine built-in quick phrases and custom phrases saved on the device, single-switch auto-scan, eye-gaze dwell click, a tremor guard for accidental repeat taps, and extra-spaced large buttons. Nothing in the helper closes or expires on a timer.
- The caption list can now be reached with the keyboard when it scrolls.

The Android build on main adds the normal VIBRATE permission so the vibrations can work in the Android app. INTERNET stays removed.

These features passed unit, end-to-end with axe, and pa11y automated tests. They are Not yet verified with real Android vibration, a real switch, a real eye tracker, Orca, TalkBack, or braille.

## Speech-impediment confirm-and-retry and faster-whisper

Pull request 31, merged on 20 December 2026 and live on the website and staging mirror (not yet in a released download), adds two optional speech features, both off by default:

- **Confirm what Miku heard before sending.** After speech recognition, Miku pauses, captions and announces what she heard, and waits with large Send, Edit, Try again, and Cancel buttons and no timeout. Typing is unchanged.
- **Local speech recognition on the CyberPower PC (faster-whisper).** When turned on and started with `MIKU_WHISPER_URL` on the local server, audio goes only to your own CyberPower PC with no stored or logged audio or transcripts. If the CyberPower PC is asleep, slow, or not set up, Miku says so once and falls back to on-device speech recognition or typing. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]] and [[Settings|Settings]].

These features passed automated unit, end-to-end with axe, and pa11y tests against a mock faster-whisper server. They are Not yet verified on the real CyberPower PC, with Orca or braille, or with Bowie's own speech.

## Reduced motion and the avatar

The avatar checkbox is off unless you turn it on. The stage is `aria-hidden`. Its state is also written as plain text, such as "Avatar: resting.", "Avatar: listening.", "Avatar: thinking.", and "Avatar: talking." That text is not a live region.

With reduced motion, the end-to-end test checks that the avatar can stay on, that idle frames stop, and that a speaking state is still shown. `docs/avatar.md` says reduced motion holds still poses, with no blinking, waving, or swaying, and that nothing flashes. On Android, that document maps reduced motion to Settings, Accessibility, Remove animations.

## Automated checks

`npm test` runs html-validate, unit tests, end-to-end scripts, and pa11y. The end-to-end scripts run axe-core for WCAG 2.2 AA and best practice, and fail if the page requests another origin. They include mock servers for Home Assistant, Ollama, faster-whisper, and Wake-on-LAN. pa11y runs HTML_CodeSniffer and axe at WCAG2AA on the main page, the privacy page, and the status page.

Inside the app, "Run accessibility check on this page" loads the vendored axe-core and reports either "No automatic accessibility issues found" plus a pass count, or a count of issue types and their ids. That button runs on your device.

On 20 December 2026, the Accessibility and privacy tests workflow on main commit `68b2e59` (the merge of pull request 32) finished with success. That run covered v0.2.1-alpha and pull requests 28, 31, and 32. Automated checks cannot prove accessibility. See [[Tests-and-Status|Tests and status]].
