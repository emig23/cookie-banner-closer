# Cookie Banner Closer

[![CI](https://github.com/emig23/cookie-banner-closer/actions/workflows/ci.yml/badge.svg)](https://github.com/emig23/cookie-banner-closer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Chrome extension that automatically rejects cookie consent banners. When a site gives no way to reject, it hides the banner instead. It never clicks "Accept".

## Features

- **Rejects by default.** Clicks "Reject all" or "Necessary only" when there is no reject button.
- **Never accepts.** Accept-style buttons are used only to recognize a banner, never clicked.
- **Hides notice-only popups** that have no reject option, and unlocks scrolling if the popup froze the page. This can be turned off.
- **Catches late banners** that appear seconds after the page loads.
- **Works inside iframes**, for platforms like Sourcepoint that load their banner from another site.
- **Avoids "consent or pay" walls.** A reject button that leads to a subscription is never clicked.
- **Popup** with the current page's status, totals, an on/off switch, a per-site skip list and light or dark theme.
- **Toolbar badge** on tabs where a banner was handled.

## Supported consent platforms

Known platforms are matched by their own element IDs and classes, which stay the same on every site that uses them:

| Platform         | Notes                                                  |
| ---------------- | ------------------------------------------------------ |
| OneTrust         |                                                        |
| Cookiebot        |                                                        |
| Didomi           |                                                        |
| Quantcast Choice |                                                        |
| TrustArc         | Top-page banner                                        |
| Usercentrics     | Both versions, including banners inside a shadow root  |
| Sourcepoint      | Rejects inside its iframe, hides the popup in the page |
| Osano            |                                                        |

Banners from other platforms are found by a text fallback that looks for buttons such as "Reject all", "Decline" or "Only necessary", but only inside an overlay that mentions cookies or consent. Only english is supported today; other languages can be added as phrase files.

## Privacy

- **No network requests.** The extension never sends data anywhere.
- **No browsing history.** It stores only your settings, two totals (rejected and hidden) and the result for each open tab, which Chrome clears when the browser closes.
- **The only websites stored** are ones you add to the skip list yourself.

See the full [privacy policy](PRIVACY.md).

### Permissions

| Permission                              | Why it is needed                                                                               |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Access to all websites (content script) | Banners can appear on any site, so the script that finds and closes them has to run everywhere |
| `storage`                               | Saves settings and totals                                                                      |
| `activeTab`                             | Lets the popup show the current site's name, only when you open it                             |

## Install

### From source

Requires [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/emig23/cookie-banner-closer.git
cd cookie-banner-closer
npm install
npm run build
```

Then in Chrome:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `.output/chrome-mv3` folder.

## Development

```sh
npm run dev
```

This opens a separate Chrome window with the extension loaded and reloads it when you save a file.

| Script             | What it does                                    |
| ------------------ | ----------------------------------------------- |
| `npm run dev`      | Development build with live reload              |
| `npm run build`    | Production build in `.output/chrome-mv3`        |
| `npm run zip`      | Zipped build for the Chrome Web Store           |
| `npm run check`    | Type check, lint, format check and unit tests   |
| `npm test`         | Unit tests only                                 |
| `npm run test:e2e` | Builds the extension and runs the browser tests |
| `npm run format`   | Formats all files with Prettier                 |

### Tests

- **Unit tests** ([Vitest](https://vitest.dev) with jsdom) cover detection, actions, the page watcher, storage, messaging, the background worker, the content script and the popup.
- **Browser tests** ([Playwright](https://playwright.dev)) load the built extension in Chromium and check real behavior on test pages: rejecting, hiding, late banners, the Sourcepoint iframe, the skip list, counts, the badge and the popup.

Before running browser tests the first time, install Playwright's Chromium:

```sh
npx playwright install chromium
```

The test pages in `tests/fixtures` are simplified copies of each platform's banner and can also be opened in a normal browser.

GitHub Actions runs every check and both test suites on each push and pull request.

## Project structure

```
entrypoints/
  background.ts       counts banners and sets the toolbar badge
  content.ts          runs on each page: watch, detect, act, report
  popup/              popup page (HTML, CSS, TypeScript)
src/
  detector.ts         finds banners: platform rules, then text fallback
  actions.ts          clicks reject or necessary-only, or hides the banner
  observer.ts         re-checks the page when it changes, with a time limit
  dom.ts              visibility checks and shadow DOM search
  storage.ts          settings, totals and per-tab results
  messages.ts         typed messages from pages to the background
  badge.ts            badge logic
  popup.ts            popup logic
  rules/
    cmp-rules.ts      consent platform selectors
    phrases/en.ts     English button phrases
tests/
  unit/               Vitest tests
  e2e/                Playwright tests
  fixtures/           test pages
assets/               icon source files (SVG)
public/icon/          icon PNGs
```

## Credits

- Built with [WXT](https://wxt.dev).
- Consent platform selectors were checked against [DuckDuckGo's autoconsent](https://github.com/duckduckgo/autoconsent) rules (MPL-2.0). No code was copied.

## License

[MIT](LICENSE)
