// Three small painted surfaces take the place of the tablet at the chair: a
// card with the request, a slate worn on the wrist and the mentor's board.
import { clients, modes, recipes } from '../../content/catalog.js'
import { taskName } from '../../content/techniques.js'
import { money, hex } from './icons.js'

const paper = '#fff5e6',
  ink = '#3a1724',
  gold = '#eec48c',
  dim = '#8a6570'
const face = '"DM Sans", sans-serif'
const serif = 'Cormorant, Georgia, serif'

// Break at spaces to fit a width. Returns how many lines were drawn.
export function wrap(ctx, text, x, y, width, leading, most = 9) {
  const words = String(text).split(' ')
  let line = '',
    n = 0
  for (const [i, word] of words.entries()) {
    const next = line ? line + ' ' + word : word
    if (line && ctx.measureText(next).width > width) {
      ctx.fillText(line, x, y + leading * n)
      line = word
      if (++n >= most) return n
    } else line = next
    if (i === words.length - 1) ctx.fillText(line, x, y + leading * n++, width)
  }
  return n
}

class Sign {
  constructor(game, texture, width, height) {
    this.g = game
    this.texture = texture
    this.canvas = document.createElement('canvas')
    this.canvas.width = this.w = width
    this.canvas.height = this.h = height
    this.ctx = this.canvas.getContext('2d', { alpha: false })
    this.keys = []
    this.hot = [-1, -1]
    this.dirty = true
  }
  find(u, v) {
    const x = u * this.w,
      y = v * this.h
    return u < 0 ? -1 : this.keys.findIndex((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h)
  }
  hover(hand, u, v) {
    const id = this.find(u, v)
    if (id === this.hot[hand]) return
    this.hot[hand] = id
    this.dirty = true
    if (id >= 0) this.g.hands.buzz(hand, 0.08, 10)
  }
  press(u, v, hand) {
    const key = this.keys[this.find(u, v)]
    if (!key) return
    this.g.hands.buzz(hand, 0.34, 24)
    this.g.sound.play('clip', null, 0.2)
    key.run()
    this.dirty = true
  }
  font(size, weight = 500, family = face) {
    this.ctx.font = weight + ' ' + size + 'px ' + family
  }
  key(label, x, y, w, h, run, { on = false, small = false } = {}) {
    const { ctx } = this
    const hot = this.hot.includes(this.keys.length)
    this.keys.push({ x, y, w, h, run, label })
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 14)
    ctx.fillStyle = hot ? '#ffe2b5' : on ? gold : '#48202e'
    ctx.fill()
    ctx.fillStyle = hot || on ? ink : paper
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    this.font(small ? 25 : 31, 650)
    ctx.fillText(label, x + w / 2, y + h / 2 + 2, w - 12)
  }
  send() {
    this.dirty = false
    this.g.e.renderer.setTexture(this.texture, this.canvas)
  }
}

export class Slate extends Sign {
  constructor(game) {
    super(game, 11, 590, 420)
  }
  paint() {
    if (!this.dirty) return
    const { ctx, g } = this
    const { title, detail, color } = g.hands.reading
    ctx.fillStyle = '#231019'
    ctx.fillRect(0, 0, this.w, this.h)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    let x = 26
    if (color !== null) {
      ctx.beginPath()
      ctx.arc(62, 68, 34, 0, 7)
      ctx.fillStyle = hex(color)
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = gold
      ctx.stroke()
      x = 118
    }
    ctx.fillStyle = gold
    this.font(42, 700)
    ctx.fillText(title, x, 58, this.w - x - 24)
    ctx.fillStyle = paper
    this.font(29)
    ctx.fillText(detail, x, 103, this.w - x - 24)
    this.keys = []
    const w = 173,
      h = 128,
      gap = 16
    const at = (i) => [22 + (i % 3) * (w + gap), 132 + Math.floor(i / 3) * (h + 14), w, h]
    this.key('Undo', ...at(0), () => {
      g.travel(-1)
      g.emit('undone')
    })
    this.key('−', ...at(1), () => g.hands.adjust(-1))
    this.key('+', ...at(2), () => g.hands.adjust(1))
    this.key('Redo', ...at(3), () => g.travel(1))
    this.key('Show me', ...at(4), () => g.inspect(), { on: g.inspecting })
    this.key('Menu', ...at(5), () => g.togglePanel(), { on: g.panelOpen })
    this.send()
  }
}

