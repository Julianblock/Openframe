import { id, newShot, placement, type Project, type Asset, type Input } from './schema.js'
import { plan, requiredInputs, type Brief } from './brief.js'
import { detect } from './edit.js'
import { estimate, model } from '../providers/catalog.js'
export type Performance = NonNullable<Project['performance']>
export type Row = Performance['rows'][number]
export const cameras: Performance['engine'][] = [
  'fal-ai/veo3.1/fast/image-to-video',
  'runway/image/veo3.1_fast',
  'runway/image/gen4.5',
  'runway/image/kling3.0_standard',
]
export function setup(p: Project, song: Asset, b?: Brief) {
  if (song.kind !== 'audio' || song.missing || song.duration < 2000 || song.duration > 600000)
    throw Error('Select a recording between 2 seconds and 10 minutes.')
  const sync = !b || requiredInputs(b).sync
  const engine = cameras.find((e) => e === 'runway/image/' + b?.engine) ?? cameras[0]
  const shots = p.scenes[0].shots
  const cuts = b
    ? plan({ ...b, seconds: song.duration / 1000, engine: 'fal-ai/veo3.1/fast' }, song.wave)
    : shots.map((s) => ({ prompt: s.prompt, title: s.title, length: Math.round(s.seconds * 1000) }))
  let start = 0
  p.scenes[0].shots = cuts.map((c) => ({
    ...newShot(
      b && !b.story && !b.edits
        ? [
            b.idea,
            ...Object.entries(b.answers)
              .filter(([k]) => k !== 'pace')
              .map(([, v]) => v),
            c.title,
          ]
            .join('. ')
            .slice(0, 820)
        : c.prompt.replace(/\. (Wide establishing view|Overhead angle|Extreme close-up|Low angle)$/i, ''),
    ),
    title: c.title,
    seconds: c.length / 1000,
  }))
  const rows = cuts.map(({ length }, i) => {
    const r = { shot: p.scenes[0].shots[i].id, clip: id(), start, length, sing: sync }
    start += length
    return r
  })
  if (start !== song.duration || rows.some((r) => r.length < 1000 || r.length > 8000))
    throw Error('Shot lengths must match the recording. Start a new song plan instead.')
  p.performance = { song: song.id, sync, engine, rows }
  p.beats = detect(song.wave)
  p.clips = [placement(p.tracks[2].id, 0, song.duration, song.id)]
}
export function castInfo(p: Project, r: Row) {
  const shot = p.scenes[0].shots.find((s) => s.id === r.shot)
  if (!shot) throw Error('Shot removed in Studio. Restore the storyboard before continuing.')
  const actor = p.characters.find((c) => c.id === shot.people[0])
  return { shot, actor }
}
export function placeShot(p: Project, r: Row, asset?: Asset) {
  const { shot } = castInfo(p, r)
  const existing = p.clips.find((c) => c.id === r.clip)
  if (
    p.tracks[0].lock ||
    (shot.asset &&
      (!existing ||
        existing.start !== r.start ||
        existing.length !== r.length ||
        existing.asset !== shot.asset ||
        existing.track !== p.tracks[0].id ||
        existing.offset))
  )
    throw Error('This shot was edited in Studio. Restore it before replacing it.')
  p.clips = p.clips.filter((c) => c.id !== r.clip)
  shot.asset = asset?.id
  if (!asset) return
  if (asset.missing || asset.kind === 'audio' || (asset.kind === 'video' && asset.duration + 42 < r.length))
    throw Error('Choose a longer clip. The original is still in your Library.')
  p.clips.push({
    ...placement(p.tracks[0].id, r.start, r.length, asset.id),
    id: r.clip,
    volume: 0,
    rate: asset.kind === 'video' ? Math.min(1, asset.duration / r.length) : 1,
  })
}
export function assign(p: Project, r: Row, assets: Asset[], person?: string, reuse?: string) {
  const { shot } = castInfo(p, r)
  shot.people = person ? [person] : []
  r.reuse = reuse
  const source = reuse ?? castInfo(p, r).actor?.refs[0]
  if (reuse) r.sing = false
  placeShot(
    p,
    r,
    assets.find((a) => a.id === source),
  )
}
export function requestFor(p: Project, r: Row, sync: boolean, refs: string[] = []): Input {
  const { shot, actor } = castInfo(p, r)
  const base = { scene: p.type, shot: r.shot, consent: true }
  if (sync)
    return {
      ...base,
      model: 'lipsync-2',
      sampleLength: Math.ceil(r.length / 40) * 0.04,
      audioIn: r.start / 1000,
      refs,
      prompt: '',
    }
  const camera = ['Gentle push in', 'Steady portrait', 'Subtle lateral tracking', 'Slow pull back']
  const prompt = [
    actor?.name,
    r.sing
      ? 'Solo vocal performance. Keep the same face front-facing, well lit and mouth unobstructed throughout.'
      : 'Preserve the reference subject.',
    camera[p.performance!.rows.indexOf(r) % camera.length],
    shot.prompt,
  ].join('. ')
  return {
    ...base,
    model: p.performance!.engine,
    seconds: ([4, 6, 8] as const).find((n) => n * 1000 >= r.length),
    refs: actor?.refs.slice(0, 1) ?? [],
    ratio: p.ratio,
    prompt,
  }
}
export function remaining(p: Project) {
  return p.performance!.rows.reduce(
    (n, r) =>
      n +
      (r.motion || r.reuse ? 0 : estimate(requestFor(p, r, false))!) +
      (r.sing && !r.synced ? estimate(requestFor(p, r, true))! : 0),
    0,
  )
}
export function blocker(p: Project, assets: Asset[]) {
  const run = p.performance!
  const available = (key: string | undefined, kind: string) =>
    assets.find((a) => a.id === key && a.kind === kind && !a.missing)
  const song = available(run.song, 'audio')
  const master = p.clips.find(
    (c) => c.asset === run.song && c.start === 0 && !c.offset && c.rate === 1 && c.volume > 0,
  )
  if (!song || master?.length !== song.duration || !p.tracks.some((t) => t.id === master.track && !t.mute))
    return 'Restore the full song at the start of the timeline.'
  if (run.stem && Math.abs((available(run.stem, 'audio')?.duration ?? 0) - song.duration) > 42)
    return 'Choose a vocal track aligned to the full song.'
  if (!run.performers) return 'Set the number of performers and add one avatar each.'
  const images = new Set(p.characters.filter((c) => available(c.refs[0], 'image')).map((c) => c.refs[0]))
  if (images.size < run.performers) return 'Add ' + (run.performers - images.size) + ' more avatar photo(s).'
  const assigned = new Set<string>()
  let at = 0
  for (const [i, r] of run.rows.entries()) {
    const { shot, actor } = castInfo(p, r)
    if (at !== r.start) return 'Check the song timing.'
    at += r.length
    if (r.reuse && !r.sing && available(r.reuse, 'video')) continue
    if (!actor?.name.trim() || !available(actor.refs[0], 'image'))
      return 'Assign an avatar to shot ' + (i + 1) + ' or choose an existing cutaway.'
    assigned.add(actor.refs[0])
    if (
      !shot.prompt.trim() ||
      (model(run.engine).provider === 'Runway' && requestFor(p, r, false).prompt.length > 1000)
    )
      return 'Check the description for shot ' + (i + 1) + '.'
  }
  if (assigned.size !== run.performers)
    return 'Check the cast count. Assign each performer to at least one shot.'
  if (at !== song.duration) return 'Shot lengths must cover the full recording.'
  if (run.sync && !run.rows.some((r) => r.sing)) return 'Choose at least one singing shot for lip sync.'
}

