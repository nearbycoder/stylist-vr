import assert from 'node:assert/strict'
import { action, browser } from './browser.mjs'
import { card, headset } from './xr.mjs'

// Observe the real destination signal, not just the game's "playing" flag.
// Track starts by decoded region, including a loop the game might lose track of.
const observe = async (page) => {
  await page.addInitScript(() => {
    window.starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const event = { length: this.buffer.duration, offset: args[1], loop: this.loop, ended: false }
      starts.push(event)
      this.addEventListener('ended', () => {
        event.ended = true
      })
      return start.apply(this, args)
    }
    window.liveRecords = () => starts.filter((x) => x.loop && x.length > 60 && !x.ended).length
    window.hostStarts = () => starts.filter((x) => Math.abs(x.length - 27.2) < 0.04).map((x) => x.offset)
    window.level = () => {
      const s = document.getElementById('view').game.sound
      if (!window.meter) {
        window.meter = s.ctx.createAnalyser()
        meter.fftSize = 8192
        s.master.connect(meter)
      }
      const wave = new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(wave)
      let peak = 0,
        power = 0
      for (const v of wave) {
        peak = Math.max(peak, Math.abs(v))
        power += v * v
      }
      return { peak, rms: Math.sqrt(power / wave.length) }
    }
  })
}
const phone = { mobile: true, width: 390, height: 844, pixels: 1 }
const salon = (page) => (fn, arg) =>
  page.evaluate(
    ([src, arg]) => (0, eval)('(' + src + ')')(document.getElementById('view').game, arg),
    [fn.toString(), arg],
  )
async function appointment(mobile) {
  const b = await browser(mobile ? phone : { pixels: 1 })
  const { page } = b,
    game = salon(page)
  const click = async (key) => {
    const dialog = page.locator('dialog[open]')
    const item = action((await dialog.count()) ? dialog : page, key)
    if (mobile) await item.tap()
    else await item.click()
  }
  const prepare = async (i) => {
    if (mobile) await click('brief')
    await click('prepare ' + i)
  }
  const requests = []
  page.on('request', (r) => {
    if (r.url().includes('/audio/')) requests.push(r.url())
  })
  const label = mobile ? 'touch' : 'mouse'
  try {
    await observe(page)
    await b.goto()
    assert.equal(await game((g) => !!g.sound.ctx), false)
    assert.deepEqual(requests, [])
    await prepare(0)
    await page.waitForFunction(() => liveRecords() === 1 && hostStarts().length && level().rms > 0.01)
    assert.deepEqual(
      await game((g) => [g.sound.playing.key, g.sound.line.id, g.sound.tutor(), g.sound.voice()]),
      ['music/apricot', 'copper', 0, 0],
    )
    assert.match(await page.locator('#desk-caption:visible').innerText(), /Copper and soft waves/)
    await b.snap('mix-' + label)
    await prepare(0)
    assert.deepEqual(await page.evaluate(() => hostStarts()), [0])
    await page.waitForFunction(() => !document.getElementById('view').game.desk.caption)
    await click('section')
    await page.waitForFunction(() => hostStarts().includes(16))
    assert.equal(await game((g) => g.studio.stats[0].knots), 0)
    assert.match(await page.locator('#desk-caption').innerText(), /glides right through/)
    await click('preferences')
    await click('pref voice')
    assert.equal(await game((g) => g.sound.line), null)
    const range = (name, value) => page.locator('input[data-range="pref-' + name + '"]').fill(String(value))
    await range('effects', 0)
    await range('room', 0)
    await page.waitForFunction(() => level().rms > 0.004 && liveRecords() === 1)
    await range('score', 0)
    await page.waitForFunction(() => !liveRecords() && level().peak < 0.0001)
    await range('effects', 100)
    await click('close')
    await prepare(1)
    await click('section')
    await page.waitForFunction(() => level().rms > 0.001)
    const effects = await page.evaluate(() => level())
    assert.ok(effects.peak < 0.99)
    await click('preferences')
    await range('score', 50)
    await click('pref voice')
    await click('close')
    await page.waitForFunction(() => liveRecords() === 1)
    await prepare(2)
    await click('section')
    await click('finish')
    await page.waitForFunction(() => hostStarts().includes(22))
    assert.equal(await page.locator('.sheet-receipt:visible').count(), 0)
    await page.waitForSelector('.sheet-receipt .payout')
    assert.deepEqual(await game((g) => [g.studio.grade.score, hostStarts()]), [100, [0, 16, 22]])
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await page.waitForFunction(() => !liveRecords() && level().peak < 0.0001)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.waitForFunction(() => liveRecords() === 1 && level().rms > 0.004)
    await game((g) => {
      g.next()
      g.next()
      g.next()
    })
    assert.equal(await page.evaluate(() => liveRecords()), 1)
    assert.deepEqual(await page.evaluate(() => hostStarts()), [0, 16, 22])
    assert.deepEqual(b.errors, [])
    console.log(
      label,
      'silent start, consultation, brush, independent mix, reveal, focus and three rebookings passed',
    )
  } catch (error) {
    console.log(
      label,
      await game((g) => ({
        sound: g.sound.record,
        events: starts,
        caption: g.desk.caption,
        stats: g.studio.grade.score,
      })).catch(() => null),
    )
    await b.snap('mix-' + label + '-failure')
    throw error
  } finally {
    await b.close()
  }
}

