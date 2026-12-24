import { writeFile, mkdir } from 'node:fs/promises'
import { browser } from '../tests/browser.mjs'
import { gallery, looks } from '../content/showcase.js'
import { clients } from '../content/catalog.js'
import assert from 'node:assert/strict'

const cmd = process.argv[2] || 'gallery'
const b = await browser({ source: true, pixels: 1 })
const dir = cmd === 'gallery' ? 'public/art' : 'test-results/capture'
await mkdir(dir, { recursive: true })
try {
  await b.goto('scripts/studio.html')
  await b.page.waitForFunction(() => window.studio !== undefined)
  const shoot = async (name, args) => {
    const url = await b.page.evaluate((x) => studio.shot(x), args)
    const bytes = Buffer.from(url.split(',')[1], 'base64')
    assert.ok(bytes.length > 2300, 'empty capture ' + name)
    await writeFile(dir + '/' + name + '.webp', bytes)
    console.log(name, Math.round(bytes.length / 1024) + 'kB')
  }
  if (cmd === 'gallery' || cmd === 'looks') {
    for (const [i, look] of looks.entries()) {
      const arg = {
        index: i,
        focus: [1.251, 1.297, 1.308, 1.262, 1.316][i],
        zoom: [1.03, 1.28, 1.39, 1.13, 1.46][i],
      }
      await shoot('look-' + i + '-scene', { ...arg, width: 1300, height: 880, offset: 0.36 })
      if (gallery.includes(i)) {
        await shoot('look-' + i + '-after', arg)
        await shoot('look-' + i + '-before', { ...arg, styled: false })
      }
    }
  } else if (cmd === 'clients') {
    for (let i = 0; i < clients.length; i++)
      await shoot('client-' + String(i).padStart(2, '0'), {
        client: i,
        width: 380,
        height: 470,
        focus: 1.287,
        zoom: 1.187,
        quality: 1,
        angle: ((i % 3) - 1) * 0.41,
      })
  } else if (cmd === 'shot') {
    await shoot(process.argv[3], JSON.parse(process.argv[4]))
  } else throw Error('Usage: node scripts/capture.mjs [gallery|clients|looks|shot NAME JSON]')
  assert.deepEqual(b.errors, [])
} finally {
  await b.close()
}
