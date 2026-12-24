import { Studio, validVisit, decodeStyle, SAVE_KEY } from './studio.js'
import { portfolio } from './portfolio.js'
import { Experience } from '../../vendor/blood-xr/host/core.js'
import { Salon } from './engine.js'
import { modes } from '../../content/catalog.js'
import { accessories } from '../art/tools.js'

function requireValid(ok) {
  if (!ok) throw Error('This backup is damaged or from an incompatible version.')
}
const number = (n, max = 0xffffff, min = 0) => Number.isFinite(n) && n >= min && n <= max
const bounded = (n, max) => Number.isInteger(n) && number(n, max)
function validateBooking(v) {
  requireValid(
    validVisit(v) &&
      number(v.length, 0.64, 0.005) &&
      number(v.curl, 1) &&
      bounded(v.color, 0xffffff) &&
      number(v.beard, 0.25) &&
      number(v.flaws, 1) &&
      bounded(v.fee, 10000) &&
      bounded(v.target, 100) &&
      number(v.limit, 400),
  )
  for (const task of v.tasks) requireValid(bounded(task.value, 0xffffff) && bounded(task.variant, 4))
}

export function validateBackup(bundle, module) {
  requireValid(bundle?.game === 'Velour' && bundle.studio?.version === 2)
  const data = bundle.studio
  const e = new Salon(Experience.of(module))
  requireValid(
    e.ledger(data.ledger) && modes[data.mode] && Array.isArray(data.pending) && data.pending.length <= 3,
  )
  for (const [mode, entry] of Object.entries(data.slots)) {
    requireValid(String(entry.visit?.mode) === mode)
    validateBooking(entry.visit)
    e.offer(entry.visit, true)
    requireValid(
      e.resume(entry.visit, entry.grade) &&
        e.restore(decodeStyle(entry.hair)) &&
        accessories[entry.accessory],
    )
    requireValid(!!entry.grade.paid === !!entry.receipt)
    if (entry.receipt)
      for (const [key, value] of Object.entries(entry.receipt))
        requireValid(key === 'passed' ? typeof value === 'boolean' : bounded(value, 1e9))
  }
  for (const job of data.pending) validateBooking(job)
  for (const name of ['brand', 'line'])
    requireValid(typeof data[name] === 'string' && data[name].length <= 28)
  for (const key of ['theme', 'chair', 'floor', 'light']) requireValid(bounded(data.practice[key], 3))
  requireValid(bounded(data.practice.stations, 5) && bounded(data.practice.products, 4))
  for (const item of Object.values(data.clients))
    requireValid(bounded(item.visits, 1000000) && bounded(item.best, 100))
  for (const item of [...Object.values(data.best), ...Object.values(data.daily)])
    requireValid(bounded(item, 100))
  requireValid(Array.isArray(data.history) && data.history.length <= 100)
  for (const entry of data.history)
    for (const [key, value] of Object.entries(entry)) {
      if (key === 'day' || key === 'passed') continue
      requireValid(bounded(value, 1e9))
    }
  const defaults = new Studio(e).prefs
  for (const [key, value] of Object.entries(defaults)) {
    const item = data.prefs[key]
    requireValid(typeof value === 'boolean' ? typeof item === 'boolean' : number(item, 3))
  }
  for (const key of ['quality', 'turn', 'hand', 'movement'])
    requireValid(bounded(data.prefs[key], key === 'movement' ? 3 : 2))
  requireValid(Array.isArray(bundle.photos))
  for (const p of bundle.photos) {
    validateBooking(p.visit)
    requireValid(
      typeof p.name === 'string' &&
        typeof p.id === 'string' &&
        number(p.when, 1e14) &&
        accessories[p.accessory],
    )
    requireValid(e.restore(decodeStyle(p.hair)))
    for (const jpeg of [p.before, p.after])
      requireValid(typeof jpeg === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(jpeg))
  }
  return data
}

export async function exportSave(g) {
  const photos = await portfolio.all()
  const data = JSON.stringify({ game: 'Velour', studio: g.studio.record(), photos })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  a.download = 'velour-' + g.studio.day + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export async function importSave(g, file) {
  if (file.size > 200000000) throw Error('This file exceeds 200 MB.')
  const bundle = JSON.parse(await file.text())
  const data = validateBackup(bundle, g.e.x.module)
  if (!window.confirm('Replace this salon with the saved one and merge its portfolio?')) return
  await Promise.all(bundle.photos.map((p) => portfolio.save(p)))
  localStorage.setItem(SAVE_KEY, JSON.stringify(data))
  g.ready = false
  g.persist = () => {}
  window.location.replace('play.html')
}
