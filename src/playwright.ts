// A zero-runtime-dependency bridge for existing Playwright scripts.
// Bundle this entry separately so callers never need to install the editor.
import { writeFile } from 'node:fs/promises'
import type { Locator, Page } from 'playwright'
import { html } from './html.ts'
import { COLORS, MAX_FILE, MAX_STEPS, clamp, type Bundle, type Frame } from './model.ts'

export interface Options {
  title: string
  lang?: 'en' | 'zh'
  mask?: Locator[]
}

export function reelstep(page: Page, { title, lang = 'en', mask = [] }: Options) {
  if (typeof title !== 'string' || !title.trim() || title.length > 120)
    throw Error('Provide a title of 1–120 characters.')
  if (!['en', 'zh'].includes(lang)) throw Error('Choose en or zh.')
  const steps: Frame[] = []
  const draft: Bundle = { version: 1, title, lang, steps, color: COLORS[0] }
  async function step(caption: string, target?: Locator) {
    if (typeof caption !== 'string' || caption.length > 240)
      throw Error('A caption can have up to 240 characters.')
    if (steps.length >= MAX_STEPS) throw Error('Split the walkthrough into files of up to 60 steps.')
    if (target) {
      if (target.page() !== page) throw Error('Use a locator on the same page.')
      await target.scrollIntoViewIfNeeded()
    }
    // Fail closed on missing selectors instead of accidentally saving unmasked content.
    for (const locator of mask) {
      if (locator.page() !== page || !(await locator.count()))
        throw Error('Every mask must match an element on the page.')
    }
    const box = target ? await target.boundingBox() : null
    if (target && !box) throw Error('The hotspot must be visible.')
    const png = await page.screenshot({
      scale: 'css',
      animations: 'disabled',
      caret: 'hide',
      type: 'png',
      mask,
      maskColor: '#171B26',
    })
    const width = png.readUInt32BE(16),
      height = png.readUInt32BE(20)
    if (Math.max(width, height) > 2560) throw Error('Choose a viewport up to 2560 CSS pixels per side.')
    const spot = box
      ? { x: clamp((box.x + box.width / 2) / width), y: clamp((box.y + box.height / 2) / height) }
      : null
    steps.push({ src: 'data:image/png;base64,' + png.toString('base64'), width, height, caption, spot })
  }
  async function click(target: Locator, caption: string) {
    await step(caption, target)
    try {
      await target.click()
    } catch (e) {
      steps.pop()
      throw e
    }
  }
  function toHTML() {
    if (!steps.length) throw Error('Capture at least one step first.')
    const source = html(draft)
    if (Buffer.byteLength(source) > MAX_FILE)
      throw Error('This walkthrough exceeds 96 MiB. Capture fewer or smaller frames.')
    return source
  }
  async function save(path: string) {
    await writeFile(path, toHTML(), 'utf8')
  }
  return { step, click, toHTML, save }
}
