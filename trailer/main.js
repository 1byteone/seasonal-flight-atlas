import { chapters, cut, duration, number, clamp } from './story'
import { filmPainter } from './paint'
import { createEditor, readProject } from './editor'

const $ = (id) => document.getElementById(id)
$('app').append($('shell').content.cloneNode(true))
const { images: media, stills } = JSON.parse($('art').textContent)
const canvas = $('film'),
  music = $('music'),
  cinema = $('cinema')
const renderMode = location.hash === '#render'
const reduced = !renderMode && matchMedia('(prefers-reduced-motion: reduce)').matches
const embedded = parent !== window && location.hash === '#game'
const images = Object.create(null)
canvas.width = renderMode || innerWidth >= 750 ? 1920 : 1280
canvas.height = (canvas.width * 9) / 16

async function ready(key) {
  if (images[key]) return
  const img = new Image()
  img.src = media[key]
  await img.decode()
  images[key] = img
}
async function loadArt(story) {
  const used = new Set(['atlas', 'paper', 'grass', ...Array.from({ length: 8 }, (_, i) => 'stamp' + i)])
  for (const layer of story.layers) if (Object.hasOwn(media, layer.kind)) used.add(layer.kind)
  await Promise.all([...used].map(ready))
}
function fail(error) {
  console.error(error)
  const retry = document.createElement('button')
  retry.textContent = '重新载入'
  retry.onclick = () => location.reload()
  $('loading').hidden = false
  $('loading').replaceChildren('影片加载失败，请确认 HTML 文件完整。', retry)
}
let notice
function notify(message) {
  clearTimeout(notice)
  $('status').hidden = false
  $('status').textContent = message
  notice = setTimeout(() => ($('status').hidden = true), 3200)
}
const stamp = (t) => number(Math.floor(t / 60)) + ':' + number(Math.floor(t % 60))
const indexAt = (t) => chapters.findLastIndex(([from]) => from <= t)

function configureLinks() {
  function back() {
    music.pause()
    parent.postMessage('seasonal-flight:close', location.origin)
  }
  for (const link of document.querySelectorAll('.game')) {
    if (location.protocol !== 'file:') link.href = '/'
    if (embedded) {
      link.firstChild.textContent = '返回游戏'
      link.onclick = (e) => {
        e.preventDefault()
        back()
      }
    }
  }
  if (embedded)
    document.addEventListener('keydown', (e) => {
      if (
        e.key !== 'Escape' ||
        $('gallery').open ||
        document.fullscreenElement ||
        cinema.classList.contains('expanded')
      )
        return
      e.preventDefault()
      back()
    })
}

