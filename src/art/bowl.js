import { Mesh, M, PI, TAU, cos, sin } from './mesh.js'

// The curved inner wall is 21 cm wide. All models are in the same local
// frame as the drawer controls. Local +Z is the normal to the liquid.
export function mixingKit(engine) {
  const pot = new Mesh(),
    cream = new Mesh(),
    needle = new Mesh()
  const upright = [PI / 2, 0, 0],
    metal = 0xe4b477,
    plum = 0x572139
  pot.turn(
    [0, 0, 0],
    [
      [0, -0.077],
      [0.062, -0.077],
      [0.078, -0.073],
      [0.091, -0.052],
      [0.102, -0.025],
      [0.111, 0.009],
      [0.11, 0.014],
      [0.108, 0.016],
      [0.104, 0.014],
      [0.101, 0.011],
      [0.099, -0.002],
      [0.083, -0.038],
      [0, -0.039],
    ],
    (j) => (j >= 6 && j <= 8 ? metal : j < 7 ? plum : 0x311623),
    M.ceramic,
    48,
    upright,
  )
  pot.loop([0, 0, 0.014], 0.108, 0.108, 0.0023, metal, M.gold, null, 54)
  pot.loop([0, 0, -0.061], 0.086, 0.086, 0.0012, metal, M.gold)
  pot.loop([0, 0, -0.069], 0.079, 0.079, 0.001, metal, M.gold)
  for (const sign of [-1, 1]) {
    const points = [
      [0.102, -0.025, -0.009],
      [0.12, -0.031, -0.003],
      [0.138, -0.026, 0.002],
      [0.144, -0.015, 0.006],
      [0.144, 0.015, 0.006],
      [0.138, 0.026, 0.002],
      [0.12, 0.031, -0.003],
      [0.102, 0.025, -0.009],
    ]
    pot.tube(
      points.map(([x, y, z]) => [sign * x, y, z]),
      0.0046,
      metal,
      M.gold,
      12,
    )
  }
  for (let i = 0; i < 40; i++) {
    const a = (TAU * i) / 40,
      major = i % 5 === 0
    pot.box(
      [sin(a) * 0.1035, cos(a) * 0.1035, 0.0145],
      [major ? 0.0028 : 0.0011, major ? 0.009 : 0.004, 0.0009],
      0xfaddab,
      major ? M.lit : M.gold,
      [0, 0, -a],
    )
  }
  cream.turn(
    [0, 0, 0],
    [
      [0.102, -0.002],
      [0.09, 0.001],
      [0.082, 0.0005],
      [0.059, 0.001],
      [0.047, 0.0004],
      [0.029, 0.0016],
      [0, 0.0002],
    ],
    0xffffff,
    M.ceramic,
    48,
    upright,
  )
  needle.oval([0, 0.108, 0.019], [0.008, 0.008, 0.005], metal, M.gold, 12, 6)
  needle.oval([0, 0.108, 0.022], [0.005, 0.005, 0.004], 0xffdfb8, M.lit, 10, 5)
  engine.mesh(46, pot.finish())
  engine.mesh(47, cream.finish())
  for (let side = 0; side < 2; side++) {
    const curl = new Mesh()
    for (let k = 0; k < 2; k++) {
      const path = [],
        r = []
      for (let j = 0; j <= 32; j++) {
        const t = j / 32,
          a = side * PI + (k * PI) / 2 + t * 3.95
        const width = 0.012 + 0.083 * t
        path.push([cos(a) * width, sin(a) * width, 0.0012 + sin(14 * t) * 0.00055])
        r.push(0.0001 + (k ? 0.0016 : 0.0035) * sin(PI * t))
      }
      curl.tube(path, r, 0xffffff, M.ceramic, 6)
    }
    engine.mesh(48 + side, curl.finish())
  }
  engine.mesh(50, needle.finish())
}
