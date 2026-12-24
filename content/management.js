import { staffNames, services, locations } from './catalog.js'
import { decorPicks } from './interiors.js'

export const levels = ['Foundation', 'Professional', 'Master']
export const furniture = ['Interior', 'Chair', 'Floor', 'Lighting']
export function investments(a) {
  return [
    {
      kind: 1,
      label: a.tier === 2 ? 'Master kit' : levels[a.tier + 1] + ' kit',
      info:
        a.tier === 0
          ? 'Clippers, guards, beard trim, razor, thinners, masks and diffuser.'
          : 'Braids, chignons, foils and extensions.',
      requirement: a.tier === 0 ? '20 XP' : '90 XP',
      icon: 'shears',
    },
    {
      kind: 2,
      label: 'Add a workstation',
      info: a.stations + ' of 5 stations fitted. Open a new place on the floor.',
      icon: 'chair',
    },
    {
      kind: 3,
      label: a.staff < 4 ? 'Hire ' + staffNames[a.staff] : 'Team full',
      info: 'A stylist earns $' + (12 + a.training * 7) + ' per visit. Each needs a station.',
      icon: 'brush',
    },
    {
      kind: 4,
      label: 'Train your team',
      info: a.staff
        ? 'Level ' + a.training + ' of 5. Add $7 per stylist, per visit.'
        : 'Hire your first stylist to train the team.',
      icon: 'guide',
    },
    {
      kind: 5,
      label: a.branches < 3 ? 'Open ' + locations[a.branches] : 'All locations open',
      info: 'An additional studio brings in $45 per visit and has its own design.',
      icon: 'store',
      requirement: a.branches * 230 + ' XP & ' + a.branches + ' staff',
    },
    {
      kind: 6,
      label: a.products === 0 ? 'Launch a product line' : 'Expand your line',
      info:
        a.products +
        ' of 4 products released. Each sells $' +
        (7 + Math.floor(a.regulars / 4)) +
        ' per appointment.',
      icon: 'shampoo',
      requirement: 4 + a.products * 4 + ' regulars',
    },
  ]
}

export function shopLabel(a, kind, id) {
  if (kind === 0) return services[id]
  if (kind > 6 && kind < 11) return decorPicks[kind - 7][id]?.[0]
  if (kind === 11) return locations[id]
  return investments(a).find((x) => x.kind === kind)?.label
}
export function priceText(cost, requirement = 'Locked') {
  if (cost === -1) return 'Unavailable'
  if (cost === -2) return requirement
  if (cost === -3) return 'Add station'
  return cost === 0 ? 'Owned' : '$' + cost.toLocaleString('en-US')
}
export const awards = [
  ['First cut', 'Serve one client', (a) => a.completed >= 1],
  ['Word of mouth', 'Bring in 5 regulars', (a) => a.regulars >= 5],
  ['On the list', 'Unlock VIP bookings after 9 visits', (a) => a.completed >= 9],
  ['Full house', 'Employ four stylists', (a) => a.staff === 4],
  ['Signature range', 'Release four products', (a) => a.products === 4],
  ['Maison Royale', 'Open all three locations', (a) => a.branches === 3],
  ['International artist', '100 visits, 90% reputation', (a) => a.completed >= 100 && a.rep >= 90],
]
