import { validShelf } from './formulas.js'
import { records } from './sound.js'
import { Studio, validVisit, decodeStyle } from './studio.js'
import { portfolio } from './portfolio.js'
import { Experience } from '../../vendor/blood-xr/host/core.js'
import { Salon } from './engine.js'
import { SHIFT, wishes } from '../../content/reactions.js'
import { clients, recipes, modes, services, tools } from '../../content/catalog.js'
import { occasions } from '../../content/events.js'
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

const plain = (item) => item !== null && typeof item === 'object' && !Array.isArray(item)
const index = (values, value) => bounded(value, values.length - 1)
const id = (values, key) => String(Number(key)) === key && index(values, Number(key))
const day = (key) =>
  typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(Date.parse(key))
const money = (value) => bounded(value, 1e9)
function receipt(r) {
  requireValid(
    plain(r) &&
      bounded(r.score, 100) &&
      typeof r.passed === 'boolean' &&
      (r.loyalty === undefined || bounded(r.loyalty, r.tip)) &&
      (r.bonus === undefined || bounded(r.bonus, r.tip)) &&
      (r.house === undefined || bounded(r.house, r.tip)) &&
      (r.wish === undefined || r.wish === null || index(wishes, r.wish)) &&
      [r.service, r.tip, r.team, r.retail, r.xp, r.total].every(money) &&
      r.total === r.service + r.tip + r.team + r.retail,
  )
}
function historyItem(item) {
  requireValid(plain(item) && day(item.day) && money(item.balance))
  if ('cost' in item) {
    requireValid(money(item.cost) && item.cost > 0 && bounded(item.kind, 10) && bounded(item.id, 3))
    if (item.kind === 0) requireValid(index(services, item.id))
  } else {
    requireValid(index(clients, item.client) && index(recipes, item.recipe))
    receipt(item)
  }
}
function validateGrade(g, v) {
  requireValid(
    plain(g) &&
      bounded(g.work, 16000000) &&
      bounded(g.used, 0xffffffff) &&
      bounded(g.supplies, 15) &&
      number(g.seconds, v.limit) &&
      typeof g.paid === 'boolean' &&
      typeof g.expired === 'boolean' &&
      (g.started === undefined || typeof g.started === 'boolean') &&
      bounded(g.score, 100),
  )
  if (g.expired) requireValid(v.mode === 9 && g.seconds === v.limit)
}
function preferences(values, defaults) {
  requireValid(plain(values))
  for (const [name, value] of Object.entries(defaults)) {
    // Early v2 exports predate the physical tray and stroke guide.
    if (
      ['tray', 'coaching', 'handsOn', 'skin', 'lesson', 'voice', 'stature', 'arm', 'music', 'score'].includes(
        name,
      ) &&
      !(name in values)
    )
      continue
    const item = values[name]
    if (typeof value === 'boolean') requireValid(typeof item === 'boolean')
  }
  for (const key of ['volume', 'room', 'haptics']) requireValid(number(values[key], 1))
  requireValid(
    number(values.reach, 0.4) && number(values.panelSize, 1.5, 0.7) && number(values.eyeHeight, 2.4),
  )
  requireValid(
    (!('ambience' in values) || bounded(values.ambience, 2)) &&
      (!('stature' in values) || number(values.stature, 0.6, -0.4)) &&
      (!('music' in values) || index(records, values.music)) &&
      (!('effects' in values) || number(values.effects, 1)) &&
      (!('score' in values) || number(values.score, 1)) &&
      (!('arm' in values) || number(values.arm, 0.4)) &&
      (!('skin' in values) || bounded(values.skin, 5)) &&
      (!('lesson' in values) || bounded(values.lesson, 99)) &&
      bounded(values.quality, 2) &&
      bounded(values.hand, 1) &&
      bounded(values.turn, 2) &&
      bounded(values.movement, 3),
  )
}

