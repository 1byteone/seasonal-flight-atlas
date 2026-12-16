// World coordinates are independent of screen size. North is negative y.
export const WIDTH = 930
export const BAND = 540
export const MIN_ZOOM = 0.6
export const MAX_ZOOM = 3
export const MARGIN = Math.ceil((WIDTH / MIN_ZOOM - WIDTH) / 2)
export const limitX = (x: number) => Math.max(70, Math.min(WIDTH - 70, x))
export const limitZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))
export const GOAL = 3
export const RADIUS = 48
export const SCALE = 0.001 // km per map unit
export type Point = { x: number; y: number }

// Stateless spatial hash. Re-entering a band doesn't depend on visit order.
export function hash(seed: number, x: number, y: number) {
  let h = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(seed + 1, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function randomIn(seed: number, band: number) {
  let index = 0
  return () => hash(seed, ++index, band)
}

export function noise(seed: number, y: number) {
  const i = Math.floor(y)
  const t = y - i
  return hash(seed, 0, i) + (hash(seed, 0, i + 1) - hash(seed, 0, i)) * t * t * (3 - 2 * t)
}

export function riverX(route: number, y: number) {
  const center = [603, 598, 546, 455, 642, 593, 625, 556][route]
  const bend = [96, 116, 148, 114, 86, 248, 155, 305][route]
  return center + (noise(route + 6, y / 970 + 0.38) - 0.5) * bend + (noise(route + 22, y / 430) - 0.5) * 32
}
export function roadX(route: number, y: number) {
  const center = [248, 276, 202, 224, 291, 335, 275, 269][route]
  const x = center + (noise(route + 45, y / 810) - 0.5) * (route === 5 || route === 7 ? 180 : 85)
  return Math.min(x, riverX(route, y) - 107)
}

export function waypoint(route: number, index: number): Point {
  const x = index % 2 === 0 ? 135 + hash(route, 62, index) * 248 : 548 + hash(route, 81, index) * 244
  return { x, y: -218 - index * 532 - Math.floor(hash(route, 72, index) * 75) }
}

export function makeFlight() {
  return {
    x: 521,
    y: 0,
    angle: -0.29,
    bank: 0,
    phase: 0,
    stroke: 0,
    burst: 0,
    moving: false,
    zoom: 1,
    desiredZoom: 1,
    vx: 0,
    vy: 0,
    distance: 0,
    count: 0,
    next: 0,
    time: 0,
    collectedAt: -10,
  }
}
export type Flight = ReturnType<typeof makeFlight>

export function step(
  f: Flight,
  route: number,
  dt: number,
  direction: Point,
  boost: boolean,
  target?: Point,
  cruise = false,
) {
  f.time += dt
  const dx = target ? target.x - f.x : direction.x
  const dy = target ? target.y - f.y : direction.y
  const length = Math.hypot(dx, dy)
  const speed = Math.min(cruise ? 78 : boost ? 453 : 242, target ? length * 5.6 : Infinity)
  const moving = length > (target ? 3 : 0)
  const delta = Math.atan2(dx, -dy) - f.angle
  const turn = moving ? Math.atan2(Math.sin(delta), Math.cos(delta)) : 0
  const steer = Math.sign(turn) * Math.min(Math.abs(turn) * (1 - Math.exp(-dt * 10)), dt * (boost ? 11 : 8))
  f.angle += steer
  f.bank += (Math.tanh(turn * 1.55) - f.bank) * (1 - Math.exp(-dt * 7))

  // Fold the wings on recovery, then coast. Keep the oscillator running
  // through each glide so a new input never snaps the wingtips into place.
  if (moving && !f.moving) f.burst = 1.05
  f.moving = moving
  f.burst = Math.max(0, f.burst - dt)
  const fast = moving && boost && !cruise
  const cycle = (f.time + 2.85 + Math.sin(f.time * 0.71) * 0.32) % 5.8
  const activity = fast ? 1 : f.burst > 0 ? 0.9 : cycle > 4.45 ? (moving ? 0.76 : 0.62) : 0
  f.stroke += (activity - f.stroke) * (1 - Math.exp(-dt * (activity ? 9 : 5)))
  f.phase = (f.phase + dt * Math.PI * 2 * (1.42 + f.stroke * 0.52 + (fast ? 0.46 : 0))) % (Math.PI * 2)

  // Brake before reversing. Steer toward the exact point on final approach.
  const thrust = speed * Math.max(0, Math.cos(turn - steer))
  const k = 1 - Math.exp(-dt * (target && length < 72 ? 19 : boost ? 13 : 9))
  f.vx += ((dx / (length || 1)) * thrust - f.vx) * k
  f.vy += ((dy / (length || 1)) * thrust - f.vy) * k
  const x = limitX(f.x + f.vx * dt)
  const y = f.y + f.vy * dt
  f.distance += Math.hypot(x - f.x, y - f.y) * SCALE
  f.x = x
  f.y = y
  const goal = waypoint(route, f.next)
  // A missed ring must not force a pilot cruising north to backtrack.
  if (y < goal.y - 193) f.next++
  if (Math.hypot(x - goal.x, y - goal.y) <= RADIUS) {
    ++f.count
    ++f.next
    f.collectedAt = f.time
    return true
  }
  return false
}
