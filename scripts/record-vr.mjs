// Films real play in the emulated headset on a clock of its own, so every
// frame is drawn at full quality however long it takes. Hands follow a
// script of positions. The sound track is rebuilt from the cues the game
// asked for, at the moments it asked for them.
//   node scripts/record-vr.mjs [--proofs]
import { spawn, execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { action, browser } from '../tests/browser.mjs'

const fps = 30
const proofs = process.argv.includes('--proofs')
const folder = 'test-results/film'
await mkdir(folder, { recursive: true })

const b = await browser({ headset: true, width: 1600, height: 900, pixels: 1 })
const { page } = b
await page.addInitScript(() => {
  // Time stands still until the camera asks for the next frame.
  let now = 1000
  const queue = new Map()
  let id = 0
  const real = window.requestAnimationFrame.bind(window)
  window.held = false
  const clock = performance.now.bind(performance)
  performance.now = () => (window.held ? now : clock())
  window.requestAnimationFrame = (f) => {
    if (!window.held) return real((t) => (window.held ? queue.set(++id, f) : f(t)))
    queue.set(++id, f)
    return id
  }
  window.cancelAnimationFrame = (n) => queue.delete(n)
  window.hold = () => {
    now = clock()
    window.held = true
  }
  window.advance = (ms) => {
    now += ms
    const due = [...queue.values()]
    queue.clear()
    for (const f of due) f(now)
  }
})
await b.goto()
await page.evaluate(() => {
  headset.stereoEnabled = false
  headset.fovy = 1.02
  headset.controllers.left.position.set(-0.2, 1.0, -0.1)
  headset.controllers.right.position.set(0.22, 1.0, -0.1)
})
await action(page, 'xr').click()
await page.waitForFunction(() => Boolean(headset.activeSession))
await page.waitForTimeout(700)

await page.evaluate(async () => {
  const g = (window.g = document.getElementById('view').game)
  const base = './audio/'
  const decoder = new OfflineAudioContext(1, 1, 44100)
  const cache = new Map()
  const load = async (key) => {
    if (!cache.has(key)) {
      const bytes = await (await fetch(base + key + '.mp3')).arrayBuffer()
      cache.set(key, await decoder.decodeAudioData(bytes))
    }
    return cache.get(key)
  }
  window.cues = []
  const at = () => window.filmTime ?? 0
  const s = g.sound
  // Voices keep their real length and shape on the film's clock.
  const loudness = (line) => {
    if (!line?.audio) return 0
    const data = line.audio.getChannelData(0)
    const k = Math.floor((at() - line.from) * line.pitch * line.audio.sampleRate)
    if (k < 0 || k >= data.length) return 0
    let sum = 0
    for (let i = k; i < Math.min(k + 700, data.length); i++) sum += data[i] * data[i]
    const loud = Math.min(1, Math.max(0, Math.sqrt(sum / 700) - 0.011) * 7.5)
    line.open += (loud - line.open) * 0.55
    return line.open
  }
  const over = (line) => line && at() > line.from + line.audio.duration / line.pitch
  s.say = async (key, pitch = 1) => {
    const audio = await load(key)
    s.talk = { audio, pitch, from: at(), open: 0, round: 0, src: null }
    cues.push({ t: at(), file: key, rate: pitch, gain: 1 })
    return audio.duration / pitch
  }
  s.voice = () => {
    if (over(s.talk)) s.talk = null
    return loudness(s.talk)
  }
  s.speak = async (id, desk) => {
    // This short follows its scripted Odette and client dialogue only.
    if (desk) return
    const audio = await load('voice/' + id)
    s.line = { audio, pitch: 1, from: at(), open: 0, meter: true }
    cues.push({ t: at(), file: 'voice/' + id, rate: 1, gain: 1 })
  }
  s.tutor = () => {
    if (over(s.line)) s.line = null
    return loudness(s.line)
  }
  s.quiet = () => {
    s.talk = null
  }
  s.hush = () => {
    s.line = null
  }
  const last = {}
  s.play = async (key, where, strength = 0.75) => {
    if (at() - (last[key] ?? -9) < 0.42) return
    last[key] = at()
    cues.push({ t: at(), file: key, foley: true, gain: strength })
  }
  s.strike = (partials, strength) => cues.push({ t: at(), partials, strength })
  s.swell = () => cues.push({ t: at(), swell: true })
  s.release = s.tune = s.duck = s.mix = s.follow = s.hushMusic = () => {}
  const names = [
    'cast/heart/gasp',
    'cast/heart/goodColor',
    'cast/heart/tip',
    'cast/heart/touch1',
    'cast/heart/cut1',
    'voice/welcome',
    'cast/bella/gasp',
    'cast/fenrir/love1',
  ]
  await Promise.all(names.map(load))
  window.hold()
})

// ---- the script: seconds, then what the hands and the camera do
const shots = [
  {
    name: 'sign',
    seconds: 3.6,
    setup: () => {
      const r = g.stage
      if (r) Object.assign(r, { phase: 'title', t: 0, sign: 0, dark: 1 })
      g.greeted = false
      g.prefs.lesson = 0
    },
    head: [
      [0, 0, 1.34, 0.02, 0, -0.03],
      [3.6, 0, 1.34, 0, 0, 0],
    ],
    right: [
      [0, 0.2, 0.95, -0.2],
      [0.9, 0.16, 1.08, -0.3],
      [1.9, 0.02, 1.235, -0.53],
      [2.3, 0.02, 1.235, -0.55],
      [3.6, 0.14, 1.05, -0.32],
    ],
    left: [
      [0, -0.2, 0.98, -0.1],
      [3.6, -0.22, 1.0, -0.12],
    ],
    tip: 'right',
  },
  {
    name: 'odette',
    seconds: 4.4,
    head: [
      [0, 0, 1.34, 0, 0.05, 0],
      [1.4, -0.03, 1.36, 0, 0.55, 0.03],
      [4.4, -0.08, 1.37, -0.05, 0.6, 0.02],
    ],
    right: [
      [0, 0.1, 1.12, -0.3],
      [2, 0.2, 1.0, -0.15],
      [4.4, 0.2, 1.0, -0.15],
    ],
    left: [
      [0, -0.22, 0.95, -0.1],
      [4.4, -0.22, 0.95, -0.1],
    ],
    title: 'Learn from Odette',
  },
  {
    name: 'touch',
    seconds: 3.4,
    setup: () => {
      g.lesson.finish(true)
      g.next(g.studio.offer(0, 77, 0, 0))
      g.hands.board.clear()
      g.guest.reset()
      g.guest.after = 0
      g.company.place = 2
      g.e.controls[0] = -0.1
    },
    head: [
      [0, 0, 1.4, 0.04, -0.02, -0.14],
      [3.4, 0.02, 1.4, 0.01, -0.04, -0.16],
    ],
    right: [
      [0, 0.24, 1.2, -0.3],
      [0.7, 0.13, 1.36, -0.42],
      [1.7, 0.12, 1.08, -0.4],
      [2.2, 0.16, 1.32, -0.42],
      [3.4, 0.12, 1.06, -0.38],
    ],
    left: [
      [0, -0.26, 1.2, -0.3],
      [1.0, -0.14, 1.32, -0.42],
      [2.1, -0.14, 1.05, -0.4],
      [3.4, -0.18, 1.15, -0.36],
    ],
    title: 'Use your hands',
    tip: 'both',
  },
  {
    name: 'cut',
    seconds: 4.4,
    setup: () => {
      g.hands.target = 1
      g.choose({ ...g.hands.fit(0), length: 0 })
      g.hands.target = null
      g.guest.after = 0
    },
    head: [
      [0, 0.04, 1.42, 0.02, -0.12, -0.3],
      [4.4, 0.07, 1.41, -0.02, -0.16, -0.4],
    ],
    right: [
      [0, 0.32, 1.12, -0.2],
      [0.9, 0.14, 1.185, -0.37],
      [1.5, 0.125, 1.18, -0.385],
      [2.2, 0.1, 1.175, -0.39],
      [2.7, 0.09, 1.17, -0.385],
      [4.4, 0.3, 1.1, -0.22],
    ],
    left: [
      [0, -0.25, 1.0, -0.12],
      [4.4, -0.25, 1.0, -0.12],
    ],
    trigger: [
      [0, 0],
      [0.95, 0],
      [1.05, 1],
      [1.4, 0],
      [1.6, 1],
      [2.0, 0],
      [2.2, 1],
      [2.6, 0],
      [4.4, 0],
    ],
    title: 'Every cut is real',
    tip: 'right',
  },
  {
    name: 'wash',
    seconds: 3.6,
    setup: () => {
      g.hands.empty()
      g.hands.target = 1
      g.choose(g.hands.fit(13))
      g.hands.target = null
      for (const zone of [0, 1, 2, 3, 4]) g.studio.whole({ tool: 13, zone, force: 0.55 })
      g.guest.after = 0
    },
    head: [
      [0, 0.02, 1.4, -0.06, 0, -0.16],
      [3.6, 0.0, 1.42, -0.1, 0.02, -0.2],
    ],
    right: [
      [0, 0.16, 1.36, -0.4],
      [0.6, 0.08, 1.44, -0.44],
      [1.2, 0.04, 1.47, -0.45],
      [1.8, 0.09, 1.41, -0.44],
      [2.4, 0.04, 1.47, -0.45],
      [3.0, 0.09, 1.42, -0.44],
      [3.6, 0.05, 1.46, -0.45],
    ],
    left: [
      [0, -0.16, 1.36, -0.4],
      [0.6, -0.04, 1.47, -0.45],
      [1.2, -0.09, 1.41, -0.44],
      [1.8, -0.04, 1.47, -0.45],
      [2.4, -0.09, 1.42, -0.44],
      [3.0, -0.04, 1.47, -0.45],
      [3.6, -0.08, 1.43, -0.44],
    ],
    title: 'Lather by hand',
    tip: 'both',
  },
  {
    name: 'paint',
    seconds: 4.8,
    setup: () => {
      g.hands.empty()
      g.studio.whole({ tool: 15 })
      g.studio.whole({ tool: 6 })
      g.studio.whole({ tool: 5 })
      g.hands.target = 1
      g.choose({ ...g.hands.fit(17), color: 0xb35b32, radius: 0.085 })
      g.hands.target = null
      g.guest.after = 1e9
    },
    head: [
      [0, 0.0, 1.38, -0.03, 0.02, -0.1],
      [4.8, 0.03, 1.38, -0.06, -0.06, -0.08],
    ],
    right: [
      [0, 0.24, 1.2, -0.3],
      [0.6, 0.13, 1.42, -0.38],
      [1.5, 0.12, 1.05, -0.38],
      [1.9, 0.08, 1.45, -0.38],
      [2.7, 0.1, 1.1, -0.38],
      [3.1, -0.06, 1.45, -0.38],
      [3.9, -0.1, 1.08, -0.38],
      [4.8, 0.2, 1.1, -0.28],
    ],
    left: [
      [0, -0.16, 1.0, -0.22],
      [4.8, -0.15, 1.02, -0.22],
    ],
    trigger: [
      [0, 0],
      [0.5, 1],
      [4.1, 1],
      [4.2, 0],
      [4.8, 0],
    ],
    title: 'Mix a shade. Paint it on.',
    tip: 'right',
  },
  {
    name: 'mirror',
    seconds: 11.6,
    setup: () => {
      g.hands.empty()
      for (const x of [5, 17, 8]) g.studio.whole(g.hands.fit(x))
      g.edited()
      g.guest.after = 0
      g.guest.cheer = 0
      g.company.place = 2
      g.finish()
    },
    head: [
      [0, 0, 1.36, 0.02, 0, -0.06],
      [3.4, 0, 1.36, -0.05, 0, -0.1],
      [5.6, 0, 1.36, 0, 0, -0.03],
      [11.6, 0, 1.36, -0.05, 0.0, -0.03],
    ],
    right: [
      [0, 0.3, 0.9, 0.05],
      [11.6, 0.3, 0.9, 0.05],
    ],
    left: [
      [0, -0.3, 0.9, 0.05],
      [11.6, -0.3, 0.9, 0.05],
    ],
    title: 'Then turn the chair to the mirror',
  },
  ...[
    [1, [[5], [17, { color: 0x2758a8 }], [0, { length: 0.24 }]]],
    [3, [[5], [22, { variant: 0 }]]],
    [27, [[5], [17, { color: 0xe7598c }], [8, { length: 0.62, variant: 1 }]]],
  ].map(([client, steps], i) => ({
    name: 'look' + i,
    seconds: 1.5,
    data: { client, steps },
    setup: ({ client, steps }) => {
      g.reveal.cancel()
      g.next(g.studio.offer(3, 40 + client, client, 0))
      for (const [tool, more] of steps) g.studio.whole({ tool, ...more })
      g.hands.board.clear()
      g.guest.reset()
      g.guest.after = 1e9
      g.guest.queue = null
      g.guest.cheer = 1
      g.e.controls[0] = -0.5
      g.e.controls[9] = 1
      g.e.controls[101] = 1
      g.film = true
    },
    turn: 0.55,
    head: [
      [0, 0, 1.35, -0.04, 0, -0.02],
      [1.5, 0, 1.35, -0.1, 0, -0.02],
    ],
    right: [
      [0, 0.3, 0.8, 0.1],
      [1.5, 0.3, 0.8, 0.1],
    ],
    left: [
      [0, -0.3, 0.8, 0.1],
      [1.5, -0.3, 0.8, 0.1],
    ],
  })),
  {
    name: 'room',
    title: 'Velour Hair Studio',
    sub: 'Free to play in your browser  ·  VR and desktop',
    seconds: 3.4,
    setup: () => {
      g.next(g.studio.offer(1, 1, 0, 0))
      for (const x of [5, 17, 8]) g.studio.whole(g.hands.fit(x))
      g.hands.board.clear()
      g.guest.after = 1e9
      g.guest.queue = null
      g.film = true
    },
    head: [
      [0, 1.0, 1.55, 1.35, 0.5, -0.08],
      [3.4, 0.45, 1.55, 1.45, 0.22, -0.07],
    ],
    right: [
      [0, 1.4, 0.4, 1.9],
      [3.4, 1.4, 0.4, 1.9],
    ],
    left: [
      [0, 1.4, 0.4, 1.9],
      [3.4, 1.4, 0.4, 1.9],
    ],
  },
]

const raw = folder + '/vr-raw.mp4'
const out = proofs
  ? null
  : spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-framerate',
        String(fps),
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-threads',
        '6',
        raw,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
const done = out && once(out, 'close')
const marks = {}
let time = 0
for (const shot of shots) {
  marks[shot.name] = time
  await page.evaluate(
    async ([t, setup, data]) => {
      window.filmTime = t
      if (setup) (0, eval)('(' + setup + ')')(data)
      // Decoded voices arrive on real promises.
      await new Promise((r) => setTimeout(r, 60))
    },
    [time, shot.setup?.toString(), shot.data],
  )
  const count = Math.round(shot.seconds * fps)
  for (let i = 0; i < count; i++) {
    const t = i / fps
    const want = !proofs || i === Math.floor(count * 0.3) || i === Math.floor(count * 0.62) || i === count - 3
    const url = await page.evaluate(
      async ([t, clock, tracks, want, fps]) => {
        const ease = (x) => x * x * (3 - 2 * x)
        const at = (keys) => {
          let k = 0
          while (k < keys.length - 2 && keys[k + 1][0] <= t) k++
          const [a, b] = [keys[k], keys[k + 1]]
          const u = ease(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))))
          return a.slice(1).map((v, i) => v + (b[i + 1] - v) * u)
        }
        window.filmTime = clock
        const [x, y, z, yaw, pitch] = at(tracks.head)
        headset.position.set(x + 0.003 * Math.sin(clock * 0.9), y + 0.002 * Math.sin(clock * 1.7), z)
        const [cy, sy, cx, sx] = [
          Math.cos(yaw / 2),
          Math.sin(yaw / 2),
          Math.cos(pitch / 2),
          Math.sin(pitch / 2),
        ]
        headset.quaternion.set(cy * sx, sy * cx, -sy * sx, cy * cx)
        const f = g.e.feedback
        for (const [h, side] of ['left', 'right'].entries()) {
          const to = at(tracks[side])
          const { position } = headset.controllers[side]
          // Aim with the fingertip or the working end, as a player does.
          if (tracks.tip === side || tracks.tip === 'both') {
            const k = 138 + h * 3
            const off = [position.x - f[k], position.y - f[k + 1], position.z - f[k + 2]]
            if (Math.hypot(...off) < 0.5) to.forEach((_, i) => (to[i] += off[i]))
          }
          position.set(...to)
        }
        headset.controllers.right.updateButtonValue('trigger', tracks.trigger ? at(tracks.trigger)[0] : 0)
        if (tracks.turn) g.e.controls[0] += tracks.turn / fps
        if (g.film) g.e.controls[101] = 1
        // Two steps of the game for each frame of film keep the hair smooth.
        window.advance(500 / fps)
        window.advance(500 / fps)
        await null
        if (!want) return null
        const film = (window.filmStrip ??= Object.assign(document.createElement('canvas'), {
          width: 1600,
          height: 900,
        }))
        const c = film.getContext('2d')
        c.drawImage(g.e.canvas, 0, 0, 1600, 900)
        if (tracks.title) {
          const show = Math.min(
            1,
            Math.max(
              0,
              Math.min((t - 0.25) / 0.5, (tracks.seconds - 0.2 - t) / 0.4, tracks.sub ? 9 : (3.6 - t) / 0.4),
            ),
          )
          if (show > 0) {
            const shade = c.createLinearGradient(0, 620, 0, 900)
            shade.addColorStop(0, 'rgba(18,6,11,0)')
            shade.addColorStop(1, 'rgba(18,6,11,' + 0.8 * show + ')')
            c.fillStyle = shade
            c.fillRect(0, 620, 1600, 280)
            c.globalAlpha = show
            c.fillStyle = '#fff4e4'
            c.font = '600 72px Cormorant, Georgia, serif'
            c.fillText(tracks.title, 76, tracks.sub ? 790 : 824)
            if (tracks.sub) {
              c.fillStyle = '#eec48c'
              c.font = '500 34px "DM Sans", sans-serif'
              c.fillText(tracks.sub, 80, 846)
            }
            c.globalAlpha = 1
          }
        }
        return film.toDataURL('image/jpeg', 0.95)
      },
      [
        t,
        time + t,
        {
          head: shot.head,
          left: shot.left,
          right: shot.right,
          trigger: shot.trigger,
          turn: shot.turn,
          tip: shot.tip,
          title: shot.title,
          sub: shot.sub,
          seconds: shot.seconds,
        },
        want,
        fps,
      ],
    )
    if (!url) continue
    const jpg = Buffer.from(url.split(',')[1], 'base64')
    if (proofs) await writeFile(folder + '/' + shot.name + '-' + i + '.jpg', jpg)
    else if (!out.stdin.write(jpg)) await once(out.stdin, 'drain')
  }
  if (shot.name === 'look2' || shot.name === 'room')
    await page.evaluate(() => {
      g.film = false
      g.e.controls[101] = 0
    })
  time += shot.seconds
  console.log(shot.name, time.toFixed(1))
}
const cues = await page.evaluate(() => window.cues)
await writeFile(folder + '/vr-cues.json', JSON.stringify({ cues, marks, time }))
if (out) {
  out.stdin.end()
  await done
}
if (b.errors.length) console.error(b.errors.slice(0, 5))
await b.close()

