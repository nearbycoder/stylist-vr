// Master the nonmusical foley WAVs from the Sound plugin. Release builds
// copy the edited files and don't require access to a generation service.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const source = process.argv[2]
if (!source) throw Error('Pass the directory of salon_<name>.wav originals.')
const dest = process.argv[3] || 'public/audio'
const levels = {
  snip: 10,
  brush: 48,
  clipper: 43,
  dryer: 12,
  spritz: 16,
  iron: 11,
  clip: 9,
  lather: 23,
  rinse: 22,
  mix: 42,
  shutter: 6,
  room: 41,
  foil: 35,
  razor: 19,
  comb: 32,
  damp: 27,
  thin: 10,
  paint: 26,
  pin: 7,
  pump: 10,
  diffuse: 14,
  detail: 6,
  rain: 30,
  courtyard: 42,
}
// Each sustained take is cut in the middle so the join in the exported
// loop plays through consecutive PCM samples. Crossfade the original ends.
const loop = {
  room: [0.15, 18.8, 1.32],
  rain: [0.45, 17.45, 1.43],
  courtyard: [0.22, 20.13, 1.66],
  clipper: [1.96, 3.33, 0.175],
  dryer: [0.18, 4.25, 0.26],
  diffuse: [0.65, 3.68, 0.25],
  detail: [0.22, 3.25, 0.264],
  rinse: [0.21, 3.94, 0.36],
}
mkdirSync(dest, { recursive: true })
for (const [key, level] of Object.entries(levels)) {
  const take = { rain: 'summer', courtyard: 'garden' }[key] ?? key
  const input = join(source, 'salon_' + take + '.wav')
  if (!existsSync(input)) throw Error('Missing ' + input)
  let fx = 'aformat=channel_layouts=mono,highpass=f=52,volume=' + level + 'dB'
  if (key === 'rain') fx += ',lowpass=f=7700'
  if (loop[key]) {
    const [start, end, fade] = loop[key]
    const pivot = (start + end) * 0.5
    fx +=
      ',asplit=2[head][tail];[head]atrim=start=' +
      start +
      ':end=' +
      pivot +
      ',asetpts=PTS-STARTPTS[left];[tail]atrim=start=' +
      pivot +
      ':end=' +
      end +
      ',asetpts=PTS-STARTPTS[right];[right][left]acrossfade=d=' +
      fade +
      ':c1=qsin:c2=qsin'
  }
  fx += ',alimiter=limit=0.69:level=false:attack=2:release=35:latency=true'
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-nostdin',
    '-i',
    input,
    '-filter_complex',
    fx,
    '-ar',
    '44100',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '128k',
    '-map_metadata',
    '-1',
    join(dest, key + '.mp3'),
  ])
}
