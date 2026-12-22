import { Resvg } from '@resvg/resvg-js'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Original, fictional paper-cut performers for offline UI tests. No model or external media.
export function portraits(dir) {
  return ['River', 'Sky'].map((name, i) => {
    const [sky, sun, hair, skin, coat, shade] = i
      ? ['#417772', '#ecc983', '#1d242e', '#ce7550', '#b3412b', '#733a36']
      : ['#c85b40', '#fbdc8f', '#391c22', '#ffac76', '#1b5352', '#894331']
    const svg = `<svg viewBox="0 0 800 450" width="800" height="450" xmlns="http://www.w3.org/2000/svg">
 <rect width="800" height="450" fill="${sky}"/><circle cx="395" cy="246" r="213" fill="${sun}"/>
 <path d="M0 343L269 171 129 450H0M800 220L520 415 800 343" fill="#f6dcc0" opacity=".24"/>
 <path d="M0 375Q140 299 365 405T800 360V450H0" fill="#14272c" opacity=".55"/>
 <g transform="translate(4 6)"><path d="M247 350Q320 274 275 154C270 4 530 14 525 163Q493 277 566 341Z" fill="${hair}"/>
 ${i ? Array.from({ length: 14 }, (_, j) => `<circle cx="${400 + 116 * Math.cos(j * 0.39 + 0.7)}" cy="${170 + 110 * Math.sin(j * 0.39 + 0.7)}" r="45" fill="${hair}"/>`).join('') : ''}
 <path d="M328 443L350 248H449L478 443" fill="${skin}"/>
 <path d="M345 284L452 275L460 328L342 368" fill="${shade}"/>
 <path d="M190 450Q205 363 346 345L398 391L459 345Q595 370 608 450" fill="${coat}"/>
 <path d="M285 439L310 349 344 327 379 422 316 381ZM513 439L488 349 456 327 421 422 483 381Z" fill="${sun}"/>
 <g fill="${skin}"><circle cx="305" cy="219" r="20"/><circle cx="495" cy="219" r="20"/>
 <path d="M303 152Q396 52 496 150L488 232Q480 304 402 325Q329 306 311 232Z"/></g>
 <path d="M299 212Q322 155 387 135Q486 188 498 199L505 113L394 76L305 112Z" fill="${hair}"/>
 <path d="M399 207L377 251L405 253" fill="${shade}" opacity=".66"/>
 <path d="M364 272Q389 260 400 269 Q417 260 436 272Q399 309 364 272" fill="#822036"/>
 <path d="M370 273Q400 278 430 273 Q400 286 370 273" fill="#fff2ce"/>
 ${[0, 1]
   .map(
     (
       n,
     ) => `<g transform="translate(${n * 800} 0) scale(${n ? -1 : 1} 1)"><path d="M324 197Q347 173 380 193L379 200Q348 188 324 197M328 216Q348 196 378 215Q352 232 328 216" fill="${hair}"/>
 <circle cx="357" cy="212" r="3" fill="#ffeadb"/><circle cx="303" cy="250" r="13" fill="none" stroke="${sun}" stroke-width="5"/></g>`,
   )
   .join('')}
 </g></svg>`
    const path = join(dir, name + '.png')
    writeFileSync(path, new Resvg(svg).render().asPng())
    return path
  })
}
