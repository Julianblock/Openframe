// Bake a small grayscale lighting map for the moving sky. No runtime noise passes.
import { execFileSync } from 'node:child_process'
const w = 1728,
  h = 768
let seed = 108
const field = Float32Array.from({ length: 65536 }, () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
})
function noise(x, y) {
  const a = Math.floor(x),
    b = Math.floor(y),
    i = a + 256 * b
  x -= a
  y -= b
  x = x * x * (3 - 2 * x)
  y = y * y * (3 - 2 * y)
  return (
    (1 - y) * ((1 - x) * field[i & 65535] + x * field[(i + 1) & 65535]) +
    y * ((1 - x) * field[(i + 256) & 65535] + x * field[(i + 257) & 65535])
  )
}
const high = h * 2,
  heights = new Float32Array(w * high)
for (let z = 0; z < high; z++)
  for (let i = 0; i < w; i++) {
    let x = i / 146,
      y = z / 155,
      v = 0,
      amp = 1
    for (let k = 0; k < 8; k++) {
      v += amp * noise(x, y)
      const a = x * 1.82 + y * 0.93
      y = y * 1.82 - x * 0.93
      x = a
      amp *= 0.54
    }
    heights[z * w + i] = 146 * Math.sqrt(Math.max(0.01, v - 0.73))
  }
const gray = Buffer.alloc(w * h)
for (let i = 0; i < w; i++) {
  let last = h
  for (let z = high - 1; z >= 2; z--) {
    const at = z * w + i,
      value = heights[at],
      edge = Math.round(z * 0.64 - value)
    if (edge >= last) continue
    const delta = heights[at - w * 2] - value
    let light = 0
    for (const n of [5, 12, 23, 48, 90, 155]) {
      const a = heights[at - w * n - Math.floor(n * 0.55)] ?? 0
      light += Math.max(-0.5, Math.min(0.5, (value - a) / n))
    }
    const shade = Math.max(0, Math.min(255, 75 + light * 41 + 0.37 * value + delta * 3))
    while (last > Math.max(0, edge)) gray[--last * w + i] = shade
    if (last <= 0) break
  }
}
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'gray',
    '-s',
    w + 'x' + h,
    '-i',
    'pipe:0',
    '-vf',
    'gblur=sigma=2.1',
    '-frames:v',
    '1',
    '-q:v',
    '3',
    '-y',
    'demo/daybreak.jpg',
  ],
  { input: gray },
)
