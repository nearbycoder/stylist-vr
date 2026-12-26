import {
  Mesh,
  sub,
  cross,
  unit,
  M,
  PI,
  TAU,
  cos,
  sin,
  random,
  add,
  mix,
  curve,
  dark,
  blend,
  rot,
  clamp,
} from './mesh.js'

const gold = 0xe6b372,
  rose = 0xb9795d,
  chrome = 0xd4d1cb,
  wine = 0x67243b,
  charcoal = 0x261924,
  black = 0x17141b,
  pale = 0xe6c7a7,
  ceramic = 0xe7d8c9
const horizontal = [0, 0, -PI / 2],
  up = [PI / 2, 0, 0]

function shears(body, joint, thin) {
  for (const [m, side] of [
    [body, 1],
    [joint, -1],
  ]) {
    const height = side * 0.008
    const z = side * 0.0013
    const start = [-0.062, 0, z],
      base = [0.006, 0.0001, z],
      tip = [-0.059, height * 0.18, z + 0.0005],
      edge = [0.01, height, z + 0.001]
    if (thin && side < 0) {
      m.box([-0.024, -0.006, z], [0.056, 0.003, 0.0025], chrome, M.silver)
      for (let i = 0; i < 22; i++) {
        m.box([-0.052 + i * 0.00255, -0.0032, z], [0.00136, 0.0065, 0.0021], chrome, M.silver)
      }
    } else {
      m.face([start, base, edge, tip], chrome, M.silver, [0, 0, 1])
      m.face([tip, edge, add(base, [0, 0, 0.0028]), add(start, [0, 0, 0.0003])], 0x9ea0a8, M.silver, [
        0,
        side * 0.46,
        0.888,
      ])
      m.tube([start, base], 0.00053, 0xf2dfcb, M.silver, 5)
    }
    m.tube(
      curve(
        [0, 0.003 * side, z],
        [0.014, 0.001 * side, z],
        [0.03, -0.003 * side, z],
        [0.041, -0.011 * side, z],
        7,
      ),
      [0.005, 0.005, 0.0046, 0.004, 0.0037, 0.0036, 0.0032, 0.0025],
      gold,
      M.gold,
    )
    const at = [side === 1 ? 0.051 : 0.055, -0.013 * side, z]
    m.loop(at, 0.014, 0.0104, 0.00222, gold, M.gold, [0, 0, -side * 0.31], 24)
    m.loop(at, 0.0119, 0.0086, 0.00138, wine, M.rubber, [0, 0, -side * 0.31], 24)
    if (side === -1)
      m.tube(
        curve([0.065, 0.018, z], [0.075, 0.019, z], [0.072, 0.023, z], [0.08, 0.023, z], 6),
        0.00192,
        gold,
        M.gold,
        6,
      )
  }
  body.cylinder([0, 0.001, 0.001], 0.00575, 0.01, gold, M.gold, 15, up)
  body.cylinder([0, 0.001, 0.0062], 0.0037, 0.001, black, M.gold, 13, up)
  body.box([0, 0.001, 0.007], [0.004, 0.0006, 0.0009], gold, M.gold)
}

function handle(m, from, to, r, color = wine) {
  m.cylinder([(from + to) / 2, 0, 0], r, to - from, color, M.leather, 16, horizontal, 0.22)
  for (const x of [from + 0.004, to - 0.006])
    m.cylinder([x, 0, 0], r * 1.022, 0.0026, gold, M.gold, 16, horizontal)
  m.box([to - 0.03, 0, r], [0.013, 0.0014, 0.0008], gold, M.gold)
}

function trimmer(m, j, slim, length) {
  const w = slim ? 0.014 : 0.022
  m.turn(
    [0, 0, 0],
    [
      [w * 0.84, -0.042, 0.01],
      [w, -0.032, 0.016],
      [w * 0.91, -0.002, 0.015],
      [w * 0.69, 0.039, 0.014],
      [w * 0.74, 0.091, 0.013],
      [w * 0.62, 0.1, 0.012],
      [0.002, 0.103, 0.002],
    ],
    slim ? charcoal : wine,
    M.leather,
    18,
    horizontal,
  )
  m.box([-0.039, 0.002, 0], [0.02, w * 2.04, 0.015], gold, M.gold)
  for (let i = 0; i < 21; i++) {
    m.box([-0.051, -w + i * w * 0.1, -0.004], [0.013, w * 0.059, 0.004], chrome, M.silver)
    j.box([-0.052, -w + i * w * 0.1, 0], [0.008, w * 0.049, 0.003], chrome, M.silver)
  }
  m.box([0.034, 0, 0.014], [0.103, 0.009, 0.002], gold, M.gold)
  m.box([-0.001, 0, 0.016], [0.023, 0.014, 0.005], black, M.rubber)
  m.box([0.005, 0, 0.019], [0.01, 0.007, 0.003], gold, M.gold)
  m.box([0.021, 0, 0.016], [0.005, 0.003, 0.003], 0x75a795, M.lit)
  for (let i = 0; i < 5; i++) m.box([0.053 + i * 0.006, 0, 0.015], [0.001, 0.014, 0.002], black, M.rubber)
  if (!slim && length > 0.001) {
    const len = Math.min(0.023, 0.004 + length * 0.61)
    for (let i = 0; i < 8; i++)
      m.box(
        [-0.045 - len * 0.12, -w + i * w * 0.282, -0.0085],
        [0.016 + len, 0.0035, 0.0031],
        charcoal,
        M.rubber,
        [0, 0.21, 0],
      )
    m.box([-0.035, 0, -0.01], [0.005, w * 2.1, 0.006], charcoal, M.rubber)
  }
}

