// Everything around the chair that answers to a hand. These props replace the
// menus: a bell to call the next client, a camera, a card and a palette.
import { Mesh, M, PI, curve } from './mesh.js'
import { monogram } from './studio.js'
import { colors } from '../../content/catalog.js'

const gold = 0xdeae73,
  wine = 0x5a2338,
  charcoal = 0x231720,
  walnut = 0x6b3d2a

const sheet = (w, h) => {
  const m = new Mesh()
  for (const [u, v] of [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ])
    m.vertex([(u - 0.5) * w, (0.5 - v) * h, 0], [0, 0, 1], u, v)
  m.quad(0, 1, 2, 3)
  return m
}

export const potAt = (i) => [((i % 6) - 2.5) * 0.031 - 0.014, (1.5 - Math.floor(i / 6)) * 0.0305]

export function propKit(engine) {
  const shelf = new Mesh(),
    bell = new Mesh(),
    camera = new Mesh(),
    board = new Mesh(),
    slate = new Mesh(),
    palette = new Mesh(),
    ring = new Mesh(),
    arrow = new Mesh()

  // The open end has room for the radio.
  shelf.box([-0.062, -0.002, 0], [0.424, 0.014, 0.142], walnut, M.wood)
  shelf.box([-0.062, 0.0055, 0], [0.408, 0.002, 0.127], 0x32161f, M.velvet)
  for (const s of [-1, 1]) {
    shelf.box([-0.062, 0.004, s * 0.0715], [0.426, 0.006, 0.0035], gold, M.gold)
    shelf.box([s * 0.213 - 0.062, 0.004, 0], [0.0035, 0.006, 0.146], gold, M.gold)
  }
  shelf.cylinder([0, -0.33, -0.02], 0.011, 0.65, gold, M.gold, 12)
  shelf.cylinder([0, -0.014, -0.02], 0.03, 0.012, gold, M.gold, 16)

  bell.cylinder([0, 0.005, 0], 0.036, 0.009, walnut, M.wood, 26)
  bell.turn(
    [0, 0.01, 0],
    [
      [0.0325, 0.001],
      [0.034, 0.003],
      [0.0325, 0.006],
      [0.0295, 0.014],
      [0.022, 0.0225],
      [0.011, 0.0272],
      [0.0001, 0.0285],
    ],
    0xf0c983,
    M.gold,
    30,
  )
  bell.cylinder([0, 0.0415, 0], 0.0024, 0.009, gold, M.gold, 10)
  bell.oval([0, 0.0468, 0], [0.0062, 0.0036, 0.0062], 0xf4d6a4, M.gold, 14, 8)

  // The camera looks along -Z, away from the hand that holds it.
  camera.box([0, 0, 0], [0.112, 0.066, 0.036], charcoal, M.leather)
  camera.box([0, 0.036, 0], [0.108, 0.009, 0.032], gold, M.gold)
  camera.box([0, 0.0455, 0], [0.034, 0.013, 0.026], gold, M.gold)
  camera.cylinder([-0.036, 0.043, 0], 0.007, 0.007, 0xb44154, M.paint, 14)
  camera.turn(
    [0, -0.001, -0.017],
    [
      [0.027, 0],
      [0.0275, 0.014],
      [0.0255, 0.016],
      [0.0255, 0.029],
      [0.022, 0.031],
      [0.0205, 0.025],
      [0.0001, 0.022],
    ],
    (j) => (j >= 5 ? 0x33455c : j === 3 || j === 2 ? gold : 0x17121a),
    M.silver,
    26,
    [-PI / 2, 0, 0],
  )
  camera.box([0, 0.002, 0.0185], [0.072, 0.045, 0.002], 0x6a5b66, M.glass)
  camera.box([0.044, 0.002, 0.0185], [0.009, 0.03, 0.002], wine, M.leather)

  board.box([0, 0, -0.012], [0.524, 0.274, 0.02], gold, M.gold)
  board.box([0, 0, -0.007], [0.518, 0.268, 0.012], charcoal, M.leather)
  for (const s of [-1, 1])
    board.tube(
      curve([s * 0.2, 0.135, -0.012], [s * 0.2, 0.3, -0.02], [s * 0.2, 0.6, -0.1], [s * 0.2, 1.2, -0.16], 8),
      0.0022,
      gold,
      M.gold,
      6,
    )

  slate.box([0, 0, -0.0042], [0.126, 0.092, 0.006], gold, M.gold)
  slate.box([0, 0, -0.0022], [0.1225, 0.0885, 0.0036], charcoal, M.leather)
  slate.loop([0, 0, -0.056], 0.047, 0.036, 0.0055, wine, M.leather, [PI / 2, PI / 2, 0], 30)

  // A painter's palette with the salon's shades and a cup for rinsing.
  const face = []
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 2 * PI
    const bulge = 1 + 0.045 * Math.cos(2 * a) - 0.05 * Math.max(0, Math.cos(a + 1.9))
    const n = 0.62
    const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** n * 0.141 * bulge
    const y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** n * 0.083 * bulge
    face.push([x + 0.004, y])
  }
  for (const [z, normal] of [
    [-0.002, 1],
    [-0.0085, -1],
  ]) {
    const hub = palette.vertex([0.004, 0, z], [0, 0, normal], walnut, M.wood)
    const rim = face.map(([x, y]) => palette.vertex([x, y, z], [0, 0, normal], walnut, M.wood))
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % rim.length]
      if (normal > 0) palette.index.push(hub, a, b)
      else palette.index.push(hub, b, a)
    })
  }
  palette.tube(
    [...face, face[0], face[1]].map(([x, y]) => [x, y, -0.0052]),
    0.0036,
    gold,
    M.gold,
    7,
  )
  colors.forEach((color, i) => {
    const [x, y] = potAt(i)
    palette.cylinder([x, y, -0.0005], 0.0133, 0.005, 0xf0e2d6, M.ceramic, 18, [PI / 2, 0, 0])
    palette.oval([x, y, 0.0021], [0.0108, 0.0108, 0.0031], color[1] ?? color.hex ?? color, M.paint, 16, 8)
  })
  palette.turn(
    [0.112, 0, -0.002],
    [
      [0.0145, 0],
      [0.0178, 0.017],
      [0.0168, 0.0175],
      [0.0155, 0.012],
      [0.0001, 0.0118],
    ],
    (j) => (j >= 3 ? 0x9fc6d2 : 0xf4ebe2),
    M.ceramic,
    22,
    [PI / 2, 0, 0],
  )
  ring.loop([0, 0, 0.09], 1, 1, 0.1, gold, M.gold, null, 28)

  // Points straight down at whatever comes next.
  arrow.turn(
    [0, 0, 0],
    [
      [0.0001, 0],
      [0.0165, 0.027],
      [0.0168, 0.0295],
      [0.0062, 0.0302],
      [0.0062, 0.056],
      [0.0001, 0.0575],
    ],
    (j) => (j < 3 ? 0xffb45a : 0xc9853c),
    M.lit,
    5,
  )
  const radio = new Mesh(),
    needle = new Mesh(),
    title = new Mesh(),
    veil = new Mesh()
  radio.box([0, 0, 0], [0.116, 0.068, 0.044], walnut, M.wood)
  radio.box([0, 0, 0.0222], [0.108, 0.06, 0.0015], 0x2a141c, M.leather)
  radio.box([-0.012, 0.0165, 0.0232], [0.08, 0.02, 0.0015], 0xf5e4c4, M.ceramic)
  for (let i = 0; i < 13; i++)
    radio.box([-0.047 + i * 0.0058, 0.0225, 0.0241], [0.0006, i % 4 ? 0.003 : 0.006, 0.0004], 0x4b2430, M.ink)
  for (let i = 0; i < 7; i++)
    radio.box([-0.012, -0.002 - i * 0.0043, 0.0234], [0.08, 0.0019, 0.0016], gold, M.gold)
  for (const [y, r] of [
    [0.0135, 0.0098],
    [-0.0145, 0.0078],
  ]) {
    radio.cylinder([0.0415, y, 0.0275], r, 0.011, gold, M.gold, 22, [PI / 2, 0, 0])
    radio.box([0.0415, y + r * 0.55, 0.0335], [0.0012, r * 0.7, 0.0006], walnut, M.ink)
  }
  for (const s of [-1, 1]) radio.cylinder([s * 0.044, -0.0355, 0], 0.005, 0.005, gold, M.gold, 10)
  radio.tube(
    curve([-0.042, 0.034, 0], [-0.04, 0.062, 0], [0.04, 0.062, 0], [0.042, 0.034, 0], 14),
    0.0024,
    gold,
    M.gold,
    8,
  )
  needle.box([0, 0, 0.0004], [0.0012, 0.0125, 0.0004], 0xffffff)
  monogram(title, [0, 0, 0], 0.17, { brass: 0xf3c98d })
  for (const [r, t] of [
    [0.112, 0.0032],
    [0.12, 0.0014],
  ])
    title.loop([0, 0, 0], r, r, t, 0xf0c488, M.gold, null, 72)
  veil.oval([0, 0, 0], [1, 1, 1], 0xffffff, 0, 24, 14)
  for (const [slot, m] of [
    [72, veil],
    [73, title],
    [74, radio],
    [75, needle],
    [55, shelf],
    [56, bell],
    [57, camera],
    [58, sheet(0.23, 0.3)],
    [59, sheet(0.5, 0.25)],
    [60, board],
    [61, sheet(0.118, 0.084)],
    [62, slate],
    [63, palette],
    [64, ring],
    [65, arrow],
  ])
    engine.mesh(slot, m.finish())
}
