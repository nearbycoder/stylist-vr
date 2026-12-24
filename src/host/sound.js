// All playable sound is recorded material generated with the Sound plugin.
// No oscillators, artificial clicks or page-origin microphone permissions.
const clips = {
  snip: [0.315, 0.44],
  brush: [0, 1.16],
  clipper: [0, 3.43],
  dryer: [0, 4.43],
  spritz: [0, 0.37],
  iron: [0.094, 1.1],
  clip: [0.16, 0.59],
  lather: [0, 1.62],
  rinse: [0, 4.1],
  mix: [0, 1.23],
  shutter: [0.23, 0.62],
  room: [0, 19],
}
const motors = ['dryer', 'clipper', 'rinse']
const saved = new Map()
const files = Object.keys(clips)

export class Soundstage {
  constructor(prefs, base = './') {
    this.base = base
    this.prefs = prefs
    this.last = {}
    this.voices = new Map()
    this.active = false
    this.relax = false
    this.hidden = false
  }
  arm() {
    if (!globalThis.AudioContext) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.hidden) this.ctx.resume().catch(() => {})
      return
    }
    try {
      this.ctx = new AudioContext({ latencyHint: 'interactive' })
      this.master = this.ctx.createGain()
      this.master.connect(this.ctx.destination)
      this.ambience = this.ctx.createGain()
      this.ambience.connect(this.master)
      this.mix()
      this.ctx.resume().catch(() => {})
      for (const key of files) this.load(key)
      this.room()
    } catch {
      this.ctx = null
    }
  }
  load(key) {
    if (!saved.has(key))
      saved.set(
        key,
        fetch(this.base + 'audio/' + key + '.mp3')
          .then((r) => r.arrayBuffer())
          .then((data) => this.ctx.decodeAudioData(data))
          .catch(() => null),
      )
    return saved.get(key)
  }
  async room() {
    const buffer = await this.load('room')
    if (!buffer || !this.ctx) return
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    src.connect(this.ambience)
    src.start()
  }
  mix() {
    if (!this.ctx) return
    this.master.gain.setTargetAtTime(this.hidden ? 0 : this.prefs.volume * 0.8, this.ctx.currentTime, 0.03)
    this.ambience.gain.setTargetAtTime(
      this.prefs.room * (this.relax ? 0.28 : 0.38),
      this.ctx.currentTime,
      0.05,
    )
  }
  mute(hidden) {
    if (!this.ctx) return
    this.hidden = hidden
    this.mix()
    if (hidden) this.release()
  }
  follow(b) {
    const ctx = this.ctx
    if (!ctx || this.hidden) return
    const l = ctx.listener
    if (l.positionX) {
      l.positionX.value = b[26]
      l.positionY.value = b[27]
      l.positionZ.value = b[28]
      l.forwardX.value = b[29]
      l.forwardY.value = b[30]
      l.forwardZ.value = b[31]
      l.upX.value = b[32]
      l.upY.value = b[33]
      l.upZ.value = b[34]
    } else {
      l.setPosition(b[26], b[27], b[28])
      l.setOrientation(b[29], b[30], b[31], b[32], b[33], b[34])
    }
    if (this.active?.panner && b[4]) this.position(this.active.panner, b.subarray(21, 24))
    if (this.active && this.active.expires < ctx.currentTime) this.release()
  }
  position(panner, p) {
    if (!panner.positionX) {
      panner.setPosition(...p)
      return
    }
    panner.positionX.value = p[0]
    panner.positionY.value = p[1]
    panner.positionZ.value = p[2]
  }
  release() {
    if (!this.active) return
    const { src, gain } = this.active
    gain.gain.cancelScheduledValues(this.ctx.currentTime)
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.043)
    src.stop(this.ctx.currentTime + 0.17)
    this.active = false
  }
  async play(key, at = null, strength = 0.75) {
    const ctx = this.ctx
    if (!ctx || this.hidden || !clips[key] || !this.prefs.volume) return
    const motor = motors.includes(key)
    const now = ctx.currentTime
    if (motor && this.active?.key === key) {
      this.active.expires = now + 0.64
      return
    }
    if (now - (this.last[key] ?? -2) < (this.relax ? 0.61 : 0.46) * clips[key][1]) return
    this.last[key] = now
    const buffer = await this.load(key)
    if (!buffer || this.hidden || ctx.currentTime - now > 0.7) return
    if (motor) this.release()
    const [offset, len] = clips[key]
    const src = ctx.createBufferSource(),
      gain = ctx.createGain()
    src.buffer = buffer
    src.connect(gain)
    const panner = at ? ctx.createPanner() : null
    if (panner) {
      panner.panningModel = 'HRTF'
      panner.refDistance = 0.68
      panner.rolloffFactor = 0.42
      this.position(panner, at)
      gain.connect(panner)
      panner.connect(this.master)
    } else gain.connect(this.master)
    const t = ctx.currentTime
    const peak = Math.min(1, strength * (this.relax ? 1.17 : 1))
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(peak, t + 0.012)
    if (motor) {
      src.loop = true
      src.loopStart = 0.51
      src.loopEnd = buffer.duration - 0.47
      this.active = { key, gain, panner, src, expires: t + 0.74 }
      src.start(t, offset)
    } else {
      gain.gain.setValueAtTime(peak, t + len - 0.14)
      gain.gain.linearRampToValueAtTime(0, t + len - 0.005)
      src.start(t, offset, len)
    }
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
      panner?.disconnect()
    }
  }
}
