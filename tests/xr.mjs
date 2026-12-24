// Drives an emulated headset the way a person would: move a hand somewhere,
// press, move again. Shared by the hands-on and the distance playthroughs.
import { browser, action } from './browser.mjs'

export async function headset(options = {}) {
  const b = await browser({ headset: true, width: 966, height: 599, pixels: 0.63, ...options })
  const { page, goto } = b
  page.setDefaultTimeout(9000)
  const frames = (n = 4) =>
    page.evaluate(
      (count) =>
        new Promise((done) => {
          const run = () => (--count <= 0 ? done() : headset.activeSession.requestAnimationFrame(run))
          headset.activeSession.requestAnimationFrame(run)
        }),
      n,
    )
  let kind = 'controllers'
  // Slide a hand to a place over a few frames. `turn` is an optional quaternion.
  const move = async (side, to, { steps = 6, turn = null } = {}) => {
    await page.evaluate(
      ([kind, side, to, steps, turn]) =>
        new Promise((done) => {
          const input = headset[kind][side]
          const from = [input.position.x, input.position.y, input.position.z]
          if (turn) input.quaternion.set(...turn)
          let i = 0
          const run = () => {
            i++
            input.position.set(...from.map((x, k) => x + ((to[k] - x) * i) / steps))
            if (i < steps) headset.activeSession.requestAnimationFrame(run)
            else headset.activeSession.requestAnimationFrame(() => done())
          }
          run()
        }),
      [kind, side, to, steps, turn],
    )
  }
  const press = async (side, value, id = 'trigger') => {
    await page.evaluate(
      ([kind, side, value, id]) => {
        if (kind === 'hands') headset.hands[side].updatePinchValue(value)
        else headset.controllers[side].updateButtonValue(id, value)
      },
      [kind, side, value, id],
    )
    await frames(kind === 'hands' ? 7 : 4)
  }
  const click = async (side, id) => {
    await press(side, 1, id)
    await press(side, 0, id)
  }
  const look = async (yaw = 0, pitch = 0) => {
    await page.evaluate(
      ([y, x]) =>
        headset.quaternion.set(
          Math.cos(y) * Math.sin(x),
          Math.sin(y) * Math.cos(x),
          -Math.sin(y) * Math.sin(x),
          Math.cos(y) * Math.cos(x),
        ),
      [yaw / 2, pitch / 2],
    )
    await frames(3)
  }
  const enter = async (path) => {
    await goto(path)
    await page.evaluate(() => {
      headset.stereoEnabled = true
      headset.controllers.left.position.set(-0.22, 1.02, -0.12)
      headset.controllers.right.position.set(0.22, 1.02, -0.12)
    })
    await action(page, 'xr').click()
    await page.waitForFunction(() => Boolean(headset.activeSession))
    await frames(8)
    // Step past the title, which has its own test.
    if (!options.title) await page.evaluate(() => document.getElementById('view').game.arrive(true))
    await frames(6)
  }
  const use = async (next) => {
    kind = next
    await page.evaluate((k) => {
      headset.primaryInputMode = k === 'hands' ? 'hand' : 'controller'
    }, next)
    await frames(8)
  }
  // Read the salon's own report instead of guessing from pixels.
  const game = (fn, arg) =>
    page.evaluate(
      ([src, arg]) => (0, eval)('(' + src + ')')(document.getElementById('view').game, arg),
      [fn.toString(), arg],
    )
  // Bring a part of the hand to a point in the room. The offset from the
  // tracked device to the fingers is measured, never assumed.
  const parts = { hold: 132, tip: 138 }
  const reach = async (side, to, part = 'hold', options = {}) => {
    for (const steps of [options.steps ?? 6, 2]) {
      const now = await page.evaluate(
        ([kind, side, at]) => {
          const p = headset[kind][side].position
          const f = document.getElementById('view').game.e.feedback
          const k = at + (side === 'right' ? 3 : 0)
          return [p.x - f[k], p.y - f[k + 1], p.z - f[k + 2]]
        },
        [kind, side, parts[part]],
      )
      await move(
        side,
        to.map((x, i) => x + now[i]),
        { ...options, steps },
      )
      options = { ...options, turn: null }
      await frames(2)
    }
  }
  // Aim a controller's ray at a point.
  const point = async (side, to) => {
    await page.evaluate(
      ([kind, side, to]) => {
        const input = headset[kind][side]
        input.position.set(side === 'left' ? -0.14 : 0.14, 1.12, -0.12)
        const p = input.position
        const d = [to[0] - p.x, to[1] - p.y, to[2] - p.z]
        const y = Math.atan2(-d[0], -d[2]) / 2,
          x = Math.atan2(d[1], Math.hypot(d[0], d[2])) / 2
        input.quaternion.set(
          Math.cos(y) * Math.sin(x),
          Math.sin(y) * Math.cos(x),
          -Math.sin(y) * Math.sin(x),
          Math.cos(y) * Math.cos(x),
        )
      },
      [kind, side, to],
    )
    await frames(20)
  }
  const stick = async (side, x, y) => {
    await page.evaluate(
      ([side, x, y]) => headset.controllers[side].updateAxes('thumbstick', x, y),
      [side, x, y],
    )
    await frames(2)
  }
  // Hold a wrist up like a watch, with the back of the hand to the eyes.
  const raise = async (side = 'left', at = [-0.1, 1.12, -0.3]) => {
    const q = await page.evaluate(
      ([kind, side]) => {
        const { x, y, z, w } = headset[kind][side].quaternion
        const spin = ([x, y, z, w], a) => {
          const t = [2 * (y * a[2] - z * a[1]), 2 * (z * a[0] - x * a[2]), 2 * (x * a[1] - y * a[0])]
          return [
            a[0] + w * t[0] + y * t[2] - z * t[1],
            a[1] + w * t[1] + z * t[0] - x * t[2],
            a[2] + w * t[2] + x * t[1] - y * t[0],
          ]
        }
        const cross = (a, b) => [
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ]
        const { e } = document.getElementById('view').game
        const k = side === 'left' ? 0 : 200
        const palm = e.palms.slice(k, k + 4)
        const back = [-x, -y, -z, w]
        const n = spin(back, spin(palm, [0, 1, 0]))
        const up = spin(back, spin(palm, [side === 'left' ? -1 : 1, 0, 0]))
        const from = [n, up, cross(n, up)]
        const N = [0, 0.6, 0.8],
          U = [0, 0.8, -0.6]
        const to = [N, U, cross(N, U)]
        const m = [0, 1, 2].map((r) => [0, 1, 2].map((c) => from.reduce((s, a, i) => s + to[i][r] * a[c], 0)))
        // The largest part first keeps the division safe.
        const t = [
          1 + m[0][0] - m[1][1] - m[2][2],
          1 - m[0][0] + m[1][1] - m[2][2],
          1 - m[0][0] - m[1][1] + m[2][2],
          1 + m[0][0] + m[1][1] + m[2][2],
        ]
        const i = t.indexOf(Math.max(...t))
        const a = m[2][1] - m[1][2],
          b = m[0][2] - m[2][0],
          c = m[1][0] - m[0][1],
          d = m[1][0] + m[0][1],
          f = m[0][2] + m[2][0],
          g = m[2][1] + m[1][2]
        const q = [
          [t[0], d, f, a],
          [d, t[1], g, b],
          [f, g, t[2], c],
          [a, b, c, t[3]],
        ][i]
        return q.map((v) => v / (2 * Math.sqrt(t[i])))
      },
      [kind, side],
    )
    await move(side, at, { turn: q })
    await frames(12)
  }
  // Where a point of the worn slate is now.
  const slate = (u, v) =>
    page.evaluate(
      ([u, v]) => {
        const { e } = document.getElementById('view').game
        const [x, y, z, w] = e.palms
        const rot = (a) => {
          const t = [2 * (y * a[2] - z * a[1]), 2 * (z * a[0] - x * a[2]), 2 * (x * a[1] - y * a[0])]
          return [
            a[0] + w * t[0] + y * t[2] - z * t[1],
            a[1] + w * t[1] + z * t[0] - x * t[2],
            a[2] + w * t[2] + x * t[1] - y * t[0],
          ]
        }
        const n = rot([0, 1, 0]),
          up = rot([-1, 0, 0]),
          mid = rot([0, 0.041, 0.052])
        const right = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]]
        return [0, 1, 2].map(
          (i) => e.palms[4 + i] + mid[i] + right[i] * (u - 0.5) * 0.118 + up[i] * (0.5 - v) * 0.084,
        )
      },
      [u, v],
    )
  return { ...b, raise, slate, point, stick, reach, frames, move, press, click, look, enter, use, game }
}

