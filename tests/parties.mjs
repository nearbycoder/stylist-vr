import assert from 'node:assert/strict'
import { browser, action, state } from './browser.mjs'
import { occasions } from '../content/events.js'
import { instructions } from '../content/techniques.js'

for (const mobile of [false, true]) {
  const b = await browser(mobile ? { width: 390, height: 844, mobile: true, pixels: 1 } : { pixels: 1 })
  const { goto, page, snap } = b
  const click = async (key) => {
    const dialog = page.locator('dialog[open]')
    const button = action((await dialog.count()) ? dialog : page, key)
    if (mobile) await button.tap({ timeout: 4000 })
    else await button.click({ timeout: 4000 })
  }
  const mode = mobile ? 5 : 4,
    event = mobile ? 4 : 0,
    tag = mobile ? 'show' : 'wedding'
  const slot = async () => (await state(page)).slots[mode]
  try {
    await goto('play.html?mode=' + mode)
    assert.equal((await slot()).visit.party.id, event)
    await click('appointments')
    assert.equal(await page.locator('.call-sheet .party-row').count(), 3)
    await snap(tag + '-book')
    await click('invite ' + event)
    const { seed, cast } = (await slot()).visit.party
    for (let guest = 0; guest < 3; guest++) {
      if (guest === 1) {
        await goto('play.html?mode=' + mode)
        await click('appointments')
        await click('take 0')
        await page.waitForSelector('.sheet-confirm')
        await click('close')
      }
      const v = (await slot()).visit
      assert.equal(v.party.seed, seed)
      assert.deepEqual(v.party.cast, cast)
      assert.equal(v.client, cast[guest])
      assert.equal(v.recipe, occasions[event].looks[guest])
      if (guest === 0) await snap(tag + '-first')
      for (const { task } of instructions(v)) {
        if (mobile) await click('brief')
        await click('prepare ' + task)
        await click('section')
      }
      await click('finish')
      await page.waitForSelector('.sheet-receipt .scorecard', { timeout: 4000 })
      assert.ok((await slot()).receipt.score >= 94)
      await snap(tag + '-look' + guest)
      if (guest === 2) {
        assert.match(await page.locator('.scorecard').innerText(), /Event won/)
      }
      await click('next')
    }
    assert.equal((await state(page)).shows[event].wins, 1)
    await click('take 0')
    await click('group Finish')
    await click('accessories')
    await snap(tag + '-prize')
    const prize = mode === 4 ? 6 : 7
    assert.equal(await action(page, 'wear ' + (13 - prize)).isDisabled(), true)
    await click('wear ' + prize)
    await click('close')
    await page.waitForFunction(
      ([mode, prize]) => JSON.parse(localStorage.getItem('velour/studio-v2')).slots[mode].accessory === prize,
      [mode, prize],
    )
    await snap(tag + '-award')
    assert.deepEqual(b.errors, [])
    console.log(
      occasions[event].name,
      'three looks, mid-party reload, change warning and wearable prize passed',
    )
  } catch (error) {
    await snap(tag + '-failure')
    console.error(b.errors.slice(0, 3))
    throw error
  } finally {
    await b.close()
  }
}