export class Card extends Sign {
  constructor(game) {
    super(game, 9, 690, 900)
  }
  paint() {
    if (!this.dirty) return
    const { ctx, g } = this
    const s = g.studio,
      v = g.visit,
      who = clients[v.client]
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, this.w, this.h)
    ctx.strokeStyle = '#cda06a'
    ctx.lineWidth = 5
    ctx.strokeRect(16, 16, this.w - 32, this.h - 32)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillStyle = ink
    this.font(74, 600, serif)
    ctx.fillText(who.name, 46, 104, 370)
    this.font(27, 600)
    ctx.fillStyle = '#a5643f'
    ctx.fillText(modes[v.mode].name.toUpperCase(), 48, 148, 360)
    if (g.portrait) {
      if (this.source !== g.portrait) {
        this.source = g.portrait
        this.image = new Image()
        this.image.onload = () => {
          this.dirty = true
        }
        this.image.src = g.portrait
      }
      if (this.image.complete && this.image.naturalWidth) {
        ctx.fillStyle = '#cda06a'
        ctx.fillRect(438, 42, 212, 254)
        ctx.drawImage(this.image, 443, 47, 202, 244)
      }
    }
    this.keys = []
    ctx.fillStyle = ink
    if (g.booked) {
      this.result(s.receipt)
      this.send()
      return
    }
    this.font(30, 400)
    ctx.fillStyle = dim
    // While the client talks, the card doubles as a caption.
    const spoken = g.guest?.caption?.text
    if (spoken) ctx.fillStyle = ink
    wrap(ctx, '“' + (spoken || recipes[v.recipe].request) + '”', 48, 200, 366, 39, 4)
    if (g.freedom || g.relaxed) {
      this.font(38, 500)
      ctx.fillStyle = ink
      wrap(ctx, 'No brief today. Style whatever you like, then ring the bell.', 48, 420, 590, 52)
      this.send()
      return
    }
    v.tasks.forEach((task, i) => {
      const y = 340 + i * 118
      const done = s.grade.tasks[i] >= 0.985
      const hot = this.hot.includes(i)
      const chosen = g.hands.goal === i
      this.keys.push({ x: 36, y, w: this.w - 72, h: 106, run: () => this.choose(i), label: taskName(task) })
      ctx.beginPath()
      ctx.roundRect(36, y, this.w - 72, 106, 16)
      ctx.fillStyle = hot ? '#ffdca6' : chosen ? '#f6d8b0' : '#f6e6d2'
      ctx.fill()
      const x = 92
      ctx.beginPath()
      ctx.arc(x, y + 53, 28, 0, 7)
      ctx.fillStyle = done ? '#4f7a52' : '#e3cbb0'
      ctx.fill()
      if (done) {
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 7
        ctx.beginPath()
        ctx.moveTo(x - 12, y + 54)
        ctx.lineTo(x - 3, y + 64)
        ctx.lineTo(x + 14, y + 42)
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.moveTo(x, y + 53)
        ctx.arc(x, y + 53, 28, -Math.PI / 2, -Math.PI / 2 + s.grade.tasks[i] * Math.PI * 2)
        ctx.fillStyle = '#bd7a45'
        ctx.fill()
      }
      let left = 142
      if (task.kind === 2) {
        ctx.beginPath()
        ctx.arc(166, y + 53, 24, 0, 7)
        ctx.fillStyle = hex(task.value)
        ctx.fill()
        left = 206
      }
      ctx.fillStyle = ink
      this.font(35, 600)
      ctx.fillText(taskName(task), left, y + 65, this.w - left - 60)
    })
    const at = 340 + v.tasks.length * 118 + 54
    this.font(29, 600)
    ctx.fillStyle = '#a5643f'
    ctx.fillText('Match ' + s.grade.score + '%', 48, at, 280)
    if (g.career) {
      ctx.textAlign = 'right'
      ctx.fillText(money(v.fee) + ' + tip', this.w - 48, at, 280)
    }
    this.send()
  }
  choose(i) {
    const { g } = this
    g.hands.goal = i
    const step = g.studio.grade.tasks[i] >= 0.985 ? null : g.firstStep(i)
    if (step) {
      g.hands.open(step.tool)
      if (!g.lesson?.running) g.hands.point(step.tool, true)
      for (const h of [0, 1])
        if (g.hands.held[h]?.tool === step.tool) {
          g.hands.target = h
          g.choose(step)
          g.hands.target = null
        }
    }
    g.emit('goal', i)
  }
  result(r) {
    const { ctx, g } = this
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    this.font(190, 600, serif)
    ctx.fillText(r.score, this.w / 2, 500)
    this.font(33, 600)
    ctx.fillStyle = '#a5643f'
    ctx.fillText(
      r.score >= 95
        ? 'I love it!'
        : r.passed
          ? 'That is just what I asked for.'
          : 'Not quite what I asked for.',
      this.w / 2,
      556,
      600,
    )
    ctx.fillStyle = ink
    this.font(36, 500)
    if (g.career && r.total) {
      ctx.fillText('Service ' + money(r.service) + '   ·   Tip ' + money(r.tip), this.w / 2, 648, 600)
      this.font(46, 700)
      ctx.fillText(money(r.total) + ' earned', this.w / 2, 716, 600)
    }
    this.font(31, 500)
    ctx.fillStyle = dim
    ctx.fillText(
      'Ring the bell for your ' + (g.studio.party ? 'next guest' : 'next client'),
      this.w / 2,
      826,
      600,
    )
  }
}

