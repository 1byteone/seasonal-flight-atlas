import type { Flight } from './world'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

// Forward kinematics in the bird's frame. Positive elevation lifts a joint
// toward the viewer. In a turn the inside wing dips below the shoulder.
export function wingPose(f: Flight, side: number, reduced: boolean) {
  const power = reduced ? 0 : f.stroke
  const roll = reduced ? 0 : f.bank * side
  const float = reduced ? 0 : 0.055 * Math.sin(f.time * 2.45 + side * 0.38)
  const lift = 0.13 + float + power * (0.17 + 0.87 * Math.sin(f.phase))
  const fold = power * Math.max(0, Math.cos(f.phase - 0.32))
  const arm = Math.min(1.31, lift - roll * 0.72)
  const hand = Math.max(
    -1.32,
    Math.min(1.32, 0.04 + float + power * Math.sin(f.phase - 0.58) * 1.04 - roll * 0.72),
  )
  const wristX = 2 + 16 * Math.cos(arm)
  const wristY = -4.7 - lift * 2.3 + 3.4 * fold + roll * 2
  const wristZ = 16 * Math.sin(arm)
  const sweep = 0.23 + fold * 0.58 + roll * 0.19
  return {
    wristX,
    wristY,
    wristZ,
    tipX: wristX + 21 * Math.cos(hand) * Math.cos(sweep),
    tipY: wristY + 21 * Math.sin(sweep) + 1.7 * lift,
    tipZ: wristZ + 21 * Math.sin(hand) * Math.cos(sweep),
    fold,
    lift,
    roll,
  }
}

function wing(c: Ctx, pose: ReturnType<typeof wingPose>, side: number, shadow: boolean) {
  const { wristX, wristY, wristZ, tipX, tipY, tipZ, fold, lift, roll } = pose
  // Project the same joints along the direction of sunlight for the shadow.
  const project = (x: number, y: number, z: number): XY =>
    shadow ? [x + side * z * 0.18, y + z * 0.23] : [x, y]
  const [x, y] = project(wristX, wristY, wristZ)
  const [u, v] = project(tipX, tipY, tipZ)
  const chord = 7.8 - 1.9 * fold
  const feather = (t: number, offset: number): XY => [x + (u - x) * t, y + (v - y) * t + offset]
  c.save()
  c.scale(side, 1)
  c.beginPath()
  c.moveTo(0, -3.6)
  c.bezierCurveTo(4, -4.3, x * 0.58, y - 0.75, x * 0.82, y - 0.55)
  c.quadraticCurveTo(x, y - 0.58, ...feather(0.23, -0.43))
  c.bezierCurveTo(...feather(0.47, -0.48), ...feather(0.81, -1.4), u, v)
  // Four overlapping, tapered outer primaries and a scalloped inner edge.
  c.quadraticCurveTo(...feather(0.97, 1.55), ...feather(0.68, 2.35))
  c.lineTo(...feather(0.89, 2.1))
  c.quadraticCurveTo(...feather(0.84, 3.7), ...feather(0.5, 4.2))
  c.lineTo(...feather(0.72, 4.05))
  c.quadraticCurveTo(...feather(0.63, 5.7), ...feather(0.29, 5.9))
  c.lineTo(...feather(0.47, 5.85))
  c.quadraticCurveTo(...feather(0.27, 7.2), ...feather(0.11, chord))
  c.quadraticCurveTo(x, y + chord - 0.7, x * 0.84, y + chord + 0.7)
  c.quadraticCurveTo(x * 0.71, y + chord + 1.7, x * 0.57, 4.4 + fold)
  c.quadraticCurveTo(6, 5.8, 0, 4)
  c.closePath()
  if (!shadow) {
    const wash = c.createLinearGradient(0, y - 1, 0, Math.max(v + 4, y + chord))
    wash.addColorStop(0, '#fffef7')
    wash.addColorStop(0.53, roll > 0.25 ? '#eff1ea' : '#fcfcf6')
    wash.addColorStop(1, lift > 0.44 || roll > 0.28 ? '#b6c9ce' : '#d8e4e4')
    c.fillStyle = wash
  }
  c.fill()
  if (!shadow) {
    c.clip()
    c.strokeStyle = '#93aab363'
    c.lineWidth = 0.44
    c.beginPath()
    c.moveTo(2, 1)
    c.quadraticCurveTo(x * 0.65, y + 3.3, x, y + 3.4)
    c.quadraticCurveTo(...feather(0.48, 2.3), u, v)
    for (let i = 0; i < 5; i++) {
      const q = i / 5
      c.moveTo(4 + (x - 4) * q, 1 + (y + 2.5) * q)
      c.lineTo(6 + (x - 4) * q, 6 + (y + 3) * q)
    }
    c.stroke()
    c.fillStyle = '#776f62'
    c.beginPath()
    c.moveTo(...feather(0.85, -1.5))
    c.lineTo(...feather(0.68, 6))
    c.lineTo(u + 4, v + 5)
    c.lineTo(u + 3, v - 2)
    c.fill()
  }
  c.restore()
}

