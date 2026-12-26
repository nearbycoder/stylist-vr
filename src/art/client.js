import { capeRings } from '../../content/cape.js'
import {
  Mesh,
  M,
  TAU,
  PI,
  rgb,
  pack,
  blend,
  dark,
  random,
  clamp,
  sin,
  cos,
  mul,
  sub,
  add,
  unit,
  cross,
  mix,
  curve,
  sq,
} from './mesh.js'

let source
export async function loadHeads(base = './') {
  source ??= Promise.all([
    fetch(base + 'models/faces.json').then((r) => r.json()),
    fetch(base + 'models/faces.bin')
      .then((r) => r.arrayBuffer())
      .then((x) => new Int16Array(x)),
    fetch(base + 'models/complexion.bin')
      .then((r) => r.arrayBuffer())
      .then((x) => new Uint16Array(x)),
    fetch(base + 'models/complexion.webp')
      .then((r) => r.blob())
      .then((blob) => createImageBitmap(blob)),
  ])
  return source
}
// Points on the shared head topology: the middle of either lip, the seam
// between them, two points along the line where they touch, and the throat.
const UPPER = 512,
  LOWER = 698,
  SEAM = 554,
  SEAL = [521, 520],
  THROAT = 609
// How far each point follows the jaw. Distance is measured along the skin, so
// lips that touch still belong to different halves of the face.
function mouth(points, faces) {
  const next = points.map(() => new Map())
  const gap = (a, b) => Math.hypot(...[0, 1, 2].map((k) => points[a][k] - points[b][k]))
  for (const face of faces)
    face.forEach((a, k) => {
      const b = face[(k + 1) % face.length],
        d = gap(a, b)
      next[a].set(b, d)
      next[b].set(a, d)
    })
  const reach = (from) => {
    const far = points.map(() => 1)
    far[from] = 0
    const queue = [from]
    while (queue.length) {
      const a = queue.shift()
      for (const [b, d] of next[a]) {
        if (points[b][2] < -0.03 || points[b][1] > 0.01 || far[a] + d >= far[b] - 1e-7) continue
        far[b] = far[a] + d
        queue.push(b)
      }
    }
    return far
  }
  const soft = (x) => sq(clamp(x)) * (3 - 2 * clamp(x))
  const up = reach(UPPER),
    down = reach(LOWER)
  const hinge = points.map(
    (p, i) =>
      soft(0.5 + (up[i] - down[i]) / 0.036) *
      soft((p[2] + 0.02) * 20) *
      soft((p[1] + 0.135) * 25) *
      soft(-p[1] * 45),
  )
  // Everything behind the lips is in shadow. One loop of edges runs along the
  // line where they touch, straight through every crossing and back again.
  const shared = (a, b, c) => faces.some((f) => f.includes(a) && f.includes(b) && f.includes(c))
  const ring = [...SEAL]
  while (ring.length < 90) {
    const [a, b] = ring.slice(-2)
    const on = [...next[b].keys()].find((c) => c !== a && !shared(a, b, c))
    if (on === undefined || on === ring[0]) break
    ring.push(on)
  }
  const cavity = new Set([THROAT]),
    queue = [THROAT],
    edge = new Set(ring)
  while (queue.length)
    for (const b of next[queue.pop()].keys())
      if (!cavity.has(b) && !edge.has(b)) {
        cavity.add(b)
        queue.push(b)
      }
  return { hinge, cavity }
}
const mean = (rows) => rows[0].map((_, i) => rows.reduce((s, p) => s + p[i], 0) / rows.length)

// One subdivision pass softens the silhouette without changing the expression topology.
function subdivide(points, faces) {
  const vertices = points.slice(),
    edges = new Map(),
    around = points.map(() => []),
    result = []
  function edge(a, b, f) {
    const id = Math.min(a, b) * 65536 + Math.max(a, b)
    const known = edges.get(id)
    if (known) {
      vertices[known[0]] = mean([points[a], points[b], known[1], f])
      return known[0]
    }
    const mid = mean([points[a], points[b]])
    edges.set(id, [vertices.length, f])
    return vertices.push(mid) - 1
  }
  for (const face of faces) {
    const center = mean(face.map((id) => points[id])),
      idx = vertices.push(center) - 1
    const row = face.map((j, i) => edge(j, face[(i + 1) % 4], center))
    face.forEach((j, i) => {
      around[j].push(center, points[face[(i + 1) % 4]])
      result.push([j, row[i], idx, row[(i + 3) % 4]])
    })
  }
  for (let i = 0; i < points.length; i++) {
    const n = around[i].length * 0.5
    if (n > 2) vertices[i] = mix(points[i], mean(around[i]), 2 / n)
  }
  return [vertices, result]
}

