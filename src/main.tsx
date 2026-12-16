import { render } from 'preact'
import { useState, useEffect, useRef } from 'preact/hooks'
import { Square } from 'lucide'
import { Home } from './home.tsx'
import { Editor } from './editor.tsx'
import { I, Language, Modal, type Task } from './ui.tsx'
import { clock, type Tour } from './model.ts'
import { load, record, type Recording } from './media.ts'
import './style.css'
import './editor.css'

const errors: Record<string, [string, string]> = {
  invalidTrace: [
    'Choose a Playwright trace.zip recorded with screenshots enabled.',
    '请选择开启截图的 Playwright trace.zip 文件。',
  ],
  tracePages: [
    'Use a trace from a single page and browser context so clicks can be matched to frames.',
    '请选择只包含单页面和单一浏览器上下文的测试记录，以便匹配点击位置。',
  ],
  traceClicks: [
    'No usable clicks. Record a trace with screenshots and at least one successful click.',
    '没有发现可用的点击。请开启截图，并至少成功点击一次。',
  ],
  traceSize: [
    'Use a shorter trace. Limits are 64 MiB compressed, 24 MiB of events and 48 MiB of selected images.',
    '请缩短测试记录。压缩包上限 64 MiB，事件记录上限 24 MiB，所选图片上限 48 MiB。',
  ],
  longVideo: [
    'Use a recording under 10 minutes. Trim the video or import screenshots instead.',
    '视频过长，请截取 10 分钟以内的片段，或使用截图。',
  ],
  invalidVideo: [
    'This browser could not decode the recording. Try an H.264 MP4 or VP8 WebM file.',
    '浏览器无法解码这段录屏，请尝试 H.264 MP4 或 VP8 WebM。',
  ],
  invalidImage: [
    'Could not read that screenshot. Try PNG or JPEG.',
    '无法读取截图，请尝试 PNG 或 JPEG。',
  ],
  invalidTour: [
    'This file does not contain a valid Reelstep walkthrough.',
    '这个文件不包含有效的 Reelstep 演示。',
  ],
  tooMany: ['A walkthrough can contain up to 60 steps.', '每个演示最多包含 60 步。'],
  tooBig: [
    'Editable HTML is limited to 96 MB. Try fewer frames or separate guides.',
    '可编辑的 HTML 文件最大为 96 MB，请减少画面或拆分教程。',
  ],
  format: [
    'Choose a video, screenshots, a Playwright trace.zip or a Reelstep HTML file.',
    '请选择一段录屏、一组截图、Playwright trace.zip 或 Reelstep HTML 文件。',
  ],
  record: [
    'Screen capture is unavailable. Try sharing a tab in a desktop browser or open a recording.',
    '当前无法录屏。请使用桌面浏览器共享标签页，或导入已有录屏。',
  ],
  memory: [
    'The browser ran out of space for that image. Try a smaller file.',
    '浏览器无法处理这么大的图片，请换用较小的文件。',
  ],
}
type Session = { tour: Tour; media?: Recording; sample?: boolean }
function App() {
  const [zh, setZh] = useState(
    () => location.hash === '#zh' || (location.hash !== '#en' && navigator.language.startsWith('zh')),
  )
  const t = (en: string, cn: string) => (zh ? cn : en)
  const [session, setSession] = useState<Session>()
  const [busy, setBusy] = useState<{ title: string; p: number; ctrl: AbortController }>()
  const [error, setError] = useState('')
  const [dropping, setDropping] = useState(false)
  const [traceNote, setTraceNote] = useState(false)
  const [capture, setCapture] = useState<{ stop: () => void; start: number }>()
  const [seconds, setSeconds] = useState(0)
  const picker = useRef<HTMLInputElement>(null)
  const task: Task = async (title, job) => {
    const ctrl = new AbortController()
    setBusy({ title, p: 0, ctrl })
    try {
      await job((p) => {
        if (!ctrl.signal.aborted) setBusy({ title, p, ctrl })
      }, ctrl.signal)
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : 'unknown')
    } finally {
      setBusy(undefined)
    }
  }
  function start(files: File[]) {
    if (!files.length) return
    task(t('Finding steps…', '正在提取步骤…'), async (progress, signal) => {
      const next = await load(files, progress, signal)
      if (signal.aborted) next.media?.dispose()
      else {
        setSession(next)
        setTraceNote(/\.zip$/i.test(files[0].name))
      }
    })
  }
  async function captureScreen() {
    try {
      const stop = await record(
        (file) => {
          setCapture(undefined)
          start([file])
        },
        () => {
          setCapture(undefined)
          setError('record')
        },
      )
      setCapture({ stop, start: Date.now() })
      setSeconds(0)
    } catch (e) {
      if (!(e instanceof Error && e.name === 'NotAllowedError')) setError('record')
    }
  }
  useEffect(() => {
    if (!capture) return
    const timer = window.setInterval(() => {
      const s = (Date.now() - capture.start) / 1000
      setSeconds(s)
      if (s >= 595) capture.stop()
    }, 250)
    return () => clearInterval(timer)
  }, [capture])
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh' : 'en'
    document.title = t(
      'Reelstep — Turn screen recordings into clickable demos',
      'Reelstep — 让录屏变成可点击的交互演示',
    )
  }, [zh])
  useEffect(() => {
    window.scrollTo(0, 0)
    return () => session?.media?.dispose()
  }, [session])
  useEffect(() => {
    const blocked = () => !!(session || busy || capture || error)
    function over(e: DragEvent) {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
        if (!blocked()) setDropping(true)
      }
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) setDropping(false)
    }
    function drop(e: DragEvent) {
      e.preventDefault()
      setDropping(false)
      if (!blocked() && e.dataTransfer) start([...e.dataTransfer.files])
    }
    function paste(e: ClipboardEvent) {
      if (!blocked() && e.clipboardData?.files.length) {
        e.preventDefault()
        start([...e.clipboardData.files])
      }
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
      window.removeEventListener('paste', paste)
    }
  }, [session, busy, capture, error, zh])
  const toggle = () => setZh(!zh)
  const msg = errors[error] ?? [
    'Something went wrong. Try fewer frames or a different file format.',
    '处理失败，请减少帧数或更换文件格式。',
  ]
  return (
    <Language.Provider value={zh}>
      <input
        ref={picker}
        aria-label={t('Source files', '源文件')}
        type="file"
        hidden
        multiple
        accept="video/*,image/png,image/jpeg,image/webp,image/avif,.html,.zip,.mov,.webm,.mp4"
        onChange={(e) => {
          const el = e.currentTarget
          start([...el.files!])
          el.value = ''
        }}
      />
      {!session ? (
        <Home
          zh={zh}
          toggle={toggle}
          edit={(tour) => setSession({ tour, sample: true })}
          open={() => picker.current?.click()}
          record={captureScreen}
        />
      ) : (
        <Editor
          zh={zh}
          toggle={toggle}
          initial={session.tour}
          sample={session.sample}
          media={session.media}
          task={task}
          exit={() => setSession(undefined)}
        />
      )}
      {dropping && <div class="drop">{t('Drop files to begin', '松开文件开始制作')}</div>}
      {traceNote && (
        <Modal name={t('Review the trace', '检查测试截图')} close={() => setTraceNote(false)}>
          <p>
            {t(
              'Dots come from recorded clicks. A screenshot can lag behind the action or show private information. Check each image, redact details and add captions before sharing.',
              '热点来自测试中的点击坐标。截图可能与点击有时差，也可能包含隐私信息。请逐步检查，遮挡敏感区域并添加说明后再分享。',
            )}
          </p>
          <div class="actions">
            <button class="primary" onClick={() => setTraceNote(false)}>
              {t('Review steps', '查看步骤')}
            </button>
          </div>
        </Modal>
      )}
      {capture && (
        <Modal name={t('Recording screen', '屏幕录制中')} close={capture.stop}>
          <p>
            {t(
              'Switch to your workflow and pause briefly between actions. Recording stops after 10 minutes. Audio is off.',
              '切到要演示的窗口，在每一步之间稍作停顿。最长录制 10 分钟，不含音频。',
            )}
          </p>
          <div class="rec">{clock(seconds)}</div>
          <button class="primary" onClick={capture.stop}>
            <I icon={Square} s={15} />
            {t('Stop & edit', '停止并编辑')}
          </button>
        </Modal>
      )}
      {busy && (
        <Modal name={busy.title} close={() => busy.ctrl.abort()}>
          <progress aria-label={busy.title} value={busy.p} max={1} />
          <p>
            {Math.round(100 * busy.p)}% · {t('Processing on this device', '在此设备上处理')}
          </p>
          <div class="actions">
            <button class="secondary" onClick={() => busy.ctrl.abort()}>
              {t('Cancel', '取消')}
            </button>
          </div>
        </Modal>
      )}
      {error && (
        <Modal name={t('Could not finish', '未能完成操作')} close={() => setError('')}>
          <p>{t(...msg)}</p>
          <div class="actions">
            <button class="primary" onClick={() => setError('')}>
              {t('Got it', '知道了')}
            </button>
          </div>
        </Modal>
      )}
    </Language.Provider>
  )
}
render(<App />, document.getElementById('app')!)
