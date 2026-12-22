// Optional end-to-end local benchmark. No credentials, personal files or network calls.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { Queue } from '../dist/packages/providers/queue.js'
import { Store } from '../dist/packages/core/store.js'
import { produce } from '../dist/packages/media/production.js'
import { probe } from '../dist/packages/media/files.js'
import { checkClips } from '../dist/packages/core/edit.js'
const root = mkdtempSync(join(tmpdir(), 'of-benchmark-'))
const db = new Store(root),
  q = new Queue(
    db,
    () => {
      throw Error('No external service')
    },
    'demo',
  )
try {
  const t = Date.now()
  const movie = await produce(
    q,
    {
      format: 'Music video',
      idea: 'A golden sunset at sea on a sailboat',
      answers: { pace: 'Follow the beat' },
      seconds: 180,
      portrait: false,
      engine: 'offline',
      audio: 'score',
    },
    undefined,
    async () => false,
    (p) => console.log(p.message, Math.round((Date.now() - t) / 1000)),
    new AbortController().signal,
  )
  const p = db.read(movie.key)
  checkClips(p, db.assets(p.id))
  const info = await probe(db.path(p.id, movie.asset))
  assert.equal(p.clips.length, 31)
  assert.equal(info.duration, 180000)
  assert(info.audio && info.width === 1280 && info.height === 720 && info.fps === '24/1')
  console.log(JSON.stringify({ elapsed: Date.now() - t, info, clips: p.clips.length, beats: p.beats.length }))
} finally {
  db.db.close()
  rmSync(root, { force: true, recursive: true })
}