// Upper eyelid rings on the retained CC0 topology. Preserve the per-vertex
// morph deltas on each hair so the lashes follow a closing lid.
function lashes(mesh, points, side, scale, rng) {
  const ids =
    side > 0
      ? [2314, 2311, 2307, 2301, 2249, 2250, 3308, 3306, 3304, 3302, 3301]
      : [67, 64, 60, 54, 2, 1, 1160, 1158, 1156, 1152, 1153]
  const line = ids.map((i) => points[i])
  const delta = (a, b, t, extra = 0) => {
    const d = (k) => a[k] * (1 - t) + b[k] * t
    const portion = (x) => clamp(Math.round(x / 45) + 32, 0, 63)
    return portion(d(6) - extra) | (portion(d(7)) << 6) | (32 << 12) | (32 << 18)
  }
  const base = line.map(([x, y, z]) => [x, y + 0.00012, z + 0.0004])
  const width = line.map((_, i) => (0.00023 + 0.00038 * sin(i * 0.32)) * scale)
  mesh.tube(base, width, 0x2b1919, (i) => delta(line[i], line[i], 0), 6)
  for (let i = 0; i < 65; i++) {
    const a = 1 + (i / 65) * 8,
      j = Math.floor(a),
      t = a - j
    const p = mix(base[j], base[j + 1], t)
    const l = scale * (0.0021 + 0.0027 * sin((i / 65) * PI)) * (0.68 + 0.47 * rng())
    const dx = (a - 4) * 0.125 * side + (rng() - 0.5) * 0.24
    const mid = add(p, [dx * l * 0.46, 0.04 * l, 0.62 * l])
    const end = add(p, [dx * l, 0.48 * l, l])
    mesh.tube(
      [p, mid, end],
      [0.00017 * scale, 0.000115 * scale, 0.000012],
      0x392421,
      (k) => delta(line[j], line[j + 1], t, l * k * 64000),
      3,
    )
  }
}