async function keyboard() {
  const b = await browser()
  const { page } = b,
    game = salon(page)
  try {
    await observe(page)
    await b.goto()
    await page.keyboard.press('Space')
    await page.waitForFunction(() => hostStarts().includes(16) && level().rms > 0.01)
    assert.equal(await game((g) => g.sound.counts.brush), 1)
    await game((g) => g.preference('volume', 0))
    await page.waitForFunction(() => !liveRecords() && level().peak < 0.0001)
    assert.deepEqual(await game((g) => [!!g.sound.line, !!g.sound.environment, !!g.sound.active]), [
      false,
      false,
      false,
    ])
    assert.match(await page.locator('#desk-caption:visible').innerText(), /glides right through/)
    await game((g) => g.preference('volume', 0.72))
    await page.waitForFunction(() => liveRecords() === 1 && level().rms > 0.003)
    assert.deepEqual(await page.evaluate(() => hostStarts()), [16])
    // A software rasterizer may draw just a handful of frames during
    // checkout. Drive the real frame handler with those timestamps.
    const settled = await game((g) => {
      for (const i of [1, 2]) {
        g.prepare(i)
        g.section()
      }
      const bills = []
      g.on((event, receipt) => {
        if (event === 'finish') bills.push(receipt.total)
      })
      g.finish()
      const start = performance.now()
      g.lastFrame = start
      return [450, 850, 1500, 1750, 2550].map((ms) => {
        cancelAnimationFrame(g.loop)
        g.frame(start + ms)
        return bills.slice()
      })
    })
    assert.deepEqual(settled, [[], [], [], [107], [107]])
    assert.deepEqual(b.errors, [])
    console.log('first-key tool and speech, master mute, one record on resume and slow checkout passed')
  } finally {
    await b.close()
  }
}

async function unavailable(blocked) {
  const b = await browser(phone)
  const { page } = b,
    game = salon(page)
  try {
    await page.addInitScript((disable) => {
      if (disable) Object.defineProperty(window, 'AudioContext', { value: undefined })
      else {
        const fetch = window.fetch
        window.fetch = (url, ...args) =>
          String(url).includes('audio/') ? Promise.reject(new TypeError('Offline')) : fetch(url, ...args)
      }
    }, blocked)
    await b.goto()
    await action(page, 'brief').tap()
    await action(page.locator('dialog[open]'), 'prepare 0').tap()
    assert.match(await page.locator('#desk-caption:visible').innerText(), /brush out the tangles/)
    await action(page, 'section').tap()
    await game((g) => {
      g.prepare(1)
      g.section()
      g.prepare(2)
      g.section()
      g.finish()
    })
    await page.waitForSelector('.sheet-receipt .payout')
    assert.deepEqual(await game((g) => [g.studio.grade.score, !!g.sound.line, !!g.sound.playing]), [
      100,
      false,
      false,
    ])
    assert.deepEqual(b.errors, [])
    console.log(blocked ? 'no Web Audio' : 'offline samples', 'captioned touch appointment passed')
  } finally {
    await b.close()
  }
}

async function spatial() {
  const t = await headset()
  const { page } = t
  try {
    await observe(page)
    await t.enter()
    await t.game((g) => {
      g.lesson.finish(true)
      g.next(g.studio.offer(0, 30, 3, 40))
    })
    await t.frames(6)
    const goal = card(0.45, 0.414)
    await t.reach(
      'left',
      goal.map((v, i) => (i === 2 ? v + 0.1 : v)),
      'tip',
    )
    await t.reach('left', goal, 'tip')
    await page.waitForFunction(() => hostStarts().includes(8) && level().rms > 0.01)
    assert.deepEqual(
      await t.game((g) => [g.desk.caption.id, g.sound.tutor(), g.e.controls[94], !!g.sound.talk]),
      ['mood', 0, 0, false],
    )
    await t.game((g) => {
      g.next(g.studio.offer(1, 31, 1, 0))
      g.choose(2)
    })
    await t.reach('right', [0.27, 1.4, -0.24], 'tip')
    await t.press('right', 1)
    await page.waitForFunction(() => document.getElementById('view').game.sound.active?.key === 'clipper')
    await t.frames(18)
    assert.equal(await t.game((g) => g.sound.active.panner.panningModel), 'HRTF')
    await t.press('right', 0)
    await t.frames(10)
    const state = await t.game((g) => [
      !!g.sound.active,
      g.sound.counts.clipper,
      starts.filter((x) => Math.abs(x.length - 3.7) < 0.025).map((x) => x.offset),
      liveRecords(),
    ])
    assert.deepEqual(state, [false, 1, [2.5, 2.8], 1])
    await page.evaluate(() => headset.updateVisibilityState('visible-blurred'))
    await page.waitForFunction(() => !liveRecords() && level().peak < 0.0001)
    await page.evaluate(() => headset.updateVisibilityState('visible'))
    await page.waitForFunction(() => liveRecords() === 1 && level().rms > 0.004)
    await page.evaluate(() => headset.activeSession.end())
    await page.waitForFunction(() => !liveRecords() && !document.getElementById('view').game.xr)
    assert.deepEqual(await t.game((g) => [!!g.sound.line, !!g.sound.talk, !!g.sound.active]), [
      false,
      false,
      false,
    ])
    await action(page, 'xr').click()
    await page.waitForFunction(() => !!headset.activeSession && liveRecords() === 1)
    await t.frames(15)
    assert.equal(await page.evaluate(() => liveRecords()), 1)
    assert.deepEqual(t.errors, [])
    console.log('stereo card, separate mouths, hand-held clipper transitions, XR exit and re-entry passed')
  } catch (error) {
    console.log(
      await t
        .game((g) => ({
          held: g.hands.held,
          events: starts,
          record: g.sound.record,
          caption: g.desk.caption,
        }))
        .catch(() => null),
    )
    await t.snap('mix-xr-failure')
    throw error
  } finally {
    await t.close()
  }
}

await keyboard()
await appointment(false)
await appointment(true)
await unavailable(false)
await unavailable(true)
await spatial()
