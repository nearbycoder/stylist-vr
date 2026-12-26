import { critique, wishStatus } from '../../content/reactions.js'
import { lines } from '../../content/voices.js'
import { icon, wordmark, esc, money, hex } from './icons.js'
import { btn, compact, swatch, bar, pct, clock, disabled } from './dom.js'
import { zones, zoneName, modes, clients, recipes, tools, personalities } from '../../content/catalog.js'
import { careCue, matched, moodCue, taskName } from '../../content/techniques.js'

export function header(g) {
  const { studio: s, visit: v } = g
  const mode = modes[v.mode]
  const total = g.career ? '<span class="cash">' + icon('coins', 18) + money(s.account.cash) + '</span>' : ''
  const menu = btn(
    'modes',
    mode.name + icon('down', 14),
    mode.icon,
    'mode',
    'aria-label="Game mode, ' + mode.name + '"',
  )
  const link = (key, name, iconName) =>
    btn(key, '<span>' + name + '</span>', iconName, 'toplink', 'aria-label="' + name + '"')
  return (
    wordmark +
    '<span class="divider"></span>' +
    menu +
    '<nav>' +
    link('appointments', v.mode === 1 || v.mode === 8 ? 'Clients' : 'Bookings', 'calendar') +
    link('salon', 'My salon', 'store') +
    link('portfolio', 'Portfolio', 'album') +
    '</nav><div class="account">' +
    total +
    compact('preferences', 'Settings', 'sliders', 'toplink') +
    btn(
      'xr',
      '<span>' + (g.connecting ? 'Opening…' : 'Enter VR') + '</span>',
      'vr',
      'btn vr',
      'aria-label="Enter VR"' + disabled(g.connecting),
    ) +
    '</div>'
  )
}
export function tasks(g) {
  const { studio: s, visit: v } = g
  const next = g.suggestion
  const rows = v.tasks.map((t, i) => {
    const progress = s.grade.tasks[i],
      finished = matched(t, progress)
    const check = finished ? icon('check', 13) : ''
    const color = t.kind === 2 ? swatch(t.value) : ''
    const marker = '<span class="task-circle" style="--completion:' + pct(progress) + '">' + check + '</span>'
    return btn(
      'prepare ' + i,
      marker + '<span>' + esc(taskName(t)) + '</span>' + color + icon('right', 14),
      '',
      'task' + (finished ? ' done' : '') + (next?.task === i ? ' next' : ''),
      'title="' + esc(t.kind === 13 ? moodCue(s) : 'Set up for ' + taskName(t)) + ' · ' + pct(progress) + '"',
    )
  })
  const care = !g.booked && careCue(s)
  if (care) rows.push(btn('care', esc(care) + icon('right', 14), '', 'task next'))
  return rows.join('')
}

export function wishText(s) {
  const wish = wishStatus(s)
  return wish
    ? esc(wish.label) +
        '<b>' +
        (wish.missed ? 'Missed' : (wish.met ? '✓ ' : '') + '+' + money(wish.tip)) +
        '</b>'
    : ''
}

