import { mkdtemp, writeFile, rm, statfs, link } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { z } from 'zod'
import { duration, enabled, end, type Project } from '../core/schema.js'
import { checkClips, audioTail } from '../core/edit.js'
import type { Store } from '../core/store.js'
import { ff, input, probe } from './files.js'
export const settings = z.object({
  height: z.union([z.literal(360), z.literal(720), z.literal(1080), z.literal(2160)]),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
  format: z.enum(['mp4', 'mov', 'webm', 'wav']),
  codec: z.enum(['libx264', 'libx265', 'libvpx-vp9', 'libsvtav1']),
  crf: z.int().min(10).max(50),
  burn: z.boolean(),
  from: z.int().min(0),
  to: z.int().min(0),
})
export type Options = z.infer<typeof settings>
export const defaults: Options = {
  height: 1080,
  fps: 24,
  format: 'mp4',
  codec: 'libx264',
  crf: 20,
  burn: true,
  from: 0,
  to: 0,
}
export function dimensions(ratio: string, h: number) {
  const w = Math.round((h * 16) / 18) * 2
  return ratio === '9:16' ? [h, w] : [ratio === '1:1' ? h : w, h]
}
export async function render(
  db: Store,
  p: Project,
  path: string,
  opts: Options,
  signal?: AbortSignal,
  progress?: (ms: number) => void,
) {
  const o = settings.parse(opts),
    audioOnly = o.format === 'wav'
  if (!path.endsWith('.' + o.format)) throw Error('Output extension must match container')
  const all = duration(p),
    length = (o.to || all) - o.from
  if (length < 40 || o.to > all || !enabled(p).length) throw Error('Empty timeline or invalid export range')
  const assets = db.assets(p.id)
  checkClips(p, assets)
  const [w, h] = dimensions(p.ratio, o.height),
    f = o.fps,
    d = all / 1000
  const disk = await statfs(dirname(path))
  if (disk.bavail * disk.bsize < 10000000 + length * 100) throw Error('Insufficient free space')
  const dir = await mkdtemp(join(dirname(path), '.openframe-'))
  try {
    const temp = join(dir, 'film.' + o.format),
      args: string[] = [],
      graph: string[] = [],
      sounds: string[] = []
    let prev = 'base',
      i = 0
    if (!audioOnly) graph.push(`color=c=black:s=${w}x${h}:r=${f}:d=${d},format=yuv420p[base]`)
    for (const c of enabled(p)) {
      const a = assets.find((x) => x.id === c.asset)
      if ((c.text && !o.burn) || (audioOnly && !a?.audio)) continue
      const still = !a || a.kind === 'image',
        s = c.start / 1000,
        l = c.length / 1000
      const src = a ? db.path(p.id, a.id) : join(dir, i + '.png')
      if (!a) {
        const words = (c.text || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="50%" y="88%" font-family="Arial" font-size="${(c.size * h) / 1080}" fill="white" stroke="black" stroke-width="1" text-anchor="middle">${words}</text></svg>`
        await writeFile(src, new Resvg(svg).render().asPng())
      }
      if (still) args.push('-loop', '1', '-framerate', String(f))
      else args.push('-ss', String(c.offset / 1000))
      args.push('-t', String(still ? l : l * c.rate), ...input(src))
      const tail = audioTail(p, c)
      const fade = (audio: boolean) =>
        [
          [c.fadeIn, 0, 'in'],
          [audio ? tail : c.fadeOut, l - (audio ? tail : c.fadeOut) / 1000, 'out'],
        ]
          .filter((t) => t[0])
          .map(
            ([ms, start, type]) =>
              `,${audio ? 'a' : ''}fade=t=${type}:st=${start}:d=${Number(ms) / 1000}${audio ? '' : ':alpha=1'}`,
          )
          .join('')
      if (!audioOnly && a?.kind !== 'audio') {
        graph.push(
          `[${i}:v]setpts=(PTS-STARTPTS)/${still ? 1 : c.rate},fps=${f},scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuva420p${fade(false)},setpts=PTS+${s}/TB[fg${i}]`,
        )
        graph.push(
          `[${prev}][fg${i}]overlay=eof_action=pass:enable='gte(t,${s})*lt(t,${end(c) / 1000})'[v${i}]`,
        )
        prev = 'v' + i
      }
      if (a?.audio) {
        graph.push(
          `[${i}:a]asetpts=PTS-STARTPTS,aresample=48000,atempo=${c.rate},atrim=duration=${l},volume=${c.volume}${fade(true)},adelay=${c.start}:all=1[a${i}]`,
        )
        sounds.push('[a' + i + ']')
      }
      i++
    }
    if (audioOnly && !sounds.length) throw Error('No audible tracks')
    graph.push('anullsrc=r=48000:cl=stereo:d=' + d + '[silence]')
    graph.push(
      '[silence]' +
        sounds.join('') +
        'amix=inputs=' +
        (sounds.length + 1) +
        ':duration=first:normalize=0[mix]',
    )
    args.push(
      '-filter_complex_threads',
      '2',
      '-filter_complex',
      graph.join(';'),
      '-ss',
      String(o.from / 1000),
      '-t',
      String(length / 1000),
    )
    if (!audioOnly)
      args.push(
        '-map',
        '[' + prev + ']',
        '-c:v',
        o.codec,
        '-pix_fmt',
        'yuv420p',
        '-crf',
        String(o.crf),
        ...(o.codec === 'libvpx-vp9' ? ['-b:v', '0'] : []),
      )
    args.push(
      '-map',
      '[mix]',
      '-c:a',
      audioOnly ? 'pcm_s16le' : o.format === 'webm' ? 'libopus' : 'aac',
      '-ar',
      '48000',
      '-progress',
      'pipe:1',
      temp,
    )
    await ff(args, signal, progress)
    const info = await probe(temp)
    if (
      !info.audio ||
      Math.abs(info.duration - length) > 140 ||
      (!audioOnly &&
        (info.width !== w ||
          info.height !== h ||
          Math.abs(Number(info.fps?.split('/')[0]) / Number(info.fps?.split('/')[1]) - f) > 0.1))
    )
      throw Error('Output verification failed')
    await link(temp, path)
    db.log(p.id, 'Rendered ' + path)
    return info
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
