import { clients } from './catalog.js'

// IDs and the order of the calls are part of saved invitations. Append new ones.
export const occasions = [
  [4, 'Orchard vows', 'Honey and pale gold for a ceremony under the pear trees.', [32, 27, 33]],
  [4, 'The winter garden', 'Espresso, silver and champagne against candlelit glass.', [29, 31, 13]],
  [4, 'Wild roses', 'Soft movement, rose braids and a wash of violet.', [34, 14, 16]],
  [4, 'Coast at dusk', 'Loose waves and golden ribbons for a sunset ceremony.', [34, 28, 15]],
  [5, 'Liquid silver', 'Metallic reflections, inky roots and a sapphire finale.', [31, 35, 17]],
  [5, 'Couture candy', 'Peach, blush and pomegranate on a hot pink runway.', [18, 30, 22]],
  [5, 'Tidal shift', 'High contrast, a flash of violet and a split ocean blue.', [23, 16, 26]],
  [5, 'Strung gold', 'Interlaced ropes and gold tips above a silver collar.', [32, 28, 31]],
].map(([mode, name, brief, looks], id) => ({ id, mode, name, brief, looks }))

export const eventsFor = (mode) => occasions.filter((x) => x.mode === mode)
export function partyRole(mode, guest) {
  return (
    mode === 4 ? ['Guest of honor', 'Bridesmaid', 'Bride'] : ['Opening model', 'Second look', 'Finale model']
  )[guest]
}
export function validParty(v) {
  if (v.party === undefined) return true
  const { id, seed, marks, cast } = v.party || {}
  return (
    Number.isInteger(id) &&
    occasions[id]?.mode === v.mode &&
    Number.isInteger(seed) &&
    seed >= 0 &&
    seed <= 0xffffff &&
    Array.isArray(marks) &&
    marks.length < 3 &&
    Array.isArray(cast) &&
    cast.length === 3 &&
    new Set(cast).size === 3 &&
    cast[marks.length] === v.client &&
    cast.every(
      (i) =>
        Number.isInteger(i) &&
        clients[i]?.beard === 0 &&
        clients[i].length >= 0.28 &&
        (v.mode === 4 ? clients[i].adult : clients[i].vip),
    ) &&
    marks.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
    occasions[id].looks[marks.length] === v.recipe
  )
}
export function milestone(visit, receipt) {
  if (!visit?.party) return null
  const { id, marks, seed } = visit.party
  const story = occasions[id]
  const guest = marks.length
  const scores = receipt ? [...marks, receipt.score] : marks
  const complete = scores.length === story.looks.length
  const average = scores.length ? Math.floor(scores.reduce((a, b) => a + b) / scores.length) : 0
  const earned = complete && average >= 90 && Math.min(...scores) >= 80
  return { story, seed, guest, role: partyRole(story.mode, guest), scores, complete, average, earned }
}
