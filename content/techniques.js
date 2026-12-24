import { moods, colorName, techniques, zones, zoneName, tools } from './catalog.js'

export const lengthName = (mm) => (mm < 80 ? mm + ' mm' : Number((mm / 10).toFixed(1)) + ' cm')
export const curlName = (v) =>
  v === 0
    ? 'Sleek'
    : v < 36
      ? 'Loose bends'
      : v < 52
        ? 'Soft waves'
        : v < 67
          ? 'Waves'
          : v < 84
            ? 'Curls'
            : 'Coils'
export const cuts = ['Even', 'Layers', 'Graduated', 'Blunt bob'],
  guards = ['Even', 'Fade', 'Taper'],
  temperatures = ['Low', 'Medium', 'High']
export const beardShapes = ['Even', 'Sculpted', 'Goatee', 'Moustache', 'Chops']
export const beardHints = [
  'One guard length along the jaw and upper lip.',
  'Leave the chin full. The guard tapers the cheeks to a quarter length and trims the moustache.',
  'Keep the chin and upper lip. Move across both cheeks to shave them.',
  'Keep just the upper lip. Trace the jaw from one sideburn to the other.',
  'Keep full sideburns. Clear the chin and upper lip with short passes.',
]
export const plaits = [
  'Single braid',
  'Twin braids',
  'Chignon',
  'High ponytail',
  'Low ponytail',
  'Double buns',
  'Topknot',
  'Rope twist',
  'Crown braid',
]
export const patterns = {
  10: [1, 2, 8, 9],
  22: [3, 4, 5, 6, 7],
}
export const patternNames = (tool) => patterns[tool].map((id) => plaits[id - 1])
export const toolDefault = (id) => ({
  tool: id,
  zone: id === 21 ? 6 : -1,
  radius:
    [
      0.035, 0.035, 0.029, 0.005, 0.029, 0.055, 0.085, 0.08, 0.038, 0.033, 0.045, 0.025, 0.066, 0.063, 0.055,
      0.079, 0.052, 0.049, 0.035, 0.043, 0.045, 0.017, 0.04, 0.05,
    ][id] ?? 0.04,
  guard: id === 8 || id === 9,
  length: { 0: 0.24, 1: 0.79, 2: 0.012, 8: 0.42, 19: 0.45, 21: 0.009 }[id] ?? 0,
  variant: [8, 9, 18].includes(id) ? 1 : 0,
  color: 0xb35b32,
  drag: [0, 0, 0],
  force: 1,
})

export function taskName({ kind, zone, value: v, variant: k }) {
  const name = [
    () => (zone === 6 ? (k ? beardShapes[k] : 'Beard') : cuts[k]) + ' · ' + lengthName(v),
    () => (v === 0 ? 'Straighten' : curlName(v) + ' · ' + v + '%'),
    () => colorName(v) + (k === 0 ? '' : ' ' + techniques[k].toLowerCase()),
    () => 'Shampoo & rinse',
    () => 'Brush out tangles',
    () => 'Blow-dry',
    () => 'Repair & rinse',
    () => plaits[v - 1],
    () => 'Lightly thin',
    () => guards[k] + ' · ' + lengthName(v),
    () => 'Lift the roots',
    () => 'Create a signature look',
    () => 'Extensions · ' + lengthName(v),
    () => moods[v][0],
  ][kind]()
  return zone < 0 || zone === 6 ? name : name + ' · ' + zones[zone].toLowerCase()
}

// The boldest of a few good shades for hair that already has a color.
function farthest(from) {
  const part = (c) => [16, 8, 0].map((s) => (c >> s) & 255)
  const gap = (a) => Math.hypot(...part(a).map((x, i) => x - part(from)[i]))
  return [0xb82842, 0x2758a8, 0xf0d399, 0x21191d].sort((a, b) => gap(b) - gap(a))[0]
}

