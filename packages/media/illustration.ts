import { Resvg } from '@resvg/resvg-js'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ff, input } from './files.js'
import { dimensions } from './render.js'

// Draw independent depth planes so foreground silhouettes travel faster than the horizon.
export async function illustrate(
  dir: string,
  prompt: string,
  ratio: string,
  index: number,
  frames: number,
  signal: AbortSignal,
) {
  const [w, h] = dimensions(ratio, 720),
    width = w + 320
  let seed = index + 1
  for (const c of prompt) seed = (seed * 31 + c.charCodeAt(0)) >>> 0
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const city = /neon|drive|city|tokyo|building|street|shop|train|urban|diner/i.test(prompt)
  const coast = !city && /boat|wave|sea\b|coast|water|ocean|island|beach|lake|surf/i.test(prompt)
  const dark = /space|night|neon|moon|dark|rain|midnight/i.test(prompt)
  const colors = dark
    ? [
        ['08152a', 'f07454', 'ffe3b5', '6d4356', '282949', '101931'],
        ['09213e', '50bfbb', 'ffb75d', '246481', '093f54', '072235'],
        ['11263b', 'd65843', 'ffdb80', '8d4250', '482436', '190f21'],
      ]
    : [
        ['248b9f', 'fff2bd', 'fff1be', '71aaa2', '176d78', '07394b'],
        ['e25531', 'ffd889', 'fff7d7', 'd87842', '7f3e3b', '332631'],
        ['567b77', 'ffe9aa', 'ffcc71', 'b39255', '496156', '142f32'],
      ]
  const [top, bottom, sun, ...layers] = colors[index % 3]
  const circle = (x: number, y: number, r: number, fill: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#${fill}"/>`
  const rect = (x: number, y: number, a: number, b: number, fill: string) =>
    `<rect x="${x}" y="${y}" width="${a}" height="${b}" fill="#${fill}"/>`
  const sx = 190 + w * (0.17 + random() * 0.65),
    sy = h * (0.23 + random() * 0.2)
  const args: string[] = [],
    filters: string[] = []
  for (let layer = 0; layer < 3; layer++) {
    let svg = ''
    const tint = layers[layer]
    if (!layer) {
      svg = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#${top}"/><stop offset=".65" stop-color="#${bottom}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#sky)"/>`
      if (dark)
        for (let j = 0; j < 245; j++) svg += circle(random() * width, random() * h * 0.5, random() * 1.6, sun)
      svg += circle(sx, sy, Math.min(w, h) * (0.09 + random() * 0.095), sun)
      for (let j = 0; j < 36; j++)
        svg += `<g opacity=".23">${rect(random() * width, h * (0.29 + random() * 0.25), 20 + random() * 260, 1 + random() * 5, sun)}</g>`
    }
    if (city) {
      for (let x = 0; x < width; ) {
        const a = 28 + random() * 92,
          y = h * (0.31 + layer * 0.185 + random() * 0.26)
        svg +=
          rect(x, y, a + 1, h, tint) + rect(x + 7, y - 12, 14, 14, tint) + rect(x + 11, y - 48, 2, 48, tint)
        for (let u = 7; u < a - 7; u += 12)
          for (let v = y + 9; v < h; v += 16)
            if (random() > 0.76) svg += rect(x + u, v, 6, 8, random() < 0.5 ? bottom : sun)
        x += a
      }
    } else if (coast && layer > 0) {
      const horizon = h * (0.55 + layer * 0.065)
      svg += rect(0, horizon, width, h, tint)
      for (let j = 0; j < 450; j++) {
        const x = random() * width,
          y = random() * (h - horizon)
        svg += `<g opacity="${Math.abs(x - sx) < y * 0.4 + 36 ? 0.8 : 0.17}">${rect(x, y + horizon, random() * 55, random() * 4, sun)}</g>`
      }
      if (layer === 2) {
        const x = width - sx,
          y = horizon + h * 0.076
        svg += `<path fill="#${sun}" d="M${x} ${y}l-43 0 43 -112z m6 0v-80l26 80z"/><path fill="#${top}" d="M${x - 58} ${y + 5}h110l-19 14h-76z"/>`
      }
    } else {
      let y = h * (0.45 + 0.17 * layer)
      for (let x = 0; x < width; x += 20) {
        const next = y + (h * (0.45 + 0.17 * layer) - y) * 0.15 + (random() - 0.5) * 65
        svg += `<path fill="#${tint}" d="M${x - 1} ${y} L${x + 21} ${next} V${h} H${x - 1}Z"/>`
        if (layer === 2 && random() > 0.43)
          svg += `<path fill="#${tint}" d="M${x - 20} ${y + 35}l20 -${100 + random() * 135} 20 ${235}z"/>`
        y = next
      }
    }
    const path = join(dir, layer + '.png')
    await writeFile(
      path,
      new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}">${svg}</svg>`)
        .render()
        .asPng(),
    )
    args.push('-loop', '1', '-framerate', '24', ...input(path))
    filters.push(
      `[${layer}:v]format=rgba,crop=${w}:${h}:x='160+${[24, 105, 310][layer] * (index % 2 ? -1 : 1)}*(n/${frames}-.5)':y=0[l${layer}]`,
    )
  }
  const dest = join(dir, 'shot' + index + '.mp4')
  await ff(
    [
      ...args,
      '-filter_complex_threads',
      '2',
      '-filter_complex',
      filters.join(';') + ';[l0][l1]overlay[m];[m][l2]overlay,format=yuv420p',
      '-frames:v',
      String(frames),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-g',
      '24',
      dest,
    ],
    signal,
  )
  return dest
}
