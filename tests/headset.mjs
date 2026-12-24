// The salon worked from a distance, with a ray and the tablet. The hands-on way
// of playing has its own playthrough in hands.mjs.
import assert from 'node:assert/strict'
import { browser, action, frame, state } from './browser.mjs'

const b = await browser({ headset: true, width: 966, height: 599, pixels: 0.63 })
const { page, goto, errors, snap } = b
const frames = (n) =>
  page.evaluate(
    (count) =>
      new Promise((done) => {
        const run = () => {
          if (--count <= 0) return done()
          headset.activeSession.requestAnimationFrame(run)
        }
        headset.activeSession.requestAnimationFrame(run)
      }),
    n,
  )
const aim = async (from, to, kind = 'controllers', side = 'right') => {
  await page.evaluate(
    ([kind, side, p, target]) => {
      const d = target.map((v, i) => v - p[i])
      const y = Math.atan2(-d[0], -d[2]) * 0.5,
        x = Math.atan2(d[1], Math.hypot(d[0], d[2])) * 0.5
      const input = headset[kind][side]
      input.position.set(...p)
      input.quaternion.set(
        Math.cos(y) * Math.sin(x),
        Math.sin(y) * Math.cos(x),
        -Math.sin(y) * Math.sin(x),
        Math.cos(y) * Math.cos(x),
      )
    },
    [kind, side, from, to],
  )
  await frames(8)
}
const press = async (id = 'trigger', side = 'right', n = 5) => {
  for (const amount of [1, 0]) {
    await page.evaluate(
      ([side, id, value]) => headset.controllers[side].updateButtonValue(id, value),
      [side, id, amount],
    )
    await frames(n)
  }
}
const label = (value) => page.evaluate((text) => window.tabletLabels.some((x) => x === text), value)
try {
  await page.addInitScript(() => {
    // Observe the in-world display, with no dependency on a DOM overlay.
    window.tabletLabels = []
    window.drawers = []
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.width === 768 && this.canvas.height === 1024) window.tabletLabels.push(text)
      if (this.canvas.width === 656 && this.canvas.height === 708) window.drawers.push(text)
      return original.call(this, text, ...args)
    }
    // Inspect actual camera pixels, not only the labels drawn around them.
    window.stills = new Set()
    const picture = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      picture.call(this, source, ...args)
      if (this.canvas.width === 768 && args[2] === 328 && source.naturalWidth) {
        const rgba = this.getImageData(245, 243, 275, 337).data
        let min = 255,
          max = 0,
          hash = 0
        for (let i = 0; i < rgba.length; i += 124) {
          min = Math.min(min, rgba[i])
          max = Math.max(max, rgba[i])
          hash = (hash * 31 + rgba[i]) | 0
        }
        if (max - min > 80) window.stills.add(hash)
      }
    }
    window.draws = 0
    const draw = WebGL2RenderingContext.prototype.drawElementsInstanced
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
      window.draws++
      return draw.apply(this, args)
    }
  })
  await goto()
  await page.evaluate(() => {
    document.getElementById('view').game.preference('handsOn', false)
    headset.stereoEnabled = true
    headset.controllers.left.position.set(-0.3, 1.02, 0)
    headset.controllers.right.position.set(0.23, 1.09, -0.06)
  })
  await action(page, 'xr').click()
  await page.waitForFunction(() => Boolean(headset.activeSession))
  await frames(7)
  assert.ok(await label('Tools'), 'World-space tablet never painted')
  console.log('Stereo session active. Tablet and tools loaded.')
  await snap('xr-seated')
  const rack = (x, y, z = 0) => {
    const sn = Math.sin(-0.71),
      cs = Math.cos(-0.71),
      t = Math.sin(-0.61),
      u = Math.cos(-0.61)
    return [
      0.354 + cs * x + sn * (t * y + u * z),
      1.096 + u * y - t * z,
      -0.395 - sn * x + cs * (t * y + u * z),
    ]
  }
  const look = async (y, x) => {
    await page.evaluate(
      ([y, x]) =>
        headset.quaternion.set(
          Math.cos(y) * Math.sin(x),
          Math.sin(y) * Math.cos(x),
          -Math.sin(y) * Math.sin(x),
          Math.cos(y) * Math.cos(x),
        ),
      [y * 0.5, x * 0.5],
    )
    await frames(6)
  }
  const handAt = [0.11, 1.22, -0.051]
  const drawer = () => page.evaluate(() => window.drawers.at(-12))
  const selected = () => page.evaluate(() => window.drawers.at(-11))
  assert.equal(await drawer(), 'Essentials')
  await look(-0.72, -0.46)
  await aim(handAt, rack(-0.081, 0.104))
  await snap('xr-rack')
  const hold = async (value) => {
    await page.evaluate((v) => headset.controllers.right.updateButtonValue('trigger', v), value)
    await frames(5)
  }
  await hold(1)
  await snap('xr-rack-grip')
  assert.match(await selected(), /24 cm/)
  await aim([0.12, 1.24, -0.08], [0.089, 1.301, -0.42])
  await hold(0)
  assert.equal((await state(page)).slots[0].grade.work, 0, 'A grab must not cut until release')
  await aim(handAt, rack(-0.04, -0.135))
  await press()
  assert.equal(await drawer(), 'Barber')
  await aim(handAt, rack(0.081, 0.104))
  await press()
  assert.match(await selected(), /24 cm/, 'A new salon should not have clippers')
  await snap('xr-rack-locked')
  await aim(handAt, rack(-0.121, -0.135))
  await press()
  assert.equal(await drawer(), 'Essentials')
  await aim(handAt, rack(0.081, 0.104))
  await press('squeeze')
  assert.match(await selected(), /^Brush/)
  await look(0, 0)
  console.log('Tray pickup, held safety, drawer changes, locked tools and grip selection passed.')
  const draws = await page.evaluate(() => window.draws)
  await aim([0.12, 1.24, -0.08], [0.089, 1.301, -0.42])
  await press()
  await frames(6)
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('velour/studio-v2')).slots[0].grade.work > 0,
  )
  const afterController = (await state(page)).slots[0].grade.work
  assert.ok(afterController > 0)
  console.log('Controller stroke recorded.', afterController)
  assert.ok((await page.evaluate(() => window.draws)) > draws)
  // The controller grip is a temporary section lift, even with the brush selected.
  const waitForCut = (on) =>
    page.waitForFunction(
      (wanted) => !!(JSON.parse(localStorage.getItem('velour/studio-v2')).slots[0].grade.used & 1) === wanted,
      on,
      { polling: 90, timeout: 5000 },
    )
  const setButton = async (side, id, value) =>
    page.evaluate(([s, id, v]) => headset.controllers[s].updateButtonValue(id, v), [side, id, value])
  await setButton('right', 'squeeze', 1)
  await frames(5)
  await aim([0.18, 1.32, -0.08], [0.163, 1.36, -0.42])
  await snap('xr-lift')
  await setButton('right', 'squeeze', 0)
  await frames(8)
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('velour/studio-v2')).slots[0].grade.used & (1 << 20),
  )
  console.log('Dominant grip lifted a section and released it.')
  // Tablet center is 40.6 cm to the left and 12.8 cm down. Compute the Tools tile in world space.
  const tabletPoint = (u, v) => {
    const x = (u - 0.5) * 0.36,
      y = (0.5 - v) * 0.48
    return [
      -0.406 + Math.cos(0.645) * x + Math.sin(0.645) * Math.sin(-0.19) * y,
      1.212 + Math.cos(-0.19) * y,
      -0.478 - Math.sin(0.645) * x + Math.cos(0.645) * Math.sin(-0.19) * y,
    ]
  }
  const point = tabletPoint(0.73, 0.277)
  await aim([0.07, 1.19, -0.037], point)
  await press()
  assert.ok(await label('Tool tray'), 'Trigger failed to select a tablet control')
  await snap('xr-tools')
  await aim([0.07, 1.19, -0.037], tabletPoint(0.27, 0.277))
  await press()
  assert.ok((await label('Fine trim')) || (await label('240 mm')), 'Could not choose scissors on tablet')
  const tap = async (u, v) => {
    await aim([0.07, 1.19, -0.037], tabletPoint(u, v))
    await press()
  }
  const tile = (id) => tap(id % 2 === 0 ? 0.265 : 0.731, (288 + 131 * Math.floor(id / 2)) / 1024)
  const home = () => tap(0.371, 0.92)
  await home()
  await aim([0.12, 1.24, -0.08], [0.089, 1.301, -0.42])
  await setButton('right', 'squeeze', 1)
  await frames(6)
  await aim([0.145, 1.286, -0.08], [0.121, 1.328, -0.42])
  await aim([-0.11, 1.22, -0.1], [0.12, 1.333, -0.42], 'controllers', 'left')
  await setButton('left', 'trigger', 1)
  await frames(6)
  await snap('xr-snip')
  await setButton('left', 'trigger', 0)
  await frames(4)
  await setButton('right', 'squeeze', 0)
  await frames(12)
  await waitForCut(true)
  await tile(7)
  await frames(6)
  await waitForCut(false)
  assert.ok((await state(page)).slots[0].grade.used & (1 << 20), 'undoing the cut should keep the lift')
  console.log('Scissors in the free hand cut a held section. Tablet undo restored it.')
  await page.evaluate(() => {
    headset.primaryInputMode = 'hand'
  })
  await frames(10)
  await aim(handAt, rack(-0.04, -0.135), 'hands')
  await page.evaluate(() => headset.hands.right.updatePinchValue(1))
  await frames(7)
  await page.evaluate(() => headset.hands.right.updatePinchValue(0))
  await frames(7)
  assert.equal(await drawer(), 'Barber', 'Tracked pinch should open the next drawer once')
  await aim(handAt, rack(-0.121, -0.135), 'hands')
  await page.evaluate(() => headset.hands.right.updatePinchValue(1))
  await frames(6)
  await page.evaluate(() => headset.hands.right.updatePinchValue(0))
  await frames(6)
  assert.equal(await drawer(), 'Essentials')
  await aim([-0.18, 1.23, -0.16], [-0.09, 1.29, -0.43], 'hands')
  await page.evaluate(() => headset.hands.right.updatePinchValue(1))
  await frames(9)
  await page.evaluate(() => headset.hands.right.updatePinchValue(0))
  await frames(9)
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('velour/studio-v2')).slots[0].grade.used & 1,
  )
  console.log('Tracked hand pinch cut and saved hair.')
  await page.evaluate(() => headset.activeSession.end())
  await frame(page)
  assert.equal(await action(page, 'section').count(), 1)
  await action(page, 'undo').click()
  await page.waitForFunction(
    () => !(JSON.parse(localStorage.getItem('velour/studio-v2')).slots[0].grade.used & 1),
  )
  console.log('XR exit returned to desktop. Undo passed.')
  await page.evaluate(() => {
    headset.primaryInputMode = 'controller'
  })
  await action(page, 'xr').click()
  await page.waitForFunction(() => Boolean(headset.activeSession))
  await frames(12)
  await home()
  // Stir from the seat and save the proportions without touching the hair.
  const untreated = (await state(page)).slots[0]
  await aim(handAt, rack(0.081, -0.064))
  await press()
  await tile(2)
  assert.ok(await label('Stir by hand'), 'Tint brush did not open its bowl menu')
  await tile(6)
  assert.ok(await label('Mixing bowl'))
  await look(-0.72, -0.46)
  const stir = (theta) => aim(handAt, rack(0.072 * Math.sin(theta), 0.072 * Math.cos(theta)))
  await stir(0)
  await hold(1)
  for (let i = 1; i <= 6; i++) await stir((i * Math.PI) / 12)
  await snap('xr-stir')
  await hold(0)
  await look(0, 0)
  await tile(4)
  const recipe = (await state(page)).formulas[0]
  assert.ok(recipe && Math.abs(recipe.ratio - 25) <= 3, 'Expected a quarter turn ' + JSON.stringify(recipe))
  assert.equal((await state(page)).slots[0].hair, untreated.hair)
  assert.ok(await label('Formula book'))
  await tile(0)
  await tile(0)
  console.log('XR bowl quarter turn, save and recall', recipe.ratio)
  await home()
  await tile(0)
  await tile(4)
  assert.ok(await label('Next view'), 'Missing reference camera')
  await tap(0.73, 0.67)
  await frames(6)
  assert.ok(await label('Request · Left'), 'Camera did not orbit')
  await tap(0.26, 0.8)
  await frames(6)
  assert.ok(await label('My work · Left'), 'Camera moved while comparing')
  await page.waitForFunction(() => window.stills.size >= 3)
  await page.evaluate(() => headset.quaternion.set(0, Math.sin(0.35), 0, Math.cos(0.35)))
  await frames(7)
  await snap('xr-study')
  await page.evaluate(() => headset.quaternion.set(0, 0, 0, 1))
  await frames(6)
  await home()
  await tile(0)
  await tile(6)
  const practiced = Object.keys((await state(page)).handwork)
  assert.ok(
    await label('Technique journal · ' + practiced.length + '/24'),
    'Tablet and saved journal disagree',
  )
  console.log('Journal after previous hand and controller strokes', practiced)
  await tile(5)
  await frames(7)
  assert.ok(await label('Start at the large dot and stroke down'))
  await snap('xr-coach')
  await tile(0)
  await tile(5)
  for (let goal = 0; goal < 3; goal++) {
    await tile(0)
    await tile(goal)
    await tile(4)
  }
  await tap(0.853, 0.92)
  await tile(0)
  await tile(0)
  await frames(9)
  const finished = (await state(page)).slots[0]
  assert.equal(finished.grade.score, 100)
  assert.ok(finished.receipt.total > 80)
  console.log(
    'Career visit completed from the world-space tablet with ' + finished.receipt.total + ' earned.',
  )
  await tile(1)
  await frames(16)
  await snap('xr-pay')
  await tile(7)
  await tap(0.26, 0.8)
  assert.ok(await label('Before · Front'), 'No before-and-after view in the headset')
  await home()
  await tile(0)
  await frames(6)
  assert.notEqual((await state(page)).slots[0].visit.seed, finished.visit.seed, 'next client not seated')
  await tap(0.853, 0.92)
  await tile(1)
  await tile(4)
  await frames(6)
  assert.equal((await state(page)).mode, 4)
  await tile(3)
  assert.ok(await label('Orchard vows'))
  await home()
  const wedding = (await state(page)).slots[4].visit.party
  for (let i = 0; i < 3; i++) {
    assert.equal((await state(page)).slots[4].visit.client, wedding.cast[i])
    for (let goal = 0; goal < 3; goal++) {
      await tile(0)
      await tile(goal)
      await tile(4)
    }
    await tap(0.853, 0.92)
    await tile(1)
    await tile(0)
    await frames(6)
    const settled = (await state(page)).slots[4]
    assert.ok(settled.receipt.score >= 94)
    if (i < 2) await tile(0)
  }
  assert.equal((await state(page)).shows[0].wins, 1)
  await tile(2)
  await page.evaluate(() => headset.quaternion.set(0, Math.sin(0.35), 0, Math.cos(0.35)))
  await frames(6)
  await snap('xr-event')
  assert.ok(await label('Won · Pearl tiara in Adornments'))
  console.log('Three seated Bridal appointments, scorecard and reward passed in stereo.')
  await page.evaluate(() => headset.activeSession.end())
  await frame(page)
  assert.deepEqual(errors, [])
} catch (error) {
  console.error('Tablet trace', await page.evaluate(() => window.tabletLabels?.slice(-25)))
  await snap('xr-failure').catch(() => {})
  throw error
} finally {
  await b.close()
}
