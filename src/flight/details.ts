import { BAND, WIDTH, noise, randomIn, riverX } from './world'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
const flower = ['#fff2bf', '#f8dfeb', '#ed8c43', '#f8d994', '#fff5a6', '#edd8e3', '#fff484', '#fff8ec']

// Each cluster has a stable origin, including those straddling a band edge.
// These marks are painted into the high-resolution ground, never per frame.
export function grasses(c: Ctx, route: number, band: number, start: number, end: number) {
  const origin = randomIn(171 + route, band)
  c.save()
  c.lineCap = 'round'
  for (let i = 0; i < 350; i++) {
    const x = origin() * (WIDTH + 360) - 180
    const y = (band + origin()) * BAND
    if (y < start - 24 || y > end + 24) continue
    const rand = randomIn(313 + route * 350 + i, band)
    const lean = 0.75 + 3.1 * noise(42, (x + y) / 93)
    const height = (route === 3 ? 12 : 7) * (0.4 + rand())
    const bloom = rand() < (route === 4 || route === 6 ? 0.26 : 0.085)
    c.strokeStyle = rand() < 0.65 ? '#35452536' : '#fff6a753'
    c.lineWidth = 0.36 + rand() * 0.41
    c.beginPath()
    for (let j = 0; j < 9; j++) {
      const a = x + rand() * 34,
        b = y + rand() * 22
      const h = height * (0.25 + rand())
      c.moveTo(a, b)
      c.quadraticCurveTo(a + lean * 0.81, b - h * 0.38, a + lean * (0.34 + rand()), b - h)
    }
    c.stroke()
    if (bloom) {
      c.fillStyle = flower[route]
      c.globalAlpha = 0.68
      c.beginPath()
      for (let j = 0; j < 8; j++) {
        const a = x + rand() * 16,
          b = y + rand() * 13
        c.moveTo(a + 1, b)
        c.ellipse(a, b, 0.6 + rand(), 0.63, -1, 0, 2 * Math.PI)
      }
      c.fill()
      c.globalAlpha = 1
    }
  }
  c.restore()
}

export function seedlings(c: Ctx, x: number, y: number) {
  c.save()
  c.strokeStyle = '#e0f2af6a'
  c.lineWidth = 0.68
  c.beginPath()
  for (let i = 10; i < 38; i += 6) {
    for (let j = 14; j < 207; j += 9) {
      if (j > 100 && j < 114) continue
      c.moveTo(x + i - 1.25, y + j - 2.8)
      c.quadraticCurveTo(x + i, y + j - 1.68, x + i, y + j)
      c.quadraticCurveTo(x + i + 0.38, y + j - 2, x + i + 1.25, y + j - 3.8)
    }
  }
  c.stroke()
  c.restore()
}

export function water(c: Ctx, route: number, band: number, width: number) {
  const rand = randomIn(214 + route, band)
  c.save()
  c.lineCap = 'round'
  for (let i = 0; i < 83; i++) {
    const y = (band + rand()) * BAND
    const cx = riverX(route, y) + noise(88, y / 11) * 3
    const w = width * (0.87 + 0.25 * noise(69 + route, y / 340))
    const side = rand() < 0.5 ? -1 : 1
    const x = cx + side * w * (0.08 + rand() * 0.32)
    const len = 2 + rand() * 8
    c.strokeStyle = rand() < 0.8 ? '#d6f6ef66' : '#07385733'
    c.lineWidth = 0.32 + rand() * 0.51
    c.beginPath()
    c.moveTo(x - len * 0.5, y)
    c.quadraticCurveTo(x, y + 1.55, x + len * 0.5, y - 0.7)
    c.moveTo(x - 1, y + 2)
    c.lineTo(x + 2, y + 2)
    c.stroke()
    if (i % 4) continue
    const bankX = cx + side * w * 0.434
    for (let k = 0; k < 5; k++) {
      const u = bankX + rand() * 5 - 2.5,
        v = y + rand() * 10
      c.fillStyle = k % 3 ? '#fff6ca89' : '#645a413d'
      c.beginPath()
      c.ellipse(u, v, 0.54 + rand(), 0.66 + rand(), 0.3, 0, Math.PI * 2)
      c.fill()
    }
    if (i % 12) continue
    c.strokeStyle = route === 3 ? '#93733a91' : '#5b7e44aa'
    c.beginPath()
    for (let k = 0; k < 8; k++) {
      const u = bankX + side * rand() * 6,
        v = y + rand() * 7
      c.moveTo(u, v)
      c.lineTo(u + rand() * 5 - 2, v - rand() * 7)
    }
    c.stroke()
  }
  c.restore()
}

export function foliage(c: Ctx, route: number, x: number, y: number, size: number) {
  const rand = randomIn(Math.round(x), Math.round(y))
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  const pink = route === 1
  for (let i = 0; i < 38; i++) {
    const a = rand() * Math.PI * 2,
      r = rand() * 21
    const u = Math.cos(a) * r - 4,
      v = Math.sin(a) * r - 5
    c.fillStyle = pink ? '#fff0e998' : route === 7 ? '#fffde6b0' : '#fffcad38'
    c.beginPath()
    c.ellipse(u, v, 0.7 + rand() * 2.1, 0.7 + rand() * 0.9, a, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}
