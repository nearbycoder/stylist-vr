import { Experience } from '../../vendor/blood-xr/host/core.js'
import { Salon } from './engine.js'
import { encodeStyle } from './studio.js'
import { clients, recipes } from '../../content/catalog.js'

export const angles = [
  { label: 'Front', yaw: 0, tilt: 0 },
  { label: 'Left', yaw: Math.PI / 2, tilt: 0 },
  { label: 'Back', yaw: Math.PI, tilt: 0 },
  { label: 'Right', yaw: -Math.PI / 2, tilt: 0 },
  { label: 'Top', yaw: -0.23, tilt: 0.76 },
]
export function suggestedAngle(visit) {
  if (visit.tasks.some((t) => t.kind === 7 && t.value !== 9)) return 2
  if (visit.tasks.some((t) => t.kind === 9)) return 1
  return 0
}

// A second Blood world shares the already uploaded geometry, textures, GL
// context and shader programs. It never changes the tracking rig or the live
// client's guide velocities. We re-render the live view after a capture.
export class Photographer {
  constructor(studio) {
    this.studio = studio
    this.live = studio.engine
    const e = (this.camera = new Salon(Experience.of(this.live.x.module)))
    e.renderer = this.live.renderer
    e.canvas = this.live.canvas
    this.output = document.createElement('canvas')
    this.identity = null
  }
  prime() {
    const e = this.camera,
      live = this.live
    for (const [key, [radius, triangles]] of Object.entries(live.geometry))
      e.api.salon_mesh(e.h, +key, radius, triangles)
    e.updateViews()
    e.fitted = live.fitted
    if (this.identity !== this.studio.visit) {
      this.identity = this.studio.visit
      this.target = this.studio.reference(e)
    }
    e.bindRoots()
  }
  capture(
    which = 'after',
    { width = 600, height = 720, yaw, light, tilt = 0, zoom = 1, quality = 0.91, portrait = true } = {},
  ) {
    const { live, camera: e, output: canvas, studio } = this
    this.prime()
    const f = e.controls
    const style = which === 'before' ? studio.before : which === 'target' ? this.target : live.save()
    if (!e.restore(style)) throw Error('Could not pose this style.')
    f[0] = yaw ?? (which === 'target' ? -0.52 : live.controls[0])
    f[1] = 1.34
    f[2] = tilt
    f[3] = 0.65
    f[4] = live.quality
    f[5] = 0
    f[9] = 1
    f[10] = 0
    f[11] = which === 'before' ? 0.09 : which === 'target' ? 0.32 : 0.77
    f[12] = -1
    f[13] = light ?? live.controls[13]
    f[19] = 0
    f[37] = which === 'after' ? live.controls[37] : 0
    e.time = 0
    const w = live.canvas.width,
      h = live.canvas.height,
      ar = width / height
    const cropW = Math.min(w, Math.floor(h * ar)),
      cropH = Math.floor(cropW / ar)
    const size = Math.min(1.13, 0.46 / (studio.visit.length + 0.04))
    e.focusY = 1.269
    e.zoom = ((portrait ? 1.22 * size : 0.69) * zoom * cropH) / h
    e.step(0)
    e.render()
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.drawImage(live.canvas, (w - cropW) * 0.5, (h - cropH) * 0.5, cropW, cropH, 0, 0, width, height)
    if (!live.xrInput) live.render()
    return canvas.toDataURL('image/jpeg', quality)
  }
  study(which, side) {
    return this.capture(which, { ...angles[side], width: 510, height: 612 })
  }
  reveal(side) {
    return {
      visit: this.studio.visit,
      side,
      before: this.study('before', side),
      after: this.study('after', side),
    }
  }
  reference() {
    // An open brief comes without a picture. That is the point of it.
    if ([11, 13].includes(this.studio.visit.tasks[0].kind)) return null
    return this.capture('target', {
      width: 308,
      height: 370,
      quality: 0.87,
      yaw: [-0.52, 1.33, 2.57][suggestedAngle(this.studio.visit)],
    })
  }
  // Two small prints for the client's card.
  pair() {
    const fmt = { width: 300, height: 360, yaw: -0.3, quality: 0.88 }
    return [this.capture('before', fmt), this.capture('after', fmt)]
  }
  session(label = '', side = null) {
    const { studio } = this
    const v = studio.visit,
      fmt = {
        yaw: this.live.controls[0],
        tilt: this.live.controls[2],
        ...angles[side],
        width: 800,
        height: 960,
      }
    return {
      id: globalThis.crypto.randomUUID(),
      when: Date.now(),
      name: label.trim().slice(0, 52) || clients[v.client].name + ' · ' + recipes[v.recipe].name,
      visit: v,
      score: studio.grade.score,
      accessory: studio.accessory,
      hair: encodeStyle(this.live.save()),
      before: this.capture('before', fmt),
      after: this.capture('after', fmt),
    }
  }
}

let db
function connect() {
  if (!db)
    db = new Promise((resolve, reject) => {
      const request = indexedDB.open('velour-studio', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('portfolio', { keyPath: 'id' })
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  return db
}
async function transaction(method, argument) {
  const db = await connect()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('portfolio', method.startsWith('get') ? 'readonly' : 'readwrite')
    const request = tx.objectStore('portfolio')[method](argument)
    tx.oncomplete = () => resolve(request.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}
export const portfolio = {
  async all() {
    return (await transaction('getAll')).sort((a, b) => b.when - a.when)
  },
  async merge(photos) {
    const db = await connect()
    return new Promise((resolve, reject) => {
      const tx = db.transaction('portfolio', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      const store = tx.objectStore('portfolio')
      try {
        for (const photo of photos) store.put(photo)
      } catch (error) {
        tx.abort()
        reject(error)
      }
    })
  },
  save: (photo) => transaction('put', photo),
  remove: (id) => transaction('delete', id),
}
