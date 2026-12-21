import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
const packages = Object.entries(JSON.parse(readFileSync('package-lock.json')).packages)
const runtime = packages.filter(([path, p]) => path && !p.dev)
const lines = [
  '# Runtime dependency license inventory',
  '',
  'Generated from package-lock.json including optional platform builds. Run npm run licenses after dependency changes. Electron and native distribution notes are in THIRD_PARTY.md.',
  '',
  '|Module|Version|Declared license|',
  '|---|---|---|',
]
const notices = []
for (const [path, p] of runtime) {
  if (!p.license) throw Error('Missing declaration ' + path)
  const name = path.split('node_modules/').at(-1)
  lines.push('|' + name + '|' + p.version + '|' + p.license + '|')
  if (!existsSync(path)) continue
  const license = readdirSync(path).find((f) => /^licen[cs]e(?:\.\w+)?$/i.test(f))
  if (license) notices.push(name + ' ' + p.version + '\n' + readFileSync(path + '/' + license, 'utf8'))
  else if (!name.startsWith('@resvg/')) console.warn('Check notice for ' + name)
}
writeFileSync('docs/licenses.md', lines.join('\n') + '\n')
writeFileSync('dist/NOTICES.txt', notices.join('\n\n'))
console.log(runtime.length + ' runtime entries reviewed')
