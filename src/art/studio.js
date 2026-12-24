import { Mesh, M, PI, TAU, cos, sin, add, mul, blend, dark, curve, random, unit, cross } from './mesh.js'
import { interiors, upholstery, flooring, lighting, defaultDesign } from '../../content/interiors.js'

const iron = 0x23161d,
  cream = 0xffd69a,
  porcelain = 0xe5d2bc,
  linen = 0xb89172
const brand = [0x522134, 0x261b20, 0xd8b28c, 0x8c4b33, 0x31403b, 0x352431, 0xcb9b63]
const mirrorZ = -1.57

// The light strips are continuous paths around a real opening. The arc above
// the opening and the adjoining solid spandrels conceal the reflected room.
function arch(mesh, x, z, r, y0, y1, color, kind, radius, steps = 28) {
  const path = [[x + r, y0, z]]
  for (let i = 0; i <= steps; i++)
    path.push([x + r * cos((PI * i) / steps), y1 + r * sin((PI * i) / steps), z])
  path.push([x - r, y0, z])
  mesh.tube(path, radius, color, kind, 7)
}

function bottle(m, at, h, r, c, gold, pump = false, segments = 10) {
  const [x, y, z] = at
  const shoulder = h * (pump ? 0.75 : 0.77)
  m.turn(
    at,
    [
      [r * 0.8, 0],
      [r, 0.005],
      [r, shoulder - 0.01],
      [r * 0.94, shoulder],
      [r * 0.45, shoulder + 0.009],
      [r * 0.35, shoulder + 0.012],
    ],
    c,
    M.ceramic,
    segments,
  )
  m.turn(
    at,
    [
      [r * 0.43, shoulder + 0.01],
      [r * 0.48, shoulder + 0.011],
      [r * 0.48, h * 0.9],
      [0.001, h * 0.9],
    ],
    gold,
    M.gold,
    segments,
  )
  if (pump) {
    m.box([x, y + h * 0.94, z], [r * 0.31, h * 0.11, r * 0.28], iron)
    m.box([x + r * 0.42, y + h, z], [r * 1.4, h * 0.036, r * 0.37], gold, M.gold)
  }
  const base = y + h * 0.38
  m.turn(
    [x, base, z],
    [
      [r * 1.007, -h * 0.12],
      [r * 1.007, h * 0.12],
    ],
    blend(c, porcelain, 0.23),
    M.paint,
    segments,
  )
  m.box([x, base, z + r * 1.008], [r * 0.73, 0.003, 0.0015], gold, M.gold)
  m.box([x, base - 0.007, z + r * 1.008], [r * 0.5, 0.0013, 0.001], gold, M.gold)
}

function collection(m, x, y, z, total, s, index = 0, close = true) {
  const rnd = random(index + 2957)
  for (let j = 0; j < total; j++) {
    const h = (0.12 + (j % 3) * 0.032) * (0.9 + rnd() * 0.2)
    const p = [x + (j - (total - 1) * 0.5) * 0.077, y, z + rnd() * 0.035]
    bottle(
      m,
      p,
      h,
      0.023 + 0.008 * rnd(),
      brand[(index + j) % brand.length],
      s.brass,
      j % 3 === 2,
      close ? 12 : 7,
    )
  }
}

function plant(m, x, y, z, size, s, full = false) {
  const pot = full ? 0.41 : 0.23
  m.turn(
    [x, y, z],
    [
      [0.12 * size, 0],
      [0.18 * size, pot * size],
      [0.15 * size, pot * size],
      [0.001, pot * size * 0.98],
    ],
    s.stone,
    M.marble,
    14,
  )
  m.turn(
    [x, y, z],
    [
      [0.178 * size, (pot - 0.016) * size],
      [0.182 * size, pot * size],
    ],
    s.brass,
    M.gold,
    14,
  )
  const rnd = random(493)
  for (let i = 0; i < (full ? 36 : 20); i++) {
    const a = i * 2.4
    const dir = [sin(a), 0, cos(a)],
      side = [cos(a), 0, -sin(a)]
    const reach = (0.25 + 0.35 * rnd()) * size,
      high = (0.47 + 0.68 * rnd()) * size
    const stem = [x, y + size * pot * 0.9, z],
      start = add(stem, [0, size * 0.12, 0])
    const end = add(add(stem, mul(dir, reach)), [0, high * 0.65, 0])
    const leaf = curve(stem, start, add(end, [0, high * 0.61, 0]), end, 6)
    const color = blend(0x1d3327, 0x738047, rnd())
    let prev
    for (let j = 0; j < leaf.length; j++) {
      const center = leaf[j],
        w = 0.085 * size * (0.01 + sin((Math.PI * j) / 6))
      const a = add(center, mul(side, -w)),
        b = add(center, mul(side, w)),
        c = add(center, [0, 0.28 * w, 0])
      if (prev) {
        m.face([prev[0], a, c, prev[2]], color)
        m.face([prev[2], c, b, prev[1]], dark(color, 0.76))
      }
      prev = [a, b, c]
    }
  }
}