export function brief(g, expanded = false) {
  const { studio: s, visit: v } = g
  const r = recipes[v.recipe],
    person = clients[v.client]
  const mode = modes[v.mode]
  const party = s.party
  const badge = party
    ? '<span class="fee">' + (party.guest + 1) + '/3</span>'
    : g.career
      ? '<span class="fee">' + money(v.fee) + '</span>'
      : g.timed
        ? '<span class="fee">' + v.target + ' pts</span>'
        : ''
  const picture = g.portrait
    ? btn(
        'reference',
        '<img alt="Requested hairstyle" src="' + g.portrait + '">' + icon('expand', 13),
        '',
        'ref',
        'title="Open style reference"',
      )
    : ''
  const info =
    '<div class="client-line">' +
    picture +
    '<div><h2>' +
    esc(person.name) +
    '</h2><span>' +
    esc(g.relaxed ? 'Quiet session' : r.name) +
    '</span></div></div>'
  const label = party ? esc(party.story.name) : g.career ? 'Appointment' : mode.name
  const tabs = '<div class="brief-title"><span class="eyebrow">' + label + '</span>' + badge + '</div>'
  const quote = g.relaxed ? 'Take your time. I’m here for a little peace and quiet.' : r.request
  const goal = g.freedom
    ? '<p class="freedom">' +
      (g.relaxed
        ? 'Explore the sounds of the salon. No timer or target.'
        : 'Choose a cut, color and finish. Try four different tools to develop your signature.') +
      '</p>'
    : '<div class="list" id="' + (expanded ? 'dialog-tasks' : 'tasks') + '">' + tasks(g) + '</div>'
  const hope = s.wish === null || g.booked ? '' : '<p class="wish">' + wishText(s) + '</p>'
  const finish = btn(
    g.booked ? 'receipt' : 'finish',
    g.booked ? 'View result' : g.relaxed ? 'End session' : 'Finish appointment',
    g.booked ? 'star' : 'check',
    'btn gold wide finish',
    disabled(!s.grade.work && !s.grade.expired),
  )
  const title = expanded
    ? ''
    : '<button class="fold" aria-label="Collapse brief" data-action="fold">' + icon('left', 16) + '</button>'
  return (
    title +
    tabs +
    info +
    (party
      ? btn(
          'appointments',
          esc(party.role) + ' · ' + (party.complete ? 'Scorecard' : 'View event') + icon('right', 13),
          '',
          'party-link',
        )
      : '') +
    '<p class="request">“' +
    esc(quote) +
    '”</p>' +
    goal +
    hope +
    '<div class="brief-base"><div class="grade">' +
    rating(g) +
    '</div>' +
    finish +
    '</div>'
  )
}
export function rating(g) {
  const { studio: s, visit: v } = g
  if (g.relaxed) return ''
  const score = s.grade.score
  return (
    '<div class="metrics"><span>' +
    (g.freedom ? 'Style score' : 'Client match') +
    '</span><strong>' +
    score +
    '%</strong></div>' +
    bar(score / 100)
  )
}
export function mini(g) {
  const v = g.visit,
    person = clients[v.client]
  const text = g.inspecting
    ? g.inspectionLabel
    : g.coaching
      ? g.shortCue
      : g.relaxed
        ? 'Quiet session'
        : recipes[v.recipe].name
  return (
    btn(
      'brief',
      '<span class="two"><b>' +
        esc(person.name) +
        '</b><small>' +
        (g.studio.party ? g.studio.party.guest + 1 + '/3 · ' : '') +
        esc(text) +
        '</small></span>' +
        (g.relaxed ? '' : '<strong>' + g.studio.grade.score + '%</strong>') +
        icon('right', 15),
      '',
      'summary glass',
    ) +
    btn(
      g.booked ? 'receipt' : 'finish',
      g.booked ? 'Results' : 'Finish',
      'check',
      'btn gold quickfinish',
      disabled(!g.studio.grade.work && !g.studio.grade.expired),
    )
  )
}
export function actions(g) {
  const { studio: s } = g
  const button = (key, name, img, state = '', x = '') => compact(key, name, img, 'control ' + state, x)
  const undo = button('undo', 'Undo stroke (Ctrl + Z)', 'undo', '', disabled(!s.undo.length || g.booked))
  const redo = button(
    'redo',
    'Redo stroke (Ctrl + Shift + Z)',
    'redo',
    '',
    disabled(!s.redo.length || g.booked),
  )
  return (
    '<div class="glass tool-col">' +
    undo +
    redo +
    '<hr>' +
    (g.booked
      ? ''
      : button(
          'inspect',
          'Inspect section (I)',
          'eye',
          g.inspecting ? 'on' : '',
          'aria-pressed="' + g.inspecting + '"',
        )) +
    button('mirror', 'Change mirror view', 'mirror', g.mirrorView ? 'on' : '') +
    button('chair', 'Adjust chair', 'chair') +
    button('photo', 'Save transformation', 'camera') +
    button('hide', 'Hide controls', 'expand') +
    '</div><div class="glass tool-col guide-col">' +
    button('guide', 'Styling guide', 'guide', g.coaching ? 'on' : '') +
    '</div>'
  )
}
export function hint(g) {
  if (g.inspecting) return '<span class="lit">' + icon('eye', 16) + esc(g.inspectionLabel) + '</span>'
  if (g.coaching) return '<span class="lit">' + icon('guide', 16) + esc(g.coachLabel) + '</span>'
  const cue = !g.booked && g.openBrief && !careCue(g.studio) && moodCue(g.studio)
  if (cue) return '<span>' + esc(cue) + '</span>'
  const h = g.studio.stats[0]
  const alerts = []
  if (h.wet > 0.05) alerts.push(icon('drop', 14) + pct(h.wet) + ' wet')
  if (h.heat > 0.46) alerts.push('Heat ' + pct(h.heat))
  if (h.foam > 0.08) alerts.push('Lather ' + pct(h.foam))
  if (h.mask > 0.08) alerts.push('Mask ' + pct(h.mask))
  if (h.clips > 0.01) alerts.push('Clipped ' + pct(h.clips))
  if (h.foil > 0.01) alerts.push('Foils ' + pct(h.foil))
  if (h.health < 0.68) alerts.push('Health ' + pct(h.health))
  const line = alerts.length
    ? alerts.join(' &nbsp; · &nbsp; ')
    : icon('orbit', 17) + 'Drag outside the hair to rotate'
  return '<span>' + line + '</span>'
}
export function response(g) {
  const { visit: v, studio: s } = g
  const p = personalities[clients[v.client].personality]
  if (g.relaxed) return 'That was just what I needed. Thank you.'
  if (g.freedom) return 'Thanks for letting me try something new.'
  if (s.receipt && v.mode === 0) {
    // The same words the client would say in the chair.
    const { receipt } = s
    const act = critique({
      visit: v,
      grade: s.grade,
      hair: s.stats[0],
      receipt,
      wish: receipt.wish ?? null,
      granted: !!receipt.bonus,
      regular: !!receipt.regular,
    })
    return act.lines.map((id) => lines[id]).join(' ')
  }
  return p[s.grade.score >= 95 ? 1 : s.grade.score >= v.target ? 2 : 3]
}
