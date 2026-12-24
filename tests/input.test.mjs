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
    c[26] = 1
    e.step(0.014)
    const p = e.fibers.subarray(84 * 13 + 5 * 4, 84 * 13 + 5 * 4 + 3)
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
