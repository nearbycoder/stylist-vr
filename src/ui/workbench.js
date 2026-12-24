import {
  tools,
  zones,
  groups,
  colors,
  zoneName,
  techniques,
  colorName,
  clients,
} from '../../content/catalog.js'
import {
  cuts,
  guards,
  beardShapes,
  beardHints,
  temperatures,
  patternNames,
  curlName,
  lengthName,
} from '../../content/techniques.js'
import { icon, esc, hex } from './icons.js'
import { blend, clamp } from '../art/mesh.js'
import { ornaments, prizeLabel } from '../../content/ornaments.js'
import { btn, compact, swatch, slider, title, text, tabGroup, disabled } from './dom.js'

const choices = (label, items, selected, action) =>
  '<label class="pick"><span class="sr">' +
  label +
  '</span><select aria-label="' +
  label +
  '" data-select="' +
  action +
  '">' +
  items
    .map((pair, i) => {
      const [name, value] = Array.isArray(pair) ? pair : [pair, i]
      return (
        '<option value="' +
        value +
        '"' +
        (value === selected ? ' selected' : '') +
        '>' +
        esc(name) +
        '</option>'
      )
    })
    .join('') +
  '</select>' +
  icon('down', 13) +
  '</label>'

export function kitBar(g, category) {
  const s = g.settings,
    tool = g.tool
  const locked = (t) => g.career && t.tier > g.studio.account.tier
  const kit = tools.filter((t) => t.category === category && (![21].includes(t.id) || g.visit.beard))
  const main = kit
    .map((t) =>
      btn(
        'tool ' + t.id,
        icon(t.icon, 24) + '<span>' + t.name + '</span>' + (locked(t) ? icon('lock', 11) : ''),
        '',
        'implement' + (s.tool === t.id ? ' selected' : ''),
        'aria-pressed="' + (s.tool === t.id) + '" title="' + esc(t.tip) + '"',
      ),
    )
    .join('')
  const nav = groups
    .map((group) =>
      btn(
        'group ' + group,
        group,
        '',
        category === group ? 'selected' : '',
        'aria-pressed="' + (category === group) + '"',
      ),
    )
    .join('')
  const manage = category === 'Finish' ? btn('accessories', '<span>Adorn</span>', 'flower', 'implement') : ''
  return (
    '<div class="tool-context glass">' +
    context(g) +
    '</div><div class="worktray glass"><nav class="categories" aria-label="Tool groups">' +
    nav +
    '</nav><div class="instruments">' +
    main +
    manage +
    '</div></div>'
  )
}

export function context(g) {
  const s = g.settings,
    tool = g.tool
  let info = ''
  const adjust = (name, extra = '') => btn('options', extra + name + icon('down', 13), '', 'chip')
  const mm = Math.round(s.length * 1000)
  if (s.tool === 0) info = adjust(mm ? cuts[s.variant] + ' · ' + lengthName(mm) : 'Freehand')
  if (s.tool === 1) info = adjust(s.length ? 'Stop at ' + Math.round(s.length * 100) + '%' : 'Manual')
  if (s.tool === 2) info = adjust(guards[s.variant] + ' · ' + mm + ' mm')
  if (s.tool === 8)
    info = adjust(curlName(Math.round(s.length * 100)) + ' · ' + Math.round(s.length * 100) + '%')
  if (s.tool === 9) info = choices('Heat', temperatures, s.variant, 'variant')
  if (s.tool === 10 || s.tool === 22) info = choices('Pattern', patternNames(s.tool), s.variant, 'variant')
  if (s.tool === 19) info = adjust(lengthName(mm))
  if (s.tool === 21) info = adjust(beardShapes[s.variant] + ' · ' + lengthName(mm))
  if (s.tool === 17 || s.tool === 18)
    info = adjust(colorName(s.color) + ' · ' + techniques[s.variant], swatch(s.color))
  const available = [['All hair', -1], ...zones.map((z, i) => [z, i])].filter(
    ([, i]) => i !== 6 || g.visit.beard,
  )
  const zone =
    s.tool === 21 ? '<span class="chip">Beard</span>' : choices('Working section', available, s.zone, 'zone')
  const section =
    g.timed || (s.tool === 0 && !s.length)
      ? ''
      : btn(
          'section',
          '<span>Apply to ' + (s.zone === -1 ? 'all' : 'section') + '</span>',
          'sparkle',
          'apply',
          'title="Make one assisted pass through ' + zoneName(s.zone).toLowerCase() + '"',
        )
  return compact('options', 'Adjust ' + tool.name.toLowerCase(), 'sliders', 'options') + info + zone + section
}

