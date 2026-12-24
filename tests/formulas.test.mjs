import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Studio } from '../src/host/studio.js'
import { loadEngine } from '../src/host/engine.js'
import { validateBackup } from '../src/host/backup.js'
import { colors } from '../content/catalog.js'

async function studio() {
  const s = new Studio(await loadEngine(await readFile('public/velour.wasm')))
  s.open(null, 1)
  return s
}
const f = { a: 0x87323f, b: 0x201243, ratio: 37, variant: 3 }
test('Blood mixtures keep the source endpoints and are reciprocal for the entire palette', async () => {
  const { engine: e } = await studio()
  for (const a of [0, 0xffffff, ...colors.map((c) => c.hex)])
    for (const { hex: b } of colors) {
      assert.equal(e.pigment(a, b, 0), a)
      assert.equal(e.pigment(a, b, 100), b)
      for (const r of [1, 11, 24, 33, 50, 67, 89, 99]) {
        const color = e.pigment(a, b, r)
        assert.equal(color, e.pigment(b, a, 100 - r))
        for (const j of [0, 8, 16]) {
          const x = (a >> j) & 255,
            y = (b >> j) & 255,
            z = (color >> j) & 255
          assert.ok(z >= Math.min(x, y) && z <= Math.max(x, y))
        }
      }
    }
  const bridge = e.pigment(0xff0000, 0x0000ff, 50)
  assert.ok((bridge & 255) < 120 && bridge >> 16 > 40)
})

test('recipe book recalls exact proportions and technique across modes, reload and backups', async () => {
  const s = await studio()
  const before = s.engine.save(),
    account = s.engine.ledger()
  const book = s.formulas
  assert.equal(book.save(f), 0)
  assert.equal(book.save({ ...f, a: f.b, b: f.a, ratio: 100 - f.ratio }), 0)
  assert.equal(book.entries.length, 1)
  assert.equal(book.save({ ...f, variant: 4 }), 0)
  assert.equal(book.entries.length, 2)
  assert.ok(book.rename(1, '  Dusk on silk  '))
  assert.equal(book.entries[1].name, 'Dusk on silk')
  assert.equal(book.rename(1, '  '), false)
  assert.equal(book.save({ ...f, ratio: 420 }), -1)
  assert.deepEqual(s.engine.save(), before)
  assert.deepEqual(s.engine.ledger(), account)
  s.change(2)
  const record = structuredClone(s.record())
  const restore = (record) =>
    validateBackup({ game: 'Velour', studio: record, photos: [] }, s.engine.x.module)
  const copy = await studio()
  copy.open(restore(record))
  const saved = copy.formulas.entries[1]
  assert.deepEqual(saved, { ...f, name: 'Dusk on silk' })
  assert.equal(copy.formulas.color(saved), book.color(f))
  for (const patch of [
    { name: 'x'.repeat(50) },
    { variant: 5 },
    { a: -1 },
    { b: 0x1000000 },
    { ratio: 28.71 },
  ]) {
    const broken = structuredClone(record)
    Object.assign(broken.formulas[0], patch)
    assert.throws(() => restore(broken))
  }
  assert.ok(copy.formulas.remove(0))
  assert.equal(copy.formulas.entries[0].name, 'Dusk on silk')
  delete record.formulas
  assert.deepEqual(restore(record).formulas, [])
})

test('one clockwise circuit adds a full measure, including across the angle seam', async () => {
  const { engine: e } = await studio()
  for (const steps of [6, 14, 48, 114]) {
    let f = 0
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps,
        b = a + (Math.PI * 2) / steps
      const d = e.stir(Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b))
      f += d
      assert.ok(Math.abs(d + e.stir(Math.cos(b), Math.sin(b), Math.cos(a), Math.sin(a))) < 0.0001)
    }
    assert.ok(Math.abs(f - 100) < 0.001)
  }
  assert.equal(e.stir(0.9, 0, -0.92, 0.1), 0)
  assert.equal(e.stir(0, 0.001, 1, 0), 0)
  assert.equal(e.stir(1, 0, 0, 1.3), 0)
})