export function portrait([header, data, chart], client = {}, quality = 1) {
  const { face = 0, skin = 0, seed = 1, iris = 0x73402a, darkness = 1, adult = true } = client
  const rnd = random(seed)
  const n = header.vertices,
    head = header.quads * 4,
    stride = n * 3,
    shapes = head + stride * header.faces.length
  const alb = shapes + stride * header.shapes.length
  const mixFace = Math.floor(face / 3) * 3 + ((face + 1) % 3)
  const proportion = rnd() * 0.33
  const morph = [0, 0, rnd() * 0.36, rnd() * 0.18, rnd() * 0.42, rnd() * 0.39, rnd() * 0.13, rnd() * 0.3]
  const points = [],
    faces = []
  const warm = 0.96 + 0.08 * rnd()
  for (let i = 0; i < n; i++) {
    const p = [],
      color = [],
      delta = []
    for (let k = 0; k < 3; k++) {
      const q = i * 3 + k
      let value =
        data[head + face * stride + q] * (1 - proportion) + data[head + mixFace * stride + q] * proportion
      for (let j = 2; j < morph.length; j++) value += data[shapes + j * stride + q] * morph[j]
      p.push(value / 1e5)
      color.push(data[alb + skin * stride + q] * darkness * (k === 0 ? warm : 1))
    }
    // Bring the upper skull and occiput onto the common follicle surface.
    // The blend stops at the ears, brows and the base of the neck.
    if (p[1] > 0.009 || p[2] < -0.027) {
      const radius = Math.hypot(p[0] / 0.086, (p[1] - 0.001) / 0.115, (p[2] + 0.009) / 0.098)
      const upper = clamp((p[1] - 0.009 - 0.017 * clamp(p[2] * 19)) * 43)
      const rear = clamp((-p[2] - 0.029) * 37) * clamp((p[1] + 0.092) * 11)
      const fit = Math.max(upper, rear)
      const k = 1 + fit * fit * (3 - 2 * fit) * (Math.min(1.245, 0.997 / radius) - 1)
      p[0] *= k
      p[1] = 0.001 + (p[1] - 0.001) * k
      p[2] = -0.009 + (p[2] + 0.009) * k
    }
    // Blend every morph to the same neck opening below the jaw. Where the
    // mesh ends at a different height on a child or senior, keep the seam
    // tucked under the cape even as the chair reclines.
    if (p[1] < -0.078) {
      const front = clamp((p[2] - 0.023) * 24)
      const f = clamp((-0.08 - p[1] - 0.032 * front) * 25)
      const k = 1 - Math.min(1, 0.044 / Math.hypot(p[0], p[2] + 0.017))
      p[0] *= 1 - f * k
      p[2] = (p[2] + 0.017) * (1 - f * k) - 0.017
      p[1] -= f * 0.013
    }
    delta.push(
      data[shapes + i * 3 + 1],
      data[shapes + i * 3 + 2],
      data[shapes + stride + i * 3],
      data[shapes + stride + i * 3 + 1],
    )
    const u = chart?.[2 * i] || 0,
      v = chart?.[2 * i + 1] || 0
    // Premultiply chart coordinates by coverage so vertices shared with
    // the ears and scalp do not interpolate across another complexion.
    points.push([...p, ...color, ...delta, u / 65535, v / 65535, Number(!!(u || v))])
  }
  for (let i = 0; i < head; i += 4) faces.push([data[i], data[i + 1], data[i + 2], data[i + 3]])
  const { hinge, cavity } = mouth(points, faces)
  points.forEach((p, i) => {
    if (cavity.has(i)) {
      p.splice(3, 3, 52, 15, 17)
      p.splice(10, 3, 0, 0, 0)
    }
    p.push(hinge[i])
  })
  const [smooth, quads] = quality ? subdivide(points, faces) : [points, faces]
  const normals = smooth.map(() => [0, 0, 0])
  for (const ids of quads) {
    const [a, b, c, d] = ids.map((i) => smooth[i])
    const normal = unit(cross(sub(c, a), sub(d, b)))
    for (const j of ids) normals[j] = add(normals[j], normal)
  }
  const skinMesh = new Mesh()
  const forehead = mean(
    smooth.filter((p) => p[1] > 0.026 && p[1] < 0.047 && p[2] > 0.065).map((p) => p.slice(3, 6)),
  )
  for (let i = 0; i < smooth.length; i++) {
    const p = smooth[i]
    let d = 0
    for (let k = 0; k < 4; k++) d |= clamp(Math.round(p[6 + k] / 45) + 32, 0, 63) << (k * 6)
    // Blend out painted scalp shadows. In this game it is possible to shave
    // away the last lock, so hair must not be baked into the skin albedo.
    const edge = clamp((p[2] + 0.006) * 13)
    const scalp = clamp((p[1] + 0.008 - 0.052 * edge) * 37)
    skinMesh.vertex(p.slice(0, 3), unit(normals[i]), pack(mix(p.slice(3, 6), forehead, scalp)), d)
  }
  for (const [a, b, c, d] of quads) skinMesh.quad(a, b, c, d)
  const accessories = new Mesh()
  const brow = blend(client.brow ?? 0x39211f, 0x84543d, face >= 9 ? 0.13 : 0.26)
  const baseBrow = blend(brow, pack(forehead), 0.29)
  const arch = 0.002 * (rnd() - 0.45)
  const silver = face % 9 >= 3 && face % 9 < 6
  const masculine = face >= 9
  for (const side of [-1, 1]) {
    const sx = side * 0.0315
    const eye = [sx, 0, 0.055]
    const radius = 0.01615
    accessories.oval(eye, [radius, radius, radius], iris, M.sclera, 32, 22)
    lashes(skinMesh, smooth, side, masculine ? 0.68 : adult ? 1 : 0.62, rnd)
    // Map each end of the brow to the local forehead rather than a fixed plane.
    function forehead(x, y) {
      let z = -1
      for (const ids of quads) {
        const a = smooth[ids[0]]
        if (a[2] < 0.038 || Math.abs(a[1] - y) > 0.025 || Math.abs(a[0] - x) > 0.025) continue
        for (let j = 1; j < 3; j++) {
          const b = smooth[ids[j]],
            c = smooth[ids[j + 1]]
          const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
          const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
          const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
          if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, a[2] * u + b[2] * v + (1 - u - v) * c[2])
        }
      }
      return z < 0 ? 0.077 : z + 0.00072
    }
    const line = curve(
      [side * 0.0127, 0.0142 + 0.32 * arch, 0],
      [side * 0.029, 0.0187 + arch, 0],
      [side * 0.043, 0.0235 + 1.23 * arch, 0],
      [side * 0.0555, 0.0119 + arch, 0],
      20,
    )
    for (const p of line) p[2] = forehead(p[0], p[1])
    const width = line.map(
      (_, i) =>
        (masculine ? 0.00194 : 0.00152) *
        (0.72 + 0.27 * sin(i * 0.23)) *
        clamp(i * 0.27 + 0.1) *
        (i > 12 ? (20.35 - i) / 8 : 1),
    )
    accessories.tube(line, width, baseBrow, M.brow, 6)
    // Fine overlapping brow hairs taper in the direction of growth. They
    // turn upwards near the bridge and follow the arch near the temples.
    for (let j = 0; j < (quality ? 134 : 73); j++) {
      const i = j % 20,
        t = (i + rnd()) / 20,
        flow = clamp(t * 4.2 + 0.16)
      const p = mix(line[i], line[i + 1], t * 20 - i)
      const spread = 0.86 + 0.4 * rnd(),
        height = (masculine ? 0.0028 : 0.00212) * spread * (1 - clamp((t - 0.52) * 1.86))
      const start = add(p, [0, -height * (0.8 - rnd() * 0.7), 0.00053])
      const length = 0.55 + rnd() * 0.46
      const b = add(line[Math.min(20, i + 2)], [0, height * (0.43 + rnd() * 0.27), 0.0011])
      const end = mix(p, b, flow * length)
      end[1] += height * (1 - flow) * 1.18
      end[2] += 0.00092
      const middle = add(mix(start, end, 0.49), [0, 0.00043, 0.00038])
      accessories.tube(
        [start, middle, end],
        [(quality ? 0.000158 : 0.000235) * spread, 0.000124, 0.000013],
        dark(brow, 0.77 + rnd() * 0.48),
        M.brow,
        3,
      )
    }
    if (!masculine && adult) {
      const at = [side * 0.079, -0.041, 0.0003]
      accessories.oval(at, [0.004, 0.004, 0.004], 0xf2cc8f, M.gold, 12, 8)
      accessories.loop(
        add(at, [side * 0.001, -0.012, 0]),
        0.009,
        0.012,
        0.0016,
        silver ? 0xeae2d7 : 0xe4b467,
        M.gold,
        [0, 0.83 * side, 0],
        20,
      )
    }
  }
  // Six visible upper teeth follow the smile. Two facets on each let the
  // edges turn away from the light without dark gaps across the mouth.
  const seam = points[SEAM]
  const edges = [-0.0174, -0.0126, -0.0071, 0, 0.0071, 0.0126, 0.0174]
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1],
      b = edges[i]
    const tooth = (side, top) => {
      const x = (a + b) / 2 + side * ((b - a) / 2 - (top ? 0.00002 : 0.00006))
      const y = top ? 0.0092 : -0.0026 + 0.00033 * Math.abs(side) + 4.8 * x * x
      return [x, seam[1] + y, seam[2] - 0.0013 - 25 * x * x - 0.00016 * Math.abs(side)]
    }
    for (const k of [-1, 0])
      accessories.face(
        [tooth(k, false), tooth(k + 1, false), tooth(k + 1, true), tooth(k, true)],
        0xefe6da,
        M.paint,
      )
  }
  const faceMesh = skinMesh.finish()
  if (chart) {
    const detail = new Uint16Array((faceMesh.vertices.length / 8) * 4)
    for (let i = 0; i < smooth.length; i++) {
      const p = smooth[i],
        coverage = p[12]
      const depth = Math.round((darkness / 1.5) * 255) * 256 + Math.round(clamp(p[13]) * 255)
      detail[i * 4 + 3] = depth
      if (coverage < 0.01) continue
      const u = p[10] / coverage,
        v = p[11] / coverage
      const mask = clamp(Math.min(u, v, 1 - u, 1 - v) * 18) * clamp((coverage - 0.88) * 8.34)
      detail.set(
        [((skin % 4) + u) / 4, (Math.floor(skin / 4) + v) / 2, mask].map((x) => Math.round(clamp(x) * 65535)),
        i * 4,
      )
    }
    faceMesh.detail = detail
  }
  return [faceMesh, accessories.finish(), fitBeard(smooth, quads)]
}

