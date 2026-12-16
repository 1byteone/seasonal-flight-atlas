import { atlasScenes } from '../data/atlasScenes'

export type Postcard = { route: number; image: string; km: string; date: string; count: number }

export const stampUrl = (route: number) => '/flight/stamps/' + atlasScenes[route].id + '.webp'

const key = 'flight-atlas.postcard.'

export function readBook() {
  return atlasScenes.map((scene, index): Postcard | null => {
    try {
      const card = JSON.parse(localStorage.getItem(key + scene.id) || 'null')
      return card?.route === index &&
        typeof card.image === 'string' &&
        /^data:image\/(webp|png);base64,/.test(card.image) &&
        typeof card.date === 'string' &&
        typeof card.km === 'string' &&
        Number.isInteger(card.count)
        ? card
        : null
    } catch {
      return null
    }
  })
}

export function saveCard(card: Postcard) {
  try {
    localStorage.setItem(key + atlasScenes[card.route].id, JSON.stringify(card))
    return true
  } catch {
    return false
  }
}

export async function downloadCard(card: Postcard) {
  const image = new Image()
  image.src = card.image
  const stamp = new Image()
  stamp.src = stampUrl(card.route)
  // A saved photograph can still be downloaded if the decoration is unavailable.
  const [, ready] = await Promise.all([
    image.decode(),
    stamp.decode().then(
      () => true,
      () => false,
    ),
  ])
  const canvas = document.createElement('canvas')
  const scene = atlasScenes[card.route]
  canvas.width = image.width + 128
  canvas.height = image.height + 246
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fcfbf6'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.drawImage(image, 64, 56)
  c.textAlign = 'center'
  c.fillStyle = '#263f33'
  c.font = '600 35px "Noto Serif SC", "Songti SC", serif'
  c.fillText(scene.placeZh, canvas.width / 2, image.height + 106)
  c.font = 'italic 24px Georgia'
  c.fillText(scene.place + ', ' + scene.country, canvas.width / 2, image.height + 148)
  c.fillStyle = '#71806f'
  c.font = '17px monospace'
  c.fillText(card.date + '  /  ' + card.km + ' km  /  四季航迹', canvas.width / 2, image.height + 194)
  if (ready) {
    c.save()
    c.translate(canvas.width - 145, image.height + 139)
    c.rotate(0.108)
    c.shadowColor = '#243b3555'
    c.shadowBlur = 7
    c.drawImage(stamp, -63, -73.5, 126, 147)
    c.restore()
  }
  const link = document.createElement('a')
  link.download = scene.id + '-' + card.km + 'km.png'
  link.href = canvas.toDataURL()
  link.click()
}
