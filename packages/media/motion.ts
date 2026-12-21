import { tmpdir } from 'node:os'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import type { Store } from '../core/store.js'
import { ff, ingest, input } from './files.js'
import { dimensions } from './render.js'
export const motionSettings = z.object({
  move: z.enum(['Zoom in', 'Zoom out', 'Pan left', 'Pan right']),
  seconds: z.union([z.literal(4), z.literal(6), z.literal(8)]),
  ratio: z.enum(['16:9', '9:16', '1:1']),
})

export async function cameraMove(db: Store, key: string, asset: string, options: unknown) {
  const { move, seconds, ratio } = motionSettings.parse(options)
  const photo = db.assets(key).find((a) => a.id === asset && a.kind === 'image' && !a.missing)
  if (!photo) throw Error('Select a photo on this computer.')
  const [w, h] = dimensions(ratio, 720)
  const frames = seconds * 24
  const t = 'on/' + (frames - 1)
  const z = move === 'Zoom in' ? '1+0.18*' + t : move === 'Zoom out' ? '1.18-0.18*' + t : '1.18'
  const x = move === 'Pan right' ? t : move === 'Pan left' ? '(1-' + t + ')' : '0.5'
  const dir = await mkdtemp(join(tmpdir(), 'of-motion-'))
  try {
    const dest = join(dir, 'motion.mp4')
    await ff([
      ...input(db.path(key, asset)),
      '-vf',
      [
        'crop=min(iw\\,ih*' + w + '/' + h + '):min(ih\\,iw*' + h + '/' + w + ')',
        'scale=' + w * 3 + ':' + h * 3,
        'setsar=1',
        'format=yuv444p',
        "zoompan=z='" +
          z +
          "':x='(iw-iw/zoom)*" +
          x +
          "':y='(ih-ih/zoom)/2':d=" +
          frames +
          ':s=' +
          w +
          'x' +
          h +
          ':fps=24',
        'format=yuv420p',
      ].join(','),
      '-frames:v',
      String(frames),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      dest,
    ])
    return await ingest(db, key, dest, move + ' · ' + photo.name, 'Local camera move · ' + asset)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
