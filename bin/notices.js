import { readFileSync, appendFileSync } from 'node:fs'
const licenses = [
  'dist/.vite/license.md',
  'node_modules/@fontsource-variable/dm-sans/LICENSE',
  'node_modules/tailwindcss/LICENSE',
]
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n\n')
appendFileSync(
  'offline/index.html',
  '\n<!-- Third-party notices\n' + licenses.replaceAll('--', '- -') + '\n-->\n',
)
