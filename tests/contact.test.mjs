import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { toolDefault } from '../content/techniques.js'

const bytes = await readFile('public/velour.wasm')
async function chair() {
  const e = await loadEngine(bytes)
  e.canvas = { width: 1280, height: 800 }
  e.controls[36] = 1
  return e
}
function aim(e, tool, zone, x, y, turn = 0) {
  const c = e.controls
  c[0] = turn
  c[9] = 1
  c.set([tool, zone, toolDefault(tool).radius, 1, 1, 1], 14)
  c.set([0, 0, -1, x, c[1] + y, 0.52], 20)
  e.step(0)
  return e.feedback[4] ? Array.from(e.feedback.slice(6, 9)) : null
}

test('the jaw and temples block the back section, while turning the chair exposes it', async () => {
  const e = await chair()
  for (const client of [0, 1, 2, 12, 23]) {
    for (const tool of [0, 4, 13, 17]) {
      e.offer({ mode: 1, client, seed: 952 }, true)
      for (const assist of [0, 1]) {
        e.controls[26] = assist
        for (const [x, y] of [
          [-0.04, -0.092],
          [0.052, -0.08],
          [-0.072, 0.036],
          [0.076, 0.016],
          [0.048, -0.112],
        ]) {
          assert.equal(aim(e, tool, 4, x, y), null, [client, tool, assist, x, y].join('/'))
        }
        const visible = aim(e, tool, 4, 0, 0.04, Math.PI)
        assert.ok(visible && visible[2] < -0.05, 'back must be accessible after a turn')
      }
      const point = aim(e, tool, 4, 0, 0.04, Math.PI)
      const before = e.fibers.slice()
      const fringe = e.measure()[1]
      const changed = e.stroke({ ...toolDefault(tool), zone: 4, point, length: 0.046, color: 0xe7598c })
      assert.ok(changed > 0)
      e.step(1 / 90)
      // Compare the material the renderer actually receives, one row per
      // lock. A positive grade alone cannot prove a visible change.
      const channel = { 0: 3, 4: 81, 13: 80, 17: 68 }[tool]
      let visible = 0
      for (let i = channel; i < 384 * 84; i += 84) if (before[i] !== e.fibers[i]) visible++
      assert.equal(visible, changed)
      assert.equal(e.grade().work, changed)
      assert.deepEqual(e.measure()[1], fringe)
    }
  }
  e.x.free()
})

test('assisted rays just outside the silhouette cannot snap to a hidden lock', async () => {
  const e = await chair()
  e.offer({ mode: 1, client: 23, seed: 952 }, true)
  e.controls[26] = 1
  const point = aim(e, 17, 4, 0.092, 0.056)
  // A lock in the outer curtain is fine. No lock behind the temple is.
  if (point) assert.ok(point[0] > 0.081 || point[2] > -0.025, String(point))
  assert.ok(aim(e, 17, -1, 0.105, 0.005), 'visible curls still respond')
  e.x.free()
})

test('a profile blocks the opposite curtain without hiding the beard and moustache', async () => {
  const e = await chair()
  e.controls[26] = 1
  for (const [client, turn, zone, x, y] of [
    [23, 0.785, 3, 0.048, -0.112],
    [12, 1.571, 1, 0.088, -0.08],
    [0, -1.571, -1, -0.112, -0.008],
  ]) {
    e.offer({ mode: 1, client, seed: 952 }, true)
    const hit = aim(e, 17, zone, x, y, turn)
    if (hit) assert.ok(hit[2] * Math.cos(turn) - hit[0] * Math.sin(turn) > -0.05, String(hit))
  }
  e.offer({ mode: 1, client: 2, seed: 952 }, true)
  const nape = aim(e, 17, -1, 0.056, -0.128, Math.PI)
  if (nape) assert.ok(nape[2] < 0.05 || Math.abs(nape[0]) > 0.052, 'keep clear of the neck')
  for (const client of [2, 4, 8, 10, 14, 21, 23, 25]) {
    e.offer({ mode: 1, client, seed: 952 }, true)
    const before = e.save()
    for (const y of [-0.056, -0.105]) {
      const point = aim(e, 21, 6, 0, y)
      assert.ok(point && point[2] > 0.06)
      assert.ok(e.stroke({ tool: 21, zone: 6, point, radius: 0.015, length: 0.006 }) > 0)
    }
    assert.deepEqual(e.save().slice(0, 384 * 25), before.slice(0, 384 * 25))
  }
  e.x.free()
})

test('repeating a finished comb pass gives no extra work or technique marks', async () => {
  const e = await chair()
  e.offer({ mode: 1, client: 0, seed: 17 }, true)
  const point = aim(e, 4, -1, 0.109, -0.06)
  assert.ok(point)
  const pass = { tool: 4, point, drag: [0, -0.04, 0], radius: 0.049 }
  assert.ok(e.stroke({ ...pass, serial: 1 }) > 0)
  e.step(0.05)
  const before = e.save(),
    work = e.grade().work
  assert.equal(e.stroke({ ...pass, serial: 2 }), 0)
  assert.equal(e.grade().work, work)
  assert.deepEqual(e.save(), before)
  assert.equal(e.handwork(2), -1)
  assert.ok(e.stroke({ ...pass, drag: [0.025, 0, 0], serial: 3 }) > 0, 'parting the same lock still works')
  assert.ok(e.grade().work > work)
  e.x.free()
})

test('overlapping gestures keep their own cut stops and credit, and share one undo', async () => {
  const e = await chair()
  const s = new Studio(e)
  s.open(null, 1)
  s.seat(s.offer(1, 112, 0))
  e.step(0)
  const point = Array.from(e.fibers.slice(24, 27))
  const before = e.save()
  for (const hand of [0, 1]) {
    const cut = { hand, point, radius: 0.03, tool: 0, length: 0.21 }
    assert.ok(s.apply(cut) > 0)
    assert.ok(s.apply({ ...cut, hand: 1 - hand, tool: 5, force: 0.15, drag: [0.01, -0.006, 0] }) > 0)
    s.end(1 - hand)
    assert.equal(s.apply({ ...cut, length: 0.05 }), 0, 'a held blade cannot cut those locks twice')
    s.end(hand)
    assert.equal(s.undo.length, 1)
    assert.ok(s.travel(-1))
    assert.deepEqual(e.save(), before)
    assert.equal(e.grade().work, 0)
  }
  const wash = { tool: 13, point, radius: 0.03, force: 0.03 }
  const locks = s.apply({ ...wash, hand: 0 })
  assert.ok(locks > 0)
  assert.equal(s.apply({ ...wash, hand: 1 }), locks)
  const foam = e.measure()[0].foam
  for (let i = 0; i < 5; i++) {
    for (const hand of [0, 1]) assert.equal(s.apply({ ...wash, hand }), locks)
  }
  assert.ok(e.measure()[0].foam > foam, 'shampoo keeps working while the hands move')
  assert.equal(e.grade().work, 2 * locks)
  s.end()
  e.x.free()
})
