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
import { transition, audioTail, joinStyle } from '../packages/core/edit.js'
test('changing a join reverses its overlap without moving separate music', () => {
  const p = blank('Cut')
  const [a, b, c] = [0, 4000, 8000].map((at) => placement(p.tracks[0].id, at, 4000, id()))
  const song = placement(p.tracks[2].id, 100, 12000, id())
  p.clips = [b, a, c, song]
  transition(p, a.id, 'Dissolve', 500)
  expect(joinStyle(a, b)).toBe('Dissolve')
  expect([a.fadeOut, audioTail(p, a), b.start, b.fadeIn, c.start, song.start]).toEqual([
    0, 500, 3500, 500, 7500, 100,
  ])
  transition(p, a.id, 'Fade out & in', 1000)
  expect([a.fadeOut, b.fadeIn, b.start, c.start]).toEqual([500, 500, 4000, 8000])
  transition(p, a.id, 'Cut', 0)
  expect(a.fadeOut + b.fadeIn).toBe(0)
  expect(() => transition(p, a.id, 'Dissolve', 4100)).toThrow(/shorter/)
  p.tracks[0].lock = true
  expect(() => transition(p, a.id, 'Dissolve', 500)).toThrow(/unlocked/)
})
