import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { StylistInput } from '../src/host/input.js'

function hand(tool, apply = () => 32) {
  const e = { controls: new Float32Array(64), feedback: new Float32Array(64) }
  e.feedback[4] = 1
  const input = Object.create(StylistInput.prototype)
  input.e = e
  input.game = {
    e,
    settings: { tool, length: 0.87, variant: 1 },
    studio: { begin() {}, apply, prefs: { haptics: 1 } },
    sound: { play() {} },
  }
  input.effect = () => {}
  return input
}

test('temperature and liquid dose use elapsed contact, independent of display or pointer frequency', () => {
  for (const tool of [6, 7, 8, 9, 12, 13, 14, 15, 16]) {
    const dose = (rate, moving) => {
      let load = 0
      const input = hand(tool, ({ force }) => {
        load += force
        return 30
      })
      input.use(1000)
      if (moving) input.e.feedback[10] = -0.135 / rate
      for (let tick = 1; tick <= rate; tick++) input.use(1000 + (tick * 1000) / rate)
      return load
    }
    const regular = dose(60, false)
    assert.ok(regular > 3 && regular < 6)
    for (const rate of [30, 72, 90, 120, 144, 240, 500])
      for (const moving of [true, false]) {
        assert.ok(Math.abs(dose(rate, moving) - regular) < 0.017, 'tool ' + tool + ' at ' + rate + ' Hz')
      }
  }
})

test('moving the brush does more detangling than tapping or holding it still', () => {
  const work = (rate, dy) => {
    let cleaned = 0
    const input = hand(5, ({ force }) => {
      cleaned += force
      return 8
    })
    input.use(1000)
    input.e.feedback[10] = dy / rate
    for (let tick = 1; tick <= rate; tick++) input.use(1000 + (tick * 1000) / rate)
    return cleaned
  }
  assert.ok(work(90, 0) < 0.3)
  assert.ok(work(90, -0.19) > 1)
  assert.ok(Math.abs(work(240, -0.19) - work(30, -0.19)) < 0.01)
})

test('the Blood simulation sets the same dry curl after a 400 ms pass at 30, 90 and 120 Hz', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 900, height: 900 }
  const trial = (hz) => {
    e.clientStyle({ seed: 410, length: 0.42, curl: 0.13 })
    e.step(0)
    const input = hand(8, (settings) => e.stroke({ ...settings, serial: 456, radius: 0.025 }))
    input.e.feedback.set(e.fibers.subarray(0, 3), 6)
    input.use(1000)
    for (let j = 1; j <= hz * 0.4; j++) input.use(1000 + (j * 1000) / hz)
    const m = e.save()
    return [m[1], m[16]]
  }
  const [curl, heat] = trial(30)
  assert.ok(curl > 0.63 && curl < 0.82)
  assert.ok(heat > 0.53 && heat < 0.67)
  for (const hz of [90, 120]) {
    const [c, t] = trial(hz)
    assert.ok(Math.abs(c - curl) < 0.004 && Math.abs(t - heat) < 0.004, 'different dose at ' + hz + ' Hz')
  }
})

test('the selected guide reports real wetness, knots and roots as the stylist works', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 900, height: 900 }
  e.clientStyle({ seed: 410, length: 0.42, curl: 0.13 })
  e.controls.set([5, -1, 0.055, 1, 0, 1], 14)
  e.controls.set([-0.12, 0.11, -1, 0, 1.26, 0.52], 20)
  e.controls[26] = 1
  e.step(0)
  const f = e.feedback
  assert.equal(f[4], 1)
  assert.equal(f[42], 0)
  assert.ok(f[43] > 0.1)
  assert.ok(f[44] > 0 && f[45] > 0.12)
  e.stroke({ tool: 12, whole: true })
  e.stroke({ tool: 5, whole: true })
  e.step(0.008)
  assert.equal(f[4], 1)
  assert.equal(f[42], 1)
  assert.equal(f[43], 0)
})

test('a knot resists the brush, then the controller eases off and obeys mute', () => {
  const input = hand(5)
  const pulses = []
  const play = []
  delete input.effect
  input.game.sound.play = (_key, _p, gain) => play.push(gain)
  input.e.xrInput = { pulse: (...args) => pulses.push(args) }
  input.e.feedback[44] = 1
  const push = (knots) => {
    input.lastPulse = -100
    input.e.feedback[43] = knots
    input.effect([0, 1, -0.5], 1, 24)
  }
  push(0.78)
  push(0)
  input.game.studio.prefs.haptics = 0
  push(0.78)
  assert.equal(pulses.length, 2)
  assert.ok(pulses[0][1] > pulses[1][1] + 0.16)
  assert.ok(play[0] > play[1])
  assert.ok(pulses.every(([id, power, duration]) => id === 1 && power > 0 && power <= 1 && duration > 0))
})

test('density stops protect overlapping thinning strokes and can be adjusted for a second pass', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.offer({ mode: 1, seed: 411 }, true)
  const thin = (length) => e.stroke({ tool: 1, length, whole: true })
  assert.equal(thin(0.79), 384)
  const save = e.save()
  assert.equal(thin(0.79), 0)
  assert.deepEqual(e.save(), save)
  assert.equal(thin(0.7), 384)
  assert.ok(Math.abs(e.measure()[0].density - 0.7) < 0.0001)
  assert.equal(thin(0.79), 0)
  assert.equal(thin(0), 384)
  assert.ok(e.measure()[0].density < 0.65)
  e.x.free()
})

test('a heat guard disengages at the chosen curl and manual heat can still damage it', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.offer({ mode: 1, seed: 411 }, true)
  e.clientStyle({ seed: 411, length: 0.45, curl: 0.08 })
  const heat = (guard) => e.stroke({ tool: 8, length: 0.72, force: 0.1, variant: 1, guard, whole: true })
  for (let j = 0; j < 100; j++) heat(true)
  const p = e.measure()[0]
  assert.ok(Math.abs(p.curl - 0.72) < 0.03)
  assert.ok(p.health > 0.84)
  assert.equal(heat(true), 0)
  for (let j = 0; j < 70; j++) heat(false)
  assert.ok(e.measure()[0].health < p.health - 0.19)
  e.x.free()
})

test('rinse-out conditioner must come off for a high care mark', async () => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.offer({ mode: 1, seed: 411 }, true)
  e.stroke({ tool: 14, whole: true })
  const before = e.grade().care
  e.stroke({ tool: 15, whole: true })
  e.stroke({ tool: 6, whole: true })
  assert.ok(e.grade().care > before + 0.21)
  e.x.free()
})
