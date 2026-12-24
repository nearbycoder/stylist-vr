import assert from 'node:assert/strict'
import { browser } from './browser.mjs'

// Decode the actual distribution files in Chrome. A passing fake clock test
// cannot catch a clipped recording, a silent cue or a bad MP3 duration.
const b = await browser({ source: true })
try {
  await b.goto('scripts/studio.html')
  const results = await b.page.evaluate(async () => {
    const { Soundstage, takes, motors } = await import('/src/host/sound.js')
    const s = new Soundstage({ volume: 0.65, room: 0.35, ambience: 0 }, '/public/')
    s.arm()
    await s.ctx.resume()
    const cues = [...Object.keys(takes), ...motors, 'room', 'rain', 'courtyard']
    const readings = []
    for (const name of cues) {
      const buffer = await s.load(name)
      if (!buffer || buffer.numberOfChannels !== 1) throw Error('Unreadable spatial clip ' + name)
      const data = buffer.getChannelData(0)
      for (const [offset, duration] of takes[name] || [[0, buffer.duration]]) {
        if (offset + duration > buffer.duration + 0.001) throw Error(name + ' ends early')
        const start = Math.floor(offset * buffer.sampleRate)
        const end = Math.floor((offset + duration) * buffer.sampleRate)
        let peak = 0,
          sum = 0,
          onset = null
        for (let j = start; j < end; j++) {
          const a = Math.abs(data[j])
          peak = Math.max(peak, a)
          sum += a * a
          if (onset === null && a > 0.008) onset = (j - start) / buffer.sampleRate
        }
        readings.push({ name, offset, duration, peak, rms: Math.sqrt(sum / (end - start)), onset })
      }
      if (takes[name] || motors.includes(name)) {
        await s.play(name, [0.1, 1.25, -0.6], 0.08)
        if (motors.includes(name)) {
          if (!s.active.src.loop || s.active.panner.panningModel !== 'HRTF')
            throw Error(name + ' did not loop in space')
          s.release()
        }
      }
    }
    s.prefs.ambience = 2
    await s.room()
    const garden = s.environment.key
    s.mute(true)
    const stopped = !s.active && !s.environment
    await s.ctx.close()
    return { readings, files: cues.length, garden, stopped }
  })
  assert.equal(results.garden, 'courtyard')
  assert.ok(results.stopped)
  assert.deepEqual(b.errors, [])
  const bad = results.readings.filter(
    (r) => r.onset === null || r.onset > 0.165 || r.rms < 0.002 || r.peak >= 0.992,
  )
  assert.deepEqual(bad, [])
  console.log(
    results.files +
      ' salon recordings, ' +
      results.readings.length +
      ' playable regions, spatial motors and background mute passed',
  )
} finally {
  await b.close()
}
