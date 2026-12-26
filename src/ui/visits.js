import { SHIFT, wishes } from '../../content/reactions.js'
import { ambienceNames, records } from '../host/sound.js'
import { strokeCue, practiceHint, progressLine, marked } from '../../content/practice.js'
import { groups, modes, recipes, tools, clients, personalities, locations } from '../../content/catalog.js'
import { eventsFor, partyRole } from '../../content/events.js'
import { prizeFor } from '../../content/ornaments.js'
import { taskName, instructions, matched, moodCue, toolSummary } from '../../content/techniques.js'
import { btn, row, text, slider, disabled, tabs, title, switcher, bar, pct, compact, clock } from './dom.js'
import { icon, esc, money } from './icons.js'
import { response } from './appointment.js'
import { angles } from '../host/portfolio.js'

function invitation(s, compact = false) {
  const p = s.party
  if (!p) return ''
  const { story, guest, scores, average, complete, earned } = p
  const clientsInOrder = s.visit.party.cast
  const status = complete ? average + ' / 100' : guest + 1 + ' of 3'
  const list = story.looks
    .map((look, i) => {
      const score = scores[i],
        current = i === guest && score === undefined
      const name = esc(clients[clientsInOrder[i]].name)
      const detail = partyRole(story.mode, i) + ' · ' + esc(recipes[look].name)
      return (
        '<div class="party-row' +
        (current ? ' current' : '') +
        '">' +
        '<span class="two"><b>' +
        name +
        '</b>' +
        (compact ? '' : '<small>' + detail + '</small>') +
        '</span>' +
        '<strong>' +
        (score === undefined ? (current ? 'In chair' : 'To come') : score + '%') +
        '</strong></div>'
      )
    })
    .join('')
  const win = prizeFor(story.mode)
  const award = earned
    ? 'Event won · ' + win + ' available in Adorn.'
    : complete
      ? 'Event finished. Average 90 and reach 80 on every look to win.'
      : 'Average 90 and reach 80 on every look for the ' + win + '.'
  return (
    '<article class="ticket scorecard"><div class="metrics"><b>' +
    esc(story.name) +
    '</b><strong>' +
    status +
    '</strong></div>' +
    (compact ? '' : '<p>' + esc(story.brief) + '</p>') +
    '<div class="call-sheet">' +
    list +
    '</div><small>' +
    esc(award) +
    '</small></article>'
  )
}
function eventBook(s) {
  const mode = s.visit.mode
  const choices = eventsFor(mode)
  if (!choices.length) return ''
  return (
    invitation(s) +
    title(mode === 4 ? 'Wedding parties' : 'Runway shows') +
    text('Choose a fresh cast for three linked looks. Finish each appointment to advance.') +
    choices
      .map((x) => {
        const record = s.data.shows[x.id]
        return row(
          'invite ' + x.id,
          esc(x.name),
          esc(x.brief),
          modes[mode].icon,
          record ? (record.wins ? 'Won · ' : 'Best ') + record.best + '%' : '',
        )
      })
      .join('') +
    title('Single appointments')
  )
}

export function appointments(app) {
  const g = app.game,
    v = g.visit,
    s = g.studio
  if (v.mode === 1 || g.relaxed) {
    return (
      text(
        'Pick a client for the chair. Switching clients replaces the current look. Photograph it first to keep a copy.',
      ) +
      '<div class="roster">' +
      clients
        .map((c) => {
          const subtitle = [
            c.age,
            Math.round(c.length * 100) + ' cm',
            c.beard ? 'Beard' : c.curl > 0.66 ? 'Coils' : c.curl > 0.27 ? 'Waves' : 'Straight',
          ].join(' · ')
          return btn(
            'client ' + c.id,
            '<i style="--swatch:#' +
              c.color.toString(16).padStart(6, '0') +
              '">' +
              esc(c.name[0]) +
              '</i><span class="two"><b>' +
              esc(c.name) +
              '</b><small>' +
              subtitle +
              '</small></span>',
            '',
            'client' + (v.client === c.id ? ' on' : ''),
          )
        })
        .join('') +
      '</div>'
    )
  }
  if (v.mode === 7)
    return (
      title(s.day + ' · UTC') +
      text(
        'One client and the same requested style for everyone each day. Your best result today is ' +
          (s.data.daily[s.day] || 0) +
          '%.',
      ) +
      row('take 0', 'Start today’s challenge', recipes[s.offer(7).recipe].name, 'calendar')
    )
  const card = (job, i) => {
    const r = recipes[job.recipe],
      p = clients[job.client],
      flags = p.vip ? ' · ' + p.age : ''
    const count = g.career ? s.data.clients[p.id]?.visits || 0 : 0
    return (
      '<article class="ticket"><div class="metrics"><b>' +
      esc(p.name) +
      flags +
      '</b><strong>' +
      (g.career ? money(job.fee) : job.target + ' pts') +
      '</strong></div><h3>' +
      esc(r.name) +
      '</h3><p>' +
      esc(r.request) +
      '</p><div class="metrics"><small>' +
      personalities[p.personality][0] +
      (g.career && s.regular(p.id)
        ? ' · Regular · +$8 at 80%'
        : count
          ? ' · ' + count + (count === 1 ? ' prior visit' : ' prior visits')
          : '') +
      '</small>' +
      btn('take ' + i, 'Seat client', 'chair', 'btn') +
      '</div></article>'
    )
  }
  return (
    eventBook(s) +
    text(
      'Your current appointment stays open until you seat another client. A new booking replaces unfinished work.',
    ) +
    s.queue().map(card).join('') +
    btn('refresh', 'Refresh requests', 'rotate', 'btn wide')
  )
}

