import { RADIUS, WIDTH, limitZoom, waypoint, type Flight, type Point } from './world.ts'

const stops = [0.6, 0.75, 1, 1.25, 1.5, 2, 2.5, 3]

export function zoomStep(current: number, direction: number) {
  if (!direction) return 1
  const choices = direction > 0 ? stops : [...stops].reverse()
  return choices.find((z) => direction * (z - current) > 0.005) ?? choices[choices.length - 1]
}

export function easeZoom(f: Flight, dt: number, immediate: boolean) {
  const target = limitZoom(f.desiredZoom)
  f.zoom += (target - f.zoom) * (1 - Math.exp(-dt * 14))
  if (immediate || Math.abs(target - f.zoom) < 0.002) f.zoom = target
}

// All input, markers and drawing use the same logical viewport, independent of DPR.
export function camera(f: Flight, height: number) {
  const z = f.zoom
  const mid = WIDTH * 0.5
  const birdX = mid + (f.x - mid) * (z <= 1 ? z : 1 / (z * z))
  const left = f.x - birdX / z
  const top = f.y - (height * 0.61) / z
  return {
    z,
    left,
    top,
    bottom: top + height / z,
    height,
    screen: (p: Point) => ({ x: (p.x - left) * z, y: (p.y - top) * z }),
    world: (p: Point) => ({ x: left + p.x / z, y: top + p.y / z }),
  }
}
export type Camera = ReturnType<typeof camera>

export function marker(f: Flight, route: number, view: Camera) {
  const goal = view.screen(waypoint(route, f.next))
  const x = Math.min(WIDTH - 74, Math.max(74, goal.x))
  const y = Math.min(view.height - 74, Math.max(74, goal.y))
  const offscreen = goal.x !== x || goal.y !== y
  return {
    x,
    y,
    offscreen,
    radius: offscreen ? 27 : RADIUS * view.z,
    angle: Math.atan2(goal.y - y, goal.x - x),
  }
}
