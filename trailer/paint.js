import { atlasScenes } from '../src/data/atlasScenes'
import { drawBird } from '../src/flight/bird'
import { makeFlight, hash } from '../src/flight/world'
import { observation, flightDeck } from './flights'
import { pose, clamp, ease, pulse, number } from './story'

const serif = '"Noto Serif SC", "Songti SC", "STSong", SimSun, serif'
const script = 'STKaiti, KaiTi, "Kaiti SC", ' + serif
const roman = 'Georgia, "Times New Roman", serif'
const sans = '"Microsoft YaHei","PingFang SC",sans-serif'
const ink = '#183e32',
  paper = '#fff9e9',
  red = '#ab452b'
const tau = 2 * Math.PI

export function filmPainter(canvas, images, reduced) {
  const c = canvas.getContext('2d', { alpha: false })
  const flight = flightDeck(images, canvas.width)
  const ratio = canvas.width / 1280
  function draw(img, x, y, w, h = (w * img.height) / img.width) {
    c.drawImage(img, x - w / 2, y - h / 2, w, h)
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function line(x, y, ex, ey, color = paper, w = 1) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(ex, ey)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  function disk(x, y, r, color, stroke = 0) {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    if (stroke) {
      c.strokeStyle = color
      c.lineWidth = stroke
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  function text(str, x, y, size, color = paper, face = serif, weight = 500, tracking = 0, align = 'center') {
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px ' + face
    c.letterSpacing = tracking + 'px'
    c.fillText(str, x, y)
  }
  function gradient(coords, colors) {
    const g = c.createLinearGradient(...coords)
    for (const [t, v] of colors) g.addColorStop(t, v)
    rect(0, 0, 1280, 720, g)
  }
  function shade() {
    gradient(
      [0, 0, 0, 315],
      [
        [0, '#0c251fc7'],
        [1, '#0c251f00'],
      ],
    )
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    rect(x - r, y - r, 2 * r, 2 * r, g)
  }
  function motes(t, seed, count, color, fall) {
    for (let i = 0; i < count; i++) {
      const z = hash(seed, i, 1)
      const x = ((hash(seed, i, 2) * 1560 + t * (fall ? 44 : 9) * (1 + z)) % 1560) - 140
      const y =
        ((hash(seed, i, 3) * 840 + 8400 + t * (fall ? 42 : -17) * (1 + z) + 25 * Math.cos(i + t * 1.4)) % 840) -
        60
      c.save()
      c.globalAlpha *= 0.25 + 0.56 * (0.5 + 0.5 * Math.sin(t * 1.8 + i))
      if (fall) {
        c.translate(x, y)
        c.rotate(t * 2.1 + i)
        c.beginPath()
        c.ellipse(0, 0, 2 + 8 * z, 1 + 4 * z * Math.abs(Math.cos(t * 2.4 + i)), 0, 0, tau)
        c.fillStyle = color
        c.fill()
      } else {
        if (z > 0.65) glow(x, y, 12 * z, '#ffd780b0')
        disk(x, y, 1 + z * 2, color)
      }
      c.restore()
    }
  }
  function title(t) {
    // Logo and seal sit on the lit portion of the paper. Keep the right half clear for the bird.
    text('空 中 田 野 志', 626, 208, 27, ink, serif, 600, 5)
    line(404, 207, 489, 207, '#8c6034', 1.7)
    line(769, 207, 854, 207, '#8c6034', 1.7)
    text('四季航迹', 610, 353, 141, ink, script, 700, 5)
    c.save()
    c.translate(938, 375)
    c.rotate(0.045)
    rect(-20, -38, 40, 76, red)
    c.strokeStyle = '#f8ddad'
    c.lineWidth = 1
    c.strokeRect(-17, -35, 34, 70)
    text('白', 0, -15, 25, paper, script, 600)
    text('鸟', 0, 15, 25, paper, script, 600)
    c.restore()
    text('SEASONAL FLIGHT ATLAS', 630, 493, 23, ink, roman, 500, 8)
    if (t > 83) {
      c.globalAlpha *= ease((t - 85.25) / 0.75)
      text('seasonal-flight-atlas.vercel.app', 635, 578, 27, ink, roman, 'italic', 1.3)
    }
  }
  function routePath(t) {
    const p = ease((t - 8.55) / 7.1)
    const xy = (u) => [166 + 981 * u, 498 - 289 * u - 145 * Math.sin(u * 6.28) - 59 * Math.sin(u * 10)]
    c.lineCap = 'round'
    c.setLineDash([7, 10])
    c.beginPath()
    for (let i = 0; i <= Math.floor(200 * p); i++) c.lineTo(...xy(i / 200))
    c.strokeStyle = red
    c.lineWidth = 4.5
    c.stroke()
    c.setLineDash([])
    for (let i = 0; i < 8; i++)
      if (p >= i / 7) {
        disk(...xy(i / 7), 10, paper)
        disk(...xy(i / 7), 6, red)
      }
    const [x, y] = xy(p)
    const [nx, ny] = xy(p + 0.01)
    c.translate(x, y)
    const z = 2.8 + ease((t - 10.7) / 2) * 2.3
    c.scale(z, z)
    drawBird(
      c,
      {
        ...makeFlight(),
        x: 0,
        y: 0,
        angle: Math.atan2(ny - y, nx - x) + Math.PI / 2,
        time: t,
        phase: t * 10,
        stroke: 0.79,
        bank: Math.sin(t * 2) * 0.3,
      },
      reduced,
    )
  }
  function catalogue(t) {
    rect(0, 0, 1280, 720, '#fcf3dce8')
    c.globalAlpha *= 1 - ease((t - 21.55) / 1.05)
    text('八条航线', 640, 83, 43, ink, serif, 650, 7)
    line(302, 83, 479, 83, '#a48459')
    line(794, 83, 971, 83, '#a48459')
    text('FLIGHT  ATLAS     /     01 — 08', 640, 136, 16, red, roman, 600, 3)
  }
  function stamp(i) {
    c.shadowColor = '#352a1c55'
    c.shadowOffsetY = 16
    c.shadowBlur = 34
    draw(images['stamp' + i], 640, 310, 1034)
    c.shadowColor = 'transparent'
    text(atlasScenes[i].placeZh, 640, 1081, 172, ink, serif, 650, 9)
  }
  function landscape(t, layer) {
    const u = t - layer.from,
      i = layer.index
    if (i === 0 || i === 6) motes(t, 4, 47, i === 0 ? '#ffdeed' : '#e79938', true)
    if (i === 7 || i === 1 || i === 4) motes(t, 5, 59, '#ffe9a6', false)
    // Small distant birds; the outer primaries flex after the leading edge.
    for (let n = 0; n < 4; n++) {
      const x = 405 + u * 121 + Math.sin(i) * 114 + n * 67
      const y = 178 + Math.cos(i * 3 + n) * 64 + Math.sin(t * 2 + n) * 7 - u * 19
      c.save()
      c.translate(x, y)
      c.scale(0.42 + n * 0.099, 0.42 + n * 0.099)
      c.rotate(-0.14)
      c.lineJoin = 'round'
      c.lineWidth = 1.1
      c.strokeStyle = '#59432e88'
      for (const side of [-1, 1]) {
        const a = t * 6.9 + n * 2.7 + side * 0.12
        const elbow = -7 - 6 * Math.cos(a)
        const tip = elbow + 11 * Math.sin(a - 0.7)
        c.beginPath()
        c.moveTo(-3, 4)
        c.quadraticCurveTo(9 * side, elbow - 6, 14 * side, elbow)
        c.quadraticCurveTo(24 * side, (elbow + tip) / 2, 35 * side, tip)
        c.quadraticCurveTo(16 * side, elbow + 8, 5, 7)
        c.closePath()
        c.fillStyle = paper
        c.fill()
        c.stroke()
      }
      c.restore()
    }
  }
  function location(route) {
    const s = atlasScenes[route]
    const x = 83
    shade()
    line(x - 19, 57, x - 19, 148, '#f4c178', 3)
    text(s.countryZh + '  /  ' + s.seasonLabelZh, x, 69, 19, paper, sans, 400, 3, 'left')
    text(s.placeZh, x, 119, 42, paper, serif, 650, 4, 'left')
    text(s.place.toUpperCase(), 1211, 74, 19, paper, roman, 500, 4, 'right')
    text(
      Math.abs(s.latitude).toFixed(2) +
        '° ' +
        (s.latitude > 0 ? 'N' : 'S') +
        '    ' +
        Math.abs(s.longitude).toFixed(2) +
        '° ' +
        (s.longitude > 0 ? 'E' : 'W'),
      1211,
      110,
      15,
      paper,
      roman,
      500,
      2,
      'right',
    )
  }
  function controls(t) {
    const i = t < 26.97 ? 0 : t < 29.45 ? 1 : t < 31.39 ? 2 : 3
    const [key, label] = [
      ['↑', '向北飞行'],
      [t < 28.2 ? '←' : '→', '自由转向'],
      ['Shift', '振翅加速'],
      ['', '自动巡航'],
    ][i]
    shade()
    text('自由飞行', 65, 75, 32, paper, serif, 650, 4, 'left')
    text('新潟水田    /    日本', 66, 119, 19, paper, sans, 450, 2, 'left')
    const w = key === 'Shift' ? 88 : key ? 50 : 0
    if (w) {
      rect(1089 - w, 57, w, 48, paper)
      text(key, 1089 - w / 2, 81, key === 'Shift' ? 22 : 32, ink, sans, 600)
    }
    text(label, 1106, 81, 24, paper, sans, 500, 2, 'left')
  }
  function progress(t) {
    shade()
    const f = observation(t),
      count = Math.min(f.count, 3)
    text('拉普兰山地', 64, 66, 32, paper, serif, 650, 3, 'left')
    text(count === 3 ? '已收录到飞行手帐' : '观测记录', 1053, 63, 23, paper, sans, 500, 2, 'right')
    for (let i = 0; i < 3; i++) {
      const x = 1096 + 52 * i
      disk(x, 63, 17, paper, 2)
      if (i < count) disk(x, 63, 11, '#ffdc87')
      if (i === count - 1) {
        const p = clamp((f.time - f.collectedAt) * 1.7)
        c.save()
        c.globalAlpha *= 1 - p
        disk(x, 63, 17 + p * 24, paper, 2)
        c.restore()
      }
    }
  }
  function photo() {
    rect(0, -75, 1280, 886, paper)
    c.shadowColor = 'transparent'
    draw(flight('photo'), 640, 288, 1190)
    text('拉普兰山地', 636, 680, 45, ink, serif, 600, 5)
    text('LAPLAND    /    FINLAND', 636, 749, 23, ink, roman, 500, 5)
    draw(images.stamp5, 1125, 682, 169)
  }
  function seal() {
    c.globalAlpha *= 0.86
    for (const r of [536, 504, 308]) disk(640, 360, r, red, 14)
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.moveTo(251, 319 + j * 96)
      c.bezierCurveTo(50, 100 + j * 96, -226, 564 + j * 96, -517, 277 + j * 96)
      c.strokeStyle = red
      c.lineWidth = 18
      c.stroke()
    }
    text('航 迹', 642, 378, 172, red, script, 700)
    text('LAPLAND', 642, -48, 91, red, roman, 600, 17)
    text('66° N', 643, 772, 100, red, roman, 600, 9)
  }
  function finder(t) {
    c.globalAlpha *= pulse(t, 64.38, 67.15)
    for (const x of [1, -1])
      for (const y of [1, -1]) {
        const X = 640 + (438 - 55 * ease((t - 65) / 1.6)) * x,
          Y = 360 + (249 - 26 * ease((t - 65) / 1.6)) * y
        line(X, Y, X - 74 * x, Y, paper, 4)
        line(X, Y, X, Y - 74 * y, paper, 4)
      }
    disk(640, 360, 34, paper, 2)
    disk(640, 360, 3, paper)
  }
  function paint(layer, t) {
    const { kind, route } = layer
    const image = images[kind]
    if (image) {
      if (layer.trimFeather) {
        c.beginPath()
        c.rect(0, -300, 1060, 1620)
        c.rect(1060, -190, 220, 1510)
        c.clip()
      }
      if (kind.startsWith('fx')) c.globalCompositeOperation = 'screen'
      draw(image, 640, 360, 1280)
      return
    }
    switch (kind) {
      case 'wash':
        gradient(
          [0, 0, 934, 0],
          [
            [0, '#ffefd499'],
            [0.55, '#fff1cf80'],
            [1, '#fff9dd00'],
          ],
        )
        glow(367, 319, 536, '#fff6ddd4')
        glow(710, 196, 170, '#fff0cee8')
        break
      case 'title':
        title(t)
        break
      case 'petals':
        motes(t, 74, 42, '#f7c2a6', true)
        break
      case 'dust':
        motes(t, 16, 83, '#fff7ce', false)
        break
      case 'path':
        routePath(t)
        break
      case 'catalogue':
        catalogue(t)
        break
      case 'stamp':
        stamp(route)
        break
      case 'flight':
      case 'observe':
      case 'capture':
        rect(0, 0, 1280, 720, paper)
        draw(flight(kind, t), 640, 360, 1280)
        break
      case 'breeze':
        landscape(t, layer)
        break
      case 'place':
        location(route)
        break
      case 'controls':
        controls(t)
        break
      case 'progress':
        progress(t)
        break
      case 'photo':
        photo()
        break
      case 'finder':
        finder(t)
        break
      case 'seal':
        seal()
        break
      case 'veil':
        rect(0, 0, 1280, 720, '#fff3d49e')
        break
      case 'flash':
        c.globalAlpha *= Math.min(ease((t - 67.07) / 0.07), ease((67.68 - t) / 0.54))
        rect(0, 0, 1280, 720, 'white')
        break
      case 'text':
        text(
          layer.text,
          640,
          360,
          Math.min(135, 1200 / Math.max(1, layer.text.length)),
          layer.color,
          serif,
          600,
          1,
        )
        break
      case 'shape':
        rect(0, 292, 1280, 136, layer.color)
        break
    }
  }
  return (story, t, subtitles = true) => {
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    rect(0, 0, 1280, 720, paper)
    for (const l of story.layers) {
      if (l.hidden || t < l.from || t > l.to) continue
      const [x, y, w, r, a] = pose(l, t)
      c.save()
      c.globalAlpha = clamp(a) * (l.fade ? ease((t - l.from) / l.fade) : 1)
      c.translate(x, y)
      c.rotate((r * Math.PI) / 180)
      c.scale(w / 1280, w / 1280)
      c.translate(-640, -360)
      if (l.shadow) {
        c.shadowColor = '#3a1b0c4a'
        c.shadowBlur = 22 * ratio
        c.shadowOffsetY = 12 * ratio
      }
      if (!reduced || !['dust', 'breeze', 'petals', 'flash'].includes(l.kind)) paint(l, t)
      c.restore()
    }
    if (!subtitles) return
    const s = story.lines.find(([a, b]) => t >= a && t <= b)
    if (s) {
      c.save()
      c.globalAlpha = pulse(t, s[0], s[1], 0.065)
      gradient(
        [0, 560, 0, 720],
        [
          [0, '#111e1b00'],
          [0.64, '#111e1b9c'],
          [1, '#111e1bbb'],
        ],
      )
      c.shadowColor = '#0a1614'
      c.shadowBlur = 6
      c.shadowOffsetY = 2
      text(s[2], 640, 650, 32, paper, serif, 600, 1.75)
      c.restore()
    }
  }
}