function globe(m, x, y, z, r, s) {
  const b = s.brass
  m.cylinder([x, y - r - 0.024, z], r * 0.3, r * 0.66, b, M.gold, 12)
  m.cylinder([x, y - r - 0.018, z - 0.062], 0.012, 0.13, b, M.gold, 9, [PI / 2, 0, 0])
  m.cylinder([x, y - r - 0.018, z - 0.126], 0.041, 0.016, b, M.gold, 16, [PI / 2, 0, 0])
  m.oval([x, y, z], [r, r, r], s.light, M.lamp, 16, 10)
  m.loop([x, y - 0.003, z], r * 1.008, r * 1.008, r * 0.026, b, M.gold, [PI / 2, 0, 0], 20)
}

function mainWall(s) {
  const m = new Mesh(),
    cover = new Mesh()
  const z = mirrorZ,
    R = 0.442,
    base = 0.85,
    top = 1.85
  const side = 1.38
  for (const dir of [-1, 1]) {
    m.box([(dir * (side + R)) / 2, 1.56, z - 0.037], [side - R, 3.12, 0.07], s.panel, M.wall)
    for (let i = 0; i < 14; i++) {
      const x = dir * (0.492 + 0.026 * i)
      m.box([x, 1.53, z + 0.003], [0.011, 3, 0.018], s.wood, M.wood)
    }
    m.box([dir * 0.841, 1.55, z + 0.009], [0.006, 3, 0.018], s.brass, M.gold)
    m.box([dir * 1.146, 1.58, z + 0.055], [0.46, 1.45, 0.16], dark(s.cabinet, 0.68), M.wood)
    for (const y of [0.89, 1.24, 1.59, 1.94]) {
      m.box([dir * 1.146, y, z + 0.174], [0.455, 0.026, 0.214], s.wood, M.wood)
      m.box([dir * 1.146, y, z + 0.282], [0.455, 0.006, 0.004], s.brass, M.gold)
      m.box([dir * 1.146, y - 0.014, z + 0.217], [0.386, 0.003, 0.007], s.light, M.lit)
      if (y < 1.65) collection(m, dir * 1.146, y + 0.013, z + 0.15, 5, s, Math.floor(y * 5), false)
    }
    for (const q of [-0.225, 0.225])
      m.box([dir * 1.146 + q, 1.58, z + 0.177], [0.014, 1.44, 0.21], s.wood, M.wood)
    globe(m, dir * 0.65, 1.548, z + 0.151, 0.072, s)
    m.box([dir * 0.65, 1.41, z + 0.09], [0.006, 0.63, 0.008], s.brass, M.gold)
    m.box([dir * 0.65, 1.41, z + 0.084], [0.022, 0.57, 0.003], s.brass, M.gold)
  }
  m.box([0, base / 2, z - 0.036], [2 * R, base, 0.07], s.panel, M.wall)
  for (let j = 0; j < 32; j++) {
    const a = (PI * j) / 32,
      b = (PI * (j + 1)) / 32
    const x0 = cos(a) * R,
      x1 = cos(b) * R
    m.face(
      [
        [x1, top + sin(b) * R, z],
        [x0, top + sin(a) * R, z],
        [x0, 3.16, z],
        [x1, 3.16, z],
      ],
      s.panel,
      M.wall,
    )
  }
  for (const [offset, t, color, material] of [
    [0.041, 0.005, s.brass, M.gold],
    [0.022, 0.011, iron, M.paint],
    [0.012, 0.012, s.light, M.lit],
    [0, 0.007, s.brass, M.gold],
    [-0.01, 0.003, iron, M.gold],
  ]) {
    arch(m, 0, z + 0.021, R + offset, base, top, color, material, t)
  }
  // Mirror-off insert with a pierced brass motif.
  cover.box([0, 1.64, z - 0.056], [0.9, 1.64, 0.01], dark(s.wall, 0.61), M.wall)
  for (const r of [0.218, 0.222, 0.24]) cover.loop([0, 1.5, z - 0.044], r, r, 0.002, s.brass, M.gold)
  monogram(cover, [0, 1.53, z - 0.043], 0.28, s)
  // Marble cantilever and a run of drawer fronts.
  m.box([0, 0.847, z + 0.174], [2.82, 0.044, 0.405], s.stone, M.marble)
  m.box([0, 0.824, z + 0.168], [2.815, 0.008, 0.405], s.brass, M.gold)
  m.box([0, 0.441, z + 0.144], [2.75, 0.733, 0.346], s.cabinet, M.wood)
  for (let i = -3; i <= 3; i++)
    for (let j = 0; j < 3; j++) {
      m.box([i * 0.389, 0.221 + j * 0.229, z + 0.322], [0.383, 0.219, 0.028], s.wood, M.wood)
      m.box([i * 0.389, 0.268 + j * 0.229, z + 0.345], [0.116, 0.009, 0.017], s.brass, M.gold)
    }
  for (const d of [-1, 1]) {
    const x = d * 0.545
    m.turn(
      [x, 0.87, z + 0.23],
      [
        [0.173, 0, 0.093],
        [0.179, 0.004, 0.098],
        [0.179, 0.016, 0.098],
        [0.174, 0.016, 0.096],
        [0.174, 0.005, 0.096],
        [0.01, 0.005, 0.007],
      ],
      s.brass,
      M.gold,
    )
    collection(m, x, 0.88, z + 0.214, 4, s, d + 1)
    for (let j = 0; j < 3; j++) {
      m.cylinder(
        [0.82 * d, 0.912 + 0.069 * j, z + 0.221],
        0.035,
        0.173,
        j === 2 ? linen : porcelain,
        M.velvet,
        14,
        [0, 0, PI / 2],
      )
    }
  }
  return { wall: m, cover }
}

