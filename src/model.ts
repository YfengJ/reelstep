export type Point = { x: number; y: number }
export type Mask = Point & { w: number; h: number }
export type Frame = {
  src: string
  width: number
  height: number
  caption: string
  spot: Point | null
}
export type TraceContext = { frames: Uint8Array<ArrayBuffer>[]; selected: number }
export type Step = Frame & { masks: Mask[]; time?: number; trace?: TraceContext }
export type Tour = { title: string; steps: Step[]; color: string }
export type Bundle = {
  version: 1
  title: string
  steps: Frame[]
  color: string
  lang: 'en' | 'zh'
}
export const MAX_STEPS = 60
export const MAX_FILE = 96 * 1024 * 1024
export const COLORS = ['#304DFF', '#D73928', '#087D62', '#9437C1', '#171B26']
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(n, max))
export const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (n: number) =>
  pad(Math.floor(n / 60)) + ':' + pad(Math.floor(n % 60)) + '.' + Math.floor((n % 1) * 10 + 1e-8)
export function fileName(name: string) {
  return (
    name
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .slice(0, 64)
      .replace(/^-+|-+$/g, '') || 'reelstep'
  )
}
export function rect(a: Point, b: Point): Mask {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }
}
export function maskPixels(m: Mask, width: number, height: number) {
  const x = Math.floor(m.x * width),
    y = Math.floor(m.y * height)
  return [x, y, Math.ceil((m.x + m.w) * width) - x, Math.ceil((m.y + m.h) * height) - y] as const
}
export function move<T>(items: T[], from: number, to: number) {
  const copy = items.slice()
  copy.splice(to, 0, ...copy.splice(from, 1))
  return copy
}
export function htmlEscape(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
export function jsonForHtml(bundle: Bundle) {
  return JSON.stringify(bundle)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
}
// Read only our inert payload. Never mount, navigate to or evaluate the supplied HTML.
export function readTour(source: string): Tour {
  const start = '<script id="reelstep-data" type="application/json">'
  const offset = source.indexOf(start)
  const end = source.indexOf('</script>', offset + start.length)
  if (offset < 0 || end < 0 || source.length > MAX_FILE) throw Error('invalidTour')
  let data: Bundle
  try {
    data = JSON.parse(source.slice(offset + start.length, end))
  } catch {
    throw Error('invalidTour')
  }
  const invalid = () => {
    throw Error('invalidTour')
  }
  if (
    !data ||
    data.version !== 1 ||
    typeof data.title !== 'string' ||
    data.title.length > 120 ||
    !Array.isArray(data.steps) ||
    data.steps.length < 1 ||
    data.steps.length > MAX_STEPS ||
    !COLORS.includes(data.color)
  )
    invalid()
  return {
    title: data.title,
    color: data.color,
    steps: data.steps.map((f) => {
      if (
        !f ||
        typeof f.src !== 'string' ||
        !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(f.src) ||
        typeof f.caption !== 'string' ||
        f.caption.length > 240 ||
        ![f.width, f.height].every((n) => Number.isInteger(n) && n > 0 && n <= 2560) ||
        (f.spot !== null &&
          (!f.spot || ![f.spot.x, f.spot.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)))
      )
        invalid()
      return {
        src: f.src,
        width: f.width,
        height: f.height,
        caption: f.caption,
        spot: f.spot ? { x: f.spot.x, y: f.spot.y } : null,
        masks: [],
      }
    }),
  }
}
