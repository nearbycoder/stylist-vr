// Stills for the website, taken in the headset view of the running game.
// Nothing is retouched: the crop and the camera are the only choices made.
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { headset } from '../tests/xr.mjs'

const only = process.argv.slice(2)
const wide = { width: 1794, height: 876, pixels: 1 }
const t = await headset(wide)
await mkdir('test-results/stills', { recursive: true })
const { page, game, frames } = t
await t.enter()
await page.evaluate(() => {
  headset.stereoEnabled = false
  headset.fovy = 0.8
})
await game((g) => {
  g.lesson.finish(true)
  g.prefs.voice = false
  g.guest.update = () => {}
  g.quality.update = () => {}
  // Odette works at the next station.
  g.company.place = 2
})
const away = async () => {
  await t.move('left', [-0.5, 0.3, 0.9])
  await t.move('right', [0.5, 0.3, 0.9])
}
const camera = async ([x, y, z], yaw = 0, pitch = 0, fov = 0.8) => {
  await page.evaluate(
    ([x, y, z, fov]) => {
      headset.position.set(x, y, z)
      headset.fovy = fov
    },
    [x, y, z, fov],
  )
  await t.look(yaw, pitch)
}
const seat = (client, steps, { yaw = 0, bare = true } = {}) =>
  game(
    (g, [client, steps, yaw, bare]) => {
      g.reveal.cancel()
      g.next(g.studio.offer(3, 40 + client, client, 0))
      for (const s of steps) g.studio.whole(s)
      g.edited()
      g.hands.board.clear()
      const c = g.e.controls
      c[0] = yaw
      c[9] = 1
      c[101] = +bare
      c[94] = c[107] = c[108] = 0
      c[11] = 0.72
      c[106] = 0.25
    },
    [client, steps, yaw, bare],
  )
const clean = (on) => game((g, on) => (g.e.controls[101] = +on), on)
const save = async (name, crop = null) => {
  if (only.length && !only.includes(name)) return
  await clean(crop?.bare ?? true)
  await frames(70)
  // Catch the eyes open.
  for (let i = 0; i < 40 && (await game((g) => g.e.feedback[41])) > 0.05; i++) await frames(3)
  await t.snap('stills/' + name)
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    'test-results/stills/' + name + '.png',
    ...(crop?.vf ? ['-vf', crop.vf] : []),
    '-quality',
    '86',
    'public/art/' + name + '.webp',
  ])
  console.log(name)
}
const copper = [{ tool: 5 }, { tool: 17, color: 0xb35b32 }, { tool: 8, length: 0.46, variant: 1 }]
const card = { vf: 'crop=1460:876:167:0,scale=1100:-1' }

// The three covers: a person on the right, the salon behind them.
await away()
await seat(0, copper, { yaw: -0.55 })
await camera([-0.16, 1.36, 0.06], 0.02, -0.04)
await save('cover-copper')
await seat(1, [{ tool: 5 }, { tool: 17, color: 0x2758a8 }, { tool: 0, length: 0.25 }], { yaw: -0.4 })
await camera([-0.16, 1.36, 0.08], 0.02, -0.03)
await save('cover-cobalt')
await seat(
  27,
  [
    { tool: 5 },
    { tool: 17, color: 0x2a1a22 },
    { tool: 17, color: 0xe7598c, variant: 3 },
    { tool: 8, length: 0.4, variant: 1 },
  ],
  { yaw: -0.6 },
)
await camera([-0.16, 1.36, 0.1], 0.02, -0.04)
await save('cover-rose')

// What it is like to work there.
await seat(0, copper, { yaw: 0.35 })
await camera([1.35, 1.58, 1.5], 0.5, -0.09, 0.86)
await save('vr-salon', card)
await seat(0, [{ tool: 5 }], { bare: false })
await camera([0, 1.42, 0.05], -0.02, -0.16, 0.95)
await game((g) => {
  g.hands.target = 1
  g.choose({ ...g.hands.fit(17), color: 0xb35b32 })
  g.hands.target = null
  for (const zone of [1, 2]) g.studio.whole({ tool: 17, color: 0xb35b32, zone })
})
await t.reach('right', [0.12, 1.24, -0.38], 'tip')
await t.move('left', [-0.2, 1.02, -0.3])
await save('vr-paint', { ...card, bare: false })
await game((g) => g.hands.empty())
await seat(5, [{ tool: 13, force: 0.8 }], { bare: false })
await game((g) => {
  g.hands.target = 1
  g.choose(g.hands.fit(13))
  g.hands.target = null
})
await camera([0, 1.45, 0.02], 0, -0.18, 0.95)
await t.reach('right', [0.07, 1.45, -0.46], 'tip')
await t.reach('left', [-0.07, 1.45, -0.46], 'tip')
await save('vr-wash', { ...card, bare: false })
await game((g) => g.hands.empty())
await away()

// The mirror, held at the moment of the smile.
await seat(0, copper)
await camera([0, 1.37, 0], 0, -0.07, 0.72)
await game((g) => {
  g.reveal.start(g.studio.finish())
  g.reveal.update = () => {}
  const c = g.e.controls
  c[0] = Math.PI
  c[1] = 0.94
  c[3] = 0.86
  c[100] = 1
  c[101] = 1
  c[11] = 1
  c[106] = 0.7
})
await save('vr-mirror', card)
await t.close()

const o = await headset(wide)
await o.enter()
await o.page.evaluate(() => {
  headset.stereoEnabled = false
  headset.fovy = 0.8
  headset.position.set(-0.05, 1.4, 0.05)
})
await o.move('left', [-0.5, 0.3, 0.9])
await o.move('right', [0.5, 0.3, 0.9])
await o.look(0.5, -0.02)
await o.frames(90)
if (!only.length || only.includes('vr-odette')) {
  await o.snap('stills/vr-odette')
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    'test-results/stills/vr-odette.png',
    '-vf',
    card.vf,
    '-quality',
    '86',
    'public/art/vr-odette.webp',
  ])
}
await o.close()
