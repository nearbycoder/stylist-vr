import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { validateBackup } from '../src/host/backup.js'
import { instructions } from '../content/techniques.js'
import { clients } from '../content/catalog.js'
import { occasions, milestone } from '../content/events.js'

const bytes = await readFile('public/velour.wasm')
const fresh = async () => new Studio(await loadEngine(bytes))

test('each invitation casts three different guests, unaffected by unrelated appointments or career', async () => {
  const s = await fresh()
  s.open()
  const first = s.visit,
    before = s.engine.save()
  for (const { id, mode, looks } of occasions)
    for (const seed of [0, 1, 143, 5922, 0xffffff]) {
      const group = []
      for (let i = 0; i < 3; i++) {
        const marks = [95, 93].slice(0, i)
        const v = s.invite(id, seed, marks)
        assert.equal(v.recipe, looks[i])
        assert.equal(v.mode, mode)
        assert.ok(mode === 4 ? clients[v.client].adult : clients[v.client].vip)
        assert.equal(v.beard, 0)
        s.queue(true)
        assert.deepEqual(v, s.invite(id, seed, marks))
        group.push(v.client)
      }
      assert.equal(new Set(group).size, 3)
    }
  assert.equal(s.visit, first)
  assert.deepEqual(s.engine.save(), before)
  assert.throws(() => s.invite(occasions.length, 11))
  assert.throws(() => s.invite(0, 11, [98, 92, 86]))
})
test('an invitation survives mode switches, styling, reload and payment without repeating a guest or award', async () => {
  const s = await fresh()
  s.open()
  const cash = s.account.cash
  for (const event of occasions) {
    s.change(event.mode)
    assert.ok(s.party)
    s.next(s.invite(event.id, 97))
    const marks = []
    for (let i = 0; i < 3; i++) {
      assert.equal(s.party.story.id, event.id)
      assert.equal(s.party.guest, i)
      assert.deepEqual(s.party.scores, marks)
      const v = s.visit
      for (const part of instructions(v)) s.whole(part)
      s.change(0)
      s.change(event.mode)
      assert.equal(s.visit.seed, v.seed)
      const r = s.finish()
      assert.ok(r.score >= 94, event.name + ' · ' + v.recipe + ' ' + r.score)
      marks.push(r.score)
      assert.equal(s.finish(), null)
      const record = structuredClone(s.record())
      const backup = validateBackup({ game: 'Velour', studio: record, photos: [] }, s.engine.x.module)
      s.open(backup)
      assert.deepEqual(s.party.scores, marks)
      if (i < 2) s.next()
    }
    assert.ok(s.party.complete && s.party.earned)
    const a = s.data.shows[event.id]
    assert.equal(a.visits, 1)
    assert.equal(a.best, s.party.average)
    assert.equal(a.wins, 1)
    assert.equal(s.account.cash, cash)
  }
  s.change(0)
  assert.ok(s.canWear(6) && s.canWear(7))
})
test('every guest must meet the minimum even when the event average is high', () => {
  assert.ok(milestone({ party: { id: 0, marks: [80, 90] } }, { score: 100 }).earned)
  assert.ok(!milestone({ party: { id: 0, marks: [79, 99] } }, { score: 100 }).earned)
  assert.ok(!milestone({ party: { id: 0, marks: [80, 89] } }, { score: 100 }).earned)
})
test('bad invitation saves are rejected and old saves can still open', async () => {
  const s = await fresh()
  s.open()
  assert.ok(!s.canWear(6) && !s.canWear(7))
  s.change(4)
  const record = structuredClone(s.record())
  const check = (saves) => validateBackup({ game: 'Velour', studio: saves, photos: [] }, s.engine.x.module)
  for (const changes of [{ marks: [101] }, { id: 7 }, { marks: [89, 99, 98] }, { seed: -1 }]) {
    const invalid = structuredClone(record)
    Object.assign(invalid.slots[4].visit.party, changes)
    assert.throws(() => check(invalid))
  }
  const forged = structuredClone(record)
  forged.shows[1] = { best: 88, wins: 2, visits: 1 }
  assert.throws(() => check(forged))
  delete record.slots[4].visit.party
  delete record.shows
  assert.equal(check(record).mode, 4)
})