export function monogram(m, at, size, s) {
  const line = (pts, r = 0.009) =>
    m.tube(
      pts.map(([x, y]) => add(at, [x * size, y * size, 0])),
      size * r,
      s.brass,
      M.gold,
      6,
    )
  line([
    [-0.42, 0.35],
    [-0.29, 0.35],
    [0.03, -0.41],
    [0.33, 0.35],
    [0.42, 0.35],
  ])
  line(
    [
      [-0.26, 0.35],
      [0.04, -0.348],
    ],
    0.018,
  )
  line([
    [-0.32, 0.35],
    [-0.12, 0.35],
  ])
  line([
    [0.19, 0.35],
    [0.4, 0.35],
  ])
  line(
    [
      [-0.027, 0.23],
      [0.039, 0.39],
      [0.105, 0.23],
      [0.039, 0.07],
      [-0.027, 0.23],
    ],
    0.006,
  )
}

// An arched window with slim glazing bars. The street behind it is drawn by
// the shader at its true distance.
function pane(m, x, z, r, y0, y1, brass) {
  m.face(
    [
      [x - r, y0, z],
      [x + r, y0, z],
      [x + r, y1, z],
      [x - r, y1, z],
    ],
    0xffffff,
    M.city,
    [0, 0, 1],
  )
  for (let j = 0; j < 24; j++) {
    const a = (PI * j) / 24,
      b = (PI * (j + 1)) / 24
    m.face(
      [
        [x, y1, z],
        [x + cos(a) * r, y1 + sin(a) * r, z],
        [x + cos(b) * r, y1 + sin(b) * r, z],
        [x, y1, z],
      ],
      0xffffff,
      M.city,
      [0, 0, 1],
    )
  }
  for (const y of [0.62, 1.24, y1]) m.box([x, y, z + 0.008], [r * 2, 0.012, 0.012], brass, M.gold)
  m.box([x, (y0 + y1 + r) / 2, z + 0.008], [0.012, y1 + r - y0, 0.012], brass, M.gold)
}

