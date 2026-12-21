#!/usr/bin/env node
import { cpSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const usage =
  'Usage: create-kobokit [folder]\nCreates a new checkout in a new folder. Default: my-checkout'
if (['--help', '-h'].includes(process.argv[2])) {
  console.log(usage)
  process.exit(0)
}
if (['--version', '-v'].includes(process.argv[2])) {
  console.log(manifest.version)
  process.exit(0)
}
const folder = process.argv[2] ?? 'my-checkout'
if (
  process.argv.length > 3 ||
  !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(folder)
) {
  console.error('Choose a simple folder name.\n' + usage)
  process.exit(1)
}
const target = resolve(folder)
// Non-recursive creation deliberately refuses to overwrite an existing directory.
try {
  mkdirSync(target)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.error('The destination already exists. Choose a new folder.')
  process.exit(1)
}
for (const file of [
  'server',
  'src',
  'test',
  'LICENSE',
  'README.md',
  'index.html',
  'vite.config.js',
  'tsconfig.json',
  '.env.example',
  'bin',
  'CONTRIBUTING.md',
]) {
  cpSync(join(root, file), join(target, file), { recursive: true })
}
manifest.private = true
manifest.name = folder.toLowerCase()
for (const key of [
  'publishConfig',
  'bin',
  'files',
  'homepage',
  'bugs',
  'repository',
  'keywords',
]) {
  delete manifest[key]
}
writeFileSync(
  join(target, 'package.json'),
  JSON.stringify(manifest, null, 2) + '\n',
)
writeFileSync(
  join(target, '.gitignore'),
  'node_modules/\ndist/\noffline/\n.env*\n!.env.example\n*.sqlite*\n*.tgz\n*.log\n',
)
console.log(
  'Created ' +
    folder +
    '. Run:\n  cd ' +
    folder +
    '\n  npm install\n  npm run dev',
)
