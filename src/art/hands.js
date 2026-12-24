// A pair of hands modelled as one smooth surface around the bones that Blood
// animates. Flesh is a blended distance field, so knuckles and the web of the
// thumb join without seams at any pose.
import { Mesh, add, sub, mul, unit, clamp } from './mesh.js'

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

// Rounded cones from one joint to the next. The radii are for an average hand.
const thickness = {
  1: [0.0125, 0.0148],
  2: [0.0142, 0.0112],
  3: [0.0108, 0.0088],
  5: [0.0125, 0.0122],
  6: [0.0104, 0.0092],
  7: [0.0091, 0.0081],
  8: [0.0081, 0.0071],
  10: [0.0128, 0.0126],
  11: [0.0108, 0.0095],
  12: [0.0094, 0.0084],
  13: [0.0083, 0.0072],
  15: [0.0125, 0.012],
  16: [0.0101, 0.0089],
  17: [0.0088, 0.0079],
  18: [0.0078, 0.0068],
  20: [0.0122, 0.0112],
  21: [0.0088, 0.0078],
  22: [0.0077, 0.0069],
  23: [0.0068, 0.006],
}
const chains = [
  [1, 2, 3],
  [5, 6, 7, 8],
  [10, 11, 12, 13],
  [15, 16, 17, 18],
  [20, 21, 22, 23],
]
const tips = [4, 9, 14, 19, 24]

export function fleshOf(joints) {
  const parts = chains.map((chain) =>
    chain.map((j) => {
      const a = joints[j],
        ab = sub(joints[j + 1], a)
      return { j, a, ab, inv: 1 / dot(ab, ab), r: thickness[j] }
    }),
  )
  const segment = (p, s) => {
    const q = sub(p, s.a)
    const t = clamp(dot(q, s.ab) * s.inv)
    return Math.hypot(...sub(q, mul(s.ab, t))) - (s.r[0] + (s.r[1] - s.r[0]) * t)
  }
  const oval = (p, c, r) => {
    const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]]
    const n = Math.hypot(...q)
    return (n - 1) * Math.min(...r)
  }
  const distance = (p) => {
    let palm = 1
    // Metacarpals and the pads below the thumb and the little finger.
    for (const c of [1, 2, 3, 4]) palm = smin(palm, segment(p, parts[c][0]), 0.017)
    palm = smin(palm, oval(p, [-0.026, -0.0115, -0.044], [0.0165, 0.0125, 0.0305]), 0.014)
    palm = smin(palm, oval(p, [0.021, -0.0095, -0.046], [0.0135, 0.0112, 0.0325]), 0.013)
    palm = smin(palm, oval(p, [0, -0.001, 0.004], [0.0265, 0.0178, 0.033]), 0.017)
    let d = palm
    for (let c = 0; c < 5; c++) {
      let finger = 1
      for (const s of parts[c]) if (c === 0 || s.j % 5) finger = smin(finger, segment(p, s), 0.0008)
      d = smin(d, finger, c === 0 ? 0.013 : 0.0095)
    }
    return d
  }
  const weigh = (p) => {
    let best = 1,
      hit = null,
      at = 0
    for (const chain of parts)
      for (const s of chain) {
        const t = dot(sub(p, s.a), s.ab) * s.inv
        const d = segment(p, s)
        if (d < best) {
          best = d
          hit = s
          at = t
        }
      }
    const { j } = hit
    const root = j % 5 === 0 || j === 1
    if (p[2] > -0.012) return [0, 0, 0]
    if (at < 0.24) {
      // A knuckle bends over a short stretch of skin on either side.
      return [j, root ? 0 : j - 1, 0.5 * (1 - clamp(at / 0.24 + 0) ** 1)]
    }
    if (at > 0.76 && !tips.includes(j + 1)) return [j, j + 1, 0.5 * clamp((at - 0.76) / 0.24)]
    return [j, j, 0]
  }
  return { distance, weigh }
}

function surfaceNet(f, lo, hi, step) {
  const n = lo.map((x, d) => Math.ceil((hi[d] - x) / step) + 1)
  const field = new Float32Array(n[0] * n[1] * n[2])
  const id = (x, y, z) => x + n[0] * (y + n[1] * z)
  const at = (x, y, z) => [lo[0] + x * step, lo[1] + y * step, lo[2] + z * step]
  // Skip through empty space. The field never changes faster than distance.
  for (let z = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++) {
        const d = f(at(x, y, z))
        field[id(x, y, z)] = d
        for (let skip = Math.floor(Math.abs(d) / step) - 2; skip > 0 && x + 1 < n[0]; skip--)
          field[id(++x, y, z)] = d
      }
  const points = []
  const map = new Int32Array(field.length).fill(-1)
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1, (i >> 1) & 1, i >> 2])
  const edges = []
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b])
  for (let z = 0; z < n[2] - 1; z++)
    for (let y = 0; y < n[1] - 1; y++)
      for (let x = 0; x < n[0] - 1; x++) {
        const v = corner.map(([i, j, k]) => field[id(x + i, y + j, z + k)])
        let sum = [0, 0, 0],
          count = 0
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          sum = add(
            sum,
            corner[a].map((c, i) => c + (corner[b][i] - c) * t),
          )
          count++
        }
        if (!count) continue
        map[id(x, y, z)] = points.push(add(at(x, y, z), mul(sum, step / count))) - 1
      }
  const faces = []
  const strides = [1, n[0], n[0] * n[1]]
  for (let z = 1; z < n[2] - 1; z++)
    for (let y = 1; y < n[1] - 1; y++)
      for (let x = 1; x < n[0] - 1; x++) {
        const i = id(x, y, z)
        for (let d = 0; d < 3; d++) {
          const inside = field[i] < 0
          if (inside === field[i + strides[d]] < 0) continue
          const u = strides[(d + 1) % 3],
            w = strides[(d + 2) % 3]
          const q = [map[i], map[i - u], map[i - u - w], map[i - w]]
          faces.push(inside ? q : q.reverse())
        }
      }
  return { points, faces }
}

