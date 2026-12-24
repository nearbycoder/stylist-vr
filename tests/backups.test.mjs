import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { validateBackup } from '../src/host/backup.js'
import { instructions } from '../content/techniques.js'

const bytes = await readFile('public/velour.wasm')
async function saved() {
  const e = await loadEngine(bytes),
    s = new Studio(e)
  s.open()
  for (const item of instructions(s.visit)) s.whole(item)
  assert.ok(s.finish().passed)
  s.purchase(1)
  const bundle = { game: 'Velour', studio: s.record(), photos: [] }
  return { bundle: structuredClone(bundle), module: e.x.module, s }
}

test('a real paid, upgraded salon and all ten appointment slots can be backed up', async () => {
  const { s, module } = await saved()
  for (let i = 1; i < 10; i++) {
    s.change(i)
    s.whole({ tool: 5 })
  }
  const bundle = JSON.parse(JSON.stringify({ game: 'Velour', studio: s.record(), photos: [] }))
  const copy = validateBackup(bundle, module)
  const resumed = new Studio(await loadEngine(bytes))
  resumed.open(copy)
  resumed.change(0)
  assert.equal(resumed.account.cash, 172)
  assert.equal(resumed.account.tier, 1)
  assert.equal(resumed.finish(), null)
  assert.equal(Object.keys(resumed.data.slots).length, 10)
})
test('invalid ledger, history, tasks, photos and preference values are rejected before importing', async () => {
  const { bundle, module } = await saved()
  assert.equal(validateBackup(bundle, module).mode, 0)
  const cases = [
    (b) => (b.studio.ledger = null),
    (b) => delete b.studio.ledger,
    (b) => (b.studio.history[1].client = 9999),
    (b) => (b.studio.history[1].recipe = -3),
    (b) => (b.studio.history[1].day = {}),
    (b) => (b.studio.clients[999] = { best: 10, visits: 4 }),
    (b) => (b.studio.slots[0].grade.used = 3.5),
    (b) => (b.studio.slots[0].receipt = {}),
    (b) => (b.studio.slots[0].visit.tasks[0].variant = 4),
    (b) => (b.studio.slots[0].visit.client = '0'),
    (b) => (b.studio.slots = {}),
    (b) => (b.studio.prefs.volume = 2),
    (b) => (b.studio.prefs.hand = 2),
    (b) => (b.studio.handwork = { 99: 1 }),
    (b) => (b.studio.handwork = { 2: -1 }),
    (b) => (b.studio.prefs.coaching = 'yes'),
    (b) => (b.studio.prefs.panelSize = 0),
    (b) => (b.studio.prefs.quality = 1.2),
    (b) => b.photos.push({ id: 'photo' }),
  ]
  for (const tamper of cases) {
    const copy = structuredClone(bundle)
    tamper(copy)
    assert.throws(() => validateBackup(copy, module), undefined, String(tamper))
  }
})

const memory = () => {
  const items = new Map()
  return {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => items.set(k, String(v)),
    removeItem: (k) => items.delete(k),
  }
}

test('a malformed autosave cannot overwrite the previous valid visit or its own recovery copy', async () => {
  const { SalonSaves, RECOVERED, PREVIOUS } = await import('../src/host/storage.js')
  const { SAVE_KEY } = await import('../src/host/studio.js')
  const { bundle, module } = await saved()
  const browser = memory()
  const first = new SalonSaves(browser)
  assert.equal(first.read(module), null)
  first.write(bundle.studio)
  const changed = structuredClone(bundle.studio)
  changed.brand = 'Test title'
  first.write(changed)
  assert.ok(browser.getItem(PREVIOUS))
  browser.setItem(SAVE_KEY, '{"partial":true}')
  const returning = new SalonSaves(browser)
  assert.deepEqual(returning.read(module), bundle.studio)
  returning.write(bundle.studio)
  assert.equal(browser.getItem(RECOVERED), '{"partial":true}')
  assert.deepEqual(JSON.parse(browser.getItem(SAVE_KEY)), bundle.studio)
  assert.equal(JSON.parse(browser.getItem(PREVIOUS)).ledger[1], 172)
})
test('stale tabs cannot roll back the active booking', async () => {
  const { SalonSaves } = await import('../src/host/storage.js')
  const { bundle, module } = await saved()
  const browser = memory()
  const first = new SalonSaves(browser)
  const other = new SalonSaves(browser)
  first.read(module)
  first.write(bundle.studio)
  const copy = other.read(module)
  first.write({ ...bundle.studio, brand: 'New studio' })
  assert.throws(() => other.write(copy), /another tab/)
  assert.equal(new SalonSaves(browser).read(module).brand, 'New studio')
})
