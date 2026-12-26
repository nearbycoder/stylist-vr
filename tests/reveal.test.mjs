import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine, SLOTS } from '../src/host/engine.js'
import { ornament } from '../src/art/tools.js'
import { instructions } from '../content/techniques.js'
import { DRAW_STRIDE, INSTANCE_STRIDE, INST_SCALE } from '../vendor/blood-xr/host/abi.js'

const bytes = await readFile('public/velour.wasm')
const comb = 26,
  veil = 42
const fitted = [SLOTS.chair, SLOTS.cape, SLOTS.face, SLOTS.eyes, SLOTS.clips, SLOTS.fastener, comb, veil]

// Read the actual draw packet, including the reflected instances, without
// needing WebGL or depending on the order of transparent surfaces.
async function chair() {
  const e = await loadEngine(bytes)
  e.canvas = { width: 1280, height: 800 }
  const meshes = new Map()
  for (const slot of [...fitted, SLOTS.hair, SLOTS.reflectedHair, SLOTS.fx]) {
    const id = e.api.salon_mesh(e.h, slot, 0.7, 64)
    meshes.set(id, slot)
  }
  e.updateViews()
  e.offer({ mode: 3, seed: 41, recipe: 0, client: 1 }, true)
  e.controls.set([Math.PI, 0.94, 0, 0.86, 2])
  e.controls[10] = 1
  e.controls[37] = 4
  const frame = (amount, dt = 0) => {
    e.controls[100] = amount
    e.step(dt)
    const { draws, inst, out } = e.x
    const direct = {},
      glass = {}
    for (let i = 0; i < out[0] * DRAW_STRIDE; i += DRAW_STRIDE) {
      const [mesh, , first, count] = draws.subarray(i, i + DRAW_STRIDE)
      const slot = meshes.get(mesh)
      if (!slot) continue
      for (let j = first; j < first + count; j++) {
        const row = inst.slice(j * INSTANCE_STRIDE, (j + 1) * INSTANCE_STRIDE)
        const view = row[INST_SCALE + 2] < 0 ? glass : direct
        view[slot] = row
      }
    }
    return { direct, glass, triangles: out[10] }
  }
  e.controls[9] = 1
  return { e, frame }
}

test('checkout brushes loose clippings off the cape and out of the mirror', async () => {
  const { e, frame } = await chair()
  try {
    e.controls[35] = 1
    frame(0)
    assert.ok(e.stroke({ tool: 0, length: 0.18, serial: 5, whole: true }) > 0)
    for (let i = 0; i < 90; i++) frame(0, 1 / 90)
    const cape = frame(0)
    assert.ok(cape.direct[SLOTS.fx] && cape.glass[SLOTS.fx])
    const look = e.save()
    e.settle()
    assert.ok(e.grade().paid)
    assert.deepEqual(e.save(), look)
    const turn = frame(1)
    assert.ok(!turn.direct[SLOTS.fx] && !turn.glass[SLOTS.fx])
  } finally {
    e.x.free()
  }
})

test('a moving mirror keeps each clip, cuff, comb and veil fitted to the same head', async () => {
  const { e, frame } = await chair()
  try {
    assert.ok(e.stroke({ whole: true, tool: 11, zone: 0 }) > 0)
    assert.ok(e.stroke({ whole: true, tool: 22, variant: 1, zone: 1 }) > 0)
    const close = (x, y, message) => assert.ok(Math.abs(x - y) < 0.00001, message + ' ' + x + ' vs ' + y)
    for (const amount of [0, 0.45, 1, 0.8, 0]) {
      e.controls[0] = Math.PI - 0.47 * (1 - amount)
      e.controls[9] = 1
      const { direct, glass } = frame(amount)
      const zoom = 1 + 0.42 * amount
      for (const slot of fitted) {
        assert.ok(direct[slot] && glass[slot], 'missing slot ' + slot)
        for (const axis of [0, 1, 2]) {
          const scale = zoom * (axis === 2 ? -1 : 1)
          close(
            glass[slot][axis] - glass[3][axis],
            (direct[slot][axis] - direct[3][axis]) * scale,
            'slot ' + slot + ' position',
          )
          close(
            glass[slot][INST_SCALE + axis],
            direct[slot][INST_SCALE + axis] * scale,
            'slot ' + slot + ' scale',
          )
        }
      }
    }
    e.controls[10] = 0
    assert.deepEqual(frame(1).glass, {})
  } finally {
    e.x.free()
  }
})

test('the center pearl rests on the crown across loose styles', async () => {
  const { e, frame } = await chair()
  try {
    const { vertices } = ornament(1)
    let bottom = Infinity,
      top = 0,
      depth = 0
    for (let i = 0; i < vertices.length; i += 8) {
      const [x, y, z] = vertices.subarray(i, i + 3)
      if (Math.abs(x) > 0.005) continue
      if (y < bottom) {
        bottom = y
        depth = z
      }
      top = Math.max(top, y)
    }
    for (const [client, recipe] of [
      [1, 0],
      [3, 20],
      [5, 6],
    ]) {
      e.offer({ mode: 3, seed: 40 + client, client, recipe }, true)
      e.controls[0] = 0
      e.controls[9] = e.controls[36] = 1
      for (const step of instructions(e.visit)) e.stroke({ ...step, whole: true })
      const band = frame(0).direct[comb]
      const sy = band[INST_SCALE + 1],
        z = depth * band[INST_SCALE + 2]
      let surface = 0
      const f = e.fibers
      for (let i = 0; i < 384 * 84; i += 84)
        for (let j = i; j <= i + 64; j += 4) {
          if (Math.abs(f[j] - band[0]) < 0.018 && Math.abs(f[j + 2] - z) < 0.02)
            surface = Math.max(surface, f[j + 1] + f[i + 7])
        }
      assert.ok(
        sy * bottom - surface < 0.005,
        'floating pearl on client ' + client + ' by ' + (sy * bottom - surface),
      )
      assert.ok(sy * top > surface, 'buried pearl on client ' + client)
    }
  } finally {
    e.x.free()
  }
})

test('detail follows the face into the mirror without drawing another set of guides', async () => {
  const { e, frame } = await chair()
  try {
    const start = frame(0)
    assert.ok(start.direct[5] && start.glass[10])
    const hero = frame(1)
    assert.ok(hero.direct[10] && hero.glass[5])
    assert.equal(hero.triangles, start.triangles)
    const done = frame(0)
    assert.ok(done.direct[5] && done.glass[10])
    e.controls[10] = 0
    assert.ok(frame(1).direct[5])
  } finally {
    e.x.free()
  }
})

test('restoring or undoing a style refits the ornament and releases the hidden pins', async () => {
  const { e, frame } = await chair()
  try {
    e.controls[36] = 1
    const initial = e.save(),
      before = frame(0).direct[26]
    assert.ok(e.stroke({ whole: true, tool: 22, variant: 1 }) > 0)
    const pinned = frame(0)
    assert.ok(pinned.direct[21] && pinned.glass[21])
    assert.notDeepEqual(pinned.direct[26], before)
    const after = e.save()
    for (const [state, expected] of [
      [initial, before],
      [after, pinned.direct[26]],
      [initial, before],
    ]) {
      assert.ok(e.restore(state))
      const restored = frame(0)
      assert.deepEqual(restored.direct[26], expected)
      assert.equal(!!restored.glass[21], state === after)
      assert.equal(!!restored.direct[21], state === after)
    }
    e.controls[38] = 1
    assert.ok(!frame(0).glass[42])
    e.controls[38] = 0
    assert.deepEqual(frame(0).direct[26], before)
  } finally {
    e.x.free()
  }
})
