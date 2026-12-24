import { asides } from '../../content/voices.js'
import { odette, patron } from '../art/people.js'

// Puts other people in the salon. Odette teaches beside the chair, then works
// at the next station and looks up when something happens at yours.
export class Company {
  constructor(game) {
    this.g = game
    const { photographer, e } = game
    // Style one head in the spare simulation and freeze its hair.
    const spare = photographer.camera
    spare.offer({ mode: 1, seed: 3, client: 3, recipe: 6 }, true)
    spare.stroke({ tool: 5, whole: true, force: 1 })
    spare.stroke({ tool: 22, variant: 0, whole: true, serial: 1 })
    spare.controls[9] = 1
    spare.step(0)
    const { body, head } = odette(e.heads, spare.fibers)
    photographer.identity = null
    e.mesh(80, body)
    e.mesh(81, head)
    e.mesh(82, patron(e.heads))
    this.place = 0
    this.count = 0
    game.on((type) => {
      if (type === 'revealed') this.remark()
    })
  }
  // She has seen it too. Most of the time she keeps it to herself.
  remark() {
    const { g } = this
    const { act } = g.reveal
    if (this.place !== 2 || !act || (this.count++ % 3 === 2 && act.mood !== 'bad')) return
    const list =
      act.mood === 'mixed' ? [asides.mixed[+!['badFoam', 'badWet'].includes(act.flaw)]] : asides[act.mood]
    this.calling = setTimeout(() => {
      if (g.xr && !g.sound.line && !g.sound.talk && !g.lesson.running)
        g.sound.speak(list[this.count % list.length])
    }, 900)
  }
  // The same spots as `mentor_spot` in game/people.blood.
  get mouth() {
    const side = this.g.prefs.hand ? -1 : 1
    return this.place === 1 ? [-side * 0.8, 1.5, -0.88] : [-1.86, 1.5, -0.62]
  }
  update() {
    const { g } = this
    const c = g.e.controls,
      b = g.e.feedback
    const want = g.lesson?.running ? 1 : 2
    const [x, y, z] = this.mouth
    const away = [x - b[26], y - b[27], z - b[28]]
    const ahead = (away[0] * b[29] + away[1] * b[30] + away[2] * b[31]) / Math.hypot(...away)
    // Nobody walks through a chair. She moves while the lights are down, or
    // while the stylist looks somewhere else.
    if (want !== this.place && (!this.place || c[97] > 0.9 || ahead < 0.35)) this.place = want
    c[111] = this.place
    c[110] = g.sound.tutor()
    c[112] = +(g.reveal.on || ahead > 0.93 || c[110] > 0.02)
    const { stations } = g.studio.design
    c[113] = stations > 2 ? 1.34 : 1.22
    c[114] = stations > 2 ? -0.56 : -0.46
  }
}
