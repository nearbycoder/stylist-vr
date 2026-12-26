import assert from 'node:assert/strict'
import { headset, bell, shelf } from './xr.mjs'

// Everything around the haircut: the sign in the dark, a client who answers,
// the radio, and the lights between two guests.
const t = await headset({ title: true })
const stage = () => t.game((g) => g.stage?.phase ?? null)
const waitFor = async (fn, why) => {
  for (let i = 0; i < 50; i++) {
    if (await t.game(fn)) return
    await t.frames(6)
  }
  await t.snap('presence-stuck')
  assert.fail(why)
}
try {
  await t.enter()
  assert.equal(await stage(), 'title')
  await t.frames(80)
  const dark = await t.game((g) => [g.e.controls[97], g.e.controls[98], g.hands.props, g.lesson.running])
  assert.deepEqual(dark, [1, 1, 0, false], 'only the sign and the hands until it is touched')
  await t.snap('presence-title')
  await t.reach('right', [0.02, 1.26, -0.54], 'tip')
  await waitFor((g) => g.stage?.phase === 'rise', 'touching the sign should raise the lights')
  assert.equal(await t.game((g) => g.lesson.id), 'welcome')
  await waitFor((g) => !g.stage, 'the lights should finish rising')
  assert.equal(await t.game((g) => g.e.controls[97]), 0)

  // Odette stands beside the chair, and her own lips move when she talks.
  await waitFor((g) => g.sound.line?.meter && g.e.controls[110] > 0.25, 'Odette should speak for herself')
  assert.equal(await t.game((g) => g.e.controls[111]), 1)
  await t.look(0.7, 0)
  await t.frames(20)
  await t.snap('presence-odette')
  await t.look()
  // The client breathes and looks around, but holds still for a haircut.
  await t.game((g) => g.lesson.finish(true))
  await t.reach('right', [0.26, 1.1, -0.1], 'tip')

  // A voice moves the lips, and the card shows the words.
  await waitFor((g) => !g.sound.line, 'Odette should stop')
  await t.game((g) => {
    window.widest = 0
    const voice = g.sound.voice.bind(g.sound)
    g.sound.voice = (at) => {
      const open = voice(at)
      window.widest = Math.max(window.widest, open)
      return open
    }
    g.guest.say('chat2', { sure: true })
  })
  await waitFor(() => window.widest > 0.3, 'the lips never moved')
  assert.match(await t.game((g) => g.guest.caption.text), /never leave/)
  await waitFor((g) => !g.sound.talk && g.e.controls[94] < 0.02, 'the mouth should close again')

  // Once the lesson is over she goes back to her own station, but never
  // while somebody is looking at her.
  await t.look(0.7, 0)
  await t.frames(10)
  assert.equal(await t.game((g) => g.company.place), 1)
  await t.look(-1.2, 0)
  await waitFor((g) => g.company.place === 2, 'Odette should return to her station')
  await t.look()

  // A tug on a knot is felt.
  const flinch = await t.game((g) => {
    g.guest.after = 0
    // Slow bristles ease a knot out. Only a fast pull is felt.
    const slow = g.tugs(5, 0.8, 0.002, 0.0111)
    const held = g.tugs(5, 0.8, 0.02, 0.0111, true)
    const fast = g.tugs(5, 0.8, 0.02, 0.0111)
    g.guest.event('stroke', { tool: 5, hand: 1, tug: slow || held })
    const calm = g.e.controls[95]
    g.guest.event('stroke', { tool: 5, hand: 1, tug: fast })
    return [g.e.controls[95], g.guest.queue?.id, calm, g.studio.manner.tugs]
  })
  assert.equal(flinch[0], 1)
  assert.match(flinch[1], /^knot/)
  assert.deepEqual(flinch.slice(2), [0, 1])

  await waitFor((g) => g.sound.playing?.key === 'music/apricot', 'the salon groove should be playing')
  await t.game((g) => g.preference('music', 1))
  await waitFor((g) => g.sound.playing?.key === 'music/evening', 'an existing selection should still play')
  // One tap on the radio changes the record.
  const record = await t.game((g) => g.prefs.music)
  await t.reach('left', shelf(-0.208, 0.05, 0.1), 'tip')
  await t.reach('left', shelf(-0.208, 0.05, 0.01), 'tip')
  await t.frames(6)
  assert.equal(await t.game((g) => g.prefs.music), (record + 1) % 5)
  await waitFor((g) => g.sound.playing?.key === 'music/bossa', 'the next record should start')
  await t.reach('left', [-0.2, 1.25, -0.15], 'tip')

  // Nobody changes places while the lights are up.
  await t.game((g) => {
    g.next(g.studio.offer(1, 1, 0, 0))
    g.studio.whole({ tool: 5 })
    g.finish()
    window.widest = 0
  })
  // The mirror: the visit is settled at the bell, and told after the turn.
  assert.deepEqual(await t.game((g) => [g.reveal.on, !!g.booked, g.reveal.told]), [true, true, false])
  assert.deepEqual(await t.game((g) => [g.hands.board.prompt, g.desk.caption?.text, !!g.sound.talk]), [
    true,
    'Ready for a look?',
    false,
  ])
  await waitFor((g) => g.reveal.t > 2.4, 'the chair should turn')
  const facing = await t.game((g) => [Math.cos(g.e.controls[0]), g.e.controls[100], g.hands.board.visible])
  assert(facing[0] < -0.99 && facing[1] > 0.95 && !facing[2], 'the client should face the mirror ' + facing)
  await t.snap('presence-mirror')
  await t.reach('left', bell, 'tip')
  assert.equal(await t.game((g) => !!g.booked), true, 'the bell waits for the mirror')
  await t.reach('left', [-0.2, 1.25, -0.15], 'tip')
  for (let i = 0; i < 24 && (await t.game((g) => g.reveal.on)); i++) await t.frames(50)
  const after = await t.game((g) => [
    g.reveal.on,
    g.reveal.told,
    Math.cos(g.e.controls[0]) > 0.98,
    g.e.controls[100],
  ])
  assert.deepEqual(after, [false, true, true, 0])
  assert(await t.game(() => window.widest > 0.2), 'the client should say what they think')
  await t.snap('presence-verdict')
  const seed = await t.game((g) => g.visit.seed)
  await t.reach(
    'left',
    bell.map((x, i) => x + (i === 2 ? 0.1 : 0)),
    'tip',
  )
  await t.reach('left', bell, 'tip')
  const [phase, still] = await t.game((g) => [g.stage?.phase, g.visit.seed])
  assert(phase === 'fall' ? still === seed : phase === 'rise', 'the lights go down first ' + phase)
  await waitFor((g) => g.stage?.phase === 'rise' && !g.booked, 'the next client should be seated in the dark')
  await waitFor((g) => !g.stage, 'the lights should come back')
  assert.notEqual(await t.game((g) => g.visit.seed), seed)

  // A second visit to the headset skips the sign.
  await t.page.evaluate(() => headset.activeSession.end())
  await t.page.waitForFunction(() => !document.getElementById('view').game.xr)
  assert.equal(await t.game((g) => g.sound.record), null, 'the radio stays in the salon')
  await t.page.locator('button[data-action="xr"]').first().click()
  await t.page.waitForFunction(() => Boolean(headset.activeSession))
  await t.frames(6)
  assert.equal(await stage(), 'rise')
  assert.deepEqual(t.errors, [])
  console.log('ok: arrival, voice, radio and curtain')
} finally {
  await t.close()
}
