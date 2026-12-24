import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { modes, recipes, clients, tools } from '../content/catalog.js'
import { instructions } from '../content/techniques.js'

const engine = () => readFile('public/velour.wasm').then(loadEngine)
test('all published briefs are achievable from their actual starting styles', async () => {
  const s = await engine()
  const problems = []
  for (const r of recipes) {
    const mode = r.modes.find((m) => m !== 0) ?? 1
    for (const seed of [1, 11, 55, 441, 610, 1721, 99801]) {
      const v = s.offer({ recipe: r.id, mode, seed }, true)
      assert.equal(v.recipe, r.id)
      assert.equal(s.grade().score, 0)
      for (const step of instructions(v)) {
        assert.ok(
          tools[step.tool].tier <= r.tier || !r.modes.includes(0),
          r.name + ' requires higher training',
        )
        s.stroke({ ...step, whole: true })
      }
      const g = s.grade()
      if (g.score < 94 || Math.min(...g.tasks) < 0.9)
        problems.push([r.name, seed, g.score, ...g.tasks.map((t) => Math.round(t * 100))])
    }
  }
  assert.deepEqual(problems, [])
})
test('each mode supplies appropriate appointments, across date and progression boundaries', async () => {
  const s = await engine()
  for (const { id: mode } of modes) {
    const seen = new Set()
    for (let seed = 35; seed < 135; seed++) {
      const v = s.offer({ mode, seed })
      const c = clients[v.client]
      seen.add(c.id)
      assert.ok(recipes[v.recipe].modes.includes(mode))
      if (mode === 0) assert.ok(v.tier === 0 && !c.vip)
      if (mode === 2) assert.ok(c.beard)
      if (mode === 4) assert.ok(c.adult)
      if (mode === 5) assert.ok(c.vip)
      if (mode === 6) assert.equal(v.flaws, 1)
      if (mode === 7) assert.deepEqual(s.offer({ mode, seed }), v)
      if (mode === 9) assert.ok(v.limit > 0 && v.target >= 82)
    }
    assert.ok(seen.size >= 4)
  }
})
test('reloading a paid career booking never creates a duplicate payout or stock', async () => {
  const a = await engine(),
    b = await engine()
  const visit = a.offer({}, true)
  for (const step of instructions(visit)) a.stroke({ ...step, whole: true })
  const receipt = a.settle()
  assert.equal(receipt.total, 107)
  assert.equal(a.buy(1), 95)
  const hair = a.save(),
    grade = a.grade()
  assert.ok(b.ledger(a.ledger()))
  b.offer(visit, true)
  assert.ok(b.resume(visit, grade))
  assert.ok(b.restore(hair))
  assert.deepEqual(b.save(), hair)
  assert.deepEqual(b.grade(), grade)
  assert.equal(b.settle().total, 0)
  assert.equal(b.stroke({ tool: 0, whole: true, length: 0.1 }), -1)
  assert.deepEqual(b.account(), a.account())
  const damaged = hair.slice()
  damaged[200] = NaN
  assert.equal(b.restore(damaged), false)
  assert.deepEqual(b.save(), hair)
})