function bristles(m, kind, color) {
  const brush = kind === 5 || kind === 20
  const tint = kind === 17 || kind === 18
  if (tint) {
    handle(m, -0.027, 0.107, 0.006, kind === 18 ? pale : wine)
    m.box([-0.023, 0, 0], [0.015, 0.043, 0.005], gold, M.gold)
    for (let i = 0; i < 30; i++) {
      const width = (i - 15) * 0.00136
      m.tube(
        [
          [-0.028, width, 0],
          [-0.044, width * 1.02, 0],
          [-0.054 - 0.0012 * sin(i), width * 1.05, 0.0015],
        ],
        0.00132,
        (n) => (n < 1 ? charcoal : color),
        M.rubber,
        5,
      )
    }
    if (kind === 18)
      m.box([-0.045, 0.012, -0.006], [0.032, 0.062, 0.0003], chrome, M.silver, [0.1, 0, -0.091])
  } else if (brush) {
    handle(m, -0.01, 0.108, 0.011, charcoal)
    m.oval([-0.031, 0, 0], [0.053, 0.026, 0.008], gold, M.gold, 16, 9)
    m.oval([-0.031, 0, -0.0026], [0.051, 0.025, 0.009], wine, M.leather, 20, 9)
    m.oval([-0.031, 0, 0.006], [0.036, 0.017, 0.004], wine, M.leather, 16, 8)
    for (let y = -3; y <= 3; y++)
      for (let i = -6; i <= 6; i++) {
        if ((i * i) / 45 + (y * y) / 12 > 1) continue
        const x = -0.031 + i * 0.0068
        m.tube(
          [
            [x, 0.0055 * y, -0.006],
            [x + i * 0.00074, 0.0063 * y, -0.024],
          ],
          [0.0011, 0.00065],
          black,
          M.rubber,
          4,
        )
        m.oval([x + i * 0.00074, 0.0063 * y, -0.024], [0.00126, 0.00135, 0.00146], rose, M.gold, 5, 3)
      }
  } else {
    const braid = kind === 10
    handle(m, 0.006, 0.094, 0.0065, braid ? rose : charcoal)
    m.box([-0.037, -0.006, 0], [0.101, 0.0071, 0.005], braid ? rose : gold, M.gold, [0, 0, 0.11])
    for (let i = 0; i < 33; i++) {
      const x = -0.086 + i * 0.003
      const height = i < 16 ? 0.028 : 0.023
      m.tube(
        [
          [x, -0.007 + x * 0.11, 0],
          [x - 0.002, height + x * 0.11, 0],
        ],
        [0.00126, 0.00046],
        braid ? rose : charcoal,
        M.rubber,
        5,
      )
    }
    if (braid)
      for (let j = 0; j < 3; j++)
        m.loop([0.051 + j * 0.003, 0, 0], 0.01, 0.01, 0.0013, 0xebad9c, M.velvet, [0, PI / 2, 0], 14)
  }
}

function dryer(m, j, diffuse) {
  m.turn(
    [0, 0, 0],
    [
      [0.022, -0.046],
      [0.024, -0.038],
      [0.026, -0.014],
      [0.044, 0.007],
      [0.044, 0.089],
      [0.04, 0.107],
      [0.033, 0.116],
      [0.017, 0.118],
      [0.017, 0.004],
    ],
    wine,
    M.ceramic,
    27,
    horizontal,
  )
  m.cylinder([0.111, 0, 0], 0.038, 0.01, black, M.rubber, 24, horizontal)
  for (let k = 0; k < 5; k++)
    m.loop([0.117, 0, 0], 0.01 + k * 0.006, 0.01 + k * 0.006, 0.0011, gold, M.gold, [0, PI / 2, 0], 16)
  m.cylinder([0.064, -0.084, 0], 0.017, 0.13, charcoal, M.leather, 15, [0, 0, 0.19])
  m.cylinder([0.074, -0.145, 0], 0.0172, 0.008, gold, M.gold, 14, [0, 0, 0.19])
  for (const x of [0.019, 0.092]) m.cylinder([x, 0, 0], 0.0448, 0.004, gold, M.gold, 24, horizontal)
  j.box([0.042, -0.069, 0], [0.013, 0.022, 0.017], rose, M.gold, [0, 0, 0.19])
  if (diffuse) {
    m.turn(
      [0, 0, 0],
      [
        [0.055, -0.06],
        [0.058, -0.054],
        [0.046, -0.036],
        [0.022, -0.02],
      ],
      charcoal,
      M.rubber,
      20,
      horizontal,
    )
    for (let k = 0; k < 16; k++)
      m.cylinder(
        [-0.061, 0.041 * sin((TAU * k) / 16), 0.041 * cos((TAU * k) / 16)],
        0.003,
        0.024,
        black,
        M.rubber,
        7,
        horizontal,
      )
  } else
    m.turn(
      [0, 0, 0],
      [
        [0.037, -0.066, 0.009],
        [0.037, -0.057, 0.012],
        [0.024, -0.043, 0.024],
      ],
      black,
      M.rubber,
      14,
      horizontal,
    )
}

