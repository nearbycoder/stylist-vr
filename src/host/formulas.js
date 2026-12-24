import { colors, techniques } from '../../content/catalog.js'

export const maxFormulas = 24
const natural = (value, limit) => Number.isInteger(value) && value >= 0 && value <= limit
const valid = (entry) =>
  entry &&
  natural(entry.a, 0xffffff) &&
  natural(entry.b, 0xffffff) &&
  natural(entry.ratio, 100) &&
  natural(entry.variant, techniques.length - 1)
const nameOk = (s) =>
  typeof s === 'string' && s.trim().length > 0 && s.length <= 28 && !/[\u0000-\u001f\u007f]/.test(s)
export const validShelf = (entries) =>
  Array.isArray(entries) &&
  entries.length <= maxFormulas &&
  entries.every((row) => valid(row) && nameOk(row.name))
export const ratios = ({ ratio }) => 100 - ratio + '% / ' + ratio + '%'

function nearest(rgb) {
  const d = ({ hex }) =>
    [16, 8, 0].reduce((sum, k) => sum + (((hex >> k) & 255) - ((rgb >> k) & 255)) ** 2, 0)
  return colors.reduce((best, next) => (d(next) < d(best) ? next : best)).name
}

function matches(a, b) {
  if (a.variant !== b.variant) return false
  return (
    (a.a === b.a && a.b === b.b && a.ratio === b.ratio) ||
    (a.a === b.b && a.b === b.a && a.ratio === 100 - b.ratio)
  )
}

export class FormulaBook {
  constructor(studio) {
    this.studio = studio
  }
  get entries() {
    return this.studio.data.formulas
  }
  color({ a, b, ratio }) {
    return this.studio.engine.pigment(a, b, ratio)
  }
  find(f) {
    return this.entries.findIndex((e) => matches(e, f))
  }
  save(f) {
    if (!valid(f)) return -1
    const existing = this.find(f)
    if (existing >= 0) return existing
    if (this.entries.length >= maxFormulas) return -1
    const { a, b, ratio, variant } = f
    const base = nearest(this.color(f))
    const label = base + ' ' + ['silk', 'lights', 'haze', 'fade', 'melt'][variant]
    let name = label,
      number = 1
    while (this.entries.some((row) => row.name === name)) name = label + ' ' + ++number
    this.entries.unshift({ a, b, ratio, variant, name })
    this.studio.dirty = true
    return 0
  }
  rename(i, text) {
    if (!natural(i, this.entries.length - 1) || typeof text !== 'string' || !nameOk(text.trim())) return false
    this.entries[i].name = text.trim()
    this.studio.dirty = true
    return true
  }
  remove(i) {
    if (!natural(i, this.entries.length - 1)) return false
    this.entries.splice(i, 1)
    this.studio.dirty = true
    return true
  }
}
