import { steps, praises } from '../../content/lesson.js'
import { instructions, toolDefault } from '../../content/techniques.js'
import { colors } from '../../content/catalog.js'
import { ON, PROPS, CAMERA } from './hands.js'

const FINISHED = 99
const copper = colors.findIndex((x) => x.name === 'Copper')
const cream = 0xf4ead7
const at = (id) => steps.findIndex((s) => s.id === id)

// The first appointment, taught by doing. Each step brings out one more part
// of the station and waits until the stylist has really used it.
export class Lesson {
  constructor(game) {
    this.g = game
    this.index = -1
    this.back = null
    game.on((event, value) => {
      if (this.running) this.event(event, value)
    })
  }
  get running() {
    return this.index >= 0
  }
  get step() {
    return steps[this.index]
  }
  get id() {
    return this.step?.id
  }
  find(id) {
    return at(id)
  }
  static due(prefs) {
    return prefs.lesson < FINISHED
  }

  // A stylist's first booking is the lesson. Later on, the same lesson plays
  // on a borrowed chair, and their own client comes back untouched.
  start(replay = false) {
    const { g } = this
    const { studio } = g
    const v = studio.visit
    const first =
      v.mode === 0 && v.client === 0 && v.recipe === 0 && !studio.receipt && studio.account.completed === 0
    if (replay || !first) {
      g.input.cancel()
      studio.checkpoint()
      this.back = v.mode
      studio.sandbox = true
      studio.seat(studio.offer(1, 1, 0, 0))
      studio.data.mode = this.back
      g.seat()
    }
    g.hands.empty()
    // Resume where a player took the headset off, at a place that stands alone.
    const saved = this.back === null ? g.prefs.lesson : 0
    const entry = [at('reveal'), at('card'), at('takeScissors'), at('takeBrush'), 0].find((i) => saved >= i)
    const done = studio.receipt ? at('photo') : entry
    this.go(done)
  }
  go(index) {
    const { g } = this
    if (index >= steps.length) {
      this.finish(false)
      return
    }
    this.index = index
    this.amount = 0
    this.since = g.e.time
    this.hinted = false
    this.praise = null
    this.leaving = 0
    if (this.back === null) {
      g.prefs.lesson = index
      studioDirty(g)
    }
    if (this.enter() === false) {
      this.go(index + 1)
      return
    }
    this.show()
    g.sound.speak(this.id)
  }
  enter() {
    const { g } = this
    const { hands } = g
    const need = (tool) => {
      if (!hands.has(tool)) {
        hands.target = hands.main
        g.choose(this.fit(tool) || toolDefault(tool))
        hands.target = null
      }
    }
    // Bare hands have no joystick, and some players switch walking off.
    if (this.id === 'walk' && (g.prefs.movement > 1 || hands.bare(hands.main))) return false
    if (this.id === 'takeBrush') g.rack.sync(0)
    if (this.id === 'brush' || this.id === 'lift') need(5)
    if (this.id === 'takeScissors') g.rack.sync(0)
    if (this.id === 'cut') need(0)
    if (this.id === 'undo' && !g.studio.undo.length) this.amount = 1
    if (this.id === 'card') hands.empty()
    if (this.id === 'takeTint') hands.open(17)
    if (this.id === 'dip') need(17)
    if (this.id === 'paint') {
      need(17)
      hands.target = hands.held[0]?.tool === 17 ? 0 : 1
      g.mixFormula({ a: colors[copper].hex, ratio: 0 })
      hands.target = null
    }
    if (this.id === 'reveal') this.helping = 0
    if (this.id === 'photo') hands.empty()
  }
  // The rack hands out tools set for the moment instead of the whole request.
  fit(tool) {
    if (tool === 0) return { ...toolDefault(0), length: 0, radius: 0.03 }
    if (tool === 17) {
      const step = instructions(this.g.visit).find((x) => x.tool === 17)
      return {
        ...toolDefault(17),
        ...step,
        radius: 0.062,
        color: this.id === 'takeTint' || this.id === 'dip' ? cream : colors[copper].hex,
      }
    }
    if (tool === 5) return { ...toolDefault(5) }
    return null
  }
  get props() {
    const i = this.index
    let mask = PROPS.board | PROPS.bell | PROPS.radio
    if (i >= at('touch')) mask |= PROPS.hair
    if (i >= at('turn')) mask |= PROPS.chair
    if (i >= at('takeBrush')) mask |= PROPS.rack
    if (i >= at('undo')) mask |= PROPS.slate
    if (i >= at('card')) mask |= PROPS.card
    if (i >= at('dip')) mask |= PROPS.palette
    if (i >= at('photo')) mask |= PROPS.camera
    return mask
  }
  aim() {
    const { g } = this
    const { hands } = g
    if (this.strayed) {
      hands.focus = { kind: ON.hair, arg: 0, arrow: true }
      return
    }
    const marks = {
      welcome: { kind: ON.bell },
      touch: { kind: ON.hair, arg: g.prefs.hand ? -1 : 1 },
      turn: { kind: ON.chair },
      lift: { kind: ON.hair, arg: g.prefs.hand ? 1 : -1 },
      undo: { kind: ON.slate },
      card: { kind: ON.card },
      dip: { kind: ON.pot, arg: copper },
      reveal: { kind: ON.bell },
      photo: { kind: ON.camera },
      ready: { kind: ON.bell },
    }
    const tool = { takeBrush: 5, takeScissors: 0, takeTint: 17 }[this.id]
    if (tool !== undefined) {
      hands.point(tool, true)
      return
    }
    let mark = marks[this.id]
    // Once the player has found it, the arrow gets out of the way.
    if (this.id === 'touch' && this.amount > 0.15) mark = null
    if (this.id === 'turn' && this.amount > 0.05) mark = null
    if (this.id === 'lift' && this.amount > 0) mark = null
    if (this.id === 'photo' && hands.has(CAMERA)) mark = null
    if (this.id === 'reveal' && this.helping < 99) mark = null
    if (this.leaving) mark = null
    hands.focus = mark ? { ...mark, arrow: true } : null
  }
  // Off exploring: the station waits until the stylist is beside the chair.
  get strayed() {
    return this.id !== 'walk' && this.g.e.feedback[145] > 0
  }
  // Everything the board shows, so it is only painted when that changes.
  get state() {
    const { g } = this
    return [
      this.index,
      this.praise,
      this.hinted && !this.praise,
      this.strayed,
      g.hands.bare(g.hands.main),
      Math.round(this.portion * 12),
      g.prefs.stature,
      g.prefs.arm,
    ].join()
  }
  show() {
    const { g } = this
    const hint = this.hinted && !this.praise
    this.key = this.state
    g.hands.board.teach({
      step: this.index + 1,
      steps: steps.length,
      title: this.strayed ? 'Come back to the chair' : this.step.title,
      text: this.strayed
        ? 'Take all the time you like. Your tools return when you are beside Sofia.'
        : hint
          ? this.step.hint
          : this.step.text(g.hands.bare(g.hands.main)),
      praise: this.praise,
      progress: this.portion,
      fit: this.id === 'fit',
    })
  }
  get goal() {
    return { touch: 1.5, turn: 1.3, walk: 0.9, brush: 1.2, lift: 0.75, paint: 0.25 }[this.id] ?? 1
  }
  get portion() {
    return Math.min(1, this.amount / this.goal)
  }

