// Generate an interactive guide to the app from its actual controls.
// Run after npm run build. The guide can be edited in Reelstep itself.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { reelstep } from '../dist/reelstep.mjs'

const browser = await chromium.launch()
try {
  for (const lang of ['en', 'zh']) {
    const t = (en, cn) => (lang === 'en' ? en : cn)
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      locale: lang === 'en' ? 'en-US' : 'zh-CN',
      reducedMotion: 'reduce',
    })
    const demo = reelstep(page, {
      title: t('Make your first Reelstep demo', '制作你的第一个 Reelstep 演示'),
      lang,
    })
    const button = (en, cn) => page.getByRole('button', { name: t(en, cn), exact: true })
    await page.goto(pathToFileURL(resolve('dist/reelstep.html')).href + '#' + lang)
    await page.locator('.exampleScreen img').waitFor()
    await demo.click(
      button('Edit this example', '编辑这个示例'),
      t(
        'Try the built-in example, or choose your own recording.',
        '点击编辑这个示例，或选择自己的录屏。',
      ),
    )
    const img = page.locator('.frame img')
    await img.evaluate((el) => el.decode())
    await demo.click(
      page.locator('.frame'),
      t('Click anywhere on the image to move the hotspot.', '点击画面上的任意位置即可移动热点。'),
    )
    await button('Undo', '撤销').click()
    const input = page.getByLabel(t('Step caption', '步骤说明'))
    await demo.step(t('Give this step a short instruction.', '给这一步写一句简短的操作说明。'), input)
    await input.fill(t('Choose a new color for the sky', '换一种天空配色'))
    await demo.click(
      button('Redact', '遮挡'),
      t('Open Redact to cover anything private.', '选择遮挡工具，隐藏不想公开的信息。'),
    )
    const box = await img.boundingBox()
    await page.mouse.move(box.x + box.width * 0.67, box.y + box.height * 0.075)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.955, box.y + box.height * 0.153)
    await page.mouse.up()
    await demo.click(
      button('Preview', '预览'),
      t('Drag a box, then preview the result.', '拖出遮挡框后，预览结果。'),
    )
    await page
      .frameLocator('iframe')
      .locator('#frame')
      .evaluate((el) => el.decode())
    await demo.click(
      button('Close', '关闭'),
      t('Review each step. Close the preview to keep editing.', '检查每个步骤。关闭预览即可继续编辑。'),
    )
    await demo.click(
      button('Export', '导出'),
      t('Export the finished walkthrough.', '导出制作好的演示。'),
    )
    await demo.step(
      t(
        'Save HTML for sharing and future edits, or pick Markdown or GIF.',
        '选 HTML 可以分享和再次编辑，也可以选 Markdown 或 GIF。',
      ),
      page.locator('.format').first(),
    )
    const target = lang === 'en' ? 'dist/guide.html' : 'dist/guide-zh.html'
    await demo.save(target)
    await page.goto(pathToFileURL(resolve(target)).href)
    await page.locator('#frame').waitFor()
    await page.locator('#target').click()
    if ((await page.locator('#count').textContent()) !== '2 / 8') throw Error('Guide navigation failed')
    await page.close()
  }
} finally {
  await browser.close()
}
