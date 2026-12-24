// Desktop workload report. A readback forces completion, so the wall times
// include a synchronization penalty. These are not headset frame rates.
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { browser } from './browser.mjs'
const b = await browser({ source: true, pixels: 1 })
const { page } = b
const samples = Number(process.env.SAMPLES || 75)
const summary = []
try {
  await b.goto('scripts/studio.html')
  await page.waitForFunction(() => !!window.studio)
  const device = await page.evaluate(() => {
    const gl = studio.e.renderer.gl
    // Blood XR samples every eighth frame. An elapsed-time query cannot be
    // nested, so let the profiler own the timer for this page only.
    studio.e.renderer.timer = { begin() {}, end() {}, ms: 0 }
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      agent: navigator.userAgent,
      gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    }
  })
  console.log(device)
  for (const [quality, mirror] of [
    [0, 1],
    [1, 1],
    [1, 0],
    [2, 1],
  ]) {
    const row = await page.evaluate(
      async ({ quality, mirror, n }) => {
        const { e, shot } = studio
        shot({ width: 1280, height: 800, index: 0, quality, mirror })
        const gl = e.renderer.gl
        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
        const queries = [],
          gpu = [],
          pixel = new Uint8Array(4)
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        e.controls.set([5, -1, 0.043, 1, 1, 1, 0.097, 0.024, -1, 0, 1.26, 0.52, 1], 14)
        const step = (i) => {
          e.controls[0] = -0.5 + 0.19 * Math.sin(i * 0.08)
          e.step(1 / 90)
          const b = e.feedback
          if (b[4])
            e.stroke({
              tool: 5,
              serial: 23,
              point: b.subarray(6, 9),
              drag: [Math.cos(i * 0.19) * 0.0006, -0.0008, 0],
              force: 0.23,
            })
        }
        for (let i = 0; i < 180; i++) step(i)
        const start = e.mem.byteLength
        const t = performance.now()
        for (let i = 0; i < 900; i++) step(i)
        const cpu = (performance.now() - t) / 900
        const total = [],
          work = []
        const quant = (list, q) =>
          list.length
            ? Number(list.sort((a, b) => a - b)[Math.floor(q * (list.length - 1))].toFixed(3))
            : null
        for (let i = -8; i < n; i++) {
          const q = ext && i >= 0 ? gl.createQuery() : null
          const begin = performance.now()
          step(i)
          const middle = performance.now()
          if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
          e.render()
          if (q) {
            gl.endQuery(ext.TIME_ELAPSED_EXT)
            queries.push(q)
          }
          gl.readPixels(639, 399, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          if (i >= 0) {
            total.push(performance.now() - begin)
            work.push(middle - begin)
          }
          if (i % 8 === 7) await frame()
        }
        const last = queries.at(-1)
        for (let k = 0; last && k < 10 && !gl.getQueryParameter(last, gl.QUERY_RESULT_AVAILABLE); k++)
          await frame()
        if (ext && !gl.getParameter(ext.GPU_DISJOINT_EXT)) {
          for (const q of queries) {
            if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))
              gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
            gl.deleteQuery(q)
          }
        }
        const error = gl.getError()
        const draws = e.x.out[0],
          instances = e.x.out[1],
          triangles = e.x.out[10]
        // Nothing touches the client. The world, expression and visit
        // keep ticking, but settled geometry should be reused.
        e.controls[17] = e.controls[18] = e.controls[19] = 0
        for (let i = 0; i < 260; i++) e.step(1 / 90)
        const idleRevision = e.feedback[38]
        const rest = performance.now()
        for (let i = 0; i < 1200; i++) e.step(1 / 90)
        const idleMs = (performance.now() - rest) / 1200
        const fieldReused = e.feedback[38] === idleRevision
        // Include picking, the wash pose, local doses and the wet solver.
        e.controls[0] = -0.4
        e.controls[38] = 1
        e.controls[2] = -0.32
        e.controls.set([13, -1, 0.045, 1, 1, 1, 0.055, 0.15, -1.1, 0, 1.26, 0.52, 1], 14)
        let hits = 0
        const wash = []
        for (let i = -120; i < 360; i++) {
          const tool = Math.floor((i + 120) / 18) % 2 ? 13 : 15
          e.controls[14] = tool
          e.controls[20] = 0.018 + 0.062 * Math.sin(i * 0.059)
          const then = performance.now()
          e.step(1 / 90)
          const b = e.feedback
          if (b[4]) {
            e.stroke({ tool, serial: 128 + i, force: 0.063, radius: 0.045, point: b.subarray(6, 9) })
            if (i >= 0) hits++
          }
          if (i >= 0) wash.push(performance.now() - then)
        }
        return {
          quality,
          mirror,
          draws,
          instances,
          triangles,
          idleMs: +idleMs.toFixed(4),
          fieldReused,
          washHits: hits,
          washMedian: quant(wash, 0.5),
          wash95: quant(wash, 0.95),
          cpuMean: +cpu.toFixed(3),
          cpu95: quant(work, 0.95),
          gpuSamples: gpu.length,
          gpu50: quant(gpu, 0.5),
          gpu95: quant(gpu, 0.95),
          readback50: quant(total, 0.5),
          readback95: quant(total, 0.95),
          wasmKiB: e.mem.byteLength / 1024,
          growth: e.mem.byteLength - start,
          error,
        }
      },
      { quality, mirror, n: samples },
    )
    assert.equal(row.error, 0, JSON.stringify(row))
    assert.equal(row.growth, 0)
    assert.ok(row.fieldReused)
    assert.equal(row.washHits, 360, JSON.stringify(row))
    console.log(row)
    summary.push(row)
  }
  assert.deepEqual(b.errors, [])
  await writeFile('test-results/profile.json', JSON.stringify({ device, samples, summary }, null, 2) + '\n')
} finally {
  await b.close()
}
