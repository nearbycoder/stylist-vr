// Small modelling vocabulary. Coordinates are metres, Y up, +Z toward the stylist.
export const TAU = 2 * Math.PI
export const { sin, cos, abs, sqrt, max, min, PI } = Math
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const cross = ([x, y, z], [i, j, k]) => [y * k - z * j, z * i - x * k, x * j - y * i]
export const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1))
export const mid = (a, b) => mul(add(a, b), 0.5)
export const clamp = (a, l = 0, h = 1) => min(h, max(l, a))
export const lerp = (a, b, t) => a + (b - a) * t
export const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t))
export const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
export const pack = (c) =>
  (clamp(Math.round(c[0]), 0, 255) << 16) |
  (clamp(Math.round(c[1]), 0, 255) << 8) |
  clamp(Math.round(c[2]), 0, 255)
export const blend = (a, b, t) => pack(mix(rgb(a), rgb(b), t))
export const dark = (c, k) => pack(mul(rgb(c), k))
export function random(seed = 1) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function rot(p, angles) {
  if (!angles) return p
  let [x, y, z] = p
  const [a, b, c] = angles
  if (a) [y, z] = [cos(a) * y - sin(a) * z, sin(a) * y + cos(a) * z]
  if (b) [x, z] = [cos(b) * x + sin(b) * z, -sin(b) * x + cos(b) * z]
  if (c) [x, y] = [cos(c) * x - sin(c) * y, sin(c) * x + cos(c) * y]
  return [x, y, z]
}
export const M = {
  paint: 0,
  gold: 1,
  ceramic: 2,
  lit: 3,
  velvet: 4,
  wall: 5,
  wood: 6,
  marble: 7,
  rubber: 8,
  retina: 9,
  sclera: 10,
  silver: 11,
  glass: 12,
  leather: 13,
  floor: 14,
  ink: 15,
  lamp: 16,
  water: 17,
  brow: 18,
  tulle: 19,
  satin: 20,
  cove: 21,
  city: 22,
}

export class Mesh {
  p = []
  index = []
  radius = 0
  vertex(pos, normal, color, kind = 0) {
    this.radius = max(this.radius, Math.hypot(...pos))
    return this.p.push(...pos, ...normal, color, kind) / 8 - 1
  }
  quad(a, b, c, d) {
    this.index.push(a, b, c, a, c, d)
  }
  // The four points are ordered as seen from their front.
  face(points, color, kind = 0, n = unit(cross(sub(points[1], points[0]), sub(points[3], points[0])))) {
    const ids = points.map((p, i) => this.vertex(p, n, Array.isArray(color) ? color[i] : color, kind))
    this.quad(...ids)
  }
  box(at, dimensions, color, kind = 0, angles = null) {
    const h = mul(dimensions, 0.5)
    const pts = [
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
    ].map((p) =>
      add(
        at,
        rot(
          p.map((x, k) => x * h[k]),
          angles,
        ),
      ),
    )
    for (const ids of [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
      [4, 0, 3, 7],
      [1, 5, 6, 2],
    ])
      this.face(
        ids.map((i) => pts[i]),
        color,
        kind,
      )
    return this
  }
  // Lathe a profile around Y. The optional fourth coordinate slides each ring along Z.
  turn(at, profile, color, kind = 0, n = 24, angles = null) {
    const base = this.p.length / 8
    for (let j = 0; j < profile.length; j++) {
      const [r, y, zr = r, offset = 0] = profile[j]
      const a = profile[max(0, j - 1)],
        b = profile[min(j + 1, profile.length - 1)]
      for (let i = 0; i < n; i++) {
        const t = (TAU * i) / n
        const local = [r * sin(t), y, zr * cos(t) + offset]
        const normal = unit([
          (b[1] - a[1]) * sin(t) * zr,
          -(b[0] - a[0]) * zr * sq(sin(t)) - ((b[2] ?? b[0]) - (a[2] ?? a[0])) * r * sq(cos(t)),
          (b[1] - a[1]) * cos(t) * r,
        ])
        this.vertex(
          add(at, rot(local, angles)),
          rot(normal, angles),
          typeof color === 'function' ? color(j, i, t) : color,
          kind,
        )
        if (j === 0) continue
        const k = base + (j - 1) * n
        const next = (i + 1) % n
        this.quad(k + i, k + next, k + n + next, k + n + i)
      }
    }
    return this
  }
  oval(at, r, color, kind = 0, n = 18, rings = 12, angles = null) {
    const rows = []
    for (let i = 0; i <= rings; i++) {
      const a = PI * (i / rings - 0.5)
      rows.push([r[0] * cos(a), r[1] * sin(a), r[2] * cos(a)])
    }
    return this.turn(at, rows, color, kind, n, angles)
  }
  cylinder(at, r, h, color, kind = 0, n = 20, angles = null, bevel = 0.1) {
    const b = min(h * 0.22, r * bevel),
      y = h / 2
    return this.turn(
      at,
      [
        [0.000001, -y],
        [r - b, -y],
        [r, -y + b],
        [r, y - b],
        [r - b, y],
        [0.000001, y],
      ],
      color,
      kind,
      n,
      angles,
    )
  }
  tube(points, r, color, kind = 0, sides = 8) {
    let side
    const base = this.p.length / 8
    for (let i = 0; i < points.length; i++) {
      const tangent = unit(sub(points[min(i + 1, points.length - 1)], points[max(i - 1, 0)]))
      if (!side) side = abs(tangent[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0]
      const up = unit(cross(tangent, side))
      side = unit(cross(up, tangent))
      for (let j = 0; j < sides; j++) {
        const a = (TAU * j) / sides
        const normal = add(mul(side, cos(a)), mul(up, sin(a)))
        this.vertex(
          add(points[i], mul(normal, Array.isArray(r) ? r[i] : r)),
          normal,
          typeof color === 'function' ? color(i, j) : color,
          typeof kind === 'function' ? kind(i, j) : kind,
        )
        const q = base + (i - 1) * sides,
          next = (j + 1) % sides
        if (i > 0) this.quad(q + j, q + next, q + sides + next, q + sides + j)
      }
    }
    return this
  }
  loop(at, w, h, r, color, kind = 1, angles = null, n = 36, start = 0, end = TAU) {
    return this.tube(
      Array.from({ length: n + 1 }, (_, i) => {
        const a = lerp(start, end, i / n)
        return add(at, rot([w * cos(a), h * sin(a), 0], angles))
      }),
      r,
      color,
      kind,
    )
  }
  join(mesh, at = [0, 0, 0], angles = null, scale = 1) {
    const first = this.p.length / 8
    for (let i = 0; i < mesh.p.length; i += 8) {
      this.vertex(
        add(at, rot(mul(mesh.p.slice(i, i + 3), scale), angles)),
        rot(mesh.p.slice(i + 3, i + 6), angles),
        mesh.p[i + 6],
        mesh.p[i + 7],
      )
    }
    for (const i of mesh.index) this.index.push(i + first)
    return this
  }
  finish() {
    return { vertices: new Float32Array(this.p), indices: new Uint32Array(this.index), radius: this.radius }
  }
}

export const sq = (x) => x * x
export const curve = (a, b, c, d, segments = 12) =>
  Array.from({ length: segments + 1 }, (_, i) => {
    const t = i / segments,
      u = 1 - t
    return a.map((x, j) => x * u * u * u + 3 * t * b[j] * u * u + 3 * t * t * c[j] * u + t * t * t * d[j])
  })
