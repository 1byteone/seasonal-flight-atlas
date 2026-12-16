import assert from 'node:assert/strict'
import { test } from 'node:test'
import { camera, marker, easeZoom, zoomStep } from '../src/flight/camera.ts'
import { wingPose } from '../src/flight/bird.ts'
import {
  RADIUS,
  MARGIN,
  MAX_ZOOM,
  MIN_ZOOM,
  limitZoom,
  BAND,
  WIDTH,
  GOAL,
  makeFlight,
  step,
  randomIn,
  riverX,
  roadX,
  waypoint,
} from '../src/flight/world.ts'

const routes = Array.from({ length: 8 }, (_, i) => i)
const idle = { x: 0, y: 0 }

test('the same landscape is recoverable in reverse order, without short cycles', () => {
  for (const route of routes) {
    const sample = (band) => {
      const rand = randomIn(route, band)
      return [riverX(route, band * BAND), roadX(route, band * BAND), rand(), rand()]
    }
    const north = Array.from({ length: 2000 }, (_, i) => sample(-i))
    assert.equal(new Set(north.map((p) => p.join(','))).size, north.length)
    for (let i = north.length - 1; i >= 0; i--) assert.deepEqual(sample(-i), north[i])
  }
})

test('banks and roads stay separate and continuous at both sides of band boundaries', () => {
  for (const route of routes)
    for (let i = -2000; i < 2000; i++) {
      const y = i * BAND
      for (const curve of [riverX, roadX]) {
        assert.ok(Math.abs(curve(route, y + 1) - curve(route, y - 1)) < 2)
      }
      for (const p of [y, y + 155, y + 350]) {
        assert.ok(roadX(route, p) > 50 && riverX(route, p) < WIDTH - 70)
        assert.ok(riverX(route, p) - roadX(route, p) >= 106)
      }
    }
})

test('every route can earn two cards, with exactly one observation per ring', () => {
  for (const route of routes) {
    const f = makeFlight()
    for (let i = 0; i < GOAL * 2; i++) {
      const dest = waypoint(route, i)
      let hits = 0
      for (let frame = 0; frame < 310; frame++) {
        if (step(f, route, 1 / 60, idle, false, dest)) hits++
      }
      assert.equal(hits, 1)
      assert.equal(f.count, i + 1)
      assert.equal(f.next, f.count)
    }
  }
})

test('missed targets advance without awarding points and the pilot can return south', () => {
  const f = makeFlight()
  f.x = 70
  for (let i = 0; i < 6000; i++) step(f, 1, 1 / 30, { x: 0, y: -1 }, false, undefined, true)
  assert.equal(f.count, 0)
  assert.ok(f.next > 20)
  const y = f.y
  for (let i = 0; i < 120; i++) step(f, 1, 1 / 60, { x: 0, y: 1 }, true)
  assert.ok(f.y > y + 750)
})

test('neither idle time nor steering into a boundary inflates the odometer', () => {
  const f = makeFlight()
  for (let i = 0; i < 100; i++) step(f, 0, 1 / 60, idle, false)
  assert.equal(f.distance, 0)
  for (let i = 0; i < 600; i++) step(f, 0, 1 / 60, { x: 1, y: 0 }, true)
  assert.ok(f.x < WIDTH)
  assert.ok(Math.abs(f.distance - (f.x - 521) * 0.001) < 1e-6)
})

test('camera maintains bird framing and inverts taps over the whole zoom range', () => {
  for (const height of [708, 1191.5]) {
    for (const x of [70, 315, 521, WIDTH - 70]) {
      for (let z = 60; z <= 300; z += 3) {
        const f = { ...makeFlight(), y: -2578523.54, x, zoom: z / 100 }
        const view = camera(f, height)
        assert.ok(view.left >= -MARGIN - 1e-6)
        assert.ok(view.left + WIDTH / f.zoom <= WIDTH + MARGIN + 1e-6)
        const bird = view.screen(f)
        assert.ok(bird.x >= 69.99 && bird.x <= WIDTH - 69.99)
        assert.ok(Math.abs(bird.y - height * 0.61) < 1e-6)
        for (const p of [
          { x: 0, y: 0 },
          { x: WIDTH, y: height },
          { x: 74, y: 428 },
        ]) {
          const result = view.screen(view.world(p))
          assert.ok(Math.hypot(result.x - p.x, result.y - p.y) < 1e-6)
        }
      }
    }
  }
})

