import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { clients, recipes } from '../content/catalog.js'
import { instructions, taskName, toolSummary } from '../content/techniques.js'

async function barber() {
  const e = await loadEngine(await readFile('public/velour.wasm'))
  e.canvas = { width: 820, height: 720 }
  e.controls[36] = 1
  return e
}

test('contoured guards cut through real contact, preserve the scalp and can be replayed or undone', async () => {
  const e = await barber()
  const shapes = new Set()
  const trim = { tool: 21, zone: 6, length: 0.012, radius: 0.013 }
  for (let variant = 0; variant < 5; variant++) {
    e.offer({ mode: 1, client: 4, seed: 141 }, true)
    const before = e.save()
    e.step(0)
    const len = (i) => e.fibers[84 * i + 3]
    const cheek = 384 + 2 * 24,
      chin = cheek + 12
    const point = e.fibers.slice(84 * cheek, 84 * cheek + 3)
    const n = e.stroke({ ...trim, variant, point })
    e.step(0)
    assert.ok(n >= 1 && n < 100)
    assert.ok(len(cheek) <= 0.0121)
    assert.ok(len(chin) > 0.02)
    e.stroke({ ...trim, variant, whole: true })
    e.step(0)
    assert.equal(e.stroke({ ...trim, variant, whole: true }), 0)
    const profile = [len(cheek), len(chin), len(512)].map((n) => Math.round(n * 10000))
    shapes.add(profile.join())
    const expected = [
      [120, 120, 120],
      [30, 120, 84],
      [8, 120, 120],
      [8, 8, 120],
      [120, 8, 8],
    ]
    assert.deepEqual(profile, expected[variant])
    const after = e.save()
    assert.deepEqual(after.slice(0, 384 * 25), before.slice(0, 384 * 25))
    assert.ok(e.restore(before))
    assert.deepEqual(e.save(), before)
    assert.ok(e.restore(after))
    assert.deepEqual(e.save(), after)
  }
  assert.equal(shapes.size, 5)
})

test('a moustache and a goatee each require their own guard in the request, grading and inspection', async () => {
  const e = await barber()
  const shapes = recipes.filter((r) => r.tasks.some(([kind, z, , v]) => kind === 0 && z === 6 && v > 0))
  assert.equal(shapes.length, 4)
  for (const client of clients.filter((c) => c.beard))
    for (const r of shapes) {
      const v = e.offer({ mode: 2, recipe: r.id, client: client.id, seed: 118 }, true)
      const task = v.tasks.findIndex((t) => t.zone === 6)
      const step = instructions(v).find((t) => t.tool === 21)
      assert.ok(step.variant > 0)
      assert.ok(toolSummary(step).includes(taskName(v.tasks[task]).split(' · ')[0]))
      e.stroke({ ...step, variant: 0, whole: true })
      assert.ok(e.grade().tasks[task] < 0.9, r.name + ' accepted a flat trim')
      e.stroke({ ...step, whole: true })
      assert.ok(e.grade().tasks[task] > 0.99, r.name + ' should accept the correct contour')
    }
})
