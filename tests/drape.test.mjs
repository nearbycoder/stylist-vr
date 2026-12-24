// Use the same ring loft as the rendered cape. Test the particle positions
// coming out of the packaged game, without the solver's collision helpers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { capeRings } from '../content/cape.js'

function clearance(x, y, z) {
  const j = capeRings.findIndex((r) => r[1] >= y)
  if (j === 0 || j === -1) return Infinity
  const a = capeRings[j - 1],
    b = capeRings[j]
  const t = (y - a[1]) / (b[1] - a[1])
  const [rx, , rz, cz] = a.map((x, k) => x + t * (b[k] - x))
  return (Math.hypot(x / rx, (z - cz) / rz) - 1) * rz
}
test('long hair clears the cape from the nape down, including both recline limits', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  for (const angle of [0, 0.71, -0.71]) {
    e.clientStyle({ seed: 712, curl: 0.16, length: 0.52 })
    const c = e.controls
    c[2] = angle
    c[9] = 1
    e.step(0)
    c[9] = 0
    for (let tick = 0; tick < 100; tick++) e.step(1 / 90)
    const k = Math.cos(angle),
      s = Math.sin(angle)
    let inside = 0,
      centre = 0,
      shoulders = 0
    for (let i = 0; i < 384; i++) {
      for (let j = 0; j < 17; j++) {
        const w = i * 84 + j * 4,
          f = e.fibers
        const x = f[w],
          y = (f[w + 1] + 0.107) * k - (f[w + 2] + 0.017) * s - 0.107,
          z = (f[w + 2] + 0.017) * k + (f[w + 1] + 0.107) * s - 0.017
        if (clearance(x, y, z) < -0.0001) inside++
        if (j === 16 && y < -0.19) {
          shoulders++
          if (z < -0.08 && Math.abs(x) < 0.046) centre++
        }
      }
    }
    assert.ok(shoulders > 280, 'most ends should reach the shoulders')
    assert.equal(inside, 0, 'particles inside the cape at recline ' + angle)
    if (!angle)
      assert.ok(
        centre >= 40,
        'the nape should fall straight down the back instead of parting into two clumps: ' + centre,
      )
  }
})

test('the shared hair depth field follows cuts and costs no additional texture rows', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 960, height: 600 }
  e.offer({ mode: 1, client: 0, recipe: 6, seed: 333 }, true)
  const shadow = () => {
    e.step(0)
    assert.equal(e.fibers.length, 520 * 84)
    return Array.from(
      { length: 64 * 48 },
      (_, pos) => e.fibers[Math.floor(pos / 6) * 84 + (10 + (pos % 6)) * 4 + 3],
    )
  }
  const full = shadow()
  assert.ok(full.filter((v) => v > 0.025).length > 410, 'long locks must shade the client')
  assert.ok(e.stroke({ tool: 3, whole: true }))
  const empty = shadow()
  assert.ok(
    empty.every((v) => v === -1),
    'skin must become fully visible after a razor pass',
  )
})

test('a settled chair reuses the strand field, while time, contact, undo and turning stay live', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.offer({ mode: 1, client: 0, recipe: 6, seed: 458 }, true)
  e.stroke({ tool: 8, length: 0.75, variant: 2, whole: true })
  e.step(0)
  for (let i = 0; i < 215; i++) e.step(1 / 90)
  const stamp = () => e.feedback[38]
  const current = stamp(),
    heat = e.measure()[0].heat,
    locks = e.save()
  assert.ok(current > 0)
  const samples = e.fibers.slice()
  for (let i = 0; i < 20; i++) e.step(1 / 90)
  assert.equal(stamp(), current)
  assert.deepEqual(e.fibers, samples)
  assert.ok(e.measure()[0].heat < heat - 0.02)
  e.stroke({ tool: 17, color: 0xff1133, whole: true })
  e.step(0)
  const after = stamp()
  assert.notEqual(after, current)
  assert.notDeepEqual(e.fibers, samples)
  assert.ok(e.restore(locks))
  e.step(0)
  assert.notEqual(stamp(), after)
  e.controls[36] = 1
  e.step(1 / 90)
  const reduced = stamp()
  e.step(1 / 90)
  assert.equal(stamp(), reduced)
  e.controls[2] = 0.36
  e.step(1 / 90)
  assert.notEqual(stamp(), reduced)
  e.controls[36] = 0
  for (let i = 0; i < 330; i++) e.step(1 / 90)
  const still = stamp()
  e.step(1 / 90)
  assert.equal(stamp(), still)
  e.controls[0] += 0.5
  e.step(1 / 90)
  assert.notEqual(stamp(), still)
})

