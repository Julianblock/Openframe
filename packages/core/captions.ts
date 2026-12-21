import { end, placement, type Clip } from './schema.js'
export function parseCaptions(raw: string, track: string) {
  const time = (s: string) =>
    s
      .replace(',', '.')
      .split(':')
      .reduce((n, p) => n * 60 + Number(p), 0) * 1000
  return raw
    .replaceAll('\r', '')
    .split(/\n{2,}/)
    .flatMap((block) => {
      const m = block.match(/([\d:.,]+) --> ([\d:.,]+).*\n([\s\S]+)/)
      if (!m) return []
      const start = Math.round(time(m[1])),
        stop = Math.round(time(m[2]))
      return [placement(track, start, stop - start, undefined, m[3].trim())]
    })
}
export function subtitles(clips: Clip[], vtt: boolean) {
  const fmt = (t: number) =>
    new Date(t)
      .toISOString()
      .slice(11, 23)
      .replace('.', vtt ? '.' : ',')
  return (
    (vtt ? 'WEBVTT\n\n' : '') +
    clips
      .filter((c) => c.text)
      .sort((a, b) => a.start - b.start)
      .map((c, i) => i + 1 + '\n' + fmt(c.start) + ' --> ' + fmt(end(c)) + '\n' + c.text + '\n')
      .join('\n')
  )
}
