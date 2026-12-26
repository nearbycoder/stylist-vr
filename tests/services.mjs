import assert from 'node:assert/strict'
import { action, browser, state } from './browser.mjs'
import { headset, slot, card, bell } from './xr.mjs'
import { colors } from '../content/catalog.js'
import { SHIFT_BONUS } from '../content/reactions.js'

// Pick repeatable bookings. All services, tools, payments and reloads use
// the shipped game, including the phone's compact brief.
async function shift(mobile) {
  const b = await browser(mobile ? { width: 390, height: 844, mobile: true, pixels: 1 } : { pixels: 1 })
  const { page } = b
  const tag = mobile ? 'touch' : 'mouse'
  const game = (fn, arg) =>
    page.evaluate(
      ([src, arg]) => (0, eval)('(' + src + ')')(document.getElementById('view').game, arg),
      [fn.toString(), arg],
    )
  const click = async (key) => {
    const dialog = page.locator('dialog[open]')
    const el = action((await dialog.count()) ? dialog : page, key)
    if (mobile) await el.tap({ timeout: 5000 })
    else await el.click({ timeout: 5000 })
  }
  const book = async (seed, client, recipe) =>
    game((g, args) => g.next(g.studio.offer(0, ...args)), [seed, client, recipe])
  const prepare = async (key, tool) => {
    if (mobile) await click('brief')
    await click(key)
    assert.equal(await game((g) => g.settings.tool), tool)
  }
  const section = async (key, tool) => {
    await prepare(key, tool)
    await click('section')
  }
  const reload = async () => {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#loading[hidden]', { state: 'attached' })
  }
  let balance = 160,
    tips = 0
  const pay = async (i, bonus) => {
    await click('finish')
    await page.waitForSelector('.sheet-receipt .payout')
    const data = await state(page),
      r = data.slots[0].receipt
    assert.equal(r.passed, true)
    assert.equal(r.bonus, bonus)
    assert.equal(r.house, i === 4 ? SHIFT_BONUS : undefined)
    assert.equal(data.ledger[1], (balance += r.total))
    assert.equal(data.shift.served, i)
    const caption = await page.locator('.sheet-receipt #desk-caption').textContent()
    assert.equal(caption.includes("Four clients. That's a full shift."), i === 4)
    assert.equal(data.shift.tips, (tips += r.tip))
    await click('close')
  }
  try {
    await b.goto()
    await game((g) => g.preference('lowMotion', true))
    await book(30, 1, 1)
    await section('prepare 0', 13)
    await b.snap('service-' + tag + '-rinse')
    await section('care', 15)
    await section('care', 6)
    await section('prepare 1', 5)
    await pay(1, 12)

    await book(30, 3, 40)
    await click('group Cut')
    await prepare('prepare 0', 0)
    assert.match(await page.locator('#toast').textContent(), /color|cut/i)
    await click('options')
    await page.locator('dialog[open] input[data-range=length]').fill('65')
    await click('close')
    await click('section')
    // Advance the active appointment beyond the train instead of waiting
    // over three minutes. Closing the tab must preserve the missed wish.
    await game((g) => {
      g.studio.elapse(196)
      g.persist()
    })
    await reload()
    if (mobile) await click('brief')
    assert.match(await page.locator('.wish:visible').first().innerText(), /Missed/)
    await b.snap('service-' + tag + '-mood')
    if (mobile) await click('close')
    await pay(2, undefined)

    await book(32, 0, 2)
    await section('prepare 0', 0)
    await section('prepare 1', 9)
    await click('group Finish')
    await click('accessories')
    await click('wear 1')
    await click('close')
    await pay(3, 16)
    await book(30, 0, 0)
    await section('prepare 0', 5)
    await section('prepare 1', 17)
    await section('prepare 2', 8)
    await pay(4, 12)
    await reload()
    const data = await state(page)
    assert.equal(data.ledger[1], balance)
    assert.equal(data.shift.tips, tips)
    assert.equal(data.history.length, 4)
    assert.deepEqual(b.errors, [])
    console.log(tag, 'four clients, one missed train, tips', tips, 'ending balance', balance)
  } catch (err) {
    await b.snap('service-' + tag + '-failure').catch(() => {})
    throw err
  } finally {
    await b.close()
  }
}

