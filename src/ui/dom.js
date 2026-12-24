import { icon, esc, hex } from './icons.js'
export const $ = (id) => document.getElementById(id)
export const pct = (f) => Math.round(f * 100) + '%'
export const pad = (x) => String(x).padStart(2, '0')
export const clock = (seconds) => pad(Math.floor(seconds / 60)) + ':' + pad(Math.floor(seconds % 60))
export const btn = (action, label, symbol = '', style = 'btn', extra = '') =>
  '<button type="button" class="' +
  style +
  '" data-action="' +
  action +
  '" ' +
  extra +
  '>' +
  (symbol ? icon(symbol, 18) : '') +
  label +
  '</button>'
export const compact = (action, label, symbol, style = 'round', extra = '') =>
  btn(action, '', symbol, style, 'aria-label="' + esc(label) + '" title="' + esc(label) + '" ' + extra)
export const swatch = (c, label = '') =>
  '<i class="swatch" style="--swatch:' + hex(c) + '" title="' + esc(label) + '"></i>'
export const bar = (amount = 0) => '<span class="bar"><i style="--progress:' + pct(amount) + '"></i></span>'
export const row = (action, title, caption = '', symbol = '', tag = '', active = false, extra = '') =>
  btn(
    action,
    (symbol ? '<span class="glyph">' + icon(symbol, 22) + '</span>' : '') +
      '<span class="two"><b>' +
      title +
      '</b>' +
      (caption ? '<small>' + caption + '</small>' : '') +
      '</span>' +
      (tag ? '<strong>' + tag + '</strong>' : '') +
      (active ? icon('check', 18) : icon('right', 17)),
    '',
    'row' + (active ? ' chosen' : ''),
    extra,
  )
export const switcher = (action, title, on, caption = '', symbol = '') =>
  btn(
    action,
    (symbol ? icon(symbol, 22) : '') +
      '<span class="two"><b>' +
      title +
      '</b><small>' +
      caption +
      '</small></span><span class="switch"></span>',
    '',
    'row toggler' + (on ? ' on' : ''),
    'role="switch" aria-checked="' + on + '"',
  )
export const tabs = (title, items, active, fn) =>
  '<nav class="pills" aria-label="' +
  esc(title) +
  '">' +
  items
    .map((name, i) =>
      btn(fn(i), esc(name), '', active === i ? 'on' : '', 'aria-pressed="' + (active === i) + '"'),
    )
    .join('') +
  '</nav>'
export function slider(action, label, value, min, max, step = 1, unit = '', fmt = null) {
  return (
    '<label class="slider"><span>' +
    label +
    '</span><output>' +
    (fmt ?? value + unit) +
    '</output><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '" data-range="' +
    action +
    '" data-unit="' +
    unit +
    '" aria-label="' +
    esc(label) +
    '"></label>'
  )
}
export const title = (t) => '<h3 class="subhead">' + t + '</h3>'
export const text = (t) => '<p class="description">' + t + '</p>'
export const disabled = (value) => (value ? ' disabled' : '')
export const tabGroup = (label, items, selected, action) =>
  tabs(label, items, selected, (i) => action + ' ' + i)
export const section = (heading, body) => '<section class="stack">' + title(heading) + body + '</section>'
