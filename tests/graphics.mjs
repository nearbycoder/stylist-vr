// Exercise the same renderer the player uses. On standalone headsets a
// backgrounded tab can lose its GL resources while the Blood world survives.
import assert from 'node:assert/strict'
import { browser } from './browser.mjs'
const b = await browser({ source: true, pixels: 1 })
try {
  await b.goto('scripts/studio.html')
  await b.page.waitForFunction(() => !!window.studio)
  const result = await b.page.evaluate(async () => {
    const { canvas, e, shot } = window.studio
    const renderer = e.renderer,
      gl = renderer.gl
    const lose = gl.getExtension('WEBGL_lose_context')
    if (!lose) throw Error('Chrome needs WEBGL_lose_context for the recovery test.')
    const snapshot = () => {
      e.render()
      const pixels = new Uint8Array(canvas.width * canvas.height * 4)
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    const diff = (a, b) => {
      let total = 0,
        changed = 0
      for (let i = 0; i < a.length; i += 4) {
        const v = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
        total += v
        if (v > 30) changed++
      }
      return { error: total / (a.length * 0.75), changed }
    }
    shot({ width: 360, height: 420, index: 4, zoom: 1.83, focus: 1.351, quality: 1, angle: -1.03 })
    const before = snapshot(),
      style = e.save(),
      texture = renderer.textures.get(4)
    const original = renderer.textures.get(6)
    const once = (type) =>
      new Promise((resolve) => canvas.addEventListener(type, () => resolve(), { once: true }))
    const lost = once('webglcontextlost')
    lose.loseContext()
    await lost
    if (!renderer.lost) throw Error('loss was not handled')
    e.render()
    const restored = once('webglcontextrestored')
    await new Promise((resolve) => requestAnimationFrame(resolve))
    lose.restoreContext()
    await Promise.race([
      restored,
      new Promise((_, reject) => setTimeout(() => reject(Error('context restoration timed out')), 10000)),
    ])
    await renderer.ready()
    const after = snapshot()
    const recovered =
      !renderer.lost &&
      !gl.isContextLost() &&
      renderer.textures.get(4) !== texture &&
      renderer.textures.get(6) !== original &&
      renderer.textures.fields[4].data === e.fibers
    const same = e.save().every((v, i) => v === style[i])
    e.stroke({ tool: 3, whole: true })
    e.step(1 / 90)
    const shaved = snapshot()
    e.controls[13] = 0.59
    e.step(1 / 90)
    const lit = snapshot()
    // Both ornaments share exactly the same comb. The only differing
    // pixels should be the blended train, hidden at the wash station.
    const shotOfVeil = {
      width: 360,
      height: 420,
      client: 0,
      angle: Math.PI,
      accessory: 4,
      quality: 1,
      strokes: [{ tool: 22 }],
    }
    shot(shotOfVeil)
    const veil = snapshot()
    shot({ ...shotOfVeil, accessory: 1 })
    const comb = snapshot()
    shot({ ...shotOfVeil, basin: true })
    const rinse = snapshot()
    shot({ ...shotOfVeil, accessory: 1, basin: true })
    const dry = snapshot()
    return {
      veil: diff(veil, comb),
      tucked: diff(rinse, dry),
      recovered,
      same,
      gl: gl.getError(),
      restored: diff(before, after),
      shaved: diff(after, shaved),
      lit: diff(shaved, lit),
    }
  })
  console.log('Context recovery with a live client', result)
  assert.ok(result.recovered && result.same)
  assert.equal(result.gl, 0)
  assert.ok(result.restored.error < 0.4, 'previous scene must be visually preserved')
  assert.ok(result.shaved.changed > 5000, 'the fade should be visibly removed')
  assert.ok(result.lit.changed > 9000, 'lighting should change the scene')
  assert.ok(result.veil.changed > 14000, 'the tulle should remain visible over the back of the hair')
  assert.ok(result.tucked.error < 0.2, 'the veil should stay out of the water')
  assert.deepEqual(b.errors, [])
} catch (error) {
  await b.snap('graphics-failure')
  throw error
} finally {
  await b.close()
}
