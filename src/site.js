import './base.css'
import './site.css'
import { modes, tools, studios } from '../content/catalog.js'
import { interiors } from '../content/interiors.js'
import { looks, toolDemos, gallery, modeImages } from '../content/showcase.js'
import { fillIcons, icon, esc, hex } from './ui/icons.js'
import { $, pad } from './ui/dom.js'
fillIcons()

// In a headset, the first button says what it does there.
navigator.xr
  ?.isSessionSupported('immersive-vr')
  .then((yes) => {
    if (yes) document.querySelector('.hero-actions .btn.gold').lastChild.data = 'Play in VR'
  })
  .catch(() => {})

const slides = ['Copper Waves', 'Sculpted Coils', 'Champagne Bob']
const covers = document.querySelectorAll('.cover')
let slide = 0
function advance(step) {
  slide = (slide + step + slides.length) % slides.length
  const index = slide
  function reveal() {
    if (index !== slide) return
    covers.forEach((node, i) => {
      node.classList.toggle('active', i === index)
      node.setAttribute('aria-hidden', i !== index)
    })
  }
  if (step)
    covers[index]
      .decode()
      .then(reveal)
      .catch(() => {})
  else reveal()
  $('look-label').textContent = slides[slide]
  $('look-no').textContent = pad(slide + 1)
  document.querySelector('.look-count b').style.transform = 'translateX(' + slide * 100 + '%)'
}
advance(0)
$('previous').onclick = () => advance(-1)
$('forward').onclick = () => advance(1)
let swipe
$('overview').addEventListener(
  'touchstart',
  (ev) => {
    swipe = ev.touches[0]
  },
  { passive: true },
)
$('overview').addEventListener(
  'touchend',
  (ev) => {
    if (!swipe) return
    const dx = ev.changedTouches[0].clientX - swipe.clientX,
      dy = ev.changedTouches[0].clientY - swipe.clientY
    if (Math.abs(dx) > 65 && Math.abs(dy) < 35) advance(dx > 0 ? -1 : 1)
  },
  { passive: true },
)

function expand(open) {
  $('navigation').classList.toggle('open', open)
  $('menu').setAttribute('aria-expanded', open)
  $('menu').setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
  $('menu').innerHTML = icon(open ? 'close' : 'menu', 25)
}
$('menu').onclick = () => expand(!$('navigation').classList.contains('open'))
$('links').onclick = () => expand(false)
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') expand(false)
})

const cinema = $('cinema'),
  video = cinema.querySelector('video')
function sourceVideo(id, format, start = 0) {
  const captions = video.textTracks[0]?.mode === 'showing'
  video.dataset.film = id
  video.dataset.format = format
  video.src = 'art/' + id + '.' + format
  const track = document.createElement('track')
  Object.assign(track, {
    kind: 'captions',
    src: 'art/' + id + '.vtt',
    label: 'English',
    srclang: 'en',
    default: captions,
  })
  video.replaceChildren(track)
  video.load()
  if (start) video.currentTime = start
}
// Use the smaller VP8 print where possible. Some decoders accept a header
// but fail during playback, so give the other format one chance to resume.
video.addEventListener('error', () => {
  if (!video.error || video.dataset.retried) return
  video.dataset.retried = 'yes'
  const position = video.currentTime
  sourceVideo(video.dataset.film, video.dataset.format === 'mp4' ? 'webm' : 'mp4', position)
  if (cinema.open) video.play().catch(() => {})
})
function movie(id) {
  const quiet = id === 'ritual'
  document.body.classList.add('movie')
  for (const button of cinema.querySelectorAll('[data-film]'))
    button.setAttribute('aria-pressed', String(button.dataset.film === id))
  video.setAttribute(
    'aria-label',
    quiet ? 'A quiet appointment, Velour ASMR film' : 'Velour Hair Studio gameplay trailer',
  )
  if (video.dataset.film !== id) {
    video.poster = 'art/look-' + (quiet ? 1 : 0) + '-scene.webp'
    delete video.dataset.retried
    sourceVideo(id, video.canPlayType('video/webm; codecs="vp8, opus"') ? 'webm' : 'mp4')
  }
  if (!cinema.open) cinema.showModal()
  video.play().catch(() => {
    /* The native controls remain available. */
  })
}
for (const button of document.querySelectorAll('[data-trailer]'))
  button.onclick = () => movie(button.dataset.trailer || 'velour')
