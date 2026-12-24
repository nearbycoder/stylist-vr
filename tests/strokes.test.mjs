import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Studio } from '../src/host/studio.js'
import { StylistInput } from '../src/host/input.js'
import { tools } from '../content/catalog.js'
import { toolDefault } from '../content/techniques.js'
import { loadEngine } from '../src/host/engine.js'

const studio = async (client = 0) => {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 1024, height: 768 }
  e.offer({ mode: 1, client, seed: 563 }, true)
  e.controls[0] = 0
  e.controls.set([5, -1, 0.049], 14)
  e.controls[19] = 1
  e.controls[48] = 1
  e.step(0)
  return e
}
test('stroke coaching stays off photos, preserves every lock and respects section, tool and motion settings', async () => {
  const e = await studio(),
    before = e.save()
  const path = () => {
    let points = []
    for (let i = 0; i < 110; i++) {
      e.step(1 / 90)
      points.push(e.feedback.slice(60, 63))
    }
    return [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k])))
  }
  assert.equal(e.feedback[55], 1)
  assert.ok(path()[1] > 0.045)
  e.controls[14] = 0
  e.controls[33] = 0.175
  assert.ok(path()[0] > 0.035)
  e.controls[15] = 6
  e.step(1 / 90)
  assert.equal(e.feedback[55], 2)
  e.controls[15] = -1
  e.controls[49] = 1
  e.step(1 / 90)
  assert.ok(path().every((d) => d < 0.002))
  assert.deepEqual(e.save(), before)
  assert.equal(e.grade().work, 0)
  e.controls[19] = 0
  e.step(1 / 90)
  assert.equal(e.feedback[55], 0)
})
test('a completed brush objective stops asking for strokes', async () => {
  const e = await studio()
  e.offer({ mode: 0, seed: 1 }, true)
  e.controls[47] = 1
  e.step(0)
  assert.equal(e.feedback[55], 1)
  e.stroke({ tool: 5, whole: true })
  e.step(1 / 60)
  assert.equal(e.feedback[55], 3)
})

test('every sampled guide mark accepts a real ray with and without precision assistance', async () => {
  const e = await studio()
  let reached = 0
  for (const assist of [0, 1])
    for (const tool of [5, 8, 0, 2, 17, 20, 22, 3, 21]) {
      for (const client of [0, 1, 2, 4, 12])
        for (let i = 0; i < 4; i++) {
          const v = e.offer({ mode: 1, client, seed: 2201 + i }, true)
          if ((!v.beard && tool === 21) || (v.beard && tool === 22)) continue
          const c = e.controls
          c[0] = (i * Math.PI) / 2
          c.set([tool, tool === 21 ? 6 : -1, tool === 3 ? 0.01 : 0.05, 0, 0, 1], 14)
          c[9] = 1
          c[26] = assist
          c[33] = tool === 0 ? Math.min(0.198, v.length * 0.68) : 0
          c[36] = 1
          c[48] = 1
          e.step(0)
          if (e.feedback[55] === 2) {
            assert.equal(tool, 21)
            assert.equal(i, 2, 'Only rear camera angles hide this beard')
            continue
          }
          assert.equal(e.feedback[55], 1)
          for (let j = 0; j <= 16; j++) {
            e.step(j === 0 ? 0.19 : 0.0695)
            const [x, y, z] = e.feedback.slice(60, 63)
            c.set([x, y - e.focusY, z - 0.52, 0, e.focusY, 0.52], 20)
            c[17] = 1
            e.step(0)
            assert.equal(e.feedback[4], 1, [client, tool, i, j, assist].join('/'))
            reached++
          }
        }
    }
  assert.ok(reached >= 5300)
})

test('every tool can earn a mark by hand using the demonstrated path, including after a full turn', async () => {
  const e = await studio()
  const s = new Studio(e)
  s.open(null, 1)
  const input = Object.create(StylistInput.prototype)
  const game = { studio: s, e, sound: { release() {} }, warn() {}, edited() {} }
  input.e = e
  input.game = game
  input.effect = () => {}
  const missed = []
  const c = e.controls
  for (const { id, name } of tools) {
    // Work from a dry cast, except tools that need a prior operation.
    const client = id === 21 ? 2 : 0
    for (const turn of id === 21 ? [0, 0.77, -0.62] : [Math.PI, 0, 1.51, -1.57]) {
      s.next(s.offer(1, 166, client))
      if (id === 6 || id === 7) s.whole(toolDefault(12))
      if (id === 15) s.whole(toolDefault(13))
      if (id === 23) s.whole(toolDefault(11))
      assert.equal(s.data.handwork[id], undefined)
      const settings = (game.settings = toolDefault(id))
      const basin = id >= 13 && id <= 16
      c[0] = turn
      c[2] = basin ? -0.32 : 0
      c[9] = 1
      c[26] = 1
      c[33] = settings.length
      c[36] = 1
      c[38] = +basin
      c.set([id, settings.zone, settings.radius, 0, 0, 1], 14)
      e.step(0)
      if (e.feedback[55] !== 1) continue
      const points = []
      for (let i = 0; i <= 24; i++) {
        e.step(i === 0 ? 0.19 : 0.0463)
        points.push(e.feedback.slice(60, 63))
      }
      input.start()
      c[17] = c[18] = 1
      for (const [x, y, z] of points) {
        c.set([x, y - e.focusY, z - 0.52, 0, e.focusY, 0.52], 20)
        e.step(1 / 55)
        if (e.feedback[4]) input.use(e.time * 1000)
      }
      input.end()
      c[17] = 0
      e.step(1 / 60)
      if (s.data.handwork[id] === 1) break
    }
    if (!s.data.handwork[id]) missed.push(name)
  }
  assert.deepEqual(missed, [])
  assert.equal(s.techniques, tools.length)
  assert.equal(s.data.handwork[5], 1)
  const before = { ...s.data.handwork }
  s.travel(-1)
  s.travel(1)
  assert.deepEqual(before, s.data.handwork)
  s.change(0)
  assert.ok(s.canWear(8) && s.canWear(9))
})

test('practice prompts distinguish short, loose, clipped and available hair', async () => {
  const e = await studio(0),
    c = e.controls
  c[14] = 0
  c[33] = 0.63
  e.step(0)
  assert.equal(e.feedback[55], 6)
  c[14] = 23
  c[33] = 0
  e.step(0)
  assert.equal(e.feedback[55], 5)
  e.stroke({ tool: 11, whole: true })
  e.step(0)
  assert.equal(e.feedback[55], 1)
  c[14] = 5
  e.step(0)
  assert.equal(e.feedback[55], 4)
  e.stroke({ tool: 23, whole: true })
  e.step(0)
  assert.equal(e.feedback[55], 1)
})