async function atChair() {
  const t = await headset()
  try {
    await t.enter()
    const touch = async (pt) => {
      await t.reach(
        'left',
        pt.map((x, i) => x + (i === 2 ? 0.1 : 0)),
        'tip',
      )
      await t.reach('left', pt, 'tip')
      await t.frames(5)
    }
    await t.game((g) => {
      g.lesson.finish(true)
      g.preference('lowMotion', true)
      g.next(g.studio.offer(0, 30, 1, 1))
      g.prepare(0)
      g.section()
      g.hands.empty()
    })
    await t.frames(14)
    await t.reach('right', slot(3))
    await t.click('right', 'squeeze')
    await t.frames(10)
    await t.reach('right', [0.119, 1.48, -0.44], 'tip')
    await t.press('right', 1)
    for (let j = 0; j < 6; j++)
      await t.reach('right', [0.084, 1.46 - j * 0.008, -0.452 - j * 0.018], 'tip', { steps: 4 })
    await t.press('right', 0)
    await t.reach('right', [0.25, 1.13, -0.23], 'tip')
    await t.frames(20)
    const partial = await t.game((g) => ({
      foam: g.studio.stats[0].foam,
      next: g.suggestion?.tool,
      cue: g.hands.card.keys.at(-1).label,
      board: g.hands.board.message,
    }))
    assert.ok(partial.foam > 0.01 && partial.foam < 0.95)
    assert.equal(partial.next, 15)
    assert.match(partial.cue, /Rinse lather from/)
    assert.equal(partial.cue, partial.board)
    await t.game((g) => g.hands.stow(1))
    const cue = await t.game((g) => {
      const k = g.hands.card.keys.at(-1)
      return (k.y + k.h / 2) / 900
    })
    await touch(card(0.45, cue))
    assert.equal(await t.game((g) => g.hands.focus?.arg), 3)
    await touch(bell)
    assert.match(await t.game((g) => g.hands.board.message), /Rinse.*Ring once more/)
    await t.reach('left', [-0.23, 1.12, -0.23], 'tip')
    await t.game((g) => {
      g.next(g.studio.offer(0, 30, 3, 40))
      g.choose(5)
      g.section()
      g.hands.empty()
    })
    await t.frames(5)
    const fresh = await t.game((g) => ({
      last: g.hands.last,
      armed: g.hands.sure,
      shade: g.hands.fit(17).color,
      portrait: g.portrait,
    }))
    assert.deepEqual(fresh, { last: [null, null], armed: 0, shade: colors[4].hex, portrait: null })
    await touch(card(0.45, 0.414))
    assert.match(await t.game((g) => g.hands.board.message), /shape or a bolder color/)
    assert.equal(await t.game((g) => g.hands.focus), null)
    await touch(bell)
    assert.equal(await t.game((g) => g.booked), false)
    await t.reach('left', [-0.23, 1.12, -0.23], 'tip')
    await t.game((g) => {
      g.next(g.studio.offer(0, 70, 0, 0))
      for (let i = 0; i < 3; i++) {
        g.prepare()
        g.section()
      }
      g.choose(13)
      g.section()
      g.choose(15)
      g.changeTool({ zone: 0 })
      g.section()
      g.hands.empty()
    })
    await t.frames(10)
    assert.ok(await t.game((g) => g.studio.grade.tasks.every((x) => x > 0.985) && !g.hands.complete))
    const remaining = await t.game((g) => {
      const k = g.hands.card.keys.at(-1)
      return (k.y + k.h / 2) / 900
    })
    await touch(card(0.45, remaining))
    await t.reach('right', slot(3))
    await t.click('right', 'squeeze')
    assert.deepEqual(await t.game((g) => [g.hands.held[1]?.tool, g.hands.held[1]?.zone]), [15, -1])
    await t.reach('right', [0.25, 1.13, -0.23], 'tip')
    await touch(bell)
    assert.equal(await t.game((g) => g.booked), false)
    assert.match(await t.game((g) => g.hands.board.message), /Rinse lather from/)
    await t.reach('left', [-0.23, 1.12, -0.23], 'tip')
    await touch(bell)
    assert.ok(await t.game((g) => g.booked && !g.studio.receipt.passed))
    assert.deepEqual(t.errors, [])
    console.log('stereo partial rinse, card cue, fresh bell and optional early reveal passed')
  } catch (error) {
    await t.snap('service-xr-failure').catch(() => {})
    throw error
  } finally {
    await t.close()
  }
}
for (const mobile of [false, true]) await shift(mobile)
await atChair()
