import { createServer } from 'node:http'
import { stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { resolve, extname, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.vtt': 'text/vtt; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}
export async function serve({ dir = 'dist', port = 0 } = {}) {
  const base = resolve(dir)
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const target = resolve(base, '.' + path + (path.endsWith('/') ? 'index.html' : ''))
      if (!target.startsWith(base + sep) || path.split('/').some((s) => s.startsWith('.'))) throw Error()
      const info = await stat(target)
      if (!info.isFile()) throw Error()
      const size = info.size,
        range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
      const headers = {
        'Content-Type': mime[extname(target)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Accept-Ranges': 'bytes',
      }
      let start = 0,
        end = size - 1
      if (range) {
        start = range[1] ? +range[1] : Math.max(0, size - Number(range[2]))
        if (range[1] && range[2]) end = Math.min(size - 1, +range[2])
        if (start > end || start >= size) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + size })
          res.end()
          return
        }
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
      }
      res.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 })
      if (req.method === 'HEAD' || !size) {
        res.end()
        return
      }
      await pipeline(createReadStream(target, { start, end }), res)
    } catch {
      if (!res.headersSent) {
        res.writeHead(404)
        res.end('Not found')
      }
    }
  })
  await new Promise((resolve, reject) => {
    server.on('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/' }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await serve({
    port: Number(process.env.PORT || 4179),
    dir: process.env.SERVE_DIR || 'dist',
  })
  console.log('Velour is open at ' + url)
}
