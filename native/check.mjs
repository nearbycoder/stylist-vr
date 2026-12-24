import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { GPU_WORDS } from '../src/host/engine.js'
import assert from 'node:assert/strict'
const android = process.argv.includes('--android')
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' })
const build = resolve('.work')
mkdirSync(build, { recursive: true })
run(process.execPath, ['scripts/blood.mjs', android ? 'android' : 'native'])
const source = readFileSync('vendor/blood-xr/engine/abi/abi.blood', 'utf8')
const words = [...source.matchAll(/^pub const (\w+): (u32|u64) = (\d+)$/gm)]
writeFileSync(
  join(build, 'abi.h'),
  '#pragma once\n#define FIBER_WORDS ' +
    GPU_WORDS +
    'u\n' +
    words.map(([, key, , value]) => '#define ' + key + ' ' + value + 'u\n').join(''),
)
const flags = ['-std=c11', '-Wall', '-Wextra', '-Werror', '-O2', '-I' + build, 'native/check.c', '-L' + build]
if (android) {
  const prebuilt = join(process.env.ANDROID_NDK_HOME, 'toolchains/llvm/prebuilt')
  const bin = join(prebuilt, readdirSync(prebuilt)[0], 'bin')
  run(join(bin, 'clang'), [
    '--target=aarch64-linux-android28',
    ...flags,
    '-lvelour-android',
    '-lm',
    '-Wl,-z,max-page-size=16384',
    '-o',
    join(build, 'check-arm64'),
  ])
  for (const artifact of ['libvelour-android.so', 'check-arm64']) {
    const info = execFileSync(join(bin, 'llvm-readelf'), ['-h', '-l', '-d', '-W', join(build, artifact)], {
      encoding: 'utf8',
    })
    assert.match(info, /Machine:\s+AArch64/)
    const load = info.split('\n').filter((s) => s.trim().startsWith('LOAD'))
    assert(load.length > 0 && load.every((row) => parseInt(row.trim().split(/\s+/).pop(), 16) >= 0x4000))
    console.log(artifact + ' verified ARM64, all load segments aligned to 16 KiB or larger')
  }
} else {
  const bin = join(build, 'check-native')
  run(process.env.CC || 'cc', [
    ...flags,
    join(build, 'libvelour.so'),
    '-lm',
    '-Wl,-rpath,' + build,
    '-o',
    bin,
  ])
  run(bin, [])
}
