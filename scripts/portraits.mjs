// Convert the CC0 MPFB head and expression targets to a small, versioned morph
// library. Only vertices above the collar and their sampled colors are retained.
// See THIRD_PARTY.md for exact upstream inputs. Routine builds use the result.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { PNG } from 'pngjs'
const dir = (process.argv[2] || '.work/mpfb') + '/src/mpfb/data/'
const pack = process.argv[3] || '.work/faces.zip'
const rows = readFileSync(dir + '3dobjs/base.obj', 'utf8')
  .trim()
  .split('\n')
const xyz = [],
  uv = [],
  quads = [],
  eyes = []
let group = ''
const ids = new Map()
function id(i) {
  if (!ids.has(i)) ids.set(i, ids.size)
  return ids.get(i)
}
for (const row of rows) {
  const [op, ...values] = row.trim().split(/\s+/)
  if (op === 'v') xyz.push(values.map(Number))
  if (op === 'vt') uv.push(values.map(Number))
  if (op === 'g') group = values[0]
  if (op !== 'f') continue
  const face = values.map((x) => x.split('/').map((i) => Number(i) - 1))
  if (group === 'joint-l-eye') eyes.push(...face.map(([i]) => i))
  if (group !== 'body' || !face.every(([i]) => xyz[i][1] > 5.63 && Math.abs(xyz[i][0]) < 1.01)) continue
  quads.push(face)
  face.forEach(([i]) => id(i))
}
const map = Array.from(ids.keys())
function target(name) {
  const out = new Map()
  for (const row of gunzipSync(readFileSync(dir + 'targets/' + name + '.target.gz'))
    .toString()
    .trim()
    .split('\n')) {
    if (!/^\d/.test(row)) continue
    const [key, ...delta] = row.split(/\s+/).map(Number)
    out.set(key, delta)
  }
  return out
}
const numbers = []
const header = { vertices: ids.size, quads: quads.length, faces: [], pigments: [], shapes: [] }
for (const face of quads) {
  if (face.length !== 4) throw Error('Unexpected topology')
  numbers.push(...face.map(([i]) => id(i)))
}
const archetypes = ['caucasian', 'african', 'asian']
for (const gender of ['female', 'male'])
  for (const age of ['young', 'old', 'child'])
    for (const archetype of archetypes) {
      const key = [archetype, gender, age].join('-')
      const deltas = target('macrodetails/' + key)
      const p = (i) => xyz[i].map((x, k) => x + (deltas.get(i)?.[k] || 0))
      const e = [0, 1, 2].map((k) => eyes.reduce((a, i) => a + p(i)[k], 0) / eyes.length)
      const top = Math.max(...map.map((i) => p(i)[1]))
      const sy = 0.112 / (top - e[1])
      const sx = 0.0315 / e[0]
      const sz = 0.052 / (Math.max(...map.map((i) => p(i)[2])) - e[2])
      const back = Math.min(
        ...map
          .map((i) => p(i))
          .filter((v) => v[1] >= e[1] - 0.6)
          .map((v) => v[2]),
      )
      const sb = 0.155 / (e[2] - back)
      header.faces.push(key)
      for (const i of map) {
        const [x, y, z] = p(i)
        const point = [x * sx, (y - e[1]) * sy, (z - e[2]) * (z > e[2] ? sz : sb) + 0.055]
        numbers.push(...point.map((x) => Math.round(x * 100000)))
      }
    }
for (const shape of ['blink', 'smile', 'oval', 'square', 'full', 'chin', 'wide', 'dimples']) {
  const source = {
    blink: ['expression/units/caucasian/eye-left-closure', 'expression/units/caucasian/eye-right-closure'],
    smile: ['expression/units/caucasian/mouth-corner-puller'],
    oval: ['head/head-oval'],
    square: ['head/head-square'],
    full: ['mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-upperlip-volume-incr'],
    chin: ['chin/chin-width-decr'],
    wide: ['nose/nose-scale-horiz-incr'],
    dimples: ['mouth/mouth-dimples-in'],
  }[shape]
  const targets = source.map(target)
  for (const i of map)
    for (let k = 0; k < 3; k++)
      numbers.push(Math.round(targets.reduce((s, t) => s + (t.get(i)?.[k] || 0), 0) * 10500))
  header.shapes.push(shape)
}
// Preserve a second coordinate only on the face chart. A small atlas
// supplies details inside the facial silhouette, while the old vertex colors
// cover ears, the neck, lids on the reverse side of a seam and the scalp.
const tile = 512,
  startX = 1536,
  startY = 800,
  pitch = 4 * tile
const complexion = Buffer.alloc(pitch * tile * 2 * 3)
const chart = new Uint16Array(map.length * 2)
for (const face of quads)
  for (const [i, u] of face) {
    const x = uv[u][0] * 2048 - startX,
      y = (1 - uv[u][1]) * 2048 - startY
    if (x < 0 || x >= tile || y < 0 || y >= tile) continue
    chart[id(i) * 2] = Math.round((x * 65535) / tile)
    chart[id(i) * 2 + 1] = Math.round((y * 65535) / tile)
  }
// Sample the albedo at each retained vertex. UV seams average across their faces.
for (const preset of [
  'young_caucasian_female',
  'young_african_female',
  'young_asian_female',
  'young_caucasian_male',
  'young_african_male',
  'young_asian_male',
  'old_caucasian_female',
  'old_african_male',
]) {
  const file = execFileSync('unzip', ['-p', pack, 'skins/' + preset + '/*diffuse*.png'], {
    maxBuffer: 100 * 1024 * 1024,
  })
  const { width, height, data } = PNG.sync.read(file)
  if (width !== 2048 || height !== 2048) throw Error('Unexpected diffuse map size')
  const slot = header.pigments.length
  const dx = (slot % 4) * tile,
    dy = Math.floor(slot / 4) * tile
  for (let y = 0; y < tile; y++)
    for (let x = 0; x < tile; x++) {
      const at = 4 * ((startY + y) * width + startX + x)
      for (let c = 0; c < 3; c++) complexion[3 * ((y + dy) * pitch + x + dx) + c] = data[at + c]
    }
  const colors = map.map(() => [0, 0, 0, 0])
  for (const f of quads)
    for (const [i, u] of f) {
      const at = 4 * (Math.floor((1 - uv[u][1]) * height) * width + Math.floor(uv[u][0] * width))
      const c = colors[id(i)]
      for (let k = 0; k < 3; k++) c[k] += data[at + k]
      c[3]++
    }
  for (const c of colors) for (let k = 0; k < 3; k++) numbers.push(Math.round(c[k] / c[3]))
  header.pigments.push(preset)
}
if (numbers.some((x) => !Number.isFinite(x) || Math.abs(x) > 32767)) throw Error('Morph precision exceeded')
mkdirSync('public/models', { recursive: true })
writeFileSync('public/models/faces.bin', Buffer.from(Int16Array.from(numbers).buffer))
writeFileSync('public/models/faces.json', JSON.stringify(header, null, 2) + '\n')
writeFileSync('public/models/complexion.bin', Buffer.from(chart.buffer))
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pixel_format',
    'rgb24',
    '-video_size',
    pitch + 'x' + tile * 2,
    '-i',
    'pipe:0',
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    '91',
    '-compression_level',
    '6',
    'public/models/complexion.webp',
  ],
  { input: complexion },
)
console.log(header.vertices, 'vertices', header.quads, 'quads', numbers.length * 2, 'bytes')
