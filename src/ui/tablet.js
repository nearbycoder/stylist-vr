import { ambienceNames, records } from '../host/sound.js'
import {
  clients,
  colors,
  colorName,
  groups,
  modes,
  recipes,
  tools,
  services,
  zoneName,
  techniques,
} from '../../content/catalog.js'
import {
  instructions,
  careCue,
  matched,
  moodCue,
  toolSummary,
  taskName,
  cuts,
  guards,
  beardShapes,
  temperatures,
  patternNames,
  toolDefault,
} from '../../content/techniques.js'
import { wishStatus } from '../../content/reactions.js'
import { investments, priceText, furniture } from '../../content/management.js'
import { decorPicks } from '../../content/interiors.js'
import { strokeCue, practiceHint, progressLine, marked } from '../../content/practice.js'
import { ornaments, prizeFor, prizeLabel } from '../../content/ornaments.js'
import { eventsFor, partyRole } from '../../content/events.js'
import { ratios, maxFormulas } from '../host/formulas.js'
import { clamp } from '../art/mesh.js'
import { complexionNames } from '../art/hands.js'
import { angles, suggestedAngle, portfolio } from '../host/portfolio.js'
import { money, hex } from './icons.js'
import { response } from './appointment.js'
import { clock } from './dom.js'

const W = 768,
  H = 1024
const sides = ['Right', 'Left'],
  paces = ['Walk + teleport', 'Walk', 'Teleport', 'Off']
const paper = '#fff7ed',
  gold = '#f0c998',
  dim = '#caaeb0'
const action = (label, run, detail = '', on = false, tint = null) => ({ label, run, detail, on, tint })

