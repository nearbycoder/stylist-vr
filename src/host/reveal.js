import { clamp } from '../art/mesh.js'
import { clients } from '../../content/catalog.js'
import { SHIFT, critique, wishes } from '../../content/reactions.js'
import { lines } from '../../content/voices.js'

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
    this.home = Array.from(c.subarray(0, 4))
    // Swing the short way round.
    const back = Math.round((c[0] - PI) / (2 * PI)) * 2 * PI + PI
    const side = g.prefs.hand ? 1 : -1
    this.front = back + (c[0] > back ? PI : -PI) + side * 0.12
    this.eye = g.e.feedback[27] || c[1] + 0.06
    // At the chair the sightline to the reflected chin is about halfway
    // between the stylist's eye and the glass. Leave room for an updo.
    this.height = clamp(this.eye - 0.125, 0.84, 1.86)
    this.distance = clamp(c[3], 0.6, 0.75)
    this.mirror = g.prefs.mirror
    this.show = this.mirror ? back : this.front + side * 0.4
    this.low = this.mirror ? clamp(0.91 + 0.42 * (this.eye - 1.34), 0.75, 1.21) : this.height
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
    const away = calm ? 1 : ease((t - 0.35) / 1.6),
      back = calm ? +(t >= 4.7) : ease((t - 4.7) / 1.45)
    // A working tilt can hide the eyes. Level the chin and bring the
    // client back below the bill, even after a high crown or nape pass.
    // With the glass covered, present a three-quarter view at the chair.
    const distance = this.mirror ? 0.86 : this.distance
    c[0] = home[0] + (this.show - home[0]) * away + (this.front - this.show) * back
    c[1] = home[1] + (this.low - home[1]) * away + (this.height - this.low) * back
    c[2] = home[2] * (1 - away)
    c[3] = home[3] + (distance - home[3]) * away + (this.distance - distance) * back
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
      score: g.relaxed ? null : r.score,
      comment: g.career ? '' : lines[act.flaw ?? act.liked ?? act.lines.at(-1)],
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
    c[1] = this.height
    c[2] = 0
    c[3] = this.distance
    c[100] = c[101] = 0
    g.sound.hushMusic(1)
    g.guest.free()
    g.hands.card.dirty = true
    g.hands.mark()
    g.desk.paid()
    g.emit('revealed')
  }
  cancel() {
    if (!this.on) return
    // Leaving in the middle still counts the visit. It was settled at the bell.
    if (this.step < 3) this.g.emit('finish', this.receipt)
    this.end()
  }
}
