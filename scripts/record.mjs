import { mkdir, writeFile } from 'node:fs/promises'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { browser } from '../tests/browser.mjs'
import { films } from './films.mjs'

const fps = 30
const proofs = process.argv.includes('--proofs')
const name = process.argv[2] || 'velour'
const shots = films[name]
assert(shots)
const folder = 'test-results/film'
await mkdir(folder, { recursive: true })
const video = folder + '/' + name + '-raw.mp4'
const args = [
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
  '-vf',
  'scale=out_color_matrix=bt709',
  '-an',
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  '18',
  '-pix_fmt',
  'yuv420p',
  '-threads',
  '6',
  '-colorspace',
  'bt709',
  '-color_trc',
  'bt709',
  '-color_primaries',
  'bt709',
  video,
]
const out = proofs ? null : spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] })
const finished = out ? once(out, 'close') : null
const b = await browser({ source: true, width: 1280, height: 720, pixels: 1 })
const { page } = b
try {
  await b.goto('scripts/studio.html')
  await page.waitForFunction(() => !!window.studio)
  await page.evaluate(async () => {
    window.dir = await import('/scripts/reel.js')
  })
  for (let no = 0; no < shots.length; no++) {
    const s = shots[no]
    await page.evaluate(([name, no, scale]) => dir.start(name, no, scale), [name, no, proofs ? 1 : 1.4])
    const count = Math.round(fps * s.duration)
    const poster = Math.floor(count * 0.475)
    for (let i = 0; i < count; i++) {
      const draw = !proofs || i === poster
      const url = await page.evaluate(
        ([t, dt, kind]) => dir.frame(t, dt, kind),
        [i / count, 1 / fps, draw ? 'image/jpeg' : null],
      )
      if (!draw) continue
      const bytes = Buffer.from(url.split(',')[1], 'base64')
      if (i === poster)
        await writeFile(folder + '/' + name + '-' + String(no).padStart(2, '0') + '.jpg', bytes)
      if (out && !out.stdin.write(bytes)) await once(out.stdin, 'drain')
    }
    const { touches, frames } = await page.evaluate(() => dir.report())
    console.log(
      name,
      'shot',
      no,
      s.caption,
      frames ? 'contact on ' + Math.round((touches * 100) / frames) + '% of frames' : '',
    )
  }
  assert.deepEqual(b.errors, [])
} finally {
  out?.stdin.end()
  await b.close()
}
if (finished) assert.equal((await finished)[0], 0)
if (!proofs) await mix()
function timecode(time) {
  return new Date(Math.round(1000 * time)).toISOString().slice(11, 23)
}

// Mix the exported Sound effects only. No synthesis or external soundtrack.
function mix() {
  const duration = shots.reduce((t, s) => t + s.duration, 0)
  const roomVolume = name === 'ritual' ? 0.36 : 0.275
  let time = 0,
    sequence = 0
  const input = ['-stream_loop', '-1', '-i', 'public/audio/room.mp3']
  const chain = [
    '[1:a]aresample=48000,atrim=duration=' +
      duration +
      ',volume=' +
      roomVolume +
      ',afade=t=in:d=0.6,afade=t=out:st=' +
      (duration - 1.28) +
      ':d=1.28[m0]',
  ]
  let vtt = 'WEBVTT\n'
  for (const s of shots) {
    vtt += '\n' + timecode(time) + ' --> ' + timecode(time + s.duration) + '\n' + s.caption + '\n'
    if (s.cue) {
      for (const at of s.cue === 'snip' ? [0.24, 1.73] : [s.cueAt ?? 0.16]) {
        input.push('-i', 'public/audio/' + s.cue + '.mp3')
        const n = ++sequence
        const seconds = Math.min(s.duration - at + 0.08, s.cue === 'snip' ? 1.39 : 99)
        const delay = Math.round(1000 * (time + at))
        const volume = s.cue === 'shutter' ? 0.38 : s.cue === 'dryer' || s.cue === 'clipper' ? 0.49 : 0.73
        chain.push(
          '[' +
            (n + 1) +
            ':a]aresample=48000,atrim=duration=' +
            seconds +
            ',aformat=channel_layouts=stereo,volume=' +
            volume +
            ',afade=t=in:d=0.048,afade=t=out:st=' +
            Math.max(0, seconds - 0.24) +
            ':d=0.24,adelay=' +
            delay +
            ':all=1[m' +
            n +
            ']',
        )
      }
    }
    time += s.duration
  }
  chain.push(
    Array.from({ length: sequence + 1 }, (_, i) => '[m' + i + ']').join('') +
      'amix=inputs=' +
      (sequence + 1) +
      ':normalize=0,alimiter=limit=.94:level=false[audio]',
  )
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-i',
      video,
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
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=Velour Hair Studio • ' + (name === 'ritual' ? 'A quiet appointment' : 'Gameplay trailer'),
      '-shortest',
      'public/art/' + name + '.mp4',
    ],
    { stdio: 'inherit' },
  )
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-i',
      'public/art/' + name + '.mp4',
      '-vf',
      'scale=854:480:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libvpx',
      '-b:v',
      '1100k',
      '-crf',
      '13',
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
      'public/art/' + name + '.webm',
    ],
    { stdio: 'inherit' },
  )
  return writeFile('public/art/' + name + '.vtt', vtt)
}
