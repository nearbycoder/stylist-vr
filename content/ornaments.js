import { handPrizes } from './practice.js'
export const ornaments = [
  ['None', 'close'],
  ['Pearl band', 'sparkle'],
  ['Gold barrette', 'pin'],
  ['Flowers', 'flower'],
  ['Bridal veil', 'braid'],
  ['Ribbon', 'heart'],
  ['Pearl tiara', 'sparkle', 4],
  ['Silver orbit', 'star', 5],
  ...handPrizes.map((p) => [p.name, 'sparkle', null, p.minimum]),
].map(([name, icon, prize, minimum], id) => ({ id, name, icon, prize, minimum }))
export const prizeLabel = ({ prize, minimum }) =>
  minimum ? 'Use ' + minimum + ' tools by hand' : prize === 4 ? 'Win a wedding' : 'Win a show'
export const accessories = ornaments.map((x) => x.name)
export const prizeFor = (mode) => ornaments.find((x) => x.prize === mode)?.name