export function salonChair(s, chair = 0) {
  const m = new Mesh(),
    b = s.brass,
    l = upholstery[chair][1] || s.seat
  const seam = blend(b, l, 0.46)
  m.turn(
    [0, -0.83, 0],
    [
      [0.082, -0.168],
      [0.082, -0.045],
      [0.18, -0.043],
      [0.17, 0],
    ],
    b,
    M.gold,
  )
  m.turn(
    [0, -0.794, 0],
    [
      [0.26, -0.036, 0.226],
      [0.305, -0.027, 0.265],
      [0.32, -0.015, 0.28],
      [0.32, 0.069, 0.284],
      [0.265, 0.107, 0.24],
      [0.001, 0.115, 0.001],
    ],
    l,
    M.leather,
    36,
  )
  m.loop([0, -0.802, 0], 0.32, 0.283, 0.004, b, M.gold, [PI / 2, 0, 0], 40)
  for (let d of [-1, 1]) {
    m.box([d * 0.3, -0.641, 0.021], [0.03, 0.3, 0.027], b, M.gold, [-0.24, 0, 0])
    m.box([d * 0.3, -0.646, -0.158], [0.026, 0.25, 0.027], b, M.gold, [0.2, 0, 0])
    m.turn(
      [d * 0.3, -0.5, -0.034],
      [
        [0.03, -0.045, 0.205],
        [0.042, -0.036, 0.231],
        [0.042, 0.017, 0.235],
        [0.032, 0.039, 0.221],
        [0.001, 0.044, 0.01],
      ],
      l,
      M.leather,
      26,
    )
    m.loop([d * 0.3, -0.531, -0.034], 0.043, 0.234, 0.0035, b, M.gold, [PI / 2, 0, 0], 24)
    m.tube(
      [
        [d * 0.141, -0.82, 0.117],
        [d * 0.141, -1.064, 0.405],
        [d * 0.141, -1.069, 0.528],
      ],
      0.009,
      b,
      M.gold,
      9,
    )
  }
  m.box([0, -1.06, 0.457], [0.43, 0.012, 0.152], b, M.gold)
  for (let i = 0; i < 6; i++) m.box([0, -1.051, 0.397 + i * 0.024], [0.371, 0.004, 0.007], iron, M.rubber)
  // Sculpted fan-shaped channel back.
  m.turn(
    [0, -0.502, -0.231],
    [
      [0.232, -0.226, 0.044, 0.028],
      [0.281, -0.192, 0.063, 0.022],
      [0.305, 0.129, 0.057, -0.021],
      [0.289, 0.202, 0.053, -0.025],
      [0.241, 0.215, 0.028, -0.025],
      [0, 0.216, 0, -0.025],
    ],
    l,
    M.leather,
    32,
  )
  for (let i = -6; i <= 6; i++) {
    const t = i / 6
    m.tube(
      [
        [t * 0.245, -0.69, -0.201],
        [t * 0.288, -0.372, -0.218],
        [t * 0.264, -0.298, -0.23],
      ],
      [0.029, 0.036, 0.029],
      i % 2 ? l : dark(l, 0.92),
      M.leather,
      10,
    )
    m.tube(
      [
        [t * 0.245, -0.682, -0.26],
        [t * 0.288, -0.372, -0.284],
        [t * 0.264, -0.3, -0.27],
      ],
      0.0021,
      seam,
      M.gold,
      5,
    )
  }
  m.loop([0, -0.303, -0.254], 0.29, 0.06, 0.005, b, M.gold, [PI / 2, 0, 0])
  return m
}

