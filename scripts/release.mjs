// Compare the packaged module with the inputs to its build. Different versions
// of the system linker can emit different, equivalent binaries. CI exercises
// both the packaged one and a fresh compile on a clean machine.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const stamp = 'blood-build.json'
const digest = (b) => createHash('sha256').update(b).digest('hex')
function description() {
  const paths = ['workspace.blood', 'package.lock']
  for (const root of ['game', 'vendor/blood-xr/engine']) {
    for (const path of readdirSync(root, { recursive: true })) {
      if (path.endsWith('.blood')) paths.push(root + '/' + path.replaceAll('\\', '/'))
    }
  }
  const inputs = paths.sort().map((path) => [path, digest(readFileSync(path))])
  const wasm = readFileSync('public/velour.wasm')
  assert(WebAssembly.validate(wasm), 'Invalid WebAssembly module')
  return {
    target: 'wasm32-unknown-unknown',
    inputsSHA256: digest(JSON.stringify(inputs)),
    moduleSHA256: digest(wasm),
  }
}
export function record() {
  writeFileSync(stamp, JSON.stringify(description(), null, 2) + '\n')
}
export function verify() {
  assert.deepEqual(
    description(),
    JSON.parse(readFileSync(stamp)),
    'Stale or damaged Blood build. Run npm run build:blood.',
  )
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  verify()
  console.log('Blood module and source digests match.')
}
