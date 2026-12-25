import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Compass({ angle }: { angle: number }) {
  return (
    <svg className="compass" viewBox="0 0 148 148" aria-label="飞行方向" role="img">
      <circle cx="74" cy="74" r="53" stroke="currentColor" opacity=".38" fill="none" />
      <circle cx="74" cy="74" r="40" stroke="currentColor" strokeDasharray="1 4" opacity=".35" fill="none" />
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + i * 6 + ' 74 74)'}
          d={'M74 24v' + (i % 5 ? 3 : 8)}
          opacity={i % 5 ? 0.44 : 0.88}
          stroke="currentColor"
        />
      ))}
      <g textAnchor="middle" fontFamily="Georgia, serif" fontSize="13" fill="currentColor">
        <text x="74" y="14" fill="var(--oxide)">
          N
        </text>
        <text x="136" y="79">
          E
        </text>
        <text x="74" y="143">
          S
        </text>
        <text x="10" y="79">
          W
        </text>
      </g>
      <g transform={'rotate(' + (angle * 180) / Math.PI + ' 74 74)'}>
        <path d="M74 32L84 74H64Z" fill="var(--oxide)" />
        <path d="M74 116L84 74H64Z" fill="currentColor" />
        <path d="M74 32L64 74 74 116Z" fill="white" opacity=".35" />
        <circle cx="74" cy="74" r="4.7" fill="var(--paper)" stroke="currentColor" />
      </g>
    </svg>
  )
}

export function Mark() {
  return <img className="mark" alt="" src="/flight/mark.svg" />
}

export function Trailer({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const player = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== player.current?.contentWindow) return
      if (event.data === 'seasonal-flight:close') close()
      if (event.data === 'seasonal-flight:ready') {
        setReady(true)
        player.current?.focus()
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [close])
  return (
    <dialog
      ref={ref}
      className="trailer-dialog"
      aria-label="四季航迹宣传片"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <iframe ref={player} title="四季航迹宣传片" src="/trailer/index.html#game" allowFullScreen />
      {!ready && (
        <button onClick={close}>
          返回游戏 <X />
        </button>
      )}
    </dialog>
  )
}

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modal-content">
        <div className="modal-heading">
          <h2>{title}</h2>
          <button className="round" onClick={close} aria-label="关闭">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Guide() {
  return (
    <div className="guide">
      <div className="poses">
        {[
          ['beat', '拍翼加速'],
          ['soar', '展翅滑翔'],
          ['bank', '侧倾转向'],
        ].map(([pose, label]) => (
          <figure key={pose}>
            <img src={'/flight/' + pose + '.webp'} width={468} height={336} alt="" />
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
      <p>
        轻点地图飞向一处，按住拖动或用方向键、WASD 转向。按住 Shift
        加速，空格暂停。开启「持续滑翔」后，松开方向键会恢复向北飞行。
      </p>
      <p>
        滚轮、双指捏合或加减键可在 60% 至 300% 之间缩放。点击百分比或按 0
        复位。暂停时也能缩放、拍照和下载明信片。
      </p>
      <p>
        轻点光圈或画面边缘的箭头飞往观测点。错过时继续向北，就会遇见下一处。每穿过三个光圈，手帐就会更新这条航线的明信片。
      </p>
      <p>
        重新起飞会重置本航线的里程和进度，已收录的明信片留在本机浏览器。在「影像放映」中，用左右方向键切换原片章节。
      </p>
      <small>
        配乐来自 Yoiyami、Cleyton Kauffman 与 Kevin MacLeod。
        <a href="https://incompetech.com/" target="_blank" rel="noreferrer">
          Kevin MacLeod
        </a>{' '}
        的 Meditation Impromptu 03 和 Avec Soin 使用{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>{' '}
        授权。
        <a href="/assets/audio/music-manifest.json" target="_blank" rel="noreferrer">
          完整曲目
        </a>
      </small>
    </div>
  )
}
