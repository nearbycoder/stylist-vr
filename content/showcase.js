// Each look specifies one starting client and seed plus actual tools and settings.
// The showcase, gallery and recorded footage all use these same recipes.
export const looks = [
  {
    name: 'Copper waves',
    subtitle: 'Warm copper · Loose waves',
    client: 0,
    seed: 712,
    recipe: 0,
    angle: -0.52,
    accent: 0xb35b32,
    strokes: [{ tool: 5 }, { tool: 17, color: 0xb35b32 }, { tool: 8, length: 0.46, variant: 1 }],
  },
  {
    name: 'Champagne bob',
    subtitle: 'Champagne · Precision cut',
    client: 5,
    seed: 317,
    recipe: 2,
    angle: 0.39,
    accent: 0xf0d399,
    strokes: [
      { tool: 5 },
      { tool: 0, variant: 3, length: 0.201 },
      { tool: 9, variant: 1 },
      { tool: 17, color: 0xe9c187 },
    ],
  },
  {
    name: 'Bridal pearls',
    subtitle: 'Gathered bun · Pearl band',
    client: 1,
    seed: 33,
    recipe: 13,
    angle: -0.89,
    accent: 0x4b2a20,
    accessory: 1,
    strokes: [{ tool: 5 }, { tool: 17, color: 0x5b3122, variant: 1 }, { tool: 22 }],
  },
  {
    name: 'Violet hour',
    subtitle: 'Ink roots · Orchid ombré',
    client: 19,
    seed: 108,
    recipe: 16,
    angle: 0.8,
    accent: 0x98529a,
    strokes: [
      { tool: 5 },
      { tool: 17, color: 0x231825 },
      { tool: 17, color: 0xb866d7, variant: 3 },
      { tool: 8, length: 0.35, variant: 1 },
    ],
  },
  {
    name: 'Silver fox',
    subtitle: 'Faded sides · Sculpted beard',
    client: 8,
    seed: 311,
    recipe: 10,
    angle: -0.54,
    accent: 0xb7b5b5,
    strokes: [
      { tool: 0, length: 0.079 },
      { tool: 2, length: 0.006, variant: 1, zone: 2 },
      { tool: 2, length: 0.006, variant: 1, zone: 3 },
      { tool: 2, length: 0.005, variant: 2, zone: 5 },
      { tool: 21, length: 0.013, zone: 6 },
      { tool: 17, color: 0x665045, variant: 4 },
    ],
  },
]
export const toolDemos = [
  {
    tool: 0,
    name: 'Scissors',
    text: 'Take the length up to a blunt bob.',
    options: { length: 0.193, variant: 3 },
  },
  { tool: 13, name: 'Shampoo', text: 'Work up a lather from roots to ends.' },
  { tool: 15, name: 'Rinse', text: 'Wash the product out and feel the weight of wet hair.' },
  { tool: 6, name: 'Blow-dry', text: 'Dry the lengths and add lift at the roots.' },
  { tool: 17, name: 'Tint brush', text: 'Paint a deep garnet gloss.', options: { color: 0xb82842 } },
  {
    tool: 8,
    name: 'Curling iron',
    text: 'Set a fuller wave through dry lengths.',
    options: { length: 0.62, variant: 1 },
  },
  { tool: 9, name: 'Flat iron', text: 'Smooth the locks for a sleek finish.', options: { variant: 1 } },
  { tool: 22, name: 'Chignon', text: 'Pin the lengths into a gathered bun.' },
]
export const gallery = [0, 1, 2]
export const modeImages = [0, 3, 4, 1, 2, 3, 1, 0, 2, 4]
