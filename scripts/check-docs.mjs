import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'

const pages = [
  'README.md',
  ...readdirSync('docs')
    .filter((f) => f.endsWith('.md'))
    .map((f) => join('docs', f)),
]
const screenshots = readdirSync('docs').filter((f) => f.endsWith('.png'))
for (const page of pages) {
  const body = readFileSync(page, 'utf8')
  for (const [, target] of body.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^https?:/.test(target)) continue
    const [name, anchor] = target.split('#')
    const path = name ? join(dirname(page), name) : page
    assert(existsSync(path), page + ' links to missing ' + path)
    if (anchor) {
      const headings = Array.from(readFileSync(path, 'utf8').matchAll(/^#+ (.*)$/gm), (m) =>
        m[1]
          .toLowerCase()
          .replace(/[^\w -]/g, '')
          .replace(/ /g, '-'),
      )
      assert(headings.includes(anchor), page + ' links to missing section ' + target)
    }
  }
  if (page === 'README.md' || page === join('docs', 'README.md')) {
    for (const image of screenshots)
      assert(
        body.includes('(' + (page === 'README.md' ? 'docs/' : '') + image + ')'),
        page + ' omits ' + image,
      )
  }
}
console.log('Checked ' + pages.length + ' guides and ' + screenshots.length + ' screenshots.')
