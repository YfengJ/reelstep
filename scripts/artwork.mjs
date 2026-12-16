// Render the example loop via the real export menu, plus the GitHub / social card.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch()
try {
  await mkdir('docs', { recursive: true })
  const page = await browser.newPage({
    viewport: { width: 1280, height: 680 },
    locale: 'en-US',
    reducedMotion: 'reduce',
  })
  await page.goto(pathToFileURL(resolve('dist/reelstep.html')).href + '#en')
  await page.locator('.exampleScreen img').evaluate((i) => i.decode())
  const card = await page.addStyleTag({
    content: `
    .hero{padding:0;grid-template-columns:.84fr 1.16fr;gap:3.5%;height:680px;width:90%;max-width:none}
    .site, .guide, .actions, .note, .demoHead, .eyebrow{display:none}
    .pitch h1{margin:40px 0 46px;font-size:77px}
    .pitch .brand{font-size:43px;letter-spacing:-1.7px}
    .pitch .brand svg{width:54px;height:54px}
    .pitch .intro{font-size:23px;line-height:1.55;font-weight:650;max-width:470px}
    .showcase::before{inset:-45px -60px -60px -60px}
    .hot:after{opacity:.5}
    .hot:before{background: #161a2b;inset:5px auto auto 6px; width:45px;height:53px; border-radius:0;clip-path:polygon(0 0,87% 54%,53% 57%,75% 88%,57% 98%,35% 66%,10% 91%)}
  `,
  })
  await page.evaluate(() => {
    const pitch = document.querySelector('.pitch')
    pitch.prepend(document.querySelector('.brand'))
    document.querySelector('.intro').innerText = 'One offline HTML file.\nA Markdown guide. A GIF.'
  })
  await page.screenshot({ path: 'public/social.png' })
  await card.evaluate((n) => n.remove())
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Edit this example' }).click()
  await page.locator('.frame img').evaluate((i) => i.decode())
  await page.screenshot({ path: 'docs/editor.jpg', quality: 90 })
  await page.getByRole('button', { name: 'Export' }).click()
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Animated GIF/ }).click(),
  ])
  await d.saveAs('docs/postcard.gif')
} finally {
  await browser.close()
}
