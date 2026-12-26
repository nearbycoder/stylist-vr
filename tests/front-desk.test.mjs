import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Runtime } from '../src/host/runtime.js'
import { Studio } from '../src/host/studio.js'
import { validateBackup } from '../src/host/backup.js'
import { records } from '../src/host/sound.js'
import { deskLines, FrontDesk } from '../src/host/desk.js'

const bytes = await readFile('public/velour.wasm')
async function appointment() {
  const studio = new Studio(await loadEngine(bytes))
  studio.open()
  const spoken = []
  const g = {
    studio,
    get visit() {
      return studio.visit
    },
    get booked() {
      return !!studio.receipt
    },
    sound: { speak: (id) => spoken.push(id), hush() {} },
    emit() {},
  }
  const desk = new FrontDesk(g)
  const seat = (recipe, mode = 0) => {
    studio.next(studio.offer(mode, 30, 1, recipe))
    desk.seat()
  }
  const pass = (tool, zone = -1) => {
    const n = studio.whole({ tool, zone })
    if (n > 0) desk.edited(tool)
    return n
  }
  desk.seat()
  return { studio, g, desk, spoken, seat, pass }
}

test('one consultation for a fresh, matching request only', async () => {
  const { desk, spoken, seat, pass, g } = await appointment()
  desk.consult(1)
  desk.consult(0)
  desk.consult(0)
  assert.deepEqual(spoken, ['copper'])
  assert.match(desk.caption.text, /soft waves/)
  seat(1)
  assert.equal(desk.caption, null)
  desk.consult(0)
  assert.equal(spoken.at(-1), 'wash')
  seat(40)
  desk.consult(0)
  assert.equal(spoken.at(-1), 'mood')
  seat(2)
  desk.consult(0)
  assert.equal(spoken.at(-1), 'length')
  seat(1)
  pass(13)
  desk.consult(0)
  seat(0)
  g.lesson = { running: true }
  desk.consult(0)
  assert.equal(spoken.length, 4)
})

test('care cues require actual progress through the final lock, never undo or a repeat', async () => {
  const { desk, spoken, seat, pass, studio } = await appointment()
  pass(5, 1)
  assert.ok(studio.stats[0].knots > 0.1)
  assert.deepEqual(spoken, [])
  pass(5)
  assert.equal(studio.stats[0].knots, 0)
  assert.deepEqual(spoken, ['smooth'])
  studio.travel(-1)
  desk.edited()
  studio.travel(1)
  desk.edited()
  assert.deepEqual(spoken, ['smooth'])
  seat(1)
  pass(15)
  pass(13)
  pass(15, 1)
  assert.ok(studio.stats[0].foam > 0)
  assert.deepEqual(spoken, ['smooth'])
  pass(15)
  assert.equal(studio.stats[0].foam, 0)
  assert.deepEqual(spoken, ['smooth', 'rinsed'])
  pass(13)
  pass(15)
  assert.equal(spoken.length, 2)
})

test('the mirror promises no result and the fourth receipt alone closes the shift', async () => {
  const { desk, spoken, seat, pass, studio } = await appointment()
  desk.reveal()
  desk.paid()
  assert.deepEqual(spoken, [])
  for (let i = 1; i <= 4; i++) {
    seat(2)
    assert.ok(pass(5) > 0)
    assert.ok(studio.finish())
    desk.reveal()
    assert.ok(!spoken.includes('shift'))
    desk.paid()
    desk.paid()
    assert.equal(spoken.includes('shift'), i === 4)
  }
  assert.equal(spoken.filter((id) => id === 'shift').length, 1)
  assert.equal(spoken[0], 'look')
  assert.equal(deskLines.look.text, 'Ready for a look?')
})

test('slow chair frames finish on the invitation clock and a backgrounded turn settles quietly', () => {
  for (const interrupted of [false, true]) {
    const controls = new Float32Array(120)
    const game = new Runtime({ controls })
    const heard = []
    const bills = []
    game.sound = {
      mute() {},
      hushMusic() {},
      verdict: (mood) => heard.push(mood),
    }
    game.desk = {
      clear() {},
      reveal: () => heard.push('look'),
      paid: () => heard.push('paid'),
    }
    game.on((event, bill) => {
      if (event === 'finish') bills.push(bill.total)
    })
    game.twirl({ passed: true, score: 100, total: 107 })
    const { start } = game.turning
    game.spin(start - 9)
    assert.equal(controls[0], 0)
    game.spin(start + 850)
    assert.ok(Math.abs(controls[0] - Math.PI) < 0.001)
    if (interrupted) {
      game.focusAudio(false)
      game.focusAudio(true)
    }
    game.spin(start + 1500)
    assert.deepEqual(heard, ['look'])
    assert.deepEqual(bills, [])
    game.spin(start + 1750)
    assert.equal(game.turning, null)
    assert.equal(controls[0], 0)
    assert.deepEqual(bills, [107])
    assert.deepEqual(heard, interrupted ? ['look'] : ['look', 'wow', 'paid'])
  }
})

test('older radio slots survive and new audio choices round-trip through local saves', async () => {
  const { studio } = await appointment()
  assert.equal(records[studio.prefs.music], 'Apricot Hour')
  const data = JSON.parse(JSON.stringify(studio.record()))
  const restore = (r) => validateBackup({ game: 'Velour', studio: r, photos: [] }, studio.engine.x.module)
  data.prefs.effects = 0.25
  data.prefs.voice = false
  assert.equal(restore(data).prefs.effects, 0.25)
  for (const patch of [{ music: 5 }, { effects: -0.1 }, { effects: 1.1 }, { effects: '0.2' }]) {
    const invalid = structuredClone(data)
    Object.assign(invalid.prefs, patch)
    assert.throws(() => restore(invalid))
  }
  delete data.prefs.effects
  for (let i = 0; i < 4; i++) {
    data.prefs.music = i
    const other = new Studio(await loadEngine(bytes))
    other.open(restore(data))
    assert.deepEqual([other.prefs.music, other.prefs.effects, other.prefs.voice], [i, 1, false])
  }
  const sizes = await Promise.all(
    ['chair', 'desk', 'music/apricot'].map(async (key) => (await stat('public/audio/' + key + '.mp3')).size),
  )
  assert.ok(sizes.reduce((a, b) => a + b) < 1.1 * 1024 * 1024)
})
