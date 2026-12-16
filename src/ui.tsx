import { createContext, h, type ComponentChildren } from 'preact'
import { useContext, useEffect, useRef } from 'preact/hooks'
import { X, type IconNode } from 'lucide'
export const repo = 'https://github.com/YfengJ/reelstep'
export const Language = createContext(false)
export const useText = () => {
  const zh = useContext(Language)
  return (en: string, cn: string) => (zh ? cn : en)
}
export type Job = (update: (p: number) => void, signal: AbortSignal) => Promise<void>
export type Task = (title: string, job: Job) => void
export function I({ icon, s = 19 }: { icon: IconNode; s?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      {icon.map(([tag, props]) => h(tag, props))}
    </svg>
  )
}
export function Brand() {
  return (
    <span class="brand">
      <svg aria-hidden="true" width="42" height="42" viewBox="0 0 48 48">
        <rect x="2" y="9" width="34" height="34" rx="10" transform="rotate(-10 19 26)" fill="#1b2030" />
        <rect
          x="8"
          y="3"
          width="37"
          height="37"
          rx="11"
          fill="#304dff"
          stroke="#fffef9"
          stroke-width="2"
        />
        <path d="M19 13Q19 10 22 12L36 21Q38 22 35 24L22 32Q19 34 19 30Z" fill="white" />
      </svg>
      <span>Reelstep</span>
    </span>
  )
}
export function IconBtn({
  icon,
  name,
  click,
  disabled = false,
}: {
  icon: IconNode
  name: string
  click: () => void
  disabled?: boolean
}) {
  return (
    <button class="icon" disabled={disabled} onClick={click} title={name} aria-label={name}>
      <I icon={icon} />
    </button>
  )
}
export function Modal({
  name,
  close,
  children,
  mode = '',
}: {
  name: string
  close: () => void
  children: ComponentChildren
  mode?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const t = useText()
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={name}
      class={mode}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div class="modalBody">
        <div class="modalHead">
          <h2>{name}</h2>
          <IconBtn name={t('Close', '关闭')} icon={X} click={close} />
        </div>
        {children}
      </div>
    </dialog>
  )
}