export function validateBackup(bundle, module) {
  requireValid(bundle?.game === 'Velour' && bundle.studio?.version === 2)
  const data = bundle.studio
  const e = new Salon(Experience.of(module))
  try {
    requireValid(
      Array.isArray(data.ledger) &&
        e.ledger(data.ledger) &&
        index(modes, data.mode) &&
        plain(data.slots) &&
        Object.hasOwn(data.slots, data.mode) &&
        Array.isArray(data.pending) &&
        data.pending.length <= 3,
    )
    requireValid(
      plain(data.clients) &&
        plain(data.best) &&
        plain(data.daily) &&
        plain(data.practice) &&
        bounded(data.signatures, 1e9),
    )
    for (const name of ['brand', 'line'])
      requireValid(typeof data[name] === 'string' && data[name].length <= 28)
    for (const key of ['theme', 'chair', 'floor', 'light']) requireValid(bounded(data.practice[key], 3))
    requireValid(
      bounded(data.practice.stations, 5) &&
        data.practice.stations >= 1 &&
        bounded(data.practice.products, 4) &&
        bounded(data.practice.active, 2),
    )
    if (data.formulas === undefined) data.formulas = []
    requireValid(validShelf(data.formulas))
    if (data.shift !== undefined) {
      const { served, tips, best, star } = data.shift ?? {}
      requireValid(
        bounded(served, SHIFT) &&
          served > 0 &&
          money(tips) &&
          bounded(best, 100) &&
          typeof star === 'string' &&
          star.length <= 40,
      )
    }
    if (data.handwork !== undefined) {
      requireValid(plain(data.handwork))
      for (const [key, count] of Object.entries(data.handwork))
        requireValid(id(tools, key) && bounded(count, 99999) && count > 0)
    }
    if (data.shows !== undefined) {
      requireValid(plain(data.shows))
      for (const [key, record] of Object.entries(data.shows))
        requireValid(
          id(occasions, key) &&
            bounded(record?.best, 100) &&
            bounded(record?.visits, 1e6) &&
            bounded(record?.wins, record.visits) &&
            (!record.wins || record.best >= 90),
        )
    }
    for (const [key, item] of Object.entries(data.clients))
      requireValid(id(clients, key) && bounded(item?.visits, 1000000) && bounded(item?.best, 100))
    for (const [key, value] of Object.entries(data.best)) requireValid(id(modes, key) && bounded(value, 100))
    for (const [key, value] of Object.entries(data.daily)) requireValid(day(key) && bounded(value, 100))
    requireValid(Array.isArray(data.history) && data.history.length <= 100)
    data.history.forEach(historyItem)
    preferences(data.prefs, new Studio(e).prefs)
    for (const job of data.pending) validateBooking(job)
    for (const [mode, entry] of Object.entries(data.slots)) {
      requireValid(id(modes, mode) && entry?.visit?.mode === Number(mode))
      validateBooking(entry.visit)
      validateGrade(entry.grade, entry.visit)
      if ('manner' in entry) {
        const m = entry.manner
        requireValid(
          plain(m) &&
            bounded(m.tugs, 1e9) &&
            number(m.seconds, 1e9) &&
            typeof m.started === 'boolean' &&
            (!entry.grade.work || m.started),
        )
      }
      requireValid(index(accessories, entry.accessory) && entry.grade.paid === (entry.receipt != null))
      if (entry.receipt) receipt(entry.receipt)
      e.offer(entry.visit, true)
      requireValid(e.resume(entry.visit, entry.grade) && e.restore(decodeStyle(entry.hair)))
    }
    requireValid(Array.isArray(bundle.photos))
    const ids = new Set()
    for (const p of bundle.photos) {
      validateBooking(p.visit)
      requireValid(
        typeof p.name === 'string' &&
          p.name.length <= 128 &&
          typeof p.id === 'string' &&
          p.id.length > 0 &&
          p.id.length <= 128 &&
          !ids.has(p.id) &&
          number(p.when, 1e14) &&
          bounded(p.score, 100) &&
          index(accessories, p.accessory),
      )
      ids.add(p.id)
      requireValid(e.restore(decodeStyle(p.hair)))
      for (const jpeg of [p.before, p.after])
        requireValid(
          typeof jpeg === 'string' && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(jpeg),
        )
    }
    return data
  } finally {
    e.x.free()
  }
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
  const old = JSON.stringify(g.studio.record())
  g.saves.write(data, true)
  g.importing = true
  try {
    if (bundle.photos.length) await portfolio.merge(bundle.photos)
  } catch (error) {
    // IndexedDB aborts the entire group. Undo the switch of the local ledger
    // too, unless another tab has opened a newer salon in the meantime.
    g.importing = false
    g.saves.write(JSON.parse(old))
    throw error
  }
  g.ready = false
  g.persist = () => {}
  window.location.replace('play.html')
}
