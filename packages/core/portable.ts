import { open, mkdtemp, rm } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { models } from '../providers/catalog.js'
import { z } from 'zod'
import { id, uid, project, jobInput } from './schema.js'
import type { Store } from './store.js'
import { checksum, ingest } from '../media/files.js'
const manifest = z.object({
  format: z.literal('OpenFrame/1'),
  project,
  jobs: z.array(
    z.object({
      id: uid,
      input: jobInput,
      estimate: z.number().nonnegative().nullable(),
      created: z.number(),
      asset: uid.optional(),
      review: z.enum(['Accepted', 'Rejected']).optional(),
      state: z.string(),
    }),
  ),
  assets: z
    .array(
      z.object({
        id: uid,
        name: z.string(),
        origin: z.string(),
        hash: z.string(),
        bytes: z.int().positive(),
      }),
    )
    .max(2000),
})
export async function pack(db: Store, key: string, to: string) {
  const data = manifest.parse({
    format: 'OpenFrame/1',
    project: db.read(key),
    jobs: db.jobs(key),
    assets: db.assets(key),
  })
  const bytes = Buffer.from(JSON.stringify(data)),
    header = Buffer.alloc(4)
  if (bytes.length > 16000000) throw Error('Manifest too large')
  header.writeUInt32BE(bytes.length)
  const out = await open(to, 'wx')
  try {
    await out.writeFile(header)
    await out.writeFile(bytes)
    for (const a of data.assets)
      for await (const b of createReadStream(db.path(key, a.id))) await out.writeFile(b)
  } catch (e) {
    await out.close()
    await rm(to, { force: true })
    throw e
  } finally {
    await out.close()
  }
}
export async function unpack(db: Store, path: string) {
  const file = await open(path, 'r'),
    dir = await mkdtemp(join(tmpdir(), 'openframe-'))
  const key = id(),
    library = join(db.library, key)
  let created = false
  try {
    const header = Buffer.alloc(4)
    await file.read(header)
    const size = header.readUInt32BE()
    if (size > 16000000) throw Error('Invalid manifest size')
    const bytes = Buffer.alloc(size)
    await file.read(bytes)
    const data = manifest.parse(JSON.parse(String(bytes)))
    if (
      !data.project.scenes.length ||
      data.project.prompts.some((p) => !models.some((m) => p.model === m.id))
    )
      throw Error('Unsupported project or preset')
    let pos = 4 + size
    if (data.assets.reduce((n, a) => n + a.bytes, pos) !== (await file.stat()).size)
      throw Error('Media length mismatch')
    const p = db.save({ ...data.project, id: key, revision: 0 })
    created = true
    for (const a of data.assets) {
      const src = join(dir, a.id),
        out = await open(src, 'wx')
      try {
        for await (const b of createReadStream(path, { start: pos, end: pos + a.bytes - 1 }))
          await out.writeFile(b)
      } finally {
        await out.close()
      }
      pos += a.bytes
      if ((await checksum(src)) !== a.hash) throw Error('Media checksum mismatch')
      await ingest(db, key, src, a.name, a.origin === 'Imported' ? 'Imported copy' : a.origin, a.id, library)
    }
    db.atomic(() => {
      for (const j of data.jobs) {
        const jobId = id()
        db.put({
          ...j,
          id: jobId,
          project: key,
          state: j.asset ? 'Completed' : 'Interrupted',
          tries: 0,
          priority: 0,
        })
        db.db
          .prepare(
            "UPDATE assets SET info=json_set(info,'$.origin',?) WHERE project=? AND id=? AND json_extract(info,'$.origin')=?",
          )
          .run(jobId, key, j.asset ?? '', j.id)
      }
    })
    return p
  } catch (e) {
    if (created) {
      db.remove(key)
      await rm(library, { recursive: true, force: true })
    }
    throw e
  } finally {
    await file.close()
    await rm(dir, { recursive: true, force: true })
  }
}
