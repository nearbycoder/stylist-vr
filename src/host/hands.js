import { clamp } from '../art/mesh.js'
import { equip } from '../art/tools.js'
import { handKit } from '../art/hands.js'
import { propKit } from '../art/station.js'
import { drawers } from '../art/rack.js'
import { Card, Slate, Board } from '../ui/signs.js'
import { clients, colors, colorName, tools, zoneName } from '../../content/catalog.js'
import {
  careCue,
  instructions,
  matched,
  moodCue,
  patternNames,
  taskName,
  toolDefault,
  toolSummary,
  unfinished,
} from '../../content/techniques.js'
import { records } from './sound.js'
import { feedbackMessages, strokeForce } from './input.js'

export const CAMERA = 24
// The same numbers as the constants at the top of game/hands.blood.
export const ON = {
  slot: 1,
  stow: 2,
  tab: 3,
  bell: 4,
  slate: 5,
  pot: 6,
  board: 7,
  shutter: 8,
  camera: 9,
  card: 10,
  tablet: 11,
  chair: 12,
  hair: 13,
  recall: 14,
  menu: 15,
  radio: 16,
}
export const PROPS = {
  rack: 1,
  card: 2,
  bell: 4,
  camera: 8,
  slate: 16,
  palette: 32,
  board: 64,
  chair: 128,
  hair: 256,
  buttons: 512,
  radio: 1024,
  caption: 2048,
}
export const EVERYTHING =
  PROPS.rack |
  PROPS.card |
  PROPS.bell |
  PROPS.camera |
  PROPS.slate |
  PROPS.palette |
  PROPS.chair |
  PROPS.hair |
  PROPS.radio

const soap = new Set([13, 14, 16])
const washing = new Set([13, 14, 15, 16])
const touching = new Set([4, 5, 13, 14, 16])
const motors = new Set([2, 6, 7, 15, 21])

// Two hands, each with its own instrument and its own stroke. This class
// gives Blood's commands their meaning in the salon and nothing else.
export class Hands {
  constructor(game) {
    this.g = game
    this.e = game.e
    this.held = [null, null]
    this.last = [null, null]
    this.strokes = [this.rest(), this.rest()]
    this.dipped = [0, 0]
    this.board = new Board(game)
    this.card = new Card(game)
    this.slate = new Slate(game)
    this.drawer = -1
    this.pulses = [0, 0]
    this.over = [0, 0]
    this.focus = null
    this.goal = -1
    handKit(this.e)
    propKit(this.e)
  }
  rest() {
    return { on: false, worked: false, contact: null, quiet: 0, refused: false, total: 0 }
  }
  get main() {
    return this.g.prefs.hand ? 0 : 1
  }
  get other() {
    return 1 - this.main
  }
  get active() {
    return this.e.feedback[13]
  }
  get props() {
    const lesson = this.g.lesson
    // Nothing is laid out yet behind the title.
    if (this.g.opening) return 0
    let mask = lesson?.running ? lesson.props : EVERYTHING
    if (this.board.visible) mask |= PROPS.board
    if (this.board.prompt) mask |= PROPS.caption
    if (lesson?.running) mask |= PROPS.buttons
    // The mirror gets a clear view. Only the board stays, to add things up.
    if (this.g.reveal?.on) mask &= ~(PROPS.slate | PROPS.palette | PROPS.hair | PROPS.chair | PROPS.buttons)
    return mask
  }
  bare(h) {
    return !!this.e.feedback[64 + h * 32 + 23]
  }
  has(tool) {
    return this.held.some((x) => x?.tool === tool)
  }

