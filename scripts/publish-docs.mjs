// Copies the static build into docs/ for GitHub Pages, adding the /StudyCraft/ prefix.
// Run through: npm run build:pages
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const OUT = '.output/public'
const BASE = '/StudyCraft/'
if (!existsSync(`${OUT}/index.html`)) throw new Error('No build found. Run npm run build:pages.')

rmSync('docs', { recursive: true, force: true })
cpSync(OUT, 'docs', { recursive: true })

const html = readFileSync('docs/index.html', 'utf8')
  .replace(/(["'])\/(favicon\.svg|apple-touch-icon\.png|manifest\.json)/g, `$1${BASE}$2`)
writeFileSync('docs/index.html', html)
writeFileSync('docs/404.html', html)

const m = JSON.parse(readFileSync('docs/manifest.json', 'utf8'))
m.id = m.start_url = m.scope = BASE
m.icons = m.icons.map(i => ({ ...i, src: BASE + i.src.replace(/^\//, '') }))
writeFileSync('docs/manifest.json', JSON.stringify(m, null, 2) + '\n')
writeFileSync('docs/.nojekyll', '')

for (const [, p] of html.matchAll(/["']\/StudyCraft\/([^"'?#]+)["']/g))
  if (!existsSync(`docs/${p}`)) throw new Error(`Missing file in docs/: ${p}`)
console.log('docs/ is ready to commit.')