export function gameModes(g) {
  return (
    text('Each mode remembers the last client in the chair. Career keeps its own inventory and balance.') +
    modes
      .map((m) =>
        row(
          'mode ' + m.id,
          m.name,
          m.description,
          m.icon,
          g.studio.account.awards & (1 << m.id) ? 'Won' : '',
          m.id === g.visit.mode,
        ),
      )
      .join('')
  )
}

export function journal(g) {
  const s = g.studio
  const n = s.techniques
  return (
    '<article class="ticket scorecard"><div class="metrics"><b>Tools practiced</b><strong>' +
    n +
    ' / ' +
    tools.length +
    '</strong></div>' +
    bar(n / tools.length) +
    '<small>' +
    progressLine(n) +
    '</small></article>' +
    text(
      'Choose a tool to follow its motion on this client. Work by hand and change the hair to record a pass. Your journal stays with you across modes. Try Creative for unrestricted practice.',
    ) +
    groups
      .map(
        (category) =>
          title(category) +
          tools
            .filter((t) => t.category === category)
            .map(({ id, name, icon }) => {
              const reason = practiceHint(g, id)
              return row(
                'rehearse ' + id,
                esc(name),
                esc(reason || strokeCue(id)),
                icon,
                marked(s, id),
                !!marked(s, id),
                disabled(!!reason),
              )
            })
            .join(''),
      )
      .join('') +
    btn('guide', 'Styling guide', 'guide', 'btn wide')
  )
}
export function guide(g) {
  const s = g.studio,
    h = s.stats[0],
    v = g.visit
  const k = g.tool
  const step = (a, i) =>
    row(
      'step ' + i,
      tools[a.tool].name,
      toolSummary(a),
      tools[a.tool].icon,
      '',
      matched(v.tasks[a.task], s.grade.tasks[a.task]),
    )
  const guide = g.freedom
    ? text('This is a free session. Try different tools, then take a photo to keep your favorite looks.')
    : g.openBrief
      ? text(moodCue(s))
      : instructions(v).map(step).join('')
  const props = [
    ['Length', Math.round(h.length * 1000) + ' mm'],
    ['Wet', pct(h.wet)],
    ['Care', pct(h.health)],
    ['Knots', pct(h.knots)],
    ['Clean', pct(h.clean)],
    ['Heat', pct(h.heat)],
  ]
  return (
    '<h3 class="big">' +
    esc(k.name) +
    '</h3>' +
    text(k.tip) +
    (!g.booked
      ? row(
          'coach',
          g.coaching ? 'Hide stroke guide' : 'Show stroke guide',
          g.coaching ? g.coachLabel : 'Watch the tool motion on a real lock, then follow the dots.',
          'guide',
          g.coaching ? 'On' : '',
          '',
        )
      : '') +
    '<div class="shop-numbers inspect">' +
    props
      .map(([name, value]) => '<div><strong>' + value + '</strong><span>' + name + '</span></div>')
      .join('') +
    '</div>' +
    row(
      'journal',
      'Technique journal',
      progressLine(s.techniques),
      'album',
      s.techniques + ' / ' + tools.length,
    ) +
    title(g.openBrief ? 'Your interpretation' : 'Suggested order') +
    guide +
    title('Pointer & touch') +
    text(
      'Drag a tool through the hair. Rotate the chair by dragging the background, or hold Shift and drag anywhere. Drag vertically to recline. Pinch or scroll to zoom. Choose a section to protect the rest.',
    ) +
    text(
      'Choose Apply to all for one assisted pass through the scalp, or select a smaller zone. Freehand scissors cut at your pointer. A section must be unclipped before you can work on it.',
    ) +
    title('Keyboard') +
    text(
      'Use the arrow keys to turn and raise the chair, 1–5 for tool groups, [ and ] to switch tools, + and − to zoom, Space for an assisted pass, Ctrl or ⌘ + Z to undo, and P to save a photograph.',
    ) +
    title('Headset') +
    text(
      'Point and press the trigger or pinch to use the tool. Squeeze the other controller and move it to turn or raise the chair. Grab a tool from the tray or point and press. Use the arrows for another drawer. A or X cycles tools. B or Y summons or hides both the tablet and tray. Use the left stick to move and the right stick to turn. See Settings for seated calibration and assistance.',
    ) +
    btn('close', 'Back to the chair', 'check', 'btn gold wide')
  )
}