// Intersect horizontal rays with the jaw once, when its topology changes.
// Projecting an ellipse without this step leaves a floating beard on narrow faces.
function fitBeard(points, quads) {
  const dst = new Float32Array(136 * 3)
  const profile = quads.filter((q) => points[q[0]][1] < -0.002 && points[q[0]][2] > 0.001)
  const rnd = random(42)
  // Vertex 386 sits on the philtrum, safely below the nostrils. Anchor
  // the row there and curve it down to meet the corners of the mouth.
  const philtrum = points[386][1]
  const lipRise = philtrum - points[399][1]
  const chin = Math.min(...points.filter((p) => p[2] > 0.061).map((p) => p[1]))
  for (let i = 0; i < 136; i++) {
    const lip = i >= 120
    const x = lip ? ((i - 120) / 15) * 0.052 - 0.026 : 0
    const a = lip ? 0 : ((i % 24) / 23 - 0.5) * 2.73 + (rnd() - 0.5) * 0.043
    // Shape the cheek line between the lower lip and the sideburn.
    const arc = Math.abs(a / 1.365)
    const under = chin + 0.008 + 0.044 * arc * arc
    const cheek = points[701][1] - 0.005 + 0.072 * arc * arc - 0.003 * sin(arc * 6.28)
    const y = lip
      ? philtrum - (0.08 + 0.68 * (x / 0.026) ** 2) * lipRise + (rnd() - 0.5) * 0.00082
      : under + ((cheek - under) * Math.floor(i / 24)) / 4 + (rnd() - 0.5) * 0.004
    const dx = sin(a),
      dz = cos(a)
    let best = 0
    for (const q of profile) {
      const p = points[q[0]]
      if (Math.abs(p[1] - y) > 0.027) continue
      const u = (p[0] - x) * dz - p[2] * dx
      for (let j = 1; j < 3; j++) {
        const b = points[q[j]],
          c = points[q[j + 1]]
        const v = (b[0] - x) * dz - b[2] * dx,
          w = (c[0] - x) * dz - c[2] * dx
        const det = (b[1] - c[1]) * (u - w) + (w - v) * (p[1] - c[1])
        const f = ((b[1] - c[1]) * -w + (w - v) * (y - c[1])) / det
        const g = ((c[1] - p[1]) * -w + (u - w) * (y - c[1])) / det
        if (f >= 0 && g >= 0 && f + g <= 1) {
          const z = p[2] * f + b[2] * g + c[2] * (1 - f - g)
          best = Math.max(best, z / dz)
        }
      }
    }
    const radius = best ? best + (lip ? 0.00041 : 0.00071) : 0.066
    dst.set([x + dx * radius, y, dz * radius], i * 3)
  }
  return dst
}

