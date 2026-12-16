# Keep a guide in sync with a Playwright test

[Back to Reelstep](../README.md) · [Try the generated tutorial](https://yfengj.github.io/reelstep/guide.html)

The [helper](https://github.com/YfengJ/reelstep/releases/latest/download/reelstep.mjs) is one ES module. It uses Node.js and your existing Playwright page. It captures viewport screenshots and hotspot coordinates, so the completed HTML has no dependency on Playwright, your app or your test environment.

## Start from a trace.zip

Already have a Playwright trace with screenshots enabled? Drop it into the [editor](https://yfengj.github.io/reelstep/). No script changes are needed. To record one from a Playwright Library script, wrap the interactions on a fresh browser context.

```js
await context.tracing.start({ screenshots: true, snapshots: false })
// Run your existing single-page interactions here.
await context.tracing.stop({ path: 'trace.zip' })
```

Reelstep pairs successful pointer actions with the most recent screencast frames. Fast actions can get ahead of the images. Use **Nearby frames** to pick a different shot without losing the dot or caption. The last available screenshot may appear as a final step. The detector ignores typing and assertions. Captions start blank.

Use a single page, one browser context and up to 60 captured clicks. The archive limit is 64 MiB, with 24 MiB for event data and 48 MiB for selected and nearby images. The importer is tested against Playwright 1.66 traces. The internal trace format can change. Use the helper below if you need exact capture timing.

Only import traces you trust. A trace can contain private metadata and images. The importer does not include source archives, network logs, selectors, input values or DOM snapshots in the exported data. **Anything visible in a screenshot remains visible** unless you redact it. Review every step before sharing.

## Run a complete example

Save `reelstep.mjs` and the following `demo.mjs` next to each other in a project that has Playwright installed. Run `node demo.mjs` and open `colors.html`.

```js
import { chromium } from 'playwright'
import { reelstep } from './reelstep.mjs'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  await page.setContent(`
    <style>
      body { padding: 10%; background: #f9f8f3; font: 28px sans-serif }
      button { font: inherit; padding: 16px; border-radius: 8px }
      address { width: fit-content }
    </style>
    <address>demo@example.com</address>
    <h1>Choose a theme</h1>
    <button onclick="document.body.style.background='#afdbff'">Sky</button>
  `)
  const guide = reelstep(page, {
    title: 'Switch themes',
    mask: [page.locator('address')],
  })
  await guide.click(page.getByRole('button', { name: 'Sky' }), 'Choose Sky')
  await guide.step('Your background is now blue')
  await guide.save('colors.html')
} finally {
  await browser.close()
}
```

For an end-to-end example against a real interface, see [how Reelstep documents itself](../examples/walkthrough.mjs).

## API

| Call | Behavior |
| --- | --- |
| `reelstep(page, { title, lang, mask })` | Start a guide. Title is required. Optional `lang` is `en` or `zh`. `mask` is an array of Playwright locators. |
| `await guide.step(caption, locator?)` | Scroll an optional target into view, capture the viewport and put the dot at the center of its bounding box. |
| `await guide.click(locator, caption)` | Capture the step, then perform a normal Playwright click. Drop the new step if the click fails. |
| `guide.toHTML()` | Return a complete HTML string, suitable for a test attachment. |
| `await guide.save(path)` | Write the file. The parent folder must exist. |

Wait for the next state to settle before capturing it. The helper doesn't infer that a request has finished. For an existing interaction like a form fill, use `step` before it and leave the original test action in place.

The helper accepts up to 60 steps, 120 characters per title, 240 per caption, a viewport of at most 2,560 CSS pixels on either side, and a 96 MiB HTML output. It captures the viewport at CSS pixel scale.

## CI handoff

Inside a Playwright Test case, attach the guide to the test report.

```js
await testInfo.attach('Walkthrough', {
  body: Buffer.from(guide.toHTML()),
  contentType: 'text/html',
})
```

Use synthetic data. Every mask locator must match an element at capture time. A selector can still match the wrong element or move during an animation. Review the output before sharing and keep internal artifacts private. The Node helper controls the actual test page, so use the same test accounts and environments you would normally use for that scenario.
