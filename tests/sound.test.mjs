import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Soundstage } from '../src/host/sound.js'
import { StylistInput } from '../src/host/input.js'
import { tools } from '../content/catalog.js'
import { stat } from 'node:fs/promises'

function param() {
  return {
    value: 0,
    setTargetAtTime(v) {
      this.value = v
    },
    setValueAtTime(v) {
      this.value = v
    },
    linearRampToValueAtTime(v) {
      this.value = v
    },
    cancelScheduledValues() {},
  }
}

const node = () => ({
  disconnect() {},
  connect(dst) {
    this.destination = dst
  },
})
function rig() {
  const starts = []
  const s = new Soundstage({ volume: 1, room: 0.4, ambience: 0 })
  s.ctx = {
    state: 'running',
    currentTime: 1,
    createBufferSource: () => ({
      ...node(),
      playbackRate: param(),
      start(...props) {
        this.began = props
        starts.push(this)
      },
      stop(t) {
        this.stopped = t
      },
    }),
    createGain: () => ({ ...node(), gain: param() }),
    createPanner: () => ({ ...node(), positionX: param(), positionY: param(), positionZ: param() }),
  }
  s.master = s.ctx.createGain()
  s.effects = s.ctx.createGain()
  s.music = s.ctx.createGain()
  s.score = s.ctx.createGain()
  s.ambience = s.ctx.createGain()
  s.load = async (key) => ({ duration: 3.8, key })
  return { s, starts }
}

test('a quick release during loading cancels motor start and the next press can sound immediately', async () => {
  const { s, starts } = rig()
  const launch = s.play('dryer', [0.1, 1, 0])
  s.release()
  await launch
  assert.equal(starts.length, 0)
  await s.play('dryer', [0.1, 1, 0])
  assert.equal(starts.length, 1)
  assert.equal(starts[0].loop, true)
  await s.play('dryer', [0.14, 1, 0.01], 0.6, 0.4)
  assert.equal(starts.length, 1)
  assert.equal(s.active.panner.panningModel, 'HRTF')
  assert.equal(s.active.panner.positionX.value, 0.14)
  s.release()
  assert.ok(starts[0].stopped > 1 && starts[0].stopped < 1.25)
  s.ctx.currentTime += 0.15
  await s.play('dryer')
  assert.equal(starts.length, 2)
  s.mute(true)
  await s.play('clipper')
  assert.equal(starts.length, 2)
  assert.ok(starts[1].stopped)
})
test('changing ambience crossfades from the previous choice and ignores stale decodes', async () => {
  const { s, starts } = rig()
  await s.room()
  assert.equal(starts[0].buffer.key, 'room')
  const loaded = s.load
  let finish
  s.load = (k) =>
    new Promise((res) => {
      finish = () => res({ key: k, duration: 18 })
    })
  s.prefs.ambience = 1
  const early = s.room()
  s.prefs.ambience = 2
  s.load = loaded
  await s.room()
  finish()
  await early
  assert.equal(starts.length, 2)
  assert.equal(starts[1].buffer.key, 'courtyard')
  assert.ok(starts[0].stopped > 1.2)
  await s.room()
  assert.equal(starts.length, 2)
  s.prefs.room = 0
  await s.room()
  assert.ok(starts[1].stopped)
})

test('different shears alternate recorded transients and damp hair switches the brush recording', async () => {
  const { s, starts } = rig()
  await s.play('thin')
  await s.play('thin')
  assert.equal(starts.length, 1)
  s.ctx.currentTime += 0.6
  await s.play('thin')
  assert.equal(starts.length, 2)
  assert.notEqual(starts[0].began[1], starts[1].began[1])
  const i = Object.create(StylistInput.prototype)
  const played = []
  i.game = { studio: { prefs: { haptics: 0 } }, sound: { play: (k) => played.push(k) } }
  i.e = { feedback: new Float32Array(64) }
  i.effect([0, 1, 0], 1, 4, 5)
  i.e.feedback[42] = 1
  i.effect([0, 1, 0], 1, 4, 5)
  i.effect([0, 1, 0], 1, 5, 18)
  assert.deepEqual(played, ['brush', 'damp', 'foil'])
  for (const k of new Set(tools.map((t) => t.sound))) {
    assert.ok((await stat('public/audio/' + k + '.mp3')).size > 5000, k)
    const { s, starts } = rig()
    await s.play(k)
    if (k === 'clipper' || k === 'detail') {
      assert.deepEqual(
        starts.map(({ buffer }) => buffer.key),
        ['chair', k],
      )
      assert.equal(starts[1].loop, true)
    } else assert.equal(starts.length, 1, k)
  }
})

