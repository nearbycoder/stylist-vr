// Offscreen director for deterministic, fixed-step playback. Only served by the
// capture/test harness. No separate character models or lighting for publicity.
import { loadEngine } from '../src/host/engine.js'
import { installStudio } from '../src/art/studio.js'
import { stationKit, decorate, equip } from '../src/art/tools.js'
import { clients } from '../content/catalog.js'
import { looks } from '../content/showcase.js'
import { prepareLook } from '../src/ui/demo.js'
const canvas = document.getElementById('scene')
const e = await loadEngine(fetch('velour.wasm'))
await e.mount(canvas)
stationKit(e)
installStudio(e)
prepareLook(e, looks[0])
await e.warm()
function settle(ticks = 72) {
  e.step(0)
  for (let i = 0; i < ticks; i++) e.step(1 / 90)
}
function shot({
  width = 600,
  height = 720,
  quality = 2,
  index = 0,
  styled = true,
  client,
  seed,
  angle,
  tilt = 0,
  basin = false,
  zoom = 1.04,
  offset = 0,
  focus = 1.256,
  scene = 0,
  mirror = 0,
  room,
  strokes = [],
  settling = 72,
  expression,
  accessory,
  light = 0,
} = {}) {
  canvas.width = width
  canvas.height = height
  if (room !== undefined) installStudio(e, { theme: room, floor: room, chair: room, stations: 3 })
  e.setQuality(quality)
  const look =
    client === undefined
      ? looks[index]
      : { client, seed: seed ?? client + 124, recipe: 1, angle: -0.44, strokes: [] }
  prepareLook(e, look, styled)
  e.eyeX = 0
  e.eyeZ = 0.52
  e.centerX = offset
  e.centerY = 0
  e.focusY = focus
  e.zoom = zoom
  e.controls[0] = angle ?? look.angle
  e.controls[2] = tilt
  e.controls[38] = Number(basin)
  e.controls[5] = scene
  e.controls[10] = mirror
  e.controls[13] = light
  e.controls[19] = 0
  if (expression !== undefined) e.controls[11] = expression
  if (accessory !== undefined) decorate(e, accessory)
  for (const stroke of strokes) e.stroke({ whole: true, ...stroke })
  e.time = 0
  settle(settling)
  e.render()
  return canvas.toDataURL('image/webp', 0.956)
}
window.studio = { canvas, e, clients, looks, prepareLook, shot, installStudio, equip, decorate, settle }
