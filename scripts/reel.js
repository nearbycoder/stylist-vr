import { films } from './films.mjs'
import { toolDefault } from '../content/techniques.js'
import { clamp, lerp } from '../src/art/mesh.js'
import { mark } from '../src/ui/icons.js'

const { e, canvas, prepareLook, looks, equip, installStudio, settle } = window.studio
const output = document.createElement('canvas')
const ctx = output.getContext('2d', { alpha: false })
const W = 1280,
  H = 720
output.width = W
output.height = H
const logo = new Image()
logo.src =
  'data:image/svg+xml,' +
  encodeURIComponent(
    mark.replace(
      'class="monogram"',
      'xmlns="http://www.w3.org/2000/svg" color="#f5d6a3" width="90" height="90"',
    ),
  )
await Promise.all([
  logo.decode(),
  document.fonts.load('400 84px Newsreader'),
  document.fonts.load('italic 400 90px Newsreader'),
  document.fonts.load('600 16px "DM Sans"'),
])

let scene, state, film
let room = -1
const ease = (t) => t * t * (3 - 2 * t)
const path = (pair, t) => (Array.isArray(pair) ? lerp(...pair, t) : pair)

export function start(movie, no, scale = 1.3) {
  film = movie
  scene = films[film][no]
  state = { zone: 0, touches: 0, frames: 0, serial: 22 + no }
  const s = scene
  e.setQuality(2)
  if (room !== (s.room || 0)) {
    room = s.room || 0
    installStudio(e, { theme: room, chair: room, light: 0, floor: room, stations: 3, products: 3 })
  }
  if (canvas.width !== Math.round(W * scale)) {
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(H * scale)
  }
  prepareLook(e, looks[s.index || 0], !s.before)
  for (const step of s.strokes || []) e.stroke({ ...step, whole: true })
  e.controls[19] = e.controls[10] = 0
  e.controls[5] = s.location ? 2 : 0
  e.controls[38] = +!!s.basin
  e.controls[2] = s.basin ? -0.22 : 0
  e.controls[0] = s.angle[0]
  e.controls[11] = s.action ? 0.35 : 0.79
  e.eyeZ = s.location ? 1.13 : 0.52
  e.focusY = s.focus
  e.eyeX = s.move?.[0] || 0
  e.centerX = s.offset
  e.zoom = s.zoom[0]
  if (s.action) {
    const act = (state.action = { ...toolDefault(s.action.tool), ...s.action })
    equip(e, act, e.measure()[0].color)
  }
  e.time = 0
  settle(72)
  e.time = 0.06
}

function point(t, kind) {
  const u = clamp(t)
  switch (kind) {
    case 'wash':
      return [0.074 * Math.sin(u * 7 - 1.2), 0.084 + 0.023 * Math.cos(6 * u - 2)]
    case 'brush':
      return [0.058 + 0.043 * Math.sin(3 * u), 0.095 - 0.291 * u]
    case 'dry':
      return [0.076 + 0.023 * Math.cos(11 * u), -0.178 + 0.234 * u]
    case 'cut':
      return [lerp(-0.145, 0.147, u), -0.128 - 0.01 * Math.sin(6 * u)]
    case 'color':
      return [0.101 + 0.012 * Math.sin(6 * u), 0.036 - 0.213 * u]
    case 'fade':
      return [0.083 - 0.01 * u, -0.032 + 0.105 * u]
    default:
      return [0.07, 0.03]
  }
}

function toolPass(t, dt) {
  const { action: a } = state
  const c = e.controls
  const u = clamp((t - 0.077) / 0.799)
  const [x, y] = point(u, scene.moveTool)
  c.set([a.tool, a.zone, a.radius, 1, 1, 1], 14)
  c.set([x - e.eyeX, 1.34 + y - e.focusY, -0.58 - e.eyeZ, e.eyeX, e.focusY, e.eyeZ], 20)
  c[26] = 1
  const working = t > 0.042 && t < 0.914
  c[19] = +working
  e.step(dt)
  if (!working) return
  const hit = e.feedback[4]
  state.frames++
  if (hit) state.touches++
  const pos = hit ? Array.from(e.feedback.subarray(6, 9)) : [x, y, 0.058]
  // Reproduce the same section action available on the workbench, plus a
  // local pass where the instrument meets the hair. No vertex snapshots.
  const order = a.zone !== -1 ? [a.zone] : scene.moveTool === 'cut' ? [2, 0, 1, 4, 5, 3] : [1, 0, 3, 4, 5, 2]
  while (state.zone < order.length && u > state.zone / order.length) {
    const zone = order[state.zone++]
    e.stroke({ ...a, whole: true, zone, point: pos, serial: state.serial })
  }
  if (hit && a.tool === 5) e.stroke({ ...a, point: pos, drag: [0.0006, -0.0016, 0], force: 0.25 })
  if (hit && a.tool === 2) e.stroke({ ...a, point: pos })
}

