import {
  clamp,
  COLORS,
  maskPixels,
  MAX_FILE,
  MAX_STEPS,
  readTour,
  type Frame,
  type Step,
  type Tour,
} from './model.ts'
import { scenes, type Sample } from './scenes.ts'
import { TRACE_LIMIT, traceShots } from './trace.ts'

type Progress = (percent: number) => void
export function canvas(width: number, height: number, read = false) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d', { willReadFrequently: read, alpha: false })
  if (!ctx) throw Error('memory')
  return ctx
}
export async function picture(src: string) {
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    throw Error('invalidImage')
  }
  return image
}
function snapshot(image: HTMLImageElement | HTMLVideoElement): Step {
  const [w, h] =
    image instanceof HTMLImageElement
      ? [image.naturalWidth, image.naturalHeight]
      : [image.videoWidth, image.videoHeight]
  if (!w || !h) throw Error('invalidImage')
  const scale = Math.min(1, 1920 / Math.max(w, h))
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale))
  const ctx = canvas(width, height)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, width, height)
  const src = ctx.canvas.toDataURL('image/webp', 0.94)
  ctx.canvas.width = 0
  if (src === 'data:,') throw Error('memory')
  return { src, width, height, caption: '', spot: null, masks: [] }
}
export async function flatten({ src, width, height, caption, spot, masks }: Step): Promise<Frame> {
  // The HTML payload is also the editable project. Never include the raw
  // image, source filename, time or mask geometry when a frame is redacted.
  if (masks.length) {
    const ctx = canvas(width, height)
    ctx.drawImage(await picture(src), 0, 0, width, height)
    ctx.fillStyle = '#171B26'
    for (const m of masks) ctx.fillRect(...maskPixels(m, width, height))
    src = ctx.canvas.toDataURL('image/png')
    ctx.canvas.width = 0
    if (src === 'data:,') throw Error('memory')
  }
  return { src, width, height, caption, spot }
}
function event(video: HTMLVideoElement, name: string, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(fail, 15000)
    function cancel() {
      clean()
      reject(new DOMException('Cancelled', 'AbortError'))
    }
    function clean() {
      clearTimeout(timeout)
      video.removeEventListener(name, ok)
      video.removeEventListener('error', fail)
      signal?.removeEventListener('abort', cancel)
    }
    function ok() {
      clean()
      resolve()
    }
    function fail() {
      clean()
      reject(Error('invalidVideo'))
    }
    video.addEventListener(name, ok)
    video.addEventListener('error', fail)
    signal?.addEventListener('abort', cancel)
    if (signal?.aborted) cancel()
  })
}