  // ---- what is in each hand
  hold(h, settings) {
    this.end(h)
    this.g.sound.release(h)
    if (this.held[h]?.tool !== settings?.tool) this.dipped[h] = 0
    if (settings?.tool === CAMERA) {
      if (this.held[1 - h]?.tool === CAMERA) this.clear(1 - h)
      this.held[h] = settings
      this.push(h)
      this.reload()
      return
    }
    const old = this.held[h]
    this.held[h] = settings
    if (settings && soap.has(settings.tool)) {
      // Lather covers both palms unless the other hand is busy.
      if (!this.held[1 - h] || soap.has(this.held[1 - h].tool)) {
        this.end(1 - h)
        this.held[1 - h] = settings
        this.push(1 - h)
      }
    } else if (old && soap.has(old.tool) && soap.has(this.held[1 - h]?.tool)) this.clear(1 - h)
    if (settings && !soap.has(settings.tool) && this.held[1 - h]?.tool === settings.tool) this.clear(1 - h)
    this.push(h)
    this.reload()
  }
  clear(h) {
    this.end(h)
    this.g.sound.release(h)
    const old = this.held[h]
    if (old) this.last[h] = old
    this.held[h] = null
    this.push(h)
  }
  // Send one hand's instrument to Blood, and its model to the renderer.
  push(h) {
    const s = this.held[h]
    const c = this.e.controls
    const at = 72 + h * 8
    c[at] = s ? s.tool + 1 : 0
    c[at + 1] = s?.zone ?? -1
    c[at + 2] = s?.radius ?? 0.04
    c[at + 3] = s?.length ?? 0
    c[at + 4] = s?.variant ?? 0
    if (s && s.tool !== CAMERA && !soap.has(s.tool)) {
      c[at + 6] = Number(equip(this.e, s, h ? 12 : 51))
    }
    this.basin()
  }
  // Lean the client back over the basin while any washing is going on.
  basin() {
    const c = this.e.controls
    const wet = this.held.some((s) => washing.has(s?.tool))
    if (wet && !c[38]) {
      this.pitch = c[2]
      c[2] = -0.32
    } else if (!wet && c[38]) c[2] = this.pitch || 0
    c[38] = Number(wet)
  }
  empty() {
    this.cancel()
    this.held = [null, null]
    this.goal = -1
    this.push(0)
    this.push(1)
    this.reload()
  }
  // A new guest never inherits a bell confirmation, shortcut, or bill.
  seat() {
    this.sure = 0
    this.wanted = null
    this.last = [null, null]
    this.dipped = [0, 0]
    this.strokes = [this.rest(), this.rest()]
    this.board.clear()
    this.empty()
  }
  reload() {
    this.g.rack?.paint()
    this.slate.dirty = this.card.dirty = true
    this.mark()
  }

  // A tool comes off the rack already set for the client. Its next unfinished
  // step wins, then whatever the stylist last used.
  fit(tool) {
    const { g } = this
    if (g.openBrief) return g.stash[tool] || toolDefault(tool)
    const steps =
      g.prefs.guide || g.lesson?.running ? instructions(g.visit).filter((x) => x.tool === tool) : []
    const open = steps.filter((x) => !matched(g.visit.tasks[x.task], g.studio.grade.tasks[x.task]))
    const step = open.find((x) => x.task === this.goal) || open[0]
    if (step && !g.freedom) return step
    return g.stash[tool] || toolDefault(tool)
  }
  take(h, slot) {
    const { g } = this
    const id = drawers[g.rack.page][slot]
    if (this.held[h]?.tool === id) {
      this.stow(h)
      return
    }
    if (g.rack.locked & (1 << slot)) {
      this.buzz(h, 0.2, 40)
      g.notice(tools[id].name + ' needs training. Open your salon from the wrist menu.')
      return
    }
    this.target = h
    const transfer = this.held[1 - h]
    g.choose(transfer?.tool === id ? transfer : (g.lesson?.running && g.lesson.fit(id)) || this.fit(id))
    this.target = null
    this.buzz(h, 0.42, 30)
    g.sound.play(soap.has(id) ? 'pump' : 'clip', this.at(h), 0.42)
    g.emit('take', id)
  }
  stow(h) {
    const old = this.held[h]
    if (!old) return
    this.clear(h)
    const other = this.held[1 - h]
    if (soap.has(old.tool) && soap.has(other?.tool)) this.clear(1 - h)
    else if (other && other.tool !== CAMERA) this.g.adopt(other)
    this.reload()
    this.buzz(h, 0.25, 20)
    this.g.sound.play('clip', this.at(h), 0.27)
    this.g.emit('stow', old.tool)
  }
  recall(h) {
    const s = this.last[h]
    if (!s) return
    this.target = h
    if (s.tool === CAMERA) this.hold(h, s)
    else this.g.choose(s)
    this.target = null
    this.buzz(h, 0.3, 22)
    this.g.sound.play('clip', this.at(h), 0.3)
  }
  at(h) {
    const b = 64 + h * 32 + 25
    return Array.from(this.e.feedback.subarray(b, b + 3))
  }
  buzz(h, strength, ms) {
    const power = this.g.prefs.haptics
    if (power) this.e.xrInput?.pulse(h, clamp(strength * power), ms)
  }

