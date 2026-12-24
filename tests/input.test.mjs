import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { pointRay } from '../src/host/input.js'
test('off-axis pointer selects the hair rendered at that screen position', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.offer({ mode: 1, seed: 17, client: 0 }, true)
  for (const eyeX of [0, 0.4, -0.4]) {
    e.eyeX = eyeX
    e.centerX = 0.14 + eyeX * 1.96
    const c = e.controls
    c.set([5, -1, 0.04, 1, 1, 1], 14)
    c[26] = 0
    e.step(0.014)
    // Choose a visible surface point. A fixed guide ID near the nape may
    // project straight through the skull when the silhouette changes.
    let nearest = Infinity,
      p
    for (let i = 0; i < 384; i++)
      for (let j = 1; j <= 16; j++) {
        const w = i * 84 + j * 4,
          q = e.fibers.subarray(w, w + 3)
        if (q[1] < -0.11 || q[1] > 0.08) continue
        const x = q[0] * Math.cos(c[0]) + q[2] * Math.sin(c[0]) - eyeX
        const z = q[2] * Math.cos(c[0]) - q[0] * Math.sin(c[0]) - c[3] - 0.52
        const d = Math.hypot(x, q[1] + c[1] - e.focusY, z)
        if (d < nearest) {
          nearest = d
          p = q
        }
      }
    assert.ok(p)
    const a = c[0],
      z = p[2] * Math.cos(a) - p[0] * Math.sin(a) - c[3]
    const x = p[0] * Math.cos(a) + p[2] * Math.sin(a) - eyeX
    const y = p[1] + c[1] - e.focusY
    const f = (1 / Math.tan(e.fov * 0.5)) * e.zoom
    const u = 0.5 + 0.5 * (e.centerX + ((x * f) / (0.52 - z)) * 0.75),
      v = 0.5 - 0.5 * (e.centerY + (y * f) / (0.52 - z))
    pointRay(e, u, v)
    e.step(0)
    assert.equal(e.feedback[4], 1)
    assert.ok(e.feedback[5] >= 0)
    assert.ok(Math.hypot(...p.map((x, j) => x - e.feedback[6 + j])) < 0.016)
    assert.equal(e.feedback[12], 1)
    pointRay(e, 0, 0)
    e.step(0)
    assert.equal(e.feedback[4], 0)
  }
})

test('reduced motion keeps heat transfer, cooling and the new curl shape visible', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.offer({ mode: 1, seed: 17, client: 0 }, true)
  const frame = () => {
    e.controls[9] = 1
    e.controls[36] = 1
    e.step(1 / 90)
  }
  frame()
  const old = e.fibers.slice(0, 384 * 84)
  assert.ok(e.stroke({ tool: 8, whole: true, length: 0.86, variant: 1 }) > 0)
  const heat = e.measure()[0].heat
  for (let i = 0; i < 90; i++) frame()
  assert.ok(e.measure()[0].heat < heat - 0.09, 'heat has to dissipate in reduced motion')
  let changed = 0
  for (let i = 0; i < 384; i++) {
    const offset = i * 84 + 4 * 16
    if (Math.hypot(...e.fibers.slice(offset, offset + 3).map((v, j) => v - old[offset + j])) > 0.006)
      changed++
  }
  assert.ok(changed > 240, 'curled ends have to move')
})

test('loose ends hang down in room space at both limits of chair recline', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.clientStyle({ seed: 10, curl: 0.03, length: 0.55 })
  const c = e.controls
  c[0] = 0
  const initial = e.save()
  for (const angle of [-0.68, 0.72]) {
    c[2] = angle
    for (let frame = 0; frame < 120; frame++) e.step(1 / 90)
    const s = Math.sin(angle),
      k = Math.cos(angle)
    let up = 0,
      out = 0
    for (let i = 0; i < 384; i++) {
      const end = i * 84 + 64
      const dy = e.fibers[end + 1] - e.fibers[end - 11]
      const dz = e.fibers[end + 2] - e.fibers[end - 10]
      up += k * dy - s * dz
      out += s * dy + k * dz
    }
    assert.ok(up < -20, 'most of the last ten centimeters must point down')
    assert.ok(Math.abs(out / up) < 0.28, 'fore/aft slope was ' + out / up + ' with the chair at ' + angle)
    assert.deepEqual(e.save(), initial)
  }
})

