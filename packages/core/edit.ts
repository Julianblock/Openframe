import { end, id, placement, type Asset, type Clip, type Project } from './schema.js'
export function trim(c: Clip, start: number, stop: number) {
  const offset = c.text ? 0 : Math.round(c.offset + (start - c.start) * c.rate)
  if (start < 0 || offset < 0 || stop - start < 40) throw Error('Trim outside clip bounds')
  return { ...c, start, length: stop - start, offset }
}
export function split(c: Clip, at: number) {
  return [
    { ...trim(c, c.start, at), fadeOut: 0 },
    { ...trim(c, at, end(c)), fadeIn: 0, id: id() },
  ]
}
export function insert(p: Project, a: Asset, start: number, target?: string) {
  const t = p.tracks.find(
    (t) => (!target || t.id === target) && !t.lock && t.kind === (a.kind === 'audio' ? 'audio' : 'video'),
  )
  if (!t) throw Error('Choose an unlocked, compatible track')
  p.clips.push(placement(t.id, start, a.duration, a.id))
}
export function checkClips(p: Project, assets: Asset[]) {
  for (const c of p.clips) {
    const a = assets.find((x) => x.id === c.asset),
      t = p.tracks.find((x) => x.id === c.track)
    if (
      !t ||
      (!a && (!c.text || t.kind !== 'text')) ||
      a?.missing ||
      (a && t.kind !== (a.kind === 'audio' ? 'audio' : 'video'))
    )
      throw Error('Missing or incompatible media')
    if (a && a.kind !== 'image' && c.offset + c.length * c.rate > a.duration + 1)
      throw Error('Clip exceeds source length')
    if (c.fadeIn + c.fadeOut > c.length) throw Error('Fades exceed clip duration')
  }
}
export function detect(wave: number[]) {
  const beats: number[] = []
  for (let i = 2; i < wave.length; i++)
    if (wave[i] > 12 && wave[i] > 1.38 * wave[i - 2] && i * 20 - (beats.at(-1) ?? -999) > 240)
      beats.push(i * 20)
  return beats
}
export function assemble(p: Project, song: Asset, images: Asset[]) {
  if (!images.length) throw Error('Import visual media first')
  if (p.tracks.some((t) => t.lock)) throw Error('Unlock tracks first')
  p.clips = p.clips.filter((c) => c.text)
  insert(p, song, 0)
  let start = 0,
    i = 0
  while (start < song.duration - 40) {
    const a = images[i++ % images.length]
    const stop = Math.min(
      song.duration,
      start + a.duration,
      p.beats.find((b) => b >= start + 2000) ?? Infinity,
    )
    p.clips.push(placement(p.tracks.find((t) => t.kind === 'video')!.id, start, stop - start, a.id))
    start = stop
    if (i > 1500) throw Error('Too many edits for automatic assembly')
  }
}
export function breakdown(p: Project) {
  p.scenes = p.script.split(/\n(?=(?:INT\.|EXT\.|# ))/i).map((block) => {
    const [title, ...body] = block.trim().split('\n')
    return {
      id: id(),
      title: title.slice(0, 150),
      shots: body
        .join('\n')
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map((prompt, i) => ({
          id: id(),
          title: 'Shot ' + (i + 1),
          prompt,
          notes: '',
          seconds: 4,
          people: [],
        })),
    }
  })
}

export const cuts = ['Cut', 'Dissolve', 'Fade out & in'] as const
export type Cut = (typeof cuts)[number]
export function sequence(p: Project, track: string) {
  return p.clips.filter((c) => c.track === track).sort((a, b) => a.start - b.start)
}
// Represent a join using existing clip positions and fades. A dissolve brings the next
// shot forward over the first and leaves the first fully opaque under it.
export function joinStyle(a: Clip, b: Clip): Cut | undefined {
  const overlap = end(a) - b.start
  if (overlap > 0 && overlap === b.fadeIn && !a.fadeOut) return 'Dissolve'
  if (overlap === 0) return a.fadeOut && b.fadeIn ? 'Fade out & in' : 'Cut'
}
export function audioTail(p: Project, a: Clip) {
  if (a.fadeOut || !a.asset) return a.fadeOut
  return (
    p.clips.find((b) => b.track === a.track && b.start > a.start && b.fadeIn && end(a) - b.start === b.fadeIn)
      ?.fadeIn || 0
  )
}
export function transition(p: Project, left: string, style: Cut, ms: number) {
  const a = p.clips.find((c) => c.id === left)
  if (!a || !p.tracks.find((t) => t.id === a.track && !t.lock && t.kind === 'video'))
    throw Error('Select an unlocked picture track.')
  const lane = sequence(p, a.track)
  const i = lane.indexOf(a),
    b = lane[i + 1]
  if (!b || !joinStyle(a, b)) throw Error('Move these shots together first.')
  const length = style === 'Cut' ? 0 : style === 'Dissolve' ? ms : Math.round(ms / 2)
  if (
    length >= Math.min(a.length - a.fadeIn, b.length - b.fadeOut - audioTail(p, b)) ||
    (length && length < 40)
  )
    throw Error('Choose a shorter transition or longer shots.')
  const shift = end(a) - b.start - (style === 'Dissolve' ? length : 0)
  for (const item of lane.slice(i + 1)) item.start += shift
  b.fadeIn = length
  a.fadeOut = style === 'Fade out & in' ? length : 0
}
export function replaceShot(p: Project, source: string, take: Asset) {
  const c = p.clips.find((x) => x.id === source)
  if (!c || take.kind !== 'video' || !p.tracks.some((t) => t.id === c.track && !t.lock && t.kind === 'video'))
    throw Error('Select an unlocked shot.')
  if (take.duration <= c.fadeIn + Math.max(c.fadeOut, audioTail(p, c)))
    throw Error('Use a longer take or shorten the fades first.')
  const change = take.duration - c.length
  for (const later of p.clips) if (later.track === c.track && later.start > c.start) later.start += change
  Object.assign(c, { asset: take.id, offset: 0, rate: 1, length: take.duration })
}

// Put the chosen part of the recording at the corresponding point in the shot.
// Never displace music or overwrite audio already on the timeline.
export function voiceOver(
  p: Project,
  shotId: string,
  sound: Asset,
  videoIn: number,
  audioIn: number,
  length: number,
) {
  const c = p.clips.find((x) => x.id === shotId)
  if (
    !c ||
    c.rate !== 1 ||
    sound.kind !== 'audio' ||
    !p.tracks.some((t) => t.id === c.track && t.kind === 'video' && !t.lock)
  )
    throw Error('Choose an unlocked shot at normal speed.')
  const start = c.start + Math.round(videoIn * 1000) - c.offset
  const ms = Math.round(length * 1000),
    offset = Math.round(audioIn * 1000)
  if (start < c.start || start + ms > end(c) || ms < 40 || offset < 0 || offset + ms > sound.duration)
    throw Error('Keep the voice inside the selected shot.')
  const track = p.tracks
    .slice()
    .reverse()
    .find(
      (t) =>
        t.kind === 'audio' &&
        !t.lock &&
        !t.mute &&
        !p.clips.some((x) => x.track === t.id && x.start < start + ms && end(x) > start),
    )
  if (!track) throw Error('Add an empty audio track first.')
  p.clips.push({ ...placement(track.id, start, ms, sound.id), offset })
  c.volume = 0
}
