import { clamp } from '../art/mesh.js'
import { clients } from '../../content/catalog.js'
import { SHIFT, critique, wishes } from '../../content/reactions.js'

const PI = Math.PI
const ease = (x) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const NOD = 1,
  SHAKE = 3,
  ADMIRE = 4

// The best minute of the visit. The house lights go down, the chair swings to
// the mirror, and the client sees the work before the stylist sees their face.
export class Reveal {
  constructor(game) {
    this.g = game
    this.on = false
  }
  start(receipt) {
    const { g } = this
    const c = g.e.controls
    this.on = true
    this.receipt = receipt
    this.t = 0
    this.step = 0
    this.told = false
    this.home = [c[0], c[1], c[3]]
    // Swing the short way round.
    const back = Math.round((c[0] - PI) / (2 * PI)) * 2 * PI + PI
    this.mirror = back
    this.front = back + (c[0] > back ? PI : -PI) + (g.prefs.hand ? 0.12 : -0.12)
    this.eye = g.e.feedback[27] || c[1] + 0.06
    this.act = critique({
      visit: g.visit,
      grade: g.studio.grade,
      hair: g.studio.stats[0],
      receipt,
      wish: receipt.wish ?? null,
      granted: !!receipt.bonus,
      regular: !!receipt.regular,
    })
    g.hands.goal = -1
    g.hands.board.clear()
    g.sound.hushMusic(0.16)
    g.sound.swell()
    g.guest.hold()
    this.pair = g.photographer.pair()
    g.hands.card.dirty = true
  }
  // Holding a trigger moves things along for anyone who has seen it.
  rate() {
    const b = this.g.e.feedback
    return this.t > 0.6 && Math.max(b[84], b[116]) > 0.6 ? 2.4 : 1
  }
  update(dt) {
    if (!this.on) return
    const { g, home } = this
    const c = g.e.controls
    const calm = g.prefs.lowMotion
    this.t += dt * this.rate()
    const { t } = this
    const away = ease((t - 0.35) / 1.6),
      back = ease((t - 4.7) / 1.45)
    // The seat sinks so that the stylist looks over the hair into the glass.
    const low = Math.min(home[1], clamp(this.eye - 0.4, 0.88, 1.5))
    c[0] = calm
      ? t < 4.7
        ? this.mirror
        : this.front
      : home[0] + (this.mirror - home[0]) * away + (this.front - this.mirror) * back
    c[1] = home[1] + (low - home[1]) * (away - back)
    c[3] = home[2] + (0.86 - home[2]) * (away - back)
    c[100] = ease(t / 1.1) - ease((t - 5.0) / 0.9)
    c[101] = +(t < 5.7)
    const beats = this.beats
    while (this.step < beats.length && t >= beats[this.step][0]) beats[this.step++][1].call(this)
    if (this.step === beats.length && !g.guest.performing && t > 8.2) this.end()
  }
  get beats() {
    const { g, act, receipt } = this
    const loved = act.mood === 'wow'
    return (this.score ??= [
      [
        2.1,
        () => {
          g.guest.gesture(ADMIRE)
          if (act.mood !== 'bad') g.guest.cheer = loved ? 0.55 : 0.25
        },
      ],
      [
        3.25,
        () => {
          g.guest.cheer = loved ? 1 : act.mood === 'good' ? 0.7 : 0
          g.guest.perform([act.lines[0]])
        },
      ],
      [
        5.75,
        () => {
          g.sound.verdict(act.mood)
          g.e.controls[103] = loved ? 1 : 0
          for (const h of [0, 1]) g.hands.buzz(h, loved ? 0.7 : 0.35, loved ? 120 : 50)
          g.guest.gesture(act.mood === 'bad' ? SHAKE : NOD)
          g.guest.perform(act.lines.slice(1))
          g.hands.board.settle(this.bill())
          this.told = true
          g.hands.card.dirty = true
          g.emit('finish', receipt)
        },
      ],
      [
        6.9,
        () => {
          if (receipt.tip) g.e.controls[104] = Math.min(10, 1 + Math.round(receipt.tip / 6))
        },
      ],
    ])
  }
  // The board adds it up in the client's own terms.
  bill() {
    const { g, receipt: r, act } = this
    const rows = []
    if (g.career) {
      rows.push(['Service', r.service])
      const tip = r.tip - (r.bonus || 0) - (r.house || 0)
      if (tip) rows.push(['Tip', tip])
      if (r.bonus) rows.push([wishes[r.wish].label, r.bonus])
      if (r.house) rows.push(['Full shift, from the house', r.house])
      const team = r.team + r.retail
      if (team) rows.push(['Team and shelf', team])
    }
    const { shift } = g.studio.data
    return {
      title:
        act.mood === 'wow'
          ? clients[g.visit.client].name + ' loves it'
          : act.mood === 'good'
            ? clients[g.visit.client].name + ' is happy'
            : act.mood === 'mixed'
              ? 'Almost there'
              : 'Not this time',
      score: r.score,
      rows,
      total: r.total,
      foot:
        g.career && shift
          ? shift.served === SHIFT
            ? 'Shift complete · $' + shift.tips + ' in tips · Best look: ' + shift.star
            : 'Client ' + shift.served + ' of ' + SHIFT + ' this shift'
          : '',
    }
  }
  end() {
    const { g } = this
    const c = g.e.controls
    if (!this.on) return
    this.on = false
    this.score = null
    c[0] = this.front
    c[1] = this.home[1]
    c[3] = this.home[2]
    c[100] = c[101] = 0
    g.sound.hushMusic(1)
    g.guest.free()
    g.hands.card.dirty = true
    g.hands.mark()
    g.emit('revealed')
  }
  cancel() {
    if (!this.on) return
    // Leaving in the middle still counts the visit. It was settled at the bell.
    if (this.step < 3) this.g.emit('finish', this.receipt)
    this.end()
  }
}
