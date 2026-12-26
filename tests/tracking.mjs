// Keep the WebXR source and gamepad connected. Only the optical tracking
// goes away, as when a controller disappears behind the other wrist.
import assert from 'node:assert/strict'
import { headset } from './xr.mjs'
import * as A from '../vendor/blood-xr/host/abi.js'

const t = await headset()
const { game, frames, page } = t
const hide = async (side, grip, aim) => {
  await page.evaluate(
    ([side, grip, aim]) => {
      missing[side] = { grip, aim }
    },
    [side, grip, aim],
  )
  await frames(2)
}
const input = (hand) =>
  game((g, at) => Array.from(g.e.x.input.slice(at, at + 8)), A.IN_HANDS + hand * A.HAND_STRIDE)
const work = () => game((g) => g.e.grade().work)
const pos = () => game((g) => Array.from(g.e.feedback.slice(26, 29)))
const seat = async (near) => {
  await game((g, near) => {
    g.preference('handsOn', near)
    if (g.panelOpen) g.togglePanel()
    g.next(g.studio.offer(1, 952, 1))
    g.e.controls[0] = 0
    g.e.controls[9] = 1
    g.choose({ tool: 0, length: 0.08 })
  }, near)
  await frames(10)
}
try {
  await t.enter()
  await game((g) => {
    g.lesson.finish(true)
    g.preference('lowMotion', true)
    g.switchMode(1)
  })
  await page.evaluate(() => {
    window.missing = {}
    const fillPoses = XRFrame.prototype.fillPoses
    XRFrame.prototype.fillPoses = function (joints, base, out) {
      if (missing.right?.joints && joints[0] === headset.hands.right.inputSource.hand.get('wrist'))
        return false
      return fillPoses.call(this, joints, base, out)
    }
    const getPose = XRFrame.prototype.getPose
    XRFrame.prototype.getPose = function (space, base) {
      for (const source of this.session.inputSources) {
        const mask = missing[source.handedness]
        if ((mask?.grip && space === source.gripSpace) || (mask?.aim && space === source.targetRaySpace))
          return null
      }
      return getPose.call(this, space, base)
    }
  })
  for (const near of [true, false]) {
    await seat(near)
    const [height, depth] = await game((g) => [g.e.feedback[1], -g.e.feedback[3]])
    if (near) await t.reach('right', [0.107, height - 0.09, depth + 0.095], 'tip')
    else await t.point('right', [0.105, height - 0.05, depth + 0.065])
    assert.equal(await game((g, near) => g.e.feedback[near ? 97 : 4], near), 1, 'hover at an exposed lock')
    assert.equal(await work(), 0)
    await hide('right', true, true)
    await t.press('right', 1)
    const raw = await input(1)
    assert.equal(raw[A.HAND_KIND], A.HAND_CONTROLLER)
    assert.equal(raw[A.HAND_TRACKED], 0)
    assert.equal(raw[A.HAND_TRIGGER], 1)
    assert.equal(await work(), 0, 'no cut at the last pose')
    await frames(42)
    assert.equal(await work(), 0, 'no cut after tracking grace')
    await hide('right', false, false)
    await frames(4)
    assert.equal(await work(), 0, 'release the trigger before starting a new cut')
    await t.press('right', 0)
    await t.click('right')
    assert.ok((await work()) > 0, 'a fresh press cuts')
    await t.move('right', [0.34, 1.02, -0.1])
    console.log(near ? 'By hand' : 'By ray', 'tracking loss, release and fresh cut passed')
  }

  await seat(true)
  await game((g) => g.choose(4))
  await t.reach('right', [0.112, 1.36, -0.425], 'tip')
  const held = await game(
    (g) =>
      new Promise((resolve) => {
        // One missing frame in the middle of a pass, within the comb's grace.
        const id = g.studio.serials[1]
        missing.right = { grip: true, aim: true }
        headset.activeSession.requestAnimationFrame(() => {
          const absent = g.e.feedback[96] === 0 && g.e.feedback[105] === 0
          missing.right = null
          headset.activeSession.requestAnimationFrame(() => {
            resolve({
              absent,
              tool: g.hands.held[1]?.tool,
              same: g.studio.serials[1] === id,
              working: g.e.feedback[105],
            })
          })
        })
      }),
  )
  assert.deepEqual(held, { absent: true, tool: 4, same: true, working: 1 })
  await t.reach('right', [0.108, 1.16, -0.404], 'tip', { steps: 18 })
  assert.ok((await work()) > 0)
  await t.move('right', [0.36, 0.93, -0.13])
  // Look across the room so the chair cannot mask a drift.
  await t.look(-Math.PI / 2, 0)
  await frames(10)
  const start = await pos()
  await hide('left', true, true)
  await t.stick('left', 0, -1)
  await frames(42)
  const raw = await input(0)
  assert.equal(raw[A.HAND_KIND], A.HAND_CONTROLLER)
  assert.equal(raw[A.HAND_TRACKED], 0)
  assert.equal(raw[A.HAND_STICK_Y], -1)
  assert.deepEqual(await pos(), start, 'no drift even though the stick is still reporting forward')
  for (const pose of [A.TRACKED_AIM, A.TRACKED_GRIP]) {
    const before = await pos()
    await hide('left', pose === A.TRACKED_AIM, pose === A.TRACKED_GRIP)
    await frames(10)
    assert.equal((await input(0))[A.HAND_TRACKED], pose)
    assert.ok((await pos())[0] - before[0] > 0.025, 'either pose can drive locomotion')
  }
  await hide('left', true, true)
  const stopped = await pos()
  await frames(24)
  assert.deepEqual(await pos(), stopped, 'tracking loss stops a walk in progress')
  await t.stick('left', 0, 0)
  await hide('left', false, false)
  const facing = () => game((g) => Array.from(g.e.feedback.slice(29, 32)))
  await game((g) => g.preference('turn', 2))
  const initial = await facing()
  await t.stick('right', 1, 0)
  await frames(10)
  await hide('right', true, true)
  const frozen = await facing()
  assert.notDeepEqual(frozen, initial)
  await frames(10)
  assert.deepEqual(await facing(), frozen, 'tracking loss stops a smooth turn in progress')
  await t.stick('right', 0, 0)
  await hide('right', false, false)
  // Without walking, the left stick can also turn. An unseen right
  // controller must neither steer nor keep rearming the left snap.
  await game((g) => {
    g.preference('turn', 0)
    g.preference('movement', 2)
  })
  await hide('right', true, true)
  const straight = await facing()
  await t.stick('right', 1, 0)
  await frames(6)
  assert.deepEqual(await facing(), straight)
  await t.stick('left', 1, 0)
  await frames(4)
  const turn = await facing()
  assert.notDeepEqual(turn, straight)
  await frames(7)
  assert.deepEqual(await facing(), turn, 'one snap per push on the tracked controller')
  await t.stick('left', 0, 0)
  await t.stick('right', 0, 0)
  await hide('right', false, false)
  console.log('Comb held through one missed frame, no untracked drift, aim and grip recovery passed')

  // From a distance, a bare hand can point an L at the floor beside the
  // chair. Use the emulator's joints, keeping the source through a dropout.
  await t.look(0)
  await t.use('hands')
  await seat(false)
  await game((g) => {
    g.preference('movement', 0)
    g.preference('turn', 2)
    g.recenter()
  })
  const show = async (pose, pitch = 0, lean = 0, side = 'right') => {
    await page.evaluate(
      ([side, pose, x, z]) => {
        missing[side] = null
        const hand = headset.hands[side]
        hand.poseId = pose
        const a = Math.sin(x),
          b = Math.cos(x),
          c = Math.sin(z),
          d = Math.cos(z)
        hand.setPin({
          anchor: 'wrist',
          target: [side === 'right' ? 0.47 : -0.47, 1.03, -0.2],
          wristRotation: [a * d, -a * c, b * c, b * d],
        })
      },
      [side, pose, pitch / 2, ((side === 'right' ? -1 : 1) * (Math.PI / 2 + lean)) / 2],
    )
    await frames(30)
  }
  const aim = () => show('finger-gun', -1.02)
  const close = () => show('fist', -1.02)
  await show('open')
  const chair = await pos()
  await aim()
  await page.evaluate(() => {
    headset.hands.right.poseId = 'fist'
    // Only one closed sample reaches the tracker.
    headset.activeSession.requestAnimationFrame(() => {
      missing.right = { grip: true, aim: true, joints: true }
    })
  })
  await frames(10)
  assert.deepEqual((await input(1)).slice(0, 2), [A.HAND_TRACKED_HAND, 0])
  assert.deepEqual(await pos(), chair, 'missing samples cannot finish a teleport')
  await show('open')
  await aim()
  await close()
  assert.ok((await pos())[2] < chair[2] - 0.4, 'an observed close still lands beside the chair')
  await game((g) => g.recenter())
  await show('open')
  const forward = await facing()
  await show('thumbs-up')
  await show('thumbs-up', 0, 0.95)
  await page.evaluate(() => {
    missing.right = { grip: true, aim: true, joints: true }
  })
  await frames(2)
  const lost = await facing()
  assert.notDeepEqual(lost, forward, 'a raised then tilted thumb turns')
  await frames(7)
  assert.deepEqual(await facing(), lost)
  await show('thumbs-up', 0, 0.95)
  assert.deepEqual(await facing(), lost, 'a returning thumb needs a fresh upright gesture')
  await show('thumbs-up')
  await show('thumbs-up', 0, 0.95)
  assert.notDeepEqual(await facing(), lost, 'a fresh upright gesture restores steering')
  // Steering with the left hand can consume the entire turn. The right hand
  // must still lose its old gesture while it is out of sight.
  await show('thumbs-up', 0, 0, 'left')
  await show('thumbs-up', 0, 0.95, 'left')
  const both = await facing()
  await page.evaluate(() => {
    missing.right = { grip: true, aim: true, joints: true }
  })
  await frames(10)
  assert.notDeepEqual(await facing(), both, 'the tracked left thumb keeps steering')
  await show('thumbs-up', 0, 0.95)
  await show('open', 0, 0, 'left')
  const released = await facing()
  await frames(10)
  assert.deepEqual(await facing(), released, 'a returning thumb cannot take over the turn')
  await show('open')
  await game((g) => {
    g.preference('handsOn', true)
    g.recenter()
  })
  await aim()
  await close()
  await show('thumbs-up')
  await show('thumbs-up', 0, 0.95)
  assert.deepEqual(await pos(), chair, 'hands-on styling keeps the chair within reach')
  assert.deepEqual(await facing(), forward, 'hands-on gestures cannot turn the player')
  assert.deepEqual(t.errors, [])
  console.log('Hand teleport, lost joints, thumb steering and seated hands-on safeguards passed')
} catch (error) {
  await t.snap('tracking-failure').catch(() => {})
  throw error
} finally {
  await t.close()
}
