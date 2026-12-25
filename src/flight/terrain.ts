import rects from './atlas.json'
import { BAND, MARGIN, WIDTH, hash, noise, randomIn, riverX, roadX } from './world'

import { foliage, grasses, seedlings, water } from './details'

const span = WIDTH + MARGIN * 2
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Sprite = keyof typeof rects
export type Art = {
  atlas: HTMLImageElement | ImageBitmap
  shadows: HTMLCanvasElement | ImageBitmap
  brush: HTMLImageElement | ImageBitmap
  paper: HTMLImageElement
}

async function readImage(name: string) {
  const image = new Image()
  image.src = '/flight/' + name + '.webp'
  await image.decode()
  return image
}

export async function loadArt(route: number): Promise<Art> {
  const [atlas, brush, paper] = await Promise.all([
    readImage('atlas'),
    readImage(route === 2 ? 'grain' : route === 3 ? 'savanna' : 'grass'),
    readImage('paper'),
  ])
  const shadows = document.createElement('canvas')
  shadows.width = atlas.width
  shadows.height = atlas.height
  const c = shadows.getContext('2d')!
  c.drawImage(atlas, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = '#102d33'
  c.fillRect(0, 0, atlas.width, atlas.height)
  return { atlas, shadows, brush, paper }
}

export function sprite(
  c: Ctx,
  art: Art,
  name: Sprite,
  x: number,
  y: number,
  scale = 1,
  angle = 0,
  shadow = false,
) {
  const [sx, sy, w, h] = rects[name]
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, scale)
  c.drawImage(shadow ? art.shadows : art.atlas, sx, sy, w, h, -w / 2, -h / 2, w, h)
  c.restore()
}

const grounds = ['#acc750', '#62a5c9', '#a5a340', '#efb955', '#2c7428', '#265129', '#236a2a', '#165929']
const rivers: Sprite[] = ['river', 'canal', 'alpine', 'water', 'blue', 'canal', 'blue', 'blue']
const roads: Sprite[] = ['track', 'road', 'road', 'dust', 'road', 'road', 'road', 'road']
const fields = [
  ['#ffde2a', '#edd023', '#ffed43', '#efbf0a'],
  ['#98c45a', '#74a141', '#94b849', '#638f3c'],
  ['#f7cd1b', '#d3ba17', '#e9b821', '#ffd921'],
  ['#96c440', '#abc937', '#6ab748', '#c1d74d'],
]
const paddies = [
  '#6cb3d9',
  '#4da284',
  '#569aca',
  '#68aea6',
  '#4a91bf',
  '#639fbd',
  '#65b2cf',
  '#499a7b',
  '#977b5a',
]

function haze(c: Ctx, seed: number, start: number, end: number) {
  // Overlapping washes of pigment in absolute coordinates.
  for (let i = Math.floor(start / 200) - 3; i <= Math.ceil(end / 200) + 2; i++) {
    const rand = randomIn(seed + 150, i)
    for (let j = 0; j < 8; j++) {
      const x = rand() * span - MARGIN,
        y = (i + rand()) * 200,
        r = 150 + rand() * 325
      const light = rand() > 0.46
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, light ? 'rgba(255,248,142,.22)' : 'rgba(25,61,47,.18)')
      g.addColorStop(1, light ? 'rgba(255,248,142,0)' : 'rgba(25,61,47,0)')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
  }
}

function rice(c: Ctx, start: number, end: number, detailed: boolean) {
  // Apply the two shears in sequence. The vertical offset then depends on
  // the visible x coordinate, even thousands of rows away from the origin.
  c.transform(1, 0.049, 0, 1, 0, 0)
  c.transform(1, 0, -0.044, 1, 0, 0)
  for (let row = Math.floor(start / 210) - 1; row <= Math.ceil(end / 210) + 1; row++) {
    const rand = randomIn(23, row)
    const first = Math.floor((row * 210 * 0.044) / 39) - 10
    for (let col = first; col < first + 46; col++) {
      const x = col * 39,
        y = row * 210
      c.fillStyle = paddies[Math.floor(hash(111, col, row) * paddies.length)]
      c.fillRect(x, y, 40, 211)
      if (hash(109, col, row) < 0.21) {
        c.fillStyle = 'rgba(173,217,119,.29)'
        for (let k = 1; k < 13; k++) c.fillRect(x + k * 3, y, 1.4, 210)
      }
      if (detailed && y > start - 290 && y < end + 30 && hash(309, col, row) > 0.62) seedlings(c, x, y)
      c.fillStyle = col % 8 ? '#98c857' : '#d6c3af'
      c.fillRect(x, y, col % 8 ? 3 : 6, 211)
      if (hash(117, col, row) > 0.58) {
        const cy = y + hash(118, col, row) * 189
        c.fillStyle = '#625848'
        c.fillRect(x + 6, cy, 5, 7)
        c.fillStyle = '#e1d796'
        c.fillRect(x + 6, cy, 4, 4)
      }
    }
    c.fillStyle = '#d1bda6'
    c.fillRect(first * 39, row * 210, 46 * 39, 6)
    c.fillStyle = rand() > 0.3 ? '#5d7f76' : '#83aa80'
    c.fillRect(first * 39, row * 210 + 104, 46 * 39, 6)
  }
}

