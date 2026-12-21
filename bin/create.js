#!/usr/bin/env node
import { cpSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const folder = process.argv[2] ?? 'my-checkout'
if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(folder))
  throw Error('Choose a simple new folder name.')
const target = resolve(folder)
const root = fileURLToPath(new URL('../', import.meta.url))
// Non-recursive creation deliberately refuses to overwrite an existing directory.
mkdirSync(target)
for (const file of [
  'server',
  'src',
  'test',
  'LICENSE',
  'README.md',
  'index.html',
  'vite.config.js',
  '.env.example',
  'bin',
  'CONTRIBUTING.md',
]) {
  cpSync(join(root, file), join(target, file), { recursive: true })
}
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
manifest.private = true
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
