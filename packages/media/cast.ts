import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm } from 'node:fs/promises'
import { setup, blocker, castInfo, placeShot, requestFor, type Row } from '../core/cast.js'
import { blank, type Project } from '../core/schema.js'
import { active, type Store } from '../core/store.js'
import type { Brief } from '../core/brief.js'
import { model, estimate, money, sum, validate } from '../providers/catalog.js'
import type { Queue } from '../providers/queue.js'
import { checkSong, result } from './production.js'
import { ff, input, ingest } from './files.js'

export async function startCast(db: Store, b: Brief, song?: string) {
  if (!song || b.audio !== 'song' || (await checkSong(song)).duration !== Math.round(b.seconds * 1000))
    throw Error('Attach your song first.')
  const p = db.save(blank(b.idea.slice(0, 48), b.format))
  try {
    p.ratio = b.portrait ? '9:16' : '16:9'
    p.script = [b.idea, ...Object.values(b.answers)].join('\n\n')
    const source = await ingest(db, p.id, song)
    setup(p, source, b)
    return db.save(p)
  } catch (e) {
    db.remove(p.id)
    throw e
  }
}

export function recoverSong(db: Store, key: string) {
  const src = db.read(key),
    jobs = db.jobs(key)
  if (jobs.some(active)) throw Error('Finish pending jobs before copying.')
  const audio = db
    .assets(key)
    .find(
      (a) =>
        a.kind === 'audio' &&
        src.clips.some(
          (c) => c.asset === a.id && c.start === 0 && c.length === a.duration && !c.offset && c.rate === 1,
        ),
    )
  if (!audio || src.performance || src.scenes.length !== 1 || src.ratio === '1:1')
    throw Error('Choose an original guided project with one full recording.')
  setup(src, audio)
  const p = db.duplicate(key)
  p.name = 'Cast · ' + src.name.slice(0, 480)
  p.performance = src.performance
  p.scenes = src.scenes
  p.clips = src.clips
  p.beats = src.beats
  if (p.budget !== null)
    p.budget = jobs.some((j) => j.estimate === null) ? 0 : Math.max(0, p.budget - sum(jobs))
  return db.save(p)
}

async function excerpt(db: Store, p: Project, row: Row, signal: AbortSignal) {
  const dir = await mkdtemp(join(tmpdir(), 'of-vocals-'))
  const run = p.performance!,
    source = run.stem || run.song
  const duration = String(requestFor(p, row, true).sampleLength)
  const mp4 = join(dir, 'face.mp4'),
    wav = join(dir, 'voice.wav')
  try {
    await ff(
      [
        ...input(db.path(p.id, row.motion!)),
        '-t',
        duration,
        '-vf',
        'fps=25,tpad=stop_mode=clone:stop_duration=0.1',
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        mp4,
      ],
      signal,
    )
    await ff(
      [
        ...input(db.path(p.id, source)),
        '-ss',
        String(row.start / 1000),
        '-t',
        duration,
        '-vn',
        '-af',
        'apad=pad_dur=0.1',
        '-c:a',
        'pcm_s16le',
        wav,
      ],
      signal,
    )
    const video = await ingest(db, p.id, mp4, 'Face ' + row.start + '.mp4', 'Segment of ' + row.motion)
    const audio = await ingest(db, p.id, wav, 'Vocals ' + row.start + '.wav', 'Segment of ' + source)
    return [video.id, audio.id]
  } finally {
    await rm(dir, { force: true, recursive: true })
  }
}

export async function runCast(
  q: Queue,
  p: Project,
  shot: string,
  sync: boolean,
  confirm: (s: string) => Promise<boolean>,
  signal: AbortSignal,
) {
  const db = q.db,
    run = p.performance,
    r = run?.rows.find((x) => x.shot === shot)
  if (!run || !r || r.reuse || r.synced || (sync ? !r.sing || !r.motion : !!r.motion))
    throw Error('Check the current shot and step.')
  const assets = db.assets(p.id),
    problem = blocker(p, assets)
  if (problem) throw Error(problem)
  if (!sync && run.rows.some((x) => x.motion && x.sing && !x.synced))
    throw Error('Review and sync the previous take first.')
  const { actor, shot: s } = castInfo(p, r)
  const source = assets.find((a) => a.id === s.asset && !a.missing)
  if (
    !source ||
    source.id !== (sync ? r.motion : actor!.refs[0]) ||
    !p.clips.some(
      (c) => c.id === r.clip && c.asset === s.asset && c.start === r.start && c.length === r.length,
    ) ||
    p.tracks[0].lock
  )
    throw Error('Restore the original shot in Studio.')
  const request = requestFor(p, r, sync),
    m = model(request.model)
  const previous = () =>
    db.jobs(p.id).find((j) => j.input.shot === shot && (j.input.model === 'lipsync-2') === sync)
  let job = previous()
  if (
    job &&
    (job.input.model !== request.model ||
      (!sync && (job.input.refs[0] !== source.id || job.input.prompt !== request.prompt)))
  )
    throw Error('A previous take exists. Inspect it in Studio before continuing.')
  if (!job) {
    if (run.rows.some((x) => x.sing && !x.synced) && !q.configured('Sync Labs'))
      throw Error('Connect Sync Labs before spending on motion.')
    if (!q.configured(m.provider)) throw Error('Connect ' + m.provider + ' first.')
    if (!sync) validate(request, assets)
    const what = sync
      ? 'Send the face clip and ' +
        (run.stem ? 'isolated vocals' : 'full mix') +
        ' from ' +
        r.start / 1000 +
        's for ' +
        request.sampleLength +
        's'
      : 'Send ' +
        source.name +
        ' and the description for ' +
        request.seconds +
        's of silent ' +
        p.ratio +
        ' video'
    if (
      !(await confirm(
        'Shot ' +
          (run.rows.indexOf(r) + 1) +
          ' · ' +
          actor!.name +
          '\n' +
          what +
          ' to ' +
          m.provider +
          ' (' +
          m.title +
          ')?\n' +
          m.unit +
          ' · estimated ' +
          money(estimate(request)) +
          ' USD for this step only. Actual charges may differ.\n\nConfirm you have permission to use and upload these files.',
      ))
    )
      return p
    signal.throwIfAborted()
    if (sync) request.refs = await excerpt(db, p, r, signal)
    signal.throwIfAborted()
    if (db.read(p.id).revision !== p.revision || previous())
      throw Error('Project changed. Reopen the cast before submitting.')
    job = q.enqueue(p.id, request)[0]
  }
  const visual = await result(q, job, signal)
  if (visual.kind !== 'video') throw Error('Expected video. Inspect the result in Studio.')
  placeShot(p, r, visual)
  if (sync) r.synced = visual.id
  else r.motion = visual.id
  return db.save(p)
}
