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
    assert.equal(starts.length, 1, k)
  }
})
