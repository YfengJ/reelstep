import { strToU8, zipSync } from 'fflate'
import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import { html } from './html.ts'
import { canvas, flatten, picture } from './media.ts'
import { clamp, fileName, MAX_FILE, pad, type Bundle, type Frame, type Tour } from './model.ts'

export type Format = 'html' | 'md' | 'gif'
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
function marker(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  for (const [radius, paint] of [
    [r * 1.7, color + '44'],
    [r, 'white'],
    [r * 0.72, color],
  ] as const) {
    ctx.fillStyle = paint
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
function markdownText(value: string) {
  return value.replace(/[\r\n\t]/g, ' ').replace(/[!-/:-@[-`{-~]/g, '\\$&')
}
function caption(f: Frame, i: number, lang: Bundle['lang']) {
  return f.caption || (lang === 'zh' ? '步骤 ' : 'Step ') + (i + 1)
}
async function markdown(bundle: Bundle, progress: (p: number) => void, signal: AbortSignal) {
  const files: Record<string, Uint8Array> = {}
  let body = '# ' + markdownText(bundle.title) + '\n\n'
  for (const [i, f] of bundle.steps.entries()) {
    signal.throwIfAborted()
    const path = 'steps/' + pad(i + 1) + '.png'
    const text = markdownText(caption(f, i, bundle.lang))
    const ctx = canvas(f.width, f.height)
    ctx.drawImage(await picture(f.src), 0, 0)
    if (f.spot)
      marker(ctx, f.width * f.spot.x, f.height * f.spot.y, clamp(f.width * 0.016, 7, 24), bundle.color)
    const png = await new Promise<Blob>((resolve, reject) =>
      ctx.canvas.toBlob((b) => (b ? resolve(b) : reject(Error('memory')))),
    )
    ctx.canvas.width = 0
    files[path] = new Uint8Array(await png.arrayBuffer())
    body += '## ' + (i + 1) + '. ' + text + '\n\n![' + text + '](' + path + ')\n\n'
    progress((i + 1) / bundle.steps.length)
  }
  files['README.md'] = strToU8(body)
  return new Blob([zipSync(files, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' })
}
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const char of text) {
    if (ctx.measureText(line + char).width > width) {
      const space = line.lastIndexOf(' ')
      const cut = space > line.length * 0.5 ? space : line.length
      lines.push(line.slice(0, cut))
      line = line.slice(cut).trimStart()
    }
    line += char
  }
  lines.push(line)
  return lines
}
async function animation(bundle: Bundle, progress: (p: number) => void, signal: AbortSignal) {
  const gif = GIFEncoder()
  const ratio = clamp(bundle.steps[0].width / bundle.steps[0].height, 0.6, 2.2)
  const w = Math.round(Math.min(900, 960 * ratio)),
    h = Math.round(w / ratio)
  const font = '600 21px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'
  const measure = canvas(1, 1)
  measure.font = font
  const texts = bundle.steps.map((s, i) => wrap(measure, caption(s, i, bundle.lang), w - 142))
  const height = h + 36 + Math.max(...texts.map((t) => t.length)) * 28
  const ctx = canvas(w, height, true)
  for (const [i, f] of bundle.steps.entries()) {
    signal.throwIfAborted()
    const image = await picture(f.src)
    const scale = Math.min(w / f.width, h / f.height)
    const dx = (w - f.width * scale) / 2,
      dy = (h - f.height * scale) / 2
    ctx.fillStyle = '#edece8'
    ctx.fillRect(0, 0, w, height)
    ctx.drawImage(image, dx, dy, w - 2 * dx, h - 2 * dy)
    ctx.fillStyle = '#171b26'
    ctx.fillRect(0, h, w, height - h)
    ctx.fillStyle = bundle.color
    ctx.fillRect(0, h, (w * (i + 1)) / bundle.steps.length, 4)
    ctx.fillStyle = 'white'
    ctx.textBaseline = 'middle'
    ctx.font = font
    texts[i].forEach((line, j) =>
      ctx.fillText(line, 20, (h + height) / 2 + 2 + (j - (texts[i].length - 1) / 2) * 28),
    )
    ctx.font = 'bold 18px monospace'
    ctx.fillStyle = '#ced2dd'
    ctx.fillText(pad(i + 1) + ' / ' + pad(bundle.steps.length), w - 99, (h + height) / 2 + 2)
    ctx.save()
    const hold = clamp(f.caption.length * (bundle.lang === 'zh' ? 170 : 60), 1500, 8000)
    const length = f.spot ? 9 : 1
    let prev: Uint8Array | undefined
    let palette: number[][] = []
    for (let frame = 0; frame < length; frame++) {
      if (f.spot) {
        const x = dx + (w - 2 * dx) * f.spot.x,
          y = dy + (h - 2 * dy) * f.spot.y
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, w, h)
        ctx.clip()
        marker(ctx, x, y, frame === 7 ? 10 : 14, bundle.color)
        ctx.translate(
          x + (x > w * 0.8 ? -1 : 1) * (6 + 65 * (1 - frame / 8) ** 2),
          y + 5 + 40 * (1 - frame / 8) ** 2,
        )
        ctx.fillStyle = '#141823'
        ctx.strokeStyle = 'white'
        ctx.lineWidth = 2.5
        ctx.lineJoin = 'round'
        const arrow = new Path2D('M0 0L3 27L10 20L16 31L22 28L16 17L26 16Z')
        ctx.stroke(arrow)
        ctx.fill(arrow)
        ctx.restore()
      }
      const data = ctx.getImageData(0, 0, w, height).data
      if (frame === 0) palette = quantize(data, 255)
      const indexed = applyPalette(data, palette)
      const diff = indexed.slice()
      // Only the pointer changes between taps. Transparent runs compress to
      // a few bytes and keep static screenshots from inflating the loop.
      if (prev) for (let p = 0; p < diff.length; p++) if (diff[p] === prev[p]) diff[p] = palette.length
      gif.writeFrame(diff, w, height, {
        palette: [...palette, [0, 0, 0]],
        delay: !f.spot ? hold : frame === 0 ? hold - 700 : frame === 8 ? 210 : 70,
        dispose: 1,
        transparent: !!prev,
        transparentIndex: palette.length,
      })
      prev = indexed
      if (frame === 0 && length > 1) {
        // Redraw the screenshot, never accumulate cursors in the source.
        ctx.fillStyle = '#edece8'
      }
      if (frame + 1 < length) {
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(image, dx, dy, w - 2 * dx, h - 2 * dy)
      }
    }
    ctx.restore()
    progress((i + 1) / bundle.steps.length)
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  ctx.canvas.width = 0
  gif.finish()
  return new Blob([gif.bytes()], { type: 'image/gif' })
}
export async function bake(
  tour: Tour,
  lang: Bundle['lang'],
  signal: AbortSignal,
  progress: (p: number) => void,
) {
  const steps: Frame[] = []
  for (const step of tour.steps) {
    signal.throwIfAborted()
    steps.push(await flatten(step))
    progress(steps.length / tour.steps.length)
  }
  return {
    version: 1 as const,
    title: tour.title.trim() || (lang === 'zh' ? '操作演示' : 'Walkthrough'),
    steps,
    color: tour.color,
    lang,
  }
}
export async function save(
  tour: Tour,
  lang: Bundle['lang'],
  format: Format,
  signal: AbortSignal,
  progress: (p: number) => void,
) {
  const bundle = await bake(tour, lang, signal, (p) => progress(0.25 * p))
  const update = (p: number) => progress(0.25 + 0.75 * p)
  const blob =
    format === 'html'
      ? new Blob([html(bundle)], { type: 'text/html' })
      : format === 'md'
        ? await markdown(bundle, update, signal)
        : await animation(bundle, update, signal)
  if (format === 'html' && blob.size > MAX_FILE) throw Error('tooBig')
  signal.throwIfAborted()
  download(blob, fileName(bundle.title) + '.' + (format === 'md' ? 'zip' : format))
}