// Flatten the silhouette before applying opacity so joints cast one soft shadow.
let mask: Ctx | undefined
function shadowMask() {
  if (!mask) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 92
    mask = canvas.getContext('2d')!
  }
  mask.clearRect(0, 0, 92, 92)
  return mask
}

export function drawBird(context: Ctx, f: Flight, reduced: boolean) {
  const left = wingPose(f, -1, reduced)
  const right = wingPose(f, 1, reduced)
  const bank = reduced ? 0 : f.bank
  const bob = reduced ? 0 : Math.sin(f.time * 2.1) * 0.8 - Math.sin(f.phase - 0.3) * f.stroke * 1.2
  const fan = 4 + Math.abs(bank) * 3.6 + (reduced ? 0 : f.stroke * 1.7)
  for (const shadow of [true, false]) {
    const c = shadow ? shadowMask() : context
    c.save()
    if (shadow) {
      c.translate(46, 46)
      c.fillStyle = '#112e3a'
    } else {
      c.translate(f.x, f.y + bob)
      c.fillStyle = '#ecf1f0'
    }
    c.rotate(f.angle)
    c.save()
    c.translate(0, 6)
    c.rotate(-bank * 0.53 + (reduced ? 0 : 0.055 * Math.sin(f.time * 2.2)))
    c.beginPath()
    c.moveTo(-1.6, 0)
    c.lineTo(-fan, 9)
    c.quadraticCurveTo(-fan * 0.7, 10, -fan * 0.43, 9.6)
    c.lineTo(-fan * 0.4, 8.1)
    c.lineTo(-fan * 0.34, 9.9)
    c.quadraticCurveTo(0, 10.3, fan * 0.34, 9.9)
    c.lineTo(fan * 0.4, 8.1)
    c.lineTo(fan * 0.43, 9.6)
    c.quadraticCurveTo(fan * 0.7, 10, fan, 9)
    c.lineTo(1.6, 0)
    c.fill()
    c.restore()
    wing(c, left, -1, shadow)
    wing(c, right, 1, shadow)
    if (!shadow) {
      const light = c.createLinearGradient(-3, 0, 3, 0)
      light.addColorStop(0, '#e0e8e5')
      light.addColorStop(0.38, '#ffffff')
      light.addColorStop(1, '#cad7db')
      c.fillStyle = light
    }
    c.beginPath()
    c.moveTo(0, -12)
    c.bezierCurveTo(2.9, -12, 1.5, -8, 2.7, -5)
    c.bezierCurveTo(4.5, 0, 2.6, 7, 0, 11)
    c.bezierCurveTo(-2.6, 7, -4.5, 0, -2.7, -5)
    c.bezierCurveTo(-1.5, -8, -2.9, -12, 0, -12)
    c.fill()
    if (!shadow) {
      c.fillStyle = '#bc8243'
      c.beginPath()
      c.moveTo(-1.3, -11.4)
      c.lineTo(bank * 1.25, -15.3)
      c.lineTo(1.3, -11.4)
      c.fill()
      c.fillStyle = '#475149'
      for (const side of [-1, 1]) {
        c.beginPath()
        c.arc(side * 1.45, -9.9, 0.46, 0, Math.PI * 2)
        c.fill()
      }
    }
    c.restore()
    if (shadow) {
      context.save()
      context.translate(f.x + 24 + bob, f.y + 31 + bob)
      context.globalAlpha = 0.25
      context.drawImage(c.canvas, -41, -41, 82, 82)
      context.restore()
    }
  }
}
