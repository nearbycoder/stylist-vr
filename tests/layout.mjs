import assert from 'node:assert/strict'
import { browser } from './browser.mjs'

// Constrain the outer dialog as well as the scrollable article. Browser
// automation can click a perfectly functional button outside the display.
const b = await browser({ mobile: true, width: 390, height: 844, pixels: 1 })
const { page } = b
try {
  await b.goto()
  await page.evaluate(() => document.fonts.ready)
  const failures = []
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [740, 390],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    const results = await page.evaluate(() => {
      const open = (key) => document.querySelector('button[data-action="' + key + '"]')?.click()
      const sheet = document.querySelector('#sheet')
      const cases = []
      const check = (key) => {
        const article = sheet.querySelector('.sheet-content')
        if (!sheet.open || !article || !sheet.classList.contains('sheet-' + key))
          throw Error('did not open ' + key)
        const rect = sheet.getBoundingClientRect(),
          heading = sheet.querySelector('.sheet-heading')
        const overflow = Math.max(
          -rect.left,
          rect.right - innerWidth,
          article.scrollWidth - article.clientWidth,
          heading.scrollWidth - heading.clientWidth,
        )
        if (overflow > 1)
          cases.push({ key, large: document.body.classList.contains('large'), overflow: Math.ceil(overflow) })
      }
      const close = () => sheet.querySelector('button[data-action=close]').click()
      const larger = () => {
        open('preferences')
        sheet.querySelector('[data-action="pref largeText"]').click()
        close()
      }
      for (let pass = 0; pass < 2; pass++) {
        for (const key of [
          'appointments',
          'modes',
          'options',
          'preferences',
          'chair',
          'salon',
          'reference',
          'brief',
          'guide',
        ]) {
          open(key)
          check(key)
          if (key === 'guide') {
            open('journal')
            check('journal')
          }
          close()
        }
        open('group Finish')
        open('accessories')
        check('accessories')
        close()
        larger()
      }
      return cases
    })
    if (results.length) failures.push({ width, height, results })
  }
  assert.deepEqual(b.errors, [])
  assert.deepEqual(failures, [], JSON.stringify(failures))
  console.log('Eleven salon dialogs fit six portrait and landscape sizes in both text sizes.')
} finally {
  await b.close()
}