  // ---- strokes
  begin(h) {
    const s = this.strokes[h]
    Object.assign(s, this.rest(), { on: true, total: s.total })
    this.g.studio.begin(h)
  }
  work(h, now) {
    const { g, e } = this
    const b = e.feedback.subarray(64 + h * 32, 96 + h * 32)
    const s = this.strokes[h]
    s.quiet = now
    if (s.refused) return
    if (!s.on) this.begin(h)
    const lifting = b[19] > 0
    const settings = lifting ? toolDefault(20) : this.held[h]
    if (!settings) return
    const drag = Array.from(b.subarray(6, 9))
    const first = s.contact === null
    const dt = first ? 0 : clamp((now - s.contact) * 0.001, 0, 0.1)
    s.contact = now
    const force = strokeForce(settings.tool, first, dt, Math.hypot(...drag))
    if (!force) return
    const options = {
      ...settings,
      point: Array.from(b.subarray(3, 6)),
      drag,
      force,
      hand: h,
    }
    if (settings.tool === 8) options.length = clamp(settings.length + b[13], 0.24, 1)
    const travel = Math.hypot(...drag)
    const n = g.studio.apply(options)
    if (n < 0) {
      s.refused = true
      if (n === -3) g.emit('restock', tools[settings.tool].product)
      g.notice(feedbackMessages[n] || 'That is unavailable.')
      return
    }
    // Bristles and wet palms are always felt, even through finished hair.
    if (touching.has(settings.tool) && now - (s.felt ?? 0) > 62 && dt > 0) {
      const speed = clamp(travel / dt / 0.9)
      if (speed > 0.07) {
        s.felt = now
        const drag = 0.1 + 0.34 * clamp(b[15]) + 0.08 * clamp(b[14])
        this.buzz(h, drag * (0.4 + 0.6 * speed), 12)
        if (n <= 0)
          g.sound.play(tools[settings.tool].sound, Array.from(b.subarray(10, 13)), 0.12 + 0.26 * speed, b[15])
      }
    }
    if (n > 0) {
      s.worked = true
      s.tool = settings.tool
      s.total += n
      g.input.effect(Array.from(b.subarray(10, 13)), h, n, settings.tool, [b[14], b[15], b[16]])
      g.emit('stroke', {
        tool: settings.tool,
        n,
        hand: h,
        held: e.feedback[64 + (1 - h) * 32 + 19] > 0,
        tug: g.tugs(settings.tool, b[15], travel, dt, e.feedback[64 + (1 - h) * 32 + 19] > 0),
      })
      if (settings.tool === 0 || settings.tool === 1) this.snip(h, n)
    }
  }
  // Blades meet with a crisp edge, then the severed lock lets go.
  snip(h, n) {
    const weight = clamp(0.35 + n / 26)
    this.buzz(h, 0.55 + 0.45 * weight, 13)
    setTimeout(() => this.buzz(h, 0.3 * weight, 26), 42)
    const holding = this.g.e.feedback[64 + (1 - h) * 32 + 19] > 0
    if (holding) setTimeout(() => this.buzz(1 - h, 0.42 * weight, 34), 58)
  }
  end(h, release = true) {
    const s = this.strokes[h]
    if (!s.on) return
    s.on = false
    s.contact = null
    const changed = this.g.studio.end(h)
    const learned = this.g.studio.learned
    if (release) this.g.sound.release(h)
    if (!changed) {
      if (!s.refused && !s.worked && this.held[h] && !touching.has(this.held[h].tool)) this.g.warn(0)
      return
    }
    this.g.edited(s.worked ? s.tool : undefined)
    if (learned >= 0) this.g.markTechnique(learned)
    this.advance(h)
  }
  cancel() {
    this.end(0)
    this.end(1)
  }
  // When a section matches the request, move the same tool to the next one.
  advance(h) {
    const { g } = this
    const s = this.held[h]
    const done = (step) => matched(g.visit.tasks[step.task], g.studio.grade.tasks[step.task])
    const care = !g.lesson?.running && g.prefs.guide && careCue(g.studio)
    if (care && s && (washing.has(s.tool) || s.tool === 6 || s.tool === 7 || s.tool === 18)) g.notice(care)
    else if (
      s &&
      s.task !== undefined &&
      !g.freedom &&
      !g.openBrief &&
      !g.lesson?.running &&
      done(s) &&
      !s.told
    ) {
      const next = instructions(g.visit).find((x) => x.tool === s.tool && x.task !== s.task && !done(x))
      this.g.sound.chime()
      if (next) {
        this.target = h
        g.choose(next)
        this.target = null
        g.notice(taskName(g.visit.tasks[s.task]) + ' is done. Next: ' + taskName(g.visit.tasks[next.task]))
      } else {
        this.held[h] = { ...s, told: true }
        g.notice(
          this.complete
            ? 'Everything matches. Ring the bell to show ' + clients[g.visit.client].name + '.'
            : taskName(g.visit.tasks[s.task]) + ' is done.',
        )
      }
    }
    this.mark()
  }
  get complete() {
    const { g } = this
    return (
      !g.freedom &&
      !g.relaxed &&
      !unfinished(g.studio.stats[0]) &&
      g.studio.grade.tasks.every((x, i) => matched(g.visit.tasks[i], x))
    )
  }

