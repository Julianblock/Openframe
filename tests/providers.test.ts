import { test, expect, vi } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../packages/core/store.js'
import { blank, id, type Job } from '../packages/core/schema.js'
import { Queue } from '../packages/providers/queue.js'
import { adapter } from '../packages/providers/adapter.js'
import { models, estimate, validate } from '../packages/providers/catalog.js'
import { ApiError, publicIPv4 } from '../packages/providers/http.js'
import { writeFileSync } from 'node:fs'
const video = join(mkdtempSync(join(tmpdir(), 'ftyp-')), 'test.mp4')
writeFileSync(video, '0000ftyp')
const sound = video + '.wav'
writeFileSync(sound, 'RIFF0000WAVE')
const input = { model: models[1].id, prompt: 'sunset', refs: [], scene: 'one', consent: false }
function setup(make?: typeof adapter) {
  const db = new Store(mkdtempSync(join(tmpdir(), 'of-')))
  const p = db.save(blank('Example'))
  return { q: new Queue(db, () => 'fixture', 'demo', make), p, db }
}
test('bound spending including batches and unknown prices', () => {
  const { q, p, db } = setup()
  db.save({ ...p, budget: 0.005 })
  expect(() => q.enqueue(p.id, input, 2)).toThrow(/budget/)
  expect(() => q.enqueue(p.id, { ...input, model: 'local' })).toThrow(/Unknown/)
  expect(estimate({ ...input, model: models[4].id, frames: 81 })).toBeCloseTo(0.405)
  expect(() => validate({ ...input, model: 'lipsync-2' }, [])).toThrow(/source/)
})
test.each(models.filter((m) => m.provider !== 'Demo' && m.provider !== 'OmniVoice'))(
  'serialize $id with mock fetch',
  async (m) => {
    const j: Job = {
      id: id(),
      input: { ...input, model: m.id, occlusion: true, voice: 'speaker', projectCode: 'studio6' },
      state: 'Queued',
      project: id(),
      tries: 0,
      priority: 0,
      created: 0,
      estimate: 0,
    }
    const mock = vi.fn(async (_url: unknown, _init?: RequestInit) =>
      Response.json({
        status: 'completed',
        steps: [{ type: 'model_output', content: [{ type: m.output, data: 'YQ==' }] }],
        data: [{ b64_json: 'YQ==' }],
        prompt_id: 'abc',
        id: 'abc',
        request_id: 'abc',
        predictions: [{ bytesBase64Encoded: 'YQ==' }],
      }),
    )
    const a = adapter(
      j,
      m.provider === 'ComfyUI'
        ? JSON.stringify({ '1': { class_type: 'CLIPTextEncode', inputs: { text: '{{prompt}}' } } })
        : 'fixture',
      m.refs.map((kind) => (kind === 'video' ? video : kind === 'audio' ? sound : 'demo/0.png')),
      new AbortController().signal,
      mock,
    )
    const res = await a.submit()
    expect(mock.mock.calls[0][1]?.method).toBe('POST')
    expect(String(mock.mock.calls[0][0])).not.toContain('fixture')
    expect('external' in res).toBe(!!m.async)
    if (m.provider === 'Sync Labs') {
      const form = mock.mock.calls[0][1]!.body as FormData
      expect(form.get('model')).toBe(m.id)
      expect(form.get('video')).toMatchObject({ type: 'video/mp4' })
      expect(form.get('audio')).toMatchObject({ type: 'audio/wav' })
      expect(form.get('options')).toBe(
        m.id === 'sync-3' ? null : JSON.stringify({ occlusion_detection_enabled: true }),
      )
    } else expect(String(mock.mock.calls[0][1]?.body)).toContain('sunset')
  },
)
test('never retry ambiguous submissions and redact errors', async () => {
  const submit = vi.fn(async () => {
    throw Error('secret timeout')
  })
  const { db, p, q } = setup(() => ({ submit, poll: submit, cancel: submit }))
  q.enqueue(p.id, input)
  await q.tick()
  q.recover()
  await q.tick()
  expect(submit).toHaveBeenCalledOnce()
  expect(db.jobs()[0].state).toBe('Unknown')
  expect(JSON.stringify(db.jobs())).not.toContain('secret')
})
test('recover remote ID, back off polls, persist local result', async () => {
  let calls = 0
  const { db, p, q } = setup(() => ({
    submit: async () => ({ external: 'remote' }),
    poll: async () => {
      if (!calls++) throw new ApiError(429)
      return { pending: true }
    },
    cancel: async () => {},
  }))
  q.enqueue(p.id, input)
  await q.tick()
  q.recover()
  await q.tick()
  expect(db.jobs()[0]).toMatchObject({ external: 'remote', state: 'Retrying' })
  await q.tick()
  expect(calls).toBe(1)
  const fresh = new Queue(db, () => 'fixture', 'demo')
  fresh.enqueue(p.id, { ...input, model: 'demo' })
  fresh.next.set(db.jobs()[1].id, Infinity)
  await fresh.tick()
  expect(db.assets(p.id)[0].origin).toBe(db.jobs()[0].id)
  expect(publicIPv4('127.0.0.1')).toBe(false)
})
import { graph, suggest } from '../packages/providers/local.js'
test('allowlisted local prompts and Ollama payload', async () => {
  expect(() => graph('{"1":{"class_type":"Untrusted","inputs":{}}}', 'prompt')).toThrow()
  const result = await suggest('fixture', 'EXT. SKY', async (url, options) => {
    expect(String(url)).toBe('http://127.0.0.1:11434/api/generate')
    expect(JSON.parse(String(options?.body))).toEqual({ model: 'fixture', prompt: 'EXT. SKY', stream: false })
    return Response.json({ response: 'INT. ROOM' })
  })
  expect(result).toBe('INT. ROOM')
})
test('failed downloads and malformed ids never return successful jobs', async () => {
  const j: Job = {
    id: id(),
    project: id(),
    input,
    created: 0,
    state: 'Submitted',
    tries: 0,
    priority: 0,
    estimate: 0,
    external: 'abc',
  }
  const a = adapter(
    j,
    'fixture',
    [],
    new AbortController().signal,
    async () => Response.json({ status: 'COMPLETED', images: [{ url: 'https://cdn.invalid/a' }] }),
    async () => {
      throw Error('failed download')
    },
  )
  await expect(a.submit()).rejects.toThrow(/Invalid response/)
  await expect(a.poll()).rejects.toThrow(/failed download/)
})
test('poll all three primary queues with recorded-shape fixtures', async () => {
  for (const m of models.filter((x) => ['fal.ai', 'Replicate', 'Sync Labs'].includes(x.provider))) {
    const j: Job = {
      id: id(),
      project: id(),
      input: { ...input, model: m.id },
      created: 0,
      state: 'Submitted',
      tries: 0,
      priority: 0,
      estimate: 0,
      external: 'abc',
    }
    const url = 'https://example.invalid/media'
    const res =
      m.provider === 'Replicate'
        ? { status: 'succeeded', output: [url] }
        : m.provider === 'Sync Labs'
          ? { status: 'COMPLETED', outputUrl: url }
          : { status: 'COMPLETED', images: [{ url }] }
    const a = adapter(
      j,
      'fixture',
      [],
      new AbortController().signal,
      async () => Response.json(res),
      async (u) => Buffer.from(u),
    )
    expect(await a.poll()).toEqual({ data: Buffer.from(url) })
  }
})
import { route } from '../packages/providers/catalog.js'
test('advisory routing respects budget, configured providers and required controls', () => {
  const p = { ...blank('Routing'), budget: 0.01 }
  expect(route('Text to image', 'cost', ['Replicate', 'Vertex AI'], p, [], input)?.model.provider).toBe(
    'Replicate',
  )
  expect(route('Text to image', 'cost', ['Vertex AI'], p, [], input)).toBeUndefined()
  expect(route('Text to image', 'local', ['ComfyUI'], p, [], { ...input, ratio: '16:9' })).toBeUndefined()
})
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
test('mock HTTP server accepts fal submission, polls and returns original image bytes', async () => {
  const calls: string[] = []
  const server = createServer(async (req, res) => {
    calls.push(req.url!)
    if (req.url === '/media') {
      expect(req.headers.authorization).toBeUndefined()
      res.end(await readFile('demo/0.png'))
      return
    }
    expect(req.headers.authorization).toBe('Key fixture')
    res.end(
      JSON.stringify(
        req.method === 'POST'
          ? { request_id: 'remote' }
          : req.url?.endsWith('/status')
            ? { status: 'COMPLETED' }
            : { images: [{ url: 'https://example.invalid/media' }] },
      ),
    )
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const host = 'http://127.0.0.1:' + (server.address() as { port: number }).port
  try {
    const { db, p, q } = setup((j, k, paths, signal) =>
      adapter(
        j,
        k,
        paths,
        signal,
        (url, init) => fetch(host + new URL(String(url)).pathname, init),
        async (url) => Buffer.from(await (await fetch(host + new URL(url).pathname)).arrayBuffer()),
      ),
    )
    q.enqueue(p.id, input)
    await q.tick()
    q.recover()
    await q.tick()
    expect(db.jobs()[0].state).toBe('Completed')
    expect(db.assets(p.id)[0].kind).toBe('image')
    expect(calls).toEqual([
      '/fal-ai/flux/schnell',
      '/fal-ai/flux/requests/remote/status',
      '/fal-ai/flux/requests/remote',
      '/media',
    ])
  } finally {
    server.close()
  }
})
const reference = {
  kind: 'audio' as const,
  id: id(),
  name: 'ref.wav',
  hash: 'fixture',
  duration: 5200,
  width: 0,
  height: 0,
  audio: true,
  wave: [],
  bytes: 42000,
  origin: 'Imported',
  proxy: true,
}
test('voice rights, exact transcript and source bounds are enforced before processing', () => {
  const r = {
    ...input,
    model: 'omnivoice',
    refs: [reference.id],
    consent: true,
    nonCommercial: true,
    transcript: 'hello',
    audioIn: 1.2,
    sampleLength: 4,
  }
  expect(estimate(r)).toBe(0)
  expect(() => validate(r, [reference])).not.toThrow()
  for (const patch of [
    { consent: false },
    { nonCommercial: false },
    { transcript: ' ' },
    { audioIn: 1.3 },
    { sampleLength: 2 },
    { prompt: 'a'.repeat(601) },
  ])
    expect(() => validate({ ...r, ...patch }, [reference])).toThrow()
})
test.each([
  ['lipsync-2', 0.05],
  ['lipsync-2-pro', 0.083],
  ['sync-3', 0.133],
] as const)('reserve the upper %s rate only with a prepared duration', (model, rate) => {
  const video = { ...reference, kind: 'video' as const, id: id(), name: 'ref.mp4' }
  const r = { ...input, model, refs: [video.id, reference.id], consent: true }
  expect(estimate(r)).toBeNull()
  const prepared = { ...r, sampleLength: 5.2 }
  expect(estimate(prepared)).toBeCloseTo(rate * 5.2)
  expect(() => validate(prepared, [video, reference])).not.toThrow()
  expect(() => validate({ ...prepared, sampleLength: 2 }, [video, reference])).toThrow(/matching/)
  expect(() => validate({ ...prepared, consent: false }, [video, reference])).toThrow(/permission/)
})
