// Optional post-production step. Only needed after changing lines, voice or music.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const lines = JSON.parse(readFileSync('trailer/lines.json'))
const rate = 48000
const length = 90 * rate
const samples = (seconds) => Math.round(seconds * rate)
const ffmpeg = (args, input) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 64 * 1024 ** 2 })
function pcm(path, channels, filters = 'anull') {
  const b = ffmpeg(['-i', path, '-af', filters, '-ar', rate, '-ac', channels, '-f', 'f32le', '-'])
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
}
const music = pcm('public/assets/audio/first-light-particles.mp3', 2, 'atrim=start=9:duration=90')
const voice = new Float32Array(length)
const duck = new Float32Array(length)
for (const [index, [start, end]] of lines.entries()) {
  const path = 'trailer/voice/' + String(index + 1).padStart(2, '0') + '.mp3'
  const duration = pcm(path, 1).length / rate
  const speed = Math.max(1, duration / (end - start - 0.025))
  const data = pcm(path, 1, 'highpass=f=85,atempo=' + speed)
  const rms = Math.sqrt(data.reduce((sum, n) => sum + n * n, 0) / data.length)
  const gain = Math.min(1.9, 0.105 / rms)
  const offset = samples(start)
  if (end > (lines[index + 1]?.[0] ?? 90) || offset + data.length > samples(end) + 1200)
    throw Error('Voice overrun at line ' + (index + 1))
  for (let i = 0; i < data.length; i++)
    voice[offset + i] = data[i] * gain * Math.min(1, i / 260, (data.length - i) / 420)
  for (let i = -12000; i < data.length + 19000 && offset + i < length; i++)
    duck[offset + i] = Math.max(duck[offset + i], Math.min(1, 1 + i / 12000, 1 + (data.length - i) / 19000))
}
const mix = new Float32Array(length * 2)
for (let i = 0; i < length; i++) {
  const bed = (0.62 - 0.31 * duck[i]) * Math.min(1, i / rate, (length - i) / (rate * 2.7))
  for (let j = i * 2; j < i * 2 + 2; j++) mix[j] = music[j] * bed + voice[i]
}
let seed = 770
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0
  return seed / 2147483648
}
function effect(start, duration, generate, pan = 0) {
  const first = samples(start)
  for (let i = 0; i < samples(duration); i++) {
    const v = generate(i / rate, i / (rate * duration))
    mix[2 * (first + i)] += v * (1 - pan)
    mix[2 * (first + i) + 1] += v * (1 + pan)
  }
}
const sin = (hz, t) => Math.sin(2 * Math.PI * hz * t)
function rustle(start, duration, volume, filter, pan) {
  let low = 0
  effect(
    start,
    duration,
    (_, x) => {
      low += filter * (noise() - low)
      return volume * low * Math.sin(x * Math.PI) ** 2
    },
    pan,
  )
}
function bell(at, hz, volume, pan) {
  effect(
    at,
    1.7,
    (t, x) =>
      (sin(hz, t) + 0.28 * sin(hz * 2.003, t) + 0.1 * sin(hz * 3.02, t)) *
      Math.min(1, t * 110) *
      Math.exp(-5.6 * x) *
      volume,
    pan,
  )
}
for (const at of [2.1, 7.5, 15.4, 23.2, 29.1, 33.45, 40.94, 50.9, 53.2, 77.2, 83])
  rustle(at, 1.22, 0.23, 0.025, 0.18)
for (const at of [4, 4.25, 80.45, 80.7])
  effect(at, 0.2, (t, x) => 0.017 * Math.sin(Math.PI * x) ** 2 * sin(1900 + 280 * Math.sin(5 * x), t), 0.55)
for (const at of [16, 16.35, 16.7, 17.05, 20.9, 68.35, 72.45, 72.68]) rustle(at, 0.33, 0.07, 0.36, -0.22)
bell(0.2, 659.26, 0.052, 0)
bell(21.2, 880, 0.045, 0.16)
bell(55.45, 659.26, 0.076, -0.25)
bell(58.42, 783.99, 0.071, 0.25)
bell(60.9, 987.77, 0.068, -0.1)
for (const at of [67.09, 67.19, 76.21]) {
  rustle(at, 0.065, 0.26, 0.72, 0)
  effect(at, 0.13, (t, x) => 0.104 * sin(210 - x * 75, t) * Math.exp(-8 * x))
}
bell(84.01, 523.25, 0.056, 0.2)
bell(84.31, 783.99, 0.041, -0.2)
ffmpeg(
  [
    '-f',
    'f32le',
    '-ar',
    rate,
    '-ac',
    2,
    '-i',
    '-',
    '-af',
    'alimiter=limit=0.88:level=0:latency=1',
    '-b:a',
    '160k',
    'trailer/soundtrack.mp3',
  ],
  Buffer.from(mix.buffer),
)
