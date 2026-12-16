// An original miniature print studio. Draw the same four source screenshots
// at runtime so the offline editor needs neither a CDN nor a bundled video.
import { canvas } from './media.ts'
import { COLORS, type Tour } from './model.ts'
type Ctx = CanvasRenderingContext2D
function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function box(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  stroke = false,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (stroke) {
    c.strokeStyle = color
    c.lineWidth = 2
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function circle(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fill()
}
function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  font: string,
  color = '#211e24',
  align: CanvasTextAlign = 'left',
) {
  c.textAlign = align
  c.fillStyle = color
  c.font = font
  c.fillText(s, x, y)
}
function ink(c: Ctx, d: string, color: string) {
  c.fillStyle = color
  c.fill(new Path2D(d))
}
const palettes = [
  ['#73c4d6', '#ffe6ad', '#ff532c', '#394bb3', '#131b57', '#fead72', '#fffbda', '#1b95ac'],
  ['#252067', '#f78485', '#ffcd63', '#613d99', '#1d1245', '#dc5392', '#fff0cc', '#524ab3'],
  ['#eb915f', '#ffe0a4', '#fb6342', '#24666c', '#0b3844', '#55aa91', '#fff4d7', '#48a7a1'],
]
function artwork(id: number, stamp: boolean) {
  const c = canvas(680, 804, true)
  const rnd = random(741)
  const [sky, glow, sun, rock, dark, rose, snow, water] = palettes[id]
  const grad = c.createLinearGradient(0, 0, 0, 530)
  grad.addColorStop(0, sky)
  grad.addColorStop(1, glow)
  c.fillStyle = grad
  c.fillRect(0, 0, 680, 804)
  circle(c, 483, 289, 130, sun)
  if (id === 1) for (let i = 0; i < 78; i++) circle(c, rnd() * 680, rnd() * 192, 1 + 1.1 * rnd(), snow)
  for (const [x, y, w] of [
    [-70, 220, 290],
    [380, 305, 400],
    [-20, 345, 180],
    [205, 280, 95],
    [570, 167, 190],
    [140, 178, 115],
  ]) {
    c.fillStyle = snow
    c.beginPath()
    c.moveTo(x, y)
    for (let j = 0; j < 24; j++)
      c.lineTo(x + (j * w) / 24, y - Math.sin((j / 24) * Math.PI) ** 2 * (rnd() * 9 + 6))
    c.lineTo(x + w, y)
    c.fill()
    for (let j = 0; j < 5; j++)
      c.fillRect(x + (rnd() * w) / 2, y + 5 + rnd() * 17, (rnd() * w) / 2, 1 + rnd() * 2)
  }
  // Snow cap and the long scree gullies, with a lit and shaded face.
  ink(c, 'M-18 503 Q140 435 272 294 L292 276 L316 278 Q420 398 698 492 V602 H-18Z', rock)
  ink(c, 'M292 278 L315 277 Q418 393 695 493 L496 474 L390 420 L350 408 L376 438 L285 363Z', rose)
  ink(
    c,
    'M158 396 Q239 332 288 273 L298 276 L312 272 Q355 328 436 374 L380 356 L404 388 L346 345 L357 376 L314 325 L303 368 L288 333 L267 356 L271 326 L210 393 L229 351Z',
    snow,
  )
  for (let i = 0; i < 150; i++) {
    const t = rnd(),
      x = 294 + (rnd() - 0.5) * t * 305,
      y = 315 + t * 124
    c.fillStyle = x > 308 ? snow : dark
    c.globalAlpha = 0.35 + rnd() * 0.32
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + (x - 300) * 0.52, y + 35 + rnd() * 27)
    c.lineTo(x + 4, y + 10)
    c.fill()
  }
  c.globalAlpha = 1
  for (let j = 0; j < 3; j++) {
    const color = [water, rock, dark][j]
    c.fillStyle = color
    c.beginPath()
    c.moveTo(0, 615)
    for (let i = 0; i <= 680; i += 3)
      c.lineTo(
        i,
        465 + j * 39 + Math.sin(i / 51 + j * 2) * 24 + Math.cos(i / 24 + j * 3) * 10 + rnd() * 8,
      )
    c.lineTo(680, 608)
    c.fill()
  }
  const lake = c.createLinearGradient(0, 526, 0, 804)
  lake.addColorStop(0, glow)
  lake.addColorStop(0.32, water)
  lake.addColorStop(1, rock)
  c.fillStyle = lake
  c.fillRect(0, 552, 680, 262)
  for (let i = 0; i < 450; i++) {
    const y = rnd() * 257,
      x = rnd() * 680
    c.globalAlpha = rnd() * 0.7
    c.fillStyle = Math.abs(x - 461) < 20 + y * 0.28 ? glow : rnd() > 0.5 ? snow : rock
    c.fillRect(x, 552 + y, 8 + rnd() * 60, 1 + y / 165)
  }
  c.globalAlpha = 1
  function pine(x: number, y: number, h: number) {
    c.fillStyle = dark
    c.fillRect(x - h * 0.012, y - h, h * 0.024, h)
    for (let i = 1; i < 13; i++) {
      const t = (h * i) / 15,
        w = t * (0.12 + rnd() * 0.12)
      c.beginPath()
      c.moveTo(x, y - h + t - h * 0.14)
      c.lineTo(x - w, y - h + t)
      c.lineTo(x, y - h + t - h * 0.033)
      c.lineTo(x + w, y - h + t)
      c.fill()
    }
  }
  ink(c, 'M-10 496 L60 541 L200 583 L0 593Z M690 531 L500 594 L690 601Z', dark)
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 170
    pine(x, 580 - x * 0.04, (177 - x) * (0.32 + rnd() * 0.65))
    pine(680 - x, 588, (177 - x) * (0.2 + rnd() * 0.55))
  }
  // A tiny boat and its reflection.
  ink(c, 'M365 708 L467 708 L452 720 L380 720Z M415 701 V596 L423 701Z', dark)
  ink(c, 'M410 609 L371 697 H410Z M424 626 L454 695 H428Z', snow)
  for (let i = 0; i < 17; i++)
    box(c, 388 + rnd() * 40, 725 + rnd() * 34, 5 + rnd() * 32, 2, 0, i % 2 ? snow : dark)
  for (let i = 0; i < 18; i++) {
    const x = rnd() * 260
    pine(x, 870, (275 - x) * (0.58 + rnd() * 0.65))
    pine(680 - x, 875, (275 - x) * (0.42 + rnd() * 0.66))
  }
  for (const [x, y] of [
    [97, 278],
    [133, 250],
    [161, 265],
    [184, 238],
    [568, 394],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(-0.25)
    ink(c, 'M-19 -4 Q-8 -7 0 0 Q10 -9 21 -5 Q6 -3 0 6 Q-5 0 -19 -4', dark)
    c.restore()
  }
  text(c, 'FUJI', 34, 128, '800 135px "Bricolage Grotesque Variable", sans-serif', snow)
  text(c, 'J A P A N     /     3 7 7 6   M', 43, 162, 'bold 17px monospace', snow)
  if (stamp) {
    c.save()
    c.translate(550, 109)
    c.rotate(0.25)
    circle(c, 0, 0, 78, snow)
    for (const r of [58, 71]) {
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.lineWidth = r === 71 ? 5 : 2
      c.strokeStyle = dark
      c.stroke()
    }
    text(c, '山', 0, 10, 'bold 48px serif', dark, 'center')
    text(c, 'POST • 01', 0, 38, 'bold 14px monospace', dark, 'center')
    c.restore()
  }
  const pixels = c.getImageData(0, 0, 680, 804)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const d = (rnd() - 0.5) * 25
    for (let k = 0; k < 3; k++) pixels.data[i + k] += d
  }
  c.putImageData(pixels, 0, 0)
  return c.canvas
}
function screen(i: number) {
  const c = canvas(1200, 800)
  const black = '#211e24',
    bg = '#eeeae2'
  const bold = 'bold 30px "Manrope Variable",sans-serif'
  const small = '700 22px "Manrope Variable",sans-serif'
  const mono = 'bold 20px monospace'
  const frame = artwork(i === 0 ? 0 : 1, i >= 2)
  c.fillStyle = bg
  c.fillRect(0, 0, 1200, 800)
  for (let y = 15; y < 800; y += 24) for (let x = 15; x < 1200; x += 24) circle(c, x, y, 1.25, '#c7c3bd')
  function card(x: number, y: number, w: number) {
    const h = (w * 804) / 680
    c.shadowColor = '#34264e3b'
    c.shadowBlur = 20
    c.shadowOffsetY = 10
    box(c, x - 17, y - 17, w + 34, h + 34, 2, '#fffdf8')
    c.shadowColor = 'transparent'
    c.drawImage(frame, x, y, w, h)
  }
  if (i === 3) {
    c.save()
    c.translate(445, 405)
    c.rotate(-0.13)
    box(c, -345, -215, 695, 465, 5, '#f0bd66', true)
    ink(c, 'M-345 -215 H350 V250 H-345Z', '#f6ce83')
    ink(c, 'M-345 -215 L0 87 L350 -215Z', '#dea557')
    c.restore()
    c.save()
    c.translate(430, 402)
    c.rotate(0.09)
    card(-257, -304, 514)
    c.restore()
    text(c, 'Ready to', 825, 353, '800 68px "Bricolage Grotesque Variable",sans-serif', black)
    text(c, 'send!', 825, 425, '800 68px "Bricolage Grotesque Variable",sans-serif', black)
    text(c, '01   /   FUJI, JAPAN', 827, 489, mono)
    circle(c, 875, 582, 42, black)
    ink(c, 'M854 583 L869 598 L896 564 L902 569 L870 608 L848 589Z', 'white')
  } else {
    card(83, 53, 586)
    box(c, 757, 0, 443, 800, 0, '#fffdf8')
    ink(c, 'M807 69H857V110H807Z', black)
    ink(c, 'M812 104 L829 81 L842 97 L848 91 L853 104Z', bg)
    circle(c, 844, 79, 5, bg)
    text(c, 'Postcard', 875, 105, '800 48px "Bricolage Grotesque Variable",sans-serif')
    box(c, 804, 151, 345, 2, 0, '#e5e3dd')
    text(c, 'COLORWAY', 804, 218, mono, '#77746e')
    palettes.forEach((p, j) => {
      const x = 855 + j * 122
      if (j === (i ? 1 : 0)) circle(c, x, 306, 54, black)
      circle(c, x, 306, 50, '#fffdf8')
      c.save()
      c.beginPath()
      c.arc(x, 306, 44, 0, Math.PI * 2)
      c.clip()
      box(c, x - 44, 262, 88, 88, 0, p[0])
      circle(c, x + 10, 302, 22, p[2])
      box(c, x - 44, 312, 88, 52, 0, p[3])
      c.restore()
    })
    text(c, ['Daylight', 'Twilight', 'Vintage'][i ? 1 : 0], 804, 421, bold)
    box(c, 804, 466, 345, 2, 0, '#e5e3dd')
    text(c, 'Postmark', 804, 544, bold)
    box(c, 1056, 505, 92, 52, 28, i === 2 ? '#235349' : '#d1d0cc')
    circle(c, i === 2 ? 1122 : 1082, 531, 20, 'white')
    box(c, 804, 634, 344, 96, 13, black)
    text(c, 'Finish  →', 976, 693, 'bold 32px "Manrope Variable",sans-serif', 'white', 'center')
    text(c, i ? '02    /    03' : '01    /    03', 1144, 420, small, '#77746e', 'right')
  }
  frame.width = 0
  const src = c.canvas.toDataURL('image/webp', 0.93)
  c.canvas.width = 0
  return src
}
let sources: string[] = []
export async function example(zh: boolean): Promise<Tour> {
  await document.fonts.ready
  if (!sources.length) sources = [0, 1, 2, 3].map(screen)
  const captions = zh
    ? ['选择暮色配色', '为明信片盖上邮戳', '点击完成，预览成品', '明信片做好了！']
    : [
        'Pick the twilight palette',
        'Switch on the postmark',
        'Finish your postcard',
        'Your postcard is ready!',
      ]
  const spots = [
    { x: 997 / 1200, y: 314 / 800 },
    { x: 1106 / 1200, y: 531 / 800 },
    { x: 1070 / 1200, y: 685 / 800 },
    null,
  ]
  return {
    title: zh ? '制作富士山明信片' : 'Design a Fuji postcard',
    color: COLORS[0],
    steps: sources.map((src, i) => ({
      src,
      width: 1200,
      height: 800,
      spot: spots[i],
      caption: captions[i],
      masks: [],
    })),
  }
}
