// Exercise the same renderer the player uses. On standalone headsets a
// backgrounded tab can lose its GL resources while the Blood world survives.
import assert from 'node:assert/strict'
import { browser } from './browser.mjs'
import { lighting } from '../content/interiors.js'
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
  // Inspect the real glass at the closest point of the turn. Sample broad
  // cheek patches instead of matching a screenshot from a particular GPU.
  const mirror = await b.page.evaluate((lights) => {
    const { canvas, e, prepareLook, clients } = window.studio
    const gl = e.renderer.gl,
      c = e.controls
    canvas.width = 600
    canvas.height = 520
    e.setQuality(1)
    e.eyeX = e.eyeZ = 0
    e.zoom = 2.1
    e.focusY = 1.125
    const patch = (x, y, w, h) => {
      const bytes = new Uint8Array(4 * w * h)
      gl.readPixels(x, canvas.height - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      const values = []
      for (let i = 0; i < bytes.length; i += 4)
        values.push(0.2126 * bytes[i] + 0.7152 * bytes[i + 1] + 0.0722 * bytes[i + 2])
      return values
    }
    const cheek = (x) => patch(x - 11, 286, 22, 22).sort((a, b) => a - b)[242]
    let fill = 1,
      brightest = 0,
      darkest = 255,
      spikes = 0
    const skins = new Set()
    for (const client of [0, 1, 5, 4, 10, 2, 3, 14]) {
      skins.add(clients[client].skin)
      prepareLook(e, { client, seed: 41 + client, recipe: 1, angle: Math.PI, strokes: [{ tool: 5 }] })
      c[1] = 0.75
      c[3] = 0.86
      c[10] = c[36] = c[100] = 1
      c[38] = 0
      c[11] = 0.78
      for (const [, ev] of lights) {
        c[13] = ev
        e.step(0)
        e.render()
        const key = cheek(234),
          shadow = cheek(366)
        fill = Math.min(fill, shadow / key)
        brightest = Math.max(brightest, key)
        darkest = Math.min(darkest, shadow)
        if (client === 1 && ev < 0) {
          // Isolated bright facets on the shadowed curls used to flicker
          // even when looking straight into the glass.
          const locks = patch(104, 160, 60, 180)
          spikes =
            locks.filter((v, i) => i % 60 < 59 && Math.abs(v - locks[i + 61]) > 55).length / locks.length
        }
      }
    }
    return { skins: skins.size, fill, brightest, darkest, spikes, error: gl.getError() }
  }, lighting)
  console.log('Reflected faces across all light presets', mirror)
  assert.equal(mirror.error, 0)
  assert.equal(mirror.skins, 8)
  assert.ok(
    mirror.darkest > 55 && mirror.brightest < 225 && mirror.fill > 0.68,
    'retain detail on both cheeks',
  )
  assert.ok(mirror.spikes < 0.035, 'suppress abrupt glints on the curls')
  assert.deepEqual(b.errors, [])
} catch (error) {
  await b.snap('graphics-failure')
  throw error
} finally {
  await b.close()
}
