---
title: Getting started
last_reviewed: 2026-12-18
---

# Getting started

This page describes the first run of the app in `app/index.html` and `app/js/app.js`. The same page is what the website, the desktop window, the Flatpak window, and the Android app show.

## First run

1. Open Miku Home.
2. On the first visit, if you have not saved a screen reader choice, a dialog asks "Do you use a screen reader?". It has three buttons: "Yes, I use a screen reader", "No, I don't use a screen reader", and "Decide later". Yes turns on "Let my screen reader read replies", so only your screen reader speaks replies, and braille still gets every reply. No keeps Miku's voice on. "Decide later", or Escape, saves nothing, and the question is asked again next launch. You can change the answer later in Settings.
3. A page address ending in `?screenreader=1`, for a bookmark or shortcut, starts with the screen reader setting on and skips the question, unless you have already saved a choice. The address never saves anything.

The first-run question is tested automatically. It is Not yet verified with real Orca or braille.

Since v0.2.1-alpha, Miku greets you on launch. The greeting is: "Hi, I'm Miku. Miku Home is your local-only voice assistant. Everything runs on this device with no phoning home. Press Speak or type a message to start, or say "help" to hear what I can do." On the first visit, tapping No on the first-run dialog speaks the welcome aloud, and tapping Yes announces it once through the live region, with no double speech. In screen reader mode, Miku's voice stays off.

After that:

1. The status line starts as "Mode: starting…".
2. When startup finishes, that line names the mode, whether a spoken reply voice was found, and whether listening is available.

With the published `app/js/config.js`, Home Assistant and Ollama addresses are empty. The mode line then starts with "Mode: Standalone."

If the device has no voice marked local, the line includes "Spoken replies: off, no on-device voice found, captions only". If listening cannot start on this page, it includes "Listening: not available here, type instead".

A service worker is registered when the page is not opened from a `file:` address. After the first load, the installed web app can open offline. The speech model is loaded from the same origin the first time you press Speak. The status text says "Loading the on-device speech model, about 40 MB, once." and then "Speech model ready."

## Type a message

The box is labelled "Type a message to Miku". The help under it says: Press Enter to send. Shortcut to jump here: Alt+Shift+T. Try "say hi", "what time is it", or "help".

Press Enter or the Send button. Your line and Miku's reply are added to the Captions list. Each line has a time.

Captions use the names in `app/js/config.js`. The published file sets the user name to Bowie and the assistant name to Miku. A typed "say hi" is captioned, and the reply is "Hi Bowie, it's Miku." The end-to-end test checks that reply.

## Speak

The Speak button's accessible name is Speak. Press it once to start listening and again to stop. Since v0.2.1-alpha, the help text says: Press once to start listening. Miku stops automatically after a short silence pause, or press again to stop early. Shortcut: Alt+Shift+S. If voice input is not available, type below. The silence pause is set in Settings, under "Auto-stop listening after silence". See [[Settings|Settings]].

While listening, the button's pressed state is on. A visible hint says "Listening, press again to stop". That hint is hidden from screen readers. The accessible name stays Speak.

Listening uses the microphone on the device. Audio is not written to disk. It is not sent to a server unless you turn on faster-whisper on your CyberPower PC; then a recording goes only to that server through your Miku Home relay. The bundled model is the Vosk small English model, vosk-model-small-en-us-0.15. With the default 3 second pause, the status line can show "Listening. Press Speak again to stop, or pause for 3 seconds." A gentle local chime plays when listening starts and when it stops. After you stop, or after the silence pause, it can show "Processing what you said…", then "Heard you." or "I didn't hear anything. You can type instead." If listening stopped by itself, the status says "Paused after silence. Processing what you said…".

If this page cannot listen, the status says "Voice input isn't available in this browser or page. Please type instead." and the typing box is focused. The microphone needs a secure page (`https://` or `localhost`). If permission is denied, the status says the microphone permission was denied and asks you to type.

## What standalone mode answers

These replies come from `app/js/replies.js`. Before v0.2.1-alpha, any message containing "today" got today's date, even a weather or news question. That was fixed in v0.2.1-alpha. The tests cover the greeting, an empty message, a time question, and a lights request. The other lines are what that function returns. The time and date use the device's locale.

| You send | Reply |
| --- | --- |
| Nothing | I didn't catch anything. You can type instead. |
| hi, hello, hey, or those words after "say" | Hi Bowie, it's Miku. The names come from config. |
| A message containing "time" | It's, then the local time. |
| A date or day question, such as "what is the date", "what day is it", or just "today" | Today is, then the local date. |
| A weather question, such as "what is the weather today" | I'm running locally on this device with no internet access, so I can't check the live weather. Everything stays offline and private. |
| A news question, such as "what else has happened today and the news" | I'm running locally on this device with no internet access, so I can't check the news. Everything stays offline and private. |
| help, or "what can you do" | In standalone mode I can say hi, tell the time and date, repeat my last reply, and read back what you type. Home Assistant controls come when the home server is online. |
| A message containing light, lights, tv, cast, speaker, or google home | Home controls need Home Assistant, which isn't connected yet. I've noted your request in the captions. |
| A message containing "thank" | You're welcome. |
| Anything else | You said:, then your text, then: I'm in standalone mode, so I can only do simple things for now. |

If you turn on Home Assistant in Settings, what you say or type goes to your own Home Assistant Assist instead. If Home Assistant is off and you turn on "Local AI on the CyberPower PC", Miku asks the local AI model on the CyberPower PC. If the CyberPower PC is asleep, slow, or not set up, Miku says so once and answers on this device. Typing always works. Both are off by default. See [[Local-AI-and-Home-Assistant|Local AI and Home Assistant]]. These paths passed automated tests against mock servers. They are Not yet verified against a real Home Assistant or the real CyberPower PC.

## Captions, repeat, and stop

The Captions section says every spoken reply is written there. Repeat last reply speaks and captions the last reply again. If there is no reply yet, the status says "There's no reply to repeat yet."

Clear captions empties the log and says "Captions cleared." Closing the page also drops the captions. They are not saved.

Escape stops speaking and stops listening.

## Avatar

The avatar is off until you check "Show the animated avatar". It is marked as a visual extra. The text on the page says it adds no information beyond the captions. See [[Settings|Settings]] and [[Accessibility|Accessibility]].