  ready() {
    if (this.id === 'fit') this.amount = 1
  }

  // ---- watching the player
  event(type, value) {
    const { g } = this
    const now = this.id
    if (type === 'turned' && now === 'turn') this.amount += value
    if (type === 'take') {
      if (now === 'takeBrush' && value === 5) this.amount = 1
      if (now === 'takeScissors' && value === 0) this.amount = 1
      if (now === 'takeTint' && value === 17) this.amount = 1
    }
    if (type === 'stroke' && now === 'cut' && value.tool === 0) this.cut = true
    if (type === 'undone' && now === 'undo') this.amount = 1
    if (type === 'goal' && now === 'card') {
      if (g.visit.tasks[value]?.kind === 2) this.amount = 1
      else g.hands.board.notice('We will get to that one. Tap Copper first.')
    }
    if (type === 'dip' && now === 'dip') {
      if (value === colors[copper].hex) this.amount = 1
      else g.hands.board.notice('A pretty shade. Sofia asked for copper, in the top row.')
    }
    if (type === 'photo' && now === 'photo') this.amount = 1
    if (type === 'revealed' && now === 'reveal') this.amount = 1
  }
  // Returns true when a command belongs to the lesson alone.
  command(h, kind) {
    const { g } = this
    if (kind === ON.menu) return false
    if (kind === ON.bell) {
      g.hands.buzz(h, 0.5, 45)
      g.sound.ring()
      if (this.id === 'welcome' || this.id === 'fit') this.amount = 1
      else if (this.id === 'reveal' && this.helping >= 99) {
        g.hands.empty()
        g.finish()
      } else if (this.id === 'ready') {
        this.finish(false)
        if (g.booked) {
          g.guest?.goodbye()
          g.curtain(() => g.next())
        }
      } else g.hands.board.notice('Not yet. ' + this.step.title + ' first.')
      return true
    }
    return false
  }
  update(now, dt) {
    if (!this.running) return
    const { g } = this
    const { e, hands } = g
    const time = e.time
    if (this.leaving) {
      if (time >= this.leaving) this.go(this.index + 1)
      return
    }
    const live = (h, i) => e.feedback[64 + h * 32 + i]
    if (this.id === 'touch') {
      // Movement counts, and a hand resting in the hair counts a little.
      for (const h of [0, 1])
        if (live(h, 28)) this.amount += dt * (g.prefs.lowMotion || live(h, 24) > 0.002 ? 1 : 0.35)
    }
    if (this.id === 'brush')
      for (const h of [0, 1])
        if (hands.held[h]?.tool === 5 && live(h, 9))
          this.amount += Math.min(0.03, Math.hypot(live(h, 6), live(h, 7), live(h, 8)))
    if (this.id === 'walk') this.amount += e.feedback[144]
    if (this.id === 'lift')
      this.amount = live(0, 19) || live(1, 19) ? this.amount + dt : Math.min(this.amount, 0.2)
    if (this.id === 'cut' && this.cut && !hands.strokes.some((s) => s.on)) {
      this.cut = false
      this.amount = 1
    }
    if (this.id === 'paint') this.amount = Math.max(this.amount, this.painted())
    if (this.id === 'reveal') this.help(time)
    this.aim()
    if (this.amount >= this.goal) {
      const quick = ['welcome', 'fit', 'takeBrush', 'takeScissors', 'takeTint', 'card'].includes(this.id)
      this.praise = quick ? null : praises[this.index % praises.length]
      this.amount = this.goal
      if (this.id !== 'welcome' && this.id !== 'fit') g.sound.chime()
      this.leaving = time + (quick ? 0.35 : 1.5)
      this.aim()
      this.show()
      return
    }
    if (!this.hinted && time - this.since > 17) this.hinted = true
    if (this.state !== this.key) this.show()
  }
  painted() {
    const { g } = this
    if (g.e.time - (this.checked || 0) < 0.2) return 0
    this.checked = g.e.time
    const i = g.visit.tasks.findIndex((x) => x.kind === 2)
    return i < 0 ? 1 : g.studio.grade.tasks[i] - (this.base ??= g.studio.grade.tasks[i])
  }
  // Odette works through what is left, one step at a time, on the same hair.
  help(time) {
    if (this.helping >= 99) return
    const { g } = this
    if (!this.helping) {
      g.hands.empty()
      this.helping = 1
      this.nextHelp = time + 2.6
      return
    }
    if (time < this.nextHelp) return
    const step = instructions(g.visit)[this.helping - 1]
    if (!step) {
      this.helping = 99
      return
    }
    this.helping++
    this.nextHelp = time + 1.3
    const n = g.studio.whole(step)
    if (n > 0) {
      g.input.effect([0, g.e.controls[1], -g.e.controls[3]], -1, n, step.tool)
      g.edited()
    }
  }
  // Taking the headset off keeps the place for next time.
  pause() {
    if (!this.running) return
    const { back } = this
    if (back !== null) this.finish(true)
    else {
      this.index = -1
      this.g.hands.board.teach(null)
      this.g.sound.hush()
    }
  }
  // Skipping never leaves the player without what the next step needs.
  skip() {
    const { g } = this
    if (this.leaving) return
    if (this.id === 'undo' && g.studio.undo.length) g.travel(-1)
    if (this.id === 'reveal') {
      while (this.helping < 99) this.help(Infinity)
      g.hands.empty()
      if (!g.booked) g.finish()
      g.reveal.cancel()
    }
    if (this.id === 'ready') {
      this.finish(false)
      if (g.booked) g.next()
      return
    }
    this.go(this.index + 1)
  }
  finish(early) {
    const { g } = this
    if (!this.running) return
    this.index = -1
    g.hands.board.teach(null)
    g.hands.focus = null
    g.sound.hush()
    if (early) g.notice('The lesson is under Menu on your wrist whenever you want it.')
    else g.sound.speak('goodbye')
    g.prefs.lesson = FINISHED
    if (this.back !== null) {
      const mode = this.back
      this.back = null
      g.input.cancel()
      g.hands.empty()
      g.studio.end()
      // The borrowed chair is not a booking, so it is never written down.
      g.studio.change(mode)
      g.studio.sandbox = false
      g.seat()
    } else studioDirty(g)
    this.base = undefined
    g.hands.reload()
    g.emit('lesson')
  }
}
const studioDirty = (g) => {
  g.studio.dirty = true
}