export class Board extends Sign {
  constructor(game) {
    super(game, 8, 1200, 600)
    this.until = 0
    this.message = null
    this.lesson = null
  }
  get visible() {
    return !!this.lesson || performance.now() < this.until
  }
  notice(text) {
    this.message = text
    this.until = performance.now() + 2600 + text.length * 34
    this.dirty = true
  }
  // `lesson` holds the step to show, or null to go back to plain notices.
  teach(lesson) {
    this.lesson = lesson
    this.dirty = true
  }
  paint(now) {
    if (this.message && now > this.until) {
      this.message = null
      this.dirty = true
    }
    if (!this.dirty || !this.visible) return
    const { ctx, lesson } = this
    const back = ctx.createLinearGradient(0, 0, 1200, 600)
    back.addColorStop(0, '#4b1f2f')
    back.addColorStop(1, '#200e17')
    ctx.fillStyle = back
    ctx.fillRect(0, 0, this.w, this.h)
    this.keys = []
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    if (!lesson) {
      ctx.textAlign = 'center'
      ctx.fillStyle = paper
      this.font(62, 600)
      const probe = ctx.measureText(this.message || '').width
      wrap(ctx, this.message || '', 600, probe > 1040 ? 260 : 320, 1040, 80, 4)
      this.send()
      return
    }
    ctx.fillStyle = gold
    this.font(34, 700)
    ctx.fillText('ODETTE', 56, 72)
    ctx.textAlign = 'right'
    ctx.fillText(lesson.step + ' of ' + lesson.steps, 1144, 72)
    ctx.fillStyle = '#6b3345'
    ctx.beginPath()
    ctx.roundRect(56, 92, 1088, 10, 5)
    ctx.fill()
    ctx.fillStyle = gold
    ctx.beginPath()
    ctx.roundRect(56, 92, Math.max(10, (1088 * (lesson.step - 1 + lesson.progress)) / lesson.steps), 10, 5)
    ctx.fill()
    ctx.textAlign = 'left'
    ctx.fillStyle = '#fff'
    // Long titles are set smaller instead of losing their last words.
    let size = 74
    do this.font(size, 700)
    while (ctx.measureText(lesson.title).width > 1088 && (size -= 3) > 40)
    ctx.fillText(lesson.title, 56, 186)
    ctx.fillStyle = lesson.praise ? gold : paper
    this.font(53, 500)
    wrap(ctx, lesson.praise || this.message || lesson.text, 56, 268, 1088, 66, 3)
    if (lesson.fit) {
      const { g } = this
      const cm = (x) => (x > 0 ? '+' : '') + Math.round(x * 100) + ' cm'
      const pair = (x, key, label) => {
        this.key('−', x, 478, 84, 92, () => g.fitPlayer(key, -1))
        ctx.textAlign = 'center'
        ctx.fillStyle = gold
        this.font(27, 600)
        ctx.fillText(label, x + 175, 508)
        ctx.fillStyle = paper
        this.font(33, 700)
        ctx.fillText(cm(g.prefs[key]), x + 175, 550)
        this.key('+', x + 266, 478, 84, 92, () => g.fitPlayer(key, 1))
      }
      pair(56, 'stature', 'My height')
      pair(460, 'arm', 'My reach')
      this.key('Ready', 880, 478, 264, 92, () => g.lesson.ready(), { on: true })
      this.send()
      return
    }
    this.key('Skip step', 56, 478, 330, 92, () => this.g.lesson.skip())
    this.key('End lesson', 414, 478, 330, 92, () => this.g.lesson.finish(true))
    this.send()
  }
}
