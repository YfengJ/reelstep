import { test } from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { traceShots } from '../src/trace.ts'
const fake = (i: number) => new Uint8Array([0xff, 0xd8, 0xff, i])
const file = (n: number) => 'screencast/page@unit-' + n + '.jpeg'
const shot = (n: number) => ({
  type: 'screencast-frame',
  pageId: 'one',
  width: 1000,
  height: 500,
  file: file(n),
})
const before = {
  type: 'before',
  callId: 'calling',
  method: 'click',
  params: { selector: 'PRIVATE_VALUE' },
}
const action = { type: 'input', callId: 'calling', point: { x: 750, y: 100 } }
const after = { type: 'after', callId: 'calling' }
function pack(rows: unknown[], name = 'trace.trace') {
  return zipSync({
    [name]: strToU8(rows.map((row) => JSON.stringify(row)).join('\n')),
    [file(0)]: fake(0),
    [file(1)]: fake(1),
    [file(2)]: fake(2),
    'resources/page@unit-0.jpeg': fake(5),
    'trace.network': strToU8('PRIVATE_VALUE'),
  })
}
test('trace selects the frame before input, attaches nearby choices and preserves an end screen', () => {
  const frames = traceShots(pack([shot(0), before, shot(1), action, after, shot(2)], '0-trace.trace'))
  assert.equal(frames.length, 2)
  assert.deepEqual(frames[0].spot, { x: 0.75, y: 0.2 })
  assert.deepEqual(frames[0].data, fake(1))
  assert.equal(frames[0].trace.frames.length, 3)
  assert.equal(frames[0].trace.selected, 1)
  assert.equal(frames[1].spot, null)
  assert.ok(!JSON.stringify(frames).includes('PRIVATE_VALUE'))
})
test('handles earlier screencast resource keys and post-action pointer coordinates', () => {
  const frames = traceShots(
    pack([
      { ...shot(0), file: undefined, sha1: 'page@unit-0.jpeg' },
      before,
      { ...after, point: action.point },
    ]),
  )
  assert.deepEqual(frames[0].data, fake(5))
  assert.deepEqual(frames[0].spot, { x: 0.75, y: 0.2 })
})
test('rejects invalid archives, misleading clicks, failed actions and mixed pages', () => {
  assert.throws(() => traceShots(new Uint8Array([1, 2, 3])), /invalidTrace/)
  assert.throws(() => traceShots(pack([before, action, after])), /traceClicks/)
  assert.throws(
    () => traceShots(pack([shot(0), before, action, { ...after, error: 'not visible' }])),
    /traceClicks/,
  )
  assert.throws(
    () => traceShots(pack([shot(0), before, action, after, { ...shot(1), pageId: 'another' }])),
    /tracePages/,
  )
  assert.throws(
    () => traceShots(pack([{ ...shot(0), file: '../other.jpg' }, before, action, after])),
    /invalidTrace/,
  )
  assert.throws(
    () => traceShots(pack([shot(0), before, { ...action, point: { x: -3, y: 0 } }, after])),
    /traceClicks/,
  )
})
