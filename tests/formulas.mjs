import assert from 'node:assert/strict'
import { browser, action, state, frame } from './browser.mjs'
import { decodeStyle } from '../src/host/studio.js'
import { colors } from '../content/catalog.js'

for (const mobile of [false, true]) {
  const b = await browser(mobile ? { width: 390, height: 844, mobile: true, pixels: 1 } : { pixels: 1 })
  const { page, goto, snap, errors } = b,
    tag = mobile ? 'touch' : 'mouse'
  const click = async (key) => {
    const d = page.locator('dialog[open]'),
      target = action((await d.count()) ? d : page, key)
    if (mobile) await target.tap({ timeout: 5000 })
    else await target.click({ timeout: 5000 })
  }
  try {
    await goto('play.html?mode=1')
    const before = (await state(page)).slots[1].hair
    await click('group Color')
    await click('options')
    await click('variant 3')
    await click('pigment ' + colors[10].hex)
    await click('pigmentSide 1')
    await click('pigment ' + colors[14].hex)
    const bowl = page.locator('[data-bowl]')
    await bowl.scrollIntoViewIfNeeded()
    await frame(page)
    const box = await bowl.boundingBox(),
      ratio = page.locator('[data-range=ratio]')
    assert.equal(await ratio.inputValue(), '50')
    const driver = mobile ? await page.context().newCDPSession(page) : null
    for (let i = 0; i <= 10; i++) {
      const a = ((i / 10) * Math.PI) / 2,
        x = box.x + box.width * (0.5 + 0.37 * Math.sin(a)),
        y = box.y + box.height * (0.5 - 0.37 * Math.cos(a))
      if (mobile)
        await driver.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x, y }],
        })
      else {
        await page.mouse.move(x, y)
        if (!i) await page.mouse.down()
      }
    }
    if (mobile) await driver.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await page.mouse.up()
    await frame(page)
    const percent = +(await ratio.inputValue())
    assert.ok(Math.abs(75 - percent) <= 1, 'quarter turn gave ' + percent)
    const shade = await page.locator('#mixture').textContent()
    assert.match(shade, /^#[\da-f]{6}$/i)
    await snap(tag + '-bowl')
    await click('saveFormula')
    await click('formulaEdit 0')
    const field = page.locator('[name=name]')
    await field.fill('Velvet iris')
    await page.locator('form[data-field=formula] button[type=submit]').click()
    await snap(tag + '-formulas')
    await goto('play.html?mode=1')
    assert.equal((await state(page)).formulas[0].name, 'Velvet iris')
    assert.equal((await state(page)).slots[1].hair, before)
    await click('group Color')
    await click('options')
    await click('formulas')
    await click('pour 0')
    assert.equal(await page.locator('#mixture').textContent(), shade)
    assert.equal(+(await ratio.inputValue()), percent)
    await click('close')
    await click('section')
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('velour/studio-v2')).slots[1].grade.work > 0,
    )
    const after = decodeStyle((await state(page)).slots[1].hair)
    assert.deepEqual(after.slice(2, 5), decodeStyle(before).slice(2, 5))
    const tips = Array.from(after.slice(8, 11), (v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    ).join('')
    assert.equal('#' + tips, shade.toLowerCase())
    await snap(tag + '-pour')
    assert.deepEqual(errors, [])
    console.log(tag, 'quarter turn, formula save, rename, reload, recall and ombré', shade)
  } catch (error) {
    await snap(tag + '-bowl-failed')
    throw error
  } finally {
    await b.close()
  }
}