function iron(m, j, curl) {
  handle(m, 0.004, 0.113, 0.013)
  m.box([0.028, 0, 0.012], [0.029, 0.013, 0.004], black, M.rubber)
  for (let i = 0; i < 3; i++)
    m.oval([0.022 + i * 0.006, 0, 0.015], [0.001, 0.001, 0.001], 0xc9745a, M.lit, 7, 4)
  if (curl) {
    m.cylinder([-0.046, 0, 0], 0.013, 0.107, gold, M.gold, 20, horizontal)
    m.cylinder([-0.104, 0, 0], 0.011, 0.013, charcoal, M.rubber, 14, horizontal)
    j.box([-0.044, -0.013, 0], [0.088, 0.003, 0.018], rose, M.gold)
    j.tube(
      [
        [0.034, -0.024, 0],
        [0, -0.008, 0],
        [-0.012, -0.013, 0],
      ],
      0.004,
      black,
      M.rubber,
      6,
    )
  } else
    for (const d of [1, -1]) {
      const a = d === 1 ? m : j
      a.box([-0.034, d * 0.01, 0], [0.114, 0.013, 0.027], wine, M.leather)
      a.box([-0.049, d * 0.0037, 0], [0.075, 0.006, 0.024], gold, M.gold)
      a.box([-0.029, d * 0.0168, 0], [0.095, 0.001, 0.016], charcoal, M.ceramic)
    }
  m.cylinder([0, 0, 0], 0.009, 0.033, gold, M.gold, 14, up)
}

function wash(m, j, id) {
  if (id === 15) {
    m.cylinder([-0.044, 0, 0], 0.034, 0.026, chrome, M.silver, 24, up)
    m.cylinder([-0.044, 0, -0.014], 0.031, 0.004, black, M.rubber, 24, up)
    for (let i = 0; i < 16; i++)
      m.oval(
        [-0.044 + 0.022 * sin((TAU * i) / 16), 0.022 * cos((TAU * i) / 16), -0.017],
        [0.0016, 0.0016, 0.0016],
        chrome,
        M.silver,
        5,
        4,
      )
    handle(m, -0.018, 0.101, 0.013, charcoal)
    m.tube(
      curve([0.101, 0, 0], [0.151, 0, 0], [0.16, -0.07, 0], [0.19, -0.136, -0.056]),
      0.0045,
      black,
      M.rubber,
    )
    j.box([0.041, 0, 0.014], [0.023, 0.01, 0.01], gold, M.gold)
    return
  }
  const spray = id === 12
  const c = { 12: 0x995447, 13: 0x6e2c44, 14: 0xe7cb9d, 16: 0x3d4237 }[id]
  const at = [0.014, -0.016, 0]
  m.turn(
    at,
    [
      [0, -0.126],
      [0.03, -0.126],
      [0.034, -0.119],
      [0.034, -0.031],
      [0.025, -0.018],
      [0.012, -0.015],
      [0.012, 0],
    ],
    c,
    M.ceramic,
    16,
  )
  m.cylinder([0.014, -0.083, 0], 0.0345, 0.048, dark(c, 0.85), M.leather, 16)
  for (const y of [-0.103, -0.064]) m.cylinder([0.014, y, 0], 0.0346, 0.0025, gold, M.gold, 16)
  m.box([0.014, -0.077, 0.035], [0.024, 0.002, 0.0012], gold, M.gold)
  m.box([0.014, -0.085, 0.035], [0.014, 0.001, 0.0012], gold, M.gold)
  m.cylinder([0.014, -0.019, 0], 0.015, 0.016, gold, M.gold, 16)
  m.cylinder([0.014, -0.006, 0], 0.006, 0.019, black, M.rubber, 12)
  if (spray) {
    m.box([-0.006, 0.004, 0], [0.076, 0.021, 0.023], charcoal, M.leather)
    m.cylinder([-0.048, 0.004, 0], 0.01, 0.014, gold, M.gold, 14, horizontal)
    j.tube(
      [
        [-0.011, 0.003, 0],
        [-0.016, -0.019, 0],
        [-0.029, -0.035, 0],
      ],
      0.004,
      gold,
      M.gold,
    )
  } else {
    j.box([-0.006, 0.005, 0], [0.065, 0.009, 0.014], gold, M.gold)
    j.box([-0.036, 0, 0], [0.011, 0.014, 0.014], gold, M.gold)
  }
}

