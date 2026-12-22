import { join, basename } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { type Brief, type Progress, plan, quote, requiredInputs } from '../core/brief.js'
import { blank, newShot, placement, type Asset, type Job } from '../core/schema.js'
import { active } from '../core/store.js'
import { detect } from '../core/edit.js'
import { model, money } from '../providers/catalog.js'
import type { Queue } from '../providers/queue.js'
import { ff, ingest, input, probe } from './files.js'
import { render, defaults, dimensions } from './render.js'
import { illustrate } from './illustration.js'
import { pulse } from './pulse.js'

export async function checkSong(path: string) {
  const song = await probe(path)
  if (song.kind !== 'audio' || song.duration < 2000 || song.duration > 600000)
    throw Error('Choose an audio file between 2 seconds and 10 minutes.')
  return { name: basename(path), duration: song.duration }
}

export async function result(queue: Queue, j: Job, signal: AbortSignal) {
  while (active(j)) {
    if (signal.aborted) {
      await queue.cancel(j).catch(() => {})
      throw Error('Stopped. Check Queue in Studio for any outstanding provider charges.')
    }
    await wait(320)
    j = queue.db.jobs(j.project).find((x) => x.id === j.id)!
  }
  const asset = queue.db.assets(j.project).find((a) => a.id === j.asset)
  if (!asset || j.state !== 'Completed')
    throw Error(j.error || 'Shot stopped. Check Queue before trying again.')
  return asset
}

export async function produce(
  queue: Queue,
  b: Brief,
  song: string | undefined,
  confirm: (msg: string) => Promise<boolean>,
  progress: (p: Progress) => void,
  signal: AbortSignal,
) {
  const db = queue.db,
    ms = Math.round(b.seconds * 1000)
  if (b.audio === 'song' && (!song || (await checkSong(song)).duration !== ms))
    throw Error('Choose your song again. Its length has changed.')
  const needs = requiredInputs(b)
  if (needs.sync || needs.photo)
    throw Error('This request needs a performance or photo setup. No text-only job was sent.')
  if (needs.song && b.audio !== 'song') throw Error('Attach the requested recording first.')
  const { cost, count } = quote(b)
  const m = b.engine === 'offline' ? null : model(b.engine)
  if (
    m &&
    !(await confirm(
      `Send ${count} shot descriptions to ${m.provider} for ${m.title}? Text only. No uploaded characters, photo references or lip sync. Your audio stays here.\n\n${m.unit} · estimated ${money(cost)} USD for all shots. Actual charges may vary. Stopping may still incur charges for shots already submitted.`,
    ))
  )
    return
  signal.throwIfAborted()
  let p = blank(b.idea.replace(/\s+/g, ' ').slice(0, 48), b.format)
  p.ratio = b.portrait ? '9:16' : '16:9'
  p.script = [b.idea, ...Object.values(b.answers)].join('\n\n')
  p.scenes[0].title = b.format
  p = db.save(p)
  db.set('current', p.id)
  const report = (message: string, fraction: number) => progress({ message, fraction, key: p.id })
  report('Preparing your soundtrack', 0)
  const dir = await mkdtemp(join(tmpdir(), 'openframe-cut-'))
  try {
    let sound: Asset | undefined
    if (b.audio !== 'silent') {
      const sample = b.audio === 'score',
        path = sample ? join(dir, 'score.wav') : song!
      if (sample) await pulse(path, b.seconds, signal)
      sound = await ingest(
        db,
        p.id,
        path,
        sample ? 'Studio pulse' : basename(path),
        sample ? 'Synthesized' : 'Imported',
        undefined,
        undefined,
        'audio',
      )
      if (Math.abs(sound.duration - ms) > 1) throw Error('Audio changed. Please attach it again.')
      p.beats = detect(sound.wave)
      p.clips.push(placement(p.tracks[2].id, 0, ms, sound.id))
    }
    const cuts = plan(b, sound?.wave)
    p.scenes[0].shots = cuts.map((c) => ({ ...newShot(c.prompt), title: c.title, seconds: c.length / 1000 }))
    // For local shots, round boundaries once to a global frame clock, never per clip.
    const frame = (t: number) => Math.round((t * 24) / 1000)
    p = db.save(p)
    for (const [i, c] of cuts.entries()) {
      signal.throwIfAborted()
      report(
        (m ? 'Generating' : 'Illustrating') + ' shot ' + (i + 1) + ' of ' + count,
        0.04 + (0.74 * i) / count,
      )
      if (
        m?.output === 'video' &&
        i > 0 &&
        !(await confirm(
          'Continue with text-only shot ' +
            (i + 1) +
            ' of ' +
            count +
            '? No photo references or lip sync. Estimated ' +
            money(cost / count) +
            ' USD for this shot via ' +
            m.provider +
            '. Cancel to stop and keep the earlier takes.',
        ))
      )
        throw Error('Stopped before the next charge. Open the partial project to review.')
      signal.throwIfAborted()
      const shot = p.scenes[0].shots[i]
      const start = m ? c.start : Math.round((frame(c.start) * 1000) / 24)
      const frames = frame(c.start + c.length) - frame(c.start)
      const a = m
        ? await result(
            queue,
            queue.enqueue(p.id, {
              model: m.id,
              scene: b.format,
              shot: shot.id,
              refs: [],
              consent: false,
              prompt: c.prompt,
              seconds: c.seconds,
              ratio: p.ratio,
            })[0],
            signal,
          )
        : await ingest(
            db,
            p.id,
            await illustrate(dir, c.prompt, p.ratio, i, frames, signal),
            c.title,
            'Illustrated draft',
          )
      shot.asset = a.id
      const length = m ? c.length : Math.round((frame(c.start + c.length) * 1000) / 24) - start
      if (a.kind === 'video' && a.duration + 1 < length)
        throw Error('A shot came back shorter than requested. Open Studio to adjust it.')
      p.clips.push({ ...placement(p.tracks[0].id, start, length, a.id), volume: 0 })
      p = db.save(p)
    }
    signal.throwIfAborted()
    report('Putting the shots together', 0.78)
    const file = join(dir, 'movie.mp4')
    const update = (n: number) => report('Making your MP4', 0.78 + 0.17 * Math.min(1, n / ms))
    if (m) await render(db, p, file, { ...defaults, height: 720 }, signal, update)
    else {
      // All illustrations use the same H.264 profile. Join without another encode.
      const list = join(dir, 'shots.txt')
      await writeFile(list, cuts.map((_, i) => 'file shot' + i + '.mp4').join('\n') + '\n')
      await ff(
        [
          '-f',
          'concat',
          '-safe',
          '1',
          '-i',
          list,
          ...(sound ? input(db.path(p.id, sound.id)) : []),
          '-map',
          '0:v:0',
          ...(sound ? ['-map', '1:a:0'] : []),
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-movflags',
          '+faststart',
          '-progress',
          'pipe:1',
          file,
        ],
        signal,
        update,
      )
    }
    const info = await probe(file),
      [w, h] = dimensions(p.ratio, 720)
    if (Math.abs(info.duration - ms) > 140 || info.width !== w || info.height !== h || (sound && !info.audio))
      throw Error('Could not verify the video. Your shots are saved in Studio.')
    report('Saving your movie', 0.96)
    const movie = await ingest(db, p.id, file, 'First cut.mp4', 'Guided export')
    db.log(p.id, 'First cut saved in Library')
    return { key: p.id, asset: movie.id }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
