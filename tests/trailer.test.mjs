// Run against the built project and a file: copy with networking disabled.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { test, before, after } from 'node:test'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

let browser, dir, server, url
const movie = pathToFileURL(resolve('public/trailer/index.html')).href
const errors = []
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'flight-film-'))
  browser = await chromium.launch({ channel: 'chrome' })
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
  url = server.resolvedUrls.local[0]
})
after(async () => {
  await browser?.close()
  await server?.close()
  if (dir) await rm(dir, { recursive: true, force: true })
  assert.deepEqual(errors, [])
})

async function page(options = {}) {
  const p = await browser.newPage(options)
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  return p
}
const setValue = (p, id, value) =>
  p.locator(id).evaluate((el, v) => {
    el.value = v
    el.dispatchEvent(new Event('input'))
    el.dispatchEvent(new Event('change'))
  }, value)
async function save(p, id, file) {
  const wait = p.waitForEvent('download')
  await p.click(id)
  const download = await wait
  await download.saveAs(join(dir, file))
  return join(dir, file)
}
test('standalone film plays offline and follows the soundtrack across chapters, tempo, captions and replay', async () => {
  const p = await page({ offline: true })
  await p.goto(movie)
  await p.waitForSelector('#watch')
  assert.equal(await p.locator('#chapters button').count(), 9)
  await p.click('#watch')
  await p.waitForFunction(() => document.querySelector('audio').currentTime > 0.3)
  await p.click('#play')
  assert.equal(await p.locator('audio').evaluate((a) => a.paused), true)
  await p.selectOption('#speed', '2')
  await p.getByRole('button', { name: /第一次飞行/ }).click()
  assert.deepEqual(await p.locator('audio').evaluate((a) => [a.currentTime, a.playbackRate]), [24, 2])
  await setValue(p, '#seek', '26.25')
  await p.click('#mute')
  assert.equal(await p.locator('audio').evaluate((a) => a.muted), true)
  const sample = () => p.locator('canvas').evaluate((c) => c.toDataURL('image/jpeg').length)
  const withText = await sample()
  await p.click('#cc')
  assert.notEqual(await sample(), withText)
  await p.click('#cc')
  await p.click('#play')
  await p.waitForFunction(() => document.querySelector('audio').currentTime > 28.5)
  await p.click('#play')
  assert.ok(
    await p.evaluate(
      () =>
        Math.abs(document.querySelector('audio').currentTime - document.querySelector('#seek').value) < 0.02,
    ),
  )
  await p.click('#full')
  await p.waitForSelector('#cinema:fullscreen,#cinema.expanded')
  await p.click('#full')
  await setValue(p, '#seek', '89.4')
  await p.click('#play')
  await p.waitForSelector('#curtain.finished .game')
  await p.click('#watch')
  await p.waitForFunction(
    () => document.querySelector('audio').currentTime < 5 && !document.querySelector('audio').paused,
  )
  await p.close()
})

