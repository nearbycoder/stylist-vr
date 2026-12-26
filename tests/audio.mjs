import assert from 'node:assert/strict'
import { browser } from './browser.mjs'

// Decode the actual distribution files in Chrome. A passing fake clock test
// cannot catch a clipped recording, a silent cue or a bad MP3 duration.
const b = await browser({ source: true })
try {
  await b.goto('scripts/studio.html')
  const results = await b.page.evaluate(async () => {
    const { deskLines } = await import('/src/host/desk.js')
    const { Soundstage, takes, motors, chair } = await import('/src/host/sound.js')
    const s = new Soundstage({ volume: 0.65, room: 0.35, ambience: 0 }, '/public/')
    s.arm()
    await s.ctx.resume()
    const regions = {
      ...takes,
      chair: Object.values(chair).flat(),
      desk: Object.values(deskLines).map(({ offset, duration }) => [offset, duration]),
    }
    const cues = [...Object.keys(regions), ...motors, 'room', 'rain', 'courtyard']
    const readings = []
    for (const name of cues) {
      const buffer = await s.load(name)
      if (!buffer || buffer.numberOfChannels !== 1) throw Error('Unreadable spatial clip ' + name)
      const data = buffer.getChannelData(0)
      for (const [offset, duration] of regions[name] || [[0, buffer.duration]]) {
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
    const music = await s.load('music/apricot')
    if (music.numberOfChannels !== 2 || Math.abs(music.duration - 72) > 0.025) throw Error('Short record')
    const stereo = [0, 1].map((side) => {
      const data = music.getChannelData(side)
      let energy = 0,
        peak = 0
      for (const v of data) {
        energy += v * v
        peak = Math.max(peak, Math.abs(v))
      }
      return { rms: Math.sqrt(energy / data.length), peak, seam: Math.abs(data[0] - data.at(-1)) }
    })
    s.prefs.ambience = 2
    await s.room()
    const garden = s.environment.key
    s.mute(true)
    const stopped = !s.active && !s.environment
    await s.ctx.close()

    // Rebooking while the verdict fades used to jump back to the chord's
    // full attack. Render the transition at an exact point in the tail.
    const offline = new OfflineAudioContext(1, 3 * 44100, 44100)
    const chime = new Soundstage({ volume: 1 })
    chime.ctx = offline
    chime.effects = offline.createGain()
    chime.effects.connect(offline.destination)
    chime.verdict('wow')
    const paused = offline.suspend(2.2)
    const rendering = offline.startRendering()
    await paused
    chime.reset()
    await offline.resume()
    const wave = (await rendering).getChannelData(0)
    const peak = (start) =>
      wave.subarray(start * 44100, (start + 0.1) * 44100).reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    if (peak(0) < 0.05 || peak(2.2) > 0.01) throw Error('Chime restart transient: ' + peak(2.2))
    return { readings, files: cues.length, garden, stopped, stereo }
  })
  assert.equal(results.garden, 'courtyard')
  assert.ok(results.stopped)
  assert.deepEqual(b.errors, [])
  for (const { rms, peak, seam } of results.stereo)
    assert.ok(rms > 0.055 && rms < 0.15 && peak < 0.8 && seam < 0.005, JSON.stringify(results.stereo))
  const bad = results.readings.filter(
    (r) => r.onset === null || r.onset > 0.165 || r.rms < 0.002 || r.peak >= 0.992,
  )
  assert.deepEqual(bad, [])
  console.log(
    results.files +
      ' salon recordings, ' +
      results.readings.length +
      ' playable regions, 72s stereo loop, spatial motors and background mute passed',
  )
} finally {
  await b.close()
}
