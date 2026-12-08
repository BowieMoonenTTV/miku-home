---
title: Contributing
last_reviewed: 2026-12-08
---

# Contributing

Miku Home is built for blind and low-vision users and for people with speech differences first. Thanks for helping.

## Before a large change

Open an issue first. Use the templates at <https://github.com/BowieMoonenTTV/miku-home/issues/new/choose>. There is a bug report and an accessibility report.

## What has to pass

```bash
npm ci
npm test
```

`npm test` runs html-validate, the unit tests, the end-to-end test, and pa11y. The end-to-end test fails if the app requests any other origin.

`CONTRIBUTING.md` says every change keeps these rules:

- No request to any other origin from the app. No CDN, analytics, fonts, or remote error reporting.
- Every voice feature has a typed equivalent and a caption.
- Every control has a visible label, a 48 pixel target, and a visible focus outline.
- Respect `prefers-reduced-motion`.
- Vendored code keeps its licence file and is listed in `THIRD_PARTY_NOTICES.md`.
- Do not commit secrets, IP addresses, Tailscale names, tokens, or personal information.

By contributing, you agree your work is MIT licensed. See [[License|License]].

If you can, describe how you tested with a screen reader. `CONTRIBUTING.md` names VoiceOver, TalkBack, NVDA, and Orca.

The pull request template also asks you to confirm the test run, the control rules, captions, the secret check, third-party notices, and which screen reader you used.

## Conduct and security

The project uses Contributor Covenant 2.1. The short local note says: be kind, assume good faith, and remember that accessibility is a core value. Mocking disability, speech, or assistive technology is harassment.

Report conduct problems privately to the maintainer through GitHub. `CODE_OF_CONDUCT.md` points at `SECURITY.md` for private reporting and says reports are kept confidential.

Report vulnerabilities with GitHub's Report a vulnerability button on the Security tab. Do not open a public issue. `SECURITY.md` says the supported line is the latest release only.

## Other ways to help

`SUPPORT.md` says you can report accessibility problems, test with your screen reader, translate, or improve docs. It also says no donation link is active. The app does not ask for money.

## Editing this wiki

The pages live in `docs/wiki/` in the main repository. `.github/workflows/wiki.yml` copies that folder to the GitHub wiki when it changes on `main`. The workflow comment says the wiki has to be created once in the GitHub website, by saving any first page, before that copy can succeed. Edit the files in the repository. A change on the wiki site alone can be overwritten by that action.

Links from one wiki page to another use GitHub's wiki syntax, `[[Page-name|link text]]`. The page name is the file name without `.md`. A normal Markdown link that ends in `.md` works in this repository and fails on the published wiki, because the wiki address has no `.md`.