// Neighbouring patches share corners. Inset and round the corners to expose hedgerows.
function meadow(c: Ctx, route: number, start: number, end: number) {
  const palette = fields[route - 4]
  const corner = (x: number, y: number) => [
    x * 318 + (hash(27 + route, x, y) - 0.5) * 209 - 65,
    y * 352 + (hash(64 + route, x, y) - 0.5) * 215 + 35,
  ]
  for (let row = Math.floor(start / 352) - 2; row <= Math.ceil(end / 352) + 1; row++) {
    for (let col = -2; col <= 5; col++) {
      const v = [corner(col, row), corner(col + 1, row), corner(col + 1, row + 1), corner(col, row + 1)]
      const cx = v.reduce((s, p) => s + p[0], 0) / 4,
        cy = v.reduce((s, p) => s + p[1], 0) / 4
      const inset = 0.88 + hash(31 + route, col, row) * 0.087
      c.save()
      c.translate(cx, cy)
      c.scale(inset, inset)
      c.beginPath()
      for (let j = 0; j < 4; j++) {
        const [x, y] = v[j],
          [u, w] = v[(j + 1) % 4]
        if (!j) c.moveTo((x + v[3][0]) / 2 - cx, (y + v[3][1]) / 2 - cy)
        c.quadraticCurveTo(x - cx, y - cy, (x + u) / 2 - cx, (y + w) / 2 - cy)
      }
      c.closePath()
      c.strokeStyle = route === 5 || route === 7 ? '#b0cd73' : '#89ac31'
      c.lineWidth = 8
      c.stroke()
      c.fillStyle = palette[Math.floor(hash(58 + route, col, row) * 4)]
      c.fill()
      c.restore()
    }
  }
}

function ribbons(c: Ctx, art: Art, route: number, start: number, end: number, density: number) {
  for (const isRoad of [false, true]) {
    const name = isRoad ? roads[route] : rivers[route]
    const [sx, sy, w, h] = rects[name]
    for (let y = start; y < end; y += 1 / density) {
      const phase = Math.abs(y % (2 * h))
      const line = Math.min(h - 1, phase < h ? phase : 2 * h - phase)
      const width = isRoad
        ? w * (route === 2 || route === 5 ? 0.78 : 1)
        : w * (0.87 + 0.25 * noise(69 + route, y / 340))
      const x = isRoad ? roadX(route, y) : riverX(route, y) + noise(88, y / 11) * 3
      c.drawImage(
        art.atlas,
        sx,
        sy + line,
        w,
        1,
        Math.round((x - width / 2) * density) / density,
        y,
        Math.round(width * density) / density,
        1 / density,
      )
    }
  }
}

function crossings(c: Ctx, art: Art, route: number, band: number) {
  const rand = randomIn(route + 92, band)
  if (rand() > (route === 2 ? 0.67 : 0.27) || route === 3 || (route === 1 && band === 0)) return
  const y = Math.floor((band + 0.2 + rand() * 0.6) * BAND)
  const x = roadX(route, y)
  const river = riverX(route, y)
  const bridge = rand() < 0.6 || route === 2
  c.fillStyle = route === 0 ? '#daba88' : '#cfc0a7'
  c.fillRect(bridge ? x + 9 : -MARGIN, y, bridge ? span : x - 9 + MARGIN, route === 0 ? 12 : 16)
  if (bridge) {
    c.fillStyle = 'rgba(19,33,38,.3)'
    c.fillRect(river - 66, y + 7, 140, 19)
    c.fillStyle = route === 1 ? '#ae7252' : '#d9cdb2'
    c.fillRect(river - 70, y - 2, 140, 20)
    c.fillStyle = '#81735855'
    for (let k = -68; k < 70; k += 5) c.fillRect(river + k, y, 1.5, 16)
  }
  if (route !== 1) sprite(c, art, 'barn', x + 54, y - 39, 0.85 + rand() * 0.3, -rand() * 0.12)
}

