---
title: License
last_reviewed: 2026-12-08
---

# License

Miku Home is released under the MIT License.

Copyright (c) 2026 BowieMoonen and Miku Home contributors.

The MIT License lets people use, copy, modify, merge, publish, distribute, sublicense, and sell copies of the software. Copies and substantial portions must keep the copyright notice and the permission notice. The software is provided as is, without warranty. The full text is in [LICENSE](https://github.com/BowieMoonenTTV/miku-home/blob/main/LICENSE) in the repository. That file is the licence to follow.

`package.json` names the author as BowieMoonen and the license as MIT.

## Third-party code

`THIRD_PARTY_NOTICES.md` lists code shipped in `app/vendor/` and `app/models/`. Licences were checked on 25 October 2026. Each folder keeps its own licence file.

| Component | Version | Licence |
| --- | --- | --- |
| three.js | 0.186.1 | MIT |
| @pixiv/three-vrm | 3.5.5 | MIT |
| TalkingHead, lipsync-en.mjs only | commit 46b32ee | MIT |
| home-assistant-js-websocket | 9.7.1 | Apache-2.0 |
| axe-core | 4.14.0 | MPL-2.0 |
| vosk-browser | 0.0.8 | Apache-2.0 |
| vosk-model-small-en-us-0.15 | 0.15 | Apache-2.0 |

axe-core is used unmodified. It runs when you press "Run accessibility check on this page", and in the tests. Its source is linked from `THIRD_PARTY_NOTICES.md`.

The Android app is built with Capacitor (MIT, Ionic) and `@capacitor-community/text-to-speech` 8.0.2 (MIT). Those packages are installed from npm at build time. They are not copied into `app/vendor/`.

The full table, with authors and source links, is in [THIRD_PARTY_NOTICES.md](https://github.com/BowieMoonenTTV/miku-home/blob/main/THIRD_PARTY_NOTICES.md).

## Hatsune Miku

Hatsune Miku is a character of Crypton Future Media. The README says this project is fan-made, is not affiliated, and ships no Miku model. `THIRD_PARTY_NOTICES.md` says to put your own VRM at `app/avatars/miku.vrm` only if its licence allows it, and to keep it out of git.
