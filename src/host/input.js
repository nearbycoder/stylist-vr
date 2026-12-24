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
    this.lastHit = 0
    this.lastPulse = 0
    this.action = null
    this.connect()
  }
  hit(held = false, dt = 0.016) {
    const { e, game } = this
    e.controls[18] = +held
    e.step(0)
    if (held && e.feedback[4]) this.use(dt)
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
    this.lastHit = 0
    this.rejected = false
  }
  use(dt) {
    if (this.rejected) return
    const b = this.e.feedback
    const { game } = this
    const settings = game.settings
    if (!this.pressed) this.start()
    const now = performance.now()
    const id = b[35] ? 20 : settings.tool
    const dx = b[9],
      dy = b[10],
      dz = b[11]
    if (this.lastHit && now - this.lastHit < 14 && Math.hypot(dx, dy, dz) < 0.001) return
    const point = Array.from(b.subarray(6, 9))
    let force = 1
    if (gradual.has(id))
      force = clamp(
        Math.min(0.1, dt) * (id === 8 || id === 9 ? 3.8 : 5.7) + (!this.didWork ? 0.17 : 0),
        0.038,
        0.72,
      )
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
      this.lastHit = now
      this.effect(Array.from(b.subarray(21, 24)), b[13], n, id)
    }
  }
  effect(position, hand, n, id = this.game.settings.tool) {
    const { game, e } = this
    const tool = tools[id]
    game.sound.play(tool.sound, position, 0.61 + Math.min(0.22, n / 115))
    const now = performance.now()
    if (now - this.lastPulse > 75) {
      const weight = once.has(id) ? 0.65 : gradual.has(id) ? 0.28 : 0.36
      if (e.xrInput) e.xrInput.pulse(hand, weight * game.studio.prefs.haptics, once.has(id) ? 30 : 17)
      else if (navigator.vibrate && game.studio.prefs.haptics && navigator.userActivation?.isActive)
        navigator.vibrate(once.has(id) ? 15 : 7)
      this.lastPulse = now
    }
  }
  end() {
    if (!this.pressed) return
    this.pressed = false
    this.e.controls[18] = 0
    const changed = this.game.studio.end()
    if (changed) this.game.edited()
    else if (!this.rejected && !this.game.studio.receipt) this.game.warn(0)
    this.game.sound.release()
  }
  cancel() {
    this.end()
    this.e.controls[17] = this.e.controls[18] = 0
    this.action = null
    this.points.clear()
  }
  update(dt) {
    const { game, e } = this,
      b = e.feedback
    if (game.xr) {
      if (b[17] === 1) game.cycle(1)
      if (b[17] === 2) game.togglePanel()
      if (b[18] || b[19]) game.chair(b[18], b[19])
      game.tablet?.point(b[14], b[15], !!b[16])
      // One undo step per instrument, including a cut made by the free
      // hand while a grip holds the hair away from the head.
      if (this.pressed && this.second !== !!b[37]) this.end()
      this.second = !!b[37]
      if (b[12] && b[4]) {
        this.use(dt)
      } else if (!b[12]) this.end()
    } else {
      if (this.pressed && b[4] && repeatable.has(game.settings.tool)) this.use(dt)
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
        for (let i = 1; i <= count; i++) {
          this.at(last.x + (dx * i) / count, last.y + (dy * i) / count)
          this.hit(true, 0.01 / count)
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
