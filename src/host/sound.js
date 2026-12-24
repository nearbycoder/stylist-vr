// Offsets and lengths address separate actions in the original Sound takes.
// Each loop is joined in the recording's interior by scripts/prepare-audio.mjs.
export const takes = {
  snip: [
    [0.315, 0.28],
    [0.994, 0.28],
  ],
  thin: [
    [0.174, 0.25],
    [1.015, 0.26],
    [1.855, 0.29],
  ],
  razor: [
    [0.557, 0.728],
    [1.298, 0.742],
  ],
  comb: [
    [0.105, 0.84],
    [1.769, 0.821],
  ],
  brush: [
    [0.41, 1.09],
    [1.675, 1.208],
  ],
  damp: [
    [0.416, 1.11],
    [2.036, 1.006],
  ],
  spritz: [
    [0.055, 0.34],
    [0.442, 0.37],
  ],
  iron: [
    [0.086, 0.58],
    [1.172, 0.44],
  ],
  clip: [
    [0.148, 0.35],
    [1.012, 0.36],
  ],
  lather: [
    [0.53, 1.395],
    [1.87, 1.208],
  ],
  mix: [
    [0.036, 0.968],
    [1.302, 1.09],
  ],
  foil: [[0.058, 1.26]],
  paint: [
    [0.119, 0.43],
    [0.58, 0.486],
    [0.98, 0.472],
  ],
  pump: [[0.18, 1.056]],
  pin: [[0.196, 0.523]],
  shutter: [[0.202, 0.456]],
}
export const motors = ['dryer', 'diffuse', 'clipper', 'detail', 'rinse']
const atmospheres = ['room', 'rain', 'courtyard']
export const ambienceNames = ['Salon', 'Rain', 'Garden']