export function settingsSheet(app) {
  const g = app.game,
    s = g.settings,
    id = s.tool
  let content = '<p class="description">' + esc(g.tool.tip) + '</p>'
  const mm = Math.round(s.length * 1000)
  if (id === 0) {
    content +=
      title('Cut shape') +
      tabGroup('Cut shape', [...cuts, 'Freehand'], mm ? s.variant : cuts.length, 'cutshape')
    if (mm) content += slider('length', 'Length from root', mm, 5, 630, 1, ' mm')
    else
      content += text(
        'A freehand cut removes everything below the blades. Drag close to the ends for a small trim.',
      )
  }
  if (id === 1) {
    content +=
      title('Density stop') + tabGroup('Density stop', ['Manual', 'Guarded'], s.length ? 1 : 0, 'thinStop')
    if (s.length) content += slider('density', 'Minimum density', Math.round(s.length * 100), 31, 99, 1, '%')
    content += text(
      s.length
        ? 'The guard protects each lock as it reaches the chosen density. Overlapping passes are safe.'
        : 'Each pass removes about a fifth of the remaining bulk. Use Undo to recover a section.',
    )
  }
  if (id === 2 || id === 21) {
    if (id === 2) content += title('Blend') + tabGroup('Blend', guards, s.variant, 'variant')
    else
      content +=
        title('Beard shape') +
        '<div class="pills wrap">' +
        beardShapes.map((name, n) => btn('variant ' + n, name, '', n === s.variant ? 'on' : '')).join('') +
        '</div>' +
        text(beardHints[s.variant])
    content +=
      title('Guard') +
      '<div class="pills wrap">' +
      [1, 2, 3, 4, 5, 6, 7, 9, 12, 15, 18, 24, 30]
        .map((n) => btn('length ' + n, n + ' mm', '', mm === n ? 'on' : ''))
        .join('') +
      '</div>'
    content += slider('length', 'Fine length', mm, 1, 50, 1, ' mm')
  }
  if (id === 19) content += slider('length', 'New length', mm, 100, 640, 1, ' mm')
  if (id === 8) content += slider('curl', 'Curl pattern', Math.round(s.length * 100), 24, 100, 1, '%')
  if (id === 8 || id === 9) {
    content += title('Heat') + tabGroup('Heat', temperatures, s.variant, 'variant')
    content +=
      title('Heat guard') + tabGroup('Heat guard', ['Manual', 'Auto release'], Number(s.guard), 'guard')
    content += text(
      s.guard
        ? 'The plates release each lock when it reaches the selected shape. Dry damp hair first.'
        : 'The plates stay hot for the entire stroke. Keep moving to avoid heat damage.',
    )
  }
  if (id === 10 || id === 22) {
    content +=
      title('Pattern') +
      '<div class="pills wrap">' +
      patternNames(id)
        .map((name, n) => btn('variant ' + n, name, '', n === s.variant ? 'on' : ''))
        .join('') +
      '</div>'
    content += text(
      'A lock needs enough length to reach the tie. If short pieces escape, add extensions or leave them loose to frame the face.',
    )
  }
  if (id === 17 || id === 18) content += pigments(app)
  content += slider('radius', 'Tool radius', Math.round(s.radius * 1000), 3, 115, 1, ' mm')
  if (id !== 21) {
    content +=
      title('Working section') +
      '<div class="pills wrap">' +
      [-1, 0, 1, 2, 3, 4, 5, 6]
        .filter((n) => n !== 6 || g.visit.beard)
        .map((i) => btn('zone ' + i, zoneName(i), '', s.zone === i ? 'on' : ''))
        .join('') +
      '</div>'
  }
  content +=
    '<div class="foot-actions">' +
    btn('defaultTool', 'Reset', 'rotate') +
    btn('close', 'Ready', 'check', 'btn gold') +
    '</div>'
  return content
}

function pigments(app) {
  const { settings: s } = app.game
  const mix = app.mix
  const active = mix.active === 1 ? mix.b : mix.a
  const choice = colors
    .map((c) =>
      btn(
        'pigment ' + c.hex,
        swatch(c.hex, c.name),
        '',
        'pigment' + (c.hex === active ? ' selected' : ''),
        'title="' + c.name + '" aria-label="' + c.name + '"',
      ),
    )
    .join('')
  let content = title('Technique') + tabGroup('Color technique', techniques, s.variant, 'variant')
  content +=
    title('Mixing bowl') +
    '<div class="mix">' +
    [mix.a, mix.b]
      .map((c, i) => btn('pigmentSide ' + i, swatch(c) + colorName(c), '', mix.active === i ? 'on' : ''))
      .join('<span>+</span>') +
    '<label class="custom" title="Custom color">' +
    icon('color', 21) +
    '<input type="color" data-color value="' +
    hex(active) +
    '" aria-label="Custom color"></label></div>'
  content +=
    '<div class="swatches">' + choice + '</div>' + slider('ratio', 'Second shade', mix.ratio, 0, 100, 1, '%')
  content +=
    '<div class="result">' +
    swatch(s.color) +
    '<span id="mixture">' +
    esc(colorName(s.color)) +
    '</span><span class="spacer"></span>' +
    btn('clearMix', 'Use one color', 'rotate', 'text-btn') +
    '</div>'
  return content
}

export function applyMix(app) {
  const { a, b, ratio } = app.mix
  app.game.sound.play('mix', null, 0.6)
  app.game.changeTool({ color: blend(a, b, ratio / 100) })
}

export function accessorySheet(g) {
  return (
    text('Finish a look with a hair ornament. Each piece travels with the saved style.') +
    '<div class="decor-grid">' +
    ornaments
      .map(({ id, name, icon: shape }) => {
        const open = g.studio.canWear(id)
        return btn(
          'wear ' + id,
          icon(open ? shape : 'lock', 26) +
            '<span>' +
            name +
            (open ? '' : '<small>' + prizeLabel(ornaments[id]) + '</small>') +
            '</span>',
          '',
          'tile' + (g.studio.accessory === id ? ' on' : ''),
          disabled(!open),
        )
      })
      .join('') +
    '</div>' +
    btn('close', 'Back to styling', 'check', 'btn gold wide')
  )
}
export function setToolAttribute(game, key, value) {
  let data
  if (key === 'length') data = { length: value / 1000 }
  if (key === 'curl' || key === 'density') data = { length: value / 100 }
  if (key === 'thinStop') data = { length: value ? 0.79 : 0 }
  if (key === 'guard') data = { guard: !!value }
  if (key === 'variant') data = { variant: value }
  if (key === 'cutshape')
    data = {
      variant: value === cuts.length ? 0 : value,
      length: value === cuts.length ? 0 : game.settings.length || 0.24,
    }
  if (key === 'zone') data = { zone: value }
  if (key === 'radius') data = { radius: value / 1000 }
  if (data) game.changeTool(data)
}