export function equipment({ tool: id, color = 0xb35b32, length = 0 }) {
  const m = new Mesh(),
    j = new Mesh()
  if (id <= 1) shears(m, j, id === 1)
  else if (id === 2 || id === 21) trimmer(m, j, id === 21, length)
  else if (id === 3) {
    m.box([0.041, -0.016, 0], [0.112, 0.015, 0.009], wine, M.leather, [0, 0, -0.39])
    m.box([-0.019, 0.004, 0], [0.079, 0.009, 0.004], gold, M.gold, [0, 0, 0.09])
    m.box([-0.038, 0.012, 0], [0.064, 0.016, 0.002], chrome, M.silver, [0, 0, 0.09])
    m.cylinder([0.002, 0.002, 0], 0.005, 0.012, gold, M.gold, 14, up)
  } else if ([4, 5, 10, 17, 18, 20].includes(id)) bristles(m, id, color)
  else if (id === 6 || id === 7) dryer(m, j, id === 7)
  else if (id === 8 || id === 9) iron(m, j, id === 8)
  else if ([12, 13, 14, 15, 16].includes(id)) wash(m, j, id)
  else if (id === 19) {
    m.box([-0.015, 0, 0], [0.031, 0.064, 0.005], gold, M.gold)
    for (let i = 0; i < 17; i++) {
      const y = 0.0036 * (i - 8)
      m.tube(
        curve([0, y, 0], [0.03, y * 0.91, 0.01], [0.071, y * 0.74, -0.014], [0.128, y * 0.85, 0.013], 7),
        [0.003, 0.003, 0.003, 0.003, 0.002, 0.002, 0.001, 0.0002],
        dark(color, 0.72 + i * 0.032),
        M.leather,
        5,
      )
    }
  } else {
    for (const d of [1, -1]) {
      const a = d === 1 ? m : j
      a.tube(
        curve(
          [-0.064, 0.001 * d, 0],
          [-0.039, 0.001 * d, 0],
          [-0.008, 0.012 * d, 0],
          [0.037, 0.016 * d, 0],
          9,
        ),
        0.004,
        id === 22 ? gold : wine,
        M.gold,
        7,
      )
      for (let i = 0; i < 6; i++)
        a.box([-0.013 - i * 0.007, 0.003 * d, 0], [0.0016, 0.007, 0.006], gold, M.gold)
    }
    m.cylinder([0, 0, 0], 0.007, 0.015, gold, M.gold, 16, up)
  }
  return { body: m.finish(), joint: j.index.length ? j.finish() : null }
}

// Blood reuses this small set of instanced shapes. Per fragment color, spin,
// size, lifetime and response to a landing are all driven by a real stroke.
function fragments(engine) {
  const tuft = new Mesh(),
    drop = new Mesh(),
    lather = new Mesh(),
    air = new Mesh()
  const rng = random(3871)
  for (let j = 0; j < 13; j++) {
    const s = (rng() - 0.5) * 0.0062
    const length = 0.028 + rng() * 0.011
    const points = curve(
      [s, length * 0.51, 0],
      [s + 0.0045 * (rng() - 0.3), length * 0.16, 0.005 * rng()],
      [s - 0.005 * rng(), -length * 0.22, 0.004 * (rng() - 0.4)],
      [s * 0.4 + 0.002, -length * 0.52, -0.001],
      5,
    )
    const r = 0.00013 + rng() * 0.00013
    tuft.tube(
      points,
      [r * 0.68, r, r, r * 0.8, r * 0.52, r * 0.17],
      dark(0xffffff, 0.55 + 0.3 * rng()),
      M.rubber,
      3,
    )
  }
  drop.oval([0, 0, 0], [0.0018, 0.0034, 0.0018], 0xffffff, M.water, 7, 5)
  drop.oval([0.00065, 0.0012, 0.0012], [0.00042, 0.00082, 0.00037], 0xffffff, M.lit, 5, 3)
  for (const [x, y, z, r] of [
    [0, 0, 0, 0.0041],
    [0.0028, 0.0021, 0.001, 0.0022],
    [-0.0042, -0.0006, -0.001, 0.0013],
  ]) {
    lather.oval([x, y, z], [r, r, r], 0xebf4ff, M.water, 9, 6)
    lather.oval(
      [x - 0.32 * r, y + 0.43 * r, z + 0.72 * r],
      [0.22 * r, 0.14 * r, 0.15 * r],
      0xfffcf0,
      M.lit,
      5,
      3,
    )
  }
  for (const i of [-1, 1]) {
    air.tube(
      curve([0, -0.009, 0], [0.005 * i, 0.002, 0], [-0.006 * i, 0.006, 0.001], [0.001, 0.018, 0.004], 5),
      [0.00004, 0.00018, 0.00026, 0.00018, 0.00013, 0.00003],
      0xc5b0a6,
      M.glass,
      3,
    )
  }
  for (const [slot, m] of [
    [22, tuft],
    [29, drop],
    [30, lather],
    [31, air],
  ])
    engine.mesh(slot, m.finish())
}

