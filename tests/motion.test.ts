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

import { placement } from '../packages/core/schema.js'
import { transition, voiceOver } from '../packages/core/edit.js'
import { defaults, render } from '../packages/media/render.js'
import { peaks } from '../packages/media/files.js'
test('export blends both shots midway and aligns a delayed voice without touching the source', async () => {
  const db = new Store(mkdtempSync(join(tmpdir(), 'of-blend-')))
  const p = db.save(blank('Join'))
  for (const color of ['red', 'blue']) {
    const path = join(db.root, color + '.png')
    await ff([
      '-f',
      'lavfi',
      '-i',
      'color=' + color + ':size=320x180',
      '-frames:v',
      '1',
      '-threads',
      '1',
      path,
    ])
    const a = await ingest(db, p.id, path)
    p.clips.push(placement(p.tracks[0].id, p.clips.length * 1000, 1000, a.id))
  }
  transition(p, p.clips[0].id, 'Dissolve', 500)
  const audio = join(db.root, 'tone.wav')
  await ff(['-f', 'lavfi', '-i', 'sine=frequency=220:duration=1', audio])
  const sound = await ingest(db, p.id, audio)
  voiceOver(p, p.clips[0].id, sound, 0.25, 0.15, 0.5)
  expect(p.clips[2]).toMatchObject({ start: 250, offset: 150, length: 500 })
  expect(() => voiceOver(p, p.clips[0].id, sound, 0.8, 0, 0.5)).toThrow(/inside/)
  const out = join(db.root, 'blend.mp4')
  await render(db, p, out, { ...defaults, height: 360 })
  const wave = await peaks(out)
  expect(Math.max(...wave.slice(0, 9))).toBeLessThan(2)
  expect(Math.max(...wave.slice(18, 29))).toBeGreaterThan(6)
  const frame = await ff([
    '-ss',
    '0.75',
    ...input(out),
    '-frames:v',
    '1',
    '-vf',
    'scale=1:1',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  expect(frame[0]).toBeGreaterThan(90)
  expect(frame[1]).toBeLessThan(20)
  expect(frame[2]).toBeGreaterThan(90)
  db.db.close()
}, 30000)
