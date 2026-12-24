import { tools } from './catalog.js'

export function strokeCue(tool, xr = false, short = false) {
  switch (tool) {
    case 2:
      return short ? 'Sweep upward' : 'Sweep upward with the guard'
    case 8:
      return short ? 'Curve down' : xr ? 'Curve down and turn your wrist' : 'Hold and curve down the lock'
    case 20:
      return short ? 'Lift upward' : xr ? 'Grip and lift the section' : 'Drag a section upward'
    case 0:
    case 1:
    case 3:
    case 21:
      return short ? 'Sweep across' : 'Sweep across from the largest dot'
    case 10:
    case 11:
    case 12:
    case 18:
    case 19:
    case 22:
    case 23:
      return short ? 'Tap the ring' : xr ? 'Pinch or press inside the ring' : 'Tap inside the ring'
    default:
      return short ? 'Stroke down' : 'Start at the large dot and stroke down'
  }
}

export function guideMessage(tool, status, xr = false, short = false) {
  switch (status) {
    case 2:
      return short ? 'Turn the chair' : 'Turn the chair to expose the section'
    case 3:
      return short ? 'Section complete' : 'Section complete · choose the next step'
    case 4:
      return short ? 'Release clips or foils' : 'Release the clips or foils first'
    case 5:
      return short ? 'Nothing to release' : 'Clip, braid or foil a lock to practice releasing it'
    case 6:
      return short ? 'Cut shorter' : 'Choose a shorter length to cut this section'
    default:
      return strokeCue(tool, xr, short)
  }
}
export function practiceHint(g, id) {
  if (g.booked) return 'Start another appointment'
  if (g.career && tools[id].tier > g.studio.account.tier)
    return tools[id].tier === 2 ? 'Master kit required' : 'Professional kit required'
  if (id === 21 && !g.visit.beard) return 'Needs a bearded client'
  return ''
}
export const handPrizes = [
  { minimum: 12, name: 'Gold laurel' },
  { minimum: 24, name: 'Nocturne comb' },
]
export function progressLine(n) {
  const next = handPrizes.find((p) => p.minimum > n)
  return next ? next.name + ' at ' + next.minimum + ' tools' : 'All handwork awards earned'
}
export function marked(s, id) {
  const count = s.data.handwork[id]
  return count ? (count === 1 ? '1 pass' : count + ' passes') : ''
}
