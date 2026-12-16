// Deliberately standalone. This source also runs inside a downloaded file.
;(() => {
  const $ = (id) => document.getElementById(id)
  const { title, lang, color, steps } = JSON.parse($('reelstep-data').textContent)
  const zh = lang === 'zh'
  const label = (en, cn) => (zh ? cn : en)
  const last = steps.length - 1
  const start = Number(location.hash.match(/^#step-(\d+)$/)?.[1])
  let index = start > 0 && start <= steps.length ? start - 1 : 0
  let auto = false
  let timer
  const name = title || label('Walkthrough', '操作演示')
  document.documentElement.style.setProperty('--accent', color)
  $('title').textContent = name
  $('prev').ariaLabel = label('Previous step', '上一步')
  $('print').ariaLabel = label('Print guide', '打印教程')
  $('print').title = $('print').ariaLabel
  $('print').onclick = () => window.print()
  const stepName = (i) => steps[i].caption || label('Step ', '步骤 ') + (i + 1)
  function render() {
    clearTimeout(timer)
    const frame = steps[index]
    const done = index === last
    const action = done ? label('Replay', '重播') : label('Next', '下一步')
    $('frame').src = frame.src
    $('frame').alt = stepName(index)
    $('stage').style.setProperty('--ratio', frame.width / frame.height)
    $('target').hidden = !frame.spot
    if (frame.spot) {
      $('target').style.left = 100 * frame.spot.x + '%'
      $('target').style.top = 100 * frame.spot.y + '%'
      $('target').ariaLabel = stepName(index) + ' · ' + action
    }
    $('caption').textContent = stepName(index)
    $('count').textContent = index + 1 + ' / ' + steps.length
    $('bar').style.width = (100 * (index + 1)) / steps.length + '%'
    $('prev').disabled = index === 0
    $('next').textContent = action + (done ? ' ↺' : ' →')
    $('play').textContent = auto ? 'Ⅱ' : '▶'
    $('play').ariaLabel = auto ? label('Pause', '暂停') : label('Autoplay', '自动播放')
    $('play').title = $('play').ariaLabel
    if (auto)
      timer = setTimeout(
        () => {
          if (done) auto = false
          else index++
          render()
        },
        Math.max(2600, frame.caption.length * (zh ? 220 : 80)),
      )
  }
  function go(n) {
    auto = false
    index = Math.min(last, Math.max(0, n))
    render()
  }
  $('play').onclick = () => {
    auto = !auto
    if (auto && index === last) index = 0
    render()
  }
  $('target').onclick = $('next').onclick = () => go((index + 1) % steps.length)
  $('prev').onclick = () => go(index - 1)
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    switch (event.key) {
      case 'ArrowLeft':
        go(index - 1)
        break
      case 'ArrowRight':
        $('next').click()
        break
      case 'Home':
        go(0)
        break
      case 'End':
        go(last)
        break
      case ' ':
        if (document.activeElement.tagName === 'BUTTON') return
        $('play').click()
        break
      default:
        return
    }
    event.preventDefault()
  })
  function fit() {
    document.documentElement.style.setProperty(
      '--available',
      Math.max(100, innerHeight - $('top').offsetHeight - $('bottom').offsetHeight - 38) + 'px',
    )
  }
  new ResizeObserver(fit).observe($('bottom'))
  window.addEventListener('resize', fit)
  for (const [i, f] of steps.entries()) {
    const section = document.createElement('section')
    const h = document.createElement('h2')
    h.textContent = i + 1 + '. ' + stepName(i)
    const image = document.createElement('img')
    image.src = f.src
    image.alt = stepName(i)
    const wrap = document.createElement('div')
    wrap.append(image)
    if (f.spot) {
      const dot = document.createElement('b')
      dot.style.left = f.spot.x * 100 + '%'
      dot.style.top = f.spot.y * 100 + '%'
      wrap.append(dot)
    }
    section.append(h, wrap)
    $('paper').append(section)
  }
  render()
  fit()
})()