export function preferences(g) {
  const p = g.prefs
  const toggle = (key, name, caption) => switcher('pref ' + key, name, p[key], caption)
  const range = (key, name) => slider('pref-' + key, name, Math.round(p[key] * 100), 0, 100, 1, '%')
  const pick = (key, caption, list) =>
    title(caption) + tabs(caption, list, p[key], (i) => 'set ' + key + ' ' + i)
  return (
    toggle('guide', 'Guided styling', 'Prepare the first tool in each appointment.') +
    toggle('coaching', 'Stroke guide', 'Demonstrate the selected tool on the hair. Press G to toggle.') +
    toggle('precision', 'Precision assistance', 'Wider contact and remote tools in a headset.') +
    toggle('mirror', 'Live reflection', 'Show the client’s back in the studio mirror.') +
    pick('quality', 'Hair detail', ['Light', 'Balanced', 'High']) +
    title('Sound & touch') +
    range('volume', 'Master volume') +
    toggle('voice', 'Voices', 'Hear the front desk, clients and Odette. Instructions stay visible.') +
    range('effects', 'Sound effects') +
    pick('music', 'Radio', records) +
    range('score', 'Music') +
    pick('ambience', 'Background', ambienceNames) +
    range('room', 'Room ambience') +
    range('haptics', 'Haptic strength') +
    title('Comfort') +
    toggle('lowMotion', 'Reduce motion', 'Instant chair changes and fewer particles.') +
    toggle('largeText', 'Larger text', 'Increase the size of labels and instructions.') +
    toggle('contrast', 'High contrast', 'Use opaque backgrounds behind controls.') +
    title('Headset') +
    toggle('seated', 'Seated mode', 'Keep the chair and tablet within easy reach.') +
    toggle('tray', 'Tool tray', 'Pick up instruments beside your working hand.') +
    pick('hand', 'Tool hand', ['Right', 'Left']) +
    pick('movement', 'Movement', ['Both', 'Smooth', 'Teleport', 'Stationary']) +
    pick('turn', 'Turning', ['Snap 30°', 'Snap 45°', 'Smooth']) +
    slider('reach', 'Reach extension', Math.round(p.reach * 100), 0, 40, 1, ' cm') +
    slider('panelSize', 'Tablet size', Math.round(p.panelSize * 100), 70, 150, 5, '%') +
    title('Data') +
    text(
      'Appointments and portfolio photos stay in this browser. Download a backup to take your salon to another device.',
    ) +
    '<div class="foot-actions">' +
    btn('export', 'Export save', 'download') +
    btn('import', 'Import save', 'album') +
    '</div>' +
    btn('guide', 'How to play', 'guide', 'btn wide') +
    '<a class="btn wide" href="./">Return to the website</a>'
  )
}

export function chair(g) {
  const c = g.e.controls
  const rotate = (label, angle) => btn('angle ' + angle, label, '', 'chip')
  return (
    text('Turn the chair to reach the sides and back, or drag the empty space beside your client.') +
    title('View') +
    '<div class="pills wrap">' +
    rotate('Front', 0) +
    rotate('Left', 90) +
    rotate('Back', 180) +
    rotate('Right', -90) +
    '</div>' +
    slider('yaw', 'Rotation', Math.round((((c[0] * 180) / Math.PI + 540) % 360) - 180), -180, 180, 1, '°') +
    slider('height', 'Chair height', Math.round(c[1] * 100), 109, 158, 1, ' cm') +
    slider('tilt', 'Recline', -Math.round((c[2] * 180) / Math.PI), -42, 40, 1, '°') +
    slider('zoom', 'Zoom', Math.round(g.magnify * 100), 58, 184, 1, '%') +
    switcher('mirror', 'Side mirror', g.mirrorView, 'View both sides of the style at once.', 'mirror') +
    '<div class="foot-actions">' +
    btn('resetChair', 'Reset', 'rotate') +
    btn('close', 'Done', 'check', 'btn gold') +
    '</div>'
  )
}

