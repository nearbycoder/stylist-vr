import assert from 'node:assert/strict'
import { headset, bell } from './xr.mjs'

// Let the running reveal reach each beat naturally. Holding it there for
// inspection makes assertions independent of a fast (or busy) test machine.
const t = await headset()
const until = async (at) => {
  await t.game((g, at) => (g.stopAt = at), at)
  await t.page.waitForFunction(
    () => {
      const g = document.getElementById('view').game
      return g.reveal.t >= g.stopAt - 0.001 || !g.reveal.on
    },
    null,
    { timeout: 45000 },
  )
  await t.frames(5)
}
try {
  await t.enter()
  await t.game((g) => {
    g.lesson.finish(true)
    g.preference('lowMotion', true)
    const update = g.reveal.update.bind(g.reveal)
    g.reveal.update = function (dt) {
      if (this.on && this.t < g.stopAt) update(Math.min(dt, (g.stopAt - this.t) / this.rate()))
    }
  })
  // An expired competition can end with the basin and menu out. It must
  // present the actual unfinished style, without props in front of it.
  for (const hands of [false, true]) {
    await t.game((g, hands) => {
      g.preference('handsOn', hands)
      g.switchMode(9)
      g.next(g.studio.offer(9, 30, 1, 0))
      g.stopAt = 3
      g.choose(13)
      g.studio.whole(g.settings)
      if (!g.panelOpen) g.togglePanel()
      g.e.tick(g.visit.limit)
    }, hands)
    await t.frames(8)
    const expired = await t.game((g) => ({
      paid: g.booked,
      active: g.reveal.on,
      basin: g.e.controls[38],
      panel: g.panelOpen,
      held: g.hands.held.some(Boolean),
      foam: g.studio.stats[0].foam,
    }))
    assert.ok(expired.paid && expired.foam > 0, 'finishing must not grant a free rinse')
    assert.equal(expired.active, hands)
    assert.equal(expired.basin, 0)
    assert.equal(expired.held, false)
    assert.equal(expired.panel, !hands)
    if (hands) await t.game((g) => g.reveal.cancel())
  }
  console.log('timed finish stows the basin in both control modes and preserves unrinsed product')
  for (const [input, left, lift, mirror, client] of [
    ['controllers', false, 0.5, true, 1],
    ['hands', true, -0.35, true, 3],
    ['controllers', true, 0, false, 5],
  ]) {
    await t.use(input)
    await t.game(
      (g, { left, lift, mirror, client }) => {
        g.preference('hand', +left)
        g.preference('stature', lift)
        g.preference('mirror', mirror)
        g.switchMode(3)
        g.next(g.studio.offer(3, 80 + client, client, 0))
        g.stopAt = 3
      },
      { left, lift, mirror, client },
    )
    await t.frames(10)
    const side = left ? 'right' : 'left'
    const target = bell.map((x, i) => (i === 0 && left ? -x : i === 1 ? x + lift : x))
    await t.reach(side, [target[0], target[1], target[2] + 0.15], 'tip')
    await t.game((g) => {
      for (const tool of [13, 16]) {
        g.choose(tool)
        g.section()
      }
    })
    await t.frames(5)
    assert.ok(await t.game((g) => g.studio.stats[0].mask > 0 && g.e.fibers[80] > 0))
    await t.game((g) => {
      for (const tool of [15, 6]) {
        g.choose(tool)
        g.section()
      }
      for (let i = 0; i < 3; i++) {
        g.prepare()
        g.section()
      }
      g.wear(1)
      g.hands.empty()
      g.inspect()
      g.chair(0, 0.18, 0.43)
    })
    await t.frames(8)
    await t.reach(side, target, 'tip')
    await t.frames(6)
    assert.ok(await t.game((g) => g.reveal.on), input + ' failed to ring')
    await t.reach(side, [target[0], target[1], target[2] + 0.15], 'tip')
    await until(3)
    const view = await t.game((g) => {
      const c = g.e.controls,
        stats = g.studio.stats[0]
      const f = g.e.fibers
      let residue = 0
      for (let i = 0; i < 384 * 84; i += 84) residue += f[i + 80] + Math.abs(f[i + 82])
      return {
        score: g.studio.receipt.score,
        eye: g.reveal.eye,
        height: c[1],
        yaw: c[0],
        pitch: c[2],
        mirror: c[10],
        inspect: c[46],
        basin: c[38],
        wet: stats.wet,
        foam: stats.foam,
        residue,
        shown: g.reveal.told,
        prints: g.reveal.pair.length,
      }
    })
    assert.equal(view.score, 100)
    assert.equal(view.shown, false)
    assert.equal(view.prints, 2)
    assert.equal(view.mirror, +mirror)
    assert.equal(view.inspect + view.basin + view.foam + view.wet + view.residue, 0)
    assert.ok(Math.abs(view.pitch) < 0.01, 'look forward after tilting the chair')
    if (mirror) {
      assert.ok(Math.cos(view.yaw) < -0.99)
      // The ray to the reflected chin passes over the crown at the chair.
      assert.ok(
        view.height + 0.19 < view.eye + (0.98 - view.eye) * (0.86 / 1.72),
        'chair obscured the mirror',
      )
    } else assert.ok(Math.cos(view.yaw) > 0.65, 'present the look to the stylist while the glass is covered')
    await until(7)
    const result = await t.game((g) => ({
      told: g.reveal.told,
      height: g.e.controls[1],
      distance: g.e.controls[3],
      bill: g.hands.board.bill,
      bad: g.e.renderer.gl.getError(),
    }))
    assert.ok(result.told && result.bill.comment)
    assert.equal(result.bill.score, 100)
    assert.equal(result.bad, 0)
    assert.ok(result.height + 0.19 < view.eye + 0.18 * result.distance, 'receipt below the crown')
    await until(15)
    assert.ok(await t.game((g) => g.booked && !g.reveal.on && !g.studio.finish()))
    console.log(
      input,
      left ? 'left' : 'right',
      'eye',
      view.eye.toFixed(2),
      'mirror',
      mirror,
      'clean reveal and receipt passed',
    )
  }
  assert.deepEqual(t.errors, [])
} catch (error) {
  await t.snap('reveal-failure').catch(() => {})
  throw error
} finally {
  await t.close()
}
