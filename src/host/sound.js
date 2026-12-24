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
export const records = ['Off', 'Evening set', 'Bossa', 'Felt piano']
const albums = [null, 'evening', 'bossa', 'piano']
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
      this.music = this.ctx.createGain()
      this.music.gain.value = 0
      this.music.connect(this.master)
      this.air = this.hall()
      this.mix()
      this.ctx.resume().catch(() => {})
      this.prepare(this.selected || 'brush')
      this.load('clip')
      this.load('snip')
    } catch {
      this.ctx = null
    }
  }
  // The room answers. A short, dark tail glues the tools and voices to it.
  hall() {
    const { ctx } = this
    if (!ctx.createConvolver) return this.master
    const rate = ctx.sampleRate,
      n = Math.floor(rate * 0.62)
    const tail = ctx.createBuffer(2, n, rate)
    for (let side = 0; side < 2; side++) {
      const data = tail.getChannelData(side)
      let low = 0
      for (let i = 0; i < n; i++) {
        const t = i / rate
        // The tail loses its brightness as it fades.
        low += (Math.random() * 2 - 1 - low) * (0.62 - 0.5 * (i / n))
        data[i] = low * Math.exp(-t * 9.5) * (t < 0.009 ? t / 0.009 : 1)
      }
    }
    const send = ctx.createGain(),
      room = ctx.createConvolver()
    send.gain.value = 0.2
    room.buffer = tail
    send.connect(room)
    room.connect(this.master)
    return send
  }
  // ---- the client's voice, from where they sit
  async say(key, pitch = 1, at = null) {
    const { ctx } = this
    if (!ctx || this.hidden || !this.prefs.volume || !this.prefs.voice) return 0
    this.quiet()
    const talk = (this.talk = { key })
    const buffer = await this.load(key)
    if (this.talk !== talk || !buffer || this.hidden || this.line) {
      if (this.talk === talk) this.talk = null
      return 0
    }
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      panner = ctx.createPanner(),
      meter = ctx.createAnalyser()
    src.buffer = buffer
    src.playbackRate.value = pitch
    meter.fftSize = 512
    panner.panningModel = 'HRTF'
    panner.refDistance = 0.8
    panner.rolloffFactor = 0.7
    if (at) this.position(panner, at)
    src.connect(meter)
    src.connect(gain)
    gain.connect(panner)
    panner.connect(this.master)
    if (this.air) panner.connect(this.air)
    Object.assign(talk, {
      src,
      gain,
      panner,
      meter,
      wave: new Float32Array(meter.fftSize),
      bands: new Uint8Array(meter.frequencyBinCount),
      open: 0,
      round: 0,
    })
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
      panner.disconnect()
      this.buffers.delete(key)
      if (this.talk === talk) {
        this.talk = null
        this.mix()
      }
    }
    src.start()
    this.duck()
    return buffer.duration / pitch
  }
  // How open the mouth is this moment, and where the voice comes from.
  voice(at) {
    const { talk } = this
    if (!talk?.meter) return 0
    this.position(talk.panner, at)
    talk.meter.getFloatTimeDomainData(talk.wave)
    let sum = 0
    for (const x of talk.wave) sum += x * x
    const loud = Math.min(1, Math.max(0, Math.sqrt(sum / talk.wave.length) - 0.011) * 7.5)
    // Lips open quickly and close a little later.
    // "Oh" and "oo" keep their energy low. Wide vowels and hisses do not.
    talk.meter.getByteFrequencyData(talk.bands)
    let low = 0,
      high = 0
    for (let i = 3; i < 16; i++) low += talk.bands[i]
    for (let i = 24; i < 62; i++) high += talk.bands[i]
    const dark = low / 13 - (high / 38) * 1.25
    talk.round += (Math.min(1, Math.max(0, (dark - 62) / 70)) * Math.min(1, loud * 2.2) - talk.round) * 0.35
    talk.open += (loud - talk.open) * (loud > talk.open ? 0.62 : 0.3)
    return talk.open
  }
  quiet() {
    const { talk } = this
    this.talk = null
    if (!talk?.src) return
    talk.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
    talk.src.stop(this.ctx.currentTime + 0.25)
  }
  duck() {
    if (!this.music) return
    const speaking = this.line || this.talk
    const t = this.ctx.currentTime
    const level = this.hidden ? 0 : (this.prefs.score ?? 0.5) * 0.5 * (this.lull ?? 1)
    this.music.gain.setTargetAtTime(level * (speaking ? 0.42 : 1), t, speaking ? 0.16 : 0.7)
  }
  // ---- the record on the radio
  async tune(id) {
    const key = albums[id] ? 'music/' + albums[id] : null
    if (!this.ctx || this.record === key) return
    this.record = key
    const { playing } = this
    this.playing = null
    const t = this.ctx.currentTime
    if (playing) {
      playing.gain.gain.setTargetAtTime(0, t, 0.18)
      playing.src.stop(t + 1)
      this.buffers.delete(playing.key)
    }
    if (!key) return
    const audio = await this.load(key)
    if (this.record !== key || !audio) return
    const src = this.ctx.createBufferSource(),
      gain = this.ctx.createGain()
    src.buffer = audio
    src.loop = true
    gain.gain.setValueAtTime(0, this.ctx.currentTime)
    gain.gain.setTargetAtTime(1, this.ctx.currentTime, playing ? 0.25 : 1.1)
    src.connect(gain)
    gain.connect(this.music)
    src.onended = () => {
      src.disconnect()
      gain.disconnect()
    }
    src.start()
    this.playing = { key, src, gain }
    this.duck()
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
  // The monogram answers a touch, and the salon wakes up around it.
  welcome() {
    this.strike(
      [
        [392, 0.3, 2.6],
        [587.3, 0.26, 2.6, 0.1],
        [784, 0.24, 2.8, 0.2],
        [1174.7, 0.16, 3, 0.32],
        [1568, 0.1, 3.2, 0.46],
      ],
      0.42,
    )
  }
  // The band drops out for the mirror, and comes back with the verdict.
  hushMusic(level) {
    this.lull = level
    this.duck()
  }
  swell() {
    const { ctx } = this
    if (!ctx || this.hidden || !this.prefs.volume) return
    const t = ctx.currentTime
    const out = ctx.createGain(),
      soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.setValueAtTime(260, t)
    soft.frequency.exponentialRampToValueAtTime(2600, t + 5.2)
    out.gain.setValueAtTime(0.0001, t)
    out.gain.exponentialRampToValueAtTime(0.075, t + 3.4)
    out.gain.setTargetAtTime(0, t + 5.3, 0.16)
    soft.connect(out)
    out.connect(this.master)
    if (this.air) out.connect(this.air)
    // An open chord that never says which way it will resolve.
    for (const [hz, bend] of [
      [98, -4],
      [146.8, 3],
      [196, -3],
      [293.7, 5],
      [440, -6],
    ]) {
      const tone = ctx.createOscillator()
      tone.type = 'sawtooth'
      tone.frequency.value = hz
      tone.detune.value = bend
      tone.connect(soft)
      tone.start(t)
      tone.stop(t + 6.4)
      if (hz === 98) tone.onended = () => out.disconnect()
    }
  }
  verdict(mood) {
    const chord = {
      wow: [
        [392, 0.3, 2.4],
        [523.3, 0.3, 2.4, 0.08],
        [659.3, 0.28, 2.6, 0.16],
        [784, 0.26, 2.8, 0.24],
        [1046.5, 0.24, 3.2, 0.32],
        [1568, 0.14, 3.4, 0.4],
        [2093, 0.09, 3.4, 0.48],
      ],
      good: [
        [392, 0.28, 1.8],
        [523.3, 0.26, 2, 0.1],
        [784, 0.22, 2.2, 0.2],
      ],
      mixed: [
        [392, 0.24, 1.6],
        [440, 0.2, 1.8, 0.18],
      ],
      bad: [
        [311.1, 0.26, 1.5],
        [233.1, 0.26, 2, 0.26],
      ],
    }[mood]
    this.strike(chord, 0.5)
  }
  coin(i = 0) {
    const lift = 1 + 0.045 * (i % 5)
    this.strike(
      [
        [3951 * lift, 0.24, 0.32],
        [5274 * lift, 0.2, 0.42, 0.012],
        [8372 * lift, 0.07, 0.16],
      ],
      0.3,
    )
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
    this.quiet()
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
    // With a body in the room her voice comes from it.
    const panner = this.podium ? ctx.createPanner() : null
    if (panner) {
      const meter = ctx.createAnalyser()
      meter.fftSize = 512
      src.connect(meter)
      panner.panningModel = 'HRTF'
      panner.refDistance = 1.3
      panner.rolloffFactor = 0.35
      this.position(panner, this.podium())
      gain.connect(panner)
      panner.connect(this.master)
      if (this.air) panner.connect(this.air)
      Object.assign(line, { panner, meter, wave: new Float32Array(512), open: 0 })
    } else gain.connect(this.master)
    Object.assign(line, { src, gain })
    this.ambience.gain.setTargetAtTime(this.prefs.room * 0.3, ctx.currentTime, 0.2)
    this.duck()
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
  // How open Odette's mouth is.
  tutor() {
    const { line } = this
    if (!line?.meter) return 0
    if (this.podium) this.position(line.panner, this.podium())
    line.meter.getFloatTimeDomainData(line.wave)
    let sum = 0
    for (const x of line.wave) sum += x * x
    const loud = Math.min(1, Math.max(0, Math.sqrt(sum / 512) - 0.011) * 7)
    line.open += (loud - line.open) * (loud > line.open ? 0.6 : 0.3)
    return line.open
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
    this.duck()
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
      this.quiet()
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
      if (this.air) panner.connect(this.air)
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
