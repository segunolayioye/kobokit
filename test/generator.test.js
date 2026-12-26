import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const generator = fileURLToPath(new URL('../bin/create.js', import.meta.url))
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kobokit-cli-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const run = (...args) =>
    spawnSync(process.execPath, [generator, ...args], {
      cwd: dir,
      encoding: 'utf8',
    })
  return { dir, run }
}
test('help and invalid inputs leave the destination empty', (t) => {
  const { dir, run } = setup(t)
  assert.match(run('--help').stdout, /Usage/)
  assert.match(run('--version').stdout, /^\d+\.\d+\.\d+/)
  assert.equal(run('../bad').status, 1)
  assert.equal(run('first', 'second').status, 1)
  assert.deepEqual(readdirSync(dir), [])
})
test('generator creates a private project and refuses to overwrite it', (t) => {
  const { dir, run } = setup(t)
  const result = run('Checkout')
  assert.equal(result.status, 0, result.stderr)
  const dest = join(dir, 'Checkout')
  const pkg = JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8'))
  assert.equal(pkg.name, 'checkout')
  assert.equal(pkg.private, true)
  assert.equal(pkg.publishConfig, undefined)
  for (const file of [
    '.gitignore',
    '.env.example',
    'src/App.vue',
    'src/navigation.js',
    'src/catalog.js',
    'test/markets.test.js',
    'src/school/School.tsx',
    'tsconfig.json',
    'server/app.js',
    'bin/notices.js',
  ])
    assert.ok(existsSync(join(dest, file)))
  for (const file of ['.env', 'orders.sqlite', 'node_modules', '.git'])
    assert.equal(existsSync(join(dest, file)), false)
  const retry = run('Checkout')
  assert.equal(retry.status, 1)
  assert.match(retry.stderr, /already exists/)
})