export { accessories } from '../../content/ornaments.js'

function coronet(m) {
  // Fit the comb above the fringe. Bend the wire work in head space
  // so both temples sit on the same band in profile.
  const arc = (a, y = 0) => {
    const base = 0.046 + 0.053 * cos(a),
      span = Math.sqrt(1 - (base / 0.131) ** 2)
    return [(0.096 * span + y * 0.09) * sin(a), base + y, (0.108 * span + y * 0.08) * cos(a) - 0.009]
  }
  const rim = Array.from({ length: 47 }, (_, i) => arc((i - 23) * 0.078))
  m.tube(rim, 0.002, gold, M.gold, 7)
  m.tube(
    rim.map((p) => add(p, [0, 0.006, 0])),
    0.0011,
    gold,
    M.gold,
    6,
  )
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.204,
      h = 0.017 + 0.027 * (1 - Math.abs(i) / 6) + (i % 2 === 0 ? 0.006 : 0)
    const stud = arc(a, h)
    for (const s of [-1, 1]) {
      const w = arc(a + s * 0.067, h * 0.55)
      m.tube(
        curve(arc(a + s * 0.102, 0.005), w, add(w, [0.002 * s, 0.005, 0]), stud, 7),
        0.0012,
        gold,
        M.gold,
        5,
      )
    }
    m.oval(stud, [0.0034, 0.0051, 0.0035], ceramic, M.ceramic, 9, 6)
    m.oval(
      arc(a, h * 0.41),
      [0.004, 0.006, 0.0035],
      i === 0 ? wine : 0xffe4d1,
      i === 0 ? M.glass : M.ceramic,
      9,
      6,
    )
    m.oval(arc(a, 0.003), [0.0021, 0.0021, 0.0021], ceramic, M.ceramic, 7, 5)
  }
}
function orbit(m) {
  for (const sign of [-1, 1]) {
    const point = (a, r = 0.05) => {
      const y = 0.059 + sin(a) * r * 0.74,
        z = 0.008 + cos(a) * r * 0.74
      const span = Math.sqrt(Math.max(0.045, 1 - (y / 0.133) ** 2 - ((z + 0.009) / 0.111) ** 2))
      return [sign * (0.098 * span + 0.002), y, z]
    }
    for (let j = 0; j < 2; j++) {
      const wire = Array.from({ length: 32 }, (_, i) => point(0.18 + (5.33 * i) / 31, 0.05 + j * 0.006))
      m.tube(wire, j ? 0.001 : 0.002, chrome, M.silver, 8)
    }
    for (const [a, r] of [
      [0.18, 0.005],
      [1.5, 0.007],
      [3.0, 0.004],
      [5.51, 0.005],
    ]) {
      const c = point(a, 0.053)
      m.oval(c, [r, r, r], chrome, M.silver, 10, 7)
    }
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5 + 0.3
      m.tube(
        [point(0, 0), point(a, 0.021), point(a + TAU / 10, 0.007), point(a + TAU / 5, 0.021)],
        0.00155,
        chrome,
        M.silver,
        6,
      )
    }
    m.oval(point(0, 0), [0.005, 0.005, 0.005], 0x92b5d0, M.ceramic, 10, 7)
    m.tube([add(point(0, 0), [-sign * 0.024, 0, 0]), point(0, 0), point(3.2)], 0.0018, chrome, M.silver, 6)
  }
}
// The parted crown sits lower than the two fans of hair at the temples.
// Seat the comb just ahead of a bun. The veil shares this exact seam.
const pearlBand = (a) => {
  const h = sin(a)
  return [0.097 * cos(a), 0.014 + (0.118 - 0.012 * h ** 6) * h, -0.008 + 0.014 * h]
}