// Short graduated cuts follow the curve of the occipital bone. A straight
// tangent at each root used to project the back 50–70 mm past the head.
test('a short back follows the skull with room for curl and root lift', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  for (const curl of [0, 0.6]) {
    e.clientStyle({ seed: 311, curl, length: 0.35 })
    e.stroke({ tool: 0, length: 0.079, whole: true })
    for (let i = 0; i < 70; i++) e.step(1 / 90)
    const f = e.fibers
    let falls = 0
    for (let i = 0; i < 384; i++) {
      const w = i * 84
      if (f[w + 2] > -0.038) continue
      if (f[w + 65] < -0.01) falls++
      assert.ok(f[w + 66] > -0.132, 'a 79 mm short back should lie within 25 mm of the rearmost follicle')
      assert.ok(f[w + 65] < f[w + 1], 'the tip descends from the root')
      assert.ok(Math.abs(f[w + 3] - 0.079) < 0.001)
    }
    assert.ok(falls > 72)
  }
})

test('conditioner and foil have distinct visible coatings, and rinse removes both', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 840, height: 800 }
  e.offer({ mode: 1, seed: 131, client: 0, recipe: 2 }, true)
  const coverage = () => {
    e.step(0)
    return Array.from({ length: 384 }, (_, i) => e.fibers[i * 84 + 82])
  }
  for (const tool of [14, 16]) {
    assert.ok(e.stroke({ tool, zone: 3, whole: true }) > 0)
    assert.ok(coverage().some((value) => value === -1))
    assert.ok(coverage().some((value) => value === 0))
    e.stroke({ tool: 18, zone: 2, variant: 1, whole: true, color: 0xd18160 })
    assert.ok(coverage().some((value) => value > 0))
    e.stroke({ tool: 15, whole: true })
    assert.ok(coverage().every((value) => value === 0))
  }
})

test('the basin gathers long loose lengths, then releases them over the shoulders', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.clientStyle({ seed: 712, curl: 0.18, length: 0.46 })
  e.stroke({ tool: 13, whole: true })
  const style = e.save()
  const stats = (angle, basin) => {
    e.controls[2] = angle
    e.controls[38] = +basin
    for (let n = 0; n < 128; n++) e.step(1 / 90)
    const k = Math.cos(angle),
      s = Math.sin(angle)
    let contained = 0,
      rim = 0,
      front = 0,
      stretched = 0
    const f = e.fibers
    for (let i = 0; i < 384; i++) {
      let last,
        length = 0
      for (let j = 0; j < 17; j++) {
        const w = i * 84 + j * 4
        const x = f[w],
          y = (f[w + 1] + 0.107) * k - (f[w + 2] + 0.017) * s - 0.107,
          z = (f[w + 2] + 0.017) * k + (f[w + 1] + 0.107) * s - 0.017
        if (last) length += Math.hypot(x - last[0], y - last[1], z - last[2])
        last = [x, y, z]
        const radius = Math.hypot(x / 0.224, (z + 0.209) / 0.132)
        if (z < -0.08 && radius > 1 && y < -0.118) rim++
        if (j === 16) {
          if (radius < 0.96 && y < -0.105 && y > -0.24) contained++
          if (z > 0.08) front++
        }
      }
      if (length > f[i * 84 + 3] * 1.105) stretched++
    }
    return { contained, rim, front, stretched }
  }
  for (const angle of [-0.32, 0, -0.67]) {
    const a = stats(angle, true)
    assert.ok(a.contained > 360, JSON.stringify(a))
    assert.equal(a.rim, 0)
    assert.equal(a.stretched, 0)
  }
  assert.ok(stats(0, false).front > 92)
  assert.deepEqual(e.save(), style)
})
