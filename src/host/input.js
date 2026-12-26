import { clamp } from '../art/mesh.js'
import { tools } from '../../content/catalog.js'

export function pointRay(e, u, v) {
  const f = e.zoom / Math.tan(e.fov * 0.5)
  const x = ((u * 2 - 1 - e.centerX) * e.canvas.width) / e.canvas.height / f
  const y = (1 - v * 2 - e.centerY) / f
  e.controls.set([x, y, -1, e.eyeX ?? 0, e.focusY, e.eyeZ ?? 0.52], 20)
}

const gradual = new Set([6, 7, 8, 9, 12, 13, 14, 15, 16])
const repeatable = new Set([4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 20])
const once = new Set([0, 1, 3, 10, 11, 17, 18, 19, 22, 23])
export const feedbackMessages = {
  '-1': 'This appointment is closed.',
  '-2': 'Unlock this tool in your salon’s training menu.',
  '-3': 'Out of product. Restock at the salon counter.',
  0: 'No change here. Check the length, section or clips.',
}

// How much one frame of contact does. Heat and liquid follow time, bristles
// follow distance, and a blade acts once.
export function strokeForce(id, first, dt, travel) {
  if (gradual.has(id)) {
    // A short initial dose gives taps immediate feedback. A heater or
    // liquid then runs on contact time alone, including during a sweep.
    return first ? 0.17 : dt * (id === 8 || id === 9 ? 3.8 : 5.7)
  }
  // Bristles work through knots with distance. A stationary brush
  // shouldn't repeatedly detangle the same patch or vibrate forever.
  if (id === 4 || id === 5) return first ? 0.18 : clamp(travel * 9.5)
  return !first && travel < 0.00001 && id !== 20 ? 0 : 1
}