function plant(c: Ctx, art: Art, route: number, band: number, detailed: boolean) {
  const rand = randomIn(81 + route, band)
  const clusters = [2, 11, 6, 2, 2, 6, 2, 3][route]
  for (let j = 0; j < Math.ceil(clusters * 1.65); j++) {
    const cx = j < clusters ? rand() * WIDTH : j % 2 ? -rand() * MARGIN : WIDTH + rand() * MARGIN,
      cy = (band + rand()) * BAND
    const count = route === 1 || route === 3 ? 1 : 1 + rand() * [2, 0, 15, 0, 9, 10, 8, 4][route]
    for (let k = 0; k < count; k++) {
      const x = cx + (rand() - 0.5) * 141,
        y = cy + (rand() - 0.5) * 138
      if (Math.abs(x - riverX(route, y)) < 95 || Math.abs(x - roadX(route, y)) < 43) continue
      let name: Sprite = rand() < 0.55 ? 'poplar' : 'pine'
      if (route === 1) name = 'sakura'
      if (route === 2 && rand() < 0.63) name = rand() < 0.53 ? 'maple' : 'amber'
      if (route === 3) name = 'acacia'
      const s = 0.61 + rand() * 0.52
      const angle = rand() - 0.5
      c.globalAlpha = 0.33
      sprite(c, art, name, x + 14 * s, y + 20 * s, s, angle, true)
      c.globalAlpha = 1
      sprite(c, art, name, x, y, s, angle)
      if (detailed) foliage(c, route, x, y, s)
      if (route === 1) {
        c.fillStyle = 'rgba(255,236,242,.75)'
        c.beginPath()
        for (let p = 0; p < 134; p++) {
          const px = x - 36 + rand() * 95,
            py = y + rand() * 86
          c.moveTo(px, py)
          c.ellipse(px, py, 1.32, 0.73, p, 0, Math.PI * 2)
        }
        c.fill()
      }
    }
  }
  if (route === 3 || (route === 7 && rand() > 0.66)) {
    const x = riverX(route, band * BAND) + 201,
      y = band * BAND + rand() * BAND
    for (const [i, fill] of (route === 3
      ? ['#b27836', '#76b597', '#569184', '#456e5f']
      : ['#76b872', '#6daec9', '#558cc7', '#3663a6']
    ).entries()) {
      c.fillStyle = fill
      c.beginPath()
      for (let k = 0; k <= 64; k++) {
        const a = (k * Math.PI) / 32
        const r = 50 - 8 * i + 7 * Math.sin(3 * a) + 5 * Math.cos(5 * a)
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      c.fill()
    }
  }
}

export function terrain(art: Art, route: number, band: number, detailed = false) {
  const canvas = document.createElement('canvas')
  paintTerrain(canvas, art, route, band, detailed)
  return canvas
}

export function paintTerrain(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  art: Art,
  route: number,
  band: number,
  detailed: boolean,
) {
  const density = detailed ? 2 : 1
  canvas.width = span * density
  canvas.height = BAND * density
  const c = canvas.getContext('2d', { alpha: false })!
  const start = band * BAND,
    end = start + BAND
  c.fillStyle = grounds[route]
  c.scale(density, density)
  c.fillRect(0, 0, span, BAND)
  c.translate(MARGIN, -start)
  if (route === 1) {
    c.save()
    rice(c, start, end, detailed)
    c.restore()
  }
  if (route >= 4) meadow(c, route, start, end)
  c.globalAlpha = route === 1 ? 0.36 : route >= 4 ? 0.66 : 1
  haze(c, route, start, end)
  c.globalAlpha = 1
  if (detailed && route !== 1) for (let i = band - 1; i <= band + 1; i++) grasses(c, route, i, start, end)
  ribbons(c, art, route, start, end, density)
  if (detailed) for (let i = band - 1; i <= band + 1; i++) water(c, route, i, rects[rivers[route]][2])
  for (let i = band - 1; i <= band + 1; i++) crossings(c, art, route, i)
  for (let i = band - 1; i <= band + 1; i++) plant(c, art, route, i, detailed)
  c.globalCompositeOperation = 'overlay'
  c.globalAlpha = route === 1 ? 0.26 : 0.68
  c.fillStyle = c.createPattern(art.brush, 'repeat')!
  c.fillRect(-MARGIN, start, span, BAND)
}