test('layer edits, dragging, undo, PNG, project and self-contained HTML survive export', async () => {
  const p = await page({ offline: true, viewport: { width: 1440, height: 900 } })
  await p.goto(movie)
  await p.waitForSelector('#watch')
  await p.click('#edit')
  await setValue(p, '#seek', '.5')
  const originalX = await p.inputValue('#x')
  const stage = await p.locator('canvas').boundingBox()
  await p.mouse.move(stage.x + stage.width * 0.75, stage.y + stage.height * 0.5)
  await p.mouse.down()
  await p.mouse.move(stage.x + stage.width * 0.65, stage.y + stage.height * 0.46, { steps: 4 })
  await p.mouse.up()
  await p.waitForSelector('#undo:enabled')
  assert.notEqual(await p.inputValue('#x'), originalX)
  await p.click('#undo')
  assert.equal(await p.inputValue('#x'), originalX)
  await p.click('#redo')
  assert.notEqual(await p.inputValue('#x'), originalX)
  await p.click('#library')
  assert.equal(await p.locator('#sheets button').count(), 210)
  await p.selectOption('#filter', '白鸟')
  await p.getByRole('button', { name: 'birdMail', exact: true }).click()
  await p.click('#hide')
  await p.click('#addText')
  const label = '白鸟来信</script><b>'
  await setValue(p, '#copy', label)
  await setValue(p, '#width', '512')
  await setValue(p, '#angle', '15')
  await setValue(p, '#opacity', '80')
  const json = await save(p, '#save', 'cut.json')
  const data = JSON.parse(await readFile(json, 'utf8'))
  assert.deepEqual(data.layers.at(-1).keys[0], [0.5, 640, 360, 512, 15, 0.8])
  assert.equal(data.layers.at(-2).hidden, true)
  const png = await readFile(await save(p, '#png', 'frame.png'))
  assert.equal(png.readUInt32BE(16), 1920)
  await p.click('#remove')
  await p.setInputFiles('#file', json)
  await p.locator('#status').filter({ hasText: '分镜已导入' }).waitFor()
  await p.setInputFiles('#file', {
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"layers":[]}'),
  })
  await p.locator('#status').filter({ hasText: '导入失败' }).waitFor()
  const offline = await save(p, '#offline', 'copy.html')
  await p.goto(pathToFileURL(offline).href)
  await p.waitForSelector('#watch')
  assert.equal(await p.locator('#project').evaluate((s) => JSON.parse(s.textContent).layers.at(-1).text), label)
  await p.click('#edit')
  await setValue(p, '#seek', '1')
  await p.selectOption('#layers', String(data.layers.length - 1))
  assert.equal(await p.inputValue('#copy'), label)
  await p.click('summary')
  await p.selectOption('#line', '26')
  assert.equal(await p.inputValue('#caption'), '下一段航程，你想飞去哪里？')
  await setValue(p, '#caption', '下一站，一起飞。')
  const srt = await readFile(await save(p, '#srt', 'captions.srt'), 'utf8')
  assert.ok(srt.includes('00:01:26,920 --> 00:01:29,590\r\n下一站，一起飞。'))
  await p.click('#undo')
  assert.equal(await p.inputValue('#caption'), '下一段航程，你想飞去哪里？')
  await p.close()
})

test('narrow touchscreens fit the player, chapters and editor', async () => {
  const p = await page({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  await p.goto(url + 'trailer/index.html')
  await p.tap('#watch')
  await p.waitForFunction(() => !document.querySelector('audio').paused)
  await p.tap('#play')
  await p.tap('#chapters button:last-child')
  assert.equal(await p.textContent('#time'), '01:24')
  for (const w of [320, 375, 430, 768, 820]) {
    await p.setViewportSize({ width: w, height: 812 })
    assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    await p.tap('#edit')
    assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    await p.tap('#edit')
  }
  await p.close()
})

test('game loads the trailer on demand, suspends flight and resumes the original film', async () => {
  const p = await page()
  const requests = []
  p.on('request', (r) => {
    if (r.url().includes('/trailer/')) requests.push(r.url())
  })
  await p.goto(url)
  await p.waitForSelector('.trailer-button')
  assert.equal(requests.length, 0)
  await p.click('.cruise')
  await p.waitForFunction(() => Number(document.querySelector('.distance strong').innerText) > 0)
  await p.click('.trailer-button')
  const frame = p.frameLocator('iframe')
  await frame.locator('#watch').click()
  const distance = await p.textContent('.distance strong')
  await p.waitForTimeout(600)
  assert.equal(await p.textContent('.distance strong'), distance)
  await frame.locator('header .game').click()
  await p.waitForSelector('iframe', { state: 'detached' })
  await p.waitForFunction((km) => document.querySelector('.distance strong').innerText !== km, distance)
  await p.getByText('影像放映', { exact: true }).click()
  const video = p.locator('.view video')
  await p.waitForFunction(() => document.querySelector('.view video')?.paused === false)
  await p.click('.trailer-button')
  await frame.locator('#watch').click()
  assert.equal(await video.evaluate((v) => v.paused), true)
  await p.keyboard.press('Escape')
  await p.waitForSelector('iframe', { state: 'detached' })
  await p.waitForFunction(() => !document.querySelector('.view video').paused)
  await p.close()
})