function veil() {
  // The veil has its own blended Blood XR entity. One pleated grid and
  // a satin scallop replace thousands of individual thread crossings.
  const m = new Mesh()
  const panel = (u, t) => {
    const anchor = pearlBand(PI * (0.5 - u * 0.19))
    const gather = 1 - (1 - t) ** 7
    const ripple = sin(27 * u + 0.65 * t) * 0.006 + cos(11 * u - 0.3 * t) * 0.007
    return [
      u * (0.056 + 0.083 * gather + 0.089 * t),
      anchor[1] -
        0.029 * gather +
        0.022 * sin(Math.min(1, 4.2 * t) * PI) -
        (0.527 - 0.033 * u * u + 0.023 * cos(4.5 * u) + 0.006 * sin(39 * u)) * t * t,
      anchor[2] - gather * (0.196 - 0.076 * u * u + 0.037 * t + ripple),
    ]
  }
  const rows = 24,
    cols = 66
  for (let n = 0; n <= rows; n++)
    for (let j = 0; j <= cols; j++) {
      const u = (j * 2) / cols - 1,
        t = n / rows
      const normal = unit(
        cross(sub(panel(u + 0.001, t), panel(u - 0.001, t)), sub(panel(u, t + 0.001), panel(u, t - 0.001))),
      )
      const i = m.vertex(panel(u, t), normal, 0xe6dccf, M.tulle)
      if (j && n) m.quad(i - cols - 2, i - cols - 1, i, i - 1)
    }
  for (const sign of [-1, 1]) {
    m.tube(
      Array.from({ length: 34 }, (_, i) => panel(sign, i / 33)),
      0.0015,
      ceramic,
      M.satin,
      6,
    )
    for (let i = 0; i < 14; i++)
      m.oval(panel(sign, (i + 0.4) / 14), [0.0026, 0.0026, 0.0026], ceramic, M.satin, 7, 5)
  }
  for (let j = 0; j < 2; j++)
    m.tube(
      Array.from({ length: 90 }, (_, i) => panel(i / 44.5 - 1, 1 - j * 0.006)),
      0.0014,
      ceramic,
      M.satin,
      5,
    )
  return m.finish()
}

// The ends of each stem hug a meridian just above the ear.
// Two alternating ranks of leaves have a second wire for their midribs.
function laurel(m) {
  for (const d of [-1, 1]) {
    const arc = (a) => [d * 0.096 * cos(a), 0.013 + 0.116 * sin(a), -0.012 + 0.047 * sin(a)]
    m.tube(
      Array.from({ length: 26 }, (_, j) => arc(0.06 + j * 0.0505)),
      0.00155,
      gold,
      M.gold,
      6,
    )
    for (let i = 0; i < 12; i++) {
      const a = 0.105 + i * 0.108
      const width = 0.0057 + 0.0023 * sin(a * 2.1)
      const p = arc(a)
      const tilt = 0.59 * (i % 2 === 0 ? 1 : -1)
      const tip = add(arc(a + 0.16), [
        0.004 * cos(a) * d,
        0.005 * sin(a) * (i % 2 === 0 ? 1.7 : -0.4),
        tilt * 0.02,
      ])
      const pos = mix(p, tip, 0.5)
      const matrix = [tilt, 0.81 * d, d * a]
      m.oval(pos, [0.0023, 0.0134, width], i % 3 === 2 ? rose : gold, M.gold, 8, 6, matrix)
      const crest = add(pos, [0.0029 * cos(a) * d, 0.003 * sin(a), 0.0014])
      m.tube([p, crest, tip], 0.0006, 0xffcd80, M.gold, 5)
      if (i % 3 === 0) m.oval(crest, [0.0032, 0.0032, 0.0032], ceramic, M.ceramic, 8, 5)
    }
  }
}
function nocturne(m) {
  m.tube(
    Array.from({ length: 41 }, (_, i) => pearlBand((PI * i) / 40)),
    0.0022,
    gold,
    M.gold,
    6,
  )
  const ink = 0x202238
  for (let i = -6; i <= 6; i++) {
    const a = PI * 0.5 + i * 0.122
    const foot = pearlBand(a)
    const h = 0.018 + 0.023 * (1 - Math.abs(i) / 6) + (i % 2 === 0 ? 0.009 : 0)
    const at = (x, y, z = 0) => add(foot, rot([x, y, z], [-0.24, 0, a - PI * 0.5]))
    const gem = i % 2 === 0 ? 0x4a7584 : 0x532a49
    m.face([at(0, 0), at(0.008, h * 0.78), at(0, h), at(-0.008, h * 0.78)], ink, M.velvet)
    for (const s of [-1, 1]) {
      m.tube([foot, at(0.008 * s, h * 0.78), at(0, h)], 0.0014, gold, M.gold, 6)
      m.tube(
        [at(0, 0.005, 0.001), at(0.005 * s, h * 0.75, 0.001), at(0, h - 0.005, 0.001)],
        0.00065,
        0xf2cb8f,
        M.gold,
        5,
      )
    }
    m.oval(at(0, h * 0.7, 0.002), [0.0034, 0.005, 0.0027], gem, M.ceramic, 7, 5, [-0.24, 0, a - PI * 0.5])
    m.oval(at(0, h, 0.002), [0.0018, 0.0018, 0.0018], ceramic, M.ceramic, 8, 5)
  }
}
export function ornament(id) {
  const m = new Mesh()
  if (id === 6) coronet(m)
  if (id === 7) orbit(m)
  if (id === 8) laurel(m)
  if (id === 9) nocturne(m)
  if (id === 1 || id === 4) {
    m.tube(
      Array.from({ length: 37 }, (_, i) => pearlBand((PI * i) / 36)),
      0.00175,
      gold,
      M.gold,
      6,
    )
    for (let i = 0; i < 23; i++) {
      const a = ((i + 0.5) / 23) * PI
      const r = (i % 2 ? 0.0036 : 0.0052) + 0.0015 * sin(a)
      m.oval(pearlBand(a), [r, r, r], ceramic, M.ceramic, 9, 7)
    }
  }
  if (id === 2) {
    const point = (s, h = 0) => {
      const y = 0.061 + s * 0.01 + h,
        z = 0.016 - 0.037 * s
      return [0.099 * Math.sqrt(1 - (y / 0.135) ** 2 - ((z + 0.009) / 0.109) ** 2), y, z]
    }
    for (const d of [-1, 1])
      m.tube(
        Array.from({ length: 15 }, (_, i) => point(i / 7 - 1, d * 0.0045)),
        0.0018,
        gold,
        M.gold,
        7,
      )
    m.tube(
      [
        add(point(-1), [-0.022, 0, 0]),
        ...Array.from({ length: 15 }, (_, i) => point(i / 7 - 1)),
        add(point(1), [-0.022, 0, 0]),
      ],
      0.0043,
      gold,
      M.gold,
      8,
    )
    for (let i = -2; i <= 2; i++)
      m.oval(add(point(i / 2.4), [0.004, 0, 0]), [0.0031, 0.0031, 0.0031], 0xf1e6d3, M.ceramic, 8, 6)
  }
  if (id === 3) {
    for (let i = 0; i < 5; i++) {
      const y = 0.048 + i * 0.015,
        z = -0.021 + 0.015 * i
      const at = [-0.097 * Math.sqrt(1 - (y / 0.137) ** 2 - ((z + 0.009) / 0.109) ** 2), y, z]
      for (let j = 0; j < 6; j++) {
        const a = (TAU * j) / 6 + i
        m.oval(
          add(at, [0.011 * cos(a), 0.011 * sin(a), 0.005]),
          [0.009, 0.015, 0.008],
          i % 2 ? 0xe9b0ab : 0xe7cb9d,
          M.velvet,
          9,
          6,
          [0, -0.35, a - PI * 0.5],
        )
      }
      m.oval(add(at, [-0.003, 0, 0.013]), [0.0059, 0.0059, 0.006], gold, M.gold, 10, 6)
    }
  }
  if (id === 5) {
    for (const d of [-1, 1]) {
      m.loop([0.031 * d, 0.012, -0.144], 0.034, 0.015, 0.006, wine, M.velvet, [0, 0, d * 0.32], 18)
      m.box([0.029 * d, -0.029, -0.149], [0.014, 0.119, 0.004], wine, M.velvet, [0.076, 0, d * 0.48])
    }
    m.oval([0, 0, -0.145], [0.014, 0.014, 0.014], rose, M.gold, 12, 7)
  }
  return m.finish()
}

