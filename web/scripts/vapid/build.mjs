// Baut backend/pb_hooks/lib/vapid.js aus scripts/vapid/entry.js (Entscheidung 39).
// Aufruf im Ordner web: npm run vapid   (mit --check: nur prüfen, ob die Datei aktuell ist)
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '../../../backend/pb_hooks/lib/vapid.js')
const pkg = (n) => JSON.parse(readFileSync(join(here, '../../node_modules', n, 'package.json'), 'utf8')).version

const res = await build({
  entryPoints: [join(here, 'entry.js')],
  bundle: true,
  format: 'cjs',
  platform: 'neutral',
  target: 'es2020',
  minify: false,
  legalComments: 'inline',
  write: false,
})
const license = readFileSync(join(here, '../../node_modules/@noble/curves/LICENSE'), 'utf8').trim().split('\n').map((l) => ('// ' + l).trimEnd()).join('\n')
const header = `// Automatisch erzeugt aus web/scripts/vapid/entry.js (npm run vapid). Nicht bearbeiten.
// Enthält @noble/curves ${pkg('@noble/curves')} und @noble/hashes ${pkg('@noble/hashes')} unter dieser Lizenz:
//
${license}
`
const text = header + res.outputFiles[0].text
if (process.argv.includes('--check')) {
  if (!existsSync(out) || readFileSync(out, 'utf8') !== text) {
    console.error('backend/pb_hooks/lib/vapid.js ist veraltet. Bitte `npm run vapid` im Ordner web ausführen.')
    process.exit(1)
  }
  console.log('vapid.js ist aktuell.')
} else {
  writeFileSync(out, text)
  console.log('vapid.js geschrieben, ' + text.length + ' Zeichen.')
}
