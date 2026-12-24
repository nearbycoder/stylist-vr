import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'

const poses = [
  [10, 0],
  [10, 1],
  [22, 0],
  [22, 1],
  [22, 2],
  [22, 3],
  [22, 4],
  [10, 2],
  [10, 3],
]
const engine = async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 900, height: 900 }
  e.offer({ mode: 1, seed: 41, client: 0 }, true)
  e.controls[36] = 1
  return e
}
function tie(e, style, length = 0.48, curl = 0.32) {
  e.clientStyle({ seed: 667, length, curl, color: 0x692023 })
  const [tool, variant] = poses[style - 1]
  const count = e.stroke({ tool, variant, whole: true })
  e.step(0)
  return count
}
function ends(e) {
  return Array.from({ length: 384 }, (_, j) => e.fibers.slice(84 * j + 64, 84 * j + 67))
}
test('the nine gathered styles use the actual lock lengths and survive editing and reload', async () => {
  const e = await engine()
  for (let kind = 1; kind <= poses.length; kind++) {
    assert.equal(tie(e, kind), 384)
    const posed = e.save(),
      geometry = e.fibers.slice()
    for (let j = 0; j < 384; j++) assert.equal(posed[j * 25 + 18], kind)
    assert.ok(geometry.every(Number.isFinite))
    assert.ok(e.stroke({ tool: 4, whole: true }) > 0)
    assert.equal(e.measure()[0].braid, 0)
    assert.ok(e.restore(posed))
    e.step(0)
    assert.deepEqual(e.fibers, geometry)
    assert.equal(tie(e, kind, 0.058), 0)
  }
  e.x.free()
})
test('ponytails retain a free length, twin buns are separated, a topknot rises and a halo follows the crown', async () => {
  const e = await engine()
  const at = (style, cond) => {
    tie(e, style)
    return ends(e).filter(([x, y, z]) => cond(x, y, z)).length
  }
  assert.ok(at(4, (x, y, z) => y < 0.023 && z < -0.125) > 225)
  assert.ok(at(5, (x, y, z) => y < -0.13 && z < -0.124) > 225)
  for (const s of [-1, 1]) assert.ok(at(6, (x, y, z) => x * s > 0.04 && y > 0.021) > 155)
  assert.ok(at(7, (x, y, z) => y > 0.102) > 320)
  assert.ok(at(9, (x, y, z) => Math.hypot(x, z + 0.009) > 0.061 && y > -0.045 && y < 0.123) > 300)
  e.x.free()
})

test('each section keeps its own clip, protects only those strands and releases independently', async () => {
  const e = await engine()
  e.clientStyle({ seed: 77, length: 0.39, curl: 0.35, beard: 0.032 })
  for (let zone = 0; zone < 6; zone++) {
    assert.ok(e.stroke({ tool: 11, zone, whole: true }) > 0)
    e.step(0)
    assert.equal(e.feedback[54], (1 << (zone + 1)) - 1)
    assert.equal(e.stroke({ tool: 0, length: 0.026, zone, whole: true }), 0)
  }
  assert.equal(e.stroke({ tool: 11, zone: 6, whole: true }), 0)
  const before = e.save()
  assert.ok(e.stroke({ tool: 23, zone: 3, whole: true }) > 0)
  e.step(0)
  assert.equal(e.feedback[54], 55)
  assert.equal(e.stroke({ tool: 0, length: 0.026, zone: 3, whole: true }), e.measure()[4].count)
  assert.ok(e.restore(before))
  e.step(0)
  assert.equal(e.feedback[54], 63)
  assert.equal(e.stroke({ tool: 23, whole: true }), 384)
  e.step(0)
  assert.equal(e.feedback[54], 0)
  for (const id of [4, 5, 7]) {
    tie(e, id)
    assert.ok(e.feedback[54] >= 64)
  }
  e.x.free()
})
