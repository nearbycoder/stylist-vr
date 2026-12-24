import { clients } from '../../content/catalog.js'
import { hello } from '../../content/reactions.js'
import { lines, voiceOf } from '../../content/voices.js'
import { clamp } from '../art/mesh.js'

const NOD = 1,
  TILT = 2
const cuts = new Set([0, 1, 2, 3, 21])
const suds = new Set([13, 14, 15, 16])
const warmth = { 6: 'dry', 7: 'dry', 8: 'heat', 9: 'heat' }
// Brows up and brows together, for lines with a face of their own.
const looks = {
  gasp: [1, 0],
  love1: [0.9, 0],
  love2: [0.8, 0],
  shock: [0.7, 0.8],
  quiet: [0.5, 0.35],
  meh: [0.6, 0.45],
  knot1: [0, 0.9],
  knot2: [0.4, 0.6],
  color1: [0.8, 0.2],
  much: [1, 0],
  chat1: [0.6, 0],
  chat3: [0.7, 0],
  photo: [0.8, 0],
}
// Lines a small child would not say.
const grown = new Set(['brush2', 'chat1', 'chat3'])

// The person in the chair. They answer what the stylist's hands do with their
// voice, face and posture, and otherwise mostly enjoy the quiet.
export class Guest {
  constructor(game) {
    this.g = game
    this.reset()
    game.on((type, value) => {
      if (game.xr) this.event(type, value)
    })
  }
  reset() {
    this.script = null
    this.waiting = false
    this.said = new Set()
    this.queue = null
    this.caption = null
    this.mood = 0
    this.cheer = 0
    this.lift = 0
    this.frown = 0
    this.strokes = 0
    this.close = false
    this.quiet = 40 + Math.random() * 25
    this.after = 0
    this.sore = 0
    this.long = this.length
  }
  get who() {
    return clients[this.g.visit.client]
  }
  get length() {
    return this.g.studio.stats?.[0]?.length ?? 0
  }
  get now() {
    return this.g.e.time
  }
  // One fresh line out of a few, or nothing when all have been said.
  pick(...ids) {
    const child = this.who.age === 'Child'
    const left = ids.filter((id) => !this.said.has(id) && !(child && grown.has(id)))
    return left[Math.floor(Math.random() * left.length)]
  }
  say(id, { wait = 0, patience = 2.5, gap = 7, sure = false } = {}) {
    if (!id || !lines[id] || !this.g.prefs.voice || this.waiting) return
    if (!sure && (this.queue || this.now < this.after)) return
    this.said.add(id)
    this.queue = { id, from: this.now + wait, until: this.now + wait + patience }
    this.after = this.now + wait + gap
  }
  gesture(kind) {
    this.g.e.controls[96] = kind
  }
  flinch(side) {
    this.g.e.controls[95] = side || 1
  }
  event(type, value) {
    const { g } = this
    const lesson = g.lesson?.running
    if (type === 'booking') {
      this.reset()
      const { studio } = g
      const opening = hello(g.visit, studio.wish, g.career && studio.regular(g.visit.client))
      if (!lesson && !g.booked)
        this.say(opening ?? this.pick('hello1', 'hello2', 'hello3'), { wait: 1.5, patience: 6, sure: true })
      return
    }
    if (type === 'ruffle') {
      this.cheer = Math.max(this.cheer, 0.3)
      if (!this.said.has('touch1') && !this.said.has('touch2')) {
        this.gesture(TILT)
        this.say(this.pick('touch1', 'touch2'), { wait: 0.4, gap: 9 })
      }
    }
    if (type === 'stroke') this.felt(value)
    if (type === 'edit' && !g.booked) {
      const now = this.length
      if (this.long - now > 0.07) this.say(this.pick('much'), { wait: 0.5 })
      this.long = now
      const { score } = g.studio.grade
      if (score > 72 && !this.close && !g.freedom) {
        this.close = true
        this.say(this.pick('near'), { wait: 0.8 })
      }
    }
    if (type === 'finish' && !this.waiting) {
      // From a distance there is no mirror moment, only the answer.
      const happy = (value?.score ?? 0) >= 90
      this.cheer = happy ? 1 : value?.passed ? 0.6 : 0
      if (value?.passed) this.gesture(NOD)
      const id = happy ? this.pick('love1', 'love2') : value?.passed ? 'like' : 'meh'
      this.say(id, { wait: 0.7, patience: 6, sure: true })
    }
    if (type === 'photo') {
      this.cheer = 1
      if (!lesson) this.say(this.pick('photo'), { wait: 0.4 })
    }
  }
  // What one stroke of an instrument feels like.
  felt({ tool, hand, tug = false }) {
    this.quiet = Math.max(this.quiet, 14)
    if (tool === 4 || tool === 5) {
      if (tug && this.now > this.sore) {
        this.sore = this.now + 3.4 + Math.random() * 5
        this.mood = -0.3
        this.flinch(hand ? 1 : -1)
        this.say(this.pick('knot1', 'knot2'), { gap: 12 })
      } else if (++this.strokes === 260) this.say(this.pick('brush1', 'brush2'))
      this.cheer = Math.max(this.cheer, 0.2)
    } else if (cuts.has(tool)) this.say(this.pick(this.said.has('cut1') ? 'cut2' : 'cut1'), { gap: 25 })
    else if (suds.has(tool)) this.say(this.pick('wash1', 'wash2'), { gap: 22 })
    else if (warmth[tool]) this.say(this.pick(warmth[tool]), { gap: 14 })
    else if (tool === 17 || tool === 18) this.say(this.pick('color1', 'color2'), { gap: 30 })
  }
  // ---- the reveal: a few lines in a row, and nothing else in between
  hold() {
    this.waiting = true
    this.queue = null
    this.script = []
    this.caption = null
  }
  perform(ids) {
    this.script = [...(this.script ?? []), ...ids.filter((id) => lines[id])]
  }
  get performing() {
    const { sound, prefs } = this.g
    return prefs.voice && !!prefs.volume && (!!this.script?.length || !!this.queue || !!sound.talk)
  }
  free() {
    this.waiting = false
    this.script = null
  }
  goodbye() {
    this.say('bye', { sure: true, patience: 1 })
    this.update(0)
  }
  update(dt) {
    const { g } = this
    const { e, sound } = g
    const c = e.controls
    const now = this.now
    if (this.script?.length && !this.queue && !sound.talk && !sound.line) {
      const id = this.script.shift()
      this.queue = { id, from: now + 0.28, until: now + 5 }
    }
    const { queue } = this
    if (queue && now >= queue.from) {
      if (now > queue.until) this.queue = null
      else if (!sound.line) {
        this.queue = null
        const { voice, pitch } = voiceOf(this.who.name)
        const text = lines[queue.id]
        const [lift, frown] = looks[queue.id] ?? (queue.id.startsWith('bad') ? [0.35, 0.55] : [0.2, 0])
        this.lift = Math.max(this.lift, lift)
        this.frown = Math.max(this.frown, frown)
        sound.say('cast/' + voice + '/' + queue.id, pitch, this.mouth).then((length) => {
          if (!length) return
          this.caption = { text, until: this.now + length + 1.1 }
          if (g.hands) g.hands.card.dirty = true
        })
      }
    }
    if (this.caption && now > this.caption.until) {
      this.caption = null
      if (g.hands) g.hands.card.dirty = true
    }
    const open = sound.voice(this.mouth)
    // Brows go up on the words that matter.
    if (open - (this.open ?? 0) > 0.22) this.lift = Math.max(this.lift, 0.3 + 0.25 * Math.random())
    this.open = open
    c[94] = open
    c[108] = sound.talk?.round ?? 0
    this.lift *= Math.exp(-dt * 2.1)
    this.frown *= Math.exp(-dt * 0.55)
    c[106] = this.lift
    c[107] = this.frown
    this.cheer *= Math.exp(-dt * (g.booked ? 0.02 : 0.16))
    this.mood *= Math.exp(-dt * 1.1)
    c[11] = clamp((g.smile ?? 0.13) + 0.1 + this.cheer * 0.62 + this.mood)
    if (g.booked || g.lesson?.running || g.panelOpen || g.away) return
    this.quiet -= dt
    if (this.quiet < 0) {
      this.quiet = 55 + Math.random() * 60
      const rain = g.prefs.ambience === 1 ? ['chat4'] : []
      this.say(this.pick('chat1', 'chat2', 'chat3', ...rain))
    }
  }
  get mouth() {
    const c = this.g.e.controls
    return [0, c[1] - 0.06, -c[3] + 0.08]
  }
}
