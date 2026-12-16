type Ctx = CanvasRenderingContext2D
type Animal = 'zebra' | 'sheep' | 'cow' | 'bull'

// Watercolour silhouettes for close views. The head moves independently
// while grazing. The original film cutouts still carry the distant herds.
export function grazer(c: Ctx, name: Animal, x: number, y: number, size: number, angle: number, t: number) {
  const zebra = name === 'zebra'
  const sheep = name === 'sheep'
  const dark = zebra ? '#453d36' : sheep ? '#9d7251' : '#462d21'
  const coat = zebra ? '#f2e6d5' : sheep ? '#fff0cd' : name === 'cow' ? '#76442a' : '#392d29'
  const oval = (x: number, y: number, w: number, h: number, fill: string, a = 0) => {
    c.fillStyle = fill
    c.beginPath()
    c.ellipse(x, y, w, h, a, 0, Math.PI * 2)
    c.fill()
  }
  const pace = Math.sin(t * 2.3 + angle * 7)
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  oval(2, 2.7, 7.6, 3.5, '#362b2780', angle)
  c.rotate(angle)
  c.strokeStyle = dark
  c.lineWidth = 0.76
  c.beginPath()
  c.moveTo(-4, 0)
  c.quadraticCurveTo(-8, 0, -8.7, 1.9 * pace)
  c.stroke()
  oval(-3.4, 0, 3.55, 3.48, coat)
  oval(0, 0, 5.65, 3.33, coat)
  if (zebra) {
    c.lineWidth = 1.28
    c.beginPath()
    for (let i = -5; i <= 4; i += 2.75) {
      c.moveTo(i, -3)
      c.quadraticCurveTo(i + 1.8, 0, i, 3)
    }
    c.stroke()
  } else if (sheep) {
    for (let j = 0; j < 4; j++) oval(-4 + j * 2, 1.9, 1.6, 1.64, '#e6c8a0')
  } else {
    oval(-3.55, -1.2, 2.65, 1.85, '#341c1780', -0.27)
    oval(2, 1.25, 2.64, 1.77, '#341c1766')
  }
  oval(-0.8, -1.99, 4.6, 0.87, '#fff8d737')
  c.translate(4, 0)
  c.rotate(Math.sin(angle + t * 1.3) * 0.43)
  oval(1.8, 0, 2.91, 2.02, dark)
  for (const s of [-1, 1]) oval(1.6, s * 2.1, 0.72, 1.17, dark, s * 0.66)
  oval(3.98, 0, 0.86, 1.29, zebra ? '#cab29a' : '#bc876a')
  c.restore()
}
