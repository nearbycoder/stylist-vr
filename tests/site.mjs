import assert from 'node:assert/strict'
import { browser, frame, state } from './browser.mjs'
import { looks, toolDemos } from '../content/showcase.js'
import { modes, studios } from '../content/catalog.js'

async function verify(mobile) {
  const b = await browser(
    mobile ? { width: 390, height: 844, mobile: true, pixels: 1 } : { width: 1440, height: 900, pixels: 1 },
  )
  const { page, errors, snap, url } = b
  const tag = mobile ? 'site-phone' : 'site'
  const requests = new Set()
  page.on('request', (r) => requests.add(r.url()))
  const click = async (selector) => {
    const el = page.locator(selector).first()
    if (mobile) await el.tap()
    else await el.click()
  }
  const section = async (selector) => {
    await page
      .locator(selector)
      .first()
      .evaluate((x) => x.scrollIntoView({ behavior: 'instant', block: 'center' }))
    await frame(page)
  }
  const fits = async () => {
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      tag + ' page overflow',
    )
  }
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(process.env.SITE_URL || url)
    await page.evaluate(() => document.fonts.ready)
    await snap(tag + '-welcome')
    await fits()
    const offscreen = [...requests].filter((u) => /\.mp4|\.wasm|faces\.bin/.test(u))
    assert.deepEqual(offscreen, [], 'the initial visit should not eagerly download the game or films')
    assert.equal(await page.locator('.hero h1').innerText(), 'Velour\nHair Studio')
    for (const [i, name] of ['Sculpted Coils', 'Champagne Bob', 'Copper Waves'].entries()) {
      await click('#forward')
      assert.equal(await page.locator('#look-label').textContent(), name)
      await page.waitForFunction(
        (i) => {
          const img = document.querySelectorAll('.cover')[i]
          return img.classList.contains('active') && img.naturalWidth > 0
        },
        (i + 1) % 3,
      )
      if (i === 0) await snap(tag + '-coil')
    }
    await click('#previous')
    assert.equal(await page.locator('#look-no').innerText(), '03')
    await click('#forward')
    await click('.hero [data-trailer]')
    for (const id of ['velour', 'ritual']) {
      if (id === 'ritual') await click('[data-film=ritual]')
      await page.waitForFunction((id) => {
        const v = document.querySelector('video')
        return (
          (v.currentSrc.endsWith(id + '.mp4') || v.currentSrc.endsWith(id + '.webm')) &&
          !v.error &&
          !v.paused &&
          v.currentTime > 0.86 &&
          v.readyState >= 2
        )
      }, id)
      const duration = await page.locator('video').evaluate((v) => {
        v.textTracks[0].mode = 'showing'
        return v.duration
      })
      assert.ok(duration > (id === 'velour' ? 36 : 24))
      await page.waitForFunction(() => document.querySelector('video').textTracks[0].cues?.length > 4)
      await page.locator('video').evaluate((v) => {
        v.currentTime = v.duration * 0.47
      })
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return v.currentTime > v.duration * 0.4 && !v.seeking
      })
      await snap(tag + '-' + id)
    }
    await click('#close-cinema')
    await page.waitForFunction(() => document.querySelector('video').paused)
    console.log(tag, 'campaign and both captioned films')
    if (mobile) {
      await click('#menu')
      assert.equal(await page.locator('#menu').getAttribute('aria-expanded'), 'true')
    }
    await click('#links a[href="#studio"]')
    await section('.showroom')
    await page.waitForSelector('.stage-status', { state: 'hidden' })
    assert.equal(await page.locator('#preview').isVisible(), true)
    await snap(tag + '-live')
    const area = page.locator('#preview')
    await area.focus()
    await page.keyboard.press('ArrowRight')
    for (let i = 0; i < looks.length; i++) {
      await click('[data-select="' + i + '"]')
      assert.ok((await page.locator('#show-options [aria-pressed=true]').innerText()).includes(looks[i].name))
      await frame(page)
    }
    await click('[data-page=tools]')
    for (let i = 0; i < toolDemos.length; i++) {
      await click('[data-select="' + i + '"]')
      assert.equal(await page.locator('.tool-info').textContent(), toolDemos[i].text)
      await frame(page)
    }
    await snap(tag + '-tools')
    await click('[data-demo=reset]')
    await click('[data-page=salon]')
    for (let i = 0; i < studios.length; i++) {
      await click('[data-select="' + i + '"]')
      await frame(page)
      assert.ok((await page.locator('#show-options [aria-pressed=true]').innerText()).includes(studios[i][0]))
    }
    await snap(tag + '-rooms')
    await fits()
    console.log(tag, 'interactive styles, tools and interiors')
    for (const { name, id } of modes) {
      await click('[data-mode="' + id + '"]')
      assert.equal(await page.locator('.mode-detail h3').textContent(), name)
      assert.equal(await page.locator('.mode-detail a').getAttribute('href'), 'play.html?mode=' + id)
      await page.locator('.mode-detail img').evaluate((x) => x.decode())
    }
    await section('.mode-show')
    await snap(tag + '-modes')
    await section('#photos')
    for (const slider of await page.locator('.comparison input').all()) {
      await slider.focus()
      await page.keyboard.press('End')
      assert.equal(await slider.evaluate((x) => x.parentElement.style.getPropertyValue('--split')), '100%')
      await page.keyboard.press('Home')
      assert.equal(await slider.evaluate((x) => x.parentElement.style.getPropertyValue('--split')), '0%')
      await slider.fill('46')
    }
    await page.locator('#photos img').evaluateAll((images) => Promise.all(images.map((x) => x.decode())))
    await snap(tag + '-gallery')
    await click('details summary')
    assert.ok(await page.locator('details[open] p').isVisible())
    await fits()
    const hrefs = await page
      .locator('a[href^=play]')
      .evaluateAll((list) => list.map((x) => x.getAttribute('href')))
    assert.ok(hrefs.length >= 4 && hrefs.every((h) => /^play\.html(\?mode=[0-9]+)?$/.test(h)))
    for (const a of await page.locator('a.source').all())
      assert.equal(await a.getAttribute('href'), 'https://github.com/nearbycoder/stylist-vr')
    await click('.picker a')
    await page.waitForSelector('#loading[hidden]', { state: 'attached' })
    assert.equal((await state(page)).mode, 1)
    console.log(tag, 'ten modes, gallery, FAQ and opening Creative')
    assert.deepEqual(errors, [])
  } catch (error) {
    await snap(tag + '-failure').catch(() => {})
    throw error
  } finally {
    await b.close()
  }
}
for (const mobile of [true, false]) await verify(mobile)