  // ---- the next thing to reach for
  mark() {
    const { g } = this
    if (g.lesson?.running || !g.prefs.guide || g.booked) {
      if (!g.lesson?.running) this.focus = null
      return
    }
    const next = g.suggestion
    this.focus = null
    if (!next || this.held.some(Boolean)) {
      // An open brief points at the bell only once it is really there.
      if (!next && this.complete) this.focus = { kind: ON.bell }
      return
    }
    if (this.wanted !== next.tool) {
      this.wanted = next.tool
      g.rack?.sync(drawers.findIndex((row) => row.includes(next.tool)))
    }
    this.point(next.tool)
  }
  point(tool, arrow = false) {
    const page = this.g.rack.page
    const slot = drawers[page].indexOf(tool)
    this.focus =
      slot >= 0
        ? { kind: ON.slot, arg: slot, arrow }
        : { kind: ON.tab, arg: drawers.findIndex((row) => row.includes(tool)), arrow }
  }
  open(tool) {
    const page = drawers.findIndex((row) => row.includes(tool))
    if (this.g.rack.page !== page) this.g.rack.sync(page)
  }

  // ---- commands
  command(h, kind, a, b) {
    const { g } = this
    if (g.lesson?.running && g.lesson.command(h, kind, a, b)) return
    switch (kind) {
      case ON.slot:
        if (!g.booked) this.take(h, a)
        break
      case ON.stow:
        this.stow(h)
        break
      case ON.recall:
        this.recall(h)
        break
      case ON.tab:
        g.sound.play('clip', null, 0.24)
        this.buzz(h, 0.22, 18)
        g.rack.sync(a)
        if (this.focus?.kind === ON.slot || this.focus?.kind === ON.tab) this.mark()
        break
      case ON.bell:
        this.ring(h)
        break
      case ON.radio: {
        const next = (g.prefs.music + 1) % records.length
        g.preference('music', next)
        this.buzz(h, 0.3, 22)
        g.sound.play('clip', this.at(h), 0.3)
        g.notice(next ? records[next] : 'Music off')
        break
      }
      case ON.camera:
        this.hold(h, { tool: CAMERA })
        this.buzz(h, 0.35, 26)
        g.sound.play('clip', this.at(h), 0.36)
        break
      case ON.shutter:
        this.buzz(h, 0.6, 35)
        g.photograph()
        break
      case ON.pot:
        this.dip(h, a)
        break
      case ON.slate:
        this.slate.press(a, b, h)
        break
      case ON.card:
        this.card.press(a, b, h)
        break
      case ON.board:
        this.board.press(a, b, h)
        break
      case ON.menu:
        g.togglePanel()
        this.buzz(h, 0.2, 18)
        break
    }
  }
  // One ring brings the client to the mirror. Unfinished work asks twice.
  ring(h) {
    const { g } = this
    if (g.reveal.on) return
    g.sound.ring()
    this.buzz(h, 0.5, 45)
    if (g.booked) {
      if (g.studio.party?.complete) {
        if (!g.panelOpen) g.togglePanel()
        g.tablet?.navigate('clients')
      } else {
        g.guest?.goodbye()
        g.curtain(() => g.next())
      }
      return
    }
    this.cancel()
    const { grade } = g.studio
    if (!grade.work) {
      g.notice(clients[g.visit.client].name + ' is ready for you. Ring again when the look is finished.')
      return
    }
    const now = performance.now()
    if (this.complete || g.freedom || g.relaxed || now < (this.sure || 0)) {
      this.sure = 0
      g.finish()
      return
    }
    this.sure = now + 7000
    const left = grade.tasks.filter((x, i) => !matched(g.visit.tasks[i], x)).length
    const cue =
      careCue(g.studio) || moodCue(g.studio) || left + (left === 1 ? ' request' : ' requests') + ' left.'
    g.notice(cue + ' Ring once more to finish anyway.')
  }
  // Load the brush from the palette. A second shade blends in by halves, then
  // by tenths. The cup washes it out.
  dip(h, pot) {
    const { g } = this
    if (![17, 18].includes(this.held[h]?.tool)) return
    this.target = h
    this.buzz(h, 0.3, 24)
    // The other hand may have taken a different tool since this brush
    // was loaded. Mix into the brush that actually touched the pot.
    if (g.settings !== this.held[h]) g.adopt(this.held[h])
    const blend = g.formula
    if (pot >= colors.length) g.mixFormula({ ratio: 0 })
    else {
      const { hex } = colors[pot]
      // Odette asks for one pure pigment. Crossing another pot on the
      // way there shouldn't turn the lesson into an impossible blend.
      const fresh =
        (g.lesson?.running && g.lesson.id === 'dip') ||
        !this.dipped[h] ||
        performance.now() - this.dipped[h] > 9000
      if (fresh || hex === blend.a) {
        const more = !fresh && hex === blend.a && blend.ratio > 0
        g.mixFormula(more ? { ratio: blend.ratio - 10 } : { a: hex, ratio: 0 })
      } else g.mixFormula({ b: hex, ratio: blend.b === hex && blend.ratio ? blend.ratio + 10 : 50 })
    }
    this.dipped[h] = pot >= colors.length ? 0 : performance.now()
    this.target = null
    const s = g.settings
    const mix = g.formula
    g.notice(
      mix.ratio
        ? colorName(mix.a) + ' ' + (100 - mix.ratio) + '% with ' + colorName(mix.b) + ' ' + mix.ratio + '%'
        : colorName(s.color) + ' on the brush',
    )
    g.emit('dip', s.color)
  }
  // The two keys on the slate change the one number that matters most.
  adjust(dir) {
    const { g } = this
    const h = this.held[this.main] ? this.main : this.held[this.other] ? this.other : -1
    const s = this.held[h]
    if (!s || s.tool === CAMERA) return
    const patch = {}
    const step = (min, max, by) => clamp(Math.round((s.length + dir * by) * 1000) / 1000, min, max)
    if (s.tool === 0 || s.tool === 19) patch.length = s.length ? step(0.01, 0.635, 0.01) : dir > 0 ? 0.2 : 0
    else if (s.tool === 2 || s.tool === 21) patch.length = step(0.001, 0.05, s.length < 0.012 ? 0.001 : 0.003)
    else if (s.tool === 1) patch.length = step(0.31, 0.99, 0.05)
    else if (s.tool === 8) patch.length = step(0.24, 1, 0.04)
    else if (s.tool === 10 || s.tool === 22) {
      const n = patternNames(s.tool).length
      patch.variant = (s.variant + dir + n) % n
    } else if (s.tool === 9) patch.variant = clamp(s.variant + dir, 0, 2)
    else if (s.tool === 17 || s.tool === 18) patch.variant = (s.variant + dir + 5) % 5
    else patch.radius = clamp(s.radius + dir * 0.008, 0.012, 0.11)
    this.target = h
    g.choose({ ...s, ...patch })
    this.target = null
  }
  get reading() {
    const s = this.held[this.main] || this.held[this.other]
    if (!s) return { title: 'Hands free', detail: 'Pinch hair to lift it', color: null }
    if (s.tool === CAMERA) return { title: 'Camera', detail: 'Trigger or pinch for a photo', color: null }
    const [detail] = toolSummary({ ...s, zone: s.zone }).split(' · ' + zoneName(s.zone))
    const wide = touching.has(s.tool) || [6, 7, 12, 15].includes(s.tool)
    return {
      title: tools[s.tool].name,
      detail: (wide ? Math.round(s.radius * 200) + ' cm wide' : detail) + ' · ' + zoneName(s.zone),
      color: s.tool === 17 || s.tool === 18 ? s.color : null,
    }
  }