export function fiberMesh(quality = 1, beard = true) {
  const g = new Mesh()
  const lanes = quality === 2 ? 5 : quality === 1 ? 3 : 2
  const rng = random(140)
  // The x offset is packed to a signed normal, then expanded in the vertex
  // shader. Separate the flyaways from the core ribbon at high detail.
  const strips = [
    [0, 0, 0.79],
    [-0.5, 0.26, 0.31],
    [0.5, 0.39, 0.169],
    [0.83, 0.51, 0.057],
    [-0.83, 0.44, 0.042],
  ]
  for (let i = 0; i < (beard ? 520 : 384); i++) {
    const jaw = i >= 384
    const tufts = [4, 8, 12][quality]
    for (let r = 0; r < (jaw ? tufts : strips.length); r++) {
      const seed = rng()
      // A second, finer follower breaks up the silhouette at the part on
      // low detail. Keep the underside to one strip in the mirror.
      if (!jaw && (r >= lanes || (quality === 0 && r === 1 && i >= 64))) continue
      const side = jaw
        ? [((r + 0.5) / tufts) * 2 - 1, 0.04 + rng() * 0.19, (1.35 + seed * 0.43) / tufts]
        : strips[r]
      // Beard guides cover at most a few centimetres.
      const steps = jaw ? (quality ? 7 : 4) : quality === 2 && r < 3 ? 48 : quality ? (r ? 26 : 32) : 18
      for (let j = 0; j <= steps; j++) {
        const t = (16 * j) / steps
        const idx = g.vertex([i, t, -1], side, seed, 0)
        g.vertex([i, t, 1], side, seed, 0)
        if (j) g.quad(idx - 2, idx - 1, idx + 1, idx)
      }
    }
  }
  // Delicate hairs around the edge of the scalp follow the live guide.
  // They use their own seed stream so switching detail never changes the cut.
  const edgeRng = random(472)
  for (let i = 352; i < 384; i++) {
    for (let k = 0; k < [1, 6, 13][quality]; k++) {
      const seed = edgeRng(),
        jitter = edgeRng() * 2 - 1
      const side = [jitter, edgeRng(), 0.028 + 0.047 * edgeRng()]
      const n = quality ? 10 : 6
      for (let j = 0; j <= n; j++) {
        const a = g.vertex([i, (16 * j) / n, -1], side, seed, 1)
        g.vertex([i, (16 * j) / n, 1], side, seed, 1)
        if (j) g.quad(a - 2, a - 1, a + 1, a)
      }
    }
  }
  const result = g.finish()
  result.radius = 0.74
  return result
}

