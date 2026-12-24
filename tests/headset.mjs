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
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.width === 768 && this.canvas.height === 1024) window.tabletLabels.push(text)
      return original.call(this, text, ...args)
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
  await page.evaluate(() => {
    headset.primaryInputMode = 'hand'
  })
  await frames(10)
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
  assert.deepEqual(errors, [])
  console.log('XR exit returned to desktop. Undo passed.')
} catch (error) {
  console.error('Tablet trace', await page.evaluate(() => window.tabletLabels?.slice(-25)))
  await snap('xr-failure').catch(() => {})
  throw error
} finally {
  await b.close()
}
