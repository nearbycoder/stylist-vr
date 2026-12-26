// Put the same tint brush in either hand, then work the wash drawer with a
// comb still out. All pickups, pot touches and releases go through WebXR.
import assert from 'node:assert/strict'
import { headset, slot, tab } from './xr.mjs'
import { colors } from '../content/catalog.js'

async function play(kind) {
  const t = await headset()
  try {
    await t.enter()
    if (kind === 'hands') await t.use(kind)
    const held = () => t.game((g) => g.hands.held.map((s) => s?.tool ?? null))
    const take = async (side, i) => {
      await t.reach(side, slot(i))
      await t.click(side, kind === 'hands' ? 'trigger' : 'squeeze')
      await t.frames(5)
      await t.reach(side, [side === 'left' ? -0.18 : 0.18, 1.08, -0.24])
    }
    await t.game((g) => g.lesson.go(g.lesson.find('takeTint')))
    await t.frames(6)
    await take('right', 5)
    assert.deepEqual(await held(), [null, 17])
    await take('left', 5)
    assert.deepEqual(await held(), [17, null])
    await t.reach('right', [0.1, 1.1, -0.31], 'tip')
    for (let i = 0; i < 18 && (await t.game((g) => g.lesson.id)) !== 'dip'; i++) await t.frames(4)
    assert.equal(await t.game((g) => g.lesson.id), 'dip')
    await t.frames(23)
    const pot = await t.game((g) => Array.from(g.e.feedback.slice(128, 131)))
    assert.ok(pot[1] > 0.9 && pot[0] > 0, 'the copper pot should follow the free right hand: ' + pot)
    for (let i = 0; i < 3 && (await t.game((g) => g.lesson.id)) === 'dip'; i++) {
      await t.reach('left', pot, 'tip')
      await t.frames(8)
    }
    assert.equal(await t.game((g) => g.hands.held[0]?.color), colors[4].hex)
    await t.frames(14)
    const roots = () =>
      t.game((g) => {
        const style = g.e.save()
        return Array.from({ length: 384 }, (_, i) => style[i * 25 + 2])
      })
    const before = await roots()
    await t.reach('left', [-0.08, 1.415, -0.43], 'tip')
    await t.press('left', 1)
    await t.reach('left', [-0.1, 1.095, -0.415], 'tip', { steps: 18 })
    await t.press('left', 0)
    await t.frames(5)
    const painted = (await roots()).filter((value, i) => value !== before[i]).length
    assert.ok(painted > 0)
    assert.equal(await t.game((g) => g.e.grade().work), painted)
    assert.equal(await t.game((g) => g.hands.held[0]?.color), colors[4].hex)
    await t.reach('left', [-0.23, 1.05, -0.23], 'tip')
    await t.game((g) => {
      g.lesson.finish(true)
      g.next(g.studio.offer(1, 952, 1))
      g.rack.sync(0)
    })
    await t.frames(15)
    if (kind === 'controllers') {
      // A tip pushed into the face used to jump to the far surface, then
      // cut a swath across the back when the blades closed.
      await t.game((g) => {
        g.preference('lowMotion', true)
        g.e.controls[0] = 0
        g.e.controls[9] = 1
      })
      await take('right', 0)
      assert.deepEqual(await held(), [null, 0])
      const [height, depth] = await t.game((g) => [g.e.feedback[1], -g.e.feedback[3]])
      await t.reach('right', [0.018, height, depth - 0.04], 'tip')
      await t.click('right')
      assert.equal(await t.game((g) => g.e.grade().work), 0)
      await t.reach('right', [0.107, height - 0.09, depth + 0.095], 'tip')
      await t.click('right')
      assert.ok((await t.game((g) => g.e.grade().work)) > 0, 'a visible side lock must still cut')
    }
    await take('right', 2)
    assert.deepEqual(await held(), [null, 4])
    await t.reach('left', tab(2, 0.1), 'tip')
    await t.reach('left', tab(2), 'tip')
    await t.frames(8)
    assert.equal(await t.game((g) => g.rack.page), 2)
    await take('left', 1)
    assert.deepEqual(await held(), [13, 4])
    assert.equal(await t.game((g) => g.e.controls[38]), 1)
    await take('left', 1)
    assert.deepEqual(await held(), [null, 4], 'putting shampoo back keeps the comb')
    assert.equal(await t.game((g) => g.e.controls[38]), 0)
    assert.equal(await t.game((g) => g.settings.tool), 4)
    const brushed = await t.game((g) => g.hands.strokes[1].total)
    await t.reach('right', [0.112, 1.36, -0.425], 'tip')
    await t.reach('right', [0.108, 1.16, -0.404], 'tip', { steps: 20 })
    assert.ok((await t.game((g) => g.hands.strokes[1].total)) > brushed, 'the comb still works')
    // The ray uses the right mesh slot even if the last selection was left.
    const models = await t.game((g) => {
      const comb = g.e.geometry[12]
      g.hands.target = 0
      g.choose(0)
      g.hands.target = null
      const scissors = g.e.geometry[51]
      g.preference('handsOn', false)
      const ray = g.e.geometry[12]
      g.choose(17)
      g.preference('handsOn', true)
      g.choose(4)
      return { comb, scissors, ray, returned: g.e.geometry[12] }
    })
    assert.deepEqual(models.ray, models.scissors)
    assert.deepEqual(models.returned, models.comb)
    assert.deepEqual(t.errors, [])
    console.log(kind, 'transferred the tint brush, dipped copper and kept combing after shampoo')
  } catch (error) {
    await t.snap('contact-' + kind + '-failure').catch(() => {})
    throw error
  } finally {
    await t.close()
  }
}
for (const kind of ['controllers', 'hands']) await play(kind)
