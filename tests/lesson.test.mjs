import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { steps, lines, praises } from '../content/lesson.js'
import { loadEngine } from '../src/host/engine.js'
import { Studio } from '../src/host/studio.js'
import { validateBackup } from '../src/host/backup.js'

const bytes = await readFile('public/velour.wasm')
const load = async (record) => {
  const s = new Studio(await loadEngine(bytes))
  s.open(record)
  return s
}
test('every lesson step is spoken, written for both kinds of hands and offers help', async () => {
  const ids = steps.map((s) => s.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(Object.keys(lines).sort(), [...ids, 'goodbye'].sort())
  for (const s of steps) {
    assert.ok(s.title && s.hint, s.id)
    // The board has room for three lines.
    for (const text of [s.text(true), s.text(false), s.hint]) assert.ok(text.length < 105, s.id + ': ' + text)
    // Bare hands have no buttons, and controllers do not pinch.
    assert.doesNotMatch(s.text(true), /trigger|grip|stick/i, s.id)
  }
  assert.ok(praises.length > 2)
  for (const id of Object.keys(lines))
    assert.ok((await stat('public/audio/voice/' + id + '.mp3')).size > 9000, id)
})
test('older saves gain hands-on play and joystick walking, and keep a chosen movement', async () => {
  const s = await load()
  assert.equal(s.prefs.handsOn, true)
  assert.equal(s.prefs.movement, 0)
  const old = JSON.parse(JSON.stringify(s.record()))
  for (const key of ['handsOn', 'skin', 'lesson', 'voice', 'stature', 'arm']) delete old.prefs[key]
  for (const [was, now] of [
    [2, 0],
    [1, 1],
    [3, 3],
  ]) {
    old.prefs.movement = was
    const next = await load(JSON.parse(JSON.stringify(old)))
    assert.equal(next.prefs.movement, now)
    assert.equal(next.prefs.stature, 0)
    assert.equal(next.prefs.arm, 0)
  }
  // A player who chose teleport since then keeps it.
  const chosen = JSON.parse(JSON.stringify(s.record()))
  chosen.prefs.movement = 2
  assert.equal((await load(chosen)).prefs.movement, 2)
})
test('height and reach survive a backup, and impossible bodies are refused', async () => {
  const s = await load()
  Object.assign(s.prefs, { stature: 0.25, arm: 0.12, skin: 4 })
  const bundle = JSON.parse(JSON.stringify({ game: 'Velour', studio: s.record(), photos: [] }))
  const copy = validateBackup(bundle, s.engine.x.module)
  assert.equal(copy.prefs.stature, 0.25)
  assert.equal(copy.prefs.arm, 0.12)
  for (const [key, value] of [
    ['stature', 3],
    ['stature', '0.1'],
    ['arm', -0.1],
    ['arm', 2],
    ['handsOn', 'yes'],
  ]) {
    const bad = JSON.parse(JSON.stringify(bundle))
    bad.studio.prefs[key] = value
    assert.throws(() => validateBackup(bad, s.engine.x.module), key + ' ' + value)
  }
})
test('two hands can work at once, and one undo takes both back', async () => {
  const s = await load()
  const original = s.engine.save()
  s.begin(0)
  s.begin(1)
  assert.ok(s.apply({ tool: 17, zone: 2, color: 0xff7755, whole: true, hand: 0 }) > 0)
  assert.ok(s.apply({ tool: 5, zone: -1, whole: true, hand: 1 }) > 0)
  s.end(1)
  assert.equal(s.undo.length, 0, 'the other hand is still at work')
  s.end(0)
  assert.equal(s.undo.length, 1)
  assert.ok(s.travel(-1))
  assert.deepEqual(s.engine.save(), original)
})
test('every client has a voice and every line was recorded by every speaker', async () => {
  const { lines: said, speakers, voiceOf, asides, overheard } = await import('../content/voices.js')
  assert.deepEqual(Object.values(asides).flat().sort(), Object.keys(overheard).sort())
  for (const id of Object.keys(overheard))
    assert.ok((await stat('public/audio/voice/' + id + '.mp3')).size > 5000, id)
  const { clients } = await import('../content/catalog.js')
  const heard = new Set()
  for (const c of clients) {
    const { voice, pitch } = voiceOf(c.name)
    heard.add(voice + pitch)
    assert.ok(speakers.includes(voice), c.name)
    if (c.age === 'Child') assert.ok(pitch > 1.1, c.name)
    if (c.age === 'Senior') assert.ok(pitch <= 1, c.name)
  }
  assert.equal(heard.size, clients.length, 'no two clients sound the same')
  for (const speaker of speakers)
    for (const id of Object.keys(said))
      assert.ok(
        (await stat('public/audio/cast/' + speaker + '/' + id + '.mp3')).size > 2500,
        speaker + ' ' + id,
      )
})
test('music, its volume and nothing else unknown survive a backup', async () => {
  const s = await load()
  Object.assign(s.prefs, { music: 3, score: 0.2 })
  const bundle = JSON.parse(JSON.stringify({ game: 'Velour', studio: s.record(), photos: [] }))
  assert.equal(validateBackup(bundle, s.engine.x.module).prefs.music, 3)
  for (const [key, value] of [
    ['music', 9],
    ['music', 0.5],
    ['score', 4],
  ]) {
    const bad = structuredClone(bundle)
    bad.studio.prefs[key] = value
    assert.throws(() => validateBackup(bad, s.engine.x.module), key + ' ' + value)
  }
})