// No DOM overlay is required inside a headset. The tablet is a 36 by 48 cm
// world-space mesh. Its controls call the exact same methods as pointer input.
export class Tablet {
  constructor(game) {
    this.g = game
    const c = (this.canvas = document.createElement('canvas'))
    c.width = W
    c.height = H
    this.ctx = c.getContext('2d', { alpha: false })
    this.page = 'home'
    this.index = 0
    this.buttons = []
    this.hot = -1
    this.pending = true
    this.photos = []
    this.known = new Map()
    this.last = 0
    this.bucket = 0
    this.pages = []
  }
  navigate(key) {
    if (key === 'home') this.pages = []
    else this.pages.push([this.page, this.index])
    this.page = key
    this.index = 0
    this.hot = -1
    this.pending = true
    if (key === 'portfolio') this.albums()
  }
  async albums() {
    try {
      this.photos = await portfolio.all()
    } catch {
      this.notice('Local photos unavailable')
    }
    this.pending = true
  }
  back() {
    const [page, index] = this.pages.pop() || ['home', 0]
    this.page = page
    this.index = index
    this.pending = true
    this.hot = -1
  }
  refresh(event) {
    if (event === 'finish' || event === 'booking') {
      this.message = null
      this.navigate('home')
    }
    if (event === 'photo') this.albums()
    this.pending = true
  }
  notice(message) {
    this.message = message
    this.until = performance.now() + 2500
    this.pending = true
  }
  study(which, side) {
    const { g } = this
    this.side = side ?? suggestedAngle(g.visit)
    this.which = which ?? (g.booked || g.freedom || g.openBrief ? 'after' : 'target')
    this.still = g.photographer.study(this.which, this.side)
    if (this.page !== 'study') this.navigate('study')
  }
  // Styling happens by hand, so the menu only keeps what a salon does
  // between clients.
  desk(link) {
    const { g } = this
    const s = g.studio
    const more = g.booked
      ? link('Before & after', 'study', 'Five camera angles')
      : link('Tool settings', 'adjust', g.tool.name)
    if (g.booked) more.run = () => this.study()
    return [
      link('Bookings', 'clients', 'Choose your next client'),
      link('My salon', 'salon', money(s.account.cash)),
      link('Game modes', 'modes', modes[g.visit.mode].name),
      link('Portfolio', 'portfolio', 'Your saved looks'),
      more,
      link('Adornments', 'extras', 'Veils, pearls and crowns'),
      link('Technique journal', 'journal', s.techniques + ' / ' + tools.length + ' practiced'),
      action(
        'Lesson with Odette',
        () => {
          g.togglePanel()
          g.lesson.finish(true)
          g.lesson.start(true)
        },
        'Learn the basics again',
      ),
      link('Comfort', 'settings', 'Hands, height and sound'),
      action('Leave the headset', () => g.xr.end()),
    ]
  }
  link(label, page, subtitle = '') {
    return action(label, () => this.navigate(page), subtitle)
  }
  entries() {
    const g = this.g,
      s = g.studio,
      p = g.prefs,
      v = g.visit,
      t = g.settings,
      a = s.account
    const choose = (key, name, list) =>
      action(name, () => g.preference(key, (p[key] + 1) % list.length), list[p[key]])
    const toggle = (key, name) =>
      action(name, () => g.preference(key, !p[key]), p[key] ? 'On' : 'Off', p[key])
    const jump = (target) => () => this.navigate(target)
    const party = s.party
    const go = (job) => () => {
      this.queued = typeof job === 'function' ? job() : job
      if (s.changingBooking) this.navigate('confirm')
      else g.next(this.queued)
    }
    const heading = (title, subtitle, items, image = null, large = false) => ({
      title,
      subtitle,
      items,
      image,
      large,
    })
    const link = this.link.bind(this)
    const style = (name, patch, on = false, desc = '') => action(name, () => g.changeTool(patch), desc, on)
    const grade = s.grade
    const step = (label, fn, dir, text) => [
      action('− ' + label, () => fn(-dir), text),
      action('+ ' + label, () => fn(dir), text),
    ]
    const pct = (n) => Math.round(n * 100) + '%'
    const update = (patch) => g.changeTool(patch)
    if (this.page === 'home') {
      const info = g.relaxed
        ? 'Quiet session'
        : g.freedom
          ? 'Your signature'
          : recipes[v.recipe].name + ' · ' + grade.score + '%'
      const work = g.booked
        ? [
            action(
              s.advanceLabel,
              () => (party?.complete ? this.navigate('clients') : g.next()),
              party ? party.story.name : 'New appointment',
              true,
            ),
            action('Save photo', () => g.photograph()),
            link('Portfolio', 'portfolio'),
            link('Modes', 'modes'),
            link('My salon', 'salon'),
            link('Settings', 'settings'),
            action('Exit VR', () => g.xr.end()),
            action('Before & after', () => this.study(), 'Five camera angles'),
          ]
        : [
            link('Brief', 'brief', info),
            link('Tools', 'tools', g.tool.name),
            link('Tool settings', 'adjust', zoneName(t.zone)),
            link('Sections', 'zones', zoneName(t.zone)),
            link('Chair', 'chair', 'Rotate · raise · recline'),
            link('Clients', 'clients', 'Change booking'),
            action('Undo', () => g.travel(-1), s.undo.length + ' strokes'),
            action('Redo', () => g.travel(1), s.redo.length + ' strokes'),
            action('Save photo', () => g.photograph()),
            action(
              'Finish visit',
              () => this.navigate('finish'),
              g.timed ? 'Target ' + v.target : 'See result',
              true,
            ),
            link('Modes', 'modes'),
            link('My salon', 'salon'),
            link('Portfolio', 'portfolio'),
            link('Adornments', 'extras'),
            link('Comfort', 'settings'),
            link('How to play', 'help'),
            link('Technique journal', 'journal', s.techniques + ' tools practiced'),
            action('Exit VR', () => g.xr.end()),
          ]
      if (g.handsOn)
        return heading(clients[v.client].name + ' · ' + modes[v.mode].name, info, this.desk(link))
      if (party)
        work.splice(
          g.booked ? 2 : 3,
          0,
          link('Scorecard', 'party', party.complete ? party.average + '%' : party.role),
        )
      if (!g.booked && !g.timed)
        work.splice(
          4,
          0,
          action('Apply section', () => g.section(), zoneName(t.zone)),
        )
      const outcome = g.relaxed
        ? 'Session complete'
        : grade.score +
          ' / 100' +
          (g.career
            ? ' · ' + money(s.receipt?.total ?? 0) + ' earned'
            : grade.score >= v.target
              ? ' · Passed'
              : ' · Target ' + v.target)
      return heading(
        clients[v.client].name +
          ' · ' +
          (party ? party.story.name + ' ' + (party.guest + 1) + '/3' : modes[v.mode].name),
        g.booked
          ? outcome + '   ' + response(g)
          : g.inspecting
            ? g.inspectionLabel
            : g.coaching
              ? g.coachLabel
              : toolSummary(t),
        work,
      )
    }
    if (this.page === 'tools') {
      const data = tools
        .filter((x) => x.id !== 21 || v.beard)
        .map((x) => {
          const locked = g.career && x.tier > a.tier
          return action(
            x.name,
            () => {
              if (locked) {
                this.navigate('salon')
                return
              }
              g.choose(x.id)
              this.navigate('adjust')
            },
            locked ? 'Training required' : x.category,
            t.tool === x.id,
          )
        })
      return heading('Tool tray', 'Select a tool, then point and squeeze the trigger or pinch.', data)
    }
    if (this.page === 'brief') {
      const items = v.tasks.map((x, i) =>
        action(
          taskName(x),
          () => {
            g.prepare(i)
            this.navigate('home')
          },
          pct(grade.tasks[i]) + ' matched',
          matched(x, grade.tasks[i]),
        ),
      )
      const care = !g.booked && careCue(s)
      if (care)
        items.push(
          action(
            care,
            () => {
              g.prepare()
              this.navigate('home')
            },
            'Prepare the tool',
            true,
          ),
        )
      if (!g.booked)
        items.push(
          action(
            'Inspect section',
            () => g.inspect(),
            g.inspecting ? g.inspectionLabel : 'Gold shows missed locks',
            g.inspecting,
          ),
        )
      items.push(action('Study look', () => this.study(), 'Five camera angles'))
      if (!g.booked)
        items.push(
          action(
            'Stroke guide',
            () => {
              g.preference('coaching', !p.coaching)
              this.navigate('home')
            },
            g.coaching ? 'On · tap to hide' : 'See a motion on the hair',
            g.coaching,
          ),
        )
      items.push(link('Technique journal', 'journal', s.techniques + ' / ' + tools.length + ' practiced'))
      for (const step of g.openBrief ? [] : instructions(v))
        items.push(
          action(
            tools[step.tool].name,
            () => {
              g.choose(step)
              this.navigate('home')
            },
            toolSummary(step),
          ),
        )
      const wish = !g.booked && wishStatus(s)
      const title =
        recipes[v.recipe].name +
        (wish ? ' · ' + wish.label + ' · ' + (wish.missed ? 'Missed' : '+' + money(wish.tip)) : '')
      return heading(title, g.openBrief ? moodCue(s) : recipes[v.recipe].request, items, g.portrait)
    }
    if (this.page === 'study') {
      const { which, side, still } = this
      const orbit = (delta) => () => this.study(which, (side + delta + angles.length) % angles.length)
      const titles = { after: g.booked ? 'After' : 'My work', target: 'Request', before: 'Before' }
      const other = which !== 'after' ? 'after' : g.booked || g.freedom || g.openBrief ? 'before' : 'target'
      return heading(
        titles[which] + ' · ' + angles[side].label,
        clients[v.client].name + '  /  ' + recipes[v.recipe].name,
        [
          action('Previous view', orbit(-1)),
          action('Next view', orbit(1)),
          action(titles[other], () => this.study(other, side), 'Compare this angle', true),
          action('Save my work', () => g.photograph('', side), angles[side].label + ' portrait'),
        ],
        still,
        true,
      )
    }
    if (this.page === 'adjust') {
      const id = t.tool
      const items = [
        link('Section', 'zones', zoneName(t.zone)),
        action('Use tool', jump('home'), 'Pinch or trigger'),
      ]
      if (!g.timed) items.push(action('Apply section', () => g.section(), zoneName(t.zone), true))
      items.push(
        action(
          'Inspect section',
          () => g.inspect(),
          g.inspecting ? g.inspectionLabel : 'Show missed locks',
          g.inspecting,
        ),
      )
      if (id === 0 || id === 2 || id === 19 || id === 21) {
        const short = id === 2 || id === 21
        const f = (n) =>
          update({ length: clamp(Math.round(t.length * 1000) + n, 1, short ? 50 : 635) / 1000 })
        items.push(...step('Length', f, short ? 1 : 10, Math.round(t.length * 1000) + ' mm'))
        if (!short) items.push(...step('Fine trim', f, 1, '1 mm'))
        if (id === 21)
          beardShapes.forEach((name, i) =>
            items.push(style(name, { variant: i }, t.variant === i, 'Beard shape')),
          )
        if (id === 0 || id === 2) {
          for (const [variant, label] of (id === 0 ? cuts : guards).entries())
            items.push(style(label, { variant, length: t.length || 0.215 }, variant === t.variant))
          if (id === 0) items.push(style('Freehand', { length: 0 }, !t.length))
        }
      }
      if (id === 1) {
        items.push(
          style('Density stop', { length: t.length ? 0 : 0.79 }, !!t.length, t.length ? 'Guarded' : 'Manual'),
        )
        if (t.length)
          items.push(
            ...step(
              'Density',
              (n) => update({ length: clamp(t.length + n, 0.31, 0.99) }),
              0.01,
              pct(t.length),
            ),
          )
      }
      if (id === 8 || id === 9)
        items.push(style('Heat guard', { guard: !t.guard }, t.guard, t.guard ? 'Auto release' : 'Manual'))
      if (id === 8)
        items.push(
          ...step('Curl', (n) => update({ length: clamp(t.length + n, 0.24, 1) }), 0.04, pct(t.length)),
        )
      if (id === 8 || id === 9)
        temperatures.forEach((name, i) => items.push(style(name, { variant: i }, t.variant === i, 'Heat')))
      if (id === 10 || id === 22)
        patternNames(id).forEach((name, i) => items.push(style(name, { variant: i }, t.variant === i)))
      if (id === 17 || id === 18) {
        const blend = g.formula,
          book = s.formulas
        items.push(
          action(
            'First shade',
            () => {
              this.bucket = 0
              this.navigate('colors')
            },
            colorName(blend.a),
            false,
            blend.a,
          ),
          action(
            'Second shade',
            () => {
              this.bucket = 1
              this.navigate('colors')
            },
            colorName(blend.b),
            false,
            blend.b,
          ),
          link('Stir by hand', 'stir', 'Use the bowl beside you'),
          ...step('Mix', (n) => g.mixFormula({ ratio: blend.ratio + n }), 5, blend.ratio + '%'),
          action(
            'Save formula',
            () => {
              if (g.saveFormula() >= 0) this.navigate('formulas')
            },
            colorName(t.color),
            book.find(blend) >= 0,
            t.color,
          ),
          link('Formula book', 'formulas', book.entries.length + ' / ' + maxFormulas),
        )
        techniques.forEach((name, i) => items.push(style(name, { variant: i }, t.variant === i)))
      }
      items.push(
        ...step(
          'Radius',
          (n) => update({ radius: clamp(t.radius + n, 0.003, 0.11) }),
          0.005,
          Math.round(t.radius * 1000) + ' mm',
        ),
      )
      items.push(
        action('Reset tool', () => g.choose(toolDefault(t.tool))),
        link('All tools', 'tools'),
      )
      return heading(g.tool.name, g.tool.tip, items)
    }
    if (this.page === 'stir') {
      const blend = g.formula
      return heading('Mixing bowl', 'Hold over the bowl. Stir clockwise to add more of the second shade.', [
        action(
          'First shade',
          () => {
            this.bucket = 0
            this.navigate('colors')
          },
          colorName(blend.a),
          false,
          blend.a,
        ),
        action(
          'Second shade',
          () => {
            this.bucket = 1
            this.navigate('colors')
          },
          colorName(blend.b),
          false,
          blend.b,
        ),
        ...step('Mix', (n) => g.mixFormula({ ratio: blend.ratio + n }), 1, blend.ratio + '%'),
        action(
          'Save formula',
          () => {
            if (g.saveFormula() >= 0) this.navigate('formulas')
          },
          colorName(t.color),
          s.formulas.find(blend) >= 0,
          t.color,
        ),
        link('Formula book', 'formulas', s.formulas.entries.length + ' saved'),
        action('Reset mix', () => g.mixFormula({ ratio: 0 }), 'Use first shade'),
        action('Ready', () => this.back(), ratios(blend), true, t.color),
      ])
    }
    if (this.page === 'formulas') {
      const book = s.formulas
      const items = book.entries.map((f, i) =>
        action(
          f.name,
          () => {
            this.formulaIndex = i
            this.navigate('formula')
          },
          ratios(f) + ' · ' + techniques[f.variant],
          book.find(g.formula) === i,
          book.color(f),
        ),
      )
      return heading(
        'Formula book',
        items.length
          ? 'Choose a saved shade to check its proportions.'
          : 'Save your first mixture from the tool settings.',
        items,
      )
    }
    if (this.page === 'formula' || this.page === 'forgetFormula') {
      const book = s.formulas
      const f = book.entries[this.formulaIndex]
      if (this.page === 'forgetFormula')
        return heading('Remove formula?', f.name + ' · Saved hair keeps its color.', [
          action('Go back', () => this.back()),
          action('Remove', () => {
            if (book.remove(this.formulaIndex)) g.persist()
            this.back()
            this.back()
            this.index = 0
          }),
        ])
      return heading(f.name, ratios(f) + ' · ' + techniques[f.variant], [
        action(
          'Fill bowl',
          () => {
            g.mixFormula(f)
            this.back()
            this.back()
          },
          colorName(book.color(f)),
          false,
          book.color(f),
        ),
        action(
          colorName(f.a),
          () => {
            g.mixFormula({ ...f, ratio: 0 })
            this.back()
            this.back()
          },
          100 - f.ratio + '% · Use alone',
          false,
          f.a,
        ),
        action(
          colorName(f.b),
          () => {
            g.mixFormula({ ...f, ratio: 100 })
            this.back()
            this.back()
          },
          f.ratio + '% · Use alone',
          false,
          f.b,
        ),
        link('Remove formula', 'forgetFormula'),
      ])
    }
    if (this.page === 'colors')
      return heading(
        'Color bowl',
        'Choose the ' + (this.bucket ? 'second' : 'first') + ' pigment. Adjust the mix in tool settings.',
        colors.map((c) =>
          action(
            c.name,
            () => {
              g.mixFormula(this.bucket ? { b: c.hex, ratio: g.formula.ratio || 50 } : { a: c.hex })
              this.back()
            },
            '',
            (this.bucket ? g.formula.b : g.formula.a) === c.hex,
            c.hex,
          ),
        ),
      )
    if (this.page === 'zones') {
      const items = [-1, 0, 1, 2, 3, 4, 5, 6]
        .filter((i) => i < 6 || v.beard)
        .map((zone) =>
          action(
            zoneName(zone),
            () => {
              update({ zone })
              this.back()
            },
            'Work here',
            t.zone === zone,
          ),
        )
      return heading('Sections', 'Only this section will accept the tool. All hair covers the scalp.', items)
    }
    if (this.page === 'chair')
      return heading('Chair', 'Squeeze the other controller and move it to turn or lift.', [
        ...step('Rotate', (n) => g.chair(n), Math.PI / 6, '30°'),
        ...step('Height', (n) => g.chair(0, n), 0.04, '4 cm'),
        ...step('Recline', (n) => g.chair(0, 0, n), 0.12, '7°'),
        ...step('Distance', (n) => g.chair(0, 0, 0, n), 0.046, '5 cm'),
        action('Reset chair', () => g.resetChair()),
        action('Recenter', () => g.recenter()),
        toggle('mirror', 'Mirror'),
      ])
    if (this.page === 'party' && party) {
      const { story, guest, scores, average, earned, complete } = party
      const prize = prizeFor(story.mode)
      const goal = earned
        ? 'Won · ' + prize + ' in Adornments'
        : 'Average 90, with 80 or better on all three looks, to win the ' + prize + '.'
      const who = v.party.cast
      const rows = story.looks.map((look, i) =>
        action(
          clients[who[i]].name + (scores[i] === undefined ? '' : ' · ' + scores[i] + '%'),
          () => this.notice(recipes[look].name),
          partyRole(story.mode, i) + ' · ' + recipes[look].name,
          i === guest,
        ),
      )
      return heading(story.name + (complete ? ' · ' + average + '%' : ''), goal, [
        ...rows,
        link('Bookings', 'clients', 'See other events'),
        g.booked && !complete ? action(s.advanceLabel, () => g.next()) : link('Back to chair', 'home'),
      ])
    }
    if (this.page === 'clients') {
      let items
      if (v.mode === 1 || g.relaxed)
        items = clients.map((c) =>
          action(c.name, go(s.offer(v.mode, null, c.id)), c.age + ' · ' + Math.round(c.length * 100) + ' cm'),
        )
      else {
        items = s
          .queue()
          .map((job) =>
            action(
              clients[job.client].name + (g.career && s.regular(job.client) ? ' · Regular' : ''),
              go(job),
              recipes[job.recipe].name,
            ),
          )
        if (v.mode !== 7) items.push(action('Refresh', () => s.queue(true)))
        for (const event of eventsFor(v.mode).reverse()) {
          const past = s.data.shows[event.id]
          items.unshift(
            action(
              event.name,
              go(() => s.invite(event.id)),
              past ? (past.wins ? 'Won · ' : 'Best ') + past.best + '%' : 'New event · 3 looks',
            ),
          )
        }
        if (party) items.unshift(link('Scorecard', 'party', party.story.name))
      }
      if (s.canRestart) items.unshift(link('Restore original look', 'restoreLook', 'Keep this appointment'))
      return heading('Booking book', 'Choose your next client.', items)
    }
    if (this.page === 'restoreLook')
      return heading('Restore original look?', 'Keep the booking and any products already opened.', [
        action('Keep styling', jump('home')),
        action(
          'Restore look',
          () => {
            g.reset()
            this.navigate('home')
          },
          'Undo is available',
        ),
      ])
    if (this.page === 'confirm')
      return heading(
        'Change client?',
        party && !party.complete
          ? 'A new booking ends the event and clears its unfinished scores.'
          : 'The new booking replaces unfinished work.',
        [
          action('Change client', () => g.next(this.queued)),
          action('Save photo', () => g.photograph()),
          action('Keep styling', jump('home')),
        ],
      )
    if (this.page === 'finish')
      return heading(
        'Reveal look?',
        g.relaxed
          ? 'End your quiet session.'
          : 'Client match ' +
              grade.score +
              '%. ' +
              (careCue(s) || moodCue(s) || 'You can still return to the chair.'),
        [action('Finish', () => g.finish(), 'See result', true), action('Continue', jump('home'))],
      )
    if (this.page === 'modes')
      return heading(
        'Game modes',
        'Each mode keeps your current client.',
        modes.map((m) =>
          action(
            m.name,
            () => {
              g.switchMode(m.id)
              this.navigate('home')
            },
            '',
            m.id === v.mode,
          ),
        ),
      )
    if (this.page === 'journal')
      return heading(
        'Technique journal · ' + s.techniques + '/' + tools.length,
        progressLine(s.techniques) + ' · Choose a tool and follow the marks by hand.',
        tools.map(({ id, name }) => {
          const reason = practiceHint(g, id),
            log = marked(s, id)
          return action(
            name + (log ? ' · ' + log : ''),
            () => {
              if (reason) this.notice(reason)
              else {
                g.rehearse(id)
                this.navigate('home')
              }
            },
            reason || strokeCue(id, true),
            !!log,
          )
        }),
      )
    if (this.page === 'extras')
      return heading(
        'Adornment',
        'Finishing pieces stay in portfolio styles.',
        ornaments.map(({ id, name }) => {
          const open = s.canWear(id)
          const need = prizeLabel(ornaments[id])
          return action(
            name,
            () => (open ? g.wear(id) : this.notice(need)),
            open ? '' : need,
            id === s.accessory,
          )
        }),
      )
    if (this.page === 'salon') {
      const items = [link('Interior', 'decor')]
      if (g.career) {
        for (const x of investments(a))
          items.push(action(x.label, () => g.purchase(x.kind), priceText(g.e.price(x.kind), x.requirement)))
        services.forEach((label, i) =>
          items.push(
            action(label, () => g.purchase(0, i), a.stock[i] + ' left · ' + priceText(g.e.price(0, i))),
          ),
        )
        for (let i = 0; i < a.branches; i++)
          items.push(action('Studio ' + (i + 1), () => g.purchase(11, i), 'Switch location', i === a.active))
      }
      return heading(
        'My salon',
        g.career
          ? money(a.cash) + ' · ' + a.xp + ' XP · ' + a.regulars + ' regulars · ' + a.rep + '% reputation'
          : 'Use any design.',
        items,
      )
    }
    if (this.page === 'decor') {
      const items = decorPicks.flatMap((list, i) =>
        list.map(([name], id) =>
          action(
            name,
            () => g.purchase(7 + i, id),
            furniture[i] + (g.career ? ' · ' + priceText(g.e.price(7 + i, id)) : ''),
          ),
        ),
      )
      return heading('Studio design', 'Choose the furnishings and lighting for this location.', items)
    }
    if (this.page === 'settings') {
      const fit = (key, label, value) => [
        action('− ' + label, () => g.fitPlayer(key, -1), value),
        action('+ ' + label, () => g.fitPlayer(key, 1), value),
      ]
      return heading('Comfort', 'Set your hand and movement preferences here.', [
        action('Calibrate', () => g.recenter(), 'Face forward and tap'),
        toggle('seated', 'Seated'),
        ...fit('stature', 'Height', (p.stature > 0 ? '+' : '') + Math.round(p.stature * 100) + ' cm'),
        ...fit('arm', 'Reach', p.arm ? '+' + Math.round(p.arm * 100) + ' cm' : 'My own arms'),
        choose('movement', 'Joystick', paces),
        choose('turn', 'Turns', ['30°', '45°', 'Smooth']),
        action(
          'Play style',
          () => g.preference('handsOn', !p.handsOn),
          p.handsOn ? 'Hands-on' : 'From a distance',
          p.handsOn,
        ),
        choose('skin', 'My hands', complexionNames),
        toggle('voice', 'Voices'),
        toggle('precision', 'Precision assist'),
        toggle('tray', 'Tool tray'),
        choose('hand', 'Tool hand', sides),
        toggle('lowMotion', 'Reduce motion'),
        toggle('guide', 'Guide'),
        toggle('coaching', 'Stroke guide'),
        ...step(
          g.handsOn ? 'Tool assist' : 'Pointer reach',
          (n) => g.preference('reach', clamp(p.reach + n, 0, 0.4)),
          0.04,
          Math.round(p.reach * 100) + ' cm',
        ),
        ...step(
          'Tablet',
          (n) => g.preference('panelSize', clamp(p.panelSize + n, 0.7, 1.5)),
          0.1,
          pct(p.panelSize),
        ),
        ...step('Volume', (n) => g.preference('volume', clamp(p.volume + n)), 0.1, pct(p.volume)),
        ...step('Effects', (n) => g.preference('effects', clamp(p.effects + n)), 0.1, pct(p.effects)),
        choose('music', 'Radio', records),
        ...step('Music', (n) => g.preference('score', clamp(p.score + n)), 0.1, pct(p.score)),
        choose('ambience', 'Background', ambienceNames),
        ...step('Ambience', (n) => g.preference('room', clamp(p.room + n)), 0.1, pct(p.room)),
        ...step('Haptics', (n) => g.preference('haptics', clamp(p.haptics + n)), 0.1, pct(p.haptics)),
        choose('quality', 'Detail', ['Light', 'Balanced', 'High']),
        action('Exit VR', () => g.xr.end()),
      ])
    }
    if (this.page === 'portfolio')
      return heading('Portfolio', 'Choose a look to examine or reuse it in Creative.', [
        action('Save photo', () => g.photograph()),
        ...this.photos.map((p) =>
          action(
            p.name,
            () => {
              this.photo = p
              this.original = false
              this.navigate('photo')
            },
            new Date(p.when).toLocaleDateString(),
          ),
        ),
      ])
    if (this.page === 'photo')
      return heading(
        this.photo.name,
        'Reuse this style in Creative mode.',
        [
          action('Edit in Creative', () => g.loadSignature(this.photo)),
          action('Before / After', () => {
            this.original = !this.original
          }),
        ],
        this.original ? this.photo.before : this.photo.after,
        true,
      )
    return heading('How to play', 'Select a tool. Pinch or pull the trigger on hair. Next page for more.', [
      link('Prepare a tool', 'brief', 'Tap a requested step'),
      link('Change section', 'zones', 'Protect other areas'),
      link('Adjust seat', 'chair', 'No walking needed'),
      link('Move', 'settings', 'Left stick or teleport'),
      link('Turn', 'settings', 'Right stick'),
      link('Tablet', 'settings', 'B or Y to recall'),
      link('Cycle tools', 'tools', 'A or X'),
      link('Lift a section', 'tools', 'Grip with your tool hand'),
      link('Work held hair', 'tools', 'Other trigger while gripping'),
      link('Save looks', 'portfolio'),
      link('Pick up tools', 'tools', 'Grip or pinch over a tray slot'),
      link('Change drawer', 'tools', 'Press a tab under the tray'),
    ])
  }

