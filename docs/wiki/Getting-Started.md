---
title: Getting started
last_reviewed: 2026-12-08
---

# Getting started

This page describes the first run of the app in `app/index.html` and `app/js/app.js`. The same page is what the website, the desktop window, the Flatpak window, and the Android app show.

## First run

1. Open Miku Home.
2. The status line starts as "Mode: starting…".
3. When startup finishes, that line names the mode, whether a spoken reply voice was found, and whether listening is available.

With the published `app/js/config.js`, Home Assistant and Ollama addresses are empty. The mode line then starts with "Mode: Standalone."

If the device has no voice marked local, the line includes "Spoken replies: off, no on-device voice found, captions only". If listening cannot start on this page, it includes "Listening: not available here, type instead".

A service worker is registered when the page is not opened from a `file:` address. After the first load, the installed web app can open offline. The speech model is loaded from the same origin the first time you press Speak. The status text says "Loading the on-device speech model, about 40 MB, once." and then "Speech model ready."

## Type a message

The box is labelled "Type a message to Miku". The help under it says: Press Enter to send. Shortcut to jump here: Alt+Shift+T. Try "say hi", "what time is it", or "help".

Press Enter or the Send button. Your line and Miku's reply are added to the Captions list. Each line has a time.

Captions use the names in `app/js/config.js`. The published file sets the user name to Bowie and the assistant name to Miku. A typed "say hi" is captioned, and the reply is "Hi Bowie, it's Miku." The end-to-end test checks that reply.

## Speak

The Speak button's accessible name is Speak. Press it once to start listening and again to stop. The help text says: Press once to start listening and again to stop. Shortcut: Alt+Shift+S. If voice input is not available, type below.

While listening, the button's pressed state is on. A visible hint says "Listening, press again to stop". That hint is hidden from screen readers. The accessible name stays Speak.

Listening uses the microphone on the device. Audio is not written to disk and is not sent to a server. The bundled model is the Vosk small English model, vosk-model-small-en-us-0.15. The status line can show "Listening. Press Speak again when you're done." After you stop, it can show "Processing what you said…", then "Heard you." or "I didn't hear anything. You can type instead."

If this page cannot listen, the status says "Voice input isn't available in this browser or page. Please type instead." and the typing box is focused. The microphone needs a secure page (`https://` or `localhost`). If permission is denied, the status says the microphone permission was denied and asks you to type.

## What standalone mode answers

These replies come from `app/js/replies.js`. The tests cover the greeting, an empty message, a time question, and a lights request. The other lines are what that function returns. The time and date use the device's locale.

| You send | Reply |
| --- | --- |
| Nothing | I didn't catch anything. You can type instead. |
| hi, hello, hey, or those words after "say" | Hi Bowie, it's Miku. The names come from config. |
| A message containing "time" | It's, then the local time. |
| A message containing "date", "day", or "today" | Today is, then the local date. |
| help, or "what can you do" | In standalone mode I can say hi, tell the time and date, repeat my last reply, and read back what you type. Home Assistant controls come when the home server is online. |
| A message containing light, lights, tv, cast, speaker, or google home | Home controls need Home Assistant, which isn't connected yet. I've noted your request in the captions. |
| A message containing "thank" | You're welcome. |
| Anything else | You said:, then your text, then: I'm in standalone mode, so I can only do simple things for now. |

If a Home Assistant URL and a saved token are both set, the app sends the text to Home Assistant's conversation API instead. If only an Ollama URL is set, the app sends the text to that server's `/api/generate` endpoint. Those paths are Not yet verified against a real Home Assistant or Ollama server. The test suite does not run them.

## Captions, repeat, and stop

The Captions section says every spoken reply is written there. Repeat last reply speaks and captions the last reply again. If there is no reply yet, the status says "There's no reply to repeat yet."

Clear captions empties the log and says "Captions cleared." Closing the page also drops the captions. They are not saved.

Escape stops speaking and stops listening.

## Avatar

The avatar is off until you check "Show the animated avatar". It is marked as a visual extra. The text on the page says it adds no information beyond the captions. See [Settings](Settings.md) and [Accessibility](Accessibility.md).
