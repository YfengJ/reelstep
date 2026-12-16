# Keep a guide in sync with a Playwright test

[Back to Reelstep](../README.md) · [Try the generated tutorial](https://yfengj.github.io/reelstep/guide.html)

The [helper](https://github.com/YfengJ/reelstep/releases/latest/download/reelstep.mjs) is one ES module. It uses Node.js and your existing Playwright page. It captures viewport screenshots and hotspot coordinates, so the completed HTML has no dependency on Playwright, your app or your test environment.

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
