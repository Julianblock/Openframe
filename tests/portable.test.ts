import { expect, test } from 'vitest'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, writeFile, readFile } from 'node:fs/promises'
import { Store } from '../packages/core/store.js'
import { blank } from '../packages/core/schema.js'
import { pack, unpack } from '../packages/core/portable.js'
import { Queue } from '../packages/providers/queue.js'
import { commands } from '../packages/agent/tools.js'
test('portable assets and local job lineage survive restoration, corruption rolls back', async () => {
  const root = await mkdtemp(join(tmpdir(), 'portable-')),
    db = new Store(root)
  const p = db.save(blank('Transfer')),
    q = new Queue(db, () => 'fixture', 'demo')
  const [j] = q.enqueue(p.id, { model: 'demo', refs: [], prompt: 'test', scene: '', consent: false })
  await q.tick()
  const file = join(root, 'transfer.oframe')
  await pack(db, p.id, file)
  const copy = await unpack(db, file)
  expect(copy.id).not.toBe(p.id)
  const [job] = db.jobs(copy.id)
  expect(job.id).not.toBe(j.id)
  expect(db.assets(copy.id)[0]).toMatchObject({
    origin: job.id,
    id: job.asset,
    hash: db.assets(p.id)[0].hash,
  })
  const bytes = await readFile(file)
  bytes[bytes.length - 1] ^= 1
  await writeFile(file, bytes)
  await expect(unpack(db, file)).rejects.toThrow(/checksum/)
  expect(db.list()).toHaveLength(2)
})
test('agent writes require matching revisions and reject paid jobs', async () => {
  const db = new Store(await mkdtemp(join(tmpdir(), 'agent-'))),
    p = db.save(blank('Agent'))
  const tools = commands(db)
  expect(() => tools.get('update_timeline')!.run({ project: p.id, revision: 2, clips: [] })).toThrow()
  await expect(
    tools
      .get('submit_generation')!
      .run({ project: p.id, input: { model: 'lipsync-2', refs: [], scene: '', prompt: '' } }),
  ).rejects.toThrow(/desktop/)
  expect(db.jobs()).toEqual([])
})
