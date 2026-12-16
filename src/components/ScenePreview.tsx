import { useState, useRef } from 'react'
import type { atlasScenes } from '../data/atlasScenes'

export function ScenePreview({
  scene,
  index,
  isActive,
  onSelect,
}: {
  scene: (typeof atlasScenes)[number]
  index: number
  isActive: boolean
  onSelect: () => void
}) {
  const previewRef = useRef<HTMLVideoElement>(null)
  const [previewing, setPreviewing] = useState(false)
  const start = scene.segmentStart ?? 0
  const end = scene.segmentEnd

  const startPreview = () => {
    setPreviewing(true)
    const video = previewRef.current
    if (!video) return
    if (video.readyState < 1) {
      video.load()
      return
    }
    video.currentTime = start
    void video.play().catch(() => setPreviewing(false))
  }

  const stopPreview = () => {
    setPreviewing(false)
    const video = previewRef.current
    if (!video) return
    video.pause()
    video.currentTime = start
  }

  const handleMetadata = () => {
    const video = previewRef.current
    if (!video) return
    video.currentTime = Math.min(start, Math.max(0, video.duration - 0.05))
    if (previewing) void video.play().catch(() => setPreviewing(false))
  }

  const handleTimeUpdate = () => {
    const video = previewRef.current
    if (!video || !end || video.currentTime < end) return
    video.currentTime = start
    if (previewing) void video.play().catch(() => setPreviewing(false))
  }

  return (
    <button
      type="button"
      className={`filmstrip-item ${isActive ? 'is-active' : ''} ${previewing ? 'is-previewing' : ''}`}
      onClick={onSelect}
      onMouseEnter={startPreview}
      onMouseLeave={stopPreview}
      onFocus={startPreview}
      onBlur={stopPreview}
      aria-label={`播放 ${scene.placeZh}`}
      aria-current={isActive ? 'true' : undefined}
    >
      <span className="filmstrip-thumb">
        <img src={'/flight/route-' + (index + 1) + '.webp'} alt="" />
        <video
          ref={previewRef}
          muted
          playsInline
          preload="none"
          onLoadedMetadata={handleMetadata}
          onTimeUpdate={handleTimeUpdate}
          aria-hidden="true"
        >
          <source src={scene.videoSrc} type="video/mp4" />
        </video>
      </span>
      <span className="filmstrip-label">{scene.placeZh}</span>
    </button>
  )
}
