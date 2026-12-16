import { useRef, useState } from 'preact/hooks'

import { clamp, rect, type Mask, type Point, type Step } from './model.ts'
import { useText } from './ui.tsx'

export function Masks({ masks }: { masks: Mask[] }) {
  return (
    <>
      {masks.map((m) => (
        <span
          aria-hidden="true"
          class="mask"
          style={{
            left: m.x * 100 + '%',
            top: m.y * 100 + '%',
            width: m.w * 100 + '%',
            height: m.h * 100 + '%',
          }}
        />
      ))}
    </>
  )
}
type Props = { step: Step; color: string; maskMode: boolean; patch: (change: Partial<Step>) => void }
export function Stage({ step, color, maskMode, patch }: Props) {
  const t = useText()
  const start = useRef<Point | null>(null)
  const [point, setPoint] = useState<Point | null>(null)
  const [box, setBox] = useState<Mask | null>(null)
  function coords(e: PointerEvent & { currentTarget: HTMLDivElement }) {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: clamp((e.clientX - r.x) / r.width), y: clamp((e.clientY - r.y) / r.height) }
  }
  function clear() {
    start.current = null
    setBox(null)
    setPoint(null)
  }
  const spot = point ?? step.spot
  const hint = maskMode
    ? t('Drag a rectangle to hide pixels', '拖出矩形，遮挡敏感区域')
    : t('Click to place a hotspot. Arrow keys move it.', '点击放置热点，方向键调整位置。')
  return (
    <div class="stage">
      <div
        class={'frame' + (maskMode ? ' redact' : '')}
        role="button"
        tabIndex={0}
        aria-label={hint}
        style={{ width: 'min(100%, calc(100cqh * ' + step.width / step.height + '))' }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = coords(e)
          if (!maskMode) setPoint(start.current)
        }}
        onPointerMove={(e) => {
          if (!start.current || !e.isPrimary) return
          if (maskMode) setBox(rect(start.current, coords(e)))
          else setPoint(coords(e))
        }}
        onPointerUp={(e) => {
          if (!start.current || !e.isPrimary) return
          if (maskMode) {
            const m = rect(start.current, coords(e))
            if (m.w * step.width >= 2 && m.h * step.height >= 2) patch({ masks: [...step.masks, m] })
          } else patch({ spot: coords(e) })
          clear()
        }}
        onPointerCancel={clear}
        onLostPointerCapture={clear}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            clear()
            return
          }
          if (maskMode) return
          const delta = e.shiftKey ? 0.05 : 0.005
          const p = spot ?? { x: 0.5, y: 0.5 }
          const offsets: Record<string, [number, number]> = {
            ArrowDown: [0, delta],
            ArrowUp: [0, -delta],
            ArrowLeft: [-delta, 0],
            ArrowRight: [delta, 0],
            Enter: [0, 0],
            ' ': [0, 0],
          }
          const d = offsets[e.key]
          if (d) {
            e.preventDefault()
            e.stopPropagation()
            patch({ spot: { x: clamp(p.x + d[0]), y: clamp(p.y + d[1]) } })
          }
          if (e.key === 'Delete' || e.key === 'Backspace') patch({ spot: null })
        }}
      >
        <img src={step.src} alt="" draggable={false} />
        <Masks masks={box ? [...step.masks, box] : step.masks} />
        {spot && (
          <span
            class="hot"
            style={{
              left: spot.x * 100 + '%',
              top: spot.y * 100 + '%',
              background: color,
              '--blue': color,
            }}
          />
        )}
      </div>
    </div>
  )
}
