import { SHIFT } from '../../content/reactions.js'
import { matched, needsRinse } from '../../content/techniques.js'

// One recording, eight independent phrases. Keep the words next to their
// playback regions so a silent game gives the same advice.
const line = (offset, duration, text) => ({ offset, duration, text })
export const deskLines = {
  copper: line(0, 3.93, "Copper and soft waves. Let's brush out the tangles first."),
  wash: line(4, 3.97, "A wash and a smooth finish. Let's start at the basin."),
  mood: line(8, 3.76, "They've given you a mood. The style is yours."),
  length: line(12, 3.74, 'Check the length from both sides before you cut.'),
  smooth: line(16, 2.93, 'The brush glides right through now.'),
  rinsed: line(19, 2.61, "That's the last of the suds."),
  look: line(22, 1.62, 'Ready for a look?'),
  shift: line(24, 3.08, "Four clients. That's a full shift."),
}

// The front desk answers a deliberate request, a finished service or the
// bell. It never puts words in the client's mouth or queues stale advice.
export class FrontDesk {
  constructor(game) {
    this.g = game
    this.last = new Map()
  }
  seat() {
    this.clear()
    this.said = new Set()
    this.hair = this.g.studio.stats[0]
  }
  consult(index) {
    const { visit, studio, booked } = this.g
    if (booked || studio.grade.work || index < 0) return
    const kind = visit.tasks[index]?.kind
    if (kind === 13) this.say('mood')
    else if (kind === 4 && visit.recipe === 0) this.say('copper')
    else if (kind === 3 && visit.recipe === 1) this.say('wash')
    else if (kind === 0 || kind === 9) this.say('length')
  }
  edited(tool) {
    const { studio, visit } = this.g
    const before = this.hair
    const hair = (this.hair = studio.stats[0])
    // If service has already begun, a late consultation won't be useful.
    if (this.g.sound.line?.desk && !this.g.sound.line.src) this.clear()
    if (tool === undefined) {
      this.clear()
      return
    }
    if (tool === 15 && before.foam > 0 && !needsRinse(hair) && hair.foam === 0) this.say('rinsed')
    if (
      (tool === 4 || tool === 5) &&
      before.knots > 0.01 &&
      hair.knots < 0.01 &&
      visit.tasks.some((task, i) => task.kind === 4 && matched(task, studio.grade.tasks[i]))
    )
      this.say('smooth')
  }
  reveal() {
    if (!this.g.booked) return
    this.clear()
    this.say('look')
  }
  paid() {
    const { studio, visit } = this.g
    if (
      !this.said.has('shift') &&
      visit.mode === 0 &&
      studio.receipt &&
      !studio.sandbox &&
      studio.data.shift?.served === SHIFT
    ) {
      this.clear()
      this.say('shift')
    }
  }
  say(id) {
    const { sound, lesson } = this.g
    const now = performance.now()
    if (
      this.g.relaxed ||
      sound.hidden ||
      lesson?.running ||
      sound.line ||
      sound.talk ||
      this.caption ||
      this.said.has(id)
    )
      return
    // A quick reset, repeated tap or run of short visits should stay quiet.
    if (now - (this.last.get(id) ?? -Infinity) < 20000) return
    this.last.set(id, now)
    this.said.add(id)
    const cue = deskLines[id]
    this.caption = { id, text: cue.text, until: now + cue.duration * 1000 + 650 }
    this.g.emit('desk', cue.text)
    sound.speak(id, cue)
  }
  clear() {
    if (this.g.sound.line?.desk) this.g.sound.hush()
    if (this.caption) this.g.emit('desk', '')
    this.caption = null
  }
  update(now) {
    if (!this.caption) return
    const { sound, lesson } = this.g
    // Keep the final syllable if the recording took a moment to arrive.
    if (sound.talk || lesson?.running || (now > this.caption.until && !sound.line?.desk)) this.clear()
  }
}
