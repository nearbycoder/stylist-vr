// Optional mastering step. The three Sound originals stay outside public/.
// Rebuilds use the checked-in MP3s and never contact a generation service.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const source = process.argv[2]
if (!source) throw Error('Pass the directory of host-bank.wav, tools-bank.wav and apricot.wav.')
const dest = process.argv[3] || 'public/audio'
mkdirSync(join(dest, 'music'), { recursive: true })

function exportTake(name, path, rate, filters) {
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-nostdin',
    '-i',
    join(source, name + '.wav'),
    '-filter_complex',
    filters,
    '-ar',
    '44100',
    '-c:a',
    'libmp3lame',
    '-b:a',
    rate + 'k',
    '-map_metadata',
    '-1',
    join(dest, path + '.mp3'),
  ])
}

// Trim the dry recordings to padded slots. Balance the quieter second half
// of a phrase in its natural pause, without compressing the consonants.
function bank(name, output, rate, slots) {
  const labels = slots.map((_, i) => '[s' + i + ']')
  const tracks = slots.map(([start, length, level, bridge, extra], i) => {
    const gain = bridge
      ? "volume='if(lt(t," +
        bridge[0] +
        '),' +
        10 ** (level / 20) +
        ',' +
        10 ** (bridge[1] / 20) +
        ")':eval=frame"
      : 'volume=' + level + 'dB'
    return (
      '[0:a]' +
      [
        'atrim=start=' + start + ':duration=' + length,
        'asetpts=PTS-STARTPTS',
        'aformat=channel_layouts=mono',
        'highpass=f=80',
        gain,
        ...(extra ? [extra] : []),
        'afade=t=in:d=0.008',
        'afade=t=out:st=' + (length - 0.04) + ':d=0.04',
      ].join(',') +
      labels[i]
    )
  })
  tracks.push(
    labels.join('') +
      'concat=n=' +
      slots.length +
      ':v=0:a=1,alimiter=limit=0.67:level=false:attack=2:release=35:latency=true',
  )
  exportTake(name, output, rate, tracks.join(';'))
}

bank('host-bank', 'desk', 64, [
  [0.55, 4, 16, [1.75, 21]],
  [5.67, 4, 17, [2.2, 20]],
  [10.96, 4, 9, [1.65, 12]],
  [15.88, 4, 16],
  [20.91, 3, 17],
  [25.14, 3, 16],
  [29.02, 2, 15],
  [32.31, 3.2, 10, [1.3, 14]],
])

bank('tools-bank', 'chair', 128, [
  [0.44, 0.3, 9],
  [2.89, 0.3, 10],
  [6.26, 1, 50, null, 'lowpass=f=6800,afade=t=in:d=0.12'],
  [9.52, 0.9, 50, null, 'lowpass=f=6450,afade=t=in:d=0.1'],
  [12.19, 0.3, 22],
  [13.59, 0.3, 13],
  [16.33, 0.3, 21],
  [17.44, 0.3, 11],
])

exportTake(
  'apricot',
  'music/apricot',
  96,
  'atrim=duration=72,volume=-1dB,afade=t=in:d=0.009,afade=t=out:st=71.65:d=0.35',
)