// An order of operations for reference photos and optional beginner guidance.
// Only the player can issue a stroke during an actual appointment.
export function instructions(visit) {
  const result = []
  const seen = new Set()
  const order = [3, 6, 5, 4, 12, 0, 9, 8, 2, 1, 10, 7, 11, 13]
  for (const kind of order) {
    visit.tasks.forEach(({ kind: k, zone, value: v, variant }, task) => {
      if (k !== kind) return
      const add = (tool, settings = {}) => {
        if ([6, 15].includes(tool) && seen.has(tool)) return
        seen.add(tool)
        result.push({ ...toolDefault(tool), zone, task, ...settings })
      }
      switch (kind) {
        case 0:
          add(zone === 6 ? 21 : v <= 32 ? 2 : 0, { length: v / 1000, variant })
          break
        case 1:
          add(v === 0 ? 9 : 8, { length: v / 100, variant: 1 })
          break
        case 2:
          add(17, { color: v, variant })
          break
        case 3:
          add(13)
          if (!visit.tasks.some((t) => t.kind === 6)) add(15)
          break
        case 4:
          add(5)
          break
        case 5:
          add(6)
          break
        case 6:
          add(16)
          add(15)
          if (!visit.tasks.some((t) => t.kind === 5)) add(6)
          break
        case 7:
          for (const tool of [10, 22]) {
            const variant = patterns[tool].indexOf(v)
            if (variant !== -1) add(tool, { variant })
          }
          break
        case 8:
          add(1, { length: v / 100 })
          break
        case 9:
          add(2, { length: v / 1000, variant })
          break
        case 10:
          add(20, { drag: [0, 0.15, 0] })
          break
        case 11:
          add(5)
          add(20, { drag: [0.05, 0.06, 0] })
          add(0, { length: 0.226 })
          add(17, { color: 0x934128 })
          add(8, { length: 0.54, variant: 1 })
          break
        // One good answer of many, for the reference picture and the salon team.
        case 13:
          add(5)
          if (v === 0) {
            add(17, { color: farthest(visit.color) })
            add(0, { length: 0.235 })
          } else if (v === 1) add(8, { length: 0.46, variant: 1 })
          else if (v === 2) add(9, { variant: 1 })
          else {
            add(0, { length: 0.245 })
            add(17, { color: farthest(visit.color) })
            add(8, { length: visit.curl > 0.45 ? 0.2 : 0.62, variant: 1 })
          }
          break
        case 12:
          add(19, { length: v / 1000 + 0.004 })
          break
      }
    })
  }
  return result
}

export function nextStep(visit, grade, hair) {
  if (visit.tasks[0]?.kind === 11 || visit.tasks[0]?.kind === 13) return null
  const guide = instructions(visit)
  for (const step of guide) {
    const done = grade.tasks[step.task] >= 0.985
    const used = !!(grade.used & (1 << step.tool))
    if (step.tool === 13 && (hair.foam > 0.95 || done)) continue
    if (step.tool === 15 && hair.foam < 0.005 && hair.mask < 0.005) continue
    if (step.tool === 16 && hair.health > 0.975 && used) continue
    if (step.tool === 6 && hair.wet < 0.005 && used) continue
    if (step.tool === 6 && hair.wet > 0.005) return step
    if (!done) return step
  }
  return null
}

export function toolSummary({ tool, length, variant, color, zone }) {
  let summary = tools[tool].name
  if (tool === 0)
    summary = length === 0 ? 'Freehand' : cuts[variant] + ' · ' + lengthName(Math.round(length * 1000))
  if (tool === 1) summary = length ? Math.round(length * 100) + '% density stop' : 'Manual thinning'
  if ([2, 21, 19].includes(tool))
    summary =
      (tool === 2 ? guards[variant] + ' · ' : tool === 21 ? beardShapes[variant] + ' · ' : '') +
      lengthName(Math.round(length * 1000))
  if (tool === 8) summary = curlName(Math.round(length * 100)) + ' · ' + Math.round(length * 100) + '%'
  if (tool === 9) summary = temperatures[variant] + ' heat'
  if (patterns[tool]) summary = patternNames(tool)[variant]
  if ([17, 18].includes(tool)) summary = colorName(color) + ' · ' + techniques[variant]
  return summary + ' · ' + zoneName(zone)
}
