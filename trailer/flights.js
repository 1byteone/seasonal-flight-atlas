import { createPainter, visibleBands } from '../src/flight/render'
import { makeFlight, step, waypoint, WIDTH } from '../src/flight/world'
import { camera } from '../src/flight/camera'
import TerrainWorker from './terrain-worker.js?worker&inline'
import { ease } from './story'

const hz = 60
// Seekable takes. Record the game's inputs at fixed intervals, never extrapolate
// the bird from a previous frame or issue a collection event to the live game.
function simulate(observe) {
  const f = makeFlight()
  const frames = []
  const start = observe ? 54 : 24
  for (let i = 0; i < 14 * hz; i++) {
    const t = i / hz + start
    if (observe) {
      step(f, 5, 1 / hz, { x: 0, y: 0 }, false, waypoint(5, f.next), t > 65.53)
      f.zoom = 1.04 + 0.22 * ease((t - 60.9) / 2.3) + 0.34 * ease((t - 63.5) / 3.45)
    } else {
      const x =
        -0.92 * ease((t - 26.95) / 0.31) + 1.95 * ease((t - 28.14) / 0.4) - 1.03 * ease((t - 29.39) / 0.38)
      step(f, 1, 1 / hz, { x, y: -1 }, t >= 29.55 && t < 31.27, undefined, t >= 31.27)
      f.zoom = 1.88 - 0.72 * ease((t - 24) / 2.8) + 1.42 * ease((t - 30.75) / 3.18)
    }
    frames.push({ ...f })
  }
  return (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.floor((t - start) * hz)))]
}
export const observation = simulate(true)
const takeoff = simulate(false)

const keyFor = (route, band, detailed) => [route, band, detailed].join('/')

// Only the two short, pre-recorded takes have a bounded set of terrain bands.
// With no worker support or an early seek the normal game renderer fills misses.
async function prepare(art, cache) {
  if (!window.OffscreenCanvas || !window.createImageBitmap || !window.Worker) return
  const jobs = new Map()
  for (const [route, start, length, take] of [
    [1, 24, 11, takeoff],
    [5, 54, 14, observation],
  ]) {
    for (let tick = 0; tick < hz * length; tick++) {
      const view = camera(take(start + tick / hz), (WIDTH * 9) / 16)
      const bands = visibleBands(view)
      for (let i = bands.start; i <= bands.end; i++) {
        const key = keyFor(route, i, bands.needsDetail)
        jobs.set(key, [key, route, i, bands.needsDetail])
      }
    }
  }
  const [atlas, brush, shadows] = await Promise.all(
    [art.atlas, art.brush, art.shadows].map((img) => createImageBitmap(img)),
  )
  const worker = new TerrainWorker()
  worker.onmessage = ({ data }) => cache.set(data.key, data.image)
  worker.onerror = () => worker.terminate()
  worker.postMessage({ art: { atlas, brush, shadows }, jobs: [...jobs.values()] }, [atlas, brush, shadows])
}

export function flightDeck(images, resolution) {
  const atlas = images.atlas
  const shadows = document.createElement('canvas')
  shadows.width = atlas.width
  shadows.height = atlas.height
  const ctx = shadows.getContext('2d')
  ctx.drawImage(atlas, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#102d33'
  ctx.fillRect(0, 0, atlas.width, atlas.height)
  const art = { atlas, shadows, brush: images.grass, paper: images.paper }
  const prepared = new Map()
  if (location.hash !== '#render') {
    prepare(art, prepared).catch(() => console.warn('使用实时地形绘制'))
  }
  const c = document.createElement('canvas')
  c.width = resolution
  c.height = (c.width * 9) / 16
  let route, painter, cached
  return (kind, t) => {
    const next = kind === 'flight' ? 1 : 5
    if (kind === 'photo' && cached) return cached
    if (route !== next) {
      route = next
      painter = createPainter(c, art, route, (i, detailed) => prepared.get(keyFor(next, i, detailed)))
    }
    const f = next === 1 ? takeoff(t) : observation(kind === 'photo' ? 67.1 : t)
    painter(f, kind !== 'observe' || f.count >= 3)
    if (kind === 'photo') {
      cached = document.createElement('canvas')
      cached.width = c.width
      cached.height = c.height
      cached.getContext('2d').drawImage(c, 0, 0)
      return cached
    }
    return c
  }
}