// Move the shared edge, keeping the original recording and every other boundary fixed.
export function moveCut(p: Project, index: number, at: number) {
  const rows = p.performance!.rows,
    a = rows[index],
    b = rows[index + 1]
  if (!a || !b || a.motion || b.motion || a.reuse || b.reuse || p.tracks[0].lock)
    throw Error('Adjust cuts before placing footage.')
  const duration = b.start + b.length
  if (!Number.isInteger(at) || [at - a.start, duration - at].some((n) => n < 1000 || n > 8000))
    throw Error('Each shot must stay between 1 and 8 seconds.')
  for (const x of [a, b]) {
    const clip = p.clips.find((c) => c.id === x.clip)
    const s = castInfo(p, x).shot
    if (
      s.asset &&
      (!clip ||
        clip.start !== x.start ||
        clip.length !== x.length ||
        clip.asset !== s.asset ||
        clip.track !== p.tracks[0].id ||
        clip.offset ||
        clip.fadeIn ||
        clip.fadeOut)
    )
      throw Error('This shot has already been edited in Studio.')
    x.start = x === a ? a.start : at
    x.length = x === a ? at - x.start : duration - at
    s.seconds = x.length / 1000
    if (clip) {
      clip.start = x.start
      clip.length = x.length
    }
  }
}
