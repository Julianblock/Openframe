import { test, expect } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../packages/core/store.js'
import { blank } from '../packages/core/schema.js'
test('migrate, restart, isolate copies and reject stale revisions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-'))
  const a = new Store(dir),
    p = a.save(blank('one')),
    q = a.duplicate(p.id)
  a.db.close()
  const b = new Store(dir)
  expect(b.read(p.id)).toEqual(p)
  b.save({ ...p, name: 'two' })
  expect(() => b.save(p)).toThrow(/changed/)
  expect(b.read(q.id).name).toBe('one copy')
  b.db.close()
})
