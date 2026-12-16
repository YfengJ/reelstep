import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { scenes, change, type Sample } from '../src/scenes.ts'
import {
  rect,
  maskPixels,
  move,
  COLORS,
  jsonForHtml,
  htmlEscape,
  readTour,
  fileName,
  type Bundle,
} from '../src/model.ts'

const width = 100
function sample(i: number, value: number, box = 0): Sample {
  const rgba = new Uint8ClampedArray(width * width * 4).fill(value)
  for (let x = 0; x < box; x++) for (let y = 0; y < box; y++) rgba[4 * ((y + 25) * width + x + 40)] = 255
  return { time: i / 5, rgba }
}
test('static content and small codec noise yield one step', () => {
  const samples = Array.from({ length: 20 }, (_, i) => sample(i, i))
  assert.equal(scenes(samples, width).length, 1)
  assert.deepEqual(scenes([], width), [])
})
test('crossfades do not turn into ten steps or misleading click targets', () => {
  const stream = [0, 0, 0, 0, 30, 60, 90, 120, 150, 180, 210, 240, 240, 240, 240]
  const result = scenes(
    stream.map((v, i) => sample(i, v)),
    width,
  )
  assert.equal(result.length, 2)
  assert.equal(result[0].spot, null)
  assert.ok(result[1].time > 2.2)
})
test('suggest only localized changes, ignore a tiny blinking caret', () => {
  const result = scenes(
    [0, 1, 0, 0, 10, 10, 10].map((size, i) => sample(i, 0, size)),
    width,
  )
  assert.equal(result.length, 2)
  assert.ok(Math.abs(result[0].spot!.x - 0.45) < 0.01)
  assert.ok(Math.abs(result[0].spot!.y - 0.3) < 0.01)
  assert.equal(result[1].spot, null)
  assert.equal(change(sample(0, 0), sample(1, 0, 10), 100).area, 0.01)
})
test('cap prioritizes endpoints and allows sensitivity control', () => {
  const seq = Array.from({ length: 150 }, (_, i) => sample(i, (Math.floor(i / 3) % 2) * 150))
  const cuts = scenes(seq, width, 1, 12)
  assert.equal(cuts.length, 12)
  assert.ok(cuts[0].time < 1 && cuts.at(-1)!.time > 29)
  const small = [0, 0, 0, 5, 5, 5].map((n, i) => sample(i, 0, n))
  assert.equal(scenes(small, width, 0).length, 1)
  assert.equal(scenes(small, width, 2).length, 2)
})
test('reverse drag masks round outwards; reordering is immutable', () => {
  assert.deepEqual(
    maskPixels(rect({ x: 0.553, y: 0.852 }, { x: 0.238, y: 0.11 }), 100, 100),
    [23, 11, 33, 75],
  )
  const a = [1, 2, 3]
  assert.deepEqual(move(a, 0, 2), [2, 3, 1])
  assert.deepEqual(a, [1, 2, 3])
})
const data: Bundle = {
  title: '</title><script>alert(1)</script>',
  color: COLORS[0],
  lang: 'en',
  version: 1,
  steps: [
    {
      caption: '</script> & "hi"',
      src: 'data:image/png;base64,AA==',
      width: 1,
      height: 1,
      spot: { x: 0.5, y: 0.5 },
    },
  ],
}
const wrap = (b: Bundle) =>
  '<script id="reelstep-data" type="application/json">' + jsonForHtml(b) + '</script>'
test('caption and title cannot close the enclosing HTML tags', () => {
  assert.ok(!jsonForHtml(data).includes('<'))
  assert.ok(!htmlEscape(data.title).includes('<'))
  assert.deepEqual(readTour(wrap(data)).steps[0], { ...data.steps[0], masks: [] })
  assert.equal(fileName('../Hello / 世界'), 'hello-世界')
})
test('rejects external URLs, invalid positions, unsupported versions and missing data', () => {
  for (const patch of [
    { src: 'https://example.org/x.png' },
    { src: 'data:image/svg+xml;base64,AAA' },
    { spot: { x: 0, y: 2 } },
    { width: -1 },
    { caption: 'a'.repeat(241) },
  ]) {
    assert.throws(() => readTour(wrap({ ...data, steps: [{ ...data.steps[0], ...patch }] })))
  }
  assert.throws(() => readTour(wrap(data).replace('"version":1', '"version":2')))
  assert.throws(() => readTour('<p>no demo</p>'))
})
