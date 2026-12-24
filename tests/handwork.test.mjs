import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { StylistInput } from '../src/host/input.js'
import { recipes } from '../content/catalog.js'
import { instructions } from '../content/techniques.js'

// Drive the same contact, input, heating, save and grading path as play. A hand
// takes a set of broad, overlapping passes. No access to internal guide positions,
// no whole-section shortcut, and the clock advances between chair turns.
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('all timed briefs pass at the hardest target with manual strokes and chair turns', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  const c = e.controls
  e.canvas = { width: 1000, height: 1000 }
  const s = new Studio(e)
  s.open(null, 9)
  const input = Object.create(StylistInput.prototype)
  const g = {
    studio: s,
    e,
    edited() {},
    warn(n) {
      if (n < 0) throw Error(n)
    },
    sound: { release() {} },
  }
  input.e = e
  input.game = g
  input.effect = () => {}
  let seconds = 0
  function frame(t) {
    seconds += t
    e.tick(t)
    e.step(Math.min(t, 0.05))
    if (c[18] && e.feedback[4]) input.use(seconds * 1000)
    else input.contactTime = null
  }
  function turn(yaw, tilt) {
    c[0] = yaw
    c[2] = tilt
    c[9] = 1
    c[18] = 0
    frame(0.52)
  }
  function sweep(x, start, end, steps, sec) {
    c[18] = 1
    input.start()
    for (let i = 0; i <= steps; i++) {
      const y = start + ((end - start) * i) / steps
      c.set([x, y + 0.082, -1.17, 0, 1.258, 0.52], 20)
      frame(sec / steps)
    }
    c[18] = 0
    frame(0.04)
    input.end()
  }
  function passes(step) {
    const { tool: id, zone: z } = step
    const radius = 0.073
    g.settings = { ...step, radius }
    c.set([id, z, radius, 1, 0, 1], 14)
    c[26] = 1
    c[36] = 1
    c[38] = [13, 14, 15, 16].includes(id) ? 1 : 0
    const ys =
      z === 6
        ? [0, -0.8, 0.8]
        : z === 2
          ? [1.35, 2.1, 0.65]
          : z === 3
            ? [-1.35, -2.1, -0.65]
            : [4, 5].includes(z)
              ? [Math.PI, 2.28, -2.28]
              : z === 0
                ? [0, -0.6, 0.6]
                : [0, 1.571, 3.1416, -1.571]
    for (const yaw of ys) {
      turn(yaw, c[38] ? -0.32 : z === 1 ? 0.46 : z === 6 ? -0.06 : 0.18)
      if (id === 20) for (const x of [-0.09, 0, 0.09]) sweep(x, -0.097, 0.18, 10, 0.43)
      else
        for (const x of [-0.096, 0, 0.096])
          sweep(x, z === 6 ? 0 : 0.145, z === 6 ? -0.158 : -0.133, 13, [8, 9].includes(id) ? 1 : 0.45)
    }
  }

  for (const r of recipes.filter((r) => r.modes.includes(9))) {
    // 23 gives the high end of the twelve point target interval.
    const v = s.offer(9, 23, -1, r.id)
    s.seat(v)
    seconds = 0
    for (const step of instructions(v)) passes(step)
    s.sync()
    assert.equal(v.target, 93)
    assert.ok(s.grade.score >= v.target, r.name + ' scored ' + s.grade.score)
    assert.ok(s.grade.seconds > 1 && s.grade.seconds < v.limit && !s.grade.expired)
    assert.ok(s.grade.precision > 0.98 && s.grade.care > 0.8, r.name)
  }
  e.x.free()
})
