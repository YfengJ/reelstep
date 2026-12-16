import { useEffect, useRef, useState } from 'preact/hooks'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Download,
  FileCode2,
  FileText,
  Film,
  Languages,
  LockKeyhole,
  Monitor,
  MousePointer2,
  Pencil,
  RotateCcw,
  Star,
  Upload,
} from 'lucide'
import { example } from './example.ts'
import { pad, type Tour } from './model.ts'
import { Brand, I, IconBtn, repo, useText } from './ui.tsx'
export function Home({
  open,
  edit,
  record,
  zh,
  toggle,
}: {
  open: () => void
  edit: (tour: Tour) => void
  record: () => void
  zh: boolean
  toggle: () => void
}) {
  const t = useText()
  const [tour, setTour] = useState<Tour>()
  const [index, setIndex] = useState(0)
  const [hint, setHint] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    let alive = true
    document.fonts.load('800 48px "Bricolage Grotesque Variable"')
    document.fonts.load('700 30px "Manrope Variable"')
    example(zh).then((tour) => {
      if (alive) setTour(tour)
    })
    return () => {
      alive = false
      clearTimeout(timer.current)
    }
  }, [zh])
  const step = tour?.steps[index]
  const next = () => {
    setHint(false)
    setIndex((index + 1) % 4)
  }
  const canRecord = !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined'
  return (
    <div class="home">
      <header class="site wrap">
        <Brand />
        <nav>
          <a
            class="quiet"
            href={
              location.protocol === 'file:' || import.meta.env.DEV
                ? '#guide'
                : t('./guide.html', './guide-zh.html')
            }
            target={location.protocol === 'file:' || import.meta.env.DEV ? '_self' : '_blank'}
            rel="noreferrer"
          >
            {t('How it works', '如何使用')}
          </a>
          <button class="language" onClick={toggle}>
            <I icon={Languages} s={17} />
            {t('中文', 'EN')}
          </button>
          <a class="github" href={repo} target="_blank" rel="noreferrer">
            <I icon={Star} s={17} />
            {t('Star on GitHub', 'GitHub 加星')}
            <I icon={ArrowUpRight} s={16} />
          </a>
        </nav>
      </header>
      <main>
        <div class="hero wrap">
          <section class="pitch">
            <span class="eyebrow">
              <span class="signal"></span>
              {t('Open source · Local first', '开源 · 本地运行')}
            </span>
            <h1 aria-label={t('Make screen recordings clickable.', '让你的录屏变成可点击的交互演示。')}>
              {t('Make screen', '让你的录屏')}
              <br />
              {t('recordings', '变成可点击的')}
              <br />
              <em>
                {t('clickable.', '交互演示。')}
                <svg viewBox="0 0 354 27" preserveAspectRatio="none" aria-hidden="true">
                  <path
                    d="M4 20Q140 -4 347 11Q245 7 111 23"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </em>
            </h1>
            <p class="intro">
              {t(
                'Turn a video or screenshots into a guided demo. Share one HTML file that anyone can open offline.',
                '导入视频或截图，标出每一步该点哪里。分享一个 HTML 文件，任何人都能离线体验。',
              )}
            </p>
            <div class="actions">
              <button class="primary" onClick={open}>
                <I icon={Upload} />
                {t('Choose files', '选择文件')}
              </button>
              {canRecord && (
                <button class="secondary" onClick={record}>
                  <I icon={Monitor} />
                  {t('Record screen', '录制屏幕')}
                </button>
              )}
            </div>
            <p class="note">
              {t(
                'Drop a video, screenshots, trace.zip or Reelstep HTML.',
                '可拖入视频、截图、trace.zip 或 Reelstep HTML。',
              )}
            </p>
          </section>
          <section class="showcase" aria-label={t('Example walkthrough', '示例演示')}>
            <div class="demoHead">
              <span>
                <I icon={MousePointer2} s={17} />
                {t('Try the demo', '点击体验')}
              </span>
              <button onClick={() => tour && edit(tour)} disabled={!tour}>
                <I icon={Pencil} s={15} />
                {t('Edit this example', '编辑这个示例')}
              </button>
            </div>
            <div class="player">
              <div
                class="exampleScreen"
                onClick={() => {
                  if (!step?.spot) return next()
                  setHint(true)
                  clearTimeout(timer.current)
                  timer.current = window.setTimeout(() => setHint(false), 1800)
                }}
              >
                {step && (
                  <img src={step.src} alt={step.caption} width="1200" height="800" draggable={false} />
                )}
                {step?.spot && (
                  <button
                    key={index}
                    class="hot"
                    style={{ left: 100 * step.spot.x + '%', top: 100 * step.spot.y + '%' }}
                    onClick={(e) => {
                      e.stopPropagation()
                      next()
                    }}
                    aria-label={step.caption}
                  >
                    {hint && <span class="hint">{t('Click here', '点这里')}</span>}
                  </button>
                )}
              </div>
              <div class="demoNav">
                <span class="counter">
                  {pad(index + 1)} <span>/ 04</span>
                </span>
                <strong aria-live="polite">{step?.caption}</strong>
                <IconBtn
                  name={t('Previous step', '上一步')}
                  icon={ArrowLeft}
                  disabled={!index}
                  click={() => setIndex(index - 1)}
                />
                <IconBtn
                  name={index === 3 ? t('Replay', '重播') : t('Next step', '下一步')}
                  icon={index === 3 ? RotateCcw : ArrowRight}
                  click={next}
                />
              </div>
            </div>
          </section>
        </div>
        <section class="guide wrap" id="guide">
          <div class="sectionHead">
            <h2>{t('One recording, three ways to share.', '录制一次，三种分享方式。')}</h2>
            <span>
              <I icon={LockKeyhole} s={16} />
              {t('Files stay in your browser', '文件在浏览器本地处理')}
            </span>
          </div>
          <div class="ways">
            <article>
              <I icon={FileCode2} s={28} />
              <h3>{t('Clickable HTML', '交互式 HTML')}</h3>
              <p>
                {t(
                  'Let readers follow the dots at their own pace. Drop the file back here to edit it again.',
                  '读者可以按自己的节奏点选操作。把文件拖回这里就能继续编辑。',
                )}
              </p>
            </article>
            <article>
              <I icon={FileText} s={28} />
              <h3>{t('Markdown guide', 'Markdown 教程')}</h3>
              <p>
                {t(
                  'Get a README and a folder of annotated screenshots, ready for a repo or a wiki.',
                  '打包下载 README 和带标记的截图，放入项目仓库或知识库。',
                )}
              </p>
            </article>
            <article>
              <I icon={Film} s={28} />
              <h3>{t('Animated GIF', 'GIF 动图')}</h3>
              <p>
                {t(
                  'Show the same steps in a captioned loop, with a cursor that moves to each target.',
                  '让鼠标逐步移到对应位置，用带字幕的循环动图演示操作。',
                )}
              </p>
            </article>
          </div>
          <details>
            <summary>{t('How does it find the steps?', '怎么自动提取步骤？')}</summary>
            <p>
              {t(
                'Reelstep looks for pauses between screen changes and suggests targets for small, localized edits. Review those guesses, click to move a target and type a caption. For best results, pause briefly after each action.',
                'Reelstep 寻找画面变化之间的停顿，在局部变化处建议点击目标。请检查这些位置，点击画面调整标记，并填写说明。录制时每步稍作停顿效果更好。',
              )}
            </p>
          </details>
          <details>
            <summary>{t('What can I import?', '能导入哪些文件？')}</summary>
            <p>
              {t(
                'Choose a browser-playable video up to 10 minutes, or up to 60 screenshots at a time. Paste a screenshot with Ctrl/⌘ + V. The editor keeps your work in this tab until you export.',
                '支持浏览器可播放的 10 分钟以内的视频，或最多 60 张截图。按 Ctrl/⌘ + V 即可粘贴截图。请在关闭页面之前导出保存。',
              )}
            </p>
          </details>
          <details>
            <summary>
              {t('Can I use an existing Playwright test?', '已有 Playwright 测试可以直接用吗？')}
            </summary>
            <p>
              {t(
                'Drop a single-page Playwright trace.zip with screenshots enabled. Reelstep pairs recorded clicks with screencast images. Check each dot and redact private details before sharing. For precise control, use the Playwright helper in the GitHub repository.',
                '导入已开启截图的单页面 Playwright trace.zip，自动匹配点击坐标与画面。分享前请检查热点并遮挡隐私信息。需要精确控制时可使用仓库里的 Playwright 工具。',
              )}
            </p>
          </details>
          <details>
            <summary>{t('Can I use it without internet?', '没有网络也能使用吗？')}</summary>
            <p>
              {t(
                'Yes. Download the offline editor below and open it in a browser. Your exported HTML also includes everything the viewer needs. Click the print icon in the player for a PDF.',
                '可以。下载下方的离线编辑器，用浏览器打开即可。导出的 HTML 文件也包含所有需要的内容。点击播放器中的打印按钮可另存为 PDF。',
              )}
            </p>
          </details>
        </section>
      </main>
      <footer class="site wrap">
        <span>Reelstep · MIT</span>
        {location.protocol !== 'file:' && (
          <a
            href={
              import.meta.env.DEV ? repo + '/releases/latest/download/reelstep.html' : './reelstep.html'
            }
            download
          >
            <I icon={Download} s={16} />
            {t('Offline editor', '离线编辑器')}
          </a>
        )}
        <a href={repo + '/issues'} target="_blank" rel="noreferrer">
          {t('Feedback', '反馈')}
          <I icon={ArrowUpRight} s={16} />
        </a>
      </footer>
    </div>
  )
}
