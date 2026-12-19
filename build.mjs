import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
const licenses = []
for (const [path, pkg] of Object.entries(JSON.parse(read('package-lock.json')).packages)) {
  if (!path || pkg.dev) continue
  for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'dist/LICENSE.txt'])
    try {
      licenses.push(path.slice(13) + '\n' + read(path + '/' + file, 'utf8'))
      break
    } catch {}
}
const opts = {
  bundle: true,
  write: false,
  jsxFactory: 'h',
  jsxFragment: 'Fragment',
  inject: ['./src/fragment.js'],
  minify: true,
}
const result = await build({
  ...opts,
  entryPoints: ['src/main.jsx'],
  outdir: 'dist',
  loader: { '.woff2': 'dataurl', '.svg': 'dataurl' },
  define: { LICENSES: JSON.stringify(licenses.join('\n\n')) },
})
const [script, style] = ['js', 'css'].map(
  (ext) => result.outputFiles.find((f) => f.path.endsWith('.' + ext)).text
)
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>FabScript · Victory Process</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Cpath fill='%23315ff5' d='M2 10L18 2L34 10L18 18ZM2 13L18 21L34 13V19L18 27L2 19ZM2 21L18 29L34 21V27L18 35L2 27Z'/%3E%3C/svg%3E"><style>${style}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>`
mkdirSync('dist', { recursive: true })
write('dist/index.html', html)
console.log('Built FabScript', Math.round(html.length / 1024), 'KB')