// Instanced by Blood in every section with clipped or gathered hair.
function fasteners(engine) {
  const pin = new Mesh()
  for (const side of [-1, 1]) {
    pin.tube(
      curve(
        [-0.034, 0, 0],
        [-0.022, side * 0.007, side * 0.012],
        [0.024, side * 0.005, side * 0.012],
        [0.032, 0, side * 0.016],
        12,
      ),
      0.0026,
      side === 1 ? gold : wine,
      M.gold,
      7,
    )
    for (let i = 0; i < 7; i++) {
      pin.box([-0.028 + i * 0.005, 0.002 * side, 0.004 * side], [0.00165, 0.004, 0.006], rose, M.gold)
    }
  }
  pin.cylinder([0.013, 0, 0.007], 0.004, 0.014, gold, M.gold, 12, up)
  pin.cylinder([0.013, 0, 0.014], 0.002, 0.001, rose, M.gold, 12, up)
  pin.box([0.019, 0, 0.012], [0.026, 0.008, 0.003], wine, M.leather, [0, -0.19, 0])
  pin.box([0.02, 0, 0.014], [0.015, 0.001, 0.001], gold, M.gold, [0, -0.19, 0])
  const tie = new Mesh()
  tie.turn(
    [0, 0, 0],
    [
      [0.021, -0.007],
      [0.024, -0.007],
      [0.025, -0.006],
      [0.024, 0],
      [0.025, 0.006],
      [0.024, 0.007],
      [0.021, 0.007],
      [0.021, -0.007],
    ],
    wine,
    M.velvet,
    26,
  )
  for (const k of [-1, 1]) tie.loop([0, k * 0.006, 0], 0.0245, 0.0245, 0.00115, gold, M.gold, up, 24)
  tie.loop([0, 0, 0], 0.024, 0.024, 0.0005, chrome, M.silver, up, 24)
  engine.mesh(20, pin.finish())
  engine.mesh(21, tie.finish())
}

