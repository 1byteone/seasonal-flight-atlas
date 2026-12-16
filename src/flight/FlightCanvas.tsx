import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Play } from 'lucide-react'
import { GOAL, WIDTH, limitX, limitZoom, step, waypoint, type Flight, type Point } from './world'
import { createPainter } from './render'
import { camera, marker, easeZoom, zoomStep } from './camera'
import { loadArt } from './terrain'

export type FlightHandle = { photograph: () => string; focus: () => void; zoom: (direction: number) => void }
type Props = {
  ref: Ref<FlightHandle>
  route: number
  flight: Flight
  cruising: boolean
  paused: boolean
  covered: boolean
  onPause: (paused: boolean) => void
  onChange: (f: Flight) => void
  onCollect: (f: Flight, image?: string) => void
}

const arrows: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}
const controls: Record<string, string> = {
  KeyW: 'ArrowUp',
  KeyS: 'ArrowDown',
  KeyA: 'ArrowLeft',
  KeyD: 'ArrowRight',
}

export function FlightCanvas({
  ref,
  route,
  flight,
  cruising,
  paused,
  covered,
  onPause,
  onChange,
  onCollect,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const paint = useRef<ReturnType<typeof createPainter> | null>(null)
  const blocked = paused || covered
  const photograph = () => {
    if (!paint.current || !canvas.current) return ''
    paint.current(flight, true)
    const image = canvas.current.toDataURL('image/webp', 0.85)
    paint.current(flight)
    return image
  }
  const setZoom = useCallback(
    (z: number, instant = false) => {
      flight.desiredZoom = limitZoom(z)
      if (instant || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        flight.zoom = flight.desiredZoom
        paint.current?.(flight)
      }
      onChange(flight)
    },
    [flight, paused, onChange],
  )
  const zoom = useCallback(
    (direction: number) => setZoom(zoomStep(flight.desiredZoom, direction)),
    [flight, setZoom],
  )
  useImperativeHandle(ref, () => ({
    photograph,
    focus: () => canvas.current?.focus({ preventScroll: true }),
    zoom,
  }))
  useEffect(() => {
    const el = canvas.current!
    let alive = true
    const resize = () => {
      if (!el.clientWidth) return
      const w = Math.max(WIDTH, Math.min(1536, Math.round(el.clientWidth * window.devicePixelRatio)))
      const h = Math.round((w * el.clientHeight) / el.clientWidth)
      if (el.width !== w) el.width = w
      if (el.height !== h) el.height = h
      paint.current?.(flight)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    loadArt(route)
      .then((art) => {
        if (!alive) return
        paint.current = createPainter(el, art, route)
        resize()
        setStatus('ready')
      })
      .catch(() => {
        if (alive) setStatus('error')
      })
    return () => {
      alive = false
      observer.disconnect()
      paint.current = null
    }
  }, [flight, route, retry])

  useEffect(() => {
    if (status !== 'ready' || covered) return
    const el = canvas.current!
    const keys = new Set<string>()
    let target: Point | undefined
    let pressedAt = 0
    let drag: Point | undefined
    const pointers = new Map<number, Point>()
    let tap: Point | undefined
    let pinch: { span: number; zoom: number } | undefined
    const view = () => camera(flight, (WIDTH * el.height) / el.width)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    function keyDown(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey) return
      if (e.code === 'Space' || e.code === 'Escape') {
        if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
          return
        e.preventDefault()
        if (!e.repeat) onPause(!paused)
        return
      }
      if (['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(e.code)) {
        e.preventDefault()
        zoom(e.code.endsWith('0') ? 0 : e.code === 'Minus' || e.code === 'NumpadSubtract' ? -1 : 1)
        return
      }
      const name = controls[e.code] ?? e.code
      if (paused || (!arrows[name] && !name.startsWith('Shift'))) return
      e.preventDefault()
      if (arrows[name] && document.activeElement !== el) el.focus({ preventScroll: true })
      if (arrows[name]) {
        target = undefined
        drag = undefined
      }
      keys.add(name)
    }
    function keyUp(e: KeyboardEvent) {
      keys.delete(controls[e.code] ?? e.code)
    }
    function wheel(e: WheelEvent) {
      if (e.metaKey || !e.deltaY) return
      e.preventDefault()
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1)
      setZoom(flight.desiredZoom * Math.exp(-delta * (e.ctrlKey ? 0.009 : 0.002)))
    }
    function position(e: PointerEvent) {
      const rect = el.getBoundingClientRect()
      return {
        x: ((e.clientX - rect.left) * WIDTH) / rect.width,
        y: ((e.clientY - rect.top) * view().height) / rect.height,
      }
    }
    function aim(p: Point) {
      const v = view()
      const goal = marker(flight, route, v)
      if (Math.hypot(p.x - goal.x, p.y - goal.y) < Math.max(64, goal.radius + 10)) {
        target = waypoint(route, flight.next)
        drag = undefined
      } else {
        drag = p
        target = v.world(p)
        target.x = limitX(target.x)
      }
    }
    function fingerSpan() {
      const [a, b] = pointers.values()
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
    }
    function down(e: PointerEvent) {
      if (e.button !== 0) return
      if (e.pointerType !== 'touch') el.focus({ preventScroll: true })
      el.setPointerCapture(e.pointerId)
      const p = position(e)
      pointers.set(e.pointerId, p)
      if (pointers.size === 2) {
        pinch = { span: fingerSpan(), zoom: flight.zoom }
        drag = target = tap = undefined
      }
      if (pinch || blocked) return
      pressedAt = performance.now()
      // Do not start a flight while the second finger is still arriving.
      if (e.pointerType === 'touch') tap = p
      else aim(p)
    }
    function move(e: PointerEvent) {
      if (!pointers.has(e.pointerId)) return
      const p = position(e)
      pointers.set(e.pointerId, p)
      if (pinch) {
        if (pointers.size === 2) setZoom((pinch.zoom * fingerSpan()) / pinch.span, true)
        return
      }
      if (blocked || (tap && Math.hypot(p.x - tap.x, p.y - tap.y) < 14)) return
      tap = undefined
      aim(p)
    }
    function up(e: PointerEvent) {
      if (!pointers.delete(e.pointerId)) return
      if (pinch) {
        if (!pointers.size) pinch = undefined
        return
      }
      if (tap && !blocked) aim(tap)
      else if (drag && performance.now() - pressedAt > 240) target = undefined
      tap = drag = undefined
    }
    function cancel() {
      pointers.clear()
      tap = drag = target = pinch = undefined
      keys.clear()
    }
    function hidden() {
      cancel()
      if (document.hidden) onPause(true)
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hidden)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    let last = performance.now(),
      lastReport = 0,
      id = 0
    function frame(now: number) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const dir = { x: 0, y: 0 }
      for (const key of keys) {
        if (arrows[key]) {
          dir.x += arrows[key].x
          dir.y += arrows[key].y
        }
      }
      easeZoom(flight, dt, reduced.matches)
      if (tap && now - pressedAt > 260) {
        aim(tap)
        tap = undefined
      }
      if (drag) {
        target = view().world(drag)
        target.x = limitX(target.x)
      }
      if (target && !drag && Math.hypot(target.x - flight.x, target.y - flight.y) < 2) target = undefined
      const auto = cruising && !target && !dir.x && !dir.y
      if (auto) dir.y = -1
      const hit = step(flight, route, dt, dir, keys.has('ShiftLeft') || keys.has('ShiftRight'), target, auto)
      if (hit && !drag) target = undefined
      paint.current?.(flight)
      if (hit || now - lastReport > 90) {
        onChange(flight)
        lastReport = now
      }
      if (hit) {
        const complete = flight.count % GOAL === 0
        onCollect(flight, complete ? photograph() : undefined)
        if (complete) return
      }
      id = requestAnimationFrame(frame)
    }
    if (!blocked) id = requestAnimationFrame(frame)
    else {
      if (flight.zoom !== flight.desiredZoom) {
        easeZoom(flight, 0, true)
        paint.current?.(flight)
      }
      onChange(flight)
    }
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hidden)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
    }
  }, [flight, route, status, cruising, paused, covered, blocked, onPause, onChange, onCollect, zoom, setZoom])
  return (
    <div className="airspace">
      <canvas
        ref={canvas}
        width={WIDTH}
        height={708}
        tabIndex={0}
        aria-label="飞行地图。方向键或 WASD 控制白鸟，点击光圈飞往观测点。滚轮、双指或加减键缩放，0 复位，空格暂停。"
      />
      {status === 'loading' && (
        <div className="air-message" role="status">
          正在铺开地图…
        </div>
      )}
      {status === 'error' && (
        <div className="air-message">
          地图加载失败
          <button
            onClick={() => {
              setStatus('loading')
              setRetry((n) => n + 1)
            }}
          >
            重新加载
          </button>
        </div>
      )}
      {paused && status === 'ready' && (
        <button className="air-message resume" onClick={() => onPause(false)}>
          <Play fill="currentColor" /> 继续飞行
        </button>
      )}
    </div>
  )
}
