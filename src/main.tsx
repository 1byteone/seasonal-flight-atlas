import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CircleHelp,
  Clapperboard,
  Compass as CompassIcon,
  Download,
  Film,
  GitFork,
  LocateFixed,
  MapPin,
  MousePointer2,
  Minus,
  Plus,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react'
import { atlasScenes } from './data/atlasScenes'
import { PixelFaithfulVideo, type PixelFaithfulVideoHandle } from './components/PixelFaithfulVideo'
import { ScenePreview } from './components/ScenePreview'
import { Compass, Guide, Mark, Modal, Trailer } from './components/FlightTools'
import { FlightCanvas, type FlightHandle } from './flight/FlightCanvas'
import { GOAL, MIN_ZOOM, MAX_ZOOM, makeFlight, type Flight } from './flight/world'
import { stampUrl, downloadCard, readBook, saveCard, type Postcard } from './flight/postcard'
import { useMusic } from './music'
import './styles.css'

const total = atlasScenes.length
const number = (n: number) => String(n).padStart(2, '0')
const instruments = (f: Flight) => ({
  count: f.count,
  zoom: Math.round(f.desiredZoom * 100),
  km: f.distance.toFixed(2),
  angle: Math.round(f.angle * 100) / 100,
})
const postcard = (route: number, f: Flight, image: string): Postcard => ({
  route,
  image,
  km: f.distance.toFixed(2),
  count: f.count,
  date: new Date().toLocaleDateString('sv-SE'),
})

