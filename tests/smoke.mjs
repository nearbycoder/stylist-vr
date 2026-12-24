// A short end-to-end release gate that fits on a runner with only software GL.
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { browser, action, state } from './browser.mjs'

const b = await browser({ width: 1140, height: 750, pixels: 0.35 })
const { page, errors, snap } = b
try {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const base = process.env.SITE_URL || b.url
  await page.goto(base)
  assert.equal(await page.locator('.hero h1').innerText(), 'Velour\nHair Studio')
  await page.locator('.hero a[href^="play.html"]').first().click()
  await page.waitForSelector('#loading[hidden]', { state: 'attached' })
  await page.waitForFunction(() => document.querySelector('#view').width > 320)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  const screenshot = PNG.sync.read(await page.screenshot({ animations: 'disabled' }))
  const seen = new Set()
  for (let i = 0; i < screenshot.data.length; i += 4) {
    const rgb = screenshot.data.readUInt32LE(i) & 0x00f8f8f8
    seen.add(rgb)
  }
  assert.ok(seen.size > 75, 'Empty scene')
  assert.equal((await state(page)).ledger[1], 160)
  // The request photo is the brief. Sofia asks for copper, so show copper.
  const [red, green, blue] = await page.locator('.client-line img').evaluate(async (img) => {
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 308
    c.height = 370
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0, 308, 370)
    const { data } = ctx.getImageData(70, 200, 34, 90)
    const sum = [0, 0, 0]
    data.forEach((v, i) => i % 4 < 3 && (sum[i % 4] += v))
    return sum
  })
  assert.ok(
    red > 1.7 * green && red > 2.2 * blue,
    'The request photo shows the wrong color ' + [red, green, blue],
  )
  for (const i of [0, 1, 2]) {
    await action(page, 'prepare ' + i).click()
    await action(page, 'section').click()
  }
  await action(page, 'finish').click()
  await page.waitForSelector('.sheet-receipt .payout')
  const salon = await state(page)
  assert.equal(salon.slots[0].grade.score, 100)
  assert.equal(salon.ledger[1], 267)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#loading[hidden]', { state: 'attached' })
  assert.equal((await state(page)).ledger[1], 267)
  assert.deepEqual(errors, [])
  console.log('Landing page, first client, three services, $107 receipt and reload passed at ' + base)
} catch (error) {
  await snap('smoke-failure').catch(() => {})
  throw error
} finally {
  await b.close()
}
