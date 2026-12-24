// Single-stroke salon pictograms. Some use the same vocabulary as the tools.
const paths = {
  shears:
    'M8 8 20 20M8 16 20 4M12 12l.1.1 M9 6a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0M9 18a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0M3 15q-2-1-2-3',
  thin: 'M8 8 20 20m-12-4 12-12m-6 5-1-1m3-1-1-1m3-1-1-1m3-1-1-1M9 6a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0M9 18a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
  clipper: 'M4 2h16v4H4zm2 4v5c3 3 1 9 5 11h2c4-2 2-8 5-11V6m-9 4h6m-3 3v4M8 2v2m4-2v2m4-2v2',
  razor: 'M3 19 17 5q2-2 4-1l-1 4L8 20q-2 2-5 1zm2 1 14-1q4 .2 2-3l-9-1M8 13l3 3',
  comb: 'M5 21l-3-3L17 3l5 5-1 1-4-3-1 1 3 3m-5-1 3 3m-5-1 3 3m-5-1 3 3m-5-1 3 3m-5-1 3 3m-5-1 3 3',
  brush:
    'M3 21c-.9-.9-.5-2 .3-2.8l5.2-4.4-.3-2.5c0-1.6.5-2.9 2-4.3l3-3c2.3-2.3 5-2.5 7.1-.3s1.9 4.8-.3 7.1l-3 3c-1.5 1.5-2.7 2-4.4 2l-2.5-.3-4.4 5.2c-.8.9-1.9 1.2-2.7.3ZM16 6.5l1.5 1.6M13.5 9l1.5 1.6M11 11.5l1.5 1.6',
  dryer: 'M3 5h4l9-2c4-1 6 2 6 5s-2 6-6 5l-9-2H3zm4 0v6m7 2 1 8h3l1-8M8 15q-2 2-6 1m7 2q-1 2-4 2M19 6v4',
  diffuser: 'M3 4v10l5-2 8 1c4 .7 6-1.6 6-4.2S20 3 16 4L8 6zM15 13l1 8h3l1-9M1 6h2m-2 3h2m-2 3h2M18 7v3',
  curler: 'M4 19 19 4q2-2 3 1L7 21q-3 3-4 0zM9 14l3 3m4-12 2 2m-4 1 2 2m-5 1 2 2M2 22l2-2M7 9l2-2 3 1',
  iron: 'M4 21c-1 0-2-1-1-3L10 3q1-2 3-1l1 2-7 14m-4 2q1 2 4 0L21 9q2-2-1-4L8 15M7 13l3 2',
  braid: 'M8 2q-6 5 4 10t4 10M16 2q6 5-4 10t-4 10M5 7q2 2 4 1l6-5M19 7q-2 2-4 1L9 3M7 14q1 4 5 4t5-4M9 21h6',
  clip: 'M19 6c0-3-3-5-6-2L4 13a5 5 0 0 0 7 7L21 10m-4-2L8 17a1.4 1.4 0 0 1-2-2l9-9',
  spray: 'M8 3h9l2 2-5 1v3c3 3 3 4 3 7v5H7v-7l3-5V6H8zm2 6h4m-7 6h10m0-8 2 3M3 3h1M3 7h1M1 5h1',
  shampoo: 'M9 2h9v2M12 2v4M9 6h6v3l3 4v8H6v-8l3-4zm0 3h6M7 14h10M7 18h10',
  conditioner: 'M6 3h12l-2 14H8zm2 14v4h8v-4M9 7h6M10 10h4',
  rinse: 'M4 5q6-6 10 0M5 4l-3 4 9 6 3-5q1-2-3-4M3 12l-1 2m5 0-1 2m5 0-1 2m5-13 3 1q3 1 3 5v10',
  mask: 'M4 8h16v11q0 2-2 2H6q-2 0-2-2zM3 4h18v4H3zm5 9h8m-7 3h6',
  tint: 'M3 10l8-8 6 6-8 8zm3 3 8-8m-2 8 2-2 8 9-2 2zM6 9l-2-2m4 0L6 5',
  color: 'M12 2a10 10 0 0 0 0 20c4 0 1-5 4-5h2c2 0 4-3 4-6 0-5-4-9-10-9M7 9h.1M12 6h.1M17 9h.1M7 15h.1',
  foil: 'M4 6 15 2l6 16-11 4zm1.5 4L16 6m-9 8 10-4m-9 8 10-4',
  extend: 'M5 3h14v4H5zm1 4C2 12 8 16 4 21M10 7C6 12 12 16 8 21m6-14c-4 5 2 9-2 14M18 7c-4 5 2 9-2 14',
  lift: 'M4 13C8 6 16 6 20 13M3 17c5-7 13-7 18 0M3 21c5-7 13-7 18 0M12 9V2M8 5l4-3 4 3',
  detail: 'M4 2h16v4H4zm3 4v4l2 2v8q3 3 6 0v-8l2-2V6m-5 6v4M8 2v2m4-2v2m4-2v2',
  pin: 'M5 18 16 7q3-3 4 0t-2 4L7 22M4 13l1-4 4-1-4-1-1-4-1 4-2 1 2 1z',
  release: 'M20 11a8 8 0 1 1-8-8h5m-3-2 3 2-3 3M7 12h10',
  store: 'M4 10v11h16V10M2 9l2-6h16l2 6q-2 5-5 1-3 4-5 0-3 4-5 0-3 4-5-1ZM9 21v-6h6v6',
  sparkle: 'M12 2c0 6-3 9-10 10 7 1 10 4 10 10 0-6 3-9 10-10-7-1-10-4-10-10ZM20 2v5m-2.5-2.5h5',
  star: 'M12 2l3 6.3 7 .9-5 4.9 1.3 7L12 18l-6.3 3.1 1.3-7-5-4.9 7-.9z',
  flower:
    'M12 6C8-3 2 6 7 9c-9-1-5 10 1 6-6 6 4 10 4 3 0 7 10 3 4-3 6 4 10-7 1-6 5-3-1-12-5-3ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v10M7 12h10',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
  trophy: 'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 3v5m-5 1h10',
  audio: 'M3 11a9 9 0 0 1 18 0v6a3 3 0 0 1-3 3h-2v-8h5M3 11v6a3 3 0 0 0 3 3h2v-8H3',
  chair: 'M5 8V6q0-3 3-3h8q3 0 3 3v2M3 10v4q0 2 2 2h14q2 0 2-2v-4M5 13h14M12 16v5M7 21h10',
  left: 'M14.5 6 8.5 12l6 6',
  right: 'M9.5 6l6 6-6 6',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  prev: 'M20 12H4m7-7-7 7 7 7',
  next: 'M4 12h16m-7-7 7 7-7 7',
  close: 'M5 5l14 14M19 5 5 19',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  menu: 'M3 6h18M3 12h18M3 18h18',
  expand: 'M4 10V4h6M20 10V4h-6M4 14v6h6m10-6v6h-6',
  arrow: 'M6 18 18 6M7 6h11v11',
  check: 'M4 12l5 5L20 6',
  undo: 'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  redo: 'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  book: 'M3 5q4-3 9 0 5-3 9 0v15q-5-3-9 0-5-3-9 0zM12 5v15',
  pencil: 'M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  back: 'M10 5 3 12l7 7M3 12h18',
  rotate: 'M3 11a9 9 0 1 1 2.6 7.3M3 4v7h7',
  orbit: 'M9 6c-4 .6-7 3-7 6s4 6 10 6 10-3 10-6c0-2-2-4-5-5M9 15l4 3-4 3M12 2v10',
  zoom: 'M16.5 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15 15l6 6M7 10h6M10 7v6',
  mirror: 'M5 18V9a7 7 0 0 1 14 0v9zM3 21h18M9 10l4-4m-3 8 5-5',
  camera: 'M5 6h3l2-3h4l2 3h3q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V9q0-3 3-3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  album: 'M4 4h16v16H4zM4 16l4-5 4 4 3-3 5 5M15 8a1 1 0 1 0 .1 0',
  sliders: 'M3 6h8m4 0h6M3 12h2m4 0h12M3 18h12m4 0h2M11 4h4v4h-4zM5 10h4v4H5zm10 6h4v4h-4z',
  vr: 'M5 5h14q3 0 3 3v8q0 3-3 3h-2c-3 0-3-4-5-4s-2 4-5 4H5q-3 0-3-3V8q0-3 3-3ZM8 12a1 1 0 1 0-2 0 1 1 0 1 0 2 0m10 0a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
  coins: 'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 10c0 4 16 4 16 0M4 14c0 4 16 4 16 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  guide: 'M9 18h6M9 21h6m-6-6C2 9 7 2 12 2s10 7 3 13',
  lock: 'M6 10h12v11H6zm2 0V7a4 4 0 0 1 8 0v3m-4 4v3',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 10v7M12 7h.05',
  download: 'M12 2v14m-5-5 5 5 5-5M4 16v5h16v-5',
  trash: 'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 5v5m4-5v5',
  heart: 'M12 21 4 13C-3 5 8 0 12 7 16 0 27 5 20 13z',
  sound: 'M4 9h4l5-5v16l-5-5H4zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M4 9h4l5-5v16l-5-5H4zM16 9l6 6m-6 0 6-6',
  eye: 'M2 12Q12-2 22 12 12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  drop: 'M12 2c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13ZM9 15q0 3 3 3',
  laptop: 'M4 17V5h16v12M2 18h20l-2 2H4z',
  mobile: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2ZM11 19h2',
  play: 'M6 4a.9.9 0 0 1 1.4-.7l13 8a.85.85 0 0 1 0 1.4l-13 8A.9.9 0 0 1 6 20Z',
  pause: 'M6 4h4v16H6zm8 0h4v16h-4z',
  github:
    'M12 .7a11.5 11.5 0 0 0-3.64 22.4c.58.1.79-.25.79-.56v-2.14c-3.2.7-3.87-1.35-3.87-1.35-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.11-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.17a11 11 0 0 1 5.76 0c2.2-1.48 3.17-1.17 3.17-1.17.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.66.8.56A11.5 11.5 0 0 0 12 .7Z',
}
export const icon = (name, size = 20) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" aria-hidden="true" fill="' +
  (['play', 'pause', 'github'].includes(name) ? 'currentColor" stroke="none' : 'none" stroke="currentColor') +
  '" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  (paths[name] || paths.sparkle) +
  '"/></svg>'
export const mark =
  '<svg class="monogram" viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><path d="M3 7h14m21 0h13M6 7c8 7 15 27 21 41 6-14 14-33 21-41M12 7c6 8 12 24 16.5 37M42 7c-4 7-10 22-15 31M17 12c2 5 6 10 10 11 5-2 8-6 10-11"/><path fill="currentColor" stroke="none" d="M27 1c.6 8 2 10 7 12-5 1-6 4-7 10-1-6-2-9-7-10 5-2 6-4 7-12Z"/></svg>'
export const wordmark =
  '<a class="brand" aria-label="Velour Hair Studio home" href="./">' + mark + '<span>Velour</span></a>'
export const esc = (v = '') =>
  String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export const hex = (v) => '#' + v.toString(16).padStart(6, '0')
export const money = (v) => '$' + v.toLocaleString('en-US')
export function fillIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]'))
    el.innerHTML = icon(el.dataset.icon, el.dataset.size || 20)
  for (const el of root.querySelectorAll('[data-brand]')) el.outerHTML = wordmark
}
