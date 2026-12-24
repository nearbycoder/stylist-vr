export const ornaments = [
  ['None', 'close'],
  ['Pearl band', 'sparkle'],
  ['Gold barrette', 'pin'],
  ['Flowers', 'flower'],
  ['Bridal veil', 'braid'],
  ['Ribbon', 'heart'],
  ['Pearl tiara', 'sparkle', 4],
  ['Silver orbit', 'star', 5],
].map(([name, icon, prize], id) => ({ id, name, icon, prize }))
export const accessories = ornaments.map((x) => x.name)
export const prizeFor = (mode) => ornaments.find((x) => x.prize === mode)?.name
