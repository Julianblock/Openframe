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
