import { clamp } from './model.ts'

// Each sample is a tiny RGBA thumbnail. Compare absolute channel changes, so
// a blue-to-red toggle isn't lost just because both colors have similar luma.
export type Sample = { time: number; rgba: Uint8ClampedArray }
export type Change = { area: number; strength: number; x: number; y: number; spread: number }
export function change(a: Sample, b: Sample, width: number): Change {
  let count = 0,
    mass = 0,
    x = 0,
    y = 0,
    sq = 0
  const size = a.rgba.length / 4,
    height = size / width
  for (let i = 0; i < a.rgba.length; i += 4) {
    const d = Math.max(
      Math.abs(a.rgba[i] - b.rgba[i]),
      Math.abs(a.rgba[i + 1] - b.rgba[i + 1]),
      Math.abs(a.rgba[i + 2] - b.rgba[i + 2]),
    )
    if (d < 24) continue
    const u = (((i / 4) % width) + 0.5) / width,
      v = (Math.floor(i / 4 / width) + 0.5) / height
    const w = Math.min(1, d / 96)
    count++
    mass += w
    x += w * u
    y += w * v
    sq += w * (u * u + v * v)
  }
  if (mass) {
    x /= mass
    y /= mass
  }
  return {
    area: count / size,
    strength: mass / size,
    x,
    y,
    spread: mass ? Math.sqrt(Math.max(0, sq / mass - x * x - y * y)) : 0,
  }
}
export type Cut = { time: number; spot: { x: number; y: number } | null }
// Segment on large jumps or cumulative drift. Long runs of small changes
// (typing, scrolling, cross-fades) produce one settled frame, not a slideshow.
export function scenes(samples: Sample[], width: number, level: 0 | 1 | 2 = 1, max = 30): Cut[] {
  if (samples.length === 0) return []
  const threshold = [0.022, 0.006, 0.0017][level]
  const step = samples.length > 1 ? samples[1].time - samples[0].time : 0
  const hold = Math.max([0.58, 0.34, 0.17][level], step * 0.9)
  const runs: { start: number; end: number; score: number }[] = []
  const add = (start: number, end: number) => {
    const duration = samples[end].time - samples[start].time + step
    if (start === 0 || end === samples.length - 1 || duration >= hold) {
      const last = runs.at(-1)
      const dist = last ? change(samples[last.end], samples[end], width).strength : 1
      if (last && dist < threshold) {
        last.end = end
      } else runs.push({ start, end, score: Math.min(2, duration) * Math.sqrt(dist) })
    }
  }
  let start = 0
  for (let i = 1; i < samples.length; i++) {
    if (change(samples[start], samples[i], width).strength >= threshold) {
      add(start, i - 1)
      start = i
    }
  }
  add(start, samples.length - 1)
  // Retain both endpoints, then prioritize large, long-lived changes.
  const selected =
    runs.length <= max
      ? runs
      : [
          runs[0],
          ...runs
            .slice(1, -1)
            .sort((a, b) => b.score - a.score)
            .slice(0, Math.max(0, max - 2))
            .sort((a, b) => a.start - b.start),
          runs.at(-1)!,
        ]
  return selected.map((run, i) => {
    const sample = samples[Math.round(run.start + (run.end - run.start) * 0.67)]
    const next = selected[i + 1]
    let spot = null
    if (next) {
      const d = change(samples[run.end], samples[next.start], width)
      // An edit to one control can suggest a target. Never guess across a
      // page navigation or when several distant regions changed at once.
      if (d.area <= 0.14 && d.strength >= threshold && d.spread < 0.14)
        spot = { x: clamp(d.x), y: clamp(d.y) }
    }
    return { time: sample.time, spot }
  })
}
