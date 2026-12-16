# Contributing to Reelstep

Small, focused fixes and reproducible bug reports are welcome in English or Chinese.

## Local checks

Use Node.js 22.13+ and npm. From a clean checkout run the following commands.

```sh
npm ci
npx playwright install chromium --only-shell
npm test
npm run build
npm run e2e
npm run quality
npm run bridge
npm run trace
npm run guide
```

- `npm test` checks scene grouping, geometry, ordering and HTML data boundaries.
- `npm run e2e` opens the built single file with HTTP disabled, exercises both editors and all export formats, checks pixels after masking and re-import, and tests the included WebM fixture. To check other engines, install them with `npx playwright install firefox webkit` and set `BROWSER=firefox` or `BROWSER=webkit` before the command.
- `npm run quality` starts a local preview, runs axe, checks ten viewport sizes and sends a synthetic canvas stream through MediaRecorder. It never captures your real desktop.
- `npm run bridge` tests the Playwright helper at a 2× device scale. `npm run guide` rebuilds the interactive tutorials using the helper.
- `npm run trace` records two Playwright traces, imports them offline, swaps a nearby frame and checks what gets exported.
- `npm run artwork` refreshes the social card, README screenshot and GIF. Only run it for changes that should update that artwork. Rebuild afterwards to copy the new public image into the site.

Use `npm run dev` for normal development. Run `npx prettier --write src tests scripts examples` before submitting. The development server uses a local guide anchor. The built site uses the generated HTML tutorials.

## Where to start

| File | Responsibility |
| --- | --- |
| [scenes.ts](src/scenes.ts) | RGB change scores, scene cuts and conservative hotspot suggestions |
| [media.ts](src/media.ts) | Video sampling, browser recording, screenshot import and baking masks |
| [model.ts](src/model.ts) | Portable format validation and geometry |
| [trace.ts](src/trace.ts) | Select recorded clicks and nearby JPEG frames from trace archives |
| [editor.tsx](src/editor.tsx) | History, navigation, captions and export controls |
| [export.ts](src/export.ts) | GIF and Markdown output |
| [html.ts](src/html.ts), [player.js](src/player.js) | Standalone HTML and keyboard-accessible playback |
| [playwright.ts](src/playwright.ts) | Node helper that uses the same HTML writer |

Keep user data in the browser, avoid external asset or telemetry requests, and keep existing exported files readable. When changing the detector, add a small deterministic fixture or unit test. Check the short desktop and phone layouts and both languages. Use synthetic screenshots in reports and pull requests.

For issues involving private data, please omit the material from the public report. Explain what went wrong using a minimal example with made-up content.
