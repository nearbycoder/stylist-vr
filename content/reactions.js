import { instructions, unfinished } from './techniques.js'

// What a client hopes for beyond the request itself, and what they say when
// they see the result. Everything here is plain data in and line ids out.
export const wishes = [
  { id: 'gentle', label: 'Go slowly through knots', tip: 12 },
  { id: 'quick', label: 'Be done before my train', tip: 14 },
  { id: 'exact', label: 'Match every detail', tip: 18 },
  { id: 'extra', label: 'Add a touch of your own', tip: 16 },
]
const GENTLE = 0,
  QUICK = 1,
  EXACT = 2,
  EXTRA = 3
// Warm, Quiet, Precise, Classic and Adventurous people want different things.
const likely = [
  [GENTLE, EXTRA],
  [GENTLE, QUICK],
  [EXACT, EXACT],
  [QUICK, GENTLE],
  [EXTRA, QUICK],
]
const roll = (seed, salt) => {
  let x = Math.imul(seed ^ salt, 0x9e3779b1) >>> 0
  x ^= x >>> 15
  return (Math.imul(x, 0x85ebca6b) >>> 0) / 4294967296
}
const open = (visit) => visit.tasks[0].kind === 13

export function wishFor(visit, personality) {
  // The very first booking is a lesson. It has enough to teach already.
  if (visit.mode !== 0 || visit.seed === 1 || roll(visit.seed, 71) > 0.8) return null
  const pair = likely[personality] ?? likely[0]
  const id = pair[roll(visit.seed, 905) < 0.65 ? 0 : 1]
  // A feeling has no details to match, and is already a touch of your own.
  if (open(visit) && id >= EXACT) return GENTLE
  return id
}
export const secondsFor = (visit) => 120 + 75 * visit.tasks.length

export function wishMet(id, { visit, grade, manner, accessory, stats }) {
  if (id === null || !grade.work || (stats && unfinished(stats[0]))) return false
  if (id === GENTLE) return manner.tugs === 0
  if (id === QUICK) return manner.seconds <= secondsFor(visit)
  if (id === EXACT) return grade.score >= 95
  if (grade.score < visit.target) return false
  if (accessory) return true
  const requested = instructions(visit).reduce((mask, step) => mask | (1 << step.tool), 0)
  const extra = grade.used & ~requested
  // Finish work such as rinsing, protecting a section or drying it is
  // part of the service. A personal touch changes the style itself.
  return (
    grade.creativity >= 0.46 &&
    [0, 1, 2, 3, 8, 9, 10, 17, 18, 19, 20, 21, 22].some((tool) => extra & (1 << tool))
  )
}

export function wishStatus(studio) {
  const { wish, visit, manner } = studio
  if (wish === null) return null
  const missed =
    (wish === GENTLE && manner.tugs > 0) || (wish === QUICK && manner.seconds > secondsFor(visit))
  let { label, tip } = wishes[wish]
  if (wish === QUICK && !missed) {
    const left = Math.ceil(secondsFor(visit) - manner.seconds)
    label = 'Train in ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
  }
  if (wish === EXACT) label += ' · 95%'
  return { label, tip, missed, met: wishMet(wish, studio) && studio.grade.score >= visit.target }
}

// How they come in: people who know the stylist say so. The rest let slip
// what kind of visit this is going to be.
export function hello(visit, wish, known) {
  if (open(visit)) return ['bold', 'soft', 'sleek', 'fresh'][visit.tasks[0].value]
  if (known && roll(visit.seed, 17) < 0.6) return 'again'
  if (wish === GENTLE) return 'gentle'
  if (wish === QUICK) return 'hurry'
  if (wish === EXACT) return 'exact'
  return null
}

const praise = ({ kind, zone, value }) =>
  kind === 7
    ? 'goodUpdo'
    : kind === 13 || kind === 11
      ? 'goodMood'
      : kind === 2
        ? 'goodColor'
        : kind === 0 || kind === 9 || kind === 8
          ? zone === 6
            ? 'goodBeard'
            : 'goodCut'
          : kind === 1
            ? value < 12
              ? 'goodSleek'
              : 'goodCurl'
            : kind === 3 || kind === 6
              ? 'goodWash'
              : null
const complaint = ({ kind }) =>
  ({ 0: 'badCut', 1: 'badCurl', 2: 'badColor', 4: 'badKnots', 9: 'badCut', 13: 'badMood' })[kind] ?? 'badMiss'
// The parts of a look that people notice first.
const eye = [7, 13, 11, 2, 0, 9, 1, 12, 3, 6, 8]

// Of two things that went equally wrong, the one people see first is named.
const byBlame = (a, b) =>
  Math.abs(a.got - b.got) > 0.16 ? a.got - b.got : eye.indexOf(a.task.kind) - eye.indexOf(b.task.kind)

export function critique({ visit, grade, hair, receipt, wish = null, granted = false, regular = false }) {
  const { score } = receipt
  const calm = visit.mode === 8
  // Nobody loves a haircut with shampoo still in it, whatever the numbers say.
  const pending = unfinished(hair)
  const mood =
    calm || (score >= 92 && !pending)
      ? 'wow'
      : receipt.passed && !pending
        ? 'good'
        : score >= 52
          ? 'mixed'
          : 'bad'
  const tasks = visit.tasks.map((task, i) => ({ task, got: grade.tasks[i] }))
  const best = tasks
    .filter((x) => x.got >= 0.88 && praise(x.task))
    .sort((a, b) => eye.indexOf(a.task.kind) - eye.indexOf(b.task.kind))[0]
  const worst = tasks.filter((x) => x.got < 0.74).sort(byBlame)[0]
  const flaw =
    hair.foam > 0.001
      ? 'badFoam'
      : hair.wet > 0.3
        ? 'badWet'
        : pending
          ? 'badMiss'
          : worst && !calm
            ? complaint(worst.task)
            : null
  const liked = best ? praise(best.task) : null
  const lines =
    mood === 'wow'
      ? ['gasp', liked ?? 'love1', flaw]
      : mood === 'good'
        ? [liked ? 'love2' : 'like', liked, flaw]
        : mood === 'mixed'
          ? ['quiet', liked, flaw ?? 'meh']
          : ['shock', flaw ?? 'badMiss']
  if (granted && wish === GENTLE) lines.push('neverPulled')
  if (granted && wish === QUICK) lines.push('onTime')
  if (mood === 'wow') lines.push(regular ? 'regular' : visit.mode === 0 ? 'tip' : null)
  return { mood, lines: lines.filter(Boolean), liked, flaw }
}

// Four clients make a shift. A full one ends with something from the house.
export const SHIFT = 4
export const SHIFT_BONUS = 20
export function clockIn(shift, receipt, name) {
  const s = shift && shift.served < SHIFT ? { ...shift } : { served: 0, tips: 0, best: 0, star: '' }
  s.served++
  s.tips += receipt.tip
  if (receipt.score >= s.best) Object.assign(s, { best: receipt.score, star: name })
  return s
}
