import {
  Mesh,
  M,
  PI,
  TAU,
  add,
  blend,
  clamp,
  cross,
  curve,
  dark,
  mul,
  pack,
  random,
  rot,
  sub,
  unit,
} from './mesh.js'
import { cape, portrait } from './client.js'

const wine = 0x38182a,
  gold = 0xd9ac70,
  shoe = 0x1c1218

// Copy a finished mesh into a room figure, posed and with its own materials.
function place(into, model, at = [0, 0, 0], angles = null, material = null) {
  const first = into.p.length / 8
  const v = model.vertices
  for (let i = 0; i < v.length; i += 8) {
    const kind = material ? material(i / 8, v[i + 7]) : v[i + 7]
    into.vertex(
      add(at, rot([v[i], v[i + 1], v[i + 2]], angles)),
      rot([v[i + 3], v[i + 4], v[i + 5]], angles),
      v[i + 6],
      kind,
    )
  }
  for (const i of model.indices) into.index.push(i + first)
}

// A person across the room needs no live morphs. Blink and smile are baked in
// once, and only the jaw stays free, packed next to the material number.
function bust(heads, who, { blink = 0, smile = 0, hair = null, lips = null } = {}) {
  const [face, eyes] = portrait(heads, who, 0)
  const v = face.vertices.slice()
  const skin = new Mesh()
  const unpack = (d, k) => (((d >> (k * 6)) & 63) - 32) * 0.00045
  for (let i = 0; i < v.length; i += 8) {
    const d = v[i + 7]
    v[i + 1] += unpack(d, 0) * blink + unpack(d, 3) * smile * 0.7
    v[i + 2] += unpack(d, 1) * blink
    v[i] += unpack(d, 2) * smile * 1.3
    // Under the hair the scalp takes its color, so no skin shows between locks.
    const [x, y, z] = [v[i], v[i + 1], v[i + 2]]
    const line = z > 0 ? 0.074 - 0.3 * Math.abs(x) : 0.02 + z * 0.9
    const cover = clamp((y - line) * 90 + 0.5)
    if (hair && cover > 0) v[i + 6] = blend(v[i + 6], dark(hair, 0.86), cover)
    if (lips && z > 0.076 && y < -0.053 && y > -0.0745 && Math.abs(x) < 0.023 - Math.abs(y + 0.063) * 1.3)
      v[i + 6] = blend(v[i + 6], lips, 0.34)
    // The inside of the lips and what lies behind them.
    if (lips && z > 0.06 && z < 0.0855 && y < -0.0595 && y > -0.0675 && Math.abs(x) < 0.02)
      v[i + 6] = 0x4a1c20
    v[i + 7] = 23 + (0.9 * ((face.detail?.[(i / 8) * 4 + 3] ?? 0) % 256)) / 255
  }
  place(skin, { vertices: v, indices: face.indices })
  if (blink < 0.9) place(skin, eyes)
  else {
    // Closed eyes need no eyeballs. Keep the earrings and brows.
    const e = eyes.vertices
    place(skin, eyes, [0, 0, 0], null)
    const from = skin.p.length - e.length
    for (let i = 0; i < e.length; i += 8) if (e[i + 7] === M.sclera) skin.p[from + i + 2] -= 0.02
  }
  return skin
}

