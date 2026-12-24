// The tray uses exactly the same instruments as the moving hand. Only the
// six meshes in the open drawer are resident on the GPU, even after cycling.
import { Mesh, M, PI, rot } from './mesh.js'
import { mixingKit } from './bowl.js'
import { equipment } from './tools.js'
import { toolDefault, toolSummary } from '../../content/techniques.js'
import { tools } from '../../content/catalog.js'

export const drawers = [
  [0, 5, 4, 6, 8, 17],
  [1, 2, 3, 21, 11, 20],
  [12, 13, 14, 15, 16, 7],
  [9, 10, 18, 19, 22, 23],
]
export const drawerNames = ['Essentials', 'Barber', 'Wash', 'Finish']
const names = drawerNames
const gold = 0xdeae73
const wine = 0x532437
const chrome = 0xac8c72

// Arrange the two halves of articulated models at a readable resting angle.
// Normalise around the actual bounds rather than the tool's working pivot.
export function drawerModel(settings) {
  const { body, joint } = equipment(settings)
  const raw = new Mesh()
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (const model of [body, joint]) {
    if (!model) continue
    const angles = model === joint && [0, 1, 8, 9, 11].includes(settings.tool) ? [0, 0, 0.24] : null
    const v = model.vertices
    const base = raw.p.length / 8
    for (let j = 0; j < v.length; j += 8) {
      const p = rot(v.subarray(j, j + 3), angles)
      for (let d = 0; d < 3; d++) {
        hi[d] = Math.max(hi[d], p[d])
        lo[d] = Math.min(lo[d], p[d])
      }
      raw.vertex(p, rot(v.subarray(j + 3, j + 6), angles), v[j + 6], v[j + 7])
    }
    for (const index of model.indices) raw.index.push(base + index)
  }
  const s = Math.min(0.144 / (hi[0] - lo[0]), 0.053 / (hi[1] - lo[1]), 0.057 / (hi[2] - lo[2]), 1.15)
  return new Mesh()
    .join(raw, [(-(lo[0] + hi[0]) * s) / 2, 0.007 - ((lo[1] + hi[1]) * s) / 2, 0.002 - lo[2] * s], null, s)
    .finish()
}

export function rackKit(engine) {
  mixingKit(engine)
  const body = new Mesh(),
    dot = new Mesh(),
    frame = new Mesh(),
    face = new Mesh()
  body.box([0, 0.015, -0.014], [0.346, 0.37, 0.021], wine, M.leather)
  body.box([0, 0.015, -0.016], [0.348, 0.372, 0.005], gold, M.gold)
  body.box([0, 0.015, -0.005], [0.337, 0.362, 0.009], 0x21141c, M.leather)
  for (const sign of [-1, 1]) {
    body.box([sign * 0.167, 0.015, -0.002], [0.006, 0.359, 0.009], gold, M.gold)
    body.box([0, 0.015 + sign * 0.177, -0.002], [0.329, 0.006, 0.009], gold, M.gold)
    for (const corner of [-1, 1]) {
      body.cylinder([sign * 0.167, 0.015 + corner * 0.177, 0.001], 0.004, 0.005, chrome, M.gold, 10, [
        PI / 2,
        0,
        0,
      ])
    }
    frame.box([sign * 0.077, 0, 0.0017], [0.00085, 0.076, 0.0008], gold, M.gold)
    frame.box([0, sign * 0.038, 0.0017], [0.154, 0.00085, 0.0008], gold, M.gold)
  }
  dot.box([0, 0, 0], [0.052, 0.0022, 0.0016], gold, M.lit)
  body.cylinder([0, -0.206, -0.09], 0.011, 0.254, chrome, M.gold, 10, [0.61, 0, 0])
  for (const [u, v] of [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ])
    face.vertex([(u - 0.5) * 0.328, 0.015 + (0.5 - v) * 0.354, 0.0007], [0, 0, 1], u, v)
  face.quad(0, 1, 2, 3)
  for (const [slot, m] of [
    [32, body],
    [39, dot],
    [40, frame],
    [41, face],
  ])
    engine.mesh(slot, m.finish())
}