// One gesture may visit many locks. Lock IDs are de-duplicated in Blood by
// the gesture serial. Between sparse pointer samples we reproject short steps.
export class StylistInput {
  constructor(game) {
    this.game = game
    this.e = game.e
    this.canvas = game.e.canvas
    this.points = new Map()
    this.pressed = false
    this.didWork = false
    this.contactTime = null
    this.lastPulse = 0
    this.action = null
    this.connect()
  }
  hit(held = false, now = performance.now()) {
    const { e, game } = this
    e.controls[18] = +held
    e.step(0)
    if (held && e.feedback[4]) this.use(now)
    else if (!e.feedback[4]) this.contactTime = null
    return e.feedback[4] === 1
  }
  at(x, y) {
    const b = this.canvas.getBoundingClientRect()
    pointRay(this.e, (x - b.left) / b.width, (y - b.top) / b.height)
    this.e.controls[17] = 1
  }
  start() {
    this.game.studio.begin()
    this.pressed = true
    this.didWork = false
    this.contactTime = null
    this.rejected = false
  }
  use(now = performance.now()) {
    if (this.rejected) return
    const b = this.e.feedback
    const { game } = this
    const settings = game.settings
    if (!this.pressed) this.start()
    const id = b[35] ? 20 : settings.tool
    const dx = b[9],
      dy = b[10],
      dz = b[11]
    const first = this.contactTime === null
    const dt = first ? 0 : clamp((now - this.contactTime) * 0.001, 0, 0.1)
    this.contactTime = now
    const travel = Math.hypot(dx, dy, dz)
    const point = Array.from(b.subarray(6, 9))
    const force = strokeForce(id, first, dt, travel)
    if (!force) return
    const options = { ...settings, tool: id, point, drag: [dx, dy, dz], force }
    if (id === 8) options.length = clamp(settings.length + b[20], 0.24, 1)
    const n = game.studio.apply(options)
    if (n < 0) {
      this.rejected = true
      game.warn(n)
      return
    }
    if (n) {
      this.didWork = true
      this.lastTool = id
      game.tugs?.(id, b[43], travel, dt, !!b[35])
      this.effect(Array.from(b.subarray(21, 24)), b[13], n, id)
    }
  }
  effect(position, hand, n, id = this.game.settings.tool, material = this.e.feedback.subarray(42, 45)) {
    const { game, e } = this
    const tool = tools[id]
    const [wet, knots] = material
    const density = material[2] || 1
    const shearing = id <= 3 || id === 21
    const bristles = id === 4 || id === 5 || id === 20
    const weight = clamp(0.25 + density * 0.25 + n / 120)
    const resistance = bristles
      ? clamp(0.16 + knots * 0.65 + 0.12 * wet + 0.11 * weight)
      : shearing
        ? 0.28 + weight * 0.51
        : once.has(id)
          ? 0.53
          : 0.14 + weight * 0.18
    const cue = (id === 4 || id === 5) && wet >= 0.38 ? 'damp' : tool.sound
    game.sound.play(cue, position, 0.43 + 0.37 * resistance + 0.13 * weight, resistance, hand)
    const now = performance.now()
    const power = game.studio.prefs.haptics
    if (power > 0 && now - this.lastPulse > (bristles ? 56 : 75)) {
      const duration = shearing ? 27 : bristles ? Math.round(8 + resistance * 21) : 17
      if (e.xrInput) e.xrInput.pulse(hand, resistance * power, duration)
      else if (navigator.vibrate && navigator.userActivation?.isActive)
        navigator.vibrate(Math.max(1, Math.round(duration * 0.58 * power)))
      this.lastPulse = now
    }
  }
  end() {
    if (!this.pressed) return
    this.pressed = false
    this.e.controls[18] = 0
    const changed = this.game.studio.end()
    if (changed) {
      const id = this.game.studio.learned
      this.game.edited(this.lastTool)
      if (id >= 0) this.game.markTechnique?.(id)
    } else if (!this.rejected && !this.game.studio.receipt) this.game.warn(0)
    this.game.sound.release()
  }
  cancel() {
    this.game.hands?.cancel()
    this.end()
    this.e.controls[17] = this.e.controls[18] = 0
    this.action = null
    this.points.clear()
  }
  update() {
    const { game, e } = this,
      b = e.feedback
    if (!b[4]) this.contactTime = null
    if (game.xr) {
      if (b[47]) game.rack?.take(b[47])
      if (b[17] === 1) game.cycle(1)
      if (b[17] === 2) game.togglePanel()
      if (b[18] || b[19]) game.chair(b[18], b[19])
      game.tablet?.point(b[14], b[15], !!b[16])
      // One undo step per instrument, including a cut made by the free
      // hand while a grip holds the hair away from the head.
      if (this.pressed && this.second !== !!b[37]) this.end()
      this.second = !!b[37]
      if (b[12] && b[4]) {
        this.use(1000 * e.time)
      } else if (!b[12]) this.end()
    } else {
      if (this.pressed && b[4] && repeatable.has(game.settings.tool)) this.use()
      const cursor = this.action === 'orbit' ? 'grabbing' : b[4] ? 'none' : 'grab'
      if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor
    }
    if (this.pressed && this.didWork && performance.now() - (this.lastProgress || 0) > 175) {
      this.lastProgress = performance.now()
      game.studio.sync()
      game.emit('progress')
    }
    if (this.zone !== b[5]) {
      this.zone = b[5]
      game.emit('hover', b[5])
    }
  }
  connect() {
    const { canvas, e, game } = this
    canvas.addEventListener('contextmenu', (event) => event.preventDefault())
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()
        game.zoom(game.magnify * Math.exp(-event.deltaY * 0.0013))
      },
      { passive: false },
    )
    canvas.addEventListener('pointerdown', (event) => {
      if (game.xr || game.blocked) return
      event.preventDefault()
      game.sound.arm()
      const { pointerId, clientX: x, clientY: y } = event
      canvas.setPointerCapture(pointerId)
      this.points.set(pointerId, { x, y })
      if (this.points.size > 1) {
        this.end()
        this.action = 'pinch'
        this.distance = this.separation()
        e.controls[17] = 0
        return
      }
      this.at(x, y)
      if (event.button === 0 && !event.shiftKey && !event.altKey && this.hit()) {
        this.action = 'style'
        this.start()
        this.hit(true)
      } else {
        this.action = 'orbit'
        e.controls[17] = 0
      }
    })
    canvas.addEventListener('pointermove', (event) => {
      if (game.xr || game.blocked) return
      const { pointerId, clientX: x, clientY: y } = event
      const last = this.points.get(pointerId)
      if (!last) {
        if (!this.points.size && event.pointerType !== 'touch') this.at(x, y)
        return
      }
      this.points.set(pointerId, { x, y })
      const dx = x - last.x,
        dy = y - last.y
      if (this.action === 'pinch' && this.points.size > 1) {
        const dist = this.separation()
        if (this.distance > 10 && dist > 10) game.zoom((game.magnify * dist) / this.distance)
        this.distance = dist
      } else if (this.action === 'orbit') {
        game.chair(dx * 0.009, 0, -dy * 0.003)
      } else if (this.action === 'style' && this.pressed) {
        const detail = game.settings.tool === 3
        const count = clamp(Math.ceil(Math.hypot(dx, dy) / (detail ? 3 : 14)), 1, detail ? 30 : 9)
        // Subdivide the time between real events as well as the path.
        // A coalesced pointer event gets exactly one event's contact time.
        const now = performance.now()
        const prior = Math.max(this.contactTime ?? now, now - 100)
        for (let i = 1; i <= count; i++) {
          this.at(last.x + (dx * i) / count, last.y + (dy * i) / count)
          this.hit(true, prior + ((now - prior) * i) / count)
        }
      }
    })
    const up = (event) => {
      if (!this.points.has(event.pointerId)) return
      if (this.action === 'style' && event.type === 'pointerup') {
        this.at(event.clientX, event.clientY)
        this.hit(true)
      }
      this.end()
      this.points.delete(event.pointerId)
      if (this.points.size === 0) this.action = null
      else this.action = 'orbit'
      if (event.pointerType === 'touch' || event.type !== 'pointerup') e.controls[17] = 0
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, up)
    canvas.addEventListener('pointerleave', () => {
      if (!this.points.size) e.controls[17] = 0
    })
    window.addEventListener('blur', () => this.cancel())
  }
  separation() {
    const [a, b] = this.points.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
}