export function cape(color = 0x241a24, trim = 0xc69c67) {
  const g = new Mesh()
  const rings = capeRings
  const N = 84
  for (let j = 0; j < rings.length; j++) {
    const [rx, y, rz, center] = rings[j]
    for (let i = 0; i < N; i++) {
      const t = (TAU * i) / N,
        folds = sin(13 * t + j * 0.21) + 0.7 * sin(9 * t - j * 0.18) + 0.4 * sin(26 * t)
      const taper = clamp((9 - j) / 6)
      const h = y + sin(t * 5 + 0.72) * taper * 0.005
      const x = sin(t) * (rx + 0.008 * folds * taper),
        z = center + cos(t) * (rz + 0.007 * folds * taper)
      const b = t + 0.22 * cos(t * 13 + j * 0.21) * taper
      const normal = unit([sin(b), j > 3 && j < 8 ? 1.77 : 0.25, cos(b) * 1.2])
      g.vertex([x, h, z], normal, dark(color, 1 + folds * 0.158 * taper), M.velvet)
      if (j) {
        const k = N * (j - 1),
          u = (i + 1) % N
        g.quad(k + i, k + u, k + N + u, k + N + i)
      }
    }
  }
  // Below the hem: somebody is really sitting there, feet on the rest.
  for (const s of [-1, 1]) {
    g.tube(
      [
        [s * 0.088, -0.8, 0.235],
        [s * 0.09, -0.93, 0.33],
        [s * 0.092, -1.02, 0.392],
      ],
      [0.062, 0.054, 0.046],
      0x1d1920,
      M.rubber,
      14,
    )
    g.oval([s * 0.094, -1.022, 0.452], [0.041, 0.034, 0.105], 0x2a1a17, M.leather, 16, 9, [0.06, s * 0.1, 0])
    g.box([s * 0.094, -1.046, 0.452], [0.076, 0.012, 0.2], 0x120d10, M.rubber, [0, s * 0.1, 0])
  }
  g.loop([0, -0.141, -0.021], 0.07, 0.069, 0.0018, trim, M.gold, [PI / 2, 0, 0], 36)
  g.loop([0, -0.13, -0.017], 0.053, 0.057, 0.001, trim, M.gold, [PI / 2, 0, 0], 36)
  return g.finish()
}
