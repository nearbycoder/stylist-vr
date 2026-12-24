import { $, btn, compact, slider, text, swatch } from './dom.js'
import { esc, hex } from './icons.js'
import { colorName, techniques } from '../../content/catalog.js'
import { ratios, maxFormulas } from '../host/formulas.js'

// The glass bowl also works with a keyboard via its adjacent native range.
// Read strokes relative to the centre so a stylus and a finger give the same
// angle at any page zoom.
export function bowlMarkup(g) {
  const { a, b, ratio } = g.formula
  const book = g.studio.formulas
  const saved = book.find(g.formula) >= 0
  const label = book.entries.length + ' / ' + maxFormulas
  return `<div class="color-station">
 <div class="mix-console">
 <div data-bowl style="--first:${hex(a)};--second:${hex(b)};--recipe:${hex(g.settings.color)};--turn:${ratio * 3.6}deg">
  <svg viewBox="0 0 140 140" aria-hidden="true">
   <defs>
    <linearGradient id="rim" x2="1" y2="1">
     <stop stop-color="#e0bc8d"/><stop offset=".23" stop-color="#fff2d8"/><stop offset=".34" stop-color="#956036"/>
     <stop offset=".6" stop-color="#fff0cc"/><stop offset=".9" stop-color="#c28f57"/><stop offset="1" stop-color="#95552b"/>
    </linearGradient>
    <radialGradient id="glaze" cx=".44" cy=".36" r=".61">
     <stop stop-color="#fff" stop-opacity=".21"/><stop offset=".48" stop-color="#180915" stop-opacity="0"/>
     <stop offset=".82" stop-color="#1d0b11" stop-opacity=".22"/><stop offset="1" stop-color="#130911" stop-opacity=".7"/>
    </radialGradient>
   </defs>
   <circle cx="70" cy="70" r="65" fill="none" stroke="#ffddb3" stroke-width="3" stroke-dasharray=".8 6.0068" opacity=".35"/>
   <circle cx="70" cy="70" r="56" stroke="url(#rim)" stroke-width="4" fill="#231218"/>
   <circle cx="70" cy="70" r="52" stroke="#643f39" fill="var(--recipe)"/>
   <g class="stir-rod">
     <path d="M22 69C23 25 88 4 110 48C69 14 27 84 68 100C85 107 110 89 103 71C120 90 98 113 76 114C46 115 30 93 39 70Q45 52 67 49Q31 52 34 87Z" fill="var(--first)" opacity=".48"/>
     <path d="M74 24Q142 50 103 97C114 73 94 49 69 58C50 67 52 89 69 93C40 91 37 57 62 49C84 42 93 50 99 55Q91 35 60 34Z" fill="var(--second)" opacity=".46"/>
     <path d="M27 62Q38 27 72 28M38 66Q43 51 59 48M62 89Q85 105 94 78" stroke="#fff" stroke-width="2" opacity=".28" stroke-linecap="round" fill="none"/>
   </g>
   <circle cx="70" cy="70" r="52" fill="url(#glaze)"/>
   <circle cx="70" cy="70" r="62" fill="none" stroke="var(--gold)" stroke-width="2" transform="rotate(-90 70 70)" pathLength="100" style="stroke-dasharray:${ratio} 100"/>
   <g class="stir-rod"><circle cx="70" cy="6" r="5" stroke="#3d1e18" fill="url(#rim)"/></g>
  </svg>
 </div>
 <div>
 <div class="formula-sample">${swatch(g.settings.color)}<strong id="mixture">${esc(colorName(g.settings.color))}</strong></div>
 ${slider('ratio', 'Second shade', ratio, 0, 100, 1, '%')}
 <small>Stir clockwise to add more. Reverse to use more of the first shade.</small>
 </div>
 </div>
 <div class="formula-tools">${btn('clearMix', 'Reset', 'rotate', 'text-btn')}${btn('formulas', 'Book', 'book', 'text-btn', 'title="Formula book · ' + label + '"')}${btn('saveFormula', saved ? 'Saved' : 'Save formula', saved ? 'check' : 'plus', 'btn')}</div>
 </div>`
}

