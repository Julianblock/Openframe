// Deterministic vector scenery, with a different palette and terrain per shot.
import { Resvg } from '@resvg/resvg-js'
import { writeFileSync } from 'node:fs'
let seed = 1729
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const palettes = [
  ['#6d819e', '#ffc292', '#ffeac1', '#d78c69', '#976666', '#58485c', '#253249', '#102334'],
  ['#1e384f', '#93c4c7', '#ffe9c3', '#7da1a3', '#477985', '#205365', '#173949', '#0b202e'],
  ['#563d69', '#ff8570', '#ffda91', '#da6754', '#9b4151', '#69344c', '#392945', '#1e2034'],
]
for (let k = 0; k < 3; k++) {
  const c = palettes[k],
    sun = 840 - 310 * k
  let svg = `<svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".54" stop-color="${c[1]}"/><stop offset=".8" stop-color="${c[2]}"/></linearGradient>
 <radialGradient id="flare"><stop stop-color="${c[2]}"/><stop offset="1" stop-color="${c[2]}" stop-opacity="0"/></radialGradient></defs>
 <rect width="1280" height="720" fill="url(#sky)"/><circle cx="${sun}" cy="257" r="330" fill="url(#flare)" opacity=".7"/><circle cx="${sun}" cy="257" r="${90 + 24 * k}" fill="${c[2]}"/>`
  for (let i = 0; i < 85; i++)
    svg += `<ellipse cx="${rnd() * 1280}" cy="${rnd() * 340}" rx="${rnd() * 165}" ry="${rnd() * 3}" fill="#fff3d9" opacity=".13"/>`
  for (let i = 0; i < 5; i++) {
    const y = (x) =>
      380 +
      i * 72 -
      (115 * Math.abs(x - 640)) / 640 +
      Math.sin((x + 345 * k) / 143 + i * 4) * 55 +
      Math.cos(x / 39 + i * 2) * 10 +
      Math.sin(x / 17 + i) * 6
    let d = 'M0 720 '
    for (let x = 0; x <= 1280; x += 2) {
      let top = y(x) + rnd() * 5
      d += 'L' + x + ' ' + top + ' '
      if (i >= 2 && rnd() > 0.5) {
        const h = rnd() ** 3 * 12 * (i - 1) ** 2 + 5
        svg += `<path fill="${c[i + 3]}" transform="translate(${x} ${top + 7}) scale(${h / 100})" d="M0 -100L-8 -67L-3 -72L-14 -47L-6 -50L-19 -16L-4 -23L-4 4H4V-23L18 -14L7 -52L13 -48L3 -75L8 -66Z"/>`
      }
    }
    svg += '<path fill="' + c[i + 3] + '" d="' + d + 'L1280 720Z"/>'
  }
  for (let i = 0; i < 9; i++)
    svg += `<path transform="translate(${sun - 320 + rnd() * 245} ${120 + rnd() * 120}) scale(${rnd() + 0.4})" fill="${c[6]}" d="M0 0 Q10 0 14 6 Q24 -3 34 -1 Q22 1 14 10Z"/>`
  svg += `<path fill="${c[7]}" d="M0 550L145 512L280 525L354 500L505 496L535 502L565 550L523 581L635 720H0Z"/>
 <g transform="translate(437 405)"><path fill="#121e2d" d="M-14 50L10 47L19 93H10L0 65L-9 94H-19Z"/><circle cx="0" cy="9" r="11" fill="#172030"/><path fill="#ff5925" d="M-10 17Q1 12 9 19L17 53L-22 56Z"/><path fill="#ac381d" d="M0 27L-6 55L-22 56L-12 21Z"/><rect x="-19" y="23" width="18" height="26" rx="5" fill="#282838"/><path d="M12 29L26 51L17 54Z" fill="#ff991d"/></g></svg>`
  writeFileSync('demo/' + k + '.png', new Resvg(svg).render().asPng())
}
writeFileSync(
  'demo/icon.png',
  new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512"><rect x="28" y="28" width="456" height="456" rx="109" fill="#474ed8"/><g fill="none" stroke="white" stroke-width="23"><rect x="126" y="126" width="260" height="260" rx="37"/><path d="M184 126V386M328 126V386M126 213H184M126 299H184M328 213H386M328 299H386M184 256H328"/></g></svg>`,
  )
    .render()
    .asPng(),
)
