import { useEffect, useRef, useState } from 'preact/hooks'
import { ChevronLeft, ChevronRight } from 'lucide'
import { clamp, clock, type Step, type TraceContext } from './model.ts'
import { images, type Recording } from './media.ts'
import { IconBtn, Modal, useText, type Task } from './ui.tsx'

type Props = {
  media: Recording
  at: number
  close: () => void
  accept: (s: Step, replace: boolean) => void
  task: Task
  full: boolean
}
export function Picker({ media, at, close, accept, task, full }: Props) {
  const t = useText()
  const [time, setTime] = useState(at)
  const ref = useRef<HTMLDivElement>(null)
  const end = Math.max(0, media.duration - 0.03)
  useEffect(() => {
    const video = media.element
    ref.current!.appendChild(video)
    return () => video.remove()
  }, [media])
  useEffect(() => {
    media.element.currentTime = clamp(time, 0, end)
  }, [time, end, media])
  const pick = (replace: boolean) => {
    close()
    task(t('Capturing frame', '截取画面'), async (_, signal) => {
      const frame = await media.frame(time, signal)
      if (!signal.aborted) accept(frame, replace)
    })
  }
  return (
    <Modal name={t('Choose a frame', '选择视频画面')} close={close} mode="picker">
      <div class="videoBox" ref={ref}></div>
      <div class="scrub">
        <IconBtn
          icon={ChevronLeft}
          name={t('Back 0.1s', '后退 0.1 秒')}
          click={() => setTime(clamp(time - 0.1, 0, end))}
        />
        <input
          aria-label={t('Video time', '视频时间')}
          type="range"
          value={time}
          min={0}
          max={end}
          step={0.01}
          onInput={(e) => setTime(+e.currentTarget.value)}
        />
        <IconBtn
          icon={ChevronRight}
          name={t('Forward 0.1s', '前进 0.1 秒')}
          click={() => setTime(clamp(time + 0.1, 0, end))}
        />
        <span>{clock(time)}</span>
      </div>
      <p>
        {t(
          'A replacement keeps your caption, hotspot and masks. Check that they still line up.',
          '替换时保留说明、热点和遮挡。请检查它们是否仍然对齐。',
        )}
      </p>
      <div class="actions">
        <button class="secondary" onClick={() => pick(true)}>
          {t('Replace frame', '替换画面')}
        </button>
        <button class="primary" disabled={full} onClick={() => pick(false)}>
          {t('Insert after', '插入到后面')}
        </button>
      </div>
    </Modal>
  )
}

// Trace screenshots are sampled asynchronously. Let authors correct a
// delayed screencast frame without having to redo its caption or pointer.
export function TracePicker({
  trace,
  close,
  accept,
  task,
}: {
  trace: TraceContext
  close: () => void
  accept: (s: Step, selected: number) => void
  task: Task
}) {
  const t = useText()
  const [selected, choose] = useState(trace.selected)
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const list = trace.frames.map((data) =>
      URL.createObjectURL(new Blob([data], { type: 'image/jpeg' })),
    )
    setUrls(list)
    return () => list.forEach((url) => URL.revokeObjectURL(url))
  }, [trace])
  function pick() {
    close()
    task(t('Replacing frame', '替换截图'), async (p, signal) => {
      const file = new File([trace.frames[selected]], 'step.jpg', { type: 'image/jpeg' })
      const [frame] = await images([file], p, signal)
      if (!signal.aborted) accept(frame, selected)
    })
  }
  return (
    <Modal name={t('Nearby frames', '附近截图')} close={close} mode="picker">
      {urls.length > 0 && (
        <img class="traceImage" alt={t('Selected trace frame', '已选测试截图')} src={urls[selected]} />
      )}
      <div class="alternatives">
        {urls.map((url, i) => (
          <button
            aria-label={t('Frame ', '画面 ') + (i + 1)}
            aria-pressed={i === selected}
            onClick={() => choose(i)}
          >
            <img src={url} alt="" />
          </button>
        ))}
      </div>
      <p>
        {t(
          'These are original, unmasked frames. Replacing the image keeps your hotspot, caption and masks. Check their positions before sharing.',
          '这里展示的是遮挡前的原始画面。替换后会保留热点、说明和遮挡，分享前请检查位置。',
        )}
      </p>
      <div class="actions">
        <button class="secondary" onClick={close}>
          {t('Cancel', '取消')}
        </button>
        <button class="primary" onClick={pick} disabled={trace.selected === selected}>
          {t('Replace frame', '替换画面')}
        </button>
      </div>
    </Modal>
  )
}
