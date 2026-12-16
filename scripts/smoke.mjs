// End-to-end round trip against the built *file*, with networking disabled.
// Usage: npm run build && npx playwright install chromium && npm run e2e
import { chromium, webkit, firefox } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import { unzipSync, strFromU8 } from 'fflate'
import { readTour } from '../src/model.ts'

const engine = process.env.BROWSER || 'chromium'
const out = 'output/playwright/' + engine
await mkdir(out, { recursive: true })
const browser = await { chromium, webkit, firefox }[engine].launch()
const ctx = await browser.newContext({
  offline: true,
  viewport: { width: 1366, height: 900 },
  locale: 'en-US',
  acceptDownloads: true,
})
const url = (path) => pathToFileURL(resolve(path)).href
const entry = url('dist/reelstep.html') + '#en'
const errors = []
ctx.on('request', (r) => {
  if (/^https?:/.test(r.url())) errors.push('Network: ' + r.url())
})
ctx.on('page', (p) => {
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.warn('Browser:', msg.text().slice(0, 190))
  })
  p.setDefaultTimeout(12000)
})
const page = await ctx.newPage()
const btn = (name, p = page) => p.getByRole('button', { name, exact: true })
const shot = (name) => page.screenshot({ path: out + '/' + name + '.png' })
const thumbs = page.locator('.thumbs button')
const source = page.locator('input[type=file]').first()
const open = async () => {
  await page.goto(entry)
  await btn('Edit this example').waitFor()
  await page.waitForFunction(() => document.querySelector('.exampleScreen img')?.complete)
}
async function exported(name, filename) {
  await btn('Export').click()
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: new RegExp(name) }).click(),
  ])
  const path = out + '/' + filename
  await d.saveAs(path)
  assert.equal(await d.failure(), null)
  return path
}
async function checkMask(p, selector) {
  const pixel = await p
    .locator(selector)
    .first()
    .evaluate(async (img) => {
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      return [...g.getImageData(c.width * 0.3, c.height * 0.4, 1, 1).data]
    })
  assert.deepEqual(pixel, [23, 27, 38, 255])
}
try {
  await open()
  await shot('home')
  await btn('Pick the twilight palette').click()
  await btn('Switch on the postmark').click()
  await btn('Finish your postcard').click()
  await btn('Replay').click()
  await btn('中文').click()
  await btn('编辑这个示例').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('home-zh')
  await btn('EN').click()
  await btn('Edit this example').click()
  await shot('mobile')
  await page.setViewportSize({ width: 1366, height: 900 })
  await shot('editor')
  await btn('Duplicate step').click()
  assert.equal(await thumbs.count(), 5)
  await btn('Move later').click()
  await btn('Delete step').click()
  assert.equal(await thumbs.count(), 4)
  await btn('Undo').click()
  assert.equal(await thumbs.count(), 5)
  await btn('Redo').click()
  await thumbs.first().click()
  console.log('Example, language and editing passed')
  const samplePath = await exported('Interactive HTML', 'postcard.html')
  const original = readTour(await readFile(samplePath, 'utf8'))
  const gif = await exported('Animated GIF', 'postcard.gif')
  const gifData = await readFile(gif)
  assert.equal(gifData.subarray(0, 6).toString(), 'GIF89a')
  assert.equal(gifData.at(-1), 59)
  const zip = await exported('Markdown guide', 'postcard.zip')
  const files = unzipSync(await readFile(zip))
  assert.equal(Object.keys(files).length, 5)
  assert.ok(strFromU8(files['README.md']).includes('steps/04.png'))
  assert.equal(files['steps/01.png'][0], 137)
  console.log('HTML, GIF and Markdown exported')
  await btn('Redact').click()
  await page.getByRole('checkbox').check()
  const box = await page.locator('.frame').boundingBox()
  await page.mouse.move(box.x + 0.2 * box.width, box.y + 0.25 * box.height)
  await page.mouse.down()
  await page.mouse.move(box.x + 0.5 * box.width, box.y + 0.6 * box.height, { steps: 8 })
  await page.mouse.up()
  assert.equal(await page.locator('.thumb .mask').count(), 4)
  const hostile = '</script><script>window.INJECTED=true</script> & 🐾'
  await page.getByLabel('Step caption').fill(hostile)
  await page.getByLabel('Demo title').fill('Demo "</title>' + hostile)
  await btn('Hotspot').click()
  await page.locator('.frame').click({ position: { x: 80, y: 80 } })
  await btn('Preview').click()
  const preview = page.frameLocator('iframe')
  await preview.locator('#next').click()
  assert.equal(await preview.locator('#count').textContent(), '2 / 4')
  await btn('Close').click()
  const path = await exported('Interactive HTML', 'redacted.html')
  const raw = await readFile(path, 'utf8')
  const clean = readTour(raw)
  assert.ok(original.steps.every((f) => !raw.includes(f.src)))
  assert.equal(clean.steps[0].caption, hostile)
  assert.equal(clean.steps[0].masks.length, 0)
  const viewer = await ctx.newPage()
  await viewer.goto(url(path))
  await viewer.locator('#frame').waitFor()
  await checkMask(viewer, '#frame')
  assert.equal(await viewer.locator('#caption').textContent(), hostile)
  assert.equal(await viewer.evaluate(() => window.INJECTED), undefined)
  await viewer.locator('#target').click()
  assert.equal(await viewer.locator('#count').textContent(), '2 / 4')
  await viewer.keyboard.press('End')
  await btn('Replay ↺', viewer).click()
  assert.equal(await viewer.locator('#count').textContent(), '1 / 4')
  await viewer.emulateMedia({ media: 'print' })
  assert.equal(await viewer.locator('#paper section:visible').count(), 4)
  if (engine === 'chromium') await viewer.pdf({ path: out + '/print.pdf', format: 'A4' })
  await viewer.close()
  await btn('Reelstep').click()
  await source.setInputFiles(path)
  await page.locator('.frame img').waitFor()
  await checkMask(page, '.frame img')
  assert.equal(await page.getByLabel('Step caption').inputValue(), hostile)
  console.log('Offline preview, redaction, escaped input, reimport, print and keyboard passed')
  await btn('Reelstep').click()
  await btn('Discard').click()
  await source.setInputFiles([
    { name: 'fake.html', mimeType: 'text/html', buffer: Buffer.from('<div>no</div>') },
  ])
  await btn('Got it').click()
  await source.setInputFiles([out + '/home.png', out + '/mobile.png'])
  await page.locator('.frame').waitFor()
  assert.equal(await thumbs.count(), 2)
  await thumbs.last().click()
  await shot('portrait')
  await btn('Reelstep').click()
  await btn('Discard').click()
  if (
    await page.evaluate(() => !!document.createElement('video').canPlayType('video/webm; codecs="vp8"'))
  ) {
    await source.setInputFiles('tests/fixtures/steps.webm')
    await page.locator('.frame').waitFor()
    await shot('video')
    assert.equal(await thumbs.count(), 4)
    await btn('Add step').click()
    await btn('Pick a frame from the video').click()
    await page.locator('.scrub input').fill('2.3')
    await btn('Insert after').click()
    await thumbs.nth(4).waitFor()
    await btn('Detect again').click()
    await btn('Fewer').click()
    await btn('Replace steps').click()
    await thumbs.nth(4).waitFor({ state: 'detached' })
    assert.equal(await thumbs.count(), 4)
    await btn('Undo').click()
    assert.equal(await thumbs.count(), 5)
    console.log('WebM extraction, frame insertion and re-detection passed')
  } else console.log('This browser has no VP8 decoder, WebM test skipped')
  assert.deepEqual(errors, [])
  console.log(engine + ' passed. No HTTP requests or JS exceptions.')
} catch (err) {
  await shot('failure').catch(() => {})
  await writeFile(out + '/failure.txt', String(err) + '\n' + errors.join('\n'))
  console.error(errors)
  throw err
} finally {
  await browser.close()
}