async function start() {
  configureLinks()
  const saved = JSON.parse($('project').textContent)
  let story = saved ? readProject(saved, media) : cut()
  await loadArt(story)
  const paint = filmPainter(canvas, images, reduced)
  paint(story, 0)
  $('loading').hidden = true
  if (renderMode) {
    window.useProject = async (data) => {
      const next = readProject(data, media)
      await loadArt(next)
      story = next
    }
    window.renderAt = (t) => paint(story, t)
    return
  }

  let captions = true,
    raf = 0,
    last = -1,
    current = -1,
    idle
  let editor
  const time = () => Math.min(duration, music.currentTime)
  const finished = () => music.ended || time() >= duration
  const redraw = () => paint(story, time(), captions)
  function seek(seconds) {
    music.currentTime = Math.min(duration, Math.max(0, seconds))
    update(true)
  }
  function icon(id, shape, label, hotkey) {
    const button = $(id)
    button.querySelector('use').setAttribute('href', '#i-' + shape)
    button.setAttribute('aria-label', label)
    button.title = label + '（' + hotkey + '）'
  }
  function setControls() {
    const end = finished()
    const paused = music.paused
    icon('play', end ? 'repeat' : paused ? 'play' : 'pause', end ? '重播' : paused ? '播放' : '暂停', '空格')
    $('curtain').hidden = editor?.active || !paused || (!end && time() > 0.01)
    $('curtain').classList.toggle('finished', end)
    $('watch').lastChild.textContent = end ? '重播' : '播放宣传片'
    $('watch')
      .querySelector('use')
      .setAttribute('href', end ? '#i-repeat' : '#i-play')
    $('curtain').querySelector('a').hidden = !end
  }
  function update(force = false) {
    const t = time()
    if (!force && t === last) return
    const i = indexAt(t)
    if (current !== i) {
      $('chapters').children[current]?.removeAttribute('aria-current')
      $('chapters').children[i].setAttribute('aria-current', 'true')
      $('scene').textContent = number(i + 1) + '  ·  ' + chapters[i][1]
      current = i
    }
    if (Math.floor(t) !== Math.floor(last) || force) {
      $('time').textContent = stamp(t)
      $('seek').setAttribute('aria-valuetext', stamp(t) + '，' + chapters[i][1])
    }
    last = t
    $('seek').value = t
    $('seek').style.setProperty('--progress', (100 * t) / duration + '%')
    redraw()
    if (force) {
      setControls()
      editor?.sync()
    }
  }
  function frame() {
    if (music.paused) return
    // Limit redraws on high refresh displays. Always sample the actual audio clock.
    if (Math.abs(time() - last) >= 1 / 64) update()
    raf = requestAnimationFrame(frame)
  }
  function wake() {
    clearTimeout(idle)
    cinema.classList.remove('idle')
    if (!music.paused)
      idle = setTimeout(() => {
        if (document.fullscreenElement || cinema.classList.contains('expanded')) cinema.classList.add('idle')
      }, 2300)
  }
  async function toggle() {
    if (!music.paused) {
      music.pause()
      return
    }
    if (finished()) seek(0)
    try {
      await music.play()
    } catch (error) {
      if (error.name !== 'AbortError') notify('声音未能启动，请再次点按播放。')
    }
  }
  music.onplay = () => {
    cancelAnimationFrame(raf)
    setControls()
    editor.sync()
    wake()
    frame()
  }
  music.onpause = music.onended = () => {
    cancelAnimationFrame(raf)
    wake()
    update(true)
  }
  music.onerror = () => fail(music.error)
  $('play').onclick = $('watch').onclick = toggle
  canvas.onclick = () => {
    if (!editor.active) toggle()
  }
  $('seek').oninput = (e) => seek(+e.target.value)
  $('seek').onpointermove = (e) => {
    if (e.pointerType === 'touch') return
    const r = e.target.getBoundingClientRect()
    const u = clamp((e.clientX - r.left) / r.width)
    $('hint').textContent = stamp(u * duration) + '  ' + chapters[indexAt(u * duration)][1]
    $('hint').style.left = 'clamp(80px,' + u * 100 + '%,100% - 80px)'
    $('hint').hidden = false
  }
  $('seek').onpointerleave = () => ($('hint').hidden = true)
  $('speed').onchange = (e) => (music.playbackRate = +e.target.value)
  $('volume').oninput = (e) => {
    music.volume = +e.target.value
    music.muted = false
  }
  $('mute').onclick = () => {
    if (!music.volume) {
      music.volume = 0.75
      music.muted = false
    } else music.muted = !music.muted
  }
  music.onvolumechange = () => {
    const volume = music.muted ? 0 : music.volume
    icon('mute', volume ? 'sound' : 'quiet', volume ? '静音' : '取消静音', 'M')
    $('volume').value = volume
    $('volume').style.setProperty('--progress', 100 * volume + '%')
  }
  $('cc').onclick = () => {
    captions = !captions
    $('cc').setAttribute('aria-pressed', String(captions))
    redraw()
  }
  function fullscreen() {
    const active = !!document.fullscreenElement || cinema.classList.contains('expanded')
    icon('full', active ? 'small' : 'full', active ? '退出全屏' : '全屏', 'F')
    wake()
  }
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (cinema.classList.contains('expanded')) cinema.classList.remove('expanded')
      else await cinema.requestFullscreen()
    } catch {
      cinema.classList.toggle('expanded')
    }
    fullscreen()
  }
  document.onfullscreenchange = fullscreen
  cinema.addEventListener('pointermove', wake)
  cinema.addEventListener('pointerdown', wake)
  cinema.addEventListener('focusin', wake)
  for (const [i, [at, title]] of chapters.entries()) {
    const b = document.createElement('button'),
      thumb = new Image(),
      code = document.createElement('time')
    thumb.src = stills[i]
    thumb.alt = ''
    code.textContent = stamp(at)
    b.append(thumb, code, title)
    b.onclick = () => {
      seek(at)
      if (cinema.getBoundingClientRect().top < 0) cinema.scrollIntoView({ block: 'start' })
    }
    $('chapters').append(b)
    if (i > 0) {
      const tick = document.createElement('i')
      tick.style.left = (at / duration) * 100 + '%'
      $('ticks').append(tick)
    }
  }
  editor = createEditor({ $, canvas, story, media, images, ready, loadArt, time, seek, redraw, notify, music })
  document.addEventListener('keydown', (e) => {
    if ($('gallery').open || e.altKey || e.metaKey || e.ctrlKey) return
    if (e.key === 'Escape' && cinema.classList.contains('expanded')) {
      $('full').click()
      return
    }
    if (e.target.matches('input,select,textarea')) return
    if (e.key === ' ' && e.target.matches('button,a') && e.target.matches(':focus-visible')) return
    const actions = {
      ' ': toggle,
      ArrowLeft: () => seek(time() - 5),
      ArrowRight: () => seek(time() + 5),
      f: () => $('full').click(),
      m: () => $('mute').click(),
      c: () => $('cc').click(),
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (Object.hasOwn(actions, key)) {
      e.preventDefault()
      actions[key]()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) music.pause()
  })
  $('transport').inert = false
  update(true)
  if (embedded) {
    $('edit').hidden = true
    parent.postMessage('seasonal-flight:ready', location.origin)
  }
  if (music.error) fail(music.error)
}
start().catch(fail)
