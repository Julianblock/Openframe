import { test, expect, vi } from 'vitest'
import { direct } from '../packages/providers/director.js'
import {
  planners,
  chooseEngine,
  checklist,
  type DirectionRequest,
  type Direction,
} from '../packages/core/director.js'
import { plan, type Brief } from '../packages/core/brief.js'
const input: DirectionRequest = {
  planner: 'OpenAI',
  phase: 'story',
  idea: 'A silent lighthouse',
  answers: [],
}
const content: Direction = {
  format: 'Movie',
  visual: 'moving footage',
  extras: ['lip sync', 'spoken voice'],
  questions: [],
  beats: [
    { title: 'First light', description: 'A green beacon in fog.' },
    { title: 'Signal', description: 'A boat emerges.' },
  ],
}
const b: Brief = {
  idea: input.idea,
  format: 'Movie',
  seconds: 12,
  answers: {},
  engine: 'gen4.5',
  audio: 'silent',
  portrait: false,
}
const key = () => 'fixture-value'
const yes = async () => true
test.each(planners)('approved %s direction uses pinned endpoint and text-only schema', async (planner) => {
  const request = vi.fn(async (url: unknown, opts?: RequestInit) => {
    const body = JSON.parse(String(opts?.body))
    const isOpen = planner === 'OpenAI'
    expect(String(url)).toBe(
      isOpen
        ? 'https://api.openai.com/v1/responses'
        : 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',
    )
    expect(opts?.redirect).toBe('error')
    expect(JSON.stringify(opts?.headers)).toContain(key())
    expect(JSON.stringify(body)).not.toContain(key())
    if (isOpen) {
      expect(body.store).toBe(false)
      expect(body.text.format.strict).toBe(true)
    } else expect(body.generationConfig.responseJsonSchema.additionalProperties).toBe(false)
    const text = JSON.stringify(content)
    return Response.json(
      isOpen
        ? {
            status: 'completed',
            output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
            usage: { input_tokens: 100, output_tokens: 40 },
          }
        : {
            candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }],
            usageMetadata: { promptTokenCount: 100, totalTokenCount: 140 },
          },
    )
  })
  const d = await direct({ ...input, planner }, key, yes, request)
  expect(request).toHaveBeenCalledOnce()
  expect(d?.estimate).toBeCloseTo(planner === 'OpenAI' ? 0.000255 : 0.000085, 8)
  expect(plan({ ...b, story: d?.beats }).map((x) => x.prompt)).toEqual(
    content.beats.map((x) => x.description),
  )
})
test('approval and obvious key leaks block outbound calls', async () => {
  const request = vi.fn()
  expect(await direct(input, key, async () => false, request)).toBeUndefined()
  await expect(direct({ ...input, idea: key() }, key, yes, request)).rejects.toThrow(/key/)
  await expect(direct(input, () => '', yes, request)).rejects.toThrow(/key/)
  expect(request).not.toHaveBeenCalled()
})
test.each([
  { ...content, credential: 'invented' },
  { ...content, extras: ['Buy extra keys'] },
  { ...content, beats: [{ title: 'Input', description: 'Paste API key here' }] },
  { ...content, beats: [] },
])('reject untrusted provider advice or empty shots', async (data) => {
  await expect(
    direct(input, key, yes, async () =>
      Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(data) }] }],
      }),
    ),
  ).rejects.toThrow(/No usable plan/)
})
test('no retry on uncertain failure or throttling', async () => {
  const mock = vi.fn(async () => new Response('sensitive detail', { status: 429 }))
  await expect(direct(input, key, yes, mock)).rejects.toThrow('Rate limited')
  expect(mock).toHaveBeenCalledOnce()
})
test('catalog alone determines account, local mode and manual follow-up work', () => {
  expect(chooseEngine(content, ['Runway'], 'Veo')).toBe('veo3.1_fast')
  expect(chooseEngine(content, ['fal.ai'], 'Kling')).toBe('kling3.0_standard')
  expect(chooseEngine(content, ['Runway'], 'offline')).toBe('offline')
  const rows = checklist(b, content.extras, false)
  expect(rows.map((x) => x.provider)).toEqual([undefined, 'Runway', 'Sync Labs', 'ElevenLabs'])
  expect(rows.slice(2).every((x) => x.later)).toBe(true)
  expect(checklist({ ...b, engine: 'offline' }, [], true).some((x) => x.provider)).toBe(false)
})
test('avoid unsupported named services and noncommercial voice claims', () => {
  for (const idea of ['Use Sora', 'A Suno track', 'Generate through Luma', 'Use Seedance']) {
    expect(chooseEngine(content, ['Runway'], idea)).toBe('offline')
    expect(checklist({ ...b, idea }, [], true)[0].task).toBe('Separate step needed')
  }
  expect(
    checklist({ ...b, format: 'Commercial' }, ['clone voice'], true).some((x) => x.provider === 'OmniVoice'),
  ).toBe(false)
})
