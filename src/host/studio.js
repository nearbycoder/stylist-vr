import { SHIFT, SHIFT_BONUS, clockIn, secondsFor, wishFor, wishMet, wishes } from '../../content/reactions.js'
import { FormulaBook } from './formulas.js'
import { clients, recipes, modes } from '../../content/catalog.js'
import { ornaments } from '../../content/ornaments.js'
import { occasions, eventsFor, validParty, milestone } from '../../content/events.js'
import { instructions } from '../../content/techniques.js'
import { defaultDesign } from '../../content/interiors.js'
import { STYLE_WORDS } from './engine.js'

const VERSION = 2
export const SAVE_KEY = 'velour/studio-v' + VERSION
export const utcDay = () => new Date().toISOString().slice(0, 10)
export const daySeed = (day) => Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000) & 0xffffff
const randomSeed = () => Math.floor(Math.random() * 0xfffffe) + 2
const initial = () => ({
  version: VERSION,
  mode: 0,
  ledger: null,
  slots: {},
  pending: [],
  clients: {},
  daily: {},
  shows: {},
  handwork: {},
  formulas: [],
  best: {},
  records: [],
  prefs: {
    guide: true,
    coaching: false,
    volume: 0.72,
    effects: 1,
    room: 0.31,
    ambience: 0,
    haptics: 0.7,
    mirror: true,
    hand: 0,
    precision: true,
    reach: 0.075,
    movement: 0,
    turn: 0,
    quality: 1,
    seated: true,
    tray: true,
    lowMotion: false,
    handsOn: true,
    skin: 2,
    lesson: 0,
    voice: true,
    // Metres added to the player's own height and to the length of an arm.
    stature: 0,
    arm: 0,
    // The record on the radio, and how loud it plays.
    music: 4,
    score: 0.5,
    panelSize: 1,
    eyeHeight: 0,
    largeText: false,
    contrast: false,
  },
  practice: { ...defaultDesign },
  brand: 'Velour',
  line: 'Atelier',
  history: [],
  signatures: 0,
})

export function encodeStyle(data) {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  let str = ''
  for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(str)
}
export function decodeStyle(str) {
  if (typeof str !== 'string' || str.length > STYLE_WORDS * 6) throw new Error('Invalid style')
  const bytes = atob(str)
  if (bytes.length !== STYLE_WORDS * 4) throw new Error('Invalid length')
  return new Float32Array(Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer)
}

export function validVisit(v) {
  const at = (list, id) => Number.isInteger(id) && id >= 0 && id < list.length
  if (
    !v ||
    !at(modes, v.mode) ||
    !at(clients, v.client) ||
    !at(recipes, v.recipe) ||
    !validParty(v) ||
    !Number.isInteger(v.seed) ||
    v.seed < 0 ||
    v.seed > 0xffffff ||
    !Array.isArray(v.tasks)
  )
    return false
  const recipe = recipes[v.recipe]
  return (
    v.tasks.length === recipe.tasks.length &&
    v.tasks.every((t, i) => {
      const [kind, zone, , variant] = recipe.tasks[i]
      return (
        t &&
        t.kind === kind &&
        t.zone === zone &&
        t.variant === variant &&
        Number.isInteger(t.value) &&
        t.value >= 0 &&
        t.value <= 0xffffff
      )
    })
  )
}

