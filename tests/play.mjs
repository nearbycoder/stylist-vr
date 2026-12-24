import assert from 'node:assert/strict'
import { decodeStyle } from '../src/host/studio.js'
import { browser, action, state, frame } from './browser.mjs'

async function play(mobile) {
  const b = await browser(mobile ? { width: 390, height: 844, mobile: true, pixels: 1 } : { pixels: 1 })
  const { page, goto, snap, errors } = b
  const key = (k) => action(page, k)
  const click = async (k) => {
    const dialog = page.locator('dialog[open]')
    const el = (await dialog.count()) ? action(dialog, k) : key(k)
    if (mobile) await el.tap()
    else await el.click()
  }
  const tag = mobile ? 'phone' : 'desktop'
  const waitForSave = async (mode, work = 0) =>
    page.waitForFunction(
      ({ mode, work }) => {
        const data = JSON.parse(localStorage.getItem('velour/studio-v2'))
        return data?.mode === mode && data.slots[mode]?.grade.work >= work
      },
      { mode, work },
    )
  try {
    await goto()
    await snap(tag + '-arrival')
    const first = await state(page)
    assert.equal(first.mode, 0)
    assert.equal(first.slots[0].visit.client, 0)
    assert.equal(first.ledger[1], 160)
    console.log(tag, 'ready')
    assert.equal(first.prefs.ambience, 0)
    const recording = page.waitForResponse(
      (r) => r.ok() && new URL(r.url()).pathname.endsWith('/audio/rain.mp3'),
    )
    await click('preferences')
    await click('set ambience 1')
    await recording
    await click('close')
    if (mobile) await click('brief')
    await click('reference')
    const preview = () => page.locator('.view-finder img').first().getAttribute('src')
    const frontal = await preview()
    await click('viewAngle 2')
    const rear = await preview()
    assert.notEqual(rear, frontal)
    await click('referenceCompare')
    assert.equal(await page.locator('.reference .compare input').count(), 1)
    await click('viewAngle 4')
    assert.notEqual(await preview(), rear)
    await snap(tag + '-reference')
    await click('close')
    assert.equal((await state(page)).slots[0].hair, first.slots[0].hair)
    await click('guide')
    await click('journal')
    assert.equal(await page.locator('.sheet-journal [data-action^="rehearse "]').count(), 24)
    await snap(tag + '-journal')
    await click('rehearse 5')
    await frame(page)
    assert.match(await page.locator('#tip').innerText(), /stroke down/)
    await snap(tag + '-coaching')
    if (mobile) {
      // A stationary tap is enough for a small initial dose, but a
      // technique mark needs travel from the real pointer samples.
      const touch = await page.context().newCDPSession(page)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 239, y: 306 }] })
      for (let y = 312; y < 423; y += 10)
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 239, y }] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await touch.detach()
    } else {
      await page.mouse.move(833, 249)
      await page.mouse.down()
      await page.mouse.move(814, 419, { steps: 5 })
      await page.mouse.up()
    }
    await waitForSave(0, 1)
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('velour/studio-v2')).handwork?.[5] === 1,
      null,
      { timeout: 3500 },
    )
    await click('guide')
    await click('journal')
    assert.match(await key('rehearse 5').innerText(), /1 pass/)
    await click('guide')
    await click('coach')
    const worked = (await state(page)).slots[0].grade.work
    const style = decodeStyle((await state(page)).slots[0].hair)
    const brushed = style.filter((v, i) => i % 25 === 15 && i < 384 * 25 && v < 0.001).length
    assert.ok(brushed > 0 && brushed < 384)
    console.log(tag, 'physical brush stroke', brushed)
    await click('inspect')
    await page.waitForFunction(() => document.querySelector('#tip')?.textContent.includes('locks left'))
    if (mobile)
      await page.waitForFunction(() =>
        document.querySelector('#mini .two small')?.textContent.includes('locks left'),
      )
    await snap(tag + '-inspect')
    assert.equal(await key('inspect').getAttribute('aria-pressed'), 'true')
    if (mobile) await click('inspect')
    else await page.keyboard.press('i')
    assert.equal(await key('inspect').getAttribute('aria-pressed'), 'false')
    assert.deepEqual(decodeStyle((await state(page)).slots[0].hair), style)
    await click('appointments')
    await click('restoreLook')
    await click('confirmRestore')
    const restored = (await state(page)).slots[0]
    assert.equal(restored.grade.work, 0)
    assert.equal(restored.hair, first.slots[0].hair)
    assert.deepEqual(restored.visit, first.slots[0].visit)
    await click('undo')
    await waitForSave(0, worked)
    assert.deepEqual(decodeStyle((await state(page)).slots[0].hair), style)
    await click('undo')
    if (!mobile) await click('prepare 0')
    await click('section')
    if (mobile) {
      await click('brief')
      await click('prepare 1')
    } else await click('prepare 1')
    await click('section')
    if (mobile) {
      await click('brief')
      await click('prepare 2')
    } else await click('prepare 2')
    await click('section')
    await waitForSave(0, 1152)
    const dressed = (await state(page)).slots[0]
    assert.equal(dressed.grade.score, 100)
    assert.notEqual(first.slots[0].hair, dressed.hair)
    await snap(tag + '-styled')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForSave(0, 1152)
    await page.waitForSelector('#loading[hidden]', { state: 'attached' })
    const returned = await state(page)
    assert.deepEqual(returned.handwork, { 5: 1 })
    assert.equal(returned.prefs.ambience, 1, 'Rain should stay selected after reload')
    const cooled = decodeStyle(returned.slots[0].hair),
      hot = decodeStyle(dressed.hair)
    // The last pagehide persists heat that has dissipated since the previous autosave.
    assert.ok(cooled.every((n, i) => (i % 25 === 16 ? n <= hot[i] : n === hot[i])))
    await click('finish')
    await page.waitForSelector('.sheet-receipt .payout')
    assert.equal((await state(page)).ledger[1], 267)
    await snap(tag + '-reveal')
    const atCheckout = (await state(page)).slots[0].hair
    const frontResult = await preview()
    await click('viewAngle 1')
    assert.notEqual(frontResult, await preview())
    assert.ok((await state(page)).slots[0].hair === atCheckout, 'Changing view changed the checkout record')
    await click('viewAngle 0')
    const bounds = await page.locator('.sheet-receipt').evaluate((popup) => {
      const { left, right } = popup.getBoundingClientRect()
      const body = popup.querySelector('.sheet-content')
      return { left, right, width: innerWidth, overflow: body.scrollWidth - body.clientWidth }
    })
    assert.ok(
      bounds.left >= 0 && bounds.right <= bounds.width && bounds.overflow <= 1,
      JSON.stringify(bounds),
    )
    await page.locator('.sheet-receipt [data-action="photo"]').click()
    await page.waitForSelector('.gallery button')
    await click('look 0')
    await snap(tag + '-album')
    await click('close')
    console.log(tag, 'saved, reloaded, paid and photographed')
    await click('salon')
    await click('buy 1 0')
    assert.equal((await state(page)).ledger[1], 172)
    await click('shopTab 2')
    await click('buy 8 1')
    assert.equal((await state(page)).ledger[1], 119)
    await click('close')
    await click('next')
    await click('modes')
    await click('mode 1')
    await waitForSave(1)
    await click('appointments')
    await click('client 4')
    assert.equal((await state(page)).slots[1].visit.client, 4)
    await click('group Cut')
    await click('tool 1')
    await click('options')
    assert.equal(await page.locator('input[data-range=density]').inputValue(), '79')
    await click('thinStop 0')
    assert.equal(await page.locator('input[data-range=density]').count(), 0)
    await click('close')
    await click('tool 21')
    await click('options')
    await click('variant 2')
    await click('length 12')
    await snap(tag + '-guards')
    await click('close')
    await click('section')
    await waitForSave(1, 1)
    const jaw = decodeStyle((await state(page)).slots[1].hair)
    assert.ok(
      jaw[384 * 25] < 0.001 && jaw[396 * 25] > 0.0119 && jaw[512 * 25] > 0.0119,
      'Goatee should keep chin and moustache',
    )
    await snap(tag + '-goatee')
    await click('group Style')
    await click('tool 8')
    await click('options')
    await click('guard 0')
    await click('guard 1')
    await click('close')
    await click('group Color')
    await click('options')
    await click('pigmentSide 1')
    await click('pigment ' + 0x2758a8)
    await snap(tag + '-mix')
    await click('close')
    await click('section')
    await click('mirror')
    await frame(page)
    await snap(tag + '-mirror')
    await click('preferences')
    await click('pref precision')
    await click('set quality 0')
    await click('close')
    await click('modes')
    await click('mode 9')
    await waitForSave(9)
    assert.ok((await state(page)).slots[9].visit.limit > 0)
    assert.equal(await key('section').count(), 0)
    assert.deepEqual(errors, [])
    console.log(tag, 'upgraded, switched modes and passed')
  } catch (error) {
    console.error(tag, 'failed', error.message.slice(0, 420))
    console.error(
      await page
        .locator('body')
        .innerText()
        .then((s) => s.slice(0, 550)),
    )
    await snap(tag + '-failure').catch(() => {})
    throw error
  } finally {
    await b.close()
  }
}
if (process.argv[2] !== 'phone') await play(false)
if (process.argv[2] !== 'desktop') await play(true)
