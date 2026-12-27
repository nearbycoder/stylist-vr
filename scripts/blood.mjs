import './catalog.mjs'
import { record } from './release.mjs'
import { execFileSync } from 'node:child_process'
import { mkdirSync, existsSync, chmodSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

const cmd = process.argv[2] || 'build'
const extras = process.argv.slice(3)
const output = 'public/velour.wasm'
const env = { ...process.env, PATH: process.env.PATH + delimiter + join(homedir(), '.blood/bin') }
const run = (...args) => execFileSync('blood', args, { env, stdio: 'inherit' })
if (cmd === 'build') {
  mkdirSync('public', { recursive: true })
  // Blood's incremental store can change function ordering after edits.
  // Each release gets a fresh store, leaving the developer's cache alone.
  const store = mkdtempSync(join(tmpdir(), 'velour-blood-'))
  try {
    run(
      '--db',
      store,
      'build',
      'game',
      '--release',
      // Inlines the strand solver across Blood's compile units.
      '--lto',
      'full',
      '--target',
      'wasm32-unknown-unknown',
      '--emit',
      'cdylib',
      '-o',
      output,
      ...extras,
    )
    chmodSync(output, 0o644)
    record()
  } finally {
    rmSync(store, { recursive: true, force: true })
  }
} else if (cmd === 'engine') {
  for (const name of ['abi', 'geo', 'input', 'interact', 'world'])
    run('test', 'vendor/blood-xr/engine/' + name)
} else if (cmd === 'android' || cmd === 'native') {
  mkdirSync('.work', { recursive: true })
  if (cmd === 'android') {
    const ndk = process.env.ANDROID_NDK_HOME
    if (!ndk || !existsSync(ndk)) throw new Error('Set ANDROID_NDK_HOME to an Android NDK.')
    env.BLOOD_CC = join(process.cwd(), 'native/cc-android.sh')
    env.BXR_NDK_CLANG = join(ndk, 'toolchains/llvm/prebuilt', process.platform + '-x86_64/bin/clang')
    run(
      'build',
      'game',
      '--target',
      'android-arm64',
      '--emit',
      'cdylib',
      '-o',
      '.work/libvelour-android.so',
      ...extras,
    )
  } else run('build', 'game', '--emit', 'cdylib', '-o', '.work/libvelour.so', ...extras)
} else run(cmd, 'game', ...extras)