// ---- the sound track
// Voices and recordings go in where the game played them. Bells, chimes and
// the swell before the mirror are synthesized again from the same partials.
if (!proofs) {
  const { takes } = await import('../src/host/sound.js')
  const input = ['-i', 'public/audio/music/evening.mp3']
  const chain = []
  const quiet = marks.mirror
  chain.push(
    '[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=' +
      time +
      ",volume=0.62,afade=t=in:st=2:d=1.4,volume=0.16:enable='between(t," +
      (quiet + 0.2) +
      ',' +
      (quiet + 5.5) +
      ")',afade=t=out:st=" +
      (time - 1.6) +
      ':d=1.6[m0]',
  )
  let n = 0
  const place = (filter, at) => {
    n++
    chain.push(
      filter + ',aformat=channel_layouts=stereo,adelay=' + Math.round(at * 1000) + ':all=1[m' + n + ']',
    )
  }
  for (const cue of cues) {
    if (cue.t > time - 0.2) continue
    if (cue.file) {
      input.push('-i', 'public/audio/' + cue.file + '.mp3')
      const k = input.length / 2
      const take = takes[cue.file]?.[n % takes[cue.file].length]
      const cut = take
        ? 'atrim=start=' + take[0] + ':duration=' + take[1] + ',asetpts=PTS-STARTPTS,'
        : cue.foley
          ? 'atrim=duration=1.1,'
          : ''
      // Nobody talks across a cut.
      const next = Object.values(marks).find((x) => x > cue.t + 0.05) ?? time
      const stop = cue.foley
        ? ''
        : ',atrim=duration=' +
          Math.max(0.5, next - cue.t + 0.15) +
          ',afade=t=out:st=' +
          Math.max(0.3, next - cue.t - 0.1) +
          ':d=0.25'
      const rate = cue.rate && cue.rate !== 1 ? ',asetrate=48000*' + cue.rate + ',aresample=48000' : ''
      place(
        '[' +
          k +
          ':a]aresample=48000,' +
          cut +
          'volume=' +
          (cue.foley ? 0.55 * cue.gain + 0.1 : 1.25) +
          rate +
          stop,
        cue.t,
      )
    } else if (cue.partials) {
      const long = Math.max(...cue.partials.map(([, , d, w = 0]) => d + w))
      const sum = cue.partials
        .map(
          ([hz, gain, d, w = 0]) =>
            (gain * cue.strength).toFixed(4) +
            '*sin(2*PI*' +
            hz +
            '*t)*gte(t\\,' +
            w +
            ')*exp(-6.5*max(0\\,t-' +
            w +
            ')/' +
            d +
            ')',
        )
        .join('+')
      place("aevalsrc='" + sum + "':d=" + long.toFixed(2) + ':s=48000', cue.t)
    } else if (cue.swell) {
      const tone = [98, 146.8, 196, 293.7, 440]
        .map((hz) => 'sin(2*PI*' + hz + '*t)+0.4*sin(4*PI*' + hz + '*t)')
        .join('+')
      place("aevalsrc='0.022*(" + tone + ")*min(1\\,t/3.4)':d=5.6:s=48000,afade=t=out:st=5:d=0.6", cue.t)
    }
  }
  chain.push(
    Array.from({ length: n + 1 }, (_, i) => '[m' + i + ']').join('') +
      'amix=inputs=' +
      (n + 1) +
      ':normalize=0,alimiter=limit=.93:level=false,loudnorm=I=-16:TP=-1.5:LRA=11[audio]',
  )
  const film = 'public/art/velour.mp4'
  const run = (args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  run([
    '-i',
    raw,
    ...input,
    '-filter_complex',
    chain.join(';'),
    '-map',
    '0:v',
    '-map',
    '[audio]',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    '-metadata',
    'title=Velour Hair Studio • Gameplay trailer',
    '-shortest',
    film,
  ])
  run([
    '-i',
    film,
    '-vf',
    'scale=960:540',
    '-c:v',
    'libvpx',
    '-b:v',
    '1300k',
    '-crf',
    '12',
    '-threads',
    '5',
    '-deadline',
    'good',
    '-cpu-used',
    '3',
    '-c:a',
    'libopus',
    '-b:a',
    '96k',
    'public/art/velour.webm',
  ])
  const stamp = (t) => new Date(t * 1000).toISOString().slice(11, 23)
  let vtt = 'WEBVTT\n'
  const { lines, overheard } = await import('../content/voices.js')
  const { lines: lesson } = await import('../content/lesson.js')
  const said = cues.filter((c) => c.file && !c.foley)
  said.forEach((cue, i) => {
    const id = cue.file.split('/').at(-1)
    const text = cue.file.startsWith('voice/') ? 'Odette: ' + (lesson[id] ?? overheard[id]) : lines[id]
    const cut = Object.values(marks).find((x) => x > cue.t + 0.05) ?? time
    const end = Math.min(cut, said[i + 1]?.t ?? time, cue.t + 6)
    if (end - cue.t > 0.4) vtt += '\n' + stamp(cue.t) + ' --> ' + stamp(end) + '\n' + text + '\n'
  })
  await writeFile('public/art/velour.vtt', vtt)
  console.log('public/art/velour.mp4', time.toFixed(1) + ' s', n + ' cues')
}