// The station as laid out in game/hands.blood for a right-handed stylist
// whose eyes are at 1.34 m.
const turn = (p, yaw, pitch) => {
  const [x, y, z] = p
  const [cx, sx, cy, sy] = [Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)]
  const b = [x, cx * y - sx * z, sx * y + cx * z]
  return [cy * b[0] + sy * b[2], b[1], -sy * b[0] + cy * b[2]]
}
const from = (at, yaw, pitch) => (x, y, z) =>
  turn([x, y, z], yaw, pitch).map((v, i) => v + at[i] + (i === 1 ? 1.34 : 0))
export const rack = from([0.354, -0.244, -0.395], -0.71, -0.61)
export const slot = (i, z = 0.01) => rack(i % 2 ? 0.081 : -0.081, 0.104 - Math.floor(i / 2) * 0.084, z)
export const tab = (i, z = 0) => rack((i - 1.5) * 0.0805, -0.135, z)
export const shelf = from([-0.345, -0.35, -0.35], 0.66, 0)
export const bell = shelf(0.078, 0.04, 0.028)
export const camera = shelf(-0.066, 0.041, 0.022)
export const card = (u, v, z = 0) =>
  from([-0.392, -0.17, -0.436], 0.71, -0.33)((u - 0.5) * 0.23, (0.5 - v) * 0.3, z)
export const board = (u, v, z = 0) => from([0, 0.3, -0.88], 0, 0.33)((u - 0.5) * 0.5, (0.5 - v) * 0.25, z)
