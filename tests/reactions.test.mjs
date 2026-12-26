import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { validateBackup } from '../src/host/backup.js'
import { clients, recipes } from '../content/catalog.js'
import { instructions } from '../content/techniques.js'
import { lines } from '../content/voices.js'
import {
  SHIFT,
  SHIFT_BONUS,
  critique,
  hello,
  secondsFor,
  wishFor,
  wishMet,
  wishes,
} from '../content/reactions.js'

const bytes = await readFile('public/velour.wasm')
const load = async () => {
  const s = new Studio(await loadEngine(bytes))
  s.open()
  return s
}
const mood = (id) => recipes.findIndex((r) => r.tasks[0][0] === 13 && r.tasks[0][2] === id)
// Makeover has every tool. A new salon would refuse some of these answers.
const seat = (s, recipe, client = 0, seed = 4711) => s.next(s.offer(3, seed, client, recipe))

test('an open brief rewards many answers and is not met by doing nothing or by one stroke', async () => {
  const s = await load()
  s.change(3)
  const answers = {
    0: [
      [{ tool: 17, color: 0x2758a8 }],
      [
        { tool: 17, color: 0xb82842 },
        { tool: 0, length: 0.2 },
      ],
    ],
    1: [
      [{ tool: 5 }, { tool: 8, length: 0.45, variant: 1 }],
      [{ tool: 5 }, { tool: 8, length: 0.52, variant: 1 }, { tool: 17, color: 0x934128 }],
    ],
    2: [
      [{ tool: 5 }, { tool: 9, variant: 1 }],
      [{ tool: 5 }, { tool: 22, variant: 0 }],
    ],
    3: [
      [
        { tool: 17, color: 0x21191d },
        { tool: 0, length: 0.2 },
      ],
      [{ tool: 5 }, { tool: 8, length: 0.8, variant: 1 }, { tool: 17, color: 0xe5bd7f }],
    ],
  }
  for (const [id, ways] of Object.entries(answers)) {
    seat(s, mood(+id))
    assert.ok(s.grade.tasks[0] < 0.72, 'mood ' + id + ' starts at ' + s.grade.tasks[0])
    for (const way of ways) {
      seat(s, mood(+id))
      for (const step of way) s.whole(step)
      assert.ok(s.grade.tasks[0] > 0.9, 'mood ' + id + ' ' + JSON.stringify(way) + ' ' + s.grade.tasks[0])
    }
    // The example the salon team follows is one of them.
    seat(s, mood(+id))
    for (const step of instructions(s.visit)) s.whole(step)
    assert.ok(s.grade.score >= 90, 'mood ' + id + ' example ' + s.grade.score)
  }
  seat(s, mood(2))
  s.whole({ tool: 5 })
  assert.ok(s.grade.tasks[0] < 0.8, 'brushing alone is not sleek')
  seat(s, mood(0))
  s.whole({ tool: 17, color: 0x2758a8 })
  const dry = s.grade.tasks[0]
  s.whole({ tool: 13 })
  assert.ok(s.grade.tasks[0] < dry * 0.6, 'shampoo is not a style')
})
test('what a client says follows from the work, and every line exists', async () => {
  const s = await load()
  const say = (extra = {}) =>
    critique({ visit: s.visit, grade: s.grade, hair: s.stats[0], receipt: s.receipt, ...extra })
  s.next(s.offer(0, 77, 0, 0))
  for (const step of instructions(s.visit)) s.whole(step)
  s.finish()
  const loved = say({ wish: 0, granted: true })
  assert.equal(loved.mood, 'wow')
  assert.deepEqual(loved.lines.slice(0, 2), ['gasp', 'goodColor'])
  assert.ok(loved.lines.includes('neverPulled'))
  s.next(s.offer(0, 78, 0, 0))
  s.whole({ tool: 5 })
  s.finish()
  const cold = say()
  assert.ok(['mixed', 'bad'].includes(cold.mood))
  assert.equal(cold.flaw, 'badColor')
  s.next(s.offer(0, 79, 0, 0))
  for (const step of instructions(s.visit)) s.whole(step)
  s.whole({ tool: 13 })
  s.finish()
  assert.equal(say().flaw, 'badFoam')
  assert.notEqual(say().mood, 'wow')
  for (let seed = 2; seed < 300; seed++) {
    const v = s.offer(0, seed)
    const wish = wishFor(v, clients[v.client].personality)
    const opening = hello(v, wish, seed % 2 === 0)
    if (opening) assert.ok(lines[opening], opening)
    if (v.tasks[0].kind === 13) assert.ok(['bold', 'soft', 'sleek', 'fresh'].includes(opening))
  }
  for (const set of [loved.lines, cold.lines]) for (const id of set) assert.ok(lines[id], id)
})
test('wishes come from the person, are kept or broken by the work, and never touch the first lesson', async () => {
  const s = await load()
  assert.equal(s.wish, null)
  const seen = new Set()
  for (let seed = 2; seed < 400; seed++) {
    const v = s.offer(0, seed)
    seen.add(wishFor(v, clients[v.client].personality))
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, null].sort())
  const visit = s.offer(0, 77, 0, 0)
  // Add a trim to the requested brush, color and wave.
  const base = {
    visit,
    grade: { work: 9, used: 1 << 0, score: 96, creativity: 0.5 },
    manner: { tugs: 0, seconds: 60 },
  }
  assert.ok([0, 1, 2, 3].every((id) => wishMet(id, base)))
  assert.ok(!wishMet(0, { ...base, manner: { tugs: 1, seconds: 60 } }))
  assert.ok(!wishMet(1, { ...base, manner: { tugs: 0, seconds: secondsFor(visit) + 1 } }))
  assert.ok(!wishMet(2, { ...base, grade: { ...base.grade, score: 90 } }))
  assert.ok(!wishMet(null, base))
})
test('thanks and a full shift are paid once, add up on the receipt and survive a backup', async () => {
  const s = await load()
  for (let i = 0; i < SHIFT; i++) {
    let seed = 100 + i * 50
    while (wishFor(s.offer(0, seed, 0, 0), clients[0].personality) !== 0) seed++
    s.next(s.offer(0, seed, 0, 0))
    const cash = s.account.cash
    for (const step of instructions(s.visit)) s.whole(step)
    const r = s.finish()
    assert.equal(r.bonus, wishes[0].tip)
    assert.equal(r.house, i === SHIFT - 1 ? SHIFT_BONUS : undefined)
    assert.equal(r.total, r.service + r.tip + r.team + r.retail)
    assert.equal(s.account.cash, cash + r.total)
    assert.equal(s.finish(), null)
    assert.equal(s.data.shift.served, i + 1)
  }
  assert.equal(s.data.shift.star, 'Sofia')
  const bundle = JSON.parse(JSON.stringify({ game: 'Velour', studio: s.record(), photos: [] }))
  assert.equal(validateBackup(bundle, s.engine.x.module).shift.served, SHIFT)
  const old = structuredClone(bundle)
  delete old.studio.shift
  validateBackup(old, s.engine.x.module)
  bundle.studio.shift.served = 9
  assert.throws(() => validateBackup(bundle, s.engine.x.module))
  s.next(s.offer(0, 5, 0, 0))
  s.whole({ tool: 5 })
  s.finish()
  assert.equal(s.data.shift.served, 1, 'a new shift begins')
})