export function stationKit(engine) {
  fragments(engine)
  fasteners(engine)
  const point = new Mesh(),
    tracer = new Mesh()
  point.oval([0, 0, 0], [1, 1, 0.5], 0xffba62, M.lit, 9, 5)
  point.loop([0, 0, -0.04], 0.99, 0.99, 0.27, 0x4c2432, M.paint, null, 10)
  tracer.loop([0, 0, 0], 1, 1, 0.16, 0x331222, M.paint, null, 26)
  tracer.loop([0, 0, 0.17], 1, 1, 0.105, 0xf0a951, M.lit, null, 26)
  tracer.loop([0, 0, 0.14], 0.7, 0.7, 0.036, 0xffedc5, M.lit, null, 22)
  engine.mesh(44, point.finish())
  engine.mesh(45, tracer.finish())
  const marker = new Mesh(),
    beam = new Mesh(),
    tablet = new Mesh(),
    frame = new Mesh(),
    base = new Mesh(),
    basin = new Mesh()
  marker.loop([0, 0, 0], 1, 1, 0.018, gold, M.gold, null, 44)
  marker.oval([0, 0, 0], [0.042, 0.042, 0.042], gold, M.gold, 8, 5)
  beam.box([0, 0, -0.5], [0.00072, 0.00072, 1], gold, M.lit)
  // Canvas textures use a top-left origin in Blood XR.
  for (const [u, v] of [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ])
    tablet.vertex([(u - 0.5) * 0.36, (0.5 - v) * 0.48, 0], [0, 0, 1], u, v)
  tablet.quad(0, 1, 2, 3)
  frame.box([0, 0, -0.014], [0.381, 0.502, 0.022], gold, M.gold)
  frame.box([0, 0, -0.007], [0.377, 0.497, 0.012], charcoal, M.leather)
  frame.cylinder([0, -0.318, -0.015], 0.012, 0.14, gold, M.gold, 12)
  base.turn(
    [0, 0, 0],
    [
      [0.347, 0.001],
      [0.35, 0.037],
      [0.3, 0.063],
      [0.091, 0.084],
      [0.068, 0.093],
      [0.064, 0.37],
      [0.059, 1.005],
    ],
    chrome,
    M.silver,
    26,
  )
  base.turn(
    [0, 0, 0],
    [
      [0.09, 0.111],
      [0.09, 0.4],
      [0.076, 0.407],
    ],
    gold,
    M.gold,
    24,
  )
  const center = [0, -0.139, -0.209]
  basin.turn(
    center,
    [
      [0.091, -0.126, 0.117],
      [0.233, -0.069, 0.139],
      [0.253, -0.001, 0.145],
      [0.241, 0.027, 0.137],
      [0.223, 0.027, 0.132],
      [0.195, -0.037, 0.128],
      [0.081, -0.091, 0.082],
      [0.001, -0.094],
    ],
    ceramic,
    M.ceramic,
    26,
  )
  basin.cylinder([0, -0.23, -0.209], 0.026, 0.009, gold, M.gold, 13)
  basin.tube(
    [
      [-0.064, -0.109, -0.076],
      [0, -0.116, -0.067],
      [0.064, -0.109, -0.076],
    ],
    0.012,
    charcoal,
    M.rubber,
  )
  basin.tube(
    [
      [0, -0.109, -0.339],
      [0, 0.043, -0.339],
      [0, 0.062, -0.321],
      [0, 0.061, -0.253],
      [0, 0.048, -0.253],
    ],
    0.009,
    gold,
    M.gold,
    9,
  )
  for (const [index, model] of [
    [14, marker],
    [24, beam],
    [15, tablet],
    [16, frame],
    [23, base],
    [28, basin],
  ])
    engine.mesh(index, model.finish())
}

// The left hand has its own pair of slots, so both can carry something.
export function equip(engine, settings, slot = 12) {
  // The right hand, flat pointer and distance ray share one mesh slot.
  // The last menu selection may instead describe the left hand.
  const key = [settings.tool, settings.color, settings.length].join('/')
  engine.toolModels ??= {}
  if (engine.toolModels[slot]?.key !== key) {
    const { body, joint } = equipment(settings)
    engine.mesh(slot, body)
    if (joint) engine.mesh(slot + 1, joint)
    engine.toolModels[slot] = { key, joint: Boolean(joint) }
  }
  const { joint } = engine.toolModels[slot]
  if (slot === 12) {
    engine.controls[35] = 1
    engine.controls[41] = Number(joint)
  }
  return joint
}
export function decorate(engine, id) {
  if (id) engine.mesh(26, ornament(id))
  if (id === 4) engine.mesh(42, veil())
  engine.controls[37] = id
}