// Persistence, input gestures and screen transitions live here. All styling,
// settlement, purchasing and grading call the same Blood instance.
export class Studio {
  constructor(engine) {
    this.engine = engine
    this.data = initial()
    this.formulas = new FormulaBook(this)
    this.serial = 0
    this.undo = []
    this.redo = []
    this.pending = null
    // The hands that are in the middle of a stroke, and each stroke's serial.
    this.busy = new Set()
    this.serials = [0, 0]
    // A replayed lesson borrows the chair and must leave no trace.
    this.sandbox = false
    this.changed = false
    this.dirty = false
    this.receipt = null
    this.today = null
  }
  get visit() {
    return this.engine.visit
  }
  get party() {
    return milestone(this.visit, this.receipt)
  }
  get changingBooking() {
    const party = this.party
    return (
      (!this.receipt && !!(this.grade.work || this.accessory)) ||
      (!!party && !party.complete && party.scores.length > 0)
    )
  }
  // What this client hopes for, on top of the request.
  get wish() {
    return this.sandbox ? null : wishFor(this.visit, clients[this.visit.client].personality)
  }
  get tipsOnDish() {
    const { shift } = this.data
    if (!shift || this.visit.mode !== 0 || (shift.served === SHIFT && !this.receipt)) return 0
    return shift.tips
  }
  // The train clock starts on real contact, including during a long first
  // gesture. Undo and restarting the cut do not turn back a guest's clock.
  elapse(seconds) {
    const m = this.manner
    if (!m.started || this.receipt || wishes[this.wish]?.id !== 'quick' || seconds <= 0) return false
    const limit = secondsFor(this.visit)
    if (m.seconds > limit) return false
    const previous = m.seconds
    m.seconds = Math.min(limit + 1, previous + seconds)
    if (m.seconds > limit || Math.floor(previous / 3) !== Math.floor(m.seconds / 3)) this.dirty = true
    return m.seconds > limit || Math.floor(previous) !== Math.floor(m.seconds)
  }
  get advanceLabel() {
    const group = this.party
    if (!group) return this.visit.mode === 7 ? 'Try again' : 'Next client'
    if (group.complete) return 'Bookings'
    return this.visit.mode === 4 ? 'Next guest' : 'Next model'
  }
  get prefs() {
    return this.data.prefs
  }
  get design() {
    return this.visit.mode === 0 ? this.account : this.data.practice
  }
  get day() {
    return this.today ?? utcDay()
  }
  regular(id) {
    return !!(this.account.loyalty[id >>> 5] & (1 << (id % 32)))
  }
  open(record = null, mode = null) {
    const { engine: e } = this
    if (record && record.version === VERSION && record.slots && e.ledger(record.ledger)) {
      const fallback = initial()
      this.data = {
        ...fallback,
        ...record,
        prefs: { ...fallback.prefs, ...record.prefs },
        practice: { ...fallback.practice, ...record.practice },
      }
      // Teleport was the only default before the salon could be walked.
      if (record.prefs && !('handsOn' in record.prefs) && record.prefs.movement === 2)
        this.data.prefs.movement = 0
    }
    // Original releases counted every successful visit. Recover the
    // distinct roster without rolling back existing purchases or receipts.
    const ledger = e.ledger()
    if (ledger[5] && !ledger[30] && !ledger[31]) {
      ledger[5] = 0
      for (const [key, entry] of Object.entries(this.data.clients)) {
        if (entry.best < 80) continue
        const id = Number(key)
        ledger[30 + (id >>> 5)] = (ledger[30 + (id >>> 5)] | (1 << (id % 32))) >>> 0
        ledger[5]++
      }
      e.ledger(ledger)
    }
    this.account = e.account()
    this.change(modes[mode] ? mode : modes[this.data.mode] ? this.data.mode : 0)
  }
  checkpoint() {
    if (!this.visit || this.sandbox) return
    const mode = this.visit.mode
    this.data.slots[mode] = {
      visit: this.visit,
      grade: this.engine.grade(),
      hair: encodeStyle(this.engine.save()),
      receipt: this.receipt,
      ...(mode === 0 ? { manner: { ...this.manner } } : {}),
      accessory: this.accessory,
    }
    this.data.ledger = this.engine.ledger()
  }
  record() {
    this.checkpoint()
    return this.data
  }
  change(mode) {
    if (!modes[mode]) return false
    this.end()
    this.checkpoint()
    this.data.mode = mode
    const slot = this.data.slots[mode]
    if (
      slot &&
      validVisit(slot.visit) &&
      slot.visit.mode === mode &&
      (mode !== 7 || slot.visit.seed === daySeed(this.day))
    ) {
      try {
        this.seat(slot.visit, slot)
        return true
      } catch {
        delete this.data.slots[mode]
      }
    }
    this.next()
    return true
  }
  offer(mode = this.data.mode, seed = null, client = -1, recipe = -1) {
    if (mode === 7) seed = daySeed(this.day)
    if (seed === null) seed = mode === 0 && this.account.completed === 0 ? 1 : randomSeed()
    return this.engine.offer({ mode, seed, client, recipe })
  }
  invite(id, seed = randomSeed(), marks = [], cast = null) {
    const v = this.engine.invite(id, seed, marks.length)
    // Keep the original cast across releases, even when new profiles
    // change the pool of eligible people halfway through a show.
    cast ??= occasions[id].looks.map((_, slot) => this.engine.invite(id, seed, slot).client)
    const client = cast[marks.length]
    const job = client === v.client ? v : this.offer(v.mode, v.seed, client, v.recipe)
    const ticket = { ...job, party: { id, seed, marks: [...marks], cast: [...cast] } }
    if (!validParty(ticket)) throw Error('Invalid invitation')
    return ticket
  }
  queue(refresh = false) {
    const mode = this.data.mode
    if (mode === 7) return [this.offer(7)]
    if (
      refresh ||
      !Array.isArray(this.data.pending) ||
      this.data.pending.some(
        (v) =>
          !validVisit(v) ||
          v.mode !== mode ||
          (mode === 0 && clients[v.client].vip && !this.account.exclusive),
      )
    )
      this.data.pending = []
    const pending = this.data.pending
    for (let i = 0; pending.length < 3 && i < 90; i++) {
      const job = this.offer(mode, randomSeed())
      if (
        i < 35 &&
        [...pending, this.visit].some((x) => x?.client === job.client || x?.recipe === job.recipe)
      )
        continue
      pending.push(job)
    }
    return pending
  }
  next(which = null) {
    const mode = this.data.mode
    let visit = which
    if (!which) {
      const first = !this.visit || this.visit.mode !== mode
      const events = eventsFor(mode)
      const party = this.party
      if (first && events.length) {
        const featured = events.find((x) => !this.data.shows[x.id]?.wins) || events[0]
        visit = this.invite(featured.id)
      } else if (!first && this.receipt && party && !party.complete) {
        visit = this.invite(party.story.id, party.seed, party.scores, this.visit.party.cast)
      } else if (mode === 7 || first) visit = this.offer(mode)
      else visit = this.queue()[0]
    }
    this.seat(visit)
    this.data.pending = this.data.pending.filter((x) => x?.seed !== visit.seed && x?.mode === mode)
    this.queue()
    return visit
  }
  seat(visit, slot = null) {
    const e = this.engine
    this.busy.clear()
    this.pending = null
    this.changed = false
    this.undo = []
    this.redo = []
    this.accessory = slot?.accessory ?? 0
    // Older slots have the work counter but no record of elapsed time.
    this.manner = { tugs: 0, seconds: 0, started: !!slot?.grade?.work, ...slot?.manner }
    this.receipt = slot?.receipt ?? null
    // The booking stores its procedural targets and its original starting values.
    // Reseating by ID alone would silently discard the randomized fringe length.
    e.offer(visit, true)
    if (!e.resume(visit, slot?.grade)) throw Error('Unreadable appointment')
    e.clientStyle(visit)
    this.before = e.save()
    if (slot && !e.restore(decodeStyle(slot.hair))) throw Error('Unreadable style')
    this.data.mode = visit.mode
    this.sync()
    this.dirty = true
  }
  sync() {
    const e = this.engine
    this.grade = e.grade()
    this.account = e.account()
    this.stats = e.measure()
  }
  snapshot() {
    return { hair: this.engine.save(), grade: this.engine.grade(), accessory: this.accessory }
  }
  // Both hands can work at once. The undo step opens with the first stroke
  // and closes with the last, so it always restores one consistent style.
  begin(hand = 0) {
    if (this.busy.has(hand)) this.end(hand)
    if (!this.busy.size) {
      if (this.pending) this.end()
      this.changed = false
      this.pending = this.snapshot()
    }
    this.busy.add(hand)
    this.serial = (this.serial % 0xfffefe) + 1
    this.serials[hand] = this.serial
  }
  apply(settings) {
    const hand = settings.hand ?? 0
    if (!this.pending || !this.busy.has(hand)) this.begin(hand)
    const result = this.engine.stroke({ ...settings, serial: this.serials[hand] })
    if (result > 0) {
      this.manner.started = true
      this.changed = true
      this.dirty = true
    }
    return result
  }
  get techniques() {
    return Object.keys(this.data.handwork).length
  }
  end(hand = null) {
    const changed = this.changed
    this.learned = -1
    if (this.pending && changed) {
      for (const h of hand === null ? this.busy : [hand]) this.log(this.engine.handwork(this.serials[h]))
    }
    if (hand !== null) {
      this.busy.delete(hand)
      if (this.busy.size) {
        if (changed) this.sync()
        return changed
      }
    }
    this.busy.clear()
    if (this.pending && changed) {
      this.undo.push(this.pending)
      if (this.undo.length > 32) this.undo.shift()
      this.redo = []
      this.sync()
    }
    this.changed = false
    this.pending = null
    return changed
  }
  log(id) {
    if (id < 0) return
    const total = this.data.handwork[id] || 0
    if (total === 0) this.learned = id
    this.data.handwork[id] = Math.min(99999, total + 1)
  }
  whole(settings) {
    this.begin()
    const result = this.apply({ ...settings, whole: true })
    this.end()
    return result
  }
  travel(dir) {
    this.end()
    const current = this.snapshot()
    if (current.grade.expired || current.grade.paid) return false
    const [from, to] = dir < 0 ? [this.undo, this.redo] : [this.redo, this.undo]
    if (!from.length) return false
    const state = from.pop()
    to.push(current)
    this.engine.resume(this.visit, {
      ...state.grade,
      supplies: current.grade.supplies,
      seconds: current.grade.seconds,
      started: current.grade.started,
    })
    this.engine.restore(state.hair)
    this.accessory = state.accessory
    this.dirty = true
    this.sync()
    return true
  }
  canWear(id) {
    if (!Number.isInteger(id) || !ornaments[id]) return false
    const { prize, minimum } = ornaments[id]
    if (this.visit.mode === 1 || this.visit.mode === 8) return true
    if (minimum) return this.techniques >= minimum
    if (!prize) return true
    return eventsFor(prize).some((x) => this.data.shows[x.id]?.wins > 0)
  }
  wear(id) {
    if (!this.canWear(id) || this.receipt || this.engine.grade().expired || id === this.accessory)
      return false
    this.begin()
    this.accessory = id
    this.changed = true
    this.dirty = true
    return this.end()
  }
  get canRestart() {
    return !this.receipt && this.visit.mode !== 9 && !!(this.grade.work || this.accessory)
  }
  restart() {
    this.end()
    if (!this.canRestart) return false
    // Restoring a client's arrival look is one reversible styling action.
    // Keep the appointment and its paid products, team and account intact.
    this.begin()
    if (!this.engine.restore(this.before)) {
      this.busy.clear()
      this.pending = null
      return false
    }
    this.engine.resume(this.visit, { supplies: this.pending.grade.supplies })
    this.accessory = 0
    this.dirty = true
    this.changed = true
    return this.end()
  }
  purchase(kind, id = 0) {
    const cost = this.engine.buy(kind, id)
    if (cost < 0) return cost
    this.sync()
    this.dirty = true
    if (kind === 1) this.queue(true)
    if (cost > 0) this.history({ cost, kind, id })
    return cost
  }
  history(entry) {
    this.data.history.unshift({ day: this.day, balance: this.account.cash, ...entry })
    this.data.history.length = Math.min(this.data.history.length, 100)
  }
  finish() {
    this.end()
    const v = this.visit,
      g = this.engine.grade()
    if (g.paid || (!g.work && !g.expired)) return null
    const exclusive = this.account.exclusive
    const known = this.regular(v.client)
    const { wish } = this
    const r = this.engine.settle()
    r.regular = !known && r.passed && v.mode === 0
    if (v.mode === 0 && !this.sandbox) {
      const thanks = (amount, key) => {
        if (!amount || !this.engine.thank(amount)) return
        r[key] = amount
        r.tip += amount
        r.total += amount
      }
      r.wish = wish
      if (r.passed && wishMet(wish, this)) thanks(wishes[wish].tip, 'bonus')
      this.data.shift = clockIn(this.data.shift, r, clients[v.client].name)
      if (this.data.shift.served === SHIFT) {
        thanks(SHIFT_BONUS, 'house')
        this.data.shift.tips += r.house ?? 0
      }
    }
    this.receipt = r
    this.sync()
    this.dirty = true
    const show = this.party
    if (show?.complete) {
      const record = (this.data.shows[show.story.id] ??= { best: 0, visits: 0, wins: 0 })
      record.visits++
      record.best = Math.max(record.best, show.average)
      if (show.earned) record.wins++
    }
    this.data.best[v.mode] = Math.max(this.data.best[v.mode] || 0, r.score)
    if (v.mode === 7) {
      const key = new Date(v.seed * 86400000).toISOString().slice(0, 10)
      this.data.daily[key] = Math.max(this.data.daily[key] || 0, r.score)
    }
    if (v.mode === 0) {
      const log = this.data.clients[v.client] || { visits: 0, best: 0 }
      log.visits++
      log.best = Math.max(log.best, r.score)
      this.data.clients[v.client] = log
      this.history({ client: v.client, recipe: v.recipe, ...r })
      if (this.account.exclusive !== exclusive) this.queue(true)
    }
    this.undo = []
    this.redo = []
    return r
  }
  // This isolated simulation has no access to stock or work credit in the main
  // salon. It only supplies the target hair geometry for a reference photo.
  reference(other) {
    const v = this.visit
    other.offer({ ...v, mode: 1 }, true)
    other.clientStyle(v)
    for (const step of instructions(v)) other.stroke({ ...step, whole: true })
    return other.save()
  }
  loadSignature(photo) {
    const v = photo.visit
    if (!validVisit(v)) return false
    const visit = this.offer(1, v.seed, v.client, 6)
    this.end()
    this.checkpoint()
    this.seat(visit)
    if (!this.engine.restore(decodeStyle(photo.hair))) return false
    this.accessory = photo.accessory ?? 0
    this.sync()
    this.dirty = true
    return true
  }
}
