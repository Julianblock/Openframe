import { writeFile } from 'node:fs/promises'
import { ff } from './files.js'

// A four-bar original synth loop. Render one cycle, then let FFmpeg extend and fade it.
export async function pulse(path: string, seconds: number, signal: AbortSignal) {
  const rate = 44100,
    loop = Buffer.alloc(rate * 8 * 2)
  const chords = [
    [38, 53, 57, 60, 65],
    [34, 50, 53, 57, 60],
    [41, 53, 57, 60, 64],
    [36, 52, 55, 60, 62],
  ]
  const phrase = [3, 1, 2, 4, 2, 3, 1, 2, 4, 1, 2, 3, 1, 2, 4, 3]
  const tone = (note: number, t: number) => Math.sin(2 * Math.PI * 440 * 2 ** ((note - 69) / 12) * t)
  for (let i = 0; i < rate * 8; i++) {
    const t = i / rate,
      bar = t % 2,
      beat = t % 0.5,
      sub = t % 0.25,
      notes = chords[Math.floor(t / 2)]
    const bass = 0.17 * tone(notes[0], bar) * Math.min(1, bar * 10, 10 * (2 - bar))
    const pad = 0.03 * notes.slice(1).reduce((a, n) => a + tone(n, bar), 0) * Math.sin((Math.PI * bar) / 2)
    const pluck =
      0.15 *
      tone(notes[phrase[Math.floor(t * 4) % 16]] + 12, sub) *
      Math.min(1, sub * 220, (0.25 - sub) * 50) *
      Math.exp(-12 * sub)
    const kick =
      0.36 * Math.sin(2 * Math.PI * (48 * beat + 2.3 * (1 - Math.exp(-44 * beat)))) * Math.exp(-17 * beat)
    const hat = 0.033 * Math.sin(23610 * sub) * Math.sin(16320 * sub) * Math.exp(-52 * sub)
    loop.writeInt16LE(Math.round(32767 * (bass + pad + pluck + kick + hat)), i * 2)
  }
  const raw = path + '.pcm'
  await writeFile(raw, loop)
  await ff(
    [
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      raw,
      '-af',
      'aloop=loop=-1:size=' + rate * 8 + ',afade=t=out:st=' + (seconds - 0.5) + ':d=0.5',
      '-t',
      String(seconds),
      path,
    ],
    signal,
  )
}
