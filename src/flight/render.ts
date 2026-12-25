import { BAND, MARGIN, WIDTH, hash, randomIn, riverX, roadX, waypoint, type Flight } from './world'
import { sprite, terrain, type Art, type Sprite } from './terrain'

import { camera, marker, type Camera } from './camera'
import { grazer } from './herd'
import { drawBird } from './bird'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))

function landscape(c: Ctx, art: Art, route: number, i: number, t: number, view: Camera) {
  const rand = randomIn(99 + route, i)
  const n = [48, 0, 36, 96, 13, 16, 11, 12][route]
  const center = route === 0 ? (i % 2 === 0 ? 175 : 295) : rand() * WIDTH
  const herd: { x: number; y: number }[] = []
  for (let k = 0; k < n; k++) {
    const x = route === 3 ? rand() * WIDTH : center + (rand() - 0.5) * (route === 0 ? 544 : 879)
    const y = (i + rand()) * BAND
    const angle = rand() * TAU
    if (Math.abs(x - riverX(route, y)) < 76 || Math.abs(x - roadX(route, y)) < 28) continue
    const name = route === 3 ? 'zebra' : route === 2 ? 'sheep' : k % 3 ? 'cow' : 'bull'
    const size = 0.83 + rand() * 0.25
    if (herd.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 25 * 25)) continue
    herd.push({ x, y })
    if (
      x < view.left - 20 ||
      x > view.left + WIDTH / view.z + 20 ||
      y < view.top - 20 ||
      y > view.bottom + 20
    )
      continue
    const px = x + Math.sin(t * 0.32 + angle) * 3
    const py = y + Math.cos(t * 0.27 + k) * 4
    const facing = angle + Math.sin(t * 0.8 + k) * 0.12
    const blend = clamp((view.z - 1.24) / 0.56, 0, 1)
    if (blend < 1) {
      c.globalAlpha = 1 - blend
      sprite(c, art, name, px, py, size, facing)
    }
    if (blend > 0) {
      c.globalAlpha = blend
      grazer(c, name, px, py, size, facing - 0.38, t)
    }
    c.globalAlpha = 1
  }
  // A car belongs to a moving band; the road is sampled at the car's actual position.
  for (const dir of [-1, 1]) {
    const group = i - Math.floor((dir * t * 36) / BAND)
    const y = (group + hash(98, dir, group)) * BAND + dir * t * 36
    sprite(
      c,
      art,
      dir === 1 ? 'jeep' : 'car',
      roadX(route, y) + dir * 4,
      y,
      0.81,
      Math.atan((roadX(route, y - 5) - roadX(route, y + 5)) / 10),
    )
  }
  for (let j = 0; j < 27; j++) {
    const y = (i + rand()) * BAND
    const x = rand() < 0.42 ? riverX(route, y) + rand() * 47 - 23 : rand() * WIDTH
    c.fillStyle = route === 2 ? '#de652f' : route === 1 ? '#ffe8ee' : '#fffdeb'
    c.globalAlpha = 0.36 + 0.34 * Math.cos(t * 1.8 + rand() * TAU)
    c.beginPath()
    c.ellipse(
      x + Math.sin(t + j) * 3,
      y + Math.cos(t + j) * 4,
      rand() * 1.5 + 0.65,
      0.68,
      Math.sin(t + j),
      0,
      TAU,
    )
    c.fill()
  }
  c.globalAlpha = 1
}

function clouds(c: Ctx, art: Art, route: number, i: number, t: number, f: Flight) {
  const rand = randomIn(61 + route, i)
  const forms: Sprite[] = ['cloud', 'cloudSoft', 'cloudWide', 'cloudTall']
  for (let k = 0; k < (route === 0 ? 2 : 3); k++) {
    const initial = (rand() * (WIDTH + 320) + 243) % (WIDTH + 320)
    const padding = MARGIN + 220
    const x = ((initial + padding - 160 + t * 8) % (WIDTH + 2 * padding)) - padding
    const y = (i + rand()) * BAND + Math.sin(t * 0.1 + i) * 21
    const s = 0.67 + rand() * 0.58
    const name = forms[Math.floor(rand() * 4)]
    c.save()
    c.globalAlpha = 0.16
    sprite(c, art, name, x + 68 * s, y + 107 * s, s, Math.sin(i + t * 0.05) * 0.3, true)
    c.restore()
    c.globalAlpha = clamp(Math.hypot(f.x - x, f.y - y) / 120, 0.2, 0.98)
    sprite(c, art, name, x, y, s, Math.sin(i + t * 0.05) * 0.3)
    c.globalAlpha = 1
  }
}

