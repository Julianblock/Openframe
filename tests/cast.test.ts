import { expect, test, vi } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { adapter } from '../packages/providers/adapter.js'
import { Queue } from '../packages/providers/queue.js'
import { Store } from '../packages/core/store.js'
import { id } from '../packages/core/schema.js'
import { checkClips } from '../packages/core/edit.js'
import { requiredInputs, type Brief } from '../packages/core/brief.js'
import { assign, remaining, moveCut, blocker } from '../packages/core/cast.js'
import { render, defaults } from '../packages/media/render.js'
import { ff, ingest, probe, peaks } from '../packages/media/files.js'
import { produce } from '../packages/media/production.js'
import { recoverSong, startCast, runCast } from '../packages/media/cast.js'
const b: Brief = {
  format: 'Animation',
  idea: 'A music video with avatars',
  answers: { q1: 'I can upload images of both singers. It needs lipsyncing to my song.' },
  seconds: 9.1,
  portrait: false,
  engine: 'fal-ai/veo3.1/fast',
  audio: 'song',
}
test('a creative category or missing planner flag cannot drop required media', async () => {
  expect(requiredInputs(b)).toEqual({ sync: true, photo: true, song: true })
  const confirm = vi.fn()
  for (const idea of [
    'upload pictures of the crew',
    'my existing song is already recorded',
    'lip sync',
    'lipsyncing',
    'lip-sync to song',
    'animate my avatars',
  ]) {
    await expect(
      produce(
        { db: {} } as Queue,
        { ...b, answers: {}, idea, audio: 'score' },
        undefined,
        confirm,
        vi.fn(),
        AbortSignal.timeout(2000),
      ),
    ).rejects.toThrow()
  }
  expect(confirm).not.toHaveBeenCalled()
})
test('recovery, per-singer motion and a second-shot sync use independent, approved submissions', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cast-test-')),
    db = new Store(dir)
  const song = join(dir, 'song.wav'),
    clip = join(dir, 'portrait.mp4')
  await ff(['-f', 'lavfi', '-i', 'sine=frequency=220:duration=4.55', '-af', 'adelay=4550', song])
  await ff(['-f', 'lavfi', '-i', 'color=size=160x90:duration=6:rate=25', '-c:v', 'libx264', clip])
  const submit = vi.fn(async (dest: string, body: unknown) => {
    if (dest === 'https://queue.fal.run/fal-ai/veo3.1/fast/image-to-video') {
      const data = JSON.parse(String(body))
      expect(data.generate_audio).toBe(false)
      expect(data.image_url).toMatch(/^data:image\/png;base64,iVBOR/)
      expect(data.prompt).toContain('2.png')
      return Response.json({ request_id: 'camera' })
    }
    expect(dest).toBe('https://api.sync.so/v2/generate')
    const form = body as FormData
    expect(form.get('model')).toBe('lipsync-2')
    expect((form.get('audio') as File).type).toBe('audio/wav')
    expect((form.get('video') as File).type).toBe('video/mp4')
    return Response.json({ id: 'sync' })
  })
  const network = vi.fn(async (dest: unknown, options?: RequestInit) => {
    if (options?.method === 'POST') return submit(String(dest), options.body)
    return Response.json({ status: 'COMPLETED', outputUrl: 'https://fixture.invalid/video' })
  })
  let syncKey = false
  const q = new Queue(
    db,
    (p) => (p === 'Sync Labs' && !syncKey ? '' : 'test'),
    'demo',
    (job, key, paths, abort) => adapter(job, key, paths, abort, network, async () => readFileSync(clip)),
  )
  const signal = AbortSignal.timeout(45000),
    yes = vi.fn(async () => true)
  const timer = setInterval(() => void q.tick(), 60)
  try {
    const original = await startCast(db, b, song)
    const src = db.save({ ...original, performance: undefined })
    expect(db.castList()[0].repairable).toBe(true)
    const p = recoverSong(db, src.id)
    expect(db.castList().find((x) => x.id === p.id)?.performance).toBe(true)
    expect(db.read(src.id)).toEqual(src)
    expect(db.jobs()).toHaveLength(0)
    const [one, two] = p.performance!.rows
    const run = (sync = false) => runCast(q, db.read(p.id), two.shot, sync, yes, signal)
    await expect(run()).rejects.toThrow(/avatar/)
    const photos = await Promise.all([1, 2].map((i) => ingest(db, p.id, 'demo/' + i + '.png')))
    p.characters = photos.map((a) => ({ name: a.name, id: id(), details: {}, description: '', refs: [a.id] }))
    assign(p, one, photos, p.characters[0].id)
    p.performance!.performers = 2
    assign(p, two, photos, p.characters[0].id)
    expect(blocker(p, db.assets(p.id))).toMatch(/each performer/)
    assign(p, two, photos, p.characters[1].id)
    expect(() => moveCut(p, 0, 500)).toThrow()
    moveCut(p, 0, 4550)
    expect(p.clips.find((x) => x.id === two.clip)?.start).toBe(4550)
    expect(one.length + two.length).toBe(9100)
    const ready = db.save(p)
    expect(remaining(ready)).toBeGreaterThan(1.6)
    await expect(run()).rejects.toThrow(/Sync Labs/)
    syncKey = true
    await runCast(q, ready, two.shot, false, async () => false, signal)
    expect(submit).not.toHaveBeenCalled()
    expect(yes).not.toHaveBeenCalled()
    const motion = await run()
    expect(db.jobs()[0].input).toMatchObject({
      model: 'fal-ai/veo3.1/fast/image-to-video',
      refs: [photos[1].id],
      seconds: 6,
    })
    expect(motion.performance!.rows[1].motion).toBeTruthy()
    await expect(runCast(q, motion, one.shot, false, yes, signal)).rejects.toThrow(/previous take/)
    expect(() => moveCut(motion, 0, 4600)).toThrow()
    await expect(run()).rejects.toThrow()
    const synced = await run(true)
    const req = db.jobs()[0].input
    expect(req.model).toBe('lipsync-2')
    expect(req.audioIn).toBe(two.start / 1000)
    const audio = db.assets(p.id).find((a) => a.id === req.refs[1])!
    expect(audio.wave[3]).toBeGreaterThan(0)
    expect(db.assets(p.id).find((a) => a.id === p.performance!.song)!.wave[3]).toBe(0)
    expect(Math.abs(audio.duration - two.length)).toBeLessThanOrEqual(40)
    expect(synced.clips.find((c) => c.id === two.clip)).toMatchObject({
      start: two.start,
      volume: 0,
      asset: db.jobs()[0].asset,
    })
    expect(synced.clips[0]).toMatchObject({ length: 9100, volume: 1, start: 0 })
    checkClips(synced, db.assets(p.id))
    const movie = join(dir, 'show.mp4')
    await render(db, synced, movie, { ...defaults, height: 360, fps: 25 })
    const out = await probe(movie),
      track = await peaks(movie)
    expect(out.audio).toBe(true)
    expect(Math.abs(out.duration - 9100)).toBeLessThan(80)
    expect(track[25]).toBe(0)
    expect(track[300]).toBeGreaterThan(0)
    expect(yes).toHaveBeenCalledTimes(2)
    expect(submit).toHaveBeenCalledTimes(2)
    await expect(run(true)).rejects.toThrow()
    expect(db.read(src.id)).toEqual(src)
  } finally {
    clearInterval(timer)
    db.db.close()
  }
}, 60000)
