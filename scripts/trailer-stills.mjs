import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

export function makeStills(movie) {
  mkdirSync('trailer/chapters', { recursive: true })
  const still = (time, filter, quality, target) =>
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-ss',
      String(time),
      '-i',
      movie,
      '-vf',
      filter,
      '-frames:v',
      '1',
      '-quality',
      String(quality),
      target,
    ])
  still(0, 'null', 93, 'docs/screenshots/seasonal-flight-cover.webp')
  const times = [4.9, 14.45, 20, 28.45, 35.25, 59.6, 69.1, 75.8, 86.6]
  times.forEach((time, i) =>
    still(time, 'crop=1536:864:192:44,scale=320:180', 84, 'trailer/chapters/' + i + '.webp'),
  )
}
