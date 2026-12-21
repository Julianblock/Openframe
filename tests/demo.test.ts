import { test, expect } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../packages/core/store.js'
import { demo } from '../packages/media/demo.js'
import { duration } from '../packages/core/schema.js'
test('real animated demo, soundtrack, art and provenance', async () => {
  const db = new Store(mkdtempSync(join(tmpdir(), 'studio-')))
  const p = await demo(db, 'demo')
  expect(duration(p)).toBe(12000)
  expect(db.assets(p.id).filter((a) => a.proxy)).toHaveLength(4)
  expect(db.assets(p.id).find((a) => a.kind === 'audio')!.wave.length).toBeGreaterThan(500)
  expect(db.jobs(p.id)).toHaveLength(3)
  db.db.close()
}, 60000)
import { render, defaults } from '../packages/media/render.js'
import { placement } from '../packages/core/schema.js'
import { split, trim } from '../packages/core/edit.js'
test('render split, trim, caption, still and mixed audio', async () => {
  const db = new Store(mkdtempSync(join(tmpdir(), 'mix-')))
  const p = await demo(db, 'demo')
  const [a, b] = split(p.clips.shift()!, 1500)
  expect(trim(b, 2000, 3900).offset).toBe(2000)
  p.clips.push(
    a,
    trim(b, 2000, 3900),
    placement(p.tracks[4].id, 0, 2500, undefined, 'Film & Music'),
    placement(p.tracks[1].id, 3000, 600, db.assets(p.id).find((a) => a.kind === 'image')!.id),
  )
  const info = await render(db, p, join(db.root, 'out.mp4'), { ...defaults, height: 360 })
  expect(info).toMatchObject({ width: 640, height: 360, audio: true, duration: 12000 })
}, 60000)