function washStation(s) {
  const m = new Mesh()
  m.turn(
    [0, 0, 0],
    [
      [0.21, 0, 0.16],
      [0.23, 0.04, 0.19],
      [0.148, 0.24, 0.13],
      [0.135, 0.77, 0.12],
      [0.26, 0.82, 0.21],
    ],
    s.cabinet,
    M.ceramic,
    22,
  )
  m.turn(
    [0, 0.874, 0],
    [
      [0.12, -0.13, 0.14],
      [0.277, -0.083, 0.23],
      [0.31, 0.036, 0.26],
      [0.305, 0.069, 0.253],
      [0.275, 0.078, 0.22],
      [0.245, 0.014, 0.201],
      [0.181, -0.051, 0.143],
      [0.018, -0.09],
    ],
    porcelain,
    M.ceramic,
    28,
  )
  m.cylinder([0, 0.791, 0], 0.027, 0.009, s.brass, M.gold)
  m.tube(
    [
      [0, 0.938, -0.216],
      [0, 1.08, -0.218],
      [0, 1.091, -0.186],
      [0, 1.09, -0.067],
      [0, 1.066, -0.062],
    ],
    0.013,
    s.brass,
    M.gold,
    10,
  )
  m.tube(
    [
      [-0.079, 0.94, 0.25],
      [0, 0.938, 0.264],
      [0.079, 0.94, 0.25],
    ],
    0.031,
    iron,
    M.rubber,
    12,
  )
  for (let d of [-1, 1]) m.cylinder([0.103 * d, 0.957, -0.199], 0.022, 0.043, s.brass, M.gold, 10)
  return m
}

function waitingRoom(s, design) {
  const m = new Mesh(),
    z = 2.3
  m.box([0, 1.58, z + 0.013], [7.6, 3.16, 0.06], s.wall, M.wall)
  m.box([0, 1.5, z - 0.045], [1.72, 2.94, 0.082], s.panel, M.wall)
  for (const d of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      m.box([d * (0.875 + 0.026 * i), 1.52, z - 0.041], [0.012, 3.04, 0.065], s.wood, M.wood)
    }
    m.box([d * 0.869, 1.57, z - 0.08], [0.011, 3.12, 0.036], s.brass, M.gold)
    // Pools of warm light flank the waiting area.
    m.box([d * 0.753, 1.59, z - 0.063], [0.014, 2.79, 0.011], s.light, M.lit)
    m.oval([d * 0.533, 1.64, z - 0.281], [0.082, 0.082, 0.082], s.light, M.lamp, 14, 9)
    m.cylinder([d * 0.533, 2.397, z - 0.282], 0.007, 1.4, s.brass, M.gold, 7)
    plant(m, d * 1.63, 0, z - 0.52, 1.14, s, true)
    for (const x of [2.92]) {
      m.box([d * x, 1.62, z - 0.026], [1.14, 2.52, 0.02], s.panel, M.wall)
      m.face(
        [
          [x * d - 0.52, 0.42, z - 0.044],
          [x * d - 0.52, 2.8, z - 0.044],
          [x * d + 0.52, 2.8, z - 0.044],
          [x * d + 0.52, 0.42, z - 0.044],
        ],
        0xffffff,
        M.city,
        [0, 0, -1],
      )
      for (const y of [0.42, 1.21, 2.0, 2.8])
        m.box([d * x, y, z - 0.052], [1.05, 0.014, 0.014], s.brass, M.gold)
      for (const e of [-0.52, 0, 0.52])
        m.box([d * x + e, 1.61, z - 0.052], [0.014, 2.39, 0.014], s.brass, M.gold)
    }
    // The drapes are drawn back from the street.
    for (let i = 0; i < 11; i++) {
      if (i > 2 && i < 8) continue
      const x = d * (2.14 + i * 0.154)
      m.turn(
        [x, 0, z - 0.08],
        [
          [0.122, 0, 0.09],
          [0.099, 1.5, 0.089],
          [0.086, 3.1, 0.112],
        ],
        i % 2 ? s.drape : dark(s.drape, 0.78),
        M.velvet,
        8,
      )
    }
  }
  for (const r of [0.312, 0.33]) m.loop([0, 1.535, z - 0.1], r, r, 0.004, s.brass, M.gold)
  monogram(m, [0, 1.53, z - 0.109], 0.49, s)
  m.box([0, 0.289, z - 0.486], [2.37, 0.28, 0.636], s.seat, M.velvet)
  m.box([0, 0.178, z - 0.49], [2.38, 0.033, 0.64], s.brass, M.gold)
  for (let k = -8; k <= 8; k++) {
    m.turn(
      [k * 0.14, 0.655, z - 0.235],
      [
        [0.081, -0.337, 0.114],
        [0.081, 0.263, 0.114],
        [0.068, 0.301, 0.09],
        [0.036, 0.319, 0.067],
        [0, 0.32, 0],
      ],
      s.seat,
      M.velvet,
      10,
    )
  }
  for (const d of [-1, 1]) {
    m.box([d * 1.184, 0.495, z - 0.479], [0.141, 0.491, 0.626], s.seat, M.velvet)
    m.oval([d * 0.984, 0.58, z - 0.512], [0.191, 0.183, 0.11], linen, M.velvet, 10, 7, [0.22, d * 0.23, 0.32])
    for (let i = 0; i < 2; i++)
      m.cylinder([d * 1.114, 0.09, z - 0.231 - i * 0.465], 0.021, 0.18, s.brass, M.gold, 8)
  }
  return m
}

