import { cut, duration, pose } from './story'

const format = 'seasonal-flight/1'
const between = (n, min, max) => Number.isFinite(n) && n >= min && n <= max
const short = (s, max) => typeof s === 'string' && s.length <= max
const round = (n) => Math.round(n * 100) / 100
const visible = (l, t) => t >= l.from && t <= l.to
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const permitted = new Set([
  'name',
  'kind',
  'from',
  'to',
  'keys',
  'linear',
  'fade',
  'hidden',
  'shadow',
  'trimFeather',
  'route',
  'index',
  'text',
  'color',
])

// Projects only reference bundled artwork. Do not execute strings or load URLs from imported files.
export function readProject(data, media) {
  const { layers, lines } = data
  const valid = (value) => {
    if (!value) throw Error('Invalid trailer project')
  }
  valid(data.format === format && Array.isArray(layers) && layers.length > 0 && layers.length <= 500)
  const kinds = new Set(['text', 'shape', ...cut().layers.map((l) => l.kind)])
  for (const l of layers) {
    valid(l && Object.keys(l).every((k) => permitted.has(k)) && short(l.name, 100) && short(l.kind, 60))
    valid(kinds.has(l.kind) || Object.hasOwn(media, l.kind))
    valid(between(l.from, 0, duration) && between(l.to, l.from, duration) && l.from < l.to)
    valid(Array.isArray(l.keys) && l.keys.length && l.keys.length <= 500)
    let prev = -1
    for (const k of l.keys) {
      valid(Array.isArray(k) && k.length === 6 && k.every(Number.isFinite))
      const [t, x, y, w, a, o] = k
      valid(between(t, l.from, l.to) && t > prev && between(w, 1, 6000) && between(o, 0, 1))
      valid(Math.abs(x) <= 6000 && Math.abs(y) <= 6000 && Math.abs(a) <= 3600)
      prev = t
    }
    if (['stamp', 'place', 'breeze'].includes(l.kind))
      valid(Number.isInteger(l.route) && between(l.route, 0, 7))
    if (l.kind === 'breeze') valid(Number.isInteger(l.index) && between(l.index, 0, 7))
    if (l.kind === 'text') valid(short(l.text, 48))
    if (['shape', 'text'].includes(l.kind)) valid(short(l.color, 7) && /^#[\da-f]{6}$/i.test(l.color))
    if ('fade' in l) valid(between(l.fade, 0, duration))
    for (const prop of ['hidden', 'linear', 'shadow', 'trimFeather'])
      if (prop in l) valid(typeof l[prop] === 'boolean')
  }
  valid(Array.isArray(lines) && lines.length <= 100)
  for (const line of lines)
    valid(
      Array.isArray(line) &&
        line.length === 3 &&
        between(line[0], 0, duration) &&
        between(line[1], line[0], duration) &&
        short(line[2], 100),
    )
  return { layers, lines }
}

function saveFile(blob, name) {
  const link = document.createElement('a')
  link.download = '四季航迹-' + name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function createEditor({
  $,
  canvas,
  story,
  media,
  images,
  ready,
  loadArt,
  time,
  seek,
  redraw,
  notify,
  music,
}) {
  const undo = [],
    redo = []
  const fields = ['x', 'y', 'width', 'angle', 'opacity']
  let selected = 2,
    drag = null,
    open = false
  const layer = () => story.layers[selected]
  const instant = () => round(time())
  const keyAt = (l, t) => l.keys.findIndex((k) => Math.abs(k[0] - t) < 0.005)
  function snapshot() {
    return { data: structuredClone(story), selected, time: time() }
  }
  function remember() {
    undo.push(snapshot())
    if (undo.length > 50) undo.shift()
    redo.length = 0
  }
  function restore(past, future) {
    if (!past.length) return
    music.pause()
    future.push(snapshot())
    const previous = past.pop()
    Object.assign(story, previous.data)
    selected = previous.selected
    seek(previous.time)
  }
  $('undo').onclick = () => restore(undo, redo)
  $('redo').onclick = () => restore(redo, undo)
  $('edit').onclick = () => {
    music.pause()
    open = !open
    $('app').classList.toggle('editing', open)
    $('desk').hidden = !open
    $('edit').setAttribute('aria-pressed', String(open))
    $('edit').querySelector('span').textContent = open ? '退出编辑' : '编辑分镜'
    seek(time())
  }

  function showPose(l, t) {
    const values = pose(l, t)
    const [x, y, w, r] = values
    fields.forEach((name, i) => ($(name).value = round(values[i] * (i === 4 ? 100 : 1))))
    const box = $('bounds')
    box.hidden = l.hidden || !visible(l, t)
    const art = images[l.kind]
    const height = art ? (w * art.height) / art.width : w * (['text', 'shape'].includes(l.kind) ? 0.12 : 9 / 16)
    Object.assign(box.style, {
      left: x / 12.8 + '%',
      top: y / 7.2 + '%',
      width: w / 12.8 + '%',
      height: height / 7.2 + '%',
      transform: 'translate(-50%,-50%) rotate(' + r + 'deg)',
    })
  }

  function sync() {
    $('bounds').hidden = true
    if (!open) return
    $('desk').inert = !music.paused
    if (!music.paused) return
    const t = instant()
    if (!layer() || !visible(layer(), t)) {
      const i = story.layers.findLastIndex((l) => visible(l, t) && !l.hidden && images[l.kind])
      selected =
        i >= 0
          ? i
          : Math.max(
              0,
              story.layers.findLastIndex((l) => visible(l, t)),
            )
    }
    const l = layer()
    const caption = story.lines.findIndex(([from, to]) => t >= from && t <= to)
    $('line').replaceChildren(
      new Option('跳转到一句旁白…', '-1'),
      ...story.lines.map(([at, , text], i) => new Option(at.toFixed(2) + 's · ' + text, i)),
    )
    $('line').value = caption
    $('caption').disabled = caption < 0
    $('caption').value = story.lines[caption]?.[2] ?? ''
    $('layers').replaceChildren()
    for (const current of [true, false]) {
      const group = document.createElement('optgroup')
      group.label = current ? '此刻的图层 · 从上到下' : '其他时段 · 选择后跳转'
      for (let i = story.layers.length - 1; i >= 0; i--) {
        const item = story.layers[i]
        if (visible(item, t) === current)
          group.append(
            new Option((item.hidden ? '[隐藏] ' : '') + item.name + ' · ' + item.from.toFixed(2) + 's', i),
          )
      }
      $('layers').append(group)
    }
    $('layers').value = selected
    $('undo').disabled = !undo.length
    $('redo').disabled = !redo.length
    $('raise').disabled = selected === story.layers.length - 1
    $('lower').disabled = selected === 0
    $('remove').disabled = story.layers.length === 1
    $('hide').textContent = l.hidden ? '显示' : '隐藏'
    $('from').value = l.from
    $('to').value = l.to
    $('moment').value = t
    $('copy').parentElement.hidden = l.kind !== 'text'
    $('copy').value = l.text ?? ''
    $('color').parentElement.hidden = !['shape', 'text'].includes(l.kind)
    $('color').value = l.color ?? '#173e32'
    const idx = keyAt(l, t)
    $('drop').disabled = l.keys.length === 1 || idx < 0
    $('insert').disabled = idx >= 0 || !visible(l, t) || l.keys.length >= 500
    $('keys').replaceChildren(
      ...l.keys.map(([at], i) => {
        const b = document.createElement('button')
        b.textContent = at.toFixed(2) + 's'
        b.setAttribute('aria-current', String(i === idx))
        b.onclick = () => seek(at)
        return b
      }),
    )
    showPose(l, t)
  }
  function edit(callback) {
    remember()
    callback(layer())
    sync()
    redraw()
  }
  $('layers').onchange = (e) => {
    selected = +e.target.value
    if (visible(layer(), instant())) sync()
    else seek(layer().keys[0][0])
  }
  $('hide').onclick = () => edit((l) => (l.hidden = !l.hidden))
  $('remove').onclick = () =>
    edit(() => {
      story.layers.splice(selected, 1)
      selected = Math.max(0, selected - 1)
    })
  function move(delta) {
    edit((l) => {
      story.layers.splice(selected, 1)
      selected += delta
      story.layers.splice(selected, 0, l)
    })
  }
  $('raise').onclick = () => move(1)
  $('lower').onclick = () => move(-1)
  $('copy').onchange = (e) =>
    edit((l) => {
      l.text = e.target.value
      l.name = l.text || '文字'
    })
  $('color').onchange = (e) => edit((l) => (l.color = e.target.value))
  function key(l, t) {
    const i = keyAt(l, t)
    if (i >= 0) return l.keys[i]
    const k = [t, ...pose(l, t)]
    l.keys.push(k)
    l.keys.sort((a, b) => a[0] - b[0])
    return k
  }
  function canWrite() {
    if (!visible(layer(), instant())) {
      notify('请先跳转到图层所在时段')
      return false
    }
    if (layer().keys.length >= 500 && keyAt(layer(), instant()) < 0) {
      notify('单个图层最多可设 500 帧')
      return false
    }
    return true
  }
  $('insert').onclick = () => edit((l) => key(l, instant()))
  $('drop').onclick = () => edit((l) => l.keys.splice(keyAt(l, instant()), 1))
  for (const [i, id] of fields.entries()) {
    $(id).onchange = () => {
      const input = $(id)
      if (!canWrite() || !input.value) return sync()
      const v = clamp(+input.value, +input.min, +input.max)
      edit((l) => (key(l, instant())[i + 1] = round(v) / (i === 4 ? 100 : 1)))
    }
  }
  $('moment').onchange = (e) => {
    const l = layer(),
      i = keyAt(l, instant())
    const value = round(clamp(+e.target.value, l.from, l.to))
    if (i >= 0 && keyAt(l, value) < 0) {
      remember()
      l.keys[i][0] = value
      l.keys.sort((a, b) => a[0] - b[0])
    }
    seek(value)
  }
  // Stretch key times along with the layer. Reject edits that would merge two handles.
  for (const id of ['from', 'to']) {
    $(id).onchange = () => {
      const l = layer()
      const from = round(+$('from').value),
        to = round(+$('to').value)
      const times = l.keys.map((k) => round(from + ((k[0] - l.from) * (to - from)) / (l.to - l.from)))
      if (from < 0 || to > duration || from >= to || new Set(times).size !== times.length) {
        notify('请设置有效的入点和出点，关键帧不能重叠。')
        return sync()
      }
      remember()
      l.from = from
      l.to = to
      l.keys.forEach((k, i) => (k[0] = times[i]))
      seek(clamp(instant(), from, to))
    }
  }

  canvas.onpointerdown = (e) => {
    if (!open || !music.paused || !e.isPrimary || e.button !== 0 || layer().hidden || !canWrite()) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    const [x, y] = pose(layer(), instant())
    drag = { x, y, clientX: e.clientX, clientY: e.clientY, scale: 1280 / canvas.getBoundingClientRect().width }
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    if (!drag.k) {
      remember()
      drag.k = key(layer(), instant())
    }
    drag.k[1] = clamp(round(drag.x + (e.clientX - drag.clientX) * drag.scale), -6000, 6000)
    drag.k[2] = clamp(round(drag.y + (e.clientY - drag.clientY) * drag.scale), -6000, 6000)
    showPose(layer(), instant())
    redraw()
  }
  canvas.onlostpointercapture = () => {
    drag = null
    sync()
  }

  async function add(kind) {
    if (story.layers.length >= 500) return notify('工程最多可添加 500 个图层。')
    const isText = kind === 'text',
      isShape = kind === 'shape'
    if (!isText && !isShape) {
      try {
        await ready(kind)
      } catch {
        return notify('无法解码插画，请换一张重试。')
      }
    }
    const t = Math.min(instant(), 89.5)
    const l = {
      kind,
      name: isText ? '四季航迹' : isShape ? '色带' : kind,
      from: t,
      to: Math.min(t + 4, 90),
      keys: [
        [t, 640, 360, isText || isShape ? 720 : kind.startsWith('plate_') ? 1280 : 320, 0, isShape ? 0.8 : 1],
      ],
    }
    if (isText || isShape) l.color = isText ? '#153f32' : '#fff6df'
    if (isText) l.text = l.name
    remember()
    selected = story.layers.push(l) - 1
    seek(t)
  }
  $('addText').onclick = () => add('text')
  $('addShape').onclick = () => add('shape')
  const categories = {
    全部: /.*/,
    风景: /^(plate_|lay|route|thumb)/,
    白鸟: /^bird/,
    人物: /^hero/,
    花草与动物: /^(ani|flo|veg|fg|sea)/,
    手帐与道具: /^(stamp|prop|ui|post|compass|mail)/,
    天空与光影: /^(sky|cloud|tr|wx|fx)/,
  }
  const names = Object.keys(media).filter((k) => !['paper', 'atlas', 'grass'].includes(k))
  for (const group of Object.keys(categories)) $('filter').add(new Option(group))
  function gallery() {
    const pattern = categories[$('filter').value]
    $('sheets').replaceChildren(
      ...names
        .filter((k) => pattern.test(k))
        .map((k) => {
          const b = document.createElement('button')
          const img = new Image()
          img.loading = 'lazy'
          img.alt = ''
          img.src = media[k]
          b.append(img, k)
          b.onclick = () => {
            $('gallery').close()
            add(k)
          }
          return b
        }),
    )
    $('sheets').scrollTop = 0
  }
  $('filter').onchange = gallery
  $('library').onclick = () => {
    gallery()
    $('gallery').showModal()
  }
  $('dismiss').onclick = () => $('gallery').close()

  $('line').onchange = () => {
    const line = story.lines[+$('line').value]
    if (!line) return sync()
    if ($('cc').getAttribute('aria-pressed') === 'false') $('cc').click()
    seek((line[0] + line[1]) / 2)
  }
  $('caption').onchange = (e) => {
    const line = story.lines[+$('line').value]
    if (line) edit(() => (line[2] = e.target.value))
  }
  $('srt').onclick = () => {
    const clock = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',')
    const cues = story.lines.map(([a, b, text], i) => [i + 1, clock(a) + ' --> ' + clock(b), text].join('\r\n'))
    saveFile(
      new Blob(['\uFEFF', cues.join('\r\n\r\n'), '\r\n'], { type: 'application/x-subrip' }),
      '中文字幕.srt',
    )
  }

  function project() {
    return JSON.stringify({ format, ...story })
  }
  $('save').onclick = () => saveFile(new Blob([project()], { type: 'application/json' }), '分镜.json')
  $('png').onclick = () =>
    canvas.toBlob((blob) => {
      if (blob) saveFile(blob, '画面-' + instant().toFixed(2) + '.png')
      else notify('未能导出当前画面。')
    })
  $('offline').onclick = () => {
    // Serialize the pristine template, without editor state or a second copy of the running UI.
    const html = document.documentElement.cloneNode(true)
    html.querySelector('#app').replaceChildren()
    html.querySelector('#app').removeAttribute('class')
    html.querySelector('#project').textContent = project().replaceAll('<', '\\u003c')
    saveFile(
      new Blob(['<!doctype html>\n', html.outerHTML], { type: 'text/html;charset=utf-8' }),
      '宣传片.html',
    )
  }
  $('load').onclick = () => $('file').click()
  $('file').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      if (file.size > 10 * 1024 ** 2) throw Error('Project too large')
      const next = readProject(JSON.parse(await file.text()), media)
      await loadArt(next)
      music.pause()
      remember()
      Object.assign(story, next)
      selected = -1
      seek(time())
      notify('分镜已导入，可撤销本次导入。')
    } catch {
      notify('导入失败。请选择本版导出的有效工程 JSON。')
    }
  }
  return {
    get active() {
      return open
    },
    sync,
  }
}
