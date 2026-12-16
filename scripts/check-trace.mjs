import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readTour } from '../src/model.ts'
import { traceShots } from '../src/trace.ts'
const out = 'output/playwright/trace'
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
try {
  for (const snapshots of [false, true]) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
      offline: true,
      locale: 'en-US',
    })
    const page = await ctx.newPage()
    const entry = pathToFileURL(resolve('dist/reelstep.html')).href + '#en'
    const zip = out + '/private-' + snapshots + '.zip'
    const button = (name) => page.getByRole('button', { name, exact: true })
    page.setDefaultTimeout(12000)
    await ctx.tracing.start({ screenshots: true, snapshots })
    await page.goto(entry)
    await page.locator('.exampleScreen img').evaluate((el) => el.decode())
    await page.evaluate(() => console.log('PRIVATE_LOG_VALUE'))
    for (const label of [
      'Pick the twilight palette',
      'Switch on the postmark',
      'Finish your postcard',
      'Replay',
    ]) {
      await button(label).click()
      await page.locator('.exampleScreen img').evaluate((el) => el.decode())
      await page.screenshot()
    }
    await ctx.tracing.stop({ path: zip })
    const frames = traceShots(await readFile(zip))
    const clicks = frames.filter((f) => !!f.spot)
    assert.equal(clicks.length, 4)
    await page.locator('input[type=file]').first().setInputFiles(zip)
    await button('Review steps').click()
    assert.equal(await page.locator('.thumb i').count(), 4)
    const caption = page.getByLabel('Step caption')
    assert.equal(await caption.inputValue(), '')
    await caption.fill('Example caption')
    await button('Nearby frames').click()
    const alternative = page.locator('.alternatives button[aria-pressed=false]').last()
    await alternative.click()
    await button('Replace frame').click()
    await page.locator('dialog').waitFor({ state: 'hidden' })
    assert.equal(await caption.inputValue(), 'Example caption')
    await page.screenshot({ path: out + '/imported.png' })
    await button('Export').click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Interactive HTML/ }).click(),
    ])
    const result = out + '/imported-' + snapshots + '.html'
    await download.saveAs(result)
    const raw = await readFile(result, 'utf8')
    assert.ok(
      !raw.includes('PRIVATE_LOG_VALUE') && !raw.includes('internal:role=') && !raw.includes('file:///'),
    )
    assert.ok(!raw.includes('"trace":'))
    assert.ok(frames.every((f) => !raw.includes(Buffer.from(f.data).toString('base64'))))
    const imported = readTour(raw)
    assert.deepEqual(imported.steps[0].spot, clicks[0].spot)
    assert.equal(imported.title, 'Playwright')
    assert.equal(imported.steps[0].caption, 'Example caption')
    assert.ok(imported.steps.slice(1).every((s) => !s.caption))
    console.log('trace.zip → editor → HTML passed with snapshots=' + snapshots)
    await ctx.close()
  }
} finally {
  await browser.close()
}
