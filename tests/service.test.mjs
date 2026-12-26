import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { validateBackup } from '../src/host/backup.js'
import { instructions, nextStep } from '../content/techniques.js'
import { critique, secondsFor, SHIFT_BONUS, wishes } from '../content/reactions.js'
import { clients, recipes } from '../content/catalog.js'

const bytes = await readFile('public/velour.wasm')
async function chair(record = null) {
  const e = await loadEngine(bytes)
  e.canvas = { width: 1280, height: 800 }
  e.controls[36] = 1
  const s = new Studio(e)
  s.open(record)
  return s
}
const next = (s) => nextStep(s.visit, s.grade, s.stats[0])
const follow = (s) => {
  for (const step of instructions(s.visit)) s.whole(step)
}
const backup = (s) => JSON.parse(JSON.stringify({ game: 'Velour', studio: s.record(), photos: [] }))

test('rinse stays selected through partial passes, including wash and repair together', async () => {
  const s = await chair()
  for (const id of [1, 9, 20, 19]) {
    s.change(6)
    s.next(s.offer(6, 557, 1, id))
    const v = s.visit
    if (v.tasks.some((x) => x.kind === 3)) {
      assert.equal(next(s).tool, 13)
      s.whole(next(s))
    }
    if (v.tasks.some((x) => x.kind === 6)) {
      assert.equal(next(s).tool, 16)
      s.whole(next(s))
    }
    for (const zone of [4, 3, 2, 5, 0, 1]) {
      assert.equal(next(s)?.tool, 15, recipes[id].name + ' before section ' + zone)
      assert.ok(s.whole({ ...next(s), zone }) > 0)
    }
    assert.equal(next(s)?.tool, 6)
    s.whole(next(s))
    assert.ok(![6, 13, 15, 16].includes(next(s)?.tool))
    follow(s)
    assert.ok(s.grade.score >= 94)
    assert.equal(next(s), null)
  }
  s.engine.x.free()
})

test('missed lather is caught before a dry or restyle, even without a wash request', async () => {
  const s = await chair()
  s.change(3)
  for (const id of [0, 40, 41, 42, 43]) {
    s.next(s.offer(3, 32, 0, id))
    follow(s)
    const dry = s.grade.score
    assert.ok(dry >= 94)
    for (const tool of [13, 16]) {
      s.whole({ tool })
      assert.equal(next(s)?.tool, 15)
      assert.ok(s.grade.score < s.visit.target, 'unfinished product must not pass')
      const reaction = critique({
        visit: s.visit,
        grade: s.grade,
        hair: s.stats[0],
        receipt: { score: s.grade.score, passed: false },
      })
      assert.notEqual(reaction.mood, 'wow')
      assert.equal(reaction.flaw, tool === 13 ? 'badFoam' : 'badMiss')
      s.whole(next(s))
      assert.equal(next(s)?.tool, 6)
      assert.ok(s.grade.score < s.visit.target)
      s.whole(next(s))
      assert.equal(next(s), null)
      assert.ok(s.grade.score >= dry - 1)
    }
  }
  s.change(1)
  s.whole({ tool: 13 })
  assert.equal(next(s), null, 'free styling stays free')
  s.engine.x.free()
})

test('natural waves and straight hair need real service, while a bold cut or color can each stand alone', async () => {
  const s = await chair()
  s.change(3)
  for (const c of clients.filter((c) => !c.vip && !c.beard && c.length >= 0.28)) {
    for (const id of [41, 42]) {
      s.next(s.offer(3, 455, c.id, id))
      s.engine.step(0)
      const point = Array.from(s.engine.fibers.slice(24, 27))
      const n = s.apply({ tool: 5, point, radius: 0.004, drag: [0.01, 0, 0] })
      s.end()
      assert.ok(n > 0 && n < 20)
      assert.ok(
        s.grade.score < s.visit.target,
        c.name + ' passed ' + recipes[id].name + ' with ' + n + ' locks',
      )
      follow(s)
      assert.ok(s.grade.score >= 90)
    }
    s.next(s.offer(3, 455, c.id, 40))
    s.whole({ tool: 0, length: 0.065 })
    assert.ok(s.grade.tasks[0] >= 0.92, c.name + ' chose a bold short cut')
    s.travel(-1)
    assert.equal(s.grade.score, 0)
    s.whole(instructions(s.visit).find((step) => step.tool === 17))
    assert.ok(s.grade.tasks[0] >= 0.92, c.name + ' chose vivid color')
    s.next(s.offer(3, 455, c.id, 43))
    s.whole({ tool: 0, length: 0.065 })
    assert.ok(s.grade.score < s.visit.target, 'new still asks for more than one change')
  }
  s.engine.x.free()
})

test('brushing one patch back and forth cannot pass for a whole soft style', async () => {
  const s = await chair()
  s.change(3)
  s.next(s.offer(3, 455, 12, 41))
  s.engine.step(0)
  const point = Array.from(s.engine.fibers.slice(24, 27))
  for (let i = 0; i < 16; i++) {
    const n = s.apply({ tool: 5, point, radius: 0.029, drag: [i % 2 ? 0.01 : -0.01, 0, 0] })
    s.end()
    assert.ok(n > 0 && n < 40)
  }
  assert.ok(s.grade.work >= 384)
  assert.ok(s.grade.score < s.visit.target, 'a single patch scored ' + s.grade.score)
  const resumed = await chair(validateBackup(backup(s), s.engine.x.module))
  assert.equal(resumed.grade.score, s.grade.score)
  resumed.whole({ tool: 5 })
  assert.ok(resumed.grade.score >= 95, 'finishing the rest of the natural waves counts')
  resumed.travel(-1)
  assert.equal(resumed.grade.score, s.grade.score)
  resumed.engine.x.free()
  s.engine.x.free()
})