function room(s, design) {
  const m = new Mesh(),
    b = s.brass
  m.box([0, 3.15, 0.35], [7.62, 0.08, 4.05], s.cabinet, M.cove)
  const marble = design.floor === 1 || design.floor === 2
  const floor = flooring[design.floor][1]
  m.box([0, -0.032, 0.35], [7.6, 0.058, 4.16], dark(floor, 0.45), M.floor)
  const columns = marble ? 10 : 40
  const w = 7.6 / columns
  const rnd = random(95)
  for (let j = 0; j < columns; j++) {
    const x = -3.8 + (j + 0.5) * w
    const n = marble ? 5 : 3
    for (let k = 0; k < n; k++) {
      m.box(
        [x, -0.009, -1.67 + ((k + 0.5) * 4) / n],
        [w - 0.001, 0.018, 4 / n - 0.002],
        dark(floor, 0.83 + 0.23 * rnd()),
        M.floor,
      )
    }
  }
  for (const d of [-1, 1]) {
    m.box([d * 2.602, 1.57, -1.6], [2.444, 3.16, 0.065], s.wall, M.wall)
    m.box([d * 3.79, 1.57, 0.37], [0.043, 3.16, 3.95], s.panel, M.wall)
    for (const y of [0.128, 2.78, 2.857]) {
      m.box([3.751 * d, y, 0.35], [0.035, 0.019, 3.96], b, M.gold)
      m.box([d * 2.49, y, -1.55], [2.62, 0.018, 0.018], b, M.gold)
    }
    m.box([d * 1.63, 3.065, 0.37], [0.027, 0.03, 3.82], s.light, M.lit)
    arch(m, d * 2.38, -1.517, 0.54, 0.153, 1.867, b, M.gold, 0.027)
    arch(m, d * 2.38, -1.52, 0.51, 0.153, 1.867, s.light, M.lit, 0.011)
    pane(m, d * 2.38, -1.545, 0.5, 0.17, 1.867, b)
    if (design.stations > (d < 0 ? 1 : 2)) {
      m.join(salonChair(s, design.chair), [2.38 * d, 1.34, -0.56], [0, -0.21 * d, 0])
      m.box([2.38 * d, 0.827, -1.36], [1.23, 0.092, 0.42], s.stone, M.marble)
      collection(m, 2.38 * d, 0.874, -1.304, 7, s, design.products, false)
    } else {
      m.join(washStation(s), [2.38 * d, 0, -1.07])
      m.join(salonChair(s, design.chair), [2.38 * d, 1.22, -0.46])
    }
    if (design.stations > (d < 0 ? 3 : 4))
      m.join(salonChair(s, design.chair), [3.02 * d, 1.27, 0.93], [0, -d * 1.17, 0])
    plant(m, d * 3.23, 0, -1.03, 1.19, s, true)
    const x = 3.602 * d
    m.box([x, 1.33, 0.48], [0.27, 2.159, 1.86], s.cabinet, M.wood)
    for (let i = 0; i < 5; i++) {
      const y = 0.386 + i * 0.382
      m.box([x - d * 0.116, y, 0.48], [0.264, 0.032, 1.86], s.wood, M.wood)
      m.box([x - d * 0.247, y, 0.48], [0.021, 0.007, 1.86], s.brass, M.gold)
      const products = new Mesh()
      collection(products, 0, 0.016, 0, 7 + design.products, s, 9 + i, false)
      m.join(products, [x - d * 0.173, y, 0.397], [0, -d * 1.57, 0])
    }
  }
  for (const radius of [0.704, 0.731, 1.08]) {
    m.loop(
      [0, 2.87, -0.41],
      radius,
      radius,
      0.016,
      radius === 0.704 ? s.light : b,
      radius === 0.704 ? M.lit : M.gold,
      [PI / 2, 0, 0],
      48,
    )
  }
  for (const x of [-1.92, 1.92])
    for (const z of [0.48, -0.8]) {
      m.cylinder([x, 2.777, z], 0.006, 0.743, b, M.gold, 7)
      m.oval([x, 2.426, z], [0.119, 0.119, 0.119], s.light, M.lamp, 14, 9)
      m.cylinder([x, 2.553, z], 0.034, 0.05, b, M.gold, 10)
    }
  // Floor collar stays in place as the seat rises.
  return m
}