export function frame(t, dt, kind = 'image/jpeg') {
  const s = scene,
    u = ease(t)
  e.controls[0] = path(s.angle, u)
  e.eyeX = s.move ? path(s.move, u) : 0
  e.centerX = s.offset + e.eyeX * 0.28
  e.zoom = path(s.zoom, u)
  if (s.action) toolPass(t, dt)
  else e.step(dt)
  if (!kind) return
  e.render()
  paint(t)
  return output.toDataURL(kind, 0.955)
}
export function report() {
  return state
}

function paint(t) {
  const s = scene
  const intro = s.mark && s.location
  const secs = s.duration
  ctx.drawImage(canvas, 0, 0, W, H)
  const iris = ctx.createRadialGradient(0.54 * W, 0.49 * H, 170, 0.54 * W, 0.49 * H, W * 0.7)
  iris.addColorStop(0, 'rgba(12,4,10,0)')
  iris.addColorStop(1, 'rgba(15,3,6,.53)')
  ctx.fillStyle = iris
  ctx.fillRect(0, 0, W, H)
  const fadeIn = clamp((t * secs) / (s.mark ? 0.61 : 0.19))
  const fadeOut = clamp(((1 - t) * secs) / (s.mark ? 0.56 : 0.18))
  if (s.title) {
    const dim = ctx.createLinearGradient(0, 0, W, 0)
    dim.addColorStop(0, 'rgba(23,5,12,.94)')
    dim.addColorStop(0.31, 'rgba(23,5,12,.59)')
    dim.addColorStop(0.64, 'rgba(23,5,12,.04)')
    dim.addColorStop(1, 'rgba(23,5,12,.0)')
    ctx.fillStyle = intro ? 'rgba(30,5,16,.52)' : dim
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(intro ? W * 0.5 : W * 0.075, H * 0.505 + (1 - ease(clamp(t * 4))) * 16)
    ctx.textAlign = intro ? 'center' : 'left'
    ctx.globalAlpha = ease(clamp((t * secs) / 0.39)) * ease(clamp(((1 - t) * secs) / 0.32))
    if (s.mark) ctx.drawImage(logo, intro ? -35 : 0, -177, 72, 72)
    else {
      ctx.beginPath()
      ctx.strokeStyle = '#ebc38e'
      ctx.lineWidth = 1.6
      ctx.moveTo(1, -122)
      ctx.lineTo(57, -122)
      ctx.stroke()
      ctx.fillStyle = '#ebc38e'
      ctx.font = '600 16px "DM Sans"'
      ctx.letterSpacing = '3px'
      ctx.fillText('VELOUR', 78, -116)
      ctx.letterSpacing = '0px'
    }
    ctx.shadowColor = 'rgba(12,2,4,.4)'
    ctx.shadowBlur = 18
    ctx.fillStyle = '#fff4e9'
    ctx.font = s.mark ? '400 94px Newsreader' : '400 76px Newsreader'
    ctx.fillText(s.title, 0, 1, 550)
    ctx.fillStyle = '#efc48e'
    ctx.font = s.mark ? 'italic 400 103px Newsreader' : 'italic 400 82px Newsreader'
    ctx.fillText(s.sub, 0, s.mark ? 95 : 80, 553)
    if (s.tag) {
      ctx.letterSpacing = '3px'
      ctx.fillStyle = '#f8e3cc'
      ctx.font = '600 16px "DM Sans"'
      ctx.fillText(s.tag, 0, 163, 530)
    }
    ctx.restore()
  } else {
    ctx.save()
    ctx.globalAlpha = 0.79
    ctx.drawImage(logo, 62, 52, 66, 66)
    ctx.restore()
  }
  if (s.cue === 'shutter') {
    const q = Math.abs(t * secs - s.cueAt)
    if (q < 0.12) {
      ctx.fillStyle = 'rgba(255,246,226,' + 0.56 * (1 - q / 0.12) + ')'
      ctx.fillRect(0, 0, W, H)
    }
  }
  ctx.fillStyle = 'rgba(24,5,11,' + (1 - Math.min(fadeIn, fadeOut)) + ')'
  ctx.fillRect(0, 0, W, H)
}
