// Render the same offline page frame-by-frame. Encoding speed never affects playback timing.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { parse, join } from 'node:path'
import { makeStills } from './trailer-stills.mjs'

const html = readFileSync('public/trailer/index.html')
const fps = 30
const path = '/' + randomUUID()
const custom = process.argv[2] === '--project'
const input = process.argv[3]
if (custom && (!input || !input.endsWith('.json') || statSync(input).size > 10 * 1024 ** 2))
  throw Error('Pass a trailer project: npm run trailer:export -- "path/to/project.json"')
const project = custom ? JSON.parse(readFileSync(input, 'utf8')) : null
const output = custom
  ? join(parse(input).dir, parse(input).name + '-' + Date.now() + '.mp4')
  : 'docs/screenshots/seasonal-flight-trailer.mp4'
if (!custom) mkdirSync('docs/screenshots', { recursive: true })
const temporary = output + '.' + randomUUID() + '.mp4'
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
function encode() {
  return spawn(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      fps,
      '-c:v',
      'mjpeg',
      '-i',
      '-',
      '-i',
      'trailer/soundtrack.mp3',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-threads',
      '6',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=四季航迹 · 空中田野志',
      '-t',
      '90',
      temporary,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
}
let encoder
let frame = 0
const server = createServer(async (request, response) => {
  if (request.method === 'GET' && request.url === path) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    response.end(html)
    return
  }
  if (
    !encoder ||
    request.method !== 'POST' ||
    request.url !== path + '/' + frame ||
    request.headers['content-type'] !== 'image/jpeg'
  ) {
    response.writeHead(404).end()
    return
  }
  try {
    for await (const chunk of request) {
      if (encoder.stdin.destroyed) throw Error('FFmpeg closed the input stream')
      if (!encoder.stdin.write(chunk)) await once(encoder.stdin, 'drain')
    }
    frame++
    if (frame % (fps * 10) === 0) console.log(frame / fps + ' / 90 s')
    response.writeHead(204).end()
  } catch (e) {
    response.writeHead(500).end()
    console.error(e)
  }
})
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const page = await browser.newPage({ reducedMotion: 'no-preference' })
  page.on('pageerror', (e) => console.error(e))
  await page.goto('http://127.0.0.1:' + server.address().port + path + '#render')
  await page.waitForFunction(() => window.renderAt)
  if (custom) await page.evaluate((data) => window.useProject(data), project)
  encoder = encode()
  encoder.stdin.on('error', (e) => console.error(e.message))
  await once(encoder, 'spawn')
  const exit = once(encoder, 'close')
  await page.evaluate(async (fps) => {
    const canvas = document.querySelector('#film')
    for (let i = 0; i < fps * 90; i++) {
      window.renderAt(i / fps)
      const body = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.965))
      const response = await fetch(location.pathname + '/' + i, { method: 'POST', body })
      if (!response.ok) throw Error('Frame ' + i + ' failed')
    }
  }, fps)
  encoder.stdin.end()
  if ((await exit)[0] !== 0 || frame !== fps * 90) throw Error('Failed to encode trailer')
  renameSync(temporary, output)
  if (!custom) makeStills(output)
  console.log(output)
} finally {
  await browser.close()
  server.close()
  if (encoder?.exitCode === null) encoder.kill()
  rmSync(temporary, { force: true })
}
