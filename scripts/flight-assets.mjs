// Rebuild the flight atlas directly from the project's 1080p films. Requires ffmpeg.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const folder = 'public/flight'
mkdirSync(folder, { recursive: true })
function ffmpeg(args, input) {
  return execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 16 * 1024 * 1024 })
}
const films = [
  'la-pampa',
  'niigata',
  'allgau',
  'serengeti',
  'punjab',
  'atlas-montage-clean',
  'atlas-montage-clean',
  'atlas-montage-clean',
]
const times = [0.3, 1, 1.5, 6.6, 1, 4, 21, 36]
const frames = films.map((name, i) =>
  ffmpeg([
    '-ss',
    String(times[i]),
    '-i',
    'public/atlas/' + name + '.mp4',
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    'pipe:1',
  ]),
)
function pixel(f, x, y) {
  const i = (y * 1080 + x) * 3
  const b = frames[f - 1]
  return [b[i], b[i + 1], b[i + 2]]
}
const unit = (x) => Math.min(1, Math.max(0, x))
function webp(name, w, h, data, options = ['-lossless', '1']) {
  ffmpeg(
    [
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      w + 'x' + h,
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      ...options,
      folder + '/' + name + '.webp',
    ],
    data,
  )
}

// Separate white paper from pigment using the darkest channel relative to the local interior.
const mask = Buffer.alloc(930 * 720 * 4, 255)
for (let y = 0; y < 720; y++)
  for (let x = 0; x < 930; x++) {
    if (x > 55 && x < 875 && y > 54 && y < 666) continue
    const dx = Math.max(55, Math.min(875, x)),
      dy = Math.max(54, Math.min(666, y))
    const ink = 255 - Math.min(...pixel(1, x + 75, y + 105))
    const base = 255 - Math.min(...pixel(1, dx + 75, dy + 105))
    mask[(y * 930 + x) * 4 + 3] = 255 * unit((ink - 6) / Math.max(20, base - 18))
  }
webp('paper', 930, 720, mask)

const sheet = Buffer.alloc(1024 * 1024 * 4)
const rects = {}
let left = 2,
  top = 2,
  row = 0
function piece(name, f, sx, sy, w, h, key) {
  if (left + w + 2 > 1024) {
    left = 2
    top += row + 4
    row = 0
  }
  if (top + h > 1022) throw Error('Increase sprite atlas size')
  rects[name] = [left, top, w, h]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixel(f, sx + x, sy + y)
      let a = key ? unit(key(r, g, b, x, y)) : 1
      if (key) {
        const d = Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2))
        a *= unit((1.02 - d) * 12)
      } else {
        const shift =
          name === 'track' ? -1 + y * 0.015 : name === 'dust' ? -2 + y * 0.02 : name === 'road' ? -1 : 0
        const half = name === 'road' ? 14 : 10
        if (['road', 'dust', 'track'].includes(name))
          a = unit((half - Math.abs(x - w / 2 - shift)) * 0.8 + 0.65)
        else a = unit(Math.min(x, w - x - 1) / 6)
      }
      const i = ((top + y) * 1024 + left + x) * 4
      sheet.set(name === 'glider' ? [254, 253, 248, Math.round(a * 255)] : [r, g, b, Math.round(a * 255)], i)
    }
  row = Math.max(h, row)
  left += w + 4
}
const white = (r, g, b) => (Math.min(r, g, b) - 164) / 46
piece('cloud', 1, 765, 550, 170, 167, white)
piece('cloudTall', 5, 442, 247, 89, 172, white)
piece('cloudWide', 2, 371, 307, 93, 86, white)
piece('cloudSoft', 6, 500, 211, 147, 151, white)
piece('poplar', 1, 824, 226, 74, 74, (r, g) => (145 - r) * 0.06)
piece('pine', 6, 826, 222, 57, 61, (r, g) => (79 - r) / 27)
piece('sakura', 2, 443, 177, 67, 66, (r, g, b) => (r - g - 9) * 0.035)
piece('acacia', 4, 691, 277, 94, 94, (r, g, b, x, y) => Math.min((179 - r) / 45, (95 - y - x * 0.09) / 6))
piece('maple', 3, 330, 337, 67, 61, (r, g, b) => Math.max((r - 203) / 35, (r - g - 5) / 28))
piece('amber', 3, 452, 532, 61, 62, (r, g) => (r - g - 4) / 34)
piece('cow', 1, 282, 445, 25, 19, (r, g) => (171 - g) / 82)
piece('bull', 1, 359, 330, 24, 20, (r, g) => (158 - g) / 85)
piece('sheep', 3, 561, 415, 22, 20, (r, g, b) => Math.max((b - 81) / 46, (145 - g) / 60))
piece('zebra', 4, 362, 394, 25, 24, (r, g, b) => Math.max((b - 94) / 36, (166 - g) / 42))
piece('barn', 5, 428, 514, 41, 42, (r, g) => (153 - g) / 67)
piece('car', 1, 332, 234, 16, 28, (r, g, b, x, y) => Math.min(x - 2, 13 - x, y - 2, 25 - y) / 2)
piece('jeep', 1, 327, 552, 16, 28, (r, g, b, x, y) => Math.min(x - 2, 13 - x, y - 2, 25 - y) / 2)
piece('glider', 2, 684, 531, 72, 44, (r, g, b, x, y) =>
  Math.min(
    (r - 128) / 69,
    (Math.min(r, g, b) - 151) / 40,
    ((x > 36 ? 4.1 : 15) - Math.abs(y - 22 - (x - 32) * 0.26)) / 1.8,
  ),
)
// Sample several clean strips for the longitudinal features. Each scanline is
// placed on the world curve at runtime, so bends don't require premade tiles.
for (const [name, f, x, y, w, h] of [
  ['river', 1, 604, 165, 132, 196],
  ['canal', 2, 611, 394, 126, 120],
  ['alpine', 3, 601, 484, 121, 150],
  ['water', 4, 446, 169, 101, 192],
  ['blue', 5, 682, 170, 89, 214],
  ['track', 1, 320, 302, 32, 190],
  ['road', 5, 375, 165, 41, 232],
  ['dust', 4, 277, 213, 33, 148],
])
  piece(name, f, x, y, w, h)
webp('atlas', 1024, 1024, sheet)
writeFileSync('src/flight/atlas.json', JSON.stringify(rects, null, 2) + '\n')

// A high-pass detail layer keeps the source brush strokes without baking in its lighting.
for (const [name, f, sx, sy, size] of [
  ['grass', 1, 397, 333, 196],
  ['grain', 3, 742, 526, 143],
  ['savanna', 4, 322, 174, 108],
]) {
  const data = Buffer.alloc(4 * size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const lum = (dx, dy) => pixel(f, sx + x + dx, sy + y + dy)[1]
      const avg = (lum(-9, 0) + lum(9, 0) + lum(0, 9) + lum(0, -9)) * 0.25
      const v = Math.round(unit((128 + Math.max(-23, Math.min(22, (lum(0, 0) - avg) * 1.8))) / 255) * 255)
      data.set([v, v, v, 255], (y * size + x) * 4)
    }
  webp(name, size, size, data)
}
for (let i = 0; i < films.length; i++) {
  const frame = frames[i]
  ffmpeg(
    [
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      '1080x1080',
      '-i',
      'pipe:0',
      '-vf',
      'crop=844:596:118:165,scale=252:178:flags=lanczos',
      '-frames:v',
      '1',
      '-quality',
      '91',
      folder + '/route-' + (i + 1) + '.webp',
    ],
    frame,
  )
}