  point(u, v, pressed) {
    const x = u * W,
      y = v * H
    const next = this.buttons.findIndex((b) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h)
    if (next !== this.hot) {
      this.hot = next
      this.pending = true
    }
    if (pressed && next >= 0) {
      const hit = this.buttons[next]
      this.g.e.xrInput?.pulse(this.g.e.feedback[13], 0.27 * this.g.prefs.haptics, 23)
      this.g.sound.play('clip', null, 0.19)
      hit.run()
      this.pending = true
    }
  }
  text(value, x, y, size = 25, color = paper, width = 670, weight = 500) {
    const ctx = this.ctx
    ctx.font = weight + ' ' + size + 'px "DM Sans",sans-serif'
    ctx.fillStyle = color
    ctx.fillText(value, x, y, width)
  }
  box(x, y, w, h, fill, border = '#67414d', r = 16) {
    const ctx = this.ctx
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = fill
    ctx.fill()
    if (border) {
      ctx.lineWidth = 2
      ctx.strokeStyle = border
      ctx.stroke()
    }
  }
  button(entry, x, y, w, h) {
    const { label, detail, run, on, tint } = entry
    const hover = this.hot === this.buttons.length
    this.buttons.push({ x, y, w, h, run })
    this.box(
      x,
      y,
      w,
      h,
      on ? '#ecc494' : hover ? '#743d49' : '#3b1e29',
      hover ? paper : on ? gold : '#6e444e',
    )
    let pad = 20
    if (tint !== null) {
      this.box(x + 17, y + h * 0.5 - 17, 34, 34, hex(tint), '#d6ab87', 17)
      pad = 68
    }
    this.text(label, x + pad, y + h * 0.5 + (detail ? -3 : 10), 28, on ? '#361120' : paper, w - pad - 15, 640)
    if (detail) this.text(detail, x + pad, y + h * 0.5 + 32, 22, on ? '#602636' : dim, w - pad - 15)
  }
  paint(now) {
    if (!this.g.panelOpen) return
    const timed = this.g.timed && !this.g.booked
    if (this.message && now > this.until) {
      this.message = null
      this.pending = true
    }
    if (!this.pending && (!timed || now - this.last < 650)) return
    this.last = now
    this.pending = false
    const { ctx, g } = this
    const state = this.entries()
    const pages = Math.max(1, Math.ceil(state.items.length / 10))
    this.index = clamp(this.index, 0, pages - 1)
    this.buttons = []
    const gradient = ctx.createLinearGradient(0, 0, W, H)
    gradient.addColorStop(0, '#4c1e2e')
    gradient.addColorStop(1, '#1d0c14')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
    this.text('V E L O U R     /     H A I R   S T U D I O', 36, 55, 22, gold, 554, 600)
    if (timed) this.text(clock(Math.ceil(g.visit.limit - g.studio.grade.seconds)), 627, 54, 29, gold, 121)
    const small = state.image && !state.large
    this.text(state.title, 36, 116, 42, paper, small ? 482 : 698, 590)
    const caption = g.desk.caption
    const info = caption ? 'Front desk · ' + caption.text : this.message || state.subtitle
    const width = small ? 472 : 694
    const line = info.lastIndexOf(' ', small ? 37 : 54)
    const split = info.length > (small ? 37 : 54) && line > 10 ? line : info.length
    this.text(info.slice(0, split), 36, 164, 25, caption || this.message ? gold : dim, width)
    this.text(info.slice(split).trim(), 36, 199, 25, caption || this.message ? gold : dim, width)
    if (state.image) {
      if (!this.known.has(state.image)) {
        const img = new Image()
        img.onload = () => {
          this.pending = true
        }
        img.src = state.image
        if (this.known.size >= 5) this.known.delete(this.known.keys().next().value)
        this.known.set(state.image, img)
      }
      const img = this.known.get(state.image)
      if (img.complete && img.naturalWidth) {
        if (state.large) ctx.drawImage(img, 220, 215, 328, 394)
        else {
          this.box(601, 47, 134, 159, this.hot === this.buttons.length ? paper : gold, null, 5)
          this.buttons.push({ x: 601, y: 47, w: 134, h: 159, run: () => this.study() })
          ctx.drawImage(img, 605, 51, 126, 151)
        }
      }
    }
    const begin = this.index * 10
    state.items
      .slice(begin, begin + 10)
      .forEach((entry, i) =>
        this.button(entry, 34 + (i % 2) * 356, (state.large ? 630 : 231) + Math.floor(i / 2) * 131, 344, 115),
      )
    this.button(
      action(this.page === 'home' ? (g.handsOn ? 'Close' : 'Tools') : 'Back', () =>
        this.page === 'home' ? (g.handsOn ? g.togglePanel() : this.navigate('tools')) : this.back(),
      ),
      34,
      901,
      161,
      88,
    )
    this.button(
      action('Home', () => this.navigate('home')),
      207,
      901,
      151,
      88,
    )
    if (pages > 1) {
      this.button(
        action('‹', () => {
          this.index = (this.index + pages - 1) % pages
        }),
        380,
        901,
        67,
        88,
      )
      this.text(this.index + 1 + ' / ' + pages, 464, 957, 26)
      this.button(
        action('Next ›', () => {
          this.index = (this.index + 1) % pages
        }),
        578,
        901,
        156,
        88,
      )
    } else
      this.button(
        action('Comfort', () => this.navigate('settings')),
        503,
        901,
        231,
        88,
      )
    g.e.renderer.setTexture(5, this.canvas)
  }
}
