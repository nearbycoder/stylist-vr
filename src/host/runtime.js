import { openSession, supportedModes } from '../../vendor/blood-xr/host/xr/session.js'
import { createXRInput } from '../../vendor/blood-xr/host/xr/input.js'
import { createQuality } from '../../vendor/blood-xr/host/xr/adapt.js'
import { clients, tools, groups, zoneName, recipes } from '../../content/catalog.js'
import { guideMessage, handPrizes, practiceHint } from '../../content/practice.js'
import {
  toolDefault,
  toolSummary,
  instructions,
  nextStep,
  careCue,
  moodCue,
  matched,
} from '../../content/techniques.js'
import { installStudio } from '../art/studio.js'
import { stationKit, equip, decorate, accessories } from '../art/tools.js'
import { clamp, lerp } from '../art/mesh.js'
import { pixelRatio } from './quality.js'
import { loadStudio } from './engine.js'
import { Studio } from './studio.js'
import { SalonSaves } from './storage.js'
import { Photographer, portfolio } from './portfolio.js'
import { StylistInput, feedbackMessages } from './input.js'
import { FrontDesk } from './desk.js'
import { Soundstage } from './sound.js'
import { ToolRack } from '../art/rack.js'
import { complexions } from '../art/hands.js'
import { Hands } from './hands.js'
import { Company } from './company.js'
import { Guest } from './guest.js'
import { Reveal } from './reveal.js'
import { Lesson } from './lesson.js'