export class Soundstage {
  constructor(prefs, base = './') {
    this.base = base
    this.prefs = prefs
    this.last = {}
    this.buffers = new Map()
    this.counts = {}
    this.environment = null
    this.roomKey = null
    this.pending = null
    this.ticket = 0
    this.muteTicket = 0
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
      this.prepare(this.selected || 'brush')
      this.load('clip')
      this.load('snip')
    } catch {
      this.ctx = null
    }
  }
  prepare(key) {
    this.selected = key
    if (!this.ctx || !this.prefs.volume) return
    this.load(key)
    if (key === 'brush' || key === 'comb') this.load('damp')
    if (key === 'paint' || key === 'foil') this.load('mix')
  }
  load(key) {
    // Decode on demand. A demonstration on the marketing page does not
    // allocate the full salon library or any unused room recordings.
    if (!this.buffers.has(key)) {
      this.buffers.set(
        key,
        fetch(this.base + 'audio/' + key + '.mp3')
          .then((r) => {
            if (!r.ok) throw Error('Unavailable foley')
            return r.arrayBuffer()
          })
          .then((data) => this.ctx.decodeAudioData(data))
          .catch(() => {
            this.buffers.delete(key)
            return null
          }),
      )
    }
    return this.buffers.get(key)
  }
  // Struck metal is a handful of partials, so the bell needs no recording.
  strike(partials, strength, at = null) {
    const ctx = this.ctx
    if (!ctx || this.hidden || !this.prefs.volume) return
    const t = ctx.currentTime
    for (const [hz, gain, length, wait = 0] of partials) {
      const tone = ctx.createOscillator(),
        amp = ctx.createGain()
      tone.frequency.value = hz
      amp.gain.setValueAtTime(0, t + wait)
      amp.gain.linearRampToValueAtTime(gain * strength, t + wait + 0.004)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + wait + length)
      tone.connect(amp)
      amp.connect(this.master)
      tone.onended = () => amp.disconnect()
      tone.start(t + wait)
      tone.stop(t + wait + length + 0.02)
    }
  }
  ring() {
    this.strike(
      [
        [2093, 0.5, 1.7],
        [2101, 0.3, 1.5],
        [4186, 0.16, 0.8],
        [5588, 0.13, 0.55],
        [7902, 0.05, 0.25],
      ],
      0.34,
    )
  }
  chime() {
    this.strike(
      [
        [784, 0.3, 0.7],
        [1175, 0.3, 0.9, 0.09],
        [1568, 0.22, 1.1, 0.18],
      ],
      0.3,
    )
  }
  // Odette's voice. A new line replaces the last one, and the room drops back.
  async speak(id) {
    this.hush()
    const ctx = this.ctx
    if (!ctx || !this.prefs.volume || !this.prefs.voice) return
    const line = (this.line = { id })
    const buffer = await this.load('voice/' + id)
    if (this.line !== line || !buffer || this.hidden) return
    const src = ctx.createBufferSource(),
      gain = ctx.createGain()
    src.buffer = buffer
    gain.gain.value = 0.95
    src.connect(gain)
    gain.connect(this.master)
    Object.assign(line, { src, gain })
    this.ambience.gain.setTargetAtTime(this.prefs.room * 0.3, ctx.currentTime, 0.2)
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
      this.buffers.delete('voice/' + id)
      if (this.line === line) {
        this.line = null
        this.mix()
      }
    }
    src.start()
  }
  hush() {
    const { line } = this
    this.line = null
    if (!line?.src) return
    const t = this.ctx.currentTime
    line.gain.gain.setTargetAtTime(0, t, 0.05)
    line.src.stop(t + 0.25)
    this.mix()
  }
  async room() {
    const ctx = this.ctx
    if (!ctx) return
    const key =
      !this.hidden && this.prefs.room && this.prefs.volume ? atmospheres[this.prefs.ambience] || 'room' : null
    if (key === this.roomKey) return
    this.roomKey = key
    const id = ++this.ticket
    const audio = key ? await this.load(key) : null
    if (id !== this.ticket) {
      if (key !== this.roomKey) this.buffers.delete(key)
      return
    }
    if (key && !audio) {
      this.roomKey = null
      return
    }
    const t = ctx.currentTime
    const last = this.environment
    if (last) {
      this.environment = null
      last.gain.gain.setTargetAtTime(0, t, 0.155)
      last.src.stop(t + 0.82)
      if (last.key !== key) this.buffers.delete(last.key)
    }
    if (!audio) return
    const src = ctx.createBufferSource(),
      gain = ctx.createGain()
    src.buffer = audio
    src.loop = true
    gain.gain.setValueAtTime(0, t)
    gain.gain.setTargetAtTime(1, t, 0.19)
    src.connect(gain)
    gain.connect(this.ambience)
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
    }
    this.environment = { key, src, gain }
    src.start(t)
  }
  mix() {
    if (!this.ctx) return
    this.master.gain.setTargetAtTime(this.hidden ? 0 : this.prefs.volume * 0.8, this.ctx.currentTime, 0.03)
    this.ambience.gain.setTargetAtTime(
      this.prefs.room * (this.relax ? 0.65 : 0.72),
      this.ctx.currentTime,
      0.05,
    )
    this.room()
  }
  mute(hidden) {
    if (!this.ctx) return
    this.hidden = hidden
    this.mix()
    if (hidden) {
      this.muteTicket++
      this.release()
      this.hush()
    }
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
    // A finger can leave the lock while the first sample is decoding.
    // The eventual load completion must not resurrect the released tool.
    this.pending = null
    if (!this.active) return
    const { src, gain } = this.active
    const t = this.ctx.currentTime
    gain.gain.cancelScheduledValues(t)
    gain.gain.setTargetAtTime(0, t, 0.036)
    src.stop(t + 0.177)
    this.active = false
  }
  async play(key, at = null, strength = 0.75, resistance = 0.4) {
    const ctx = this.ctx
    const motor = motors.includes(key)
    if (!ctx || this.hidden || (!motor && !takes[key]) || !this.prefs.volume) return
    const now = ctx.currentTime
    const peak = Math.min(1, strength * (this.relax ? 1.13 : 1))
    const speed = 1.02 - 0.057 * resistance
    if (motor && this.active?.key === key) {
      const current = this.active
      current.expires = now + 0.38
      if (at && current.panner) this.position(current.panner, at)
      current.src.playbackRate.setTargetAtTime(speed, now, 0.07)
      current.gain.gain.setTargetAtTime(peak, now, 0.04)
      return
    }
    const i = this.counts[key] || 0
    const [offset, len] = motor ? [0, 0] : takes[key][i % takes[key].length]
    if (!motor && now - (this.last[key] ?? -2) < Math.max(0.115, (this.relax ? 0.69 : 0.57) * len)) return
    const pending = { key }
    if (motor) {
      if (this.pending?.key === key) return
      this.release()
      this.pending = pending
    } else this.last[key] = now
    const stamp = this.muteTicket
    const buffer = await this.load(key)
    if (motor) {
      if (this.pending !== pending) return
      this.pending = null
    }
    if (
      !buffer ||
      this.hidden ||
      !this.prefs.volume ||
      stamp !== this.muteTicket ||
      ctx.currentTime - now > 0.53
    )
      return
    this.counts[key] = i + 1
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
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
      panner?.disconnect()
    }
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(peak, t + (motor ? 0.042 : 0.007))
    if (motor) {
      src.loop = true
      src.playbackRate.value = speed
      this.active = { key, gain, panner, src, expires: t + 0.5 }
      src.start(t)
    } else {
      // Pitch variation comes from the speed of the recorded stroke.
      // Web Audio takes the source duration before playback-rate scaling.
      const rate = key === 'shutter' ? 1 : speed + ((i % 3) - 1) * 0.013
      src.playbackRate.value = rate
      const duration = Math.min(buffer.duration - offset, len) / rate
      gain.gain.setValueAtTime(peak, t + duration - Math.min(0.108, duration * 0.38))
      gain.gain.linearRampToValueAtTime(0, t + duration - 0.004)
      src.start(t, offset, len)
    }
  }
}
