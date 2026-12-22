import { test, expect } from 'vitest'
import {
  engines,
  formats,
  guides,
  identify,
  lengthInText,
  plan,
  quote,
  type Brief,
} from '../packages/core/brief.js'
import { validate } from '../packages/providers/catalog.js'
const b: Brief = {
  idea: 'A voyage. Then land.',
  format: 'Movie',
  audio: 'score',
  seconds: 12,
  engine: 'offline',
  portrait: false,
  answers: {},
}
test('format-specific interviews and typed durations', () => {
  for (const f of formats) {
    expect(guides[f].questions.length).toBeGreaterThan(1)
    if (f !== 'Something else') expect(identify(f)).toBe(f)
  }
  expect(identify('a short skit')).toBe('Skit')
  expect(lengthInText('a 1.5 minute video')).toBe(90)
  expect(lengthInText('a 15-second short')).toBe(15)
})
test('cut at a nearby attack and conserve runtime', () => {
  const wave: number[] = []
  wave[306] = 95
  const shots = plan(b, wave)
  expect(shots[1].start).toBe(6120)
  expect(shots[1].length).toBe(5880)
  expect(shots[1].prompt).toContain('land')
  expect(quote({ ...b, engine: 'fal-ai/veo3.1/fast' })).toEqual({ count: 2, cost: 1.2 })
})
test.each(engines.slice(1))('every offered model accepts planned shots for %s', (engine) => {
  const input = { ...b, engine, seconds: 73.1 }
  const shots = plan(
    input,
    Array.from({ length: 3700 }, (_, i) => i % 99),
  )
  expect(shots.reduce((s, x) => s + x.length, 0)).toBe(73100)
  for (const x of shots) {
    if (x.seconds) expect(x.length).toBeLessThanOrEqual(x.seconds * 1000)
    validate(
      {
        model: engine,
        seconds: x.seconds,
        prompt: x.prompt,
        ratio: '9:16',
        scene: 'Movie',
        refs: [],
        consent: false,
      },
      [],
    )
  }
  expect(quote(input).cost).toBeGreaterThan(0)
})
