import { join } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { blank, id, newShot, placement } from '../core/schema.js'
import type { Store } from '../core/store.js'
import { ff, ingest, input } from './files.js'
export async function demo(db: Store, art: string) {
  const p = blank('Beyond the Ridge', 'Short film'),
    dir = await mkdtemp(join(tmpdir(), 'of-'))
  const who = id(),
    where = id()
  p.script = 'EXT. NORTH RIDGE — DUSK\n\nMara looks across the valley. A flock lifts into the last light.'
  p.scenes[0].title = 'North Ridge'
  p.revision = db.save(p).revision
  try {
    for (let i = 0; i < 3; i++) {
      const file = join(dir, i + '.mp4'),
        name = ['Last light', 'Into the mist', 'Afterglow'][i]
      await ff([
        ...(i ? ['-f', 'jpeg_pipe'] : []),
        ...input(join(art, ['ridge.png', 'fog.jpg', 'sunset.jpg'][i])),
        '-vf',
        "scale=2560:-1,zoompan=z='1+on/900':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=96:s=1280x720:fps=24,format=yuv420p",
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        file,
      ])
      const a = await ingest(db, p.id, file, name, 'Demo • simulated')
      const shot = {
        ...newShot(
          [
            'A lone traveler in a red jacket above a sea of clouds. Prismatic twilight, wide shot on 35mm.',
            'Blue mist beneath the ridge, slow push-in',
            'Last crimson rays across the mountain pass',
          ][i],
        ),
        title: name,
        asset: a.id,
        people: [who],
        place: where,
      }
      p.scenes[0].shots.push(shot)
      p.clips.push(placement(p.tracks[0].id, i * 4000, 4000, a.id))
      db.put({
        id: id(),
        project: p.id,
        input: {
          model: 'demo',
          prompt: shot.prompt,
          refs: [],
          scene: 'North Ridge',
          shot: shot.id,
          consent: false,
        },
        created: Date.now(),
        state: 'Completed',
        estimate: 0,
        asset: a.id,
        priority: 0,
        tries: 0,
      })
    }
    const song = join(dir, 'score.wav')
    await score(song, 12)
    const a = await ingest(db, p.id, song, 'Glass & stone', 'Demo • synthesized')
    p.clips.push({ ...placement(p.tracks[2].id, 0, 12000, a.id), fadeOut: 900 })
    const ref = await ingest(db, p.id, join(art, 'ridge.png'), 'Mara • key art', 'Demo • AI concept art')
    p.characters.push({
      id: who,
      name: 'Mara',
      description: 'A solitary traveler wearing a vermilion jacket',
      details: {},
      refs: [ref.id],
    })
    p.locations.push({
      id: where,
      name: 'North Ridge',
      description: 'Pine forests and overlapping ridgelines',
      details: {},
      refs: [ref.id],
    })
    p.beats = Array.from({ length: 24 }, (_, i) => i * 500)
    return db.save(p)
  } catch (e) {
    db.remove(p.id)
    throw e
  } finally {
    await rm(dir, { recursive: true })
  }
}

export function score(song: string, seconds: number) {
  return ff([
    '-f',
    'lavfi',
    '-i',
    'aevalsrc=(0.15*sin(2*PI*110*t)+0.08*sin(2*PI*165*t)+0.1*sin(2*PI*220*t)+0.06*sin(2*PI*329.63*t))*exp(-3*mod(t\\,0.5)):d=' +
      seconds +
      ':s=44100',
    song,
  ])
}
export async function practice(db: Store, art: string) {
  const p = db.save(blank('My first movie'))
  const dir = await mkdtemp(join(tmpdir(), 'of-lesson-'))
  try {
    for (const [i, path] of ['ridge.png', 'fog.jpg'].entries()) {
      const a = await ingest(db, p.id, join(art, path), i ? 'Forest' : 'Above the clouds', 'Practice photo')
      p.clips.push(placement(p.tracks[0].id, i * 4000, 4000, a.id))
    }
    const song = join(dir, 'music.wav')
    await score(song, 7)
    const a = await ingest(db, p.id, song, 'Practice music', 'Synthesized')
    p.clips.push({ ...placement(p.tracks[2].id, 0, a.duration, a.id), fadeOut: 800 })
    return db.save(p)
  } catch (e) {
    db.remove(p.id)
    throw e
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
