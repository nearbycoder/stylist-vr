// Exercise the same download and chooser a player uses to move a salon.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { browser, action, state } from './browser.mjs'
import { SAVE_KEY } from '../src/host/studio.js'
import { RECOVERED, PREVIOUS } from '../src/host/storage.js'

const b = await browser({ pixels: 0.6 })
const { page, goto, errors, snap } = b
const click = (name) => action(page, name).click()
async function fileFor(data) {
  const picked = page.waitForEvent('filechooser')
  await click('import')
  await (
    await picked
  ).setFiles({ name: 'salon.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
}
try {
  await goto('play.html?mode=0')
  for (let i = 0; i < 3; i++) {
    await click('prepare ' + i)
    await click('section')
  }
  await click('finish')
  await page.locator('.sheet-receipt [data-action=photo]').click()
  await page.waitForSelector('.gallery button')
  await click('look 0')
  await click('signature')
  await page.waitForURL(/mode=1/)
  await page.reload()
  await page.waitForSelector('#loading[hidden]', { state: 'attached' })
  assert.equal((await state(page)).mode, 1)
  await click('preferences')
  const downloading = page.waitForEvent('download')
  await click('export')
  const download = await downloading
  const saved = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.equal(saved.studio.ledger[1], 267)
  assert.equal(saved.photos.length, 1)
  assert.ok(saved.photos[0].after.startsWith('data:image/jpeg;base64,/9j/'))
  assert.notEqual(saved.photos[0].before, saved.photos[0].after)
  await fileFor({ ...saved, studio: { ...saved.studio, ledger: null } })
  await page.getByText('Unable to load this backup.').waitFor()
  assert.equal((await state(page)).ledger[1], 267)
  await click('close')
  await click('portfolio')
  await click('look 0')
  await click('deleteLook')
  await click('delete')
  await page.getByText('Your first look').waitFor()
  await click('close')
  await click('preferences')
  saved.studio.brand = 'Sunday Salon'
  page.once('dialog', async (d) => {
    assert.match(d.message(), /replace this salon/i)
    await d.accept()
  })
  const imported = page.waitForURL((url) => url.pathname.endsWith('play.html') && !url.search)
  await fileFor(saved)
  await imported
  await page.waitForSelector('#loading[hidden]', { state: 'attached' })
  const restored = await state(page)
  assert.equal(restored.brand, 'Sunday Salon')
  assert.equal(restored.mode, 1)
  assert.equal(restored.ledger[1], 267)
  await click('portfolio')
  await page.waitForSelector('.gallery button')
  assert.equal(await page.locator('.gallery img').getAttribute('src'), saved.photos[0].after)
  await click('close')
  console.log('Backed up and restored a payment, Creative edit and deleted portfolio entry.')
  await page.evaluate(
    ([current, previous]) => {
      localStorage.setItem(previous, localStorage.getItem(current))
      localStorage.setItem(current, '{failed write')
    },
    [SAVE_KEY, PREVIOUS],
  )
  await page.reload()
  await page.waitForSelector('#loading[hidden]', { state: 'attached' })
  assert.equal((await state(page)).brand, 'Sunday Salon')
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), RECOVERED), '{failed write')
  assert.deepEqual(errors, [])
  console.log('The last valid salon recovered and the damaged copy was kept.')
} catch (error) {
  await snap('restore-failure').catch(() => {})
  throw error
} finally {
  await b.close()
}