function tray(s) {
  const m = new Mesh(),
    x = -0.59,
    z = -0.321
  for (const y of [0.183, 0.586, 0.907]) {
    m.box([x, y, z], [0.331, 0.031, 0.43], s.cabinet, M.wood)
    m.box([x, y + 0.014, z], [0.335, 0.005, 0.436], s.brass, M.gold)
  }
  for (const dir of [-1, 1])
    for (const end of [-1, 1]) {
      const p = [x + dir * 0.15, 0.555, z + end * 0.206]
      m.cylinder(p, 0.009, 0.829, s.brass, M.gold, 8)
      m.cylinder([p[0], 0.085, p[2]], 0.042, 0.027, iron, M.rubber, 9, [PI / 2, 0, 0])
    }
  collection(m, x, 0.926, z - 0.1, 3, s, 0)
  m.turn(
    [x - 0.02, 0.927, z + 0.069],
    [
      [0.042, 0],
      [0.081, 0.061],
      [0.082, 0.074],
      [0.078, 0.074],
      [0.073, 0.062],
      [0.037, 0.009],
      [0.001, 0.009],
    ],
    porcelain,
    M.ceramic,
    16,
  )
  m.cylinder([x - 0.02, 0.972, z + 0.069], 0.068, 0.003, s.seat, M.water, 16)
  m.box([x + 0.034, 1.039, z + 0.078], [0.013, 0.18, 0.014], s.brass, M.gold, [0, 0, -0.501])
  for (let i = 0; i < 4; i++)
    m.box([x, 0.625 + i * 0.05, z], [0.273, 0.047, 0.244], i % 2 ? linen : porcelain, M.velvet)
  return m
}

function reflected(m) {
  const r = new Mesh()
  for (let i = 0; i < m.p.length; i += 8) {
    r.vertex(
      [m.p[i], m.p[i + 1], 2 * mirrorZ - m.p[i + 2]],
      [m.p[i + 3], m.p[i + 4], -m.p[i + 5]],
      m.p[i + 6],
      m.p[i + 7],
    )
  }
  r.index = m.index.slice()
  return r
}

export function buildStudio(config = {}) {
  const design = { ...defaultDesign, ...config }
  const s = interiors[design.theme]
  const set = mainWall(s)
  const front = waitingRoom(s, design)
  const back = reflected(front)
  back.box([0, -0.021, -3.49], [7.64, 0.042, 3.87], flooring[design.floor][1], M.floor)
  back.box([0, 3.13, -3.5], [7.64, 0.05, 3.96], s.cabinet, M.cove)
  for (const d of [-1, 1]) back.box([d * 3.78, 1.55, -3.5], [0.05, 3.16, 3.9], s.wall, M.wall)
  const main = room(s, design).join(front)
  return {
    room: main.finish(),
    wall: set.wall.finish(),
    chair: salonChair(s, design.chair).finish(),
    tray: tray(s).finish(),
    cover: set.cover.finish(),
    backdrop: back.finish(),
  }
}

export function installStudio(engine, design = {}) {
  const all = buildStudio(design)
  for (const [slot, mesh] of Object.entries(all))
    engine.mesh({ room: 0, wall: 18, chair: 1, tray: 17, cover: 11, backdrop: 19 }[slot], mesh)
  engine.controls[13] = lighting[design.light || 0][1]
}