test('one record survives rapid A-B-A switches, a failed selection is retryable', async () => {
  const { s, starts } = rig()
  const loaded = s.load
  let complete
  const pending = new Promise((resolve) => {
    complete = resolve
  })
  s.load = async (key) => {
    await pending
    return loaded(key)
  }
  const switches = [s.tune(4), s.tune(2), s.tune(4)]
  complete()
  await Promise.all(switches)
  assert.deepEqual(
    starts.map((src) => src.buffer.key),
    ['music/apricot'],
  )
  assert.equal(starts[0].loop, true)
  s.load = async () => null
  await s.tune(3)
  assert.equal(s.record, null)
  assert.ok(starts[0].stopped)
  s.load = loaded
  await s.tune(3)
  assert.equal(s.playing.key, 'music/piano')
  s.prefs.score = 0
  s.mix()
  assert.equal(s.playing, null)
  assert.equal(s.station, 3)
})

test('failed speech never blocks a guest, muted and replaced cues cannot start after decode', async () => {
  const { s, starts } = rig()
  s.prefs.voice = true
  s.prefs.room = 0
  const take = { offset: 8, duration: 3.76 }
  const loaded = s.load
  s.load = async () => null
  await s.speak('welcome')
  assert.equal(s.line, null)
  let finish
  s.load = () =>
    new Promise((resolve) => {
      finish = resolve
    })
  const late = s.speak('mood', take)
  s.prefs.voice = false
  s.mix()
  s.prefs.voice = true
  finish({ duration: 27.2 })
  await late
  assert.equal(starts.length, 0)
  s.load = loaded
  s.podium = () => {
    throw Error('The host is not Odette')
  }
  await s.speak('mood', take)
  assert.equal(starts[0].buffer.key, 'desk')
  assert.deepEqual(starts[0].began, [0, 8, 3.76])
  assert.ok(!s.line.meter)
  assert.equal(s.effects.gain.value, 0.6)
  s.reset()
  assert.ok(starts[0].stopped)
  assert.equal(s.line, null)
  assert.ok(Math.abs(s.music.gain.value - 0.25) < 0.001)
  assert.equal(s.effects.gain.value, 1)
})

test('two close snips and comb strokes alternate with the original takes', async () => {
  const { s, starts } = rig()
  for (const key of ['snip', 'comb']) {
    for (let n = 0; n < 4; n++) {
      await s.play(key)
      await s.play(key)
      s.ctx.currentTime += 1
    }
    assert.deepEqual(
      starts.splice(0).map((src) => [src.buffer.key, src.began[1]]),
      key === 'snip'
        ? [
            ['chair', 0],
            ['chair', 0.3],
            ['snip', 0.315],
            ['snip', 0.994],
          ]
        : [
            ['chair', 0.6],
            ['chair', 1.6],
            ['comb', 0.105],
            ['comb', 1.769],
          ],
    )
  }
  s.load = async (key) => (key === 'chair' ? null : { duration: 4, key })
  await s.play('snip')
  assert.equal(starts[0].buffer.key, 'snip')
})

test('one clipper has one switch per edge, its own hand and an audio-clock deadline', async () => {
  const { s, starts } = rig()
  const contact = () => s.play('clipper', [0, 1.2, -0.5], 0.5, 0.2, 1)
  await contact()
  const motor = starts[1]
  assert.deepEqual(
    starts.map((src) => src.buffer.key),
    ['chair', 'clipper'],
  )
  assert.equal(starts[0].began[1], 2.5)
  assert.ok(motor.stopped > 1.5 && motor.stopped < 1.7)
  s.ctx.currentTime += 0.27
  await contact()
  assert.ok(motor.stopped > 1.7 && motor.stopped < 1.9)
  s.release(0)
  assert.equal(s.active.src, motor)
  assert.equal(starts.length, 2)
  s.release(1)
  s.release(1)
  assert.equal(s.active, false)
  assert.equal(starts.length, 3)
  assert.equal(starts[2].began[1], 2.8)
  assert.ok(motor.stopped < 1.5)
  s.prefs.effects = 0
  s.prefs.room = 0
  s.mix()
  await contact()
  await s.play('snip')
  assert.equal(starts.length, 3)
  assert.equal(s.transients.size, 0)
})

test('suspended live audio drops transient cues and a slow switch cannot delay the original motor', async () => {
  const { s, starts } = rig()
  s.ctx.state = 'suspended'
  s.prefs.voice = true
  s.ring()
  await s.speak('smooth', { offset: 16, duration: 2.93 })
  await s.play('brush')
  assert.equal(starts.length, 0)
  assert.equal(s.line, null)
  s.ctx.state = 'running'
  const load = s.load
  let finish
  s.load = (key) =>
    key === 'chair'
      ? new Promise((resolve) => {
          finish = resolve
        })
      : load(key)
  await s.play('clipper')
  assert.equal(s.active.src.buffer.key, 'clipper')
  finish({ duration: 3.7 })
  s.release()
  assert.equal(starts.length, 1)
})
