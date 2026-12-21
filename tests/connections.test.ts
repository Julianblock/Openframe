import { expect, test, vi } from 'vitest'
import { checkConnection, portals } from '../packages/providers/connections.js'
import { estimate, validate, type Provider } from '../packages/providers/catalog.js'
import { adapter } from '../packages/providers/adapter.js'
import { id, type Job } from '../packages/core/schema.js'

const token = 'fixture-only-credential'
const input = {
  model: 'veo3.1_fast',
  prompt: 'waves',
  ratio: '9:16',
  seconds: 4 as const,
  soundtrack: true,
  refs: [],
  scene: '1',
  consent: false,
}
function job(model: string): Job {
  return {
    id: id(),
    input: { ...input, model },
    project: id(),
    state: 'Queued',
    created: 0,
    priority: 0,
    tries: 0,
    estimate: null,
  }
}
const signal = new AbortController().signal
test.each(Object.keys(portals) as Provider[])(
  'check %s without submitting a job or exposing private responses',
  async (provider) => {
    const mock = vi.fn(async (_url: unknown, _options?: RequestInit) => Response.json({ hidden: token }))
    const status = await checkConnection(provider, token, mock)
    expect(mock).toHaveBeenCalledOnce()
    const [url, opts] = mock.mock.calls[0]
    expect(String(url)).toMatch(/^https:\/\//)
    expect(String(url)).not.toContain(token)
    expect(opts).toMatchObject({ method: 'GET', redirect: 'error' })
    expect(JSON.stringify(opts?.headers)).toContain(token)
    expect(opts?.body).toBeUndefined()
    expect(status).not.toContain(token)
    expect(status).toMatch(/Connected|Catalog reachable/)
  },
)
test('access checks map rejected, restricted, rate limited and offline states', async () => {
  for (const [code, word] of [
    [401, 'rejected'],
    [403, 'Permission'],
    [429, 'Rate limited'],
  ] as const) {
    const result = await checkConnection('Gemini', token, async () => new Response(token, { status: code }))
    expect(result).toContain(word)
    expect(result).not.toContain(token)
  }
  expect(
    await checkConnection('Runway', token, async () => {
      throw Error(token)
    }),
  ).toMatch(/Could not connect/)
})
test('Runway task ID survives a throttled poll, fetch and cancel without forwarding credentials', async () => {
  const j = job('veo3.1_fast')
  const url = 'https://cdn.invalid/result.mp4'
  const mock = vi
    .fn(async (_url: unknown, _options?: RequestInit) => Response.json({}))
    .mockResolvedValueOnce(Response.json({ id: 'remote-01' }))
    .mockResolvedValueOnce(Response.json({ status: 'THROTTLED' }))
    .mockResolvedValueOnce(Response.json({ status: 'SUCCEEDED', output: [url] }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  const result = await adapter(j, token, [], signal, mock).submit()
  expect(result).toEqual({ external: 'remote-01' })
  expect(JSON.parse(String(mock.mock.calls[0][1]?.body))).toEqual({
    model: j.input.model,
    ratio: '720:1280',
    duration: 4,
    promptText: 'waves',
    audio: true,
  })
  const download = vi.fn(async () => Buffer.from('video'))
  const remote = adapter({ ...j, ...result }, token, [], signal, mock, download)
  expect(await remote.poll()).toEqual({ pending: true })
  expect(await remote.poll()).toEqual({ data: Buffer.from('video') })
  expect(download).toHaveBeenCalledWith(url, signal)
  await remote.cancel()
  expect(mock.mock.calls[3][0]).toBe('https://api.dev.runwayml.com/v1/tasks/remote-01')
  expect(mock.mock.calls[3][1]?.method).toBe('DELETE')
})
test('Veo Fast and Kling pricing changes with sound and duration', () => {
  expect(estimate(input)).toBe(0.6)
  expect(estimate({ ...input, soundtrack: false, seconds: 8 })).toBe(0.8)
  expect(estimate({ ...input, model: 'kling3.0_pro' })).toBe(0.68)
  expect(() => validate({ ...input, model: 'gen4.5' }, [])).toThrow(/audio/)
  expect(() => validate({ ...input, ratio: '1:1' }, [])).toThrow(/framing/)
  expect(() => validate({ ...input, model: 'gemini-omni-1.2-flash' }, [])).toThrow()
})
test('fal Veo image input is encoded with the chosen duration, aspect and audio', async () => {
  const mock = vi.fn(async (_url: unknown, _opts?: RequestInit) => Response.json({ request_id: 'abc' }))
  await adapter(job('fal-ai/veo3.1/image-to-video'), token, ['demo/0.png'], signal, mock).submit()
  expect(JSON.parse(String(mock.mock.calls[0][1]?.body))).toMatchObject({
    duration: '4s',
    generate_audio: true,
    image_url: expect.stringMatching(/^data:image\/png;base64,/),
    aspect_ratio: '9:16',
  })
})
test.each([
  ['Gemini', 'gemini-omni-1.2-flash', 'video'],
  ['Gemini', 'gemini-nano-banana-3', 'image'],
  ['OpenAI', 'gpt-image-2.6-flare', 'image'],
])('extract %s media for %s and reject missing outputs', async (provider, model, type) => {
  const mock = vi
    .fn(async (_url: unknown, _opts?: RequestInit) => Response.json({}))
    .mockResolvedValueOnce(
      Response.json(
        provider === 'OpenAI'
          ? { data: [{ b64_json: 'YmFy' }] }
          : {
              status: 'completed',
              steps: [
                { type: 'user_input', content: [{ type, data: 'Zm9v' }] },
                { type: 'model_output', content: [{ type, data: 'YmFy' }] },
              ],
            },
      ),
    )
  const a = adapter(job(model), token, [], signal, mock)
  expect(await a.submit()).toEqual({ data: Buffer.from('bar') })
  expect(mock.mock.calls[0][0]).toBe(
    provider === 'Gemini'
      ? 'https://generativelanguage.googleapis.com/v1beta/interactions'
      : 'https://api.openai.com/v1/images/generations',
  )
  await expect(a.submit()).rejects.toThrow(/Invalid response/)
})
test.each(['gen4_turbo', 'gen4.5', 'veo3.1_fast', 'veo3.1', 'kling3.0_standard', 'kling3.0_pro'])(
  'Runway %s sends a cropped photo to the image endpoint',
  async (remote) => {
    const mock = vi.fn(async (_url: unknown, _opts?: RequestInit) => Response.json({ id: 'ok' }))
    const j = job('runway/image/' + remote)
    if (remote.startsWith('gen')) delete j.input.soundtrack
    expect(() => validate(j.input, [])).toThrow(/media/)
    await adapter(j, token, ['demo/0.png'], signal, mock).submit()
    expect(mock.mock.calls[0][0]).toBe('https://api.dev.runwayml.com/v1/image_to_video')
    expect(JSON.parse(String(mock.mock.calls[0][1]?.body))).toMatchObject({
      model: remote,
      duration: 4,
      promptText: 'waves',
      promptImage: expect.stringMatching(/^data:image\/jpeg;base64,/),
      ratio: remote.endsWith('_pro') ? '1080:1920' : '720:1280',
    })
  },
)
test('Veo Fast photo price is per second, Turbo has no sound option', () => {
  expect(estimate({ ...input, model: 'fal-ai/veo3.1/fast/image-to-video' })).toBe(0.6)
  expect(estimate({ ...input, model: 'runway/image/gen4_turbo', soundtrack: undefined })).toBe(0.2)
})
