import { pixelRatio } from '../host/quality.js'
import { loadStudio } from '../host/engine.js'
import { clients, tools } from '../../content/catalog.js'
import { looks, toolDemos } from '../../content/showcase.js'
import { installStudio } from '../art/studio.js'
import { decorate, stationKit, equip } from '../art/tools.js'
import { toolDefault } from '../../content/techniques.js'
import { Soundstage } from '../host/sound.js'
import { clamp } from '../art/mesh.js'

export function prepareLook(e, look, styled = true) {
  const { client, seed, recipe, angle, strokes, accessory } = look
  e.offer({ mode: 1, seed, recipe, client }, true)
  e.setHead({ ...clients[client], seed })
  e.controls.set([angle, 1.34, 0, 0.65])
  e.controls[9] = 1
  e.controls[11] = styled ? 0.65 : 0.16
  if (styled) for (const stroke of strokes) e.stroke({ ...stroke, whole: true })
  decorate(e, styled ? accessory || 0 : 0)
}

export class Showcase {
  static async mount(canvas) {
    const e = await loadStudio()
    await e.mount(canvas)
    stationKit(e)
    const view = new Showcase(e)
    view.select('looks', 0)
    await e.warm()
    return view
  }
  constructor(e) {
    this.e = e
    this.audible = new Soundstage({ volume: 0.63, room: 0 })
    this.canvas = e.canvas
    this.loop = this.loop.bind(this)
    this.busy = false
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.yaw = -0.49
    this.visibility = false
    this.size = new ResizeObserver(() => this.fit())
    this.size.observe(e.canvas)
    this.fit()
    e.canvas.addEventListener('pointerdown', (event) => {
      this.x = event.clientX
      this.dragging = true
      e.canvas.setPointerCapture(event.pointerId)
      e.canvas.classList.add('moving')
    })
    e.canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging) return
      this.yaw += (event.clientX - this.x) * 0.011
      this.x = event.clientX
    })
    e.canvas.addEventListener('lostpointercapture', () => {
      this.dragging = false
      e.canvas.classList.remove('moving')
    })
    e.canvas.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        this.yaw += event.key === 'ArrowRight' ? 0.28 : -0.28
        event.preventDefault()
      }
    })
  }
  fit() {
    const { e, canvas } = this
    const scale = pixelRatio(canvas, e.quality, e.software, true)
    const w = Math.round(canvas.clientWidth * scale),
      h = Math.round(canvas.clientHeight * scale)
    if (w > 0 && h > 0) {
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
    }
    const room = this.mode === 'salon'
    e.eyeX = room ? 0.17 : 0
    e.eyeZ = room ? 1.43 : 0.52
    e.focusY = room ? 1.31 : 1.266
    e.zoom = room ? 0.46 : Math.min(1.12, (1.29 * w) / Math.max(1, h))
    e.controls[10] = +room
  }
  select(mode, index, take = false) {
    const e = this.e
    const reset = this.mode !== mode || !take
    this.mode = mode
    this.paint = null
    this.audible.release()
    e.controls[19] = 0
    const room = mode === 'salon' ? index : 0
    if (this.room !== room) {
      this.room = room
      installStudio(e, { theme: this.room, floor: this.room, chair: this.room, stations: 3 })
    }
    if (mode === 'salon') {
      e.controls[5] = 2
      e.controls[10] = 0
      this.yaw = 0
    } else {
      e.controls[5] = 0
      if (mode === 'looks' || reset) {
        const look = looks[mode === 'looks' ? index : 0]
        prepareLook(e, look, mode === 'looks')
        this.yaw = look.angle
      }
      if (mode === 'tools' && take) {
        const { tool, options } = toolDemos[index]
        if (tool === 15 && e.measure()[0].foam < 0.05) e.stroke({ tool: 13, whole: true })
        if (tool === 6 && e.measure()[0].wet < 0.05) e.stroke({ tool: 12, whole: true })
        if (tool === 0 && e.measure()[0].length < 0.22) e.stroke({ tool: 19, length: 0.39, whole: true })
        if (tool === 22 && e.measure()[0].braid > 0.7) e.stroke({ tool: 23, whole: true })
        const action = { ...toolDefault(tool), ...options }
        equip(e, action)
        this.audible.arm()
        this.audible.play(tools[tool].sound, [0, 0, -0.54])
        this.pass = (this.pass || 0) + 1
        this.paint = { action, start: performance.now(), n: 0 }
      } else this.paint = null
    }
    this.fit()
  }
  running(on) {
    if (this.visibility === on) return
    this.visibility = on
    if (on) {
      this.last = 0
      this.raf = requestAnimationFrame(this.loop)
    } else {
      cancelAnimationFrame(this.raf)
      this.audible.release()
    }
  }
  loop(now) {
    if (!this.visibility) return
    this.raf = requestAnimationFrame(this.loop)
    if (this.last && now - this.last < 25) return
    const e = this.e,
      dt = this.last ? clamp((now - this.last) * 0.001, 0, 0.045) : 0
    this.last = now
    e.controls[0] = this.yaw + (this.dragging || this.reduced ? 0 : 0.056 * Math.sin(now * 0.00081))
    if (this.mode === 'salon') {
      e.eyeX = 0.14 + Math.sin(this.yaw) * 0.92
      e.centerX = e.eyeX * 0.31
    } else e.centerX = 0
    if (this.paint) {
      const { action, start } = this.paint
      const t = clamp((now - start) / (this.reduced ? 1 : 1150))
      const next = Math.ceil(t * 6)
      while (this.paint.n < next) {
        const zone = [1, 0, 2, 3, 4, 5][this.paint.n++]
        e.stroke({
          ...action,
          zone,
          serial: this.reduced ? 0 : this.pass,
          whole: true,
          point: [0.084, 0.128 - 0.331 * t, 0.092],
        })
      }
      e.controls.set([action.tool, -1, action.radius, 1, 0, 1], 14)
      e.controls.set([0.084, -0.331 * t + 0.19, -1.1, 0, 1.266, 0.52], 20)
      e.controls[26] = 1
      if (t >= 1) {
        this.paint = null
        e.controls[19] = 0
        this.audible.release()
      }
    } else e.controls[19] = 0
    e.step(dt)
    e.render()
  }
}