export function cameraViews(side) {
  return tabs(
    'View angle',
    angles.map((side) => side.label),
    side,
    (i) => 'viewAngle ' + i,
  )
}
export function comparison({ before, after }, left = 'Before', right = 'After') {
  return (
    '<figure class="compare"><img alt="' +
    esc(right) +
    '" src="' +
    after +
    '"><img class="original" alt="' +
    esc(left) +
    '" src="' +
    before +
    '"><span>' +
    esc(left) +
    '</span><span>' +
    esc(right) +
    '</span><i>' +
    icon('left', 15) +
    icon('right', 15) +
    '</i><input type="range" min="0" max="100" value="45" aria-label="Compare ' +
    esc(left) +
    ' and ' +
    esc(right) +
    '" data-range="compare"></figure>'
  )
}

export function receipt(app) {
  const g = app.game,
    s = g.studio,
    r = s.receipt,
    v = g.visit
  if (!r) return ''
  const figures = g.career
    ? '<div class="payout">' +
      [
        ['Service', r.service],
        ['Tip', r.tip - (r.loyalty || 0) - (r.bonus || 0) - (r.house || 0)],
        [r.bonus ? wishes[r.wish].label : '', r.bonus],
        ['Full shift', r.house],
        ['Loyalty', r.loyalty],
        ['Team', r.team],
        ['Retail', r.retail],
      ]
        .filter(([, v]) => v > 0)
        .map(([k, x]) => '<span>' + k + ' ' + money(x) + '</span>')
        .join('') +
      '<b>' +
      money(r.total) +
      ' · +' +
      r.xp +
      ' XP</b></div>' +
      (s.data.shift
        ? '<p class="shift">Client ' +
          s.data.shift.served +
          ' of ' +
          SHIFT +
          ' this shift · ' +
          money(s.data.shift.tips) +
          ' in tips</p>'
        : '')
    : ''
  const scores = g.relaxed
    ? ''
    : '<div class="score-blurb"><strong>' +
      r.score +
      '<small>/100</small></strong><div class="two"><b>' +
      (r.passed ? 'Brief met' : 'Keep practicing') +
      '</b><small>Target ' +
      v.target +
      ' · Best ' +
      s.data.best[v.mode] +
      '</small></div></div>'
  const detail = g.relaxed
    ? ''
    : '<div class="scores">' +
      [
        ['Precision', s.grade.precision],
        ['Care', s.grade.care],
        ['Creativity', s.grade.creativity],
      ]
        .map(([k, v]) => '<div><span>' + k + '</span>' + bar(v) + '<b>' + pct(v) + '</b></div>')
        .join('') +
      '</div>'
  return (
    '<div class="reveal">' +
    '<div class="view-finder">' +
    comparison(app.reveal) +
    cameraViews(app.reveal.side) +
    '</div>' +
    '<div class="receipt-detail">' +
    scores +
    '<p class="request">“' +
    esc(response(g)) +
    '”</p>' +
    detail +
    figures +
    invitation(s, true) +
    '</div></div>' +
    '<div class="foot-actions">' +
    btn('photo', 'Save look', 'camera') +
    btn('next', s.advanceLabel, 'next', 'btn gold') +
    '</div>'
  )
}
export function portfolioSheet(app) {
  if (app.error)
    return text('Photos are unavailable in this browser. You can still play and use the backup controls.')
  if (!app.photos) return text('Opening your portfolio…')
  if (!app.photos.length)
    return (
      '<div class="empty">' +
      icon('camera', 38) +
      '<h3>Your first look</h3><p>Save a photo from the chair to create a before-and-after pair. You can reopen the style in Creative mode.</p>' +
      btn('photo', 'Save current look', 'camera', 'btn gold') +
      '</div>'
    )
  return (
    '<div class="gallery">' +
    app.photos
      .map((p, i) =>
        btn(
          'look ' + i,
          '<img alt="" loading="lazy" src="' +
            p.after +
            '"><strong>' +
            esc(p.name) +
            '</strong><span>' +
            new Date(p.when).toLocaleDateString() +
            '</span>',
          '',
          'look',
        ),
      )
      .join('') +
    '</div>'
  )
}
export function lookSheet(p) {
  return (
    comparison(p) +
    '<div class="foot-actions">' +
    btn('signature', 'Edit in Creative', 'brush', 'btn gold') +
    '<a class="btn" href="' +
    p.after +
    '" download="velour-look.jpg">' +
    icon('download', 17) +
    ' Download</a></div>' +
    '<div class="foot-actions">' +
    btn('renameLook', 'Rename', 'tint', 'text-btn') +
    btn('deleteLook', 'Remove', 'trash', 'text-btn') +
    '</div>'
  )
}
