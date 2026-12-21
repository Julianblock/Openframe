import { expect, test } from 'vitest'
import { parseCaptions, subtitles } from '../packages/core/captions.js'
import { id, placement, blank, project } from '../packages/core/schema.js'
import { breakdown, trim, detect, split } from '../packages/core/edit.js'
test('millisecond timing, speed-aware source bounds and caption round trips', () => {
  const c = { ...placement(id(), 2000, 4000, id()), rate: 2 }
  expect(split(c, 3000)[1].offset).toBe(2000)
  expect(() => trim(c, 100, 600)).toThrow()
  for (const vtt of [true, false]) {
    const cues = parseCaptions(
      subtitles([placement(c.track, 120, 1700, undefined, 'Two\nlines')], vtt),
      c.track,
    )
    expect(cues[0]).toMatchObject({ start: 120, length: 1700, text: 'Two\nlines' })
  }
})
test('reject unsupported workflow actions, break down screenplay and detect peaks', () => {
  const p = blank('Music')
  p.script = 'EXT. LAKE\n\nDusk\n\nINT. HALL\n\nBirds'
  breakdown(p)
  expect(p.scenes).toHaveLength(2)
  expect(project.safeParse({ ...p, workflows: [{ name: 'invalid', steps: ['execute'] }] }).success).toBe(
    false,
  )
  expect(detect(Array.from({ length: 80 }, (_, i) => (i % 25 ? 0 : 100)))).toEqual([500, 1000, 1500])
})
