// Follow one open-chair appointment from first look to checkout. Use one
// eye for publication, with the same seated viewpoint for both portraits.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { headset, bell } from '../tests/xr.mjs'

await mkdir('test-results/stills', { recursive: true })
const t = await headset({ width: 1920, height: 1080, pixels: 1 })
const { page, game, frames } = t
const away = async () => {
  await t.move('left', [-0.5, 0.45, 0.55])
  await t.move('right', [0.5, 0.45, 0.55])
}
const camera = async (pos, yaw, pitch, fov) => {
  await page.evaluate(
    ([pos, fov]) => {
      headset.position.set(...pos)
      headset.fovy = fov
    },
    [pos, fov],
  )
  await t.look(yaw, pitch)
}
const save = async (name, settle) => {
  await frames(settle)
  for (
    let i = 0;
    i < 40 && (await game((g) => g.e.feedback[41] > 0.03 || Math.abs(g.e.controls[94]) > 0.04));
    i++
  )
    await frames(2)
  const shot = 'appointment-' + name
  await t.snap('stills/' + shot)
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    'test-results/stills/' + shot + '.png',
    '-quality',
    '86',
    'public/art/' + shot + '.webp',
  ])
  console.log(shot)
}
const portrait = async (name) => {
  await game((g) => {
    g.resetChair()
    g.chair(-0.41 - g.e.controls[0])
    g.e.controls[101] = 1 // Fold the workstation away.
    g.hands.board.clear()
  })
  await camera([-0.009, 1.334, 0.084], 0.132, -0.116, 0.79)
  await save(name, 55)
}
const roots = () =>
  game((g) => {
    const hair = g.e.save()
    return Array.from({ length: 384 }, (_, i) => hair[i * 25 + 2])
  })

try {
  await t.enter('play.html?mode=3')
  await page.evaluate(() => {
    headset.stereoEnabled = false
  })
  await game((g) => {
    g.lesson.finish(true)
    g.quality.update = () => {}
    g.preference('quality', 2)
    g.preference('voice', false)
    g.company.place = 2
    g.next(g.studio.offer(3, 41, 1, 43))
  })
  await away()
  await portrait('before')

  // Brush, shampoo, rinse and dry. Start the tint at the part and bring
  // the actual bristles down to Amina's left temple with the trigger held.
  const auburn = 0x832c1d
  await game((g, color) => {
    g.e.controls[101] = 0
    g.chair(-g.e.controls[0])
    g.e.controls[9] = 1
    for (const tool of [5, 13, 15, 6]) {
      g.choose(tool)
      g.section()
    }
    g.hands.empty()
    g.choose({ tool: 17, color })
    g.hands.board.clear()
  }, auburn)
  await camera([-0.004, 1.372, 0.17], -0.115, -0.14, 0.56)
  await t.move('left', [-0.27, 1.04, -0.24])
  await frames(28)
  const before = await roots()
  await t.reach('right', [0.081, 1.414, -0.43], 'tip', { turn: [0.454669, -0.020787, 0.503193, 0.734602] })
  await t.press('right', 1)
  await t.reach('right', [0.122, 1.29, -0.415], 'tip', { steps: 15 })
  const dyed = (await roots()).filter((c, i) => c !== before[i]).length
  assert.ok(dyed > 0 && dyed < before.length, 'the hand stroke must tint part of the hair')
  assert.equal(await game((g) => g.e.feedback[105]), 1, 'brush in contact')
  console.log(dyed, 'tinted locks')
  await save('brush', 8)
  await t.press('right', 0)
  await away()

  await game((g, color) => {
    for (const s of [
      { tool: 17, color },
      { tool: 17, color: 0xe98c63, variant: 3 },
      { tool: 0, length: 0.345, variant: 1 },
      { tool: 8, length: 0.48, variant: 1 },
    ]) {
      g.choose(s)
      g.section()
    }
    g.hands.empty()
    g.wear(1)
    g.chair(-0.41)
    g.hands.board.clear()
    // Pause the turn at the mirror for the shutter, then let it finish.
    const run = g.reveal.update.bind(g.reveal)
    g.reveal.update = function (dt) {
      if (this.on && this.t < 2.98) run(Math.min(dt, (2.98 - this.t) / this.rate()))
    }
  }, auburn)
  await camera([0, 1.34, 0], 0, -0.154, 0.505)
  await frames(40)
  await t.reach('left', [bell[0], bell[1], bell[2] + 0.15], 'tip')
  await t.reach('left', bell, 'tip')
  await frames(6)
  assert.deepEqual(
    await game((g) => [g.reveal.on, g.studio.receipt?.score, g.studio.stats[0].foam, g.studio.stats[0].wet]),
    [true, 100, 0, 0],
  )
  await away()
  await page.waitForFunction(() => document.querySelector('#view').game.reveal.t >= 2.979, null, {
    timeout: 90000,
  })
  await save('mirror', 20)
  await game((g) => {
    delete g.reveal.update
  })
  await page.waitForFunction(() => !document.querySelector('#view').game.reveal.on, null, { timeout: 90000 })
  await portrait('after')
  assert.deepEqual(t.errors, [])
} finally {
  await t.close()
}
