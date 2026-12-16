// Check the deployed layout and capture path with a synthetic stream.
// Neither an OS picker nor the user's real screen is involved.
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { preview } from 'vite'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const server = await preview({ preview: { port: 5403, host: '127.0.0.1' }, logLevel: 'error' })
const url = server.resolvedUrls.local[0]
const dir = 'output/playwright/quality'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch()
const ctx = await browser.newContext({ locale: 'en-US' })
const page = await ctx.newPage()
const problems = []
page.on('pageerror', (e) => problems.push(e.message))
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) problems.push('Unexpected request')
})
page.setDefaultTimeout(15000)
const button = (name) => page.getByRole('button', { name, exact: true })
async function audit(view) {
  const a = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  for (const v of a.violations) {
    problems.push([view, v.id, v.nodes[0].target, v.nodes[0].failureSummary])
  }
}
async function responsive(view) {
  for (const [width, height] of [
    [320, 640],
    [375, 800],
    [450, 930],
    [680, 800],
    [820, 900],
    [912, 768],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1000],
  ]) {
    await page.setViewportSize({ width, height })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
    if (overflow) problems.push([view, width, 'horizontal overflow'])
    if (view === 'editor') {
      const box = await page.locator('.frame').boundingBox()
      if (!box || box.width < 200 || box.x < 0 || box.x + box.width > width)
        problems.push([view, width, box])
    }
  }
}
try {
  await page.goto(url + '#en')
  await page.waitForFunction(() => document.querySelector('.exampleScreen img')?.complete)
  await audit('Home')
  await responsive('home')
  await button('Edit this example').click()
  await audit('Editor')
  await responsive('editor')
  await button('Export').click()
  await audit('Export')
  await page.keyboard.press('Escape')
  await button('Reelstep').click()
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 450
    const g = canvas.getContext('2d')
    let frame = 0
    const timer = setInterval(() => {
      g.fillStyle = frame < 12 ? '#304dff' : frame < 24 ? '#fb6842' : '#072b16'
      g.fillRect(0, 0, 720, 450)
      g.fillStyle = '#fff'
      g.font = 'bold 50px sans-serif'
      g.fillText('Slide ' + (frame < 12 ? 'A' : frame < 24 ? 'B' : 'C'), 80, 150)
      if (++frame === 38) clearInterval(timer)
    }, 85)
    navigator.mediaDevices.getDisplayMedia = async () => canvas.captureStream(12)
  })
  await button('Record screen').click()
  await page.getByText('00:03.', { exact: false }).waitFor()
  await button('Stop & edit').click()
  await page.locator('.frame').waitFor()
  const count = await page.locator('.thumb').count()
  console.log('Captured ' + count + ' steps from MediaRecorder')
  assert.ok(count >= 3 && count <= 4)
  await page.screenshot({ path: dir + '/recording.png' })
  assert.deepEqual(problems, [])
  console.log('Accessibility audit, responsive checks and simulated recording passed')
} catch (e) {
  await page.screenshot({ path: dir + '/failure.png' }).catch(() => {})
  console.log(problems)
  throw e
} finally {
  await browser.close()
  await server.close()
}
