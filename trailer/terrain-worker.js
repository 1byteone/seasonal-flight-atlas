import { paintTerrain } from '../src/flight/terrain'

// Only the fixed landscape is prepared here. Clouds, wildlife, beacons and the
// bird still run on the same seekable simulation as the encoded film.
self.onmessage = ({ data: { art, jobs } }) => {
  const canvas = new OffscreenCanvas(1, 1)
  // Keep heavy map generation off the compositor's GPU queue during playback.
  canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  for (const [key, route, band, detailed] of jobs) {
    paintTerrain(canvas, art, route, band, detailed)
    const image = canvas.transferToImageBitmap()
    self.postMessage({ key, image }, [image])
  }
  self.close()
}
