import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import { mkdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { reelstep } from '../dist/reelstep.mjs'
import { readTour } from '../src/model.ts'

const path = 'output/playwright/bridge'
await mkdir(path, { recursive: true })
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({
    offline: true,
    viewport: { width: 1024, height: 768 },
    deviceScaleFactor: 2,
  })
  const page = await ctx.newPage()
  await page.setContent(`<body style="margin:0">
    <div id="private" style="height:100px">Sample email</div>
    <button style="position:absolute;left:456px;top:360px;width:112px;height:48px"
    onclick="this.textContent='Done'">Save</button></body>`)
  const demo = reelstep(page, { title: 'A test with a masked header', mask: [page.locator('#private')] })
  assert.throws(() => demo.toHTML(), /at least/)
  await assert.rejects(
    () => reelstep(page, { title: 'Missing', mask: [page.locator('#missing')] }).step('Check'),
    /mask must match/,
  )
  await demo.click(page.getByRole('button', { name: 'Save' }), 'Save the document')
  assert.equal(await page.locator('button').textContent(), 'Done')
  await demo.step('All set')
  await demo.save(path + '/result.html')
  const source = await readFile(path + '/result.html', 'utf8')
  assert.deepEqual(readTour(source).steps[0].spot, { x: 0.5, y: 0.5 })
  assert.equal(readTour(source).steps.length, 2)
  await page.goto(pathToFileURL(resolve(path + '/result.html')).href)
  const mask = await page.locator('#frame').evaluate(async (el) => {
    await el.decode()
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    ctx.drawImage(el, 0, 0)
    return [...ctx.getImageData(15, 15, 1, 1).data]
  })
  assert.deepEqual(mask, [23, 27, 38, 255])
  await page.locator('#target').click()
  assert.equal(await page.locator('#caption').textContent(), 'All set')
  await page.goto(pathToFileURL(resolve('dist/reelstep.html')).href)
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles(path + '/result.html')
  await page.locator('.frame').waitFor()
  assert.equal(await page.locator('.thumb').count(), 2)
  console.log('Playwright capture, masking, offline playback and editor import passed')
} finally {
  await browser.close()
}