function App() {
  const [index, setIndex] = useState(0)
  const [film, setFilm] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [cruising, setCruising] = useState(false)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(false)
  const [panel, setPanel] = useState<
    'guide' | 'book' | 'restart' | 'photo' | 'earned' | 'saved' | 'trailer' | null
  >(null)
  const [book, setBook] = useState(readBook)
  const [card, setCard] = useState<Postcard | null>(null)
  const [message, setMessage] = useState('')
  const [stored, setStored] = useState(true)
  const [flights] = useState(() => atlasScenes.map(() => ({ current: makeFlight() })))
  const [info, setInfo] = useState(() => instruments(flights[0].current))
  const game = useRef<FlightHandle>(null)
  const video = useRef<PixelFaithfulVideoHandle>(null)
  const strip = useRef<HTMLElement>(null)
  const resume = useRef(false)
  const scene = atlasScenes[index]
  const collected = book.filter(Boolean).length
  const done = info.count % GOAL
  const change = useCallback((f: Flight) => {
    const updated = instruments(f)
    setInfo((old) =>
      old.zoom === updated.zoom &&
      old.km === updated.km &&
      old.count === updated.count &&
      old.angle === updated.angle
        ? old
        : updated,
    )
  }, [])
  const collect = useCallback(
    (f: Flight, image?: string) => {
      if (!image) {
        setMessage('观测成功  ·  ' + (f.count % GOAL) + ' / ' + GOAL)
        return
      }
      const earned = postcard(index, f, image)
      setBook((old) => old.map((v, i) => (i === index ? earned : v)))
      setStored(saveCard(earned))
      setCard(earned)
      setMessage('')
      setPanel('earned')
    },
    [index],
  )
  const audioError = useCallback(() => {
    setSound(false)
    setMessage('配乐加载失败，请稍后重试')
  }, [])
  useMusic(scene.id, sound && !panel && (film ? playing : !paused), audioError)

  const select = useCallback(
    (next: number) => {
      const i = (next + total) % total
      setIndex(i)
      setCruising(false)
      setInfo(instruments(flights[i].current))
      setMessage('')
      setPaused(false)
    },
    [flights],
  )
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => setMessage(''), 1700)
    return () => clearTimeout(id)
  }, [message])
  useEffect(() => {
    const nav = strip.current
    const item = nav?.querySelector<HTMLElement>('[aria-current="true"]')
    if (nav && item) nav.scrollLeft = item.offsetLeft - (nav.clientWidth - item.clientWidth) / 2
  }, [film, index])
  useEffect(() => {
    if (!film || panel) return
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') select(index + (e.key === 'ArrowRight' ? 1 : -1))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [film, panel, index, select])

  function open(which: 'book' | 'guide' | 'restart' | 'trailer') {
    resume.current = film && playing
    if (film) video.current?.pause()
    setPanel(which)
  }
  function close() {
    if (panel === 'saved') {
      setPanel('book')
      return
    }
    setPanel(null)
    if (film && resume.current) void video.current?.play().catch(() => setPlaying(false))
    resume.current = false
  }
  function fly(i: number) {
    setFilm(false)
    select(i)
    setPanel(null)
    resume.current = false
  }
  function photograph() {
    const image = game.current?.photograph()
    if (!image) {
      setMessage('地图还未就绪')
      return
    }
    setCard(postcard(index, flights[index].current, image))
    setPanel('photo')
  }

  return (
    <div className={'atlas ' + (film ? 'cinema' : 'explore')}>
      <header className="masthead">
        <div className="brand">
          <Mark />
          <div>
            四季航迹<small>空中田野志</small>
          </div>
        </div>
        <nav aria-label="浏览方式" className="modes">
          <button aria-pressed={!film} onClick={() => setFilm(false)}>
            <CompassIcon />
            自由飞行
          </button>
          <button aria-pressed={film} onClick={() => setFilm(true)}>
            <Film />
            影像放映
          </button>
          <button aria-label="飞行手帐" onClick={() => open('book')}>
            <BookOpen />
            飞行手帐{collected > 0 && <sup>{collected}</sup>}
          </button>
        </nav>
        <div className="utils">
          <button
            className="trailer-button"
            aria-label="观看宣传片"
            title="观看宣传片（90 秒）"
            onClick={() => open('trailer')}
          >
            <Clapperboard />
            <span>宣传片</span>
          </button>
          <button
            aria-pressed={sound}
            title={sound ? '关闭音乐' : '开启音乐'}
            aria-label={sound ? '关闭音乐' : '开启音乐'}
            onClick={() => setSound((v) => !v)}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button aria-label="飞行指南" title="飞行指南" onClick={() => open('guide')}>
            <CircleHelp />
          </button>
          <a
            href="https://github.com/1byteone/seasonal-flight-atlas"
            target="_blank"
            rel="noreferrer"
            title="查看 GitHub 仓库"
            aria-label="查看 GitHub 仓库"
          >
            <GitFork />
          </a>
        </div>
      </header>

      <main className="stage">
        <section className="location" key={scene.id}>
          {!film && (
            <div className="route-stamp" aria-hidden="true">
              <img className="stamp" src={stampUrl(index)} alt="" />
              <img className="postmark" src="/flight/postmark.svg" alt="" />
            </div>
          )}
          <div className="eyebrow">
            <i />
            {film ? '章节' : '航线'} {number(index + 1)} <span>/ {number(total)}</span>
          </div>
          <h1>{scene.placeZh}</h1>
          <div className="english">
            {scene.place}, {scene.country}
          </div>
          <div className="region">
            <MapPin />
            {scene.countryZh}
            <b>·</b>
            {scene.seasonLabelZh}
          </div>
          {!film && (
            <div className="mission" aria-live="polite">
              <div>
                <LocateFixed />
                观测点{' '}
                <strong>
                  {done} <span>/ {GOAL}</span>
                </strong>
              </div>
              <div className="segments">
                {Array.from({ length: GOAL }, (_, i) => (
                  <i key={i} className={i < done ? 'filled' : ''} />
                ))}
              </div>
              <p>飞过 {GOAL} 个光圈，收集风景明信片</p>
            </div>
          )}
        </section>

        <section className="view" aria-label={film ? '影像放映' : '飞行区'}>
          {film ? (
            <PixelFaithfulVideo
              ref={video}
              scene={scene}
              autoplay={!panel}
              onSegmentEnd={() => select(index + 1)}
              onPlaybackChange={setPlaying}
            />
          ) : (
            <FlightCanvas
              key={index}
              ref={game}
              route={index}
              flight={flights[index].current}
              cruising={cruising}
              paused={paused}
              covered={!!panel}
              onPause={setPaused}
              onChange={change}
              onCollect={collect}
            />
          )}
          {message && (
            <div role="status" className="toast">
              {message}
            </div>
          )}
        </section>

        {film ? (
          <aside className="story" key={scene.id + '-story'}>
            <h2>{scene.storyTitle}</h2>
            <p>{scene.storyLine}</p>
            <small>
              {Math.abs(scene.latitude).toFixed(3)}° {scene.latitude >= 0 ? 'N' : 'S'} ·{' '}
              {Math.abs(scene.longitude).toFixed(3)}° {scene.longitude >= 0 ? 'E' : 'W'}
            </small>
          </aside>
        ) : (
          <aside className="instruments">
            <Compass angle={info.angle} />
            <div className="distance">
              <span>飞行里程</span>
              <strong>{info.km}</strong> km
            </div>
            <div className="actions">
              <button
                className="round"
                aria-label={paused ? '继续飞行' : '暂停飞行'}
                title={paused ? '继续飞行' : '暂停飞行'}
                onClick={() => setPaused((v) => !v)}
              >
                {paused ? <Play /> : <Pause />}
              </button>
              <button
                className="round"
                title="重新起飞"
                aria-label="重新起飞"
                onClick={() => open('restart')}
              >
                <RotateCcw />
              </button>
              <button className="round" title="拍摄明信片" aria-label="拍摄明信片" onClick={photograph}>
                <Camera />
              </button>
            </div>
            <button
              className="cruise"
              aria-pressed={cruising}
              onClick={() => {
                game.current?.focus()
                setCruising((v) => !v)
                setPaused(false)
              }}
            >
              <Wind />
              {cruising ? '停止滑翔' : '持续滑翔'}
            </button>
          </aside>
        )}
      </main>
      {!film && (
        <div className="hint">
          <div className="zoom-tools" role="group" aria-label="地图缩放">
            <button
              aria-label="缩小地图"
              title="缩小地图 (−)"
              disabled={info.zoom <= MIN_ZOOM * 100}
              onClick={() => game.current?.zoom(-1)}
            >
              <Minus />
            </button>
            <button aria-label="恢复默认缩放" title="恢复默认缩放 (0)" onClick={() => game.current?.zoom(0)}>
              {info.zoom}%
            </button>
            <button
              aria-label="放大地图"
              title="放大地图 (+)"
              disabled={info.zoom >= MAX_ZOOM * 100}
              onClick={() => game.current?.zoom(1)}
            >
              <Plus />
            </button>
          </div>
          <span>
            <MousePointer2 />
            点击或拖动飞行，滚轮缩放
          </span>
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> 控制方向
          </span>
          <span>
            <kbd>Shift</kbd> 加速
          </span>
          <span>
            <kbd>空格</kbd> 暂停
          </span>
          <span className="mobile-hint">轻触飞行，双指缩放</span>
        </div>
      )}
      <div className="routes">
        <button className="round" aria-label="上一条航线" onClick={() => select(index - 1)}>
          <ArrowLeft />
        </button>
        <nav ref={strip} className="filmstrip" aria-label="选择航线">
          {atlasScenes.map((s, i) =>
            film ? (
              <ScenePreview
                key={s.id}
                scene={s}
                index={i}
                isActive={i === index}
                onSelect={() => select(i)}
              />
            ) : (
              <button
                key={s.id}
                className="filmstrip-item"
                aria-current={i === index ? 'true' : undefined}
                onClick={() => select(i)}
              >
                <span className="filmstrip-thumb">
                  <img src={'/flight/route-' + (i + 1) + '.webp'} alt="" />
                  {book[i] && <Check />}
                </span>
                <span className="filmstrip-label">{s.placeZh}</span>
              </button>
            ),
          )}
        </nav>
        <button className="round" aria-label="下一条航线" onClick={() => select(index + 1)}>
          <ArrowRight />
        </button>
      </div>
      {panel === 'trailer' && <Trailer close={close} />}
      {panel === 'guide' && (
        <Modal title="飞行指南" close={close}>
          <Guide />
        </Modal>
      )}
      {panel === 'restart' && (
        <Modal title="重新起飞？" close={close}>
          <p>本航线的里程和观测进度将归零，手帐中的明信片会保留。</p>
          <footer>
            <button onClick={close}>取消</button>
            <button
              className="primary"
              onClick={() => {
                flights[index].current = makeFlight()
                select(index)
                close()
              }}
            >
              重新起飞
            </button>
          </footer>
        </Modal>
      )}
      {panel === 'book' && (
        <Modal title={'飞行手帐  ·  ' + collected + ' / ' + total} close={close} wide>
          <p>
            {collected === total
              ? '八条航线的明信片已集齐。'
              : '穿过三个光圈，收录带有航线邮票的风景明信片。'}
          </p>
          <div className="collection">
            {book.map((entry, i) => (
              <button
                key={i}
                onClick={() => {
                  if (entry) {
                    setCard(entry)
                    setPanel('saved')
                  } else fly(i)
                }}
              >
                <span className={'specimen' + (entry ? ' collected' : '')}>
                  <img className="stamp" src={stampUrl(i)} alt="" />
                  {entry && <img className="postmark" src="/flight/postmark.svg" alt="" />}
                </span>
                <strong>{atlasScenes[i].placeZh}</strong>
                <small>{entry ? entry.date : '前往观测 →'}</small>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {(panel === 'photo' || panel === 'earned' || panel === 'saved') && card && (
        <Modal
          title={panel === 'earned' ? '已收录到飞行手帐' : panel === 'photo' ? '航拍留影' : '风景明信片'}
          close={close}
        >
          <div className="postcard">
            <img src={card.image} alt={atlasScenes[card.route].placeZh + '飞行留影'} />
            <div className="postcard-caption">
              <img className="stamp" src={stampUrl(card.route)} alt="" />
              <h2>{atlasScenes[card.route].placeZh}</h2>
              <small>
                {card.date} · {card.km} km · {card.count} 个观测点
              </small>
            </div>
          </div>
          {panel === 'earned' && !stored && <p role="alert">本机存储不可用，请下载保存这张明信片。</p>}
          <footer>
            <button onClick={() => void downloadCard(card)}>
              <Download />
              下载明信片
            </button>
            {panel === 'earned' && <button onClick={() => fly(index + 1)}>下一条航线</button>}
            <button className="primary" onClick={close}>
              {panel === 'saved' ? '返回手帐' : paused ? '返回地图' : '继续飞行'}
            </button>
          </footer>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