const moneyErrors = {
  '-1': 'This upgrade is complete.',
  '-2': 'Meet the next training or reputation milestone first.',
  '-3': 'Add a workstation for the new stylist first.',
  '-4': 'You need a little more in the salon account.',
}
const scalar = (x, min, max, step = 1) => clamp(Math.round(x / step) * step, min, max)
const TAU = 2 * Math.PI
export class Runtime {
  constructor(engine) {
    this.e = engine
    this.studio = new Studio(this.e)
    this.listeners = new Set()
    this.magnify = 1
    this.lastFrame = 0
    this.lastTick = 0
    this.xr = null
    this.blocked = false
    this.panelOpen = true
    this.immersive = false
    this.frame = this.frame.bind(this)
    this.ready = false
    this.vrAvailable = false
    this.guard = 0
    this.mirrorView = false
    this.inspecting = false
    this.working = false
    this.portrait = null
    this.saved = true
    this.stash = {}
  }
  on(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  emit(type, value) {
    for (const fn of this.listeners) fn(type, value)
  }
  get visit() {
    return this.studio.visit
  }
  get prefs() {
    return this.studio.prefs
  }
  // Hands-on work is for a headset. A pointer or a ray keeps one tool.
  get handsOn() {
    return !!this.xr && this.prefs.handsOn && !!this.hands
  }
  // The first thing left to do for one request, in salon order.
  firstStep(task) {
    const next = this.suggestion
    if (this.openBrief || next?.task === task) return next
    const request = this.visit.tasks[task]
    if (
      next &&
      [6, 13, 15, 16].includes(next.tool) &&
      ([3, 5, 6].includes(request?.kind) || matched(request, this.studio.grade.tasks[task]))
    )
      return next
    return instructions(this.visit).find((x) => x.task === task)
  }
  get tool() {
    return tools[this.settings.tool]
  }
  get suggestion() {
    return nextStep(this.visit, this.studio.grade, this.studio.stats[0])
  }
  get relaxed() {
    return this.visit.mode === 8
  }
  get career() {
    return this.visit.mode === 0
  }
  get freedom() {
    return this.visit.tasks[0].kind === 11
  }
  get openBrief() {
    return this.visit.tasks[0].kind === 13
  }
  get timed() {
    return this.visit.limit > 0
  }
  get booked() {
    return !!this.studio.receipt
  }
  static async start(canvas, mode = null) {
    const engine = await loadStudio()
    const game = new Runtime(engine)
    let record
    try {
      game.saves = new SalonSaves(window.localStorage)
      record = game.saves.read(engine.x.module)
    } catch {
      game.saved = false
    }
    game.studio.open(record, mode)
    await engine.mount(canvas)
    if (!record?.prefs && engine.software) game.prefs.quality = 0
    game.sound = new Soundstage(game.prefs)
    game.desk = new FrontDesk(game)
    game.input = new StylistInput(game)
    game.photographer = new Photographer(game.studio)
    stationKit(engine)
    game.applyPreferences()
    game.resize()
    game.seat(false)
    await engine.warm()
    game.ready = true
    game.portrait = game.photographer.reference()
    game.persist()
    game.connect()
    game.loop = window.requestAnimationFrame(game.frame)
    supportedModes()
      .then(({ vr }) => {
        game.vrAvailable = vr
        game.emit('capabilities')
      })
      .catch(() => {})
    return game
  }
  connect() {
    const resize = () => this.resize()
    window.addEventListener('resize', resize)
    this.resizeObserver = new ResizeObserver(resize)
    this.resizeObserver.observe(this.e.canvas)
    document.addEventListener('visibilitychange', () => {
      if (!this.xr) this.focusAudio(!document.hidden && !this.blurred)
      if (document.hidden) {
        this.input.cancel()
        this.persist()
      }
      this.lastFrame = 0
    })
    window.addEventListener('pagehide', () => {
      this.focusAudio(false)
      this.input.cancel()
      this.persist()
    })
    const focus = (on) => {
      this.blurred = !on
      // An immersive session owns focus even when the 2D tab loses it.
      if (!this.xr) this.focusAudio(on && !document.hidden)
    }
    window.addEventListener('blur', () => focus(false))
    window.addEventListener('focus', () => focus(true))
    window.addEventListener('pageshow', () => focus(document.hasFocus()))
    const listen = (event) => {
      if (this.xr || this.connecting || event.target.closest?.('[data-action="xr"]')) return
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      this.sound.arm()
      this.flatAudio = true
      this.sound.tune(this.prefs.music)
    }
    window.addEventListener('pointerdown', listen, { passive: true })
    // Some mobile browsers grant activation only at the end of a tap.
    window.addEventListener(
      'pointerup',
      () => {
        if (this.flatAudio && !this.xr) this.sound.arm()
      },
      { passive: true },
    )
    // Space can style a whole section in the document's key handler.
    // Unlock in capture so that the very first pass is audible.
    window.addEventListener('keydown', listen, { capture: true })
    this.e.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      this.focusAudio(false)
      this.input.cancel()
      this.persist()
      this.notice('Graphics paused. Restoring your station…')
    })
    this.e.canvas.addEventListener('webglcontextrestored', () => {
      this.focusAudio(this.xr ? this.xrVisible : !document.hidden && !this.blurred)
      this.notice('Station restored')
      this.emit('redraw')
    })
  }
  focusAudio(visible) {
    this.sound.mute(!visible)
    if (visible) return
    this.desk.clear()
    if (this.turning) this.turning.silent = true
    if (this.guest) {
      this.guest.queue = null
      this.guest.caption = null
      this.hands.card.dirty = true
    }
    clearTimeout(this.company?.calling)
  }
  persist() {
    if (this.importing) return
    try {
      this.saves.write(this.studio.record())
      this.studio.dirty = false
      this.saved = true
    } catch {
      this.studio.dirty = false
      this.saved = false
      this.notice(this.saves?.message || 'Storage unavailable. This session is in memory only.')
    }
    this.emit('save')
  }
  notice(text) {
    this.emit('notice', text)
  }
  warn(n) {
    if (n === -3) this.emit('restock', this.tool.product)
    this.notice(feedbackMessages[n] || 'That action is unavailable.')
  }
  applyPreferences() {
    const { e, prefs: p } = this
    const c = e.controls
    c[7] = p.movement
    c[8] = p.turn
    c[10] = +p.mirror
    c[26] = +p.precision
    c[27] = p.hand
    c[28] = +this.panelOpen
    c[31] = p.reach
    c[32] = p.panelSize
    c[36] = +p.lowMotion
    c[48] = +p.coaching
    c[49] = +p.lowMotion
    c[64] = +this.handsOn
    c[91] = p.stature
    c[99] = p.music
    if (this.xr ? !this.opening : this.flatAudio) this.sound.tune(p.music)
    c[92] = p.arm
    c[89] = complexions[p.skin] ?? complexions[2]
    this.rack?.sync()
    if (e.quality !== p.quality) e.setQuality(p.quality)
    this.sound.mix()
  }
  preference(key, value) {
    const p = this.prefs
    if (!(key in p)) return
    p[key] = value
    if (key === 'seated' || key === 'eyeHeight') this.recenter()
    if ((key === 'voice' || key === 'volume') && !value) {
      clearTimeout(this.company?.calling)
      if (this.guest) this.guest.queue = null
    }
    if (key === 'mirror' && !value) this.mirrorView = false
    if (key === 'handsOn' && this.xr) this.regrip()
    // The chair follows once the new eye level has reached the tracker.
    if (key === 'stature' && this.xr) this.waitingForHeight = 3
    this.applyPreferences()
    this.resize()
    this.studio.dirty = true
    this.emit('preferences')
  }
  seat(picture = true) {
    const { e, studio } = this
    if (this.reveal?.on) this.reveal.cancel()
    if (this.reveal) this.reveal.pair = null
    this.sore = 0
    this.turning = null
    this.input.cancel()
    this.desk.seat()
    this.sound.reset()
    this.sound.hushMusic(1)
    clearTimeout(this.company?.calling)
    this.sound.relax = this.relaxed
    this.sound.mix()
    this.stash = {}
    this.inspecting = false
    e.controls[46] = 0
    this.hands?.seat()
    this.settings = null
    this.resetChair()
    this.refreshDesign()
    e.setHead({ ...clients[this.visit.client], seed: this.visit.seed })
    this.paintFurther()
    const guide = studio.prefs.guide && this.suggestion
    const first = guide || toolDefault(this.visit.mode === 2 ? 2 : 5)
    // Hands start empty. The settings still describe what comes first.
    if (this.handsOn) this.adopt({ ...toolDefault(first.tool), ...first })
    else this.choose(first, false)
    if (picture && this.ready) this.portrait = this.photographer.reference()
    this.emit('booking')
    this.persist()
  }
  paintFurther() {
    const { e, studio } = this
    const score = studio.grade.score
    this.smile = e.controls[11] = this.booked ? clamp((score - 30) / 61) : 0.13 + score * 0.0032
    const look = studio.accessory
    if (look !== this.adorned) {
      decorate(e, studio.accessory)
      this.adorned = look
    }
  }
  refreshDesign() {
    const d = this.studio.design
    const key = [d.theme, d.chair, d.floor, d.light, d.stations, d.products, d.active].join('.')
    if (this.roomKey === key) return
    installStudio(this.e, d)
    this.roomKey = key
  }
  switchMode(id) {
    if (id === this.visit.mode) return
    this.hands?.cancel()
    this.input.cancel()
    this.studio.change(id)
    this.seat()
  }
  next(booking = null) {
    this.hands?.cancel()
    this.input.cancel()
    this.studio.next(booking)
    this.seat()
  }
  reset() {
    if (this.timed || this.booked) return
    this.input.cancel()
    if (!this.studio.restart()) return
    this.sound.reset()
    this.guest?.reset()
    this.edited()
    this.persist()
    this.notice('Original look restored. Undo brings your changes back.')
  }
  purchase(kind, id = 0) {
    if (!this.career) {
      if (kind >= 7 && kind <= 10) {
        this.studio.data.practice[['theme', 'chair', 'floor', 'light'][kind - 7]] = id
        this.studio.dirty = true
        this.refreshDesign()
        this.rack?.sync()
        this.emit('purchase')
        return true
      }
      return false
    }
    const cost = this.studio.purchase(kind, id)
    if (cost < 0) {
      this.notice(moneyErrors[cost])
      return false
    }
    this.refreshDesign()
    this.persist()
    this.emit('purchase')
    this.sound.play('clip', null, 0.35)
    return true
  }
  choose(next, redraw = true) {
    this.input.end()
    if (typeof next === 'number') next = this.stash[next] || toolDefault(next)
    if (!tools[next.tool]) return
    if (this.career && tools[next.tool].tier > this.studio.account.tier) {
      this.emit('training', next.tool)
      return
    }
    const s = this.adopt({ ...toolDefault(next.tool), ...next })
    if (this.handsOn) {
      this.hands.hold(this.hands.target ?? this.hands.main, s)
      if (redraw) this.emit('tool')
      return
    }
    const rinse = !this.booked && [13, 14, 15, 16].includes(s.tool)
    const atBasin = this.e.controls[38] === 1
    this.e.controls[38] = +rinse
    if (rinse && !atBasin) {
      this.oldPitch = this.e.controls[2]
      this.e.controls[2] = -0.32
    }
    if (!rinse && atBasin) this.e.controls[2] = this.oldPitch || 0
    equip(this.e, s)
    this.rack?.sync()
    if (redraw) this.emit('tool')
  }
  // The settings that menus, guides and the inspection lamp describe.
  adopt(s) {
    const last = this.settings
    this.settings = s
    this.stash[s.tool] = s
    if (last?.tool !== s.tool) {
      if (!this.handsOn) this.sound.release()
      this.sound.prepare(tools[s.tool].sound)
    }
    const c = this.e.controls
    c.set([s.tool, s.zone, s.radius], 14)
    c[19] = 1
    c[33] = s.length
    c[34] = s.variant
    c[47] = this.inspectionGoal(s)
    return s
  }
  // Move between the two ways of playing without leaving the headset.
  regrip() {
    const { e } = this
    this.input.cancel()
    this.hands.empty()
    this.lesson.finish(true)
    this.panelOpen = !this.handsOn
    e.controls[28] = +this.panelOpen
    e.controls[64] = +this.handsOn
    e.controls[39] = 1
    this.choose(this.settings)
    if (this.handsOn) this.hands.empty()
  }
  inspectionGoal(s) {
    if (this.freedom) return 0
    if ([6, 7, 15].includes(s.tool)) return 1
    if (this.openBrief) return 0
    const relevant = instructions(this.visit).filter(
      (step) => step.tool === s.tool && (s.zone < 0 || step.zone < 0 || step.zone === s.zone),
    )
    const step =
      relevant.find((step) => step.task === s.task) ||
      relevant.find((step) => step.zone === s.zone) ||
      relevant[0]
    return step ? step.task + 1 : 0
  }
  inspect() {
    if (this.booked) return
    this.inspecting = !this.inspecting
    this.e.controls[46] = +this.inspecting
    this.lamp = -1
    this.emit('lamp')
    this.notice(
      this.inspecting
        ? this.e.controls[47]
          ? 'Gold marks the locks that need work.'
          : 'Gold marks the selected section.'
        : 'Studio light restored.',
    )
  }
  get coaching() {
    return this.prefs.coaching && !this.booked
  }
  get shortCue() {
    return guideMessage(this.settings.tool, this.e.feedback[55], false, true)
  }
  get coachLabel() {
    return guideMessage(this.settings.tool, this.e.feedback[55], !!this.xr)
  }
  rehearse(id) {
    const reason = practiceHint(this, id)
    if (reason) {
      this.notice(reason)
      return
    }
    if (!this.prefs.coaching) this.preference('coaching', true)
    const ready = !this.openBrief && instructions(this.visit).find((a) => a.tool === id)
    this.choose(ready || id)
  }
  markTechnique(id) {
    if (!this.coaching || this.relaxed) return
    const n = this.studio.techniques
    const prize = handPrizes.find((x) => x.minimum === n)
    this.notice(
      prize
        ? 'Earned · ' + prize.name
        : tools[id].name + ' · ' + n + ' of ' + tools.length + ' tools practiced',
    )
  }
  get inspectionLabel() {
    if (!this.inspecting) return ''
    const [left, count] = [this.e.feedback[52], this.e.feedback[53]]
    if (!count) return 'Select a matching section'
    if (!this.e.controls[47]) return 'In gold · ' + zoneName(this.settings.zone)
    if (!left) return 'Section complete · ' + this.tool.name
    return 'In gold · ' + left + (left === 1 ? ' lock' : ' locks') + ' left'
  }
  get formula() {
    const s = this.settings
    return { ...(s.bowl || { a: s.color, b: 0xe5bd7f, ratio: 0 }), variant: s.variant }
  }
  mixFormula(change) {
    if (![17, 18].includes(this.settings.tool)) return
    const { a, b, ratio, variant } = { ...this.formula, ...change }
    const bowl = { a, b, ratio: Math.round(Math.max(0, Math.min(100, ratio))) }
    const color = this.studio.formulas.color(bowl)
    this.sound.play('mix', null, 0.58)
    this.changeTool({ color, bowl, variant })
  }
  // The liquid color and meter are instance data. Rebuild the brush and
  // drawer once on release instead of uploading geometry on every degree.
  stirBowl(now) {
    const b = this.e.feedback
    if (b[57] === 2 && this.e.controls[50]) {
      const ratio = Math.round(b[59])
      if (ratio === this.formula.ratio) return
      const { a, b: second } = this.formula
      const bowl = { a, b: second, ratio }
      const color = this.studio.formulas.color(bowl)
      Object.assign(this.settings, { color, bowl })
      this.stirred = true
      this.sound.play('mix', Array.from(b.subarray(49, 52)), 0.6)
      if (now - (this.lastSwirl || 0) > 65) {
        this.lastSwirl = now
        const power = this.prefs.haptics
        if (power) this.e.xrInput?.pulse(b[13], power * 0.16, 14)
        this.tablet?.refresh()
      }
    } else if (this.stirred) {
      this.stirred = false
      equip(this.e, this.settings)
      this.rack?.sync()
      this.emit('tool')
    }
  }
  saveFormula() {
    const book = this.studio.formulas
    const index = book.save(this.formula)
    if (index >= 0) {
      this.persist()
      this.notice('Formula saved · ' + book.entries[index].name)
    } else this.notice('Formula book full. Remove a shade to make space.')
    return index
  }
  changeTool(patch) {
    this.choose({ ...this.settings, ...patch })
  }
  cycle(dir) {
    let tool = this.settings.tool
    for (let i = 0; i < tools.length; i++) {
      tool = (tool + dir + tools.length) % tools.length
      if (!this.career || tools[tool].tier <= this.studio.account.tier) break
    }
    this.choose(tool)
  }
  prepare(index) {
    this.desk.consult(index)
    const step = index === undefined ? this.suggestion : this.firstStep(index)
    if (!step) {
      if (this.openBrief) this.notice(moodCue(this.studio))
      return
    }
    this.choose(step)
    const angle = [0, -0.25, 1.31, -1.31, Math.PI, Math.PI, 0][step.zone]
    if (angle !== undefined) this.e.controls[0] = angle
    if (step.zone === 1 || step.zone === 5) this.e.controls[2] = step.zone === 1 ? 0.51 : 0.3
    this.notice(([6, 13, 15, 16].includes(step.tool) && careCue(this.studio)) || toolSummary(step))
  }
  section() {
    if (this.timed || this.booked) return
    this.input.end()
    const s = this.settings
    const stroke = { ...s, point: [0, 0.084, 0.06] }
    if (s.tool === 20) stroke.drag = [0, 0.15, 0]
    if (s.tool === 0 && s.length === 0) {
      this.notice('Freehand scissors cut at the point you touch.')
      return
    }
    const n = this.studio.whole(stroke)
    if (n <= 0) {
      this.warn(n)
      return
    }
    this.input.effect([0, this.e.controls[1], -this.e.controls[3]], this.prefs.hand ? 0 : 1, n)
    this.edited(s.tool)
    this.notice(careCue(this.studio) || zoneName(s.zone) + ' · ' + n + ' locks styled')
  }
  travel(dir) {
    this.input.end()
    if (this.studio.travel(dir)) {
      this.edited()
      this.notice(dir < 0 ? 'Stroke undone' : 'Stroke restored')
    }
  }
  wear(id) {
    if (this.studio.wear(id)) {
      this.edited()
      this.sound.play('clip', null, 0.49)
      this.notice(accessories[id])
    }
  }
  edited(tool) {
    this.desk.edited(tool)
    if (this.hands) this.hands.sure = 0
    this.paintFurther()
    this.emit('progress')
    this.emit('edit')
    this.studio.dirty = true
  }
  finish() {
    this.input.cancel()
    if (this.handsOn) this.hands.cancel()
    const receipt = this.studio.finish()
    if (!receipt) {
      this.notice('Style the hair first, then finish the visit.')
      return
    }
    this.inspecting = false
    this.e.controls[46] = 0
    // The clock can expire mid-wash or with the desk open. Clear the view
    // on every route to checkout without changing the client's actual hair.
    if (this.handsOn) {
      this.hands.empty()
      if (this.panelOpen) this.togglePanel()
    } else if (this.e.controls[38]) {
      this.e.controls[38] = 0
      this.e.controls[2] = this.oldPitch || 0
    }
    if (this.xr && !this.handsOn && !this.panelOpen) this.togglePanel()
    this.persist()
    this.desk.clear()
    this.sound.release()
    this.sound.quiet()
    if (this.handsOn) {
      this.reveal.start(receipt)
      this.desk.reveal()
      return receipt
    }
    this.paintFurther()
    if (!this.xr && !this.prefs.lowMotion && !document.hidden) this.twirl(receipt)
    else {
      this.desk.paid()
      this.emit('finish', receipt)
    }
    return receipt
  }
  // On a flat screen the chair turns once under the lights, then the result.
  twirl(receipt) {
    this.turning = { start: performance.now(), from: this.e.controls[0], receipt }
    this.desk.reveal()
    this.sound.hushMusic(0.28)
  }
  spin(now) {
    const s = this.turning
    const c = this.e.controls
    // Keep the turn in time with the invitation even when drawing a frame
    // takes longer than the simulation's maximum physics step.
    const t = clamp((now - s.start) / 1700)
    const u = t * t * (3 - 2 * t)
    c[0] = s.from + u * TAU
    if (t < 1) return
    c[0] = s.from
    c[9] = 1
    this.turning = null
    this.sound.hushMusic(1)
    const { passed, score } = s.receipt
    if (!s.silent) {
      this.sound.verdict(score >= 92 ? 'wow' : passed ? 'good' : 'mixed')
      this.desk.paid()
    }
    if (score >= 92) c[103] = 1
    this.emit('finish', s.receipt)
  }
  async photograph(label = '', side = null) {
    this.input.cancel()
    this.sound.play('shutter')
    this.emit('flash')
    const photo = this.photographer.session(label, side)
    try {
      await portfolio.save(photo)
      this.studio.data.signatures++
      this.persist()
      this.notice('Saved to your portfolio')
      this.emit('photo', photo)
    } catch {
      this.notice('Couldn’t save locally. Download the photo to keep it.')
      this.emit('download', photo)
    }
    return photo
  }
  loadSignature(photo) {
    this.input.cancel()
    if (this.studio.loadSignature(photo)) this.seat()
  }
  resize() {
    if (this.xr) return
    const { canvas } = this.e
    const ratio = pixelRatio(canvas, this.prefs.quality, this.e.software)
    const width = Math.max(2, Math.round(canvas.clientWidth * ratio))
    const height = Math.max(2, Math.round(canvas.clientHeight * ratio))
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    this.layout()
  }
  layout() {
    const e = this.e,
      b = e.canvas.getBoundingClientRect()
    const narrow = b.width < 760
    const short = b.height < 580
    const aspect = b.width / Math.max(1, b.height)
    const mirror = this.mirrorView && this.prefs.mirror
    const space = this.immersive ? 1 : narrow && !short ? 0.76 : short ? 0.86 : 0.93
    const framing = clamp(0.474 / (this.visit.length + 0.091), 0.78, 1.12)
    e.zoom = this.magnify * space * framing * clamp(aspect * (mirror ? 1.14 : 1.53), 0.62, 1.04)
    const target = (narrow || this.immersive ? 0 : Math.min(0.157, 196 / b.width)) - (mirror ? 0.19 : 0)
    e.eyeX = mirror ? 0.49 : 0.095
    e.centerX = target + (e.eyeX * e.zoom) / Math.tan(e.fov * 0.5) / (0.52 + e.controls[3]) / aspect
    e.centerY = this.immersive ? 0 : short ? 0.096 : narrow ? 0.061 : 0.062
    e.focusY = 1.254 + clamp((0.39 - this.visit.length) * 0.29, -0.048, 0.055)
  }
  zoom(value) {
    this.magnify = clamp(value, 0.57, 1.84)
    this.layout()
    this.emit('chair')
  }
  chair(turn = 0, rise = 0, pitch = 0, depth = 0) {
    const c = this.e.controls
    c[0] = (c[0] + turn) % TAU
    c[1] = clamp(c[1] + rise, 1.09, this.xr ? 1.91 : 1.58)
    c[2] = clamp(c[2] + pitch, -0.71, 0.78)
    c[3] = clamp(c[3] + depth, 0.362, 0.91)
    if (depth && !this.xr) this.layout()
    this.emit('chair')
  }
  resetChair() {
    this.e.controls.set([-0.263, 1.34, 0, 0.65])
    this.magnify = 1
    if (this.xr) this.calibrate()
    else this.layout()
    this.e.controls[9] = 1
  }
  calibrate() {
    const height = this.prefs.eyeHeight || this.e.feedback[27] || (this.prefs.seated ? 1.29 : 1.65)
    this.e.controls[1] = clamp(height - 0.061, 1.09, 1.86)
    this.e.controls[3] = this.prefs.seated ? 0.48 : 0.58
  }
  // How tall the player stands in the salon, and how far their hands go.
  fitPlayer(key, dir) {
    const [min, max, by] = key === 'stature' ? [-0.4, 0.6, 0.05] : [0, 0.4, 0.04]
    const value = clamp(Math.round((this.prefs[key] + dir * by) * 100) / 100, min, max)
    if (value !== this.prefs[key]) this.preference(key, value)
  }
  recenter() {
    if (this.xr) {
      this.e.controls[6] = 1
      this.e.controls[39] = 1
      this.calibrate()
      this.emit('chair')
    } else this.resetChair()
  }
  togglePanel() {
    this.panelOpen = !this.panelOpen
    this.e.controls[28] = +this.panelOpen
    if (this.panelOpen && !this.handsOn) this.e.controls[39] = 1
    if (this.panelOpen) this.tablet?.navigate('home')
    if (this.hands) this.hands.slate.dirty = true
  }
  async enterXR() {
    if (this.xr || this.connecting) return
    this.input.cancel()
    this.sound.arm()
    this.desk.clear()
    this.sound.reset()
    this.sound.tune(0)
    this.xrVisible = true
    this.connecting = true
    this.emit('connecting')
    try {
      const e = this.e
      const xr = await openSession({
        wants: e.x.wants,
        renderer: e.renderer,
        targetHz: 90,
        onVisibility: (visible) => {
          this.xrVisible = visible
          this.focusAudio(visible)
          this.lastFrame = 0
        },
        onEnd: () => this.leaveXR(),
      })
      this.xr = xr
      this.flatAudio = false
      this.xrVisible = xr.visible
      this.focusAudio(this.xrVisible)
      this.rack ??= new ToolRack(this)
      this.hands ??= new Hands(this)
      this.lesson ??= new Lesson(this)
      this.guest ??= new Guest(this)
      this.reveal ??= new Reveal(this)
      this.company ??= new Company(this)
      this.company.place = 0
      this.sound.podium = () => this.company.mouth
      // The first time in, a sign waits in the dark. Later the lights just rise.
      this.stage = { phase: this.welcomed || !this.prefs.handsOn ? 'rise' : 'title', t: 0, sign: 0, dark: 1 }
      this.guest.reset()
      e.controls[64] = +this.handsOn
      e.controls[89] = complexions[this.prefs.skin]
      this.rack.sync()
      this.quality = createQuality(xr, e.renderer)
      e.xrInput = createXRInput(xr.session, xr.space, xr)
      this.flatPose = e.controls.slice(0, 4)
      this.panelOpen = !this.handsOn
      this.e.controls[28] = +this.panelOpen
      if (this.handsOn) this.hands.empty()
      this.e.controls[6] = 1
      this.waitingForHeight = true
      this.lastFrame = 0
      window.cancelAnimationFrame(this.loop)
      this.emit('xr', true)
      this.tablet?.refresh()
      this.loop = xr.session.requestAnimationFrame(this.frame)
    } catch (error) {
      if (this.flatAudio) this.sound.tune(this.prefs.music)
      this.emit('xrError', error)
    } finally {
      this.connecting = false
      this.emit('connecting')
    }
  }
  leaveXR() {
    if (!this.xr) return
    this.input.cancel()
    this.reveal?.cancel()
    this.lesson?.pause()
    this.hands?.empty()
    this.e.xrInput.clear(this.e.x.input)
    this.e.xrInput = null
    const holder = document.getElementById('studio')
    if (holder && holder.firstElementChild !== this.e.canvas) holder.prepend(this.e.canvas)
    this.xr = null
    this.stage = null
    this.greeted = false
    this.sound.tune(0)
    this.desk.clear()
    this.sound.reset()
    clearTimeout(this.company?.calling)
    this.sound.podium = null
    for (const i of [93, 94, 95, 96, 97, 98, 100, 101, 103, 104, 105, 106, 107, 108, 110, 111, 112])
      this.e.controls[i] = 0
    this.panelOpen = true
    this.e.controls[43] = this.e.controls[50] = this.e.controls[64] = 0
    this.choose(this.settings, false)
    this.quality = null
    this.lastFrame = 0
    this.e.controls.set(this.flatPose, 0)
    this.e.controls[6] = 1
    this.focusAudio(!document.hidden && !this.blurred)
    this.resize()
    this.emit('xr', false)
    this.loop = window.requestAnimationFrame(this.frame)
  }
  // Slow bristles ease a knot out. A fast pull hurts, unless the other hand
  // is holding the lock above it.
  tugs(tool, knots, travel, dt, held = false) {
    if ((tool !== 4 && tool !== 5) || knots < 0.42 || held || dt <= 0) return false
    const hurt = travel / dt > 0.55
    if (hurt && this.e.time > (this.sore ?? 0)) {
      this.sore = this.e.time + 2.4
      this.studio.manner.tugs++
    }
    return hurt
  }
  get opening() {
    return this.stage?.phase === 'title' || this.stage?.phase === 'bloom'
  }
  // Lights down, change something, lights up.
  curtain(change) {
    if (!this.xr) change()
    else if (this.stage?.phase !== 'fall') this.stage = { phase: 'fall', t: 0, sign: 0, dark: 0, change }
  }
  // Runs the title, the rise of the lights and the curtain between clients.
  direct(dt) {
    const c = this.e.controls
    const s = this.stage
    c[93] = 1
    if (!s) return
    s.t += dt
    if (s.phase === 'title') {
      s.sign = Math.min(1, s.sign + dt * 1.5)
      const touched = this.e.feedback[146]
      // It opens by itself for anyone who waits.
      if (s.t > 0.9 && (touched || s.t > 6)) {
        if (touched) for (const h of [0, 1]) this.hands.buzz(h, 0.55, 90)
        this.sound.welcome()
        s.phase = 'bloom'
      }
    } else if (s.phase === 'bloom') {
      s.sign -= dt * 2.1
      if (s.sign <= 0) this.arrive()
    } else if (s.phase === 'fall') {
      s.dark = Math.min(1, s.dark + dt * 3.4)
      if (s.dark === 1) {
        const { change } = s
        s.phase = 'rise'
        change?.()
      }
    } else if (s.phase === 'rise') {
      if (!this.greeted) this.arrive()
      s.dark -= dt * (this.prefs.lowMotion ? 3 : 0.95)
      if (s.dark <= 0) this.stage = null
    }
    c[97] = this.stage ? clamp(s.dark) : 0
    c[98] = this.stage ? clamp(s.sign) : 0
  }
  // The salon is open: the record starts and Odette, or the client, says hello.
  arrive(now = false) {
    if (this.stage) Object.assign(this.stage, { phase: 'rise', sign: 0 })
    if (now) this.stage = null
    this.e.controls[97] = this.stage ? this.stage.dark : 0
    this.e.controls[98] = 0
    if (this.greeted) return
    this.greeted = this.welcomed = true
    this.sound.tune(this.prefs.music)
    if (this.handsOn && Lesson.due(this.prefs)) this.lesson.start()
    else this.guest.event('booking')
  }
  frame(now, frame) {
    const { e, xr, studio } = this
    if (!this.ready || Boolean(xr) !== Boolean(frame)) return
    this.loop = (xr?.session ?? window).requestAnimationFrame(this.frame)
    if (e.renderer.lost || (!xr && document.hidden)) return
    const pose = xr ? frame.getViewerPose(xr.space) : null
    if (xr && !pose) return
    if (xr) this.quality.update(now, pose)
    const seconds = this.lastFrame ? Math.max(0, (now - this.lastFrame) * 0.001) : 0
    this.lastFrame = now
    const dt = clamp(seconds, 0, 0.052)
    if (this.timed && !this.booked && e.tick(seconds) >= this.visit.limit) this.finish()
    if (this.prefs.lowMotion) e.controls[9] = 1
    e.controls[19] = Number(!this.blocked || !!xr)
    e.controls[40] = Number(this.booked || (!xr && this.blocked))
    const mixing =
      xr && this.tablet?.page === 'stir' && (this.settings.tool === 17 || this.settings.tool === 18)
    e.controls[50] = mixing ? 1 : 0
    if (mixing) {
      const { a, b, ratio } = this.formula
      e.controls[51] = ratio
      e.controls[52] = this.settings.color
      e.controls[53] = a
      e.controls[54] = b
    }
    this.desk.update(performance.now())
    if (xr) {
      this.reveal.update(dt)
      this.guest.update(dt)
      this.company.update()
      // The dish fills up over a shift.
      e.controls[105] = Math.min(1, studio.tipsOnDish / 160)
    }
    if (studio.elapse(seconds)) this.emit('wish')
    if (this.handsOn) this.hands.before()
    e.step(dt, pose, frame)
    if (this.turning) this.spin(now)
    e.controls[95] = e.controls[96] = e.controls[103] = e.controls[104] = 0
    if (e.feedback[148]) this.sound.coin((this.coins = (this.coins ?? 0) + 1))
    if (xr) this.direct(dt)
    if (mixing || this.stirred) this.stirBowl(now)
    if (xr && this.waitingForHeight) {
      if (this.waitingForHeight > 1) this.waitingForHeight--
      else {
        this.waitingForHeight = false
        this.calibrate()
        this.emit('chair')
      }
    }
    if (this.handsOn) {
      this.hands.update(1000 * e.time)
      this.lesson.update(now, dt)
    } else if (!this.booked) this.input.update()
    else if (xr) {
      if (e.feedback[17] === 2) this.togglePanel()
      this.tablet?.point(e.feedback[14], e.feedback[15], !!e.feedback[16])
    }
    if (
      this.inspecting &&
      (this.lamp !== e.feedback[52] || this.lampCount !== e.feedback[53]) &&
      (this.lamp === -1 || now - (this.lampTime ?? 0) >= 160)
    ) {
      this.lampTime = now
      this.lamp = e.feedback[52]
      this.lampCount = e.feedback[53]
      this.emit('lampCount')
    }
    if (this.prefs.coaching && this.lastCoach !== e.feedback[55]) {
      this.lastCoach = e.feedback[55]
      this.emit('strokeGuide')
    }
    if (xr) {
      this.tablet?.paint(now)
      if (this.handsOn) this.hands.paint(performance.now())
    }
    this.sound.follow(e.feedback)
    e.render(pose, frame)
    if (now - this.lastTick >= 600) {
      this.lastTick = now
      if (this.timed || studio.stats[0].heat > 0) {
        studio.sync()
        this.emit('tick')
      }
      if (
        (studio.dirty && !studio.pending) ||
        (this.timed && !this.booked && studio.grade.started && now - this.guard > 3000)
      ) {
        this.guard = now
        this.persist()
      }
    }
  }
}
