import { strFromU8, unzipSync } from 'fflate'
import { MAX_STEPS, type Point } from './model.ts'

const MiB = 1024 * 1024
export const TRACE_LIMIT = 64 * MiB
const clicks = new Set(['click', 'dblclick', 'tap', 'check', 'uncheck', 'setChecked', 'mouseClick'])
type Selection = { name: string; spot: Point | null }
type Shot = { name: string; width: number; height: number; page: string }
type Action = { shot?: Shot; point?: Point; page?: string }

function entries(bytes: Uint8Array, select: (s: string) => boolean, budget: number) {
  let remaining = budget
  const seen = new Set<string>()
  try {
    return unzipSync(bytes, {
      filter: (f) => {
        if (!select(f.name)) return false
        if (seen.has(f.name)) throw Error('invalidTrace')
        seen.add(f.name)
        const n = f.originalSize
        if (
          !Number.isSafeInteger(n) ||
          n < 0 ||
          n > remaining ||
          f.size > bytes.length ||
          (f.compression === 0 && f.size !== n)
        )
          throw Error('traceSize')
        remaining -= n
        return true
      },
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'traceSize') throw error
    throw Error('invalidTrace')
  }
}
function coordinates(point: Point | undefined, shot: Shot) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null
  const x = point.x / shot.width,
    y = point.y / shot.height
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null
}
// Select screenshots strictly by event order. Playwright trace format v10 records a file
// path; earlier traces may use a sha1 stored under resources/. Do not turn
// selectors, URLs, form input, DOM snapshots or log strings into captions.
function selectShots(body: string) {
  let latest: Shot | undefined
  const pages = new Set<string>()
  const timeline: string[] = []
  const actions = new Map<string, Action>()
  const result: Selection[] = []
  let position = 0
  while (position < body.length) {
    let end = body.indexOf('\n', position)
    if (end === -1) end = body.length
    const line = body.slice(position, end)
    position = end + 1
    // Skip potentially large DOM snapshots and unrelated records.
    if (!/^\s*\{\s*"type"\s*:\s*"(screencast-frame|input|before|after)"/.test(line)) continue
    let row
    try {
      row = JSON.parse(line)
    } catch {
      throw Error('invalidTrace')
    }
    if (row.type === 'screencast-frame') {
      const name = row.file ?? 'resources/' + row.sha1
      const { width, height, pageId } = row
      if (
        typeof name !== 'string' ||
        !/^(screencast|resources)\/[\w@.-]+\.jpe?g$/.test(name) ||
        typeof pageId !== 'string' ||
        ![width, height].every((n) => Number.isFinite(n) && n > 0)
      )
        throw Error('invalidTrace')
      pages.add(pageId)
      if (pages.size > 1) throw Error('tracePages')
      latest = { name, width, height, page: pageId }
      timeline.push(name)
      continue
    }
    const id = row.callId
    if (typeof id !== 'string') continue
    if (row.type === 'before' && clicks.has(row.method)) {
      actions.set(id, { page: row.pageId, shot: latest })
      continue
    }
    const item = actions.get(id)
    if (!item) continue
    if (row.type === 'input') {
      item.shot = latest
      item.point = row.point
    }
    if (row.type === 'after') {
      actions.delete(id)
      const shot = item.shot
      if (row.error || !shot || (item.page && item.page !== shot.page)) continue
      const spot = coordinates(item.point ?? row.point, shot)
      if (spot) result.push({ name: shot.name, spot })
      if (result.length > MAX_STEPS) throw Error('tooMany')
    }
  }
  if (!result.length) throw Error('traceClicks')
  if (latest && result.at(-1)?.name !== latest.name && result.length < MAX_STEPS)
    result.push({ name: latest.name, spot: null })
  return result.map((s) => {
    const index = timeline.indexOf(s.name)
    const first = Math.max(0, index - 2)
    return { ...s, selected: index - first, candidates: timeline.slice(first, index + 3) }
  })
}

export function traceShots(bytes: Uint8Array) {
  if (bytes.length > TRACE_LIMIT) throw Error('traceSize')
  const traces = entries(bytes, (s) => /^(?:\d+-)?trace\.trace$/.test(s), 24 * MiB)
  if (Object.keys(traces).length > 1) throw Error('tracePages')
  const body = Object.values(traces)[0]
  if (!body) throw Error('invalidTrace')
  const steps = selectShots(strFromU8(body))
  const names = new Set(steps.flatMap((s) => s.candidates))
  const frames = entries(bytes, (s) => names.has(s), 48 * MiB)
  for (const name of names) {
    const data = frames[name]
    if (!data || data[0] !== 255 || data[1] !== 216 || data[2] !== 255) throw Error('invalidTrace')
  }
  return steps.map(({ name, spot, selected, candidates }) => ({
    data: frames[name],
    spot,
    trace: { selected, frames: candidates.map((k) => frames[k]) },
  }))
}
