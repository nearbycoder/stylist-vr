import './base.css'
import './play.css'
import { Runtime } from './host/runtime.js'
import { portfolio } from './host/portfolio.js'
import { exportSave, importSave } from './host/backup.js'
import { setupBowl, updateBowl } from './ui/formulas.js'
import { kitBar, setToolAttribute } from './ui/workbench.js'
import { header, brief, mini, actions, hint, tasks, rating, wishText } from './ui/appointment.js'
import { show, hide } from './ui/sheets.js'
import { Tablet } from './ui/tablet.js'
import { fillIcons, esc, icon } from './ui/icons.js'
import { $, btn, clock, text } from './ui/dom.js'
import { clients, groups, modes, tools, zoneName } from '../content/catalog.js'
import { toolDefault, instructions, unfinished } from '../content/techniques.js'

const dialogs = [
  'modes',
  'appointments',
  'restoreLook',
  'reference',
  'guide',
  'journal',
  'options',
  'brief',
  'chair',
  'portfolio',
  'accessories',
  'receipt',
  'preferences',
  'rename',
  'line',
  'renameLook',
  'formulas',
  'deleteLook',
]
const activeEl = (e) => e.target.closest('button[data-action]')
class StudioUI {
  constructor(game) {
    this.game = game
    this.caption = document.createElement('div')
    this.caption.id = 'desk-caption'
    this.caption.setAttribute('role', 'status')
    this.category = game.tool.category
    this.shopTab = 0
    this.sheet = null
    this.connect()
    this.refresh()
    game.on((key, value) => this.event(key, value))
    game.tablet = new Tablet(game)
    if (game.booked) this.show('receipt')
  }
  paintPrefs() {
    const { prefs: p } = this.game
    document.body.classList.toggle('large', p.largeText)
    document.body.classList.toggle('contrast', p.contrast)
    document.body.classList.toggle('calm', p.lowMotion)
  }
  refresh() {
    const g = this.game
    this.paintPrefs()
    this.category = g.tool.category
    $('top').innerHTML = header(g)
    $('booking').innerHTML = brief(g)
    $('booking').className = 'glass'
    this.timer()
    this.controls()
    this.workbench()
    $('mini').innerHTML = mini(g)
    this.tip()
    $('view').classList.toggle('done', g.booked)
  }
  controls() {
    $('actions').innerHTML = actions(this.game)
  }
  tip() {
    $('tip').innerHTML = hint(this.game)
  }
  timer() {
    const g = this.game,
      time = $('timer')
    time.hidden = !g.timed || g.booked
    if (!time.hidden) {
      const left = g.visit.limit - g.studio.grade.seconds
      time.classList.toggle('hurry', left < 15)
      time.innerHTML =
        icon('clock', 17) + clock(Math.ceil(left)) + ' <span>Target ' + g.visit.target + '</span>'
    }
  }
  workbench() {
    const g = this.game
    $('bench').innerHTML = g.booked
      ? '<div class="glass final-buttons">' +
        btn('photo', 'Save look', 'camera') +
        btn('next', g.studio.advanceLabel, 'next', 'btn gold') +
        '</div>'
      : kitBar(g, this.category)
    if (!this.sheet) $('bench').prepend(this.caption)
    const selected = $('bench').querySelector('.implement.selected')
    if (selected?.parentNode.scrollWidth > selected?.parentNode.clientWidth)
      selected.parentNode.scrollLeft = selected.offsetLeft - 80
  }
  show(key, refresh = false) {
    show(this, key, refresh)
    $('sheet').querySelector('.sheet-heading')?.after(this.caption)
  }
  close() {
    hide(this)
    $('bench').prepend(this.caption)
  }
  redraw() {
    if (this.sheet) this.show(this.sheet, true)
  }
  event(key, value) {
    const g = this.game
    if (key === 'wish' || key === 'progress') {
      for (const el of document.querySelectorAll('.wish')) el.innerHTML = wishText(g.studio)
      if (key === 'wish') {
        if (g.handsOn) g.hands.card.dirty = true
        if (g.xr && g.tablet?.page === 'brief') g.tablet.refresh(key)
      }
    }
    if (g.handsOn && ['booking', 'edit', 'finish', 'tool', 'preferences', 'lamp', 'redraw'].includes(key))
      g.hands.refresh()
    if (
      g.xr &&
      [
        'booking',
        'edit',
        'finish',
        'purchase',
        'tool',
        'preferences',
        'photo',
        'redraw',
        'lamp',
        'lampCount',
        'strokeGuide',
      ].includes(key)
    )
      g.tablet?.refresh(key)
    if (key === 'booking') {
      const url = new URL(location.href)
      if (url.searchParams.get('mode') !== String(g.visit.mode)) {
        url.searchParams.set('mode', String(g.visit.mode))
        history.replaceState(null, '', url)
      }
    }
    if (key === 'booking' || key === 'purchase' || key === 'preferences') {
      this.refresh()
    } else if (key === 'xr') {
      this.close()
      if (value) this.door(false)
      if (!value) this.refresh()
    } else if (key === 'desk') {
      this.caption.textContent = value ? 'Front desk · ' + value : ''
      if (g.hands) g.hands.card.dirty = g.hands.board.dirty = true
      if (g.tablet) g.tablet.pending = true
    } else if (key === 'notice') {
      if (g.xr) g.tablet?.notice(value)
      if (g.handsOn) g.hands.board.notice(value)
      const t = $('toast')
      t.textContent = value
      t.classList.add('visible')
      clearTimeout(this.toastTimer)
      this.toastTimer = setTimeout(() => t.classList.remove('visible'), 2650)
    } else if (key === 'lamp' || key === 'lampCount') {
      if (key === 'lamp') {
        this.controls()
        $('mini').innerHTML = mini(g)
      } else if (g.inspecting) {
        const status = $('mini').querySelector('.two small')
        if (status) status.textContent = g.inspectionLabel
      }
      this.tip()
    } else if (key === 'strokeGuide') {
      this.tip()
      $('mini').innerHTML = mini(g)
    } else if (key === 'tool') {
      if (g.inspecting || g.coaching) {
        this.tip()
        $('mini').innerHTML = mini(g)
      }
      this.category = g.tool.category
      this.workbench()
    } else if (key === 'capabilities' || key === 'connecting') {
      if (key === 'capabilities' && g.vrAvailable && !g.xr && !g.connecting) this.door(true)
      $('top').innerHTML = header(g)
    } else if (key === 'tick') {
      this.timer()
      this.tip()
    } else if (key === 'progress') {
      this.timer()
      if ($('tasks')) $('tasks').innerHTML = tasks(g)
      $('booking').querySelector('.grade').innerHTML = rating(g)
      $('booking').querySelector('.finish').disabled = !g.studio.grade.work
      $('mini').innerHTML = mini(g)
      this.tip()
    } else if (key === 'edit') {
      this.controls()
    } else if (key === 'finish') {
      this.refresh()
      if (!g.xr) this.show('receipt')
    } else if (key === 'flash') {
      $('flash').animate?.([{ opacity: 0.46 }, { opacity: 0 }], { duration: g.prefs.lowMotion ? 1 : 310 })
    } else if (key === 'photo' && this.sheet === 'portfolio') this.show('portfolio')
    else if (key === 'download' && !g.xr) {
      this.photo = value
      this.show('look')
    } else if (key === 'xrError') {
      this.show('noXR')
    } else if (key === 'training' || key === 'restock') {
      if (!g.xr) this.show(key)
    }
  }
  book(job) {
    const g = this.game
    this.nextJob = job
    if (g.studio.changingBooking) this.show('confirm')
    else this.dispatch('go')
  }
  connect() {
    setupBowl(this)
    document.addEventListener('click', (e) => {
      const key = activeEl(e)?.dataset.action
      if (key) this.dispatch(key)
      else if (e.target === $('sheet')) {
        const d = e.target.getBoundingClientRect()
        if (e.clientX < d.left || e.clientX > d.right || e.clientY < d.top || e.clientY > d.bottom)
          this.close()
      }
    })
    document.addEventListener('keydown', (e) => this.keys(e))
    document.addEventListener('change', (event) => {
      const el = event.target
      if (el.dataset.select) this.dispatch(el.dataset.select + ' ' + el.value)
      if (el.hasAttribute('data-color')) {
        this.dispatch('pigment ' + parseInt(el.value.slice(1), 16))
      }
      if (el.dataset.range && this.sheet === 'options') this.redraw()
    })
    document.addEventListener('input', (event) => this.range(event.target))
    $('sheet').addEventListener('cancel', (e) => {
      e.preventDefault()
      this.close()
    })
    $('sheet').addEventListener('submit', async (e) => {
      e.preventDefault()
      const field = e.target.dataset.field
      const name = new FormData(e.target)
        .get('name')
        ?.trim()
        .slice(0, field === 'photo' ? 50 : 28)
      if (!name) return
      if (field === 'formula') {
        if (this.game.studio.formulas.rename(this.formulaIndex, name)) this.game.persist()
        this.show('formulas')
      } else if (field === 'photo') {
        this.photo.name = name
        await portfolio.save(this.photo)
        this.show('look')
      } else {
        this.game.studio.data[field] = name
        this.game.persist()
        this.show('salon')
      }
    })
    document.querySelector('.restore-ui').innerHTML = icon('close')
  }
  range(el) {
    const key = el.dataset.range
    if (!key) return
    const value = Number(el.value),
      g = this.game,
      c = g.e.controls
    if (key === 'compare') {
      el.parentNode.style.setProperty('--split', value + '%')
      return
    }
    const output = el.parentNode.querySelector('output')
    if (output) output.textContent = value + (el.dataset.unit || '')
    if (key === 'yaw') c[0] = (value * Math.PI) / 180
    else if (key === 'height') c[1] = value / 100
    else if (key === 'tilt') c[2] = (-value * Math.PI) / 180
    else if (key === 'zoom') g.zoom(value / 100)
    else if (key === 'ratio') {
      g.mixFormula({ ratio: value })
      updateBowl(g)
    } else if (key.startsWith('pref-')) g.preference(key.slice(5), value / 100)
    else if (['reach', 'panelSize'].includes(key)) g.preference(key, value / 100)
    else setToolAttribute(g, key, value)
  }
  keys(e) {
    const g = this.game
    if (this.sheet || g.xr || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return
    if (e.key === 'Escape' && g.immersive) {
      this.dispatch('hide')
      return
    }
    if (e.target.tagName === 'BUTTON' && ['Enter', ' '].includes(e.key)) return
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault()
        g.travel(e.shiftKey ? 1 : -1)
      }
      return
    }
    if (e.altKey) return
    const key = e.key.toLowerCase()
    if (key === 'arrowleft') g.chair(-0.24)
    else if (key === 'arrowright') g.chair(0.24)
    else if (key === 'arrowup') g.chair(0, 0.025)
    else if (key === 'arrowdown') g.chair(0, -0.025)
    else if (key === '=' || key === '+') g.zoom(g.magnify + 0.09)
    else if (key === '-') g.zoom(g.magnify - 0.09)
    else if (key === '0') g.resetChair()
    else if (key === 'p') this.dispatch('photo')
    else if (key === 'i' && !e.repeat) this.dispatch('inspect')
    else if (key === 'g' && !e.repeat) this.dispatch('coach')
    else if (key === 'm') this.dispatch('mirror')
    else if (key === '?') this.dispatch('guide')
    else if (key === '[' || key === ']') g.cycle(key === '[' ? -1 : 1)
    else if (['1', '2', '3', '4', '5'].includes(key)) this.dispatch('group ' + groups[+key - 1])
    else if (key === ' ' && !e.repeat) g.section()
    else return
    e.preventDefault()
  }
  async dispatch(value) {
    const [key, raw, other] = value.split(' '),
      id = Number(raw),
      g = this.game,
      s = g.studio
    if (
      key === 'brief' &&
      document.body.classList.contains('collapsed') &&
      innerWidth > 759 &&
      innerHeight > 615
    ) {
      document.body.classList.remove('collapsed')
      return
    }
    if (dialogs.includes(key)) {
      this.show(key)
      return
    }
    switch (key) {
      case 'close':
        this.close()
        break
      case 'confirmRestore':
        this.close()
        g.reset()
        break
      case 'mode':
        this.close()
        g.switchMode(id)
        if (g.booked) this.show('receipt')
        break
      case 'invite':
        this.book(s.invite(id))
        break
      case 'take':
        this.book(s.queue()[id])
        break
      case 'client':
        this.book(s.offer(g.visit.mode, null, id))
        break
      case 'go':
        this.close()
        g.next(this.nextJob)
        break
      case 'refresh':
        s.queue(true)
        this.redraw()
        break
      case 'next':
        if (s.party?.complete) this.show('appointments')
        else {
          this.close()
          g.next()
        }
        break
      case 'group': {
        const first = tools.find((t) => t.category === raw && (!g.career || t.tier <= s.account.tier))
        if (first) g.choose(first.id)
        else {
          this.category = raw
          this.workbench()
        }
        break
      }
      case 'tool':
        if (id === g.tool.id) this.show('options')
        else g.choose(id)
        break
      case 'section':
        g.section()
        break
      case 'care':
        this.close()
        g.prepare()
        break
      case 'prepare':
        this.close()
        g.prepare(id)
        break
      case 'step':
        this.close()
        g.choose(instructions(g.visit)[id])
        break
      case 'defaultTool':
        g.choose(toolDefault(g.tool.id))
        this.bucket = 0
        this.redraw()
        break
      case 'pigmentSide':
        this.bucket = id
        this.redraw()
        break
      case 'pigment':
        g.mixFormula(this.bucket ? { b: id, ratio: g.formula.ratio || 50 } : { a: id })
        this.redraw()
        break
      case 'clearMix':
        this.bucket = 0
        g.mixFormula({ ratio: 0 })
        this.redraw()
        break
      case 'saveFormula':
        if (g.saveFormula() < 0) this.sheetNotice('Your book is full. Remove a shade to make space.')
        else this.show('formulas')
        break
      case 'formulaEdit':
        this.formulaIndex = id
        this.show('formulaEdit')
        break
      case 'formulaRemove':
        if (window.confirm('Remove this formula from your book? Saved looks will keep their colors.')) {
          if (s.formulas.remove(this.formulaIndex)) g.persist()
          this.show('formulas')
        }
        break
      case 'pour':
        g.mixFormula(s.formulas.entries[id])
        this.show('options')
        break
      case 'wear':
        g.wear(id)
        this.redraw()
        break
      case 'finish':
        if ((s.grade.score >= g.visit.target && (g.freedom || !unfinished(s.stats[0]))) || g.relaxed)
          g.finish()
        else this.show('finish')
        break
      case 'settle':
        g.finish()
        break
      case 'redo':
        g.travel(1)
        break
      case 'undo':
        g.travel(-1)
        break
      case 'referenceCompare':
        this.overlay = !this.overlay
        if (this.overlay && !this.study.before)
          this.study.before = g.photographer.study('after', this.study.side)
        this.redraw()
        break
      case 'viewAngle':
        if (this.sheet === 'receipt') this.reveal = g.photographer.reveal(id)
        else {
          this.study = { side: id, after: g.photographer.study('target', id) }
          if (this.overlay) this.study.before = g.photographer.study('after', id)
        }
        this.redraw()
        break
      case 'photo':
        await g.photograph('', this.sheet === 'receipt' ? this.reveal.side : null)
        if (this.sheet === 'receipt') this.show('portfolio')
        break
      case 'look':
        this.photo = this.photos[id]
        this.show('look')
        break
      case 'lookBack':
        this.show('look')
        break
      case 'delete':
        await portfolio.remove(this.photo.id)
        this.show('portfolio')
        break
      case 'signature':
        this.close()
        g.loadSignature(this.photo)
        break
      case 'salon':
        this.shopTab = 0
        this.show(key)
        break
      case 'shopTab':
        this.shopTab = id
        this.redraw()
        break
      case 'buy':
        if (g.purchase(id, Number(other))) this.redraw()
        else this.sheetNotice('Insufficient funds')
        break
      case 'buyProduct':
        if (g.purchase(0, g.tool.product)) this.close()
        else this.sheetNotice('Insufficient funds')
        break
      case 'set':
        g.preference(raw, +other)
        this.redraw()
        break
      case 'pref':
        g.preference(raw, !g.prefs[raw])
        this.redraw()
        break
      case 'angle':
        g.e.controls[0] = (id * Math.PI) / 180
        this.redraw()
        break
      case 'resetChair':
        g.resetChair()
        this.redraw()
        break
      case 'rehearse':
        this.close()
        g.rehearse(id)
        break
      case 'coach':
        if (!g.booked) {
          this.close()
          g.preference('coaching', !g.prefs.coaching)
          if (!g.coaching) g.notice('Stroke guide off')
        }
        break
      case 'inspect':
        g.inspect()
        break
      case 'mirror':
        g.mirrorView = !g.mirrorView
        if (g.mirrorView && !g.prefs.mirror) g.preference('mirror', true)
        g.layout()
        this.controls()
        this.redraw()
        break
      case 'fold':
        document.body.classList.add('collapsed')
        break
      case 'hide':
        g.immersive = !g.immersive
        document.body.classList.toggle('immersive', g.immersive)
        document.querySelector('.restore-ui').hidden = !g.immersive
        g.layout()
        break
      case 'flat':
        this.door(false)
        break
      case 'xr':
      case 'retryXR':
        this.close()
        if (!navigator.xr) this.show('noXR')
        else await g.enterXR()
        break
      case 'export':
        try {
          await exportSave(g)
        } catch {
          this.sheetNotice('Backup unavailable. Check browser storage.')
        }
        break
      case 'import': {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = '.json'
        input.onchange = async () => {
          if (input.files.length)
            try {
              await importSave(g, input.files[0])
            } catch {
              this.sheetNotice('Unable to load this backup.')
            }
        }
        input.click()
        break
      }
      default:
        setToolAttribute(g, key, id)
        this.redraw()
    }
  }
  // A headset browser opens on the way in, not on a screen full of controls.
  door(open) {
    const first = this.game.prefs.lesson < 99
    document.body.classList.toggle('at-door', open)
    const door = $('door')
    door.hidden = !open
    if (!open) return
    door.innerHTML =
      '<div class="eyebrow">Velour Hair Studio</div><h1>' +
      (first ? 'Your first client is waiting.' : 'Welcome back.') +
      '</h1><p>' +
      (first
        ? 'Use your own hands, or your controllers. Odette will show you the rest.'
        : 'Your chair is ready.') +
      '</p>' +
      btn('xr', 'Enter the salon', 'vr', 'btn gold') +
      btn('flat', 'Play on this screen instead', '', 'toplink')
  }
  sheetNotice(message) {
    const status = $('sheet').querySelector('.eyebrow')
    if (status) status.textContent = message
  }
}
fillIcons()
const mode = new URLSearchParams(location.search).get('mode')
try {
  const game = await Runtime.start($('view'), mode !== null && modes[Number(mode)] ? Number(mode) : null)
  const ui = new StudioUI(game)
  // Lets the browser console and the playtests read the running salon.
  $('view').game = game
  $('loading').hidden = true
  if (game.saves?.message) game.notice(game.saves.message)
  else if (!game.saved) game.notice('Browser storage is unavailable. This session is in memory only.')
} catch (error) {
  console.error(error)
  $('loading').innerHTML =
    '<div class="error"><h1>Can’t open the studio</h1><p>' +
    esc(error.message) +
    '</p><a class="btn gold" href="./">Back to Velour</a></div>'
}