function beacon(c: Ctx, f: Flight, route: number, view: Camera, t: number) {
  const { x, y, offscreen, angle, radius } = marker(f, route, view)
  c.save()
  c.translate(x, y)
  c.strokeStyle = '#fffef1'
  c.fillStyle = 'rgba(255,255,222,.18)'
  c.shadowColor = '#60511899'
  c.shadowBlur = 6
  c.lineWidth = 3.5
  const r = offscreen ? radius : radius - 7 + Math.sin(t * 2) * 2
  c.beginPath()
  c.arc(0, 0, r, 0, TAU)
  c.fill()
  c.stroke()
  c.lineWidth = 1.7
  c.setLineDash([4, 7])
  c.beginPath()
  c.arc(0, 0, offscreen ? r + 9 : radius, 0, TAU)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = '#fffce0'
  c.beginPath()
  if (offscreen) {
    c.rotate(angle - Math.PI / 2)
    c.moveTo(-14, -10)
    c.lineTo(0, 13)
    c.lineTo(14, -10)
    c.lineTo(0, -4)
  } else {
    c.scale(Math.min(1, r / 37), Math.min(1, r / 37))
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.moveTo(0, 21)
      c.quadraticCurveTo(2, 2, 20, 0)
      c.lineTo(0, 0)
    }
  }
  c.fill()
  c.restore()
  const progress = (f.time - f.collectedAt) / 0.95
  if (progress < 1) {
    const last = waypoint(route, f.next - 1)
    c.save()
    const hit = view.screen(last)
    c.translate(hit.x, hit.y)
    c.fillStyle = '#fffde0'
    c.globalAlpha = 1 - progress
    for (let i = 0; i < 18; i++) {
      c.rotate(TAU / 18)
      c.fillRect(35 + progress * (60 + (i % 3) * 22), 0, 6, 5)
    }
    c.restore()
  }
}

export function visibleBands(view: Camera) {
  return {
    start: Math.floor(view.top / BAND),
    end: Math.floor(view.bottom / BAND),
    needsDetail: view.z >= 1.35,
  }
}

export function createPainter(
  canvas: HTMLCanvasElement,
  art: Art,
  route: number,
  prepared?: (band: number, detailed: boolean) => ImageBitmap | undefined,
) {
  const c = canvas.getContext('2d')!
  const cache = new Map<number, HTMLCanvasElement>()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const release = (key: number) => {
    const band = cache.get(key)
    if (band) band.width = 0
    cache.delete(key)
  }
  let detailed = false
  return (f: Flight, clean = false) => {
    const ratio = canvas.width / WIDTH
    const height = canvas.height / ratio
    const view = camera(f, height)
    const { start, end, needsDetail } = visibleBands(view)
    const t = reduce.matches ? 0 : f.time
    if (detailed !== needsDetail) {
      detailed = needsDetail
      for (const key of cache.keys()) release(key)
    }
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.save()
    for (const key of cache.keys()) if (key < start - 1 || key > end + 1) release(key)
    const scale = view.z * ratio
    const edge = (index: number) => Math.round((index * BAND - view.top) * scale)
    for (let i = start; i <= end; i++) {
      let band = cache.get(i) ?? prepared?.(i, detailed)
      if (!band) {
        band = terrain(art, route, i, detailed)
        cache.set(i, band)
      }
      // Align shared edges to output pixels to avoid alpha seams at fractional scales.
      c.drawImage(
        band,
        -(view.left + MARGIN) * scale,
        edge(i),
        (WIDTH + MARGIN * 2) * scale,
        edge(i + 1) - edge(i),
      )
    }
    c.scale(ratio, ratio)
    c.save()
    c.scale(view.z, view.z)
    c.translate(-view.left, -view.top)
    for (let i = start - 1; i <= end + 1; i++) landscape(c, art, route, i, t, view)
    for (let i = start - 1; i <= end + 1; i++) clouds(c, art, route, i, t, f)
    c.restore()
    if (!clean) beacon(c, f, route, view, t)
    c.save()
    c.scale(view.z, view.z)
    c.translate(-view.left, -view.top)
    drawBird(c, f, reduce.matches)
    c.restore()
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(art.paper, 0, 0, WIDTH, height)
    c.restore()
  }
}
