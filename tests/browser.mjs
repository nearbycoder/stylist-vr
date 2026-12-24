import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'

export async function browser({
  headset = false,
  device = 'metaQuest3',
  mobile = false,
  width = 1280,
  height = 800,
  pixels = 0.5,
  source = false,
} = {}) {
  const { server, url } = await serve({ dir: source ? '.' : 'dist' })
  let chrome
  try {
    chrome = await chromium.launch({
      ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
      headless: true,
      args: [
        '--ignore-gpu-blocklist',
        ...(process.env.SOFTWARE_VIDEO ? ['--disable-accelerated-video-decode'] : []),
        '--enable-unsafe-swiftshader',
        '--disable-dev-shm-usage',
        ...(process.env.SOFTWARE_GL || process.env.CI
          ? ['--use-angle=swiftshader']
          : ['--enable-gpu', '--use-angle=gl-egl']),
      ],
    })
    const page = await chrome.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: pixels,
      ...(mobile
        ? {
            userAgent:
              'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
          }
        : {}),
    })
    page.setDefaultTimeout(25000)
    const errors = []
    page.on('pageerror', (error) => {
      errors.push(error.stack || error.message)
      console.error(error.message)
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
        console.error(msg.text().slice(0, 340))
      }
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    await mkdir('test-results', { recursive: true })
    const snap = (name) =>
      page.screenshot({ path: 'test-results/' + name + '.png', timeout: 40000, animations: 'disabled' })
    if (headset) {
      const iwer = await readFile('node_modules/iwer/build/iwer.min.js', 'utf8')
      await page.addInitScript({
        content:
          iwer +
          ';\n' +
          'const device=IWER.' +
          device +
          ';const {buttons}=device.controllerConfig.layout.left.gamepad;' +
          'if(buttons.length===7)buttons.push({id:"menu",type:"binary"});' +
          'window.headset=new IWER.XRDevice(device);window.headset.installRuntime({forceInstall:true});' +
          'window.headset.position.set(0,1.34,0);',
      })
    }
    const goto = async (path = 'play.html') => {
      await page.goto(url + path, { waitUntil: 'domcontentloaded' })
      if (!path.startsWith('play.html')) return
      // A studio that cannot start says so on the page. Don't wait it out.
      await page.waitForSelector('#loading[hidden], #loading .error', { state: 'attached' })
      const failed = await page.locator('#loading .error').count()
      if (failed) throw Error('The studio did not open. ' + errors.join('\n'))
    }
    return {
      page,
      url,
      goto,
      errors,
      snap,
      close: async () => {
        await chrome.close()
        server.close()
      },
    }
  } catch (err) {
    await chrome?.close()
    server.close()
    throw err
  }
}
export const action = (page, key) =>
  page
    .locator('button[data-action="' + key + '"]')
    .filter({ visible: true })
    .first()
export const frame = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
export const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('velour/studio-v2')))
