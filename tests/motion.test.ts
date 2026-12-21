import { test, expect } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../packages/core/store.js'
import { blank } from '../packages/core/schema.js'
import { cameraMove } from '../packages/media/motion.js'
import { ingest, input, ff, probe } from '../packages/media/files.js'
test('offline moves are real clips with changing frames and leave the original intact', async () => {
  const db = new Store(mkdtempSync(join(tmpdir(), 'of-moves-')))
  const p = db.save(blank('Photo'))
  const a = await ingest(db, p.id, 'demo/0.png')
  await expect(cameraMove(db, p.id, a.id, { move: 'other', seconds: 4, ratio: '16:9' })).rejects.toThrow()
  for (const [move, ratio, width, height] of [
    ['Zoom in', '16:9', 1280, 720],
    ['Pan left', '9:16', 720, 1280],
  ] as const) {
    const b = await cameraMove(db, p.id, a.id, { move, seconds: 4, ratio })
    const path = db.path(p.id, b.id)
    expect(await probe(path)).toMatchObject({ width, height, duration: 4000, kind: 'video', audio: false })
    const frame = (t: string) =>
      ff(['-ss', t, ...input(path), '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'])
    expect((await frame('0')).equals(await frame('3'))).toBe(false)
    expect(b.origin).toContain(a.id)
  }
  expect(db.assets(p.id).find((x) => x.id === a.id)?.hash).toBe(a.hash)
  db.db.close()
}, 60000)