test('missed wishes stay missed after reload, mode change and undo, without leaking into the next booking', async () => {
  let s = await chair()
  const totals = []
  for (const [i, [seed, client, recipe, wish]] of [
    [30, 1, 1, 0],
    [30, 3, 40, 1],
    [32, 0, 2, 3],
    [30, 0, 0, 0],
  ].entries()) {
    s.next(s.offer(0, seed, client, recipe))
    assert.equal(s.wish, wish)
    assert.equal(s.manner.seconds, 0)
    assert.equal(s.manner.tugs, 0)
    const cash = s.account.cash
    if (i === 0) s.manner.tugs++
    if (i === 1) {
      s.whole({ tool: 5 })
      s.travel(-1)
      s.elapse(secondsFor(s.visit) + 1)
    }
    follow(s)
    if (i === 2) assert.ok(s.wear(1))
    const record = backup(s)
    const saved = structuredClone(s.manner)
    assert.deepEqual(record.studio.slots[0].manner, saved)
    const fresh = await chair(validateBackup(record, s.engine.x.module))
    s.engine.x.free()
    s = fresh
    s.change(1)
    s.change(0)
    assert.deepEqual(s.manner, saved)
    const r = s.finish()
    assert.ok(r.passed)
    assert.equal(r.bonus, i < 2 ? undefined : wishes[wish].tip)
    assert.equal(r.house, i === 3 ? SHIFT_BONUS : undefined)
    totals.push(r.tip)
    assert.equal(
      s.data.shift.tips,
      totals.reduce((a, b) => a + b, 0),
    )
    assert.equal(s.data.shift.served, i + 1)
    assert.equal(s.account.cash, cash + r.total)
    assert.equal(s.finish(), null)
  }
  const restored = await chair(validateBackup(backup(s), s.engine.x.module))
  assert.equal(restored.finish(), null)
  assert.deepEqual(restored.data.shift, s.data.shift)
  assert.equal(restored.tipsOnDish, s.data.shift.tips)
  restored.next(restored.offer(0, 47, 0, 0))
  assert.equal(restored.tipsOnDish, 0)
  assert.deepEqual(restored.data.shift, s.data.shift, 'clearing the dish preserves the last shift record')
  s.engine.x.free()
  restored.engine.x.free()
})

test('old slots load without a clock and backups reject malformed visit history', async () => {
  const s = await chair()
  s.next(s.offer(0, 30, 3, 40))
  s.whole({ tool: 5 })
  const data = backup(s)
  delete data.studio.slots[0].manner
  const resumed = await chair(validateBackup(data, s.engine.x.module))
  assert.equal(resumed.manner.seconds, 0)
  assert.equal(resumed.manner.tugs, 0)
  resumed.elapse(10)
  assert.equal(resumed.manner.seconds, 10)
  for (const bad of [
    null,
    {},
    { tugs: 1.1, seconds: 5, started: true },
    { tugs: 0, seconds: -1, started: true },
    { tugs: 0, seconds: 3, started: 'no' },
  ]) {
    data.studio.slots[0].manner = bad
    assert.throws(() => validateBackup(data, s.engine.x.module))
  }
  resumed.engine.x.free()
  s.engine.x.free()
})

test('an extra flourish can be personal styling or a wearable, and follows undo', async () => {
  const s = await chair()
  for (const extra of ['none', 'ornament', 'trim', 'undo']) {
    s.next(s.offer(0, 32, 0, 0))
    assert.equal(s.wish, 3)
    follow(s)
    if (extra === 'ornament') assert.ok(s.wear(1))
    if (extra === 'trim' || extra === 'undo') assert.ok(s.whole({ tool: 0, length: 0.21 }) > 0)
    if (extra === 'undo') assert.ok(s.travel(-1))
    const r = s.finish()
    assert.ok(r.passed)
    assert.equal(r.bonus, extra === 'ornament' || extra === 'trim' ? wishes[3].tip : undefined)
  }
  s.engine.x.free()
})

test('the lamp can find leftover foils and damp zones on an open brief', async () => {
  const s = await chair()
  s.change(3)
  s.next(s.offer(3, 77, 0, 40))
  const e = s.engine
  const inspect = (tool) => {
    e.controls.set([tool, -1, 0.035], 14)
    e.controls.set([1, 1], 46)
    e.step(0)
    return e.feedback[52]
  }
  const touched = s.whole({ tool: 18, zone: 4, variant: 1, color: 0xbc4583 })
  assert.ok(touched > 0)
  assert.equal(inspect(15), touched)
  assert.equal(next(s).tool, 15)
  const rinsed = s.whole({ tool: 15, zone: 4 })
  assert.equal(inspect(15), 0)
  assert.equal(inspect(6), rinsed)
  s.whole({ tool: 6, zone: 4 })
  assert.equal(inspect(6), 0)
  assert.equal(inspect(17), 384, 'color is still a personal choice')
  e.x.free()
})
