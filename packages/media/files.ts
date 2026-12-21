import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, copyFile, stat, writeFile, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Store } from '../core/store.js'
import { id, type Asset } from '../core/schema.js'

export function run(bin: string, args: string[], signal?: AbortSignal, progress?: (ms: number) => void) {
  return new Promise<Buffer>((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], signal })
    const data: Buffer[] = []
    let total = 0
    proc.stdout.on('data', (b: Buffer) => {
      total += b.length
      if (total > 64000000) proc.kill()
      else data.push(b)
      if (progress) {
        const m = /out_time_us=(\d+)/.exec(String(b))
        if (m) progress(+m[1] / 1000)
      }
    })
    proc.stderr.resume()
    proc.on('error', () =>
      reject(Error(signal?.aborted ? 'Cancelled' : 'Cannot run ' + bin + '. Check installation.')),
    )
    proc.on('close', (code) =>
      code === 0
        ? resolve(Buffer.concat(data))
        : reject(Error(bin + ' failed (' + code + '). Check media, codecs and disk space.')),
    )
  })
}
export const input = (path: string) => [
  '-protocol_whitelist',
  'file,pipe',
  '-format_whitelist',
  'mov,matroska,webm,avi,mp3,wav,flac,aac,ogg,png_pipe,jpeg_pipe,webp_pipe,gif,aiff,mpegts',
  '-i',
  path,
]
export const ff = (args: string[], signal?: AbortSignal, progress?: (ms: number) => void) =>
  run('ffmpeg', ['-nostdin', '-v', 'error', '-n', ...args], signal, progress)
export async function probe(path: string) {
  const info = JSON.parse(
    String(
      await run('ffprobe', ['-v', 'error', '-of', 'json', '-show_streams', '-show_format', ...input(path)]),
    ),
  )
  const streams = info.streams as {
    codec_type: string
    width: number
    height: number
    disposition?: { attached_pic: number }
    avg_frame_rate: string
  }[]
  const v = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
  const audio = streams.some((s) => s.codec_type === 'audio')
  const still = /^(png|jpeg|webp)_pipe$/.test(info.format.format_name)
  const duration = still ? 4000 : Math.round(+info.format.duration * 1000)
  if (
    (!v && !audio) ||
    !Number.isFinite(duration) ||
    duration < 40 ||
    duration > 86400000 ||
    (v && v.width * v.height > 64000000)
  )
    throw Error('Unsupported media dimensions or duration')
  return {
    kind: (still ? 'image' : v ? 'video' : 'audio') as Asset['kind'],
    audio,
    duration,
    width: v?.width || 0,
    height: v?.height || 0,
    fps: v?.avg_frame_rate,
  }
}
export async function peaks(path: string) {
  const pcm = await ff([...input(path), '-vn', '-ac', '1', '-ar', '1000', '-f', 's16le', 'pipe:1'])
  const wave: number[] = []
  for (let i = 0; i < pcm.length; i += 40) {
    let peak = 0
    for (let j = i; j < Math.min(pcm.length, i + 40); j += 2)
      peak = Math.max(peak, Math.abs(pcm.readInt16LE(j)))
    wave.push(Math.round(peak / 328))
  }
  return wave
}
export async function checksum(path: string) {
  const h = createHash('sha256')
  for await (const b of createReadStream(path)) h.update(b)
  return h.digest('hex')
}
export async function ingest(
  db: Store,
  key: string,
  source: string | Buffer,
  name = typeof source === 'string' ? basename(source) : 'Result',
  origin = 'Imported',
  aid: string = id(),
  dir = db.library,
  expected?: Asset['kind'],
) {
  const folder = join(dir, aid),
    path = join(folder, 'original')
  await mkdir(dir, { recursive: true })
  await mkdir(folder)
  try {
    if (typeof source === 'string') {
      if (!(await stat(source)).isFile()) throw Error('Select regular files')
      await copyFile(source, path)
    } else await writeFile(path, source)
    const hash = await checksum(path)
    if (origin === 'Imported') {
      const found = db.assets(key).find((a) => a.hash === hash && !a.missing)
      if (found) {
        await rm(folder, { recursive: true })
        return found
      }
    }
    const { fps, ...info } = await probe(path)
    if (expected && info.kind !== expected) throw Error('Unexpected result type')
    const a: Asset = {
      ...info,
      hash,
      name,
      id: aid,
      bytes: (await stat(path)).size,
      wave: [],
      origin,
      proxy: false,
    }
    if (a.audio) a.wave = await peaks(path)
    if (a.kind !== 'audio')
      await ff([...input(path), '-vf', 'scale=480:-2', '-frames:v', '1', join(folder, 'thumb.jpg')])
    if (a.kind === 'video') {
      await ff([
        ...input(path),
        '-vf',
        'fps=8000/' +
          a.duration +
          ':round=up,scale=144:82:force_original_aspect_ratio=increase,crop=144:82,tile=8x1',
        '-frames:v',
        '1',
        join(folder, 'strip.jpg'),
      ])
      await ff([
        ...input(path),
        '-vf',
        "scale='min(960,iw)':-2,pad=ceil(iw/2)*2:ceil(ih/2)*2",
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '24',
        '-c:a',
        'aac',
        join(folder, 'proxy.mp4'),
      ])
      a.proxy = true
    } else if (a.kind === 'audio') {
      await ff([...input(path), '-vn', '-c:a', 'aac', join(folder, 'proxy.m4a')])
      a.proxy = true
    }
    db.add(key, a, dir)
    return a
  } catch (e) {
    await rm(folder, { recursive: true, force: true })
    throw e
  }
}
