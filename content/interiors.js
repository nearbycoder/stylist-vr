// Theme palettes are sRGB. The cabinet, brass, wall, panel, stone, wood,
// upholstery and curtain tones are used by the same modular room kit.
export const interiors = [
  {
    name: 'Rosewood',
    cabinet: 0x331b22,
    brass: 0xd6a769,
    wall: 0x522431,
    panel: 0x381822,
    stone: 0x433137,
    wood: 0x64352e,
    seat: 0x6c2736,
    drape: 0x832945,
    light: 0xf6c684,
  },
  {
    name: 'Pearl',
    cabinet: 0x886753,
    brass: 0xe6b88a,
    wall: 0xd6b7aa,
    panel: 0xac8f7a,
    stone: 0xe6d8c7,
    wood: 0xac8c70,
    seat: 0xd19d98,
    drape: 0xa56b60,
    light: 0xffdeae,
  },
  {
    name: 'Nocturne',
    cabinet: 0x1b1a23,
    brass: 0xd4c8b9,
    wall: 0x303340,
    panel: 0x191d29,
    stone: 0x212129,
    wood: 0x32333c,
    seat: 0x363845,
    drape: 0x1b232c,
    light: 0xdcbb9f,
  },
  {
    name: 'Botanica',
    cabinet: 0x3a231c,
    brass: 0xcc9953,
    wall: 0x53634e,
    panel: 0x324b3d,
    stone: 0xb5a28f,
    wood: 0x8c6142,
    seat: 0xb95c3b,
    drape: 0x45513a,
    light: 0xffcb8d,
  },
]
export const upholstery = [
  ['House leather', 0],
  ['Oat linen', 0xb9987a],
  ['Claret', 0x782940],
  ['Onyx', 0x211b21],
]
export const flooring = [
  ['Walnut', 0x624238],
  ['Alabaster', 0xd1baa0],
  ['Slate', 0x383639],
  ['Parquet', 0x865336],
]
export const lighting = [
  ['Golden hour', 0],
  ['Daylight', 0.35],
  ['Candlelight', -0.35],
  ['Beauty light', 0.59],
]
export const decorPicks = [interiors.map((x) => [x.name, x.wall]), upholstery, flooring, lighting]
export const defaultDesign = { theme: 0, chair: 0, floor: 0, light: 0, stations: 1, products: 0, active: 0 }