export class ToolRack {
  constructor(g) {
    this.g = g
    this.page = -1
    this.models = []
    this.canvas = document.createElement('canvas')
    this.canvas.width = 656
    this.canvas.height = 708
    this.ctx = this.canvas.getContext('2d', { alpha: false })
    rackKit(g.e)
  }
  sync(page = drawers.findIndex((ids) => ids.includes(this.g.settings.tool))) {
    const { g } = this
    const c = g.e.controls
    if (!g.prefs.tray || !g.xr) {
      c[43] = 0
      return
    }
    this.page = (Math.max(0, page) + drawers.length) % drawers.length
    const ids = drawers[this.page]
    this.locked = 0
    for (const [slot, id] of ids.entries()) {
      const settings = g.stash[id] || toolDefault(id)
      const key = [id, settings.color, settings.length].join('/')
      if (this.models[slot] !== key) {
        g.e.mesh(33 + slot, drawerModel(settings))
        this.models[slot] = key
      }
      if (g.career && tools[id].tier > g.studio.account.tier) this.locked |= 1 << slot
    }
    g.e.controls.set([this.page + 1, ids.indexOf(g.settings.tool) + 1, this.locked], 43)
    this.paint()
  }
  paint() {
    if (this.page < 0) return
    const c = this.ctx
    const g = this.g
    const row = drawers[this.page]
    c.fillStyle = '#321724'
    c.fillRect(0, 0, 656, 708)
    c.textBaseline = 'middle'
    c.fillStyle = '#ebc28e'
    c.textAlign = 'left'
    c.font = 'bold 27px "DM Sans", sans-serif'
    c.fillText(names[this.page], 22, 43, 230)
    c.font = '500 24px "DM Sans", sans-serif'
    c.textAlign = 'right'
    c.fillText(g.handsOn ? 'Take a tool · put it back here' : toolSummary(g.settings), 634, 43, 372)
    c.textAlign = 'center'
    for (const [i, id] of row.entries()) {
      const x = 328 + (i % 2 ? 162 : -162),
        y = 384 - 208 + 168 * Math.floor(i / 2)
      const locked = !!(this.locked & (1 << i))
      const active = g.handsOn ? g.hands.has(id) : id === g.settings.tool
      c.fillStyle = locked ? '#251a21' : active ? '#693144' : '#472533'
      c.beginPath()
      c.roundRect(x - 151, y - 74, 302, 148, 14)
      c.fill()
      const shade = c.createRadialGradient(x, y - 4, 4, x, y - 4, 135)
      shade.addColorStop(0, '#080309a0')
      shade.addColorStop(1, '#07020600')
      c.fillStyle = shade
      c.save()
      c.translate(x, y - 5)
      c.scale(1, 0.29)
      c.translate(-x, -y + 5)
      c.fillRect(x - 135, y - 135, 270, 270)
      c.restore()
      c.font = 'bold 24px "DM Sans", sans-serif'
      c.fillStyle = locked ? '#ae9599' : active ? '#ffe5be' : '#f3d8c2'
      c.fillText(locked ? tools[id].name + ' · Training' : tools[id].name, x, y + 53, 286)
    }
    // Four labelled tabs, one for each drawer. Centres match rack_center().
    for (const [i, name] of names.entries()) {
      const x = 328 + (i - 1.5) * 161,
        y = 384 + 270
      const on = i === this.page
      c.fillStyle = on ? '#e2b57d' : '#472533'
      c.beginPath()
      c.roundRect(x - 75, y - 36, 150, 68, 12)
      c.fill()
      c.font = 'bold 25px "DM Sans", sans-serif'
      c.fillStyle = on ? '#32131f' : '#f3d8c2'
      c.fillText(name, x, y - 1, 138)
    }
    g.e.renderer.setTexture(7, this.canvas)
  }
  take(command) {
    const { g } = this,
      b = g.e.feedback
    if (!g.xr || !g.prefs.tray || !command || g.booked) return
    const p = Array.from(b.subarray(49, 52))
    if (g.prefs.haptics) g.e.xrInput?.pulse(b[13], 0.34 * g.prefs.haptics, 28)
    g.sound.play('clip', p, 0.34)
    if (command >= 7) {
      this.sync(command - 7)
      return
    }
    const slot = command - 1
    if (this.locked & (1 << slot)) {
      g.notice('Train in My salon to unlock ' + tools[drawers[this.page][slot]].name.toLowerCase() + '.')
      return
    }
    g.choose(drawers[this.page][slot])
  }
}