export function updateBowl(g) {
  const node = document.querySelector('[data-bowl]')
  if (!node) return
  const { ratio } = g.formula
  const rgb = hex(g.settings.color)
  node.style.setProperty('--recipe', rgb)
  node.style.setProperty('--turn', ratio * 3.6 + 'deg')
  node.querySelector('[pathLength]').style.strokeDasharray = ratio + ' 100'
  $('mixture').previousElementSibling.style.setProperty('--swatch', rgb)
  $('mixture').textContent = colorName(g.settings.color)
  const control = document.querySelector('[data-range=ratio]')
  control.value = ratio
  control.parentNode.querySelector('output').textContent = ratio + '%'
}

export function setupBowl(app) {
  const d = $('sheet')
  let gesture
  const xy = (e, { left, top, width, height }) => [
    ((e.clientX - left) * 2) / width - 1,
    ((e.clientY - top) * 2) / height - 1,
  ]
  d.addEventListener('pointerdown', (e) => {
    const node = e.target.closest('[data-bowl]')
    if (!node || gesture || e.button !== 0) return
    const box = node.getBoundingClientRect()
    gesture = { id: e.pointerId, box, last: xy(e, box), ratio: app.game.formula.ratio }
    node.setPointerCapture(e.pointerId)
  })
  d.addEventListener('pointermove', (e) => {
    if (!gesture || gesture.id !== e.pointerId) return
    const g = app.game,
      next = xy(e, gesture.box)
    const delta = g.e.stir(...gesture.last, ...next)
    gesture.last = next
    gesture.ratio = Math.max(0, Math.min(100, gesture.ratio + delta))
    if (Math.round(gesture.ratio) === g.formula.ratio) return
    g.mixFormula({ ratio: gesture.ratio })
    updateBowl(g)
  })
  const end = (e) => {
    if (!gesture || gesture.id !== e.pointerId) return
    gesture = null
    if (app.sheet === 'options') app.redraw()
  }
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) d.addEventListener(t, end)
}

export function formulaSheet(g) {
  const book = g.studio.formulas
  const empty = 'Save a mix at your workstation to keep both shades, their proportions and the technique.'
  const list = book.entries
    .map((entry, index) => {
      const color = book.color(entry)
      return (
        '<div class="formula-entry">' +
        btn(
          'pour ' + index,
          swatch(color) +
            '<span class="two"><b>' +
            esc(entry.name) +
            '</b><small>' +
            techniques[entry.variant] +
            ' · ' +
            ratios(entry) +
            '</small></span>',
          '',
          'recipe-card',
        ) +
        compact('formulaEdit ' + index, 'Edit ' + entry.name, 'pencil') +
        '</div>'
      )
    })
    .join('')
  return (
    text(
      book.entries.length
        ? 'Choose a formula to load the bowl. Applying the color is a separate step.'
        : empty,
    ) +
    list +
    '<div class="foot-actions">' +
    btn('options', 'Back to bowl', 'back', 'btn gold wide') +
    '</div>'
  )
}

export function formulaEdit(app) {
  const f = app.game.studio.formulas.entries[app.formulaIndex]
  return (
    '<form id="name-form" data-field="formula"><label>Formula name<input name="name" maxlength="28" required autofocus value="' +
    esc(f.name) +
    '"></label><div class="result">' +
    swatch(f.a) +
    esc(colorName(f.a)) +
    ' · ' +
    (100 - f.ratio) +
    '%' +
    '</div><div class="result">' +
    swatch(f.b) +
    esc(colorName(f.b)) +
    ' · ' +
    f.ratio +
    '%</div>' +
    text(techniques[f.variant] + ' · ' + hex(app.game.studio.formulas.color(f)).toUpperCase()) +
    '<div class="foot-actions">' +
    btn('formulaRemove', 'Remove', 'trash') +
    '<button class="btn gold" type="submit">Save name</button></div></form>'
  )
}
