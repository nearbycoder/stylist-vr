import {
  cameraViews,
  comparison,
  appointments,
  gameModes,
  guide,
  journal,
  preferences,
  chair,
  receipt,
  portfolioSheet,
  lookSheet,
} from './visits.js'
import { management, nameForm } from './shop.js'
import { brief } from './appointment.js'
import { formulaSheet, formulaEdit } from './formulas.js'
import { settingsSheet, accessorySheet } from './workbench.js'
import { btn, compact, title, text, row, disabled, $ } from './dom.js'
import { icon, esc } from './icons.js'
import { clients, recipes, services, personalities } from '../../content/catalog.js'
import { taskName } from '../../content/techniques.js'
import { portfolio, suggestedAngle } from '../host/portfolio.js'

function reference(app) {
  const g = app.game
  const v = g.visit,
    p = clients[v.client],
    r = recipes[v.recipe]
  return (
    '<div class="reference"><div class="view-finder">' +
    (app.overlay
      ? comparison(app.study, 'My work', 'Request')
      : '<img src="' + app.study.after + '" alt="3D style reference for ' + esc(p.name) + '">') +
    cameraViews(app.study.side) +
    btn('referenceCompare', app.overlay ? 'Show request' : 'Compare my work', 'eye', 'btn wide') +
    '</div><div><p class="eyebrow">' +
    esc(p.name) +
    ' · ' +
    personalities[p.personality][0] +
    '</p><p class="request">“' +
    esc(r.request) +
    '”</p>' +
    v.tasks.map((t, i) => row('prepare ' + i, taskName(t), '', 'sparkle')).join('') +
    '</div></div>'
  )
}
function bookingExit(app) {
  return (
    text(
      app.game.studio.party && !app.game.studio.party.complete
        ? 'Changing bookings ends this event and clears its unfinished scorecard. Photos in your portfolio will stay.'
        : 'Your current work will be replaced. You can save this look to your portfolio before changing clients.',
    ) +
    '<div class="foot-actions">' +
    btn('photo', 'Save look', 'camera') +
    btn('go', 'Change client', 'next', 'btn gold') +
    '</div>'
  )
}
function noXR(g) {
  return (
    '<div class="empty">' +
    icon('vr', 48) +
    '<h3>Headset play</h3>' +
    text(
      'Open this page in Meta Quest Browser on Quest 3 or 3S, or Chrome on Android XR. Allow immersive play, then choose Enter VR.',
    ) +
    '<code>' +
    esc(location.href) +
    '</code>' +
    text(
      'This browser hasn’t opened an immersive VR session. You can play every mode with a mouse, keyboard or touch.',
    ) +
    (g.vrAvailable
      ? btn('retryXR', 'Try again', 'vr', 'btn gold')
      : btn('close', 'Continue here', 'check', 'btn gold')) +
    '</div>'
  )
}
function content(app, key) {
  const g = app.game,
    v = g.visit,
    r = recipes[v.recipe],
    person = clients[v.client]
  switch (key) {
    case 'brief':
      return ['Appointment', brief(g, true)]
    case 'reference':
      return [r.name, reference(app)]
    case 'modes':
      return ['Game modes', gameModes(g)]
    case 'appointments': {
      const current = g.studio.canRestart
        ? row('restoreLook', 'Restore original look', person.name + ' · Keep this appointment', 'rotate')
        : ''
      return [[1, 8].includes(v.mode) ? 'Choose a client' : 'Booking book', current + appointments(app)]
    }
    case 'restoreLook':
      return [
        'Restore the original look?',
        text(
          'Return to ' +
            person.name +
            '’s arrival style. This keeps the same appointment and your photos.' +
            (g.career ? ' Products already opened stay available for this visit.' : '') +
            ' You can undo this change.',
        ) +
          '<div class="foot-actions">' +
          btn('close', 'Keep styling', 'shears') +
          btn('confirmRestore', 'Restore look', 'rotate', 'btn gold') +
          '</div>',
      ]
    case 'confirm':
      return ['Change client?', bookingExit(app)]
    case 'salon':
      return [g.career ? 'My salon' : 'Studio design', management(app)]
    case 'rename':
    case 'line':
      return [key === 'rename' ? 'Name your salon' : 'Name your line', nameForm(app, key)]
    case 'formulas':
      return ['Formula book', formulaSheet(g)]
    case 'formulaEdit':
      return ['Edit formula', formulaEdit(app)]
    case 'options':
      return [g.tool.name, settingsSheet(app)]
    case 'accessories':
      return ['Finishing touches', accessorySheet(g)]
    case 'preferences':
      return ['Settings', preferences(g)]
    case 'chair':
      return ['Salon chair', chair(g)]
    case 'journal':
      return ['Technique journal', journal(g)]
    case 'guide':
      return ['Styling guide', guide(g)]
    case 'portfolio':
      return ['Portfolio', portfolioSheet(app)]
    case 'look':
      return [esc(app.photo.name), lookSheet(app.photo)]
    case 'renameLook':
      return [
        'Name this look',
        '<form id="name-form" data-field="photo"><label>Signature style<input name="name" value="' +
          esc(app.photo.name) +
          '" maxlength="50" autofocus required></label><button class="btn gold wide">Save name</button></form>',
      ]
    case 'deleteLook':
      return [
        'Remove photo?',
        text('This removes the pair of photos and their saved style from your local portfolio.') +
          '<div class="foot-actions">' +
          btn('lookBack', 'Keep photo') +
          btn('delete', 'Remove', 'trash', 'btn gold') +
          '</div>',
      ]
    case 'receipt':
      return [esc(person.name) + '’s transformation', receipt(app)]
    case 'noXR':
      return ['Velour XR', noXR(g)]
    case 'finish':
      return [
        'Ready to reveal?',
        text(
          'Finish the appointment and see the result. You won’t be able to edit the client’s hair afterward.',
        ) +
          (g.studio.stats[0].wet > 0.23
            ? text('There is still water in the hair. A dry finish helps the care score.')
            : '') +
          '<div class="foot-actions">' +
          btn('close', 'Keep styling') +
          btn('settle', 'Reveal look', 'check', 'btn gold') +
          '</div>',
      ]
    case 'restock':
      return [
        'Restock',
        text(
          'You need ' +
            esc(services[g.tool.product]?.toLowerCase()) +
            ' to use this tool in Career. One unit covers the whole appointment.',
        ) + btn('buyProduct', 'Buy for $' + g.e.price(0, g.tool.product), 'store', 'btn gold wide'),
      ]
    case 'training':
      return [
        'Professional tools',
        text(
          'Complete career appointments to earn XP. Upgrade your kit in My salon to unlock more tools. You can also try every tool in Creative mode.',
        ) +
          '<div class="foot-actions">' +
          btn('salon', 'My salon', 'store', 'btn gold') +
          btn('mode 1', 'Creative', 'sparkle') +
          '</div>',
      ]
    default:
      return ['Velour', '']
  }
}
export function show(app, key, keepScroll = false) {
  const d = $('sheet'),
    g = app.game
  if (g.xr) return
  if (key === 'options' && app.sheet !== 'options') {
    app.bucket = 0
  }
  if (key === 'portfolio' && !keepScroll) {
    app.error = false
    app.photos = null
    portfolio
      .all()
      .then(
        (items) => {
          app.photos = items
        },
        () => {
          app.error = true
        },
      )
      .finally(() => {
        if (app.sheet === 'portfolio') show(app, key, true)
      })
  }
  if (key === 'reference' && !keepScroll) {
    const side = suggestedAngle(g.visit)
    app.overlay = false
    app.study = { side, after: g.photographer.study('target', side) }
  }
  if (key === 'receipt' && app.reveal?.visit !== g.visit)
    app.reveal = g.photographer.reveal(suggestedAngle(g.visit))
  const prev = keepScroll ? d.querySelector('article.sheet-content')?.scrollTop || 0 : 0
  if (!d.open) {
    g.input.cancel()
    g.blocked = true
  }
  const [name, body] = content(app, key)
  d.className = 'dialog sheet-' + key
  app.sheet = key
  const intro =
    key === 'receipt' ? 'Before & after' : key === 'options' ? 'Workstation' : 'Velour Hair Studio'
  d.innerHTML =
    '<div class="sheet-heading"><div><div class="eyebrow">' +
    intro +
    '</div><h2 id="sheet-title">' +
    name +
    '</h2></div>' +
    compact('close', 'Close dialog', 'close') +
    '</div><article class="sheet-content">' +
    body +
    '</article>'
  d.setAttribute('aria-labelledby', 'sheet-title')
  if (!d.open) d.showModal()
  d.querySelector('article.sheet-content').scrollTop = prev
  if (!keepScroll) d.querySelector('input[autofocus]')?.focus()
}
export function hide(app) {
  const d = $('sheet')
  if (d.open) d.close()
  app.sheet = null
  app.game.blocked = false
}
