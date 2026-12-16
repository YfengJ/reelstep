import { useState, useRef, useEffect } from 'preact/hooks'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Copy,
  Download,
  FileCode2,
  FileText,
  Film,
  ImagePlus,
  Languages,
  Plus,
  Play,
  Redo2,
  ScanLine,
  SquareDashed,
  Trash2,
  Undo2,
  X,
} from 'lucide'
import { clamp, clock, COLORS, MAX_STEPS, move, pad, type Step, type Tour } from './model.ts'
import { images, type Recording } from './media.ts'
import { bake, save, type Format } from './export.ts'
import { html } from './html.ts'
import { Brand, I, IconBtn, Modal, useText, type Task } from './ui.tsx'
import { Stage, Masks } from './stage.tsx'
import { Picker, TracePicker } from './frame-picker.tsx'

type Props = {
  initial: Tour
  sample?: boolean
  media?: Recording
  zh: boolean
  toggle: () => void
  task: Task
  exit: () => void
}
type Snapshot = { tour: Tour; index: number }
export function Editor({ initial, sample, media, zh, toggle, task, exit }: Props) {
  const t = useText()
  const [{ tour, index }, set] = useState<Snapshot>({ tour: initial, index: 0 })
  const saved = useRef<Tour | undefined>(sample ? initial : undefined)
  const [modal, setModal] = useState<'export' | 'source' | 'exit' | 'detect' | 'preview' | 'add' | null>(
    null,
  )
  const [maskMode, setMode] = useState(false)
  const [level, setLevel] = useState<0 | 1 | 2>(1)
  const [preview, setPreview] = useState('')
  const [notice, setNotice] = useState('')
  const [everywhere, setEverywhere] = useState(false)
  const past = useRef<Snapshot[]>([])
  const future = useRef<Snapshot[]>([])
  const group = useRef('')
  const picker = useRef<HTMLInputElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const steps = tour.steps
  const step = steps[index]
  const full = steps.length >= MAX_STEPS
  const close = () => setModal(null)
  const dirty = () => tour !== saved.current
  const stepLabel = t('Step', '步骤')
  useEffect(() => {
    function before(e: BeforeUnloadEvent) {
      if (dirty()) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', before)
    return () => window.removeEventListener('beforeunload', before)
  }, [tour])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [index, steps.length])
  function change(next: Tour, at = index, key = '') {
    if (!key || key !== group.current) {
      past.current = [...past.current.slice(-49), { tour, index }]
    }
    future.current = []
    group.current = key
    set({ tour: next, index: at })
  }
  function navigate(n: number) {
    group.current = ''
    set({ tour, index: clamp(n, 0, steps.length - 1) })
  }
  function undo(redo = false) {
    const [from, to] = redo ? [future, past] : [past, future]
    const last = from.current.pop()
    if (!last) return
    group.current = ''
    to.current.push({ tour, index })
    set(last)
  }
  function patch(update: Partial<Step>, key = '') {
    const lastMask = update.masks?.at(-1)
    const also = everywhere && lastMask && update.masks!.length > step.masks.length
    change(
      {
        ...tour,
        steps: steps.map((s, i) =>
          i === index ? { ...s, ...update } : also ? { ...s, masks: [...s.masks, lastMask] } : s,
        ),
      },
      index,
      key,
    )
  }
  function insert(add: Step[]) {
    if (steps.length + add.length > MAX_STEPS) throw Error('tooMany')
    const next = steps.slice()
    next.splice(index + 1, 0, ...add)
    change({ ...tour, steps: next }, index + 1)
  }
  function remove() {
    if (steps.length <= 1) return
    change({ ...tour, steps: steps.filter((_, i) => index !== i) }, Math.min(index, steps.length - 2))
  }
  function shift(to: number) {
    change({ ...tour, steps: move(steps, index, to) }, to)
  }
  function addFiles(files: File[]) {
    if (!files.length) return
    close()
    task(t('Adding screenshots', '添加截图'), async (p, signal) => {
      if (files.length + steps.length > MAX_STEPS) throw Error('tooMany')
      const add = await images(files, p, signal)
      if (!signal.aborted) insert(add)
    })
  }
  function play() {
    task(t('Preparing preview', '准备预览'), async (p, signal) => {
      const data = await bake(tour, zh ? 'zh' : 'en', signal, p)
      if (signal.aborted) return
      setPreview(html(data))
      setModal('preview')
    })
  }
  function exportAs(format: Format) {
    close()
    task(
      t('Exporting', '正在导出') + ' ' + (format === 'md' ? 'Markdown' : format.toUpperCase()),
      async (p, signal) => {
        await save(tour, zh ? 'zh' : 'en', format, signal, p)
        if (format === 'html') saved.current = tour
        setNotice(t('Download started', '已开始下载'))
      },
    )
  }
  function detect() {
    close()
    task(t('Finding steps…', '正在提取步骤…'), async (p, signal) => {
      const next = await media!.extract(level, p, signal)
      if (!signal.aborted) change({ ...tour, steps: next }, 0)
    })
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (!document.querySelector('dialog[open]') && e.clipboardData?.files.length) {
        e.preventDefault()
        addFiles([...e.clipboardData.files])
      }
    }
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || e.defaultPrevented) return
      const input = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 's') {
          e.preventDefault()
          setModal('export')
        }
        if (!input && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          undo(e.shiftKey)
        }
        return
      }
      if (input || e.altKey) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        navigate(index + (e.key === 'ArrowRight' ? 1 : -1))
      }
      if (e.key === 'Escape') setMode(false)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  })
  const name = t('Demo title', '演示标题')
  const formats = [
    {
      key: 'html',
      icon: FileCode2,
      title: t('Interactive HTML', '交互式 HTML'),
      desc: t(
        'One offline file. Reopen here to edit or print it as a PDF.',
        '单文件离线演示。可拖回编辑器修改，也可通过打印保存 PDF。',
      ),
    },
    {
      key: 'md',
      icon: FileText,
      title: t('Markdown guide', 'Markdown 教程'),
      desc: t(
        'A ZIP with README.md and numbered PNG screenshots.',
        '包含 README.md 和有序 PNG 截图的 ZIP 包。',
      ),
    },
    {
      key: 'gif',
      icon: Film,
      title: t('Animated GIF', 'GIF 动图'),
      desc: t(
        'A looping preview with captions and cursor movement.',
        '带步骤说明和鼠标移动的循环预览。',
      ),
    },
  ] as const
  return (
    <main class="studio">
      <header class="studioHead">
        <button
          class="homeBtn"
          title={t('Back to home', '返回首页')}
          onClick={() => (dirty() ? setModal('exit') : exit())}
        >
          <Brand />
        </button>
        <input
          aria-label={name}
          class="titleInput"
          value={tour.title}
          placeholder={name}
          maxLength={120}
          onInput={(e) => change({ ...tour, title: e.currentTarget.value }, index, 'title')}
          onBlur={() => (group.current = '')}
        />
        <div class="history">
          <IconBtn
            name={t('Undo', '撤销')}
            icon={Undo2}
            click={() => undo()}
            disabled={!past.current.length}
          />
          <IconBtn
            name={t('Redo', '重做')}
            icon={Redo2}
            click={() => undo(true)}
            disabled={!future.current.length}
          />
          <IconBtn name={t('中文', 'English')} icon={Languages} click={toggle} />
        </div>
        <button class="secondary previewBtn" onClick={play}>
          <I icon={Play} s={16} />
          {t('Preview', '预览')}
        </button>
        <button class="primary" onClick={() => setModal('export')}>
          <I icon={Download} s={17} />
          {t('Export', '导出')}
        </button>
      </header>
      <aside class="strip">
        <div class="stripTitle">
          <h2>
            {t('Steps', '步骤')} <span>{steps.length}</span>
          </h2>
          <IconBtn
            icon={Plus}
            name={t('Add step', '添加步骤')}
            disabled={full}
            click={() => (media ? setModal('add') : picker.current?.click())}
          />
        </div>
        <input
          hidden
          ref={picker}
          aria-label={t('Add screenshots', '添加截图')}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif"
          multiple
          onChange={(e) => {
            const el = e.currentTarget
            addFiles([...el.files!])
            el.value = ''
          }}
        />
        <div class="thumbs" ref={strip}>
          {steps.map((s, i) => (
            <button
              aria-current={index === i ? 'step' : undefined}
              onClick={() => navigate(i)}
              aria-label={stepLabel + ' ' + (i + 1) + ' ' + s.caption}
            >
              <div class="thumb">
                <img src={s.src} alt="" />
                <Masks masks={s.masks} />
                {s.spot && (
                  <i
                    style={{
                      left: s.spot.x * 100 + '%',
                      top: s.spot.y * 100 + '%',
                      background: tour.color,
                    }}
                  />
                )}
              </div>
              <span class="thumbLabel">
                <b>{pad(i + 1)}</b>
                <span>{s.caption || (s.time != null ? clock(s.time) : stepLabel + ' ' + (i + 1))}</span>
              </span>
            </button>
          ))}
        </div>
        {media && (
          <button class="detect" onClick={() => setModal('detect')}>
            <I icon={ScanLine} s={17} />
            {t('Detect again', '重新识别')}
          </button>
        )}
      </aside>
      <section class="workspace">
        <div class="toolbar">
          <div class="segmented">
            <button aria-pressed={!maskMode} onClick={() => setMode(false)}>
              <I icon={CircleDot} s={17} />
              {t('Hotspot', '热点')}
            </button>
            <button aria-pressed={maskMode} onClick={() => setMode(true)}>
              <I icon={SquareDashed} s={17} />
              {t('Redact', '遮挡')}
            </button>
          </div>
          <div class="stepTools">
            {step.trace && step.trace.frames.length > 1 && (
              <button class="frameBtn" onClick={() => setModal('source')}>
                <I icon={Film} s={16} />
                {t('Nearby frames', '附近截图')}
              </button>
            )}
            {media && (
              <button class="frameBtn" onClick={() => setModal('source')}>
                <I icon={Film} s={16} />
                {step.time != null ? clock(step.time) : t('Frame', '画面')}
              </button>
            )}
            <IconBtn
              name={t('Move earlier', '前移')}
              icon={ArrowUp}
              click={() => shift(index - 1)}
              disabled={!index}
            />
            <IconBtn
              name={t('Move later', '后移')}
              icon={ArrowDown}
              click={() => shift(index + 1)}
              disabled={index === steps.length - 1}
            />
            <IconBtn
              name={t('Duplicate step', '复制步骤')}
              icon={Copy}
              disabled={full}
              click={() => insert([{ ...step }])}
            />
            <IconBtn
              name={t('Delete step', '删除步骤')}
              icon={Trash2}
              disabled={steps.length === 1}
              click={remove}
            />
          </div>
        </div>
        <Stage key={index} step={step} patch={patch} maskMode={maskMode} color={tour.color} />
        <div class="toolInfo">
          {maskMode ? (
            <>
              <span>{t('Drag to cover sensitive details.', '拖动鼠标遮住敏感信息。')}</span>
              <label>
                <input
                  type="checkbox"
                  checked={everywhere}
                  onChange={(e) => setEverywhere(e.currentTarget.checked)}
                />
                {t('Draw on all steps', '同步到所有步骤')}
              </label>
              <button disabled={!step.masks.length} onClick={() => patch({ masks: [] })}>
                {t('Clear this step', '清除此步遮挡')}
              </button>
            </>
          ) : (
            <>
              <span>{t('Click the image to place a hotspot.', '点击画面放置热点。')}</span>
              <div class="colors">
                {COLORS.map((color, i) => (
                  <button
                    aria-label={
                      t('Hotspot color ', '热点颜色 ') +
                      t(
                        ['blue', 'red', 'green', 'purple', 'black'][i],
                        ['蓝色', '红色', '绿色', '紫色', '黑色'][i],
                      )
                    }
                    aria-pressed={tour.color === color}
                    style={{ background: color }}
                    onClick={() => change({ ...tour, color })}
                  >
                    {tour.color === color && <I icon={Check} s={14} />}
                  </button>
                ))}
              </div>
              <button disabled={!step.spot} onClick={() => patch({ spot: null })}>
                <I icon={X} s={15} />
                {t('Remove', '移除')}
              </button>
            </>
          )}
        </div>
        <div class="captionBar">
          <label for="caption">
            {stepLabel} {pad(index + 1)} <span>/ {pad(steps.length)}</span>
          </label>
          <input
            id="caption"
            aria-label={t('Step caption', '步骤说明')}
            placeholder={t('Describe what to do here…', '输入这一步要做什么…')}
            value={step.caption}
            maxLength={240}
            onInput={(e) => patch({ caption: e.currentTarget.value }, 'caption' + index)}
            onBlur={() => (group.current = '')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.isComposing) {
                e.preventDefault()
                navigate(index + 1)
              }
            }}
          />
          <IconBtn
            icon={ChevronLeft}
            name={t('Previous step', '上一步')}
            disabled={!index}
            click={() => navigate(index - 1)}
          />
          <IconBtn
            icon={ChevronRight}
            name={t('Next step', '下一步')}
            disabled={index === steps.length - 1}
            click={() => navigate(index + 1)}
          />
        </div>
      </section>
      {notice && (
        <div class="toast" role="status">
          {notice}
        </div>
      )}
      {modal === 'export' && (
        <Modal name={t('Export demo', '导出演示')} close={close}>
          {formats.map((f) => (
            <button class="format" onClick={() => exportAs(f.key)}>
              <I icon={f.icon} s={24} />
              <span>
                <strong>{f.title}</strong>
                <small>{f.desc}</small>
              </span>
              <I icon={Download} s={17} />
            </button>
          ))}
          <p class="tip">
            {t(
              'Check every step before sharing. Redactions are baked into the images. Original video and audio are excluded.',
              '分享前请检查所有步骤。遮挡将直接写入图片，原始视频和音频不会导出。',
            )}
          </p>
        </Modal>
      )}
      {modal === 'preview' && (
        <Modal
          name={t('Preview', '预览')}
          close={() => {
            setPreview('')
            close()
          }}
          mode="preview"
        >
          <iframe
            sandbox="allow-scripts allow-modals"
            title={t('Interactive demo', '交互演示')}
            srcDoc={preview}
          />
        </Modal>
      )}
      {modal === 'add' && (
        <Modal name={t('Insert after this step', '在此步之后插入')} close={close}>
          <button class="format" onClick={() => setModal('source')}>
            <I icon={Film} />
            {t('Pick a frame from the video', '从录屏中选择一帧')}
          </button>
          <button class="format" onClick={() => picker.current?.click()}>
            <I icon={ImagePlus} />
            {t('Choose screenshots', '选择截图')}
          </button>
        </Modal>
      )}
      {modal === 'exit' && (
        <Modal name={t('Leave the editor?', '离开编辑器？')} close={close}>
          <p>
            {t(
              'Your work is only in this tab. Export HTML to reopen your demo later.',
              '作品仅保存在此标签页中。导出 HTML 后可随时重新编辑。',
            )}
          </p>
          <div class="actions">
            <button class="secondary" onClick={exit}>
              {t('Discard', '放弃更改')}
            </button>
            <button class="primary" onClick={() => exportAs('html')}>
              {t('Export HTML', '导出 HTML')}
            </button>
          </div>
        </Modal>
      )}
      {modal === 'source' && step.trace && (
        <TracePicker
          trace={step.trace}
          close={close}
          task={task}
          accept={(s, selected) => {
            patch({
              ...s,
              caption: step.caption,
              spot: step.spot,
              masks: step.masks,
              trace: { frames: step.trace!.frames, selected },
            })
          }}
        />
      )}
      {modal === 'source' && media && (
        <Picker
          media={media}
          at={step.time ?? 0}
          task={task}
          close={close}
          full={full}
          accept={(s, replace) => {
            if (replace) patch({ ...s, caption: step.caption, spot: step.spot, masks: step.masks })
            else insert([s])
          }}
        />
      )}
      {modal === 'detect' && (
        <Modal name={t('Detect steps again', '重新识别步骤')} close={close}>
          <p>
            {t(
              'Replace your current steps and edits with a fresh selection from the video. You can undo this.',
              '从原录屏中重新选取步骤，替换当前的步骤和编辑。此操作可撤销。',
            )}
          </p>
          <div class="segmented">
            {[t('Fewer', '精简'), t('Balanced', '均衡'), t('More', '详细')].map((s, i) => (
              <button aria-pressed={level === i} onClick={() => setLevel(i as 0 | 1 | 2)}>
                {s}
              </button>
            ))}
          </div>
          <div class="actions">
            <button class="primary" onClick={detect}>
              {t('Replace steps', '替换步骤')}
            </button>
          </div>
        </Modal>
      )}
    </main>
  )
}