for (const button of cinema.querySelectorAll('[data-film]')) button.onclick = () => movie(button.dataset.film)
$('close-cinema').onclick = () => cinema.close()
cinema.onclose = () => {
  video.pause()
  document.body.classList.remove('movie')
}
cinema.onclick = (event) => {
  const b = cinema.getBoundingClientRect()
  if (event.clientX < b.x || event.clientX > b.right || event.clientY < b.y || event.clientY > b.bottom)
    cinema.close()
}
const frameName = (id, frame) => 'art/look-' + id + '-' + frame + '.webp'
$('photos').innerHTML = gallery
  .map((id, index) => {
    const look = looks[id]
    return (
      '<figure><div class="comparison"><img loading="lazy" width="600" height="720" src="' +
      frameName(id, 'after') +
      '" alt="Finished ' +
      esc(look.name) +
      '"><img loading="lazy" class="start" width="600" height="720" src="' +
      frameName(id, 'before') +
      '" alt="Original hairstyle"><span>Before</span><span>After</span><i>' +
      icon('left', 17) +
      icon('right', 17) +
      '</i><input type="range" min="0" max="100" value="42" aria-label="Compare ' +
      esc(look.name) +
      '"></div><figcaption><span>' +
      pad(index + 1) +
      '</span> ' +
      esc(look.name) +
      '</figcaption></figure>'
    )
  })
  .join('')
for (const el of document.querySelectorAll('.comparison input'))
  el.oninput = () => el.parentNode.style.setProperty('--split', el.value + '%')
const modeList = document.querySelector('.mode-tabs')
modeList.innerHTML = modes
  .map(
    (m) =>
      '<button data-mode="' + m.id + '">' + icon(m.icon, 22) + esc(m.name) + icon('next', 18) + '</button>',
  )
  .join('')
const selectMode = (id) => {
  const m = modes[id]
  for (const b of modeList.children) b.setAttribute('aria-pressed', +b.dataset.mode === id)
  document.querySelector('.mode-detail').innerHTML =
    '<img loading="lazy" src="' +
    frameName(modeImages[id], 'scene') +
    '" alt=""><div><span class="eyebrow">' +
    pad(+id + 1) +
    ' / ' +
    modes.length +
    '</span><h3>' +
    esc(m.name) +
    '</h3><p>' +
    esc(m.description) +
    '</p><a class="btn" href="play.html?mode=' +
    m.id +
    '">Play this mode ' +
    icon('arrow', 16) +
    '</a></div>'
}
modeList.onclick = (ev) => {
  const button = ev.target.closest('button')
  if (button) selectMode(+button.dataset.mode)
}
selectMode(0)
let live = null,
  pending = null,
  active = false,
  mode = 'looks',
  selected = 0
const status = document.querySelector('.stage-status')
const load = async () => {
  if (!pending)
    pending = (async () => {
      const { Showcase } = await import('./ui/demo.js')
      live = await Showcase.mount($('preview'))
      live.select(mode, selected)
      live.running(active)
      status.hidden = true
    })().catch((error) => {
      console.warn('3D preview unavailable', error.message)
      status.innerHTML = '<div>Enable WebGL 2 to use the 3D studio.</div>'
      $('preview').hidden = true
    })
  await pending
}
const stage = $('stage')
const observer = new IntersectionObserver(
  (entries) => {
    active = entries[0].isIntersecting
    if (active) load()
    live?.running(active)
  },
  { rootMargin: '50px 0px' },
)
observer.observe(stage)

function populate() {
  const buttons = $('show-tabs').querySelectorAll('button')
  for (const b of buttons) {
    b.classList.toggle('chosen', b.dataset.page === mode)
    b.setAttribute('aria-pressed', b.dataset.page === mode)
  }
  const list = mode === 'looks' ? looks : mode === 'salon' ? studios : toolDemos
  $('show-options').className = mode
  $('show-options').innerHTML =
    list
      .map((item, i) => {
        const tool = mode === 'tools' ? tools[item.tool] : null
        const name = mode === 'salon' ? item[0] : item.name
        const desc = mode === 'salon' ? item[1] : mode === 'tools' ? item.text : item.subtitle
        const avatar = tool
          ? icon(tool.icon, 24)
          : '<i style="--swatch:' + hex(mode === 'looks' ? item.accent : interiors[i].wall) + '"></i>'
        return (
          '<button title="' +
          esc(desc) +
          '" data-select="' +
          i +
          '" aria-pressed="' +
          (selected === i) +
          '">' +
          avatar +
          '<span>' +
          esc(name) +
          (tool ? '' : '<small>' + esc(desc) + '</small>') +
          '</span>' +
          (tool ? '' : icon('right', 18)) +
          '</button>'
        )
      })
      .join('') +
    (mode === 'tools'
      ? '<p class="tool-info" aria-live="polite">' +
        esc(toolDemos[selected]?.text ?? 'Choose a tool to try it on the client.') +
        '</p>'
      : '')
}
$('show-tabs').onclick = (event) => {
  const next = event.target.closest('[data-page]')?.dataset.page
  if (!next) return
  mode = next
  selected = mode === 'tools' ? -1 : 0
  populate()
  live?.select(mode, selected)
}
$('show-options').onclick = async (event) => {
  const el = event.target.closest('[data-select]')
  if (!el) return
  selected = +el.dataset.select
  await load()
  live?.select(mode, selected, true)
  populate()
  if (event.detail === 0)
    $('show-options')
      .querySelector('[data-select="' + selected + '"]')
      .focus()
}
document.querySelector('[data-demo="reset"]').onclick = () => {
  if (mode === 'tools') {
    selected = -1
    populate()
  }
  live?.select(mode, selected)
}
populate()
