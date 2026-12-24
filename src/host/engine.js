import { Experience } from '../../vendor/blood-xr/host/core.js'
import * as A from '../../vendor/blood-xr/host/abi.js'
import { createGLRenderer } from '../../vendor/blood-xr/host/gl/renderer.js'
import { fiberMesh, portrait, loadHeads, cape } from '../art/client.js'
import { softwareRenderer } from './quality.js'

export const COUNT = 520,
  STYLE_WORDS = COUNT * 25 + 3072,
  GPU_WORDS = 21 * 4 * COUNT
export const SLOTS = {
  room: 0,
  chair: 1,
  cape: 2,
  face: 3,
  eyes: 4,
  hair: 5,
  reflectedHair: 10,
  cover: 11,
  tool: 12,
  joint: 13,
  cursor: 14,
  panel: 15,
  frame: 16,
  tray: 17,
  wall: 18,
  backdrop: 19,
  clips: 20,
  fastener: 21,
  fx: 22,
}
export const C = {
  yaw: 0,
  y: 1,
  tilt: 2,
  distance: 3,
  quality: 4,
  scene: 5,
  reset: 6,
  movement: 7,
  turn: 8,
  snap: 9,
  mirror: 10,
  smile: 11,
  focus: 12,
  light: 13,
}
export class Salon {
  constructor(x) {
    this.x = x
    this.api = x.e
    this.h = x.h
    this.at = {}
    this.geometry = {}
    this.alloc('controls', 128)
    this.alloc('feedback', 160)
    this.alloc('palms', 400)
    this.alloc('fibers', GPU_WORDS)
    this.alloc('style', STYLE_WORDS)
    this.alloc('anchors', 136 * 3)
    this.alloc('input', 128)
    this.alloc('summary', 128)
    this.alloc('book', 32)
    this.updateViews()
    this.controls.fill(0)
    this.controls.set([-0.35, 1.34, 0, 0.65, 1, 0, 0, 0, 0, 1, 0, 0.15, -1, 0])
    this.last = 0
    this.time = 0
    this.fov = 0.53
    this.focusY = 1.258
    this.centerX = 0
    this.centerY = 0
    this.zoom = 1
    this.quality = -1
  }
  alloc(name, words) {
    this.at[name] = [this.x.reserve(words), words]
  }
  updateViews() {
    const mem = this.api.memory.buffer
    if (this.mem === mem) return
    this.mem = mem
    for (const [name, args] of Object.entries(this.at)) this[name] = new Float32Array(mem, ...args)
  }
  mesh(slot, model) {
    this.geometry[slot] = [model.radius, model.indices.length / 3]
    const id = this.api.salon_mesh(this.h, slot, model.radius, model.indices.length / 3)
    this.renderer.setMesh(id, model.vertices, model.indices, model.detail)
    this.updateViews()
  }
  async mount(canvas, base = './') {
    const [renderer, heads] = await Promise.all([createGLRenderer(canvas), loadHeads(base)])
    if (!renderer) throw Error('Enable WebGL 2 or hardware acceleration to open the 3D studio.')
    this.canvas = canvas
    this.renderer = renderer
    this.heads = heads
    renderer.setTexture(6, heads[3])
    this.software = softwareRenderer(renderer.gl)
    this.setQuality(this.software ? 0 : 1)
    this.mesh(SLOTS.cape, cape())
    return this
  }
  setQuality(quality) {
    if (this.quality === quality) return
    this.quality = quality
    this.controls[C.quality] = quality
    if (this.client) this.setHead(this.client)
  }
  setHead(client) {
    this.client = client
    const beard = !!client.beard
    const variant = this.quality * 2 + Number(beard)
    if (this.hairVariant !== variant) {
      this.hairVariant = variant
      const geometry = fiberMesh(this.quality, beard)
      this.mesh(SLOTS.hair, geometry)
      this.mesh(SLOTS.reflectedHair, this.quality === 0 ? geometry : fiberMesh(this.quality - 1, beard))
    }
    const key = [client.id, client.seed, this.quality].join('/')
    if (this.portraitKey === key) {
      this.bindRoots()
      return
    }
    this.portraitKey = key
    const [face, eyes, anchors] = portrait(this.heads, client, this.quality)
    this.mesh(SLOTS.face, face)
    this.mesh(SLOTS.eyes, eyes)
    this.fitted = anchors
    this.bindRoots()
  }
  bindRoots() {
    if (!this.fitted) return
    this.anchors.set(this.fitted)
    this.api.salon_fit(this.h, ...this.at.anchors)
    this.updateViews()
  }
  clientStyle({ seed = 17, length = 0.38, curl = 0.38, color = 0x853821, beard = 0, flaws = 0 } = {}) {
    this.api.salon_client(this.h, seed, length, curl, color, beard, flaws)
    this.updateViews()
    if (beard > 0) this.bindRoots()
  }
  save() {
    this.api.salon_pack(this.h, ...this.at.style)
    this.updateViews()
    return this.style.slice()
  }
  restore(data) {
    if (data.length !== STYLE_WORDS) return false
    this.style.set(data)
    return Boolean(this.api.salon_unpack(this.h, ...this.at.style))
  }
  stroke({
    tool,
    zone = -1,
    whole = false,
    point = [0, 0, 0],
    radius = 0.034,
    length = 0,
    color = 0xc36234,
    variant = 0,
    drag = [0, 0, 0],
    serial = 0,
    force = 1,
    guard = false,
    hand = 0,
  }) {
    this.input.set([
      tool,
      zone,
      whole ? 1 : 0,
      ...point,
      radius,
      length,
      color,
      variant,
      ...drag,
      serial,
      force,
      Number(guard),
      hand,
    ])
    const count = this.api.salon_touch(this.h, ...this.at.input)
    this.updateViews()
    return count
  }
  pigment(a, b, ratio) {
    return this.api.salon_pigment(a, b, Math.max(0, Math.min(100, Math.round(ratio))))
  }
  stir(ax, ay, bx, by) {
    return this.api.salon_stir(ax, ay, bx, by)
  }
  // The resting skeleton. Flesh is modelled around the bones Blood moves.
  bones() {
    this.api.salon_bones(this.at.input[0], 75)
    this.updateViews()
    return Array.from({ length: 25 }, (_, i) => Array.from(this.input.subarray(i * 3, i * 3 + 3)))
  }
  handwork(serial) {
    return this.api.salon_handwork(this.h, serial) - 1
  }
  measure() {
    this.api.salon_summary(this.h, ...this.at.summary)
    return Array.from({ length: 8 }, (_, i) => {
      const [
        count,
        length,
        wet,
        foam,
        clean,
        health,
        knots,
        heat,
        curl,
        braid,
        clips,
        color,
        density,
        lift,
        foil,
        mask,
      ] = this.summary.subarray(i * 16, (i + 1) * 16)
      return {
        count,
        length,
        wet,
        foam,
        clean,
        health,
        knots,
        heat,
        curl,
        braid,
        clips,
        color,
        density,
        lift,
        foil,
        mask,
      }
    })
  }
  ledger(data) {
    const words = new Uint32Array(this.api.memory.buffer, ...this.at.book)
    if (arguments.length) {
      if (
        !Array.isArray(data) ||
        data.length !== 32 ||
        !Array.from(data).every((x) => Number.isInteger(x) && x >= 0 && x <= 4294967295)
      )
        return false
      words.set(data)
      return Boolean(this.api.salon_book(this.h, 1, ...this.at.book))
    }
    this.api.salon_book(this.h, 0, ...this.at.book)
    return Array.from(words)
  }
  account() {
    const values = this.ledger()
    const result = {}
    'cash xp completed rep regulars tier stations staff training branches products decor theme sales expenses tips chair floor light active awards customers'
      .split(' ')
      .forEach((k, i) => (result[k] = values[i + 1]))
    result.loyalty = values.slice(30)
    result.exclusive = result.completed >= 9 && result.rep >= 80
    result.stock = values.slice(23, 27)
    result.designs = values.slice(27, 30)
    return result
  }
  price(kind, id = 0) {
    return this.api.salon_buy(this.h, kind, id, 0)
  }
  buy(kind, id = 0) {
    return this.api.salon_buy(this.h, kind, id, 1)
  }
  offer({ mode = 0, seed = 1, recipe = -1, client = -1 } = {}, seat = false) {
    this.api.salon_offer(this.h, mode, seed, recipe, client, +seat, ...this.at.input)
    return this.readVisit(seat)
  }
  invite(id, seed, guest) {
    if (!this.api.salon_invite(this.h, id, seed, guest, ...this.at.input)) throw Error('Invalid invitation')
    return this.readVisit(false)
  }
  readVisit(seat) {
    this.updateViews()
    const b = this.input
    const tasks = Array.from({ length: b[12] }, (_, i) => {
      const [kind, zone, value, variant] = b.subarray(16 + i * 4, 20 + i * 4)
      return { kind, zone, value, variant }
    })
    const visit = {
      mode: b[0],
      seed: b[1],
      client: b[2],
      recipe: b[3],
      length: b[4],
      curl: b[5],
      color: b[6],
      beard: b[7],
      flaws: b[8],
      fee: b[9],
      target: b[10],
      limit: b[11],
      tier: b[13],
      tasks,
    }
    if (seat) this.visit = visit
    return visit
  }
  grade() {
    this.api.salon_grade(this.h, ...this.at.input)
    this.updateViews()
    const [work, used, supplies, seconds, paid, expired, score, precision, care, creativity] = this.input
    return {
      work,
      used: used + this.input[14] * 65536,
      started: !!this.input[15],
      supplies,
      seconds,
      paid: !!paid,
      expired: !!expired,
      score,
      precision,
      care,
      creativity,
      tasks: Array.from(this.input.slice(10, 10 + (this.visit?.tasks.length || 0))),
    }
  }
  resume(
    visit,
    { work = 0, used = 0, supplies = 0, seconds = 0, paid = false, expired = false, started = false } = {},
  ) {
    this.input.fill(0)
    if (!Number.isInteger(used) || used < 0 || used > 0xffffffff) return false
    this.input.set([work, used & 65535, supplies, seconds, +paid, +expired])
    this.input.set([used >>> 16, +started], 14)
    this.input.set([visit.length, visit.curl, 0, 0, ...visit.tasks.map((t) => t.value)], 16)
    const valid = Boolean(this.api.salon_resume(this.h, ...this.at.input))
    if (valid) this.visit = visit
    return valid
  }
  tick(dt) {
    return this.api.salon_clock(this.h, Math.max(0, dt))
  }
  settle() {
    this.api.salon_settle(this.h, ...this.at.input)
    this.updateViews()
    const [score, service, tip, team, retail, xp, total, passed, loyalty] = this.input
    return { score, service, tip, team, retail, xp, total, loyalty, passed: !!passed }
  }
  thank(amount) {
    return !!this.api.salon_thank(this.h, amount)
  }
  camera() {
    const { canvas, x, focusY, centerX, centerY } = this
    const f = (1 / Math.tan(this.fov * 0.5)) * this.zoom
    const aspect = canvas.width / canvas.height
    const b = x.input
    const eyeX = this.eyeX || 0,
      eyeZ = this.eyeZ ?? 0.52
    b[A.IN_MODE] = A.MODE_FLAT
    b[A.IN_VIEW_COUNT] = 1
    b[A.IN_REFRESH_HZ] = 60
    b.set([eyeX, focusY, eyeZ, 0, 0, 0, 1], A.IN_HEAD)
    const k = A.IN_VIEWS
    b.set(
      [
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        -eyeX,
        -focusY,
        -eyeZ,
        1,
        f / aspect,
        0,
        0,
        0,
        0,
        f,
        0,
        0,
        -centerX,
        -centerY,
        -1.001251,
        -1,
        0,
        0,
        -0.050031,
        0,
      ],
      k,
    )
  }
  step(dt, pose = null, frame = null) {
    this.time += dt
    const { x, api, h, at } = this
    if (pose) this.xrInput.write(frame, pose, x.input)
    else this.camera()
    x.input[A.IN_TIME] = this.time
    x.input[A.IN_DT] = dt
    api.salon_controls(h, ...at.controls)
    x.frame()
    api.salon_report(h, ...at.fibers, ...at.feedback)
    this.updateViews()
    this.controls[42] = this.feedback[38]
    this.controls[C.reset] = 0
    this.controls[39] = 0
    this.controls[C.snap] = 0
  }
  render(pose = null, frame = null) {
    const { x, renderer } = this
    if (renderer.lost) return
    // Memory may have grown since the last step, which strands old views.
    this.updateViews()
    x.sync(renderer)
    renderer.textures.setField(4, 21, COUNT, this.fibers, this.feedback[38])
    if (pose) {
      this.api.salon_hands(this.h, ...this.at.palms)
      this.updateViews()
      renderer.textures.setField(10, 50, 2, this.palms)
    }
    renderer.begin(x)
    if (pose) renderer.drawXR(x, frame, pose)
    else renderer.drawFlat(x)
  }
  async warm() {
    this.step(0)
    this.x.sync(this.renderer)
    await this.renderer.ready()
    this.render()
  }
}
export const loadStudio = () =>
  loadEngine(fetch(typeof __VELOUR_MODULE__ === 'string' ? __VELOUR_MODULE__ : 'velour.wasm'))
export async function loadEngine(input) {
  return new Salon(await Experience.load(input))
}