// Freeze the live strand field into ribbons that lie on the head.
export function bakeHair(mesh, fibers, texels = 21) {
  const at = (j, i) => {
    const k = (i * texels + j) * 4
    return [fibers[k], fibers[k + 1], fibers[k + 2], fibers[k + 3]]
  }
  const tone = (c, k) => pack(c.slice(0, 3).map((x) => x * 170 * k))
  const steps = [0, 1, 2, 4, 6, 8, 10, 12, 14, 16]
  for (let i = 0; i < 384; i++) {
    if (at(0, i)[3] < 0.02) continue
    const width = at(1, i)[3] * 1.25
    const [root, mid, tip] = [at(17, i), at(18, i), at(19, i)]
    const seed = (i * 0.61803) % 1
    for (const lane of [-0.55, 0.55]) {
      const base = mesh.p.length / 8
      steps.forEach((j, n) => {
        const p = at(j, i).slice(0, 3)
        const a = at(Math.max(0, j - 1), i),
          b = at(Math.min(16, j + 1), i)
        const along = unit(sub(b.slice(0, 3), a.slice(0, 3)))
        const out = unit([p[0], Math.max(0, p[1]) * 0.8, p[2] + 0.009])
        const side = unit(cross(along, out))
        const color =
          n < 4
            ? tone(root, 0.8 + 0.3 * seed)
            : n < 7
              ? tone(mid, 0.85 + 0.3 * seed)
              : tone(tip, 0.8 + 0.3 * seed)
        const w = width * (n > 7 ? 0.7 : 1)
        const mid3 = add(p, add(mul(side, lane * width), mul(out, lane > 0 ? 0.0012 : 0)))
        for (const s of [-1, 1])
          mesh.vertex(
            add(mid3, mul(side, s * w * 0.62)),
            unit(add(out, mul(side, s * 0.45))),
            color,
            24 + seed * 0.9,
          )
        if (n) mesh.quad(base + n * 2 - 2, base + n * 2 - 1, base + n * 2 + 1, base + n * 2)
      })
    }
  }
}

function hand(m, at, out, skin) {
  // Fingers folded over each other read as hands from across a room.
  m.oval(at, [0.031, 0.021, 0.041], skin, 23, 12, 8, [0.5, out * 0.55, 0])
  for (let i = 0; i < 4; i++) {
    const y = at[1] + 0.012 - i * 0.0125
    m.tube(
      [
        [at[0] + out * 0.004, y, at[2] + 0.026],
        [at[0] - out * 0.024, y - 0.004, at[2] + 0.034 - i * 0.001],
        [at[0] - out * 0.048, y - 0.007, at[2] + 0.02],
      ],
      [0.0085, 0.0078, 0.0058],
      skin,
      23,
      7,
    )
  }
}

// Odette stands with her weight on one hip, hands folded, in a wine wrap dress.
export function odette(heads, fibers) {
  const who = { id: 90, face: 0, skin: 0, seed: 8, iris: 0x5a6b52, darkness: 0.9, brow: 0x5a5150 }
  const body = new Mesh(),
    skin = 0xb98370
  const dress = [
    [0.205, 0.37, 0.17, -0.004],
    [0.197, 0.56, 0.162, -0.002],
    [0.186, 0.74, 0.152, 0],
    [0.176, 0.88, 0.14, 0.002],
    [0.15, 0.97, 0.118, 0.002],
    [0.112, 1.06, 0.09, 0.004],
    [0.117, 1.14, 0.094, 0.009],
    [0.13, 1.215, 0.112, 0.021],
    [0.134, 1.28, 0.102, 0.015],
    [0.133, 1.34, 0.078, 0.002],
    [0.1, 1.388, 0.06, -0.006],
    [0.058, 1.42, 0.047, -0.008],
  ]
  body.turn(
    [0, 0, 0],
    dress.map(([rx, y, rz, z]) => [rx, y, rz, z]),
    (j, i, t) => dark(wine, 0.86 + (j < 5 ? 0.2 * Math.sin(t * 11 + j * 0.3) : 0.07 * Math.sin(t * 5 + j))),
    M.velvet,
    40,
  )
  body.loop([0, 1.06, 0.004], 0.114, 0.092, 0.007, gold, M.gold, [PI / 2, 0, 0], 32)
  for (const s of [-1, 1]) {
    body.tube(
      [
        [s * 0.072, 0.42, 0.012],
        [s * 0.07, 0.26, 0.002],
        [s * 0.066, 0.1, -0.022],
      ],
      [0.047, 0.043, 0.026],
      skin,
      23,
      12,
    )
    body.oval([s * 0.066, 0.048, 0.03], [0.036, 0.034, 0.088], shoe, M.leather, 14, 8, [0.32, 0, 0])
    body.cylinder([s * 0.066, 0.034, -0.04], 0.0085, 0.068, shoe, M.leather, 10)
    const shoulder = [s * 0.124, 1.342, -0.004],
      elbow = [s * 0.19, 1.112, -0.022],
      wrist = [s * 0.062, 1.022, 0.158]
    body.oval(shoulder, [0.045, 0.044, 0.046], wine, M.velvet, 14, 9)
    body.tube(
      curve(shoulder, [s * 0.176, 1.275, -0.02], [s * 0.192, 1.19, -0.034], elbow, 7),
      [0.044, 0.044, 0.042, 0.04, 0.038, 0.037, 0.037, 0.037],
      wine,
      M.velvet,
      14,
    )
    body.oval(elbow, [0.037, 0.037, 0.037], wine, M.velvet, 12, 8)
    body.tube(
      curve(elbow, [s * 0.164, 1.075, 0.05], [s * 0.12, 1.04, 0.12], wrist, 6),
      [0.037, 0.035, 0.033, 0.03, 0.027, 0.024, 0.021],
      wine,
      M.velvet,
      14,
    )
    body.loop(wrist, 0.023, 0.023, 0.003, gold, M.gold, [0.5, s * 0.9, 0], 16)
    hand(body, [s * 0.028, 1.006 + s * 0.008, 0.186], s, skin)
  }
  // A pendant on a fine chain, the one thing she never takes off.
  body.tube(
    curve([-0.05, 1.415, 0.02], [-0.03, 1.35, 0.105], [0.03, 1.35, 0.105], [0.05, 1.415, 0.02], 14),
    0.0014,
    gold,
    M.gold,
    5,
  )
  body.oval([0, 1.353, 0.089], [0.0095, 0.0125, 0.005], gold, M.gold, 12, 8)
  body.tube(
    [
      [0, 1.4, -0.012],
      [0, 1.47, -0.016],
      [0, 1.53, -0.018],
    ],
    [0.056, 0.047, 0.046],
    skin,
    23,
    18,
  )
  const head = bust(heads, who, { smile: 0.5, hair: 0x6d6a6c, lips: 0x8a2b3a })
  if (fibers) bakeHair(head, fibers)
  return { body: body.finish(), head: head.finish() }
}