export class Recording {
  element = document.createElement('video')
  duration = 0
  samples: Sample[] = []
  sampleWidth = 160
  dispose() {
    const v = this.element
    v.pause()
    URL.revokeObjectURL(v.src)
    v.removeAttribute('src')
    v.load()
    this.samples = []
  }
  async open(file: File, signal: AbortSignal) {
    const v = this.element
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    const ready = event(v, 'loadeddata', signal)
    v.src = URL.createObjectURL(file)
    await ready
    // Some WebM files from MediaRecorder omit a duration. Seek past EOF
    // once to let the browser locate the final timestamp and build its index.
    if (!Number.isFinite(v.duration)) {
      const end = event(v, 'seeked', signal)
      v.currentTime = 1e8
      await end
    }
    this.duration = Number.isFinite(v.duration) ? v.duration : v.currentTime
    if (!this.duration || !v.videoWidth) throw Error('invalidVideo')
    if (this.duration > 600) throw Error('longVideo')
  }
  async seek(t: number, signal?: AbortSignal) {
    signal?.throwIfAborted()
    const v = this.element
    const target = clamp(t, 0, Math.max(0, this.duration - 0.03))
    if (!v.seeking && Math.abs(v.currentTime - target) < 0.0001 && v.readyState >= 2) return
    const done = event(v, 'seeked', signal)
    v.currentTime = target
    await done
  }
  async frame(t: number, signal?: AbortSignal) {
    await this.seek(t, signal)
    return { ...snapshot(this.element), time: this.element.currentTime }
  }
  async analyze(update: Progress, signal: AbortSignal) {
    const v = this.element
    const count = clamp(Math.ceil(this.duration * 5), 2, 900)
    const width = this.sampleWidth
    const height = clamp(Math.round((width * v.videoHeight) / v.videoWidth), 40, 160)
    const c = canvas(width, height, true)
    c.imageSmoothingQuality = 'medium'
    // Make the first draw wait for a real seek too. Immediately drawing
    // loadeddata at t=0 can race the decoder and create a spurious black step.
    const start = Math.min(0.025, this.duration / 3)
    for (let i = 0; i < count; i++) {
      const time = start + (i * Math.max(0, this.duration - start - 0.04)) / (count - 1)
      await this.seek(time, signal)
      c.drawImage(v, 0, 0, width, height)
      this.samples.push({ time, rgba: c.getImageData(0, 0, width, height).data })
      update((0.72 * (i + 1)) / count)
    }
    c.canvas.width = 0
  }
  async extract(level: 0 | 1 | 2, update: Progress, signal: AbortSignal) {
    const cuts = scenes(this.samples, this.sampleWidth, level)
    const steps: Step[] = []
    for (const cut of cuts) {
      const frame = await this.frame(cut.time, signal)
      steps.push({ ...frame, spot: cut.spot })
      update(steps.length / cuts.length)
    }
    return steps
  }
}
export function isImage(file: File) {
  return (
    /^image\/(png|jpeg|webp|avif|gif|bmp)$/.test(file.type) ||
    /\.(png|jpe?g|webp|avif|gif|bmp)$/i.test(file.name)
  )
}
export async function images(files: File[], update: Progress, signal: AbortSignal) {
  if (!files.every(isImage)) throw Error('format')
  if (files.length > MAX_STEPS) throw Error('tooMany')
  const steps: Step[] = []
  for (const file of files) {
    signal.throwIfAborted()
    const url = URL.createObjectURL(file)
    try {
      steps.push(snapshot(await picture(url)))
    } finally {
      URL.revokeObjectURL(url)
    }
    update(steps.length / files.length)
  }
  return steps
}
export async function load(
  files: File[],
  update: Progress,
  signal: AbortSignal,
): Promise<{ tour: Tour; media?: Recording }> {
  const file = files[0]
  if (!file) throw Error('format')
  if (files.length === 1 && /\.zip$/i.test(file.name)) {
    if (file.size > TRACE_LIMIT) throw Error('traceSize')
    const shots = traceShots(new Uint8Array(await file.arrayBuffer()))
    // Re-encode only the selected pixels. Don't copy source JPEG metadata,
    // trace filenames, selector strings, or the original archive to the tour.
    const frames = await images(
      shots.map(({ data }) => new File([data], 'step.jpg', { type: 'image/jpeg' })),
      update,
      signal,
    )
    const steps = frames.map((frame, i) => ({ ...frame, spot: shots[i].spot, trace: shots[i].trace }))
    return { tour: { steps, title: 'Playwright', color: COLORS[0] } }
  }
  if (files.length === 1 && /\.html?$/i.test(file.name)) {
    if (file.size > MAX_FILE) throw Error('tooBig')
    const tour = readTour(await file.text())
    for (const [i, step] of tour.steps.entries()) {
      signal.throwIfAborted()
      const im = await picture(step.src)
      if (im.naturalWidth !== step.width || im.naturalHeight !== step.height) throw Error('invalidTour')
      update((i + 1) / tour.steps.length)
    }
    return { tour }
  }
  const title =
    files.length > 1
      ? ''
      : file.name
          .replace(/\.[^.]+$/, '')
          .replaceAll('_', ' ')
          .slice(0, 120)
  const color = COLORS[0]
  if (
    files.length === 1 &&
    (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name))
  ) {
    const media = new Recording()
    try {
      await media.open(file, signal)
      await media.analyze(update, signal)
      const steps = await media.extract(1, (p) => update(0.72 + p * 0.28), signal)
      return { tour: { title, steps, color }, media }
    } catch (e) {
      media.dispose()
      throw e
    }
  }
  return { tour: { title, color, steps: await images(files, update, signal) } }
}
export async function record(onDone: (file: File) => void, onError: () => void) {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false })
  const release = () => stream.getTracks().forEach((track) => track.stop())
  try {
    const recorder = new MediaRecorder(stream)
    const parts: Blob[] = []
    let failed = false
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data)
    }
    recorder.onerror = () => {
      failed = true
      release()
      onError()
    }
    recorder.onstop = () => {
      release()
      if (failed) return
      if (!parts.length) {
        onError()
        return
      }
      const type = recorder.mimeType.split(';')[0]
      onDone(new File(parts, type === 'video/mp4' ? 'Recording.mp4' : 'Recording.webm', { type }))
    }
    const stop = () => {
      if (recorder.state !== 'inactive') recorder.stop()
      release()
    }
    stream.getVideoTracks()[0].onended = stop
    recorder.start(1000)
    return stop
  } catch (e) {
    release()
    throw e
  }
}
