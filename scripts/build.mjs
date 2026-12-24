import { build, context } from 'esbuild'
import { createHash } from 'node:crypto'
import { cp, copyFile, rm, writeFile, mkdir, readFile } from 'node:fs/promises'
import { existsSync, watch } from 'node:fs'
import { verify } from './release.mjs'
import { serve } from './serve.mjs'

const dev = process.argv.includes('--watch')
const dir = 'dist'
verify()
await rm(dir, { recursive: true, force: true })
await mkdir(dir, { recursive: true })
const copy = () => cp('public', dir, { recursive: true })
await copy()
if (!existsSync('dist/velour.wasm')) throw Error('Run npm run build:blood to compile the simulation.')
await mkdir('dist/fonts', { recursive: true })
for (const [family, fonts] of Object.entries({
  newsreader: ['standard-normal', 'standard-italic'],
  'cormorant-garamond': ['wght-normal', 'wght-italic'],
  'dm-sans': ['wght-normal'],
})) {
  const folder = 'node_modules/@fontsource-variable/' + family
  for (const font of fonts) {
    const path = family + '-latin-' + font + '.woff2'
    await copyFile(folder + '/files/' + path, 'dist/fonts/' + path)
  }
  await copyFile(folder + '/LICENSE', 'dist/fonts/' + family + '-license.txt')
}
const notices = [
  'LICENSE',
  'vendor/blood-xr/LICENSE',
  'docs/BLOOD-LICENSE.txt',
  'docs/CC0.md',
  'THIRD_PARTY.md',
]
await writeFile(
  'dist/licenses.txt',
  (await Promise.all(notices.map(async (path) => path + '\n\n' + (await readFile(path, 'utf8'))))).join(
    '\n\n',
  ),
)
await writeFile('dist/.nojekyll', '')
// The entry modules, styles and Wasm have stable names for static hosts.
// Version each reference by its contents. Shared chunks already carry hashes.
const revision = async (name) =>
  createHash('sha256')
    .update(await readFile(dir + '/' + name))
    .digest('hex')
    .slice(0, 16)
const config = {
  define: {
    __VELOUR_MODULE__: JSON.stringify('velour.wasm' + (dev ? '' : '?v=' + (await revision('velour.wasm')))),
  },
  entryPoints: ['play', 'site']
    .filter((name) => existsSync('src/' + name + '.js'))
    .map((name) => 'src/' + name + '.js'),
  outdir: dir,
  bundle: true,
  format: 'esm',
  target: ['chrome110', 'safari16.4', 'firefox115'],
  minify: !dev,
  legalComments: 'linked',
  splitting: true,
  chunkNames: 'shared/[name]-[hash]',
  external: ['./fonts/*', './art/*'],
  logLevel: 'info',
}
if (dev) {
  const ctx = await context(config)
  await ctx.watch()
  let timer
  watch('public', { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(copy, 50)
  })
  const { url } = await serve({ port: Number(process.env.PORT || 4179) })
  console.log('Velour is open at ' + url)
} else {
  await build(config)
  for (const [html, entry] of [
    ['index', 'site'],
    ['play', 'play'],
  ]) {
    const path = dir + '/' + html + '.html'
    let page = await readFile(path, 'utf8')
    for (const ext of ['css', 'js']) {
      const file = entry + '.' + ext
      page = page.replace('"' + file + '"', '"' + file + '?v=' + (await revision(file)) + '"')
    }
    await writeFile(path, page)
  }
}