test('zoom steps work after a free pinch, clamp at both ends and reset without pilot drift', () => {
  const f = makeFlight()
  assert.equal(zoomStep(1.62, 1), 2)
  assert.equal(zoomStep(1.62, -1), 1.5)
  assert.equal(zoomStep(1.62, 0), 1)
  assert.equal(limitZoom(-2), MIN_ZOOM)
  assert.equal(limitZoom(9), MAX_ZOOM)
  f.desiredZoom = 3
  easeZoom(f, 1 / 60, false)
  assert.ok(f.zoom > 1 && f.zoom < 3)
  for (let i = 0; i < 60; i++) easeZoom(f, 1 / 60, false)
  assert.equal(f.zoom, 3)
  f.desiredZoom = 0.6
  easeZoom(f, 0, true)
  assert.equal(f.zoom, 0.6)
  assert.equal(f.distance, 0)
  assert.equal(f.y, 0)
})

test('edge arrows point at the world target and return to a ring when it comes into view', () => {
  const f = makeFlight()
  const goal = waypoint(0, 0)
  f.zoom = 3
  f.x = 790
  f.y = goal.y
  const left = marker(f, 0, camera(f, 708))
  assert.ok(left.offscreen)
  assert.equal(left.x, 74)
  assert.equal(Math.cos(left.angle), -1)
  f.next = 1
  f.x = 108
  f.y = waypoint(0, 1).y
  const right = marker(f, 0, camera(f, 708))
  assert.equal(right.x, WIDTH - 74)
  assert.equal(right.angle, 0)
  f.zoom = 0.6
  const v = camera(f, 708)
  const ring = marker(f, 0, v)
  assert.equal(ring.offscreen, false)
  const actual = v.world(ring)
  assert.ok(Math.abs(actual.x - waypoint(0, 1).x) < 1e-6)
})

test('takeoff, glide and boosted turns drive two joint chains continuously', () => {
  const f = makeFlight()
  for (let i = 0; i < 20; i++) step(f, 0, 1 / 60, { x: 0, y: -1 }, false)
  assert.ok(f.stroke > 0.78)
  for (let i = 0; i < 185; i++) step(f, 0, 1 / 60, { x: 0, y: -1 }, false)
  assert.ok(f.stroke < 0.18)
  for (let i = 0; i < 7; i++) step(f, 0, 1 / 60, { x: 1, y: 0 }, true)
  assert.ok(f.bank > 0.32)
  const left = wingPose(f, -1, false)
  const right = wingPose(f, 1, false)
  assert.ok(left.wristZ > right.wristZ)
  assert.notEqual(left.tipY, right.tipY)
  const fixed = wingPose(f, 1, true)
  const span = []
  for (let i = 0; i < 90; i++) {
    step(f, 0, 1 / 60, { x: 1, y: 0 }, true)
    span.push(wingPose(f, 1, false).tipX)
    assert.deepEqual(wingPose(f, 1, true), fixed)
  }
  assert.ok(Math.max(...span) - Math.min(...span) > 14)
  assert.ok(Math.abs(f.bank) < 0.02)
})

test('a visible observation ring and its hit boundary share the same world radius at every zoom', () => {
  for (const zoom of [MIN_ZOOM, 1, 1.35, 1.75, 2, MAX_ZOOM]) {
    const goal = waypoint(1, 0)
    const f = { ...makeFlight(), ...goal, zoom }
    f.y += RADIUS + 1
    const view = camera(f, 708)
    const ring = marker(f, 1, view)
    assert.ok(!ring.offscreen)
    const edge = view.world({ x: ring.x, y: ring.y + ring.radius })
    assert.equal(step(f, 1, 0, idle, false), false)
    f.y = edge.y - 0.01
    assert.equal(step(f, 1, 0, idle, false), true)
    assert.equal(f.count, 1)
  }
})