// A guest with their eyes closed, wrapped in linen and in no hurry at all.
export function patron(heads) {
  const m = new Mesh()
  const linen = 0xa99e90
  place(m, cape(0x8f8375, 0xc69c67))
  const head = bust(
    heads,
    { id: 91, face: 1, skin: 1, seed: 12, darkness: 1.16, brow: 0x21191d },
    { blink: 1, smile: 0.8 },
  )
  place(m, head.finish(), [0, 0, 0], [-0.1, 0, 0.03])
  const rng = random(9)
  // A towel wound twice around and tucked in at the front.
  m.turn(
    [0, 0.03, -0.02],
    [
      [0.096, -0.034, 0.108, 0.004],
      [0.108, -0.018, 0.121, 0.002],
      [0.115, 0.018, 0.129, -0.002],
      [0.112, 0.058, 0.124, -0.012],
      [0.095, 0.096, 0.104, -0.026],
      [0.064, 0.124, 0.069, -0.042],
      [0.0001, 0.136, 0.0001, -0.05],
    ],
    (j, i, t) => dark(linen, 0.9 + 0.1 * Math.sin(t * 5 + j * 1.1) + 0.04 * rng()),
    M.velvet,
    36,
    [-0.2, 0, 0],
  )
  for (const s of [0, 1, 2, 3])
    m.tube(
      Array.from({ length: 13 }, (_, i) => {
        // Folds climb from one temple over the brow to the other side.
        const a = -0.35 + (i / 12) * 3.85
        const lift = s * 0.027 + 0.05 * (i / 12)
        const k = 1 - 1.15 * Math.max(0, lift - 0.05)
        return [Math.cos(a) * 0.111 * k, 0.016 + lift, -0.026 + Math.sin(a) * 0.124 * k]
      }),
      Array.from({ length: 13 }, (_, i) => 0.004 + 0.0085 * Math.sin((i / 12) * PI)),
      dark(linen, 0.99 - s * 0.035),
      M.velvet,
      8,
    )
  m.oval([0.012, 0.062, 0.098], [0.024, 0.019, 0.017], dark(linen, 1.04), M.velvet, 14, 9, [0.3, 0, 0.5])
  return m.finish()
}
