import { expect, test, vi } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Queue } from '../packages/providers/queue.js'
import { Store } from '../packages/core/store.js'
import { produce } from '../packages/media/production.js'
import { probe } from '../packages/media/files.js'
import { checkClips } from '../packages/core/edit.js'
import type { Brief } from '../packages/core/brief.js'
const b: Brief = {
  format: 'Music video',
  idea: 'City lights at midnight',
  answers: {},
  seconds: 7.2,
  portrait: true,
  engine: 'offline',
  audio: 'score',
}
function setup() {
  const db = new Store(mkdtempSync(join(tmpdir(), 'guided-')))
  const q = new Queue(
    db,
    () => 'test',
    'demo',
    () => ({
      submit: async () => ({ data: readFileSync('demo/1.png') }),
      poll: async () => ({ failed: true }),
      cancel: async () => {},
    }),
  )
  return { q, db }
}
test('an illustrated cut saves audio, two shots and a verified vertical master', async () => {
  const { db, q } = setup(),
    confirm = vi.fn()
  const movie = await produce(q, b, undefined, confirm, vi.fn(), new AbortController().signal)
  expect(confirm).not.toHaveBeenCalled()
  const p = db.read(movie!.key)
  checkClips(p, db.assets(p.id))
  expect(p.clips).toHaveLength(3)
  expect(p.beats.length).toBeGreaterThan(3)
  expect(await probe(db.path(p.id, movie!.asset))).toMatchObject({ width: 720, height: 1280, audio: true })
  db.db.close()
}, 60000)
test('declining the complete quote creates no jobs or project', async () => {
  const { q, db } = setup()
  await produce(
    q,
    { ...b, engine: 'gen4.5' },
    undefined,
    async (msg) => {
      expect(msg).toContain('$0.96')
      return false
    },
    vi.fn(),
    new AbortController().signal,
  )
  expect(db.list()).toHaveLength(0)
  expect(db.jobs()).toHaveLength(0)
  db.db.close()
})
test('a single approval funds a mocked two-image cut with separate job history', async () => {
  const { q, db } = setup(),
    confirm = vi.fn(async () => true)
  const timer = setInterval(() => void q.tick(), 50)
  try {
    const movie = await produce(
      q,
      { ...b, engine: 'black-forest-labs/flux-schnell' },
      undefined,
      confirm,
      vi.fn(),
      new AbortController().signal,
    )
    expect(confirm).toHaveBeenCalledOnce()
    const p = db.read(movie!.key)
    expect(db.jobs(p.id).map((j) => j.estimate)).toEqual([0.003, 0.003])
    expect(p.scenes[0].shots.map((s) => s.asset).sort()).toEqual(
      db
        .jobs(p.id)
        .map((j) => j.asset)
        .sort(),
    )
    expect(await probe(db.path(p.id, movie!.asset))).toMatchObject({ audio: true, width: 720 })
  } finally {
    clearInterval(timer)
    db.db.close()
  }
}, 60000)