test('lift keeps the original bundle under tension off the silhouette, then releases it', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 900, height: 900 }
  e.clientStyle({ seed: 170, curl: 0.16, length: 0.43 })
  const c = e.controls
  c[0] = 0
  c[9] = 0
  c.set([20, -1, 0.029, 1, 0, 1], 14)
  c[26] = 1
  for (let frame = 0; frame < 60; frame++) e.step(1 / 90)
  const origin = e.fibers.slice()
  const start = e.save()
  pointRay(e, 0.71, 0.62)
  c[18] = 1
  e.step(1 / 90)
  const count = e.feedback[36]
  assert.ok(count >= 1 && count < 120, 'a small bundle was captured: ' + count)
  const touch = () =>
    e.stroke({
      tool: 20,
      point: Array.from(e.feedback.slice(6, 9)),
      drag: Array.from(e.feedback.slice(9, 12)),
      serial: 319,
    })
  assert.equal(touch(), count)
  for (let frame = 1; frame <= 16; frame++) {
    pointRay(e, 0.71 + frame * 0.016, 0.62 - frame * 0.016)
    e.step(1 / 90)
    assert.equal(e.feedback[4], 1)
    assert.equal(e.feedback[35], 1)
    assert.equal(e.feedback[36], count)
    touch()
  }
  const after = e.save()
  const moved = []
  for (let i = 0; i < 384; i++) {
    assert.deepEqual(
      e.fibers.slice(i * 84, i * 84 + 3),
      origin.slice(i * 84, i * 84 + 3),
      'roots must stay on the scalp',
    )
    const q = i * 25
    if (start[q + 15] !== after[q + 15]) {
      let shift = 0
      for (let k = 1; k <= 16; k++) {
        const j = i * 84 + k * 4
        shift = Math.max(shift, e.fibers[j] - origin[j])
        const length = Math.hypot(...e.fibers.slice(j, j + 3).map((v, a) => v - e.fibers[j - 4 + a]))
        assert.ok(length < (start[q] / 16) * 1.35, 'grabbing cannot tear the chain: ' + length)
      }
      moved.push(shift)
      assert.ok(after[q + 21] > 0.18, 'upward movement must create lasting lift')
    } else assert.deepEqual(after.slice(q, q + 25), start.slice(q, q + 25))
  }
  assert.equal(moved.length, count)
  assert.ok(
    moved.some((x) => x > 0.048),
    'captured nodes should follow the drag: ' + moved,
  )
  c[18] = 0
  for (let i = 0; i < 90; i++) e.step(1 / 90)
  assert.equal(e.feedback[36], 0)
  assert.equal(e.feedback[4], 0)
  assert.deepEqual(e.save(), after, 'releasing the bundle keeps the new style')
})

test('clients follow a nearby stylist with their gaze and close their eyes for a wash', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.offer({ mode: 1, seed: 48, client: 0 }, true)
  const c = e.controls
  c[0] = 0
  const wait = () => {
    for (let i = 0; i < 50; i++) e.step(1 / 90)
  }
  e.eyeX = -0.43
  wait()
  assert.ok(e.feedback[39] < -0.35)
  e.eyeX = 0.43
  wait()
  assert.ok(e.feedback[39] > 0.35)
  c[38] = 1
  wait()
  assert.ok(e.feedback[41] > 0.95)
  c[38] = 0
  c[36] = 1
  wait()
  assert.equal(e.feedback[41], 0)
  const gaze = Array.from(e.feedback.slice(39, 42))
  wait()
  assert.deepEqual(Array.from(e.feedback.slice(39, 42)), gaze)
})

test('inspection lights unfinished locks, follows section changes at rest and never enters the save', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  const v = e.offer({ mode: 0, seed: 1, client: 0 }, true)
  const tint = v.tasks.findIndex((t) => t.kind === 2)
  assert.ok(tint >= 0)
  e.controls.set([17, -1, 0.035], 14)
  e.controls[36] = 1
  e.step(0)
  const natural = e.fibers.slice(),
    before = e.save()
  e.controls.set([1, tint + 1], 46)
  e.step(0)
  assert.equal(e.feedback[52], 384)
  assert.equal(e.feedback[53], 384)
  for (let i = 0; i < 384; i++) assert.ok(e.fibers[i * 84 + 68] > 1)
  assert.deepEqual(e.save(), before)
  e.controls[46] = 0
  e.step(0)
  assert.deepEqual(e.fibers, natural)
  e.controls[15] = 2
  e.controls[46] = 1
  e.step(0)
  const n = e.measure()[3].count
  assert.ok(n < 384 && n > 0)
  assert.equal(e.feedback[52], n)
  e.stroke({ tool: 17, color: v.tasks[tint].value, whole: true, zone: 2 })
  const after = e.save()
  e.step(0.04)
  assert.equal(e.feedback[52], 0)
  e.controls[15] = -1
  e.step(0)
  assert.equal(e.feedback[52], 384 - n)
  assert.deepEqual(e.save(), after)
  e.step(0)
  assert.equal(e.feedback[52], 384 - n)
  e.x.free()
})

test('the work light distinguishes overlapping briefs, highlights, shampoo and rinse', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 900, height: 900 }
  function check(tool, task) {
    e.controls.set([tool, -1, 0.04], 14)
    e.controls[36] = 1
    e.controls.set([1, task + 1], 46)
    e.step(0)
    return e.feedback[52]
  }
  const offer = (recipe) => e.offer({ mode: 3, recipe, seed: 211 }, true)
  offer(17)
  assert.equal(check(17, 0), 384 - e.measure()[2].count)
  const hi = offer(3)
  const thin = check(17, 0)
  assert.ok(thin > 90 && thin < 170)
  e.stroke({ tool: 17, whole: true, variant: 1, color: hi.tasks[0].value })
  assert.equal(check(17, 0), 0)
  const wash = offer(1)
  const task = wash.tasks.findIndex((t) => t.kind === 3)
  assert.ok(task >= 0)
  assert.equal(check(13, task), 384)
  e.stroke({ tool: 13, whole: true })
  assert.equal(check(13, task), 0)
  assert.equal(check(15, task), 384)
  e.stroke({ tool: 15, whole: true })
  assert.equal(check(15, task), 0)
  e.x.free()
})
