import assert from 'node:assert/strict'
import { headset, slot, tab, bell, board, card, camera } from './xr.mjs'

// A whole first appointment, worked with the hands alone: once with
// controllers and once with tracked hands.
const kinds = process.argv.slice(2)
const BOTH = ['controllers', 'hands']

async function play(kind, part) {
  const t = await headset(process.env.LARGE ? { width: 1600, height: 800, pixels: 1 } : {})
  const bare = kind === 'hands'
  const step = () => t.game((g) => g.lesson.id)
  const look = (name) => t.snap('hands-' + kind + '-' + name)
  const until = async (id, why) => {
    for (let i = 0; i < 40; i++) {
      if ((await step()) === id) return
      await t.frames(6)
    }
    await look('stuck')
    const now = await t.game((g) => ({
      step: g.lesson.id,
      amount: g.lesson.amount,
      held: g.hands.held.map((x) => x?.tool),
      focus: [g.e.feedback[93], g.e.feedback[125]],
      away: g.e.feedback[145],
    }))
    assert.fail(
      kind + ' ' + part + ': ' + (why || 'expected the lesson to reach ' + id) + ' ' + JSON.stringify(now),
    )
  }
  const touch = async (side, at) => {
    await t.reach(
      side,
      at.map((x, i) => x + (i === 2 ? 0.1 : 0)),
      'tip',
    )
    await t.reach(side, at, 'tip')
    await t.frames(4)
  }
  const grab = bare ? 'trigger' : 'squeeze'
  const take = async (i) => {
    await t.reach('right', slot(i))
    await t.click('right', grab)
    await t.frames(4)
  }
  const held = () => t.game((g) => g.hands.held.map((x) => x?.tool ?? null))
  // Draw whatever the hand holds down one side of the hair.
  const sweep = async (side, x, n, part) => {
    for (let i = 0; i <= n; i++) await t.reach(side, [x, 1.42 - (0.44 * i) / n, -0.39], part, { steps: 4 })
  }
  // The colour, the reveal and the portrait stand alone, so they run beside
  // the first half.
  const second = async () => {
    await t.game((g) => g.lesson.go(g.lesson.find('card')))
    await t.frames(10)
    const line = await t.game((g) => g.visit.tasks.findIndex((x) => x.kind === 2))
    await touch('left', card(0.45, (340 + line * 118 + 40) / 900))
    await look('card')
    await until('takeTint')
    await t.reach('left', [-0.14, 1.08, -0.3], 'tip')

    await take(5)
    await until('dip')
    await t.frames(20)
    await look('palette')
    for (let i = 0; i < 3 && (await step()) === 'dip'; i++) {
      const pot = await t.game((g) => Array.from(g.e.feedback.slice(128, 131)))
      await t.reach('right', pot, 'tip')
      await t.frames(6)
    }
    await until('paint')
    await t.press('right', 1)
    for (let i = 0; i < 12 && (await step()) === 'paint'; i++)
      await sweep('right', 0.02 + 0.018 * (i % 7), 5, 'tip')
    await look('paint')
    await t.press('right', 0)
    await until('reveal')

    // Odette finishes what is left before the bell is answered.
    for (let i = 0; i < 60 && (await t.game((g) => g.lesson.helping)) < 99; i++) await t.frames(20)
    await look('reveal')
    await t.reach('left', [-0.2, 1.2, -0.2], 'tip')
    await touch('left', bell)
    await t.press('right', 1)
    for (let i = 0; i < 30 && (await step()) === 'reveal'; i++) await t.frames(30)
    await t.press('right', 0)
    await until('photo')

    await t.reach('left', camera)
    await t.click('left', grab)
    assert.equal((await held())[0], 24, 'the camera is held like any instrument')
    await t.reach('left', [-0.05, 1.3, -0.25])
    await t.click('left')
    await until('ready')
    await t.game((g) => g.hands.empty())
    await t.reach('left', [-0.2, 1.2, -0.2], 'tip')
    await touch('left', bell)
    await t.frames(30)
    assert.equal(await t.game((g) => g.lesson.running), false)
    assert.equal(await t.game((g) => g.prefs.lesson), 99)
    await look('done')

    // From here on the salon belongs to the player: another drawer, by hand.
    await t.reach('right', tab(1, 0.1), 'tip')
    await t.reach('right', tab(1), 'tip')
    await t.frames(8)
    assert.equal(await t.game((g) => g.rack.page), 1)
    // The menu opens from the wrist and is worked with a fingertip or a ray.
    await t.raise('left')
    await touch('right', await t.slate(0.8, 0.8))
    await t.frames(8)
    assert.equal(await t.game((g) => g.panelOpen), true)
    await t.game((g) => g.togglePanel())

    // The bell asks once, then finishes. A third ring seats the next client.
    await t.move('left', [-0.25, 1.2, -0.15], { turn: [0, 0, 0, 1] })
    await t.game((g) => g.next(g.studio.offer(1, 1, 0, 0)))
    await t.frames(10)
    const guest = await t.game((g) => (g.studio.whole({ tool: 5 }), (g.hands.sure = 0), g.visit.seed))
    for (const booked of [false, true]) {
      await touch('left', bell)
      assert.equal(await t.game((g) => !!g.booked), booked)
      await t.reach('left', [-0.2, 1.2, -0.2], 'tip')
      await t.frames(30)
    }
    for (let i = 0; i < 24 && (await t.game((g) => g.reveal.on)); i++) await t.frames(50)
    await look('receipt')
    await touch('left', bell)
    // The lights go down before anyone changes places.
    await t.frames(80)
    assert.notEqual(await t.game((g) => g.visit.seed), guest)
    assert.deepEqual(t.errors, [])
    console.log('ok: colour and reveal with ' + kind)
  }
  try {
    await t.enter()
    if (bare) await t.use('hands')
    if (part === 2) {
      await second()
      return
    }
    assert.equal(await step(), 'welcome')
    await touch('left', bell)
    await until('fit')
    await t.reach('left', [-0.25, 1.1, -0.2], 'tip')

    // The board measures the player: taller, longer arms, and back again.
    const button = async (u) => {
      await t.point('right', board(u, 0.873))
      await t.click('right')
    }
    const eye = await t.game((g) => g.e.controls[1])
    await button(0.303)
    await button(0.64)
    await t.frames(6)
    const fit = await t.game((g) => [g.prefs.stature, g.prefs.arm, g.e.controls[1]])
    assert.deepEqual(fit.slice(0, 2), [0.05, 0.04])
    assert(
      Math.abs(fit[2] - eye - 0.05) < 0.01,
      'the chair should follow the player’s height ' + fit + ' ' + eye,
    )
    await look('fit')
    await button(0.082)
    await button(0.418)
    assert.deepEqual(await t.game((g) => [g.prefs.stature, g.prefs.arm]), [0, 0])
    await button(0.842)
    await until('touch')

    for (let i = 0; i < 24 && (await step()) === 'touch'; i++)
      await t.reach('right', [0.12 + 0.02 * (i % 2), 1.38 - 0.02 * (i % 12), -0.4], 'tip', { steps: 4 })
    await look('touch')
    await until('turn')

    for (let i = 0; i < 4 && (await step()) === 'turn'; i++) {
      await t.reach('right', [0.24, 1.08, -0.42])
      await t.press('right', 1, grab)
      if (!i) await look('turn')
      await t.reach('right', [0.1, 1.08, -0.1])
      await t.press('right', 0, grab)
    }
    // Only a controller has a stick to walk with.
    await until(bare ? 'takeBrush' : 'walk')
    if (!bare) {
      await t.stick('left', 1, 0)
      await t.frames(70)
      await t.stick('left', 0, 0)
      await t.frames(20)
      await look('walk')
      await until('takeBrush')
      assert.equal(await t.game((g) => g.e.feedback[145]), 1, 'the salon is wide enough to walk away')
      await t.game((g) => g.recenter())
      await t.frames(60)
    }
    await t.game((g) => g.resetChair())
    await t.frames(20)

    await take(1)
    await until('brush')
    assert.deepEqual(await held(), [null, 5])
    await sweep('right', 0.1, 8, 'tip')
    await look('brush')
    for (let i = 0; i < 4 && (await step()) === 'brush'; i++) await sweep('right', 0.09 + 0.01 * i, 8, 'tip')
    await until('lift')

    await t.reach('left', [-0.12, 1.2, -0.4])
    await t.press('left', 1)
    await t.reach('left', [-0.2, 1.24, -0.3])
    await look('lift')
    await until('takeScissors')
    await t.press('left', 0)

    await take(0)
    await until('cut')
    await t.reach('right', [0.11, 1.02, -0.4], 'tip')
    await look('scissors')
    for (let i = 0; i < 6 && (await step()) === 'cut'; i++) {
      await t.reach('right', [0.09 + 0.01 * i, 1.04 - 0.01 * i, -0.4], 'tip')
      await t.click('right')
      await t.frames(20)
    }
    await until('undo')
    const before = await t.game((g) => g.studio.undo.length)
    assert(before > 0)

    await t.raise('left')
    await look('slate')
    await touch('right', await t.slate(0.18, 0.47))
    await until('card')
    assert.equal(await t.game((g) => g.studio.undo.length), before - 1)
    await t.move('left', [-0.25, 1.05, -0.15], { turn: [0, 0, 0, 1] })

    assert.deepEqual(t.errors, [])
    console.log('ok: first steps with ' + kind)
  } finally {
    await t.close()
  }
}

const results = await Promise.allSettled(
  (kinds.length ? kinds : BOTH).flatMap((k) => [play(k, 1), play(k, 2)]),
)
for (const r of results) if (r.status === 'rejected') console.error(r.reason)
if (results.some((r) => r.status === 'rejected')) process.exit(1)
