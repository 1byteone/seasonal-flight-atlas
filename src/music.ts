import { useEffect, useRef } from 'react'

const sceneMusic: Record<string, string> = {
  'la-pampa': '/assets/audio/sunset-plains.mp3',
  niigata: '/assets/audio/meditation-impromptu-03.mp3',
  allgau: '/assets/audio/avec-soin.mp3',
  serengeti: '/assets/audio/exploration-theme.mp3',
  'punjab-main': '/assets/audio/sunset-plains.mp3',
  lapland: '/assets/audio/first-light-particles.mp3',
  'punjab-alt': '/assets/audio/avec-soin.mp3',
  normandy: '/assets/audio/first-light-particles.mp3',
}
const MUSIC_VOLUME = 0.42

// Crossfade only between active tracks. Stop every outgoing element on pause.
export function useMusic(scene: string, enabled: boolean, onFailure: () => void) {
  const active = useRef<HTMLAudioElement | null>(null)
  const name = sceneMusic[scene]
  useEffect(() => {
    if (!enabled) {
      active.current?.pause()
      return
    }
    const previous = active.current
    const next = previous?.getAttribute('src') === name ? previous : new Audio(name)
    active.current = next
    next.loop = true
    next.volume = 0
    let frame = 0,
      cancelled = false
    void next
      .play()
      .then(() => {
        if (cancelled) return
        const start = performance.now()
        const fade = (now: number) => {
          const t = Math.min(1, Math.max(0, (now - start) / 620))
          next.volume = t * MUSIC_VOLUME
          if (previous && previous !== next) {
            previous.volume = (1 - t) * MUSIC_VOLUME
            if (t === 1) previous.pause()
          }
          if (t < 1) frame = requestAnimationFrame(fade)
        }
        frame = requestAnimationFrame(fade)
      })
      .catch(() => {
        if (!cancelled) onFailure()
      })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      if (previous !== next) previous?.pause()
    }
  }, [name, enabled, onFailure])
  useEffect(() => () => active.current?.pause(), [])
}
