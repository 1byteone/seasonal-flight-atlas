import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { build } from 'vite'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (path) => readFileSync(path, 'utf8')
const embed = (path, type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
const images = {}
for (const file of readdirSync('trailer/art').sort()) {
  if (!/\.(webp|jpeg)$/.test(file)) continue
  images[basename(file, extname(file))] = embed('trailer/art/' + file, 'image/' + extname(file).slice(1))
}
const routes = [
  'la-pampa',
  'niigata',
  'allgau',
  'serengeti',
  'punjab-main',
  'lapland',
  'punjab-alt',
  'normandy',
]
for (const [i, route] of routes.entries()) {
  images['stamp' + i] = embed('public/flight/stamps/' + route + '.webp', 'image/webp')
  images['route' + i] = embed('public/flight/route-' + (i + 1) + '.webp', 'image/webp')
}
for (const name of ['paper', 'atlas', 'grass'])
  images[name] = embed('public/flight/' + name + '.webp', 'image/webp')
const stills = Array.from({ length: 9 }, (_, i) => embed('trailer/chapters/' + i + '.webp', 'image/webp'))
const result = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: 'trailer/main.js', formats: ['iife'], name: 'FlightFilm' },
    minify: false,
  },
})
const code = result[0].output[0].code
const html = read('trailer/template.html')
  .replace('<!--styles-->', () => '<style>' + read('trailer/style.css') + '</style>')
  .replace(
    '<!--data-->',
    () => '<script id="art" type="application/json">' + JSON.stringify({ images, stills }) + '</script>',
  )
  .replace(
    '<!--music-->',
    () =>
      '<audio id="music" preload="auto" src="' + embed('trailer/soundtrack.mp3', 'audio/mpeg') + '"></audio>',
  )
  .replace('<!--script-->', () => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>')
mkdirSync('public/trailer', { recursive: true })
writeFileSync('public/trailer/index.html', html)
console.log(
  'Trailer assembled: public/trailer/index.html · ' + (Buffer.byteLength(html) / 1e6).toFixed(2) + ' MB',
)