  // ---- every frame
  before() {
    const { g, e } = this
    const c = e.controls
    c[64] = 1
    c[65] = this.props
    const f = this.focus
    c[66] = f?.kind ?? 0
    c[67] = f?.arg ?? 0
    c[68] = Number(!!f?.arrow)
    const brush = [17, 18].includes(g.settings.tool)
      ? g.settings
      : this.held.find((s) => s?.tool === 17 || s?.tool === 18)
    c[88] = brush ? colors.findIndex((x) => x.hex === (brush.bowl?.a ?? brush.color)) : -1
    let taken = 0
    if (g.rack?.page >= 0)
      drawers[g.rack.page].forEach((id, i) => {
        if (this.has(id)) taken |= 1 << i
      })
    c[90] = taken
  }
  update(now) {
    const { g, e } = this
    const b = e.feedback
    if (b[18] || b[19]) {
      g.chair(b[18], b[19])
      g.emit('turned', Math.abs(b[18]))
    }
    for (const h of [0, 1]) {
      const at = 64 + h * 32
      const kind = b[at + 21]
      const focus = b[at + 29]
      // A small tick as something comes within reach.
      const over =
        focus && focus !== ON.chair
          ? focus * 100 + (focus === ON.slot || focus === ON.pot ? b[at + 30] : 0)
          : 0
      if (over !== this.over[h]) {
        this.over[h] = over
        if (over && !kind) this.buzz(h, 0.1, 9)
      }
      if (focus === ON.tablet) g.tablet?.point(b[at + 30], b[at + 31], kind === ON.tablet)
      this.slate.hover(h, focus === ON.slate ? b[at + 30] : -1, b[at + 31])
      this.card.hover(h, focus === ON.card ? b[at + 30] : -1, b[at + 31])
      this.board.hover(h, focus === ON.board ? b[at + 30] : -1, b[at + 31])
      if (kind && kind !== ON.tablet)
        this.command(
          h,
          kind,
          kind === ON.card || kind === ON.slate || kind === ON.board ? b[at + 30] : b[at + 22],
          b[at + 31],
        )
      if (g.booked) continue
      const s = this.strokes[h]
      if (b[at + 9]) this.work(h, now)
      else {
        s.contact = null
        s.refused = false
        const wait = touching.has(this.held[h]?.tool) ? 380 : 90
        // Crossing the ends of the hair with the trigger still down keeps
        // one motor alive. The switch follows this hand, including in air.
        const tool = this.held[h]?.tool
        const running = motors.has(tool) && b[at + 20] > 0.6 && !focus
        if (s.on && now - s.quiet > wait) this.end(h, !running)
        if (running) g.sound.play(tools[tool].sound, Array.from(b.subarray(at + 10, at + 13)), 0.34, 0.1, h)
        else if (!s.on && motors.has(tool)) g.sound.release(h)
      }
      // Fingers brushing past loose hair.
      if (b[at + 24] > 0.02 && now - this.pulses[h] > 90) {
        this.pulses[h] = now
        const amount = clamp(b[at + 24] * 3)
        this.buzz(h, 0.07 + 0.16 * amount, 14)
        if (amount > 0.12) g.sound.play('comb', this.at(h), 0.1 + 0.2 * amount, 0.2)
        g.emit('ruffle', h)
      }
    }
    if (this.strokes.some((s) => s.on && s.worked) && now - (this.synced || 0) > 175) {
      this.synced = now
      g.studio.sync()
      g.emit('progress')
      this.card.dirty = true
    }
    if (g.input.zone !== b[5]) {
      g.input.zone = b[5]
      g.emit('hover', b[5])
    }
  }
  paint(now) {
    this.board.paint(now)
    this.card.paint()
    this.slate.paint()
  }
  refresh() {
    this.card.dirty = this.slate.dirty = true
    if (!this.strokes.some((s) => s.on)) this.mark()
  }
}