const kinds = { skin: 0, nail: 1, cloth: 2, gold: 3 }

export function handMesh(joints) {
  const { distance, weigh } = fleshOf(joints)
  const mesh = new Mesh()
  const skins = []
  const e = 0.0007
  const normal = (p) =>
    unit(
      [0, 1, 2].map((d) => {
        const s = [0, 0, 0]
        s[d] = e
        return distance(add(p, s)) - distance(sub(p, s))
      }),
    )
  const vertex = (p, n, shade, kind, [a, b, w], palm = 0) => {
    skins.push(a * 1024, b * 1024, Math.round(w * 65535), Math.round(palm * 65535))
    return mesh.vertex(p, n, shade, kind)
  }
  const { points, faces } = surfaceNet(distance, [-0.088, -0.036, -0.2], [0.076, 0.028, 0.022], 0.0033)
  for (const q of points) {
    // One Newton step puts the coarse grid exactly on the skin.
    let p = q
    for (let i = 0; i < 2; i++) p = sub(p, mul(normal(p), distance(p)))
    const n = normal(p)
    const open = clamp(distance(add(p, mul(n, 0.011))) / 0.011)
    vertex(p, n, 0.25 + 0.75 * open, kinds.skin, weigh(p), clamp(-n[1] * 1.3 + 0.1))
  }
  for (const q of faces) mesh.quad(...q)
  const attach = (model, joint, kind, shade = 1) => {
    const base = mesh.p.length / 8
    for (let i = 0; i < model.p.length; i += 8)
      vertex(model.p.slice(i, i + 3), model.p.slice(i + 3, i + 6), shade, kind, [joint, joint, 0])
    for (const i of model.index) mesh.index.push(base + i)
  }
  for (const [i, tip] of tips.entries()) {
    const nail = new Mesh()
    const dir = unit(sub(joints[tip], joints[tip - 1]))
    const back = i === 0 ? unit([-0.74, 0.67, 0.06]) : [0, 1, 0]
    const r = thickness[tip - 1][1]
    const yaw = Math.atan2(-dir[0], -dir[2])
    const roll = i === 0 ? 0.84 : 0
    const at = add(add(joints[tip], mul(back, r * 0.73)), mul(dir, 0.0005))
    nail.oval(at, [r * 0.67, r * 0.33, r * 1.02], 0, 0, 14, 8, [0, yaw, roll])
    attach(nail, tip - 1, kinds.nail)
  }
  const sleeve = new Mesh(),
    trim = new Mesh()
  const ring = (z, x, y) => [x, z, y]
  sleeve.turn(
    [0, -0.002, 0],
    [
      ring(0.006, 0.0305, 0.0225),
      ring(0.004, 0.0345, 0.0265),
      ring(0.008, 0.036, 0.0278),
      ring(0.04, 0.0378, 0.0305),
      ring(0.086, 0.042, 0.0352),
      ring(0.123, 0.0447, 0.0381),
      ring(0.123, 0.001, 0.001),
    ],
    0,
    0,
    28,
    [Math.PI / 2, 0, 0],
  )
  trim.turn(
    [0, -0.002, 0],
    [
      ring(0.0125, 0.036, 0.0278),
      ring(0.0135, 0.0371, 0.029),
      ring(0.0168, 0.0373, 0.0292),
      ring(0.018, 0.0363, 0.0282),
    ],
    0,
    0,
    28,
    [Math.PI / 2, 0, 0],
  )
  attach(sleeve, 0, kinds.cloth, 0.85)
  attach(trim, 0, kinds.gold)
  const done = mesh.finish()
  // Vertices leave with the skeleton, so the resting bounds mean nothing.
  return { ...done, detail: new Uint16Array(skins), radius: 40 }
}

export function mirrored(model) {
  const vertices = model.vertices.slice()
  for (let i = 0; i < vertices.length; i += 8) {
    vertices[i] *= -1
    vertices[i + 3] *= -1
  }
  const indices = model.indices.slice()
  for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]]
  return { ...model, vertices, indices }
}

export const complexions = [0xf2d6c4, 0xe4bda2, 0xcd9f81, 0xa97a5e, 0x7d5744, 0x553a2f]
export const complexionNames = ['Porcelain', 'Fair', 'Honey', 'Bronze', 'Umber', 'Espresso']

export function handKit(engine) {
  const bones = engine.bones()
  const right = handMesh(bones)
  engine.mesh(54, right)
  engine.mesh(53, mirrored(right))
}
