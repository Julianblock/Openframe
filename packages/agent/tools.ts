import { z } from 'zod'
import { join, resolve, dirname } from 'node:path'
import { mkdir, realpath } from 'node:fs/promises'
import { blank, jobInput, id, uid, newShot, clip } from '../core/schema.js'
import { insert, checkClips, breakdown, assemble, detect } from '../core/edit.js'
import type { Store } from '../core/store.js'
import { pack } from '../core/portable.js'
import { models, providers, estimate, model, sum } from '../providers/catalog.js'
import { Queue } from '../providers/queue.js'
import { ingest } from '../media/files.js'
import { defaults, render } from '../media/render.js'
export function commands(db: Store) {
  const root = db.root,
    queue = new Queue(
      db,
      (p) => (p === 'Demo' ? 'fixture' : ''),
      resolve(import.meta.dirname, '../../../demo'),
    )
  const actions = new Map<string, { schema: z.ZodObject; write: boolean; run: (v: unknown) => unknown }>()
  function def<S extends z.ZodRawShape>(
    name: string,
    shape: S,
    write: boolean,
    fn: (x: z.infer<z.ZodObject<S>>) => unknown,
  ) {
    const schema = z.object(shape).strict()
    actions.set(name, { schema, write, run: (v) => fn(schema.parse(v)) })
  }
  const key = { project: uid },
    named = { name: z.string().min(1).max(120) },
    job = { ...key, job: uid },
    at = z.int().min(0).max(86400000)
  const asset = (p: string, a: string) => {
    const x = db.assets(p).find((x) => x.id === a)
    if (!x) throw Error('Missing asset')
    return x
  }
  def('list_projects', {}, false, () => db.list())
  def('get_project', key, false, (x) => db.read(x.project))
  def('create_project', named, true, (x) => db.save(blank(x.name)))
  def('list_characters', key, false, (x) => db.read(x.project).characters)
  def('list_locations', key, false, (x) => db.read(x.project).locations)
  def('list_scenes', key, false, (x) => db.read(x.project).scenes)
  def('list_assets', key, false, (x) => db.assets(x.project).map(({ wave, ...a }) => a))
  def('list_models', {}, false, () => models)
  def('list_providers', {}, false, () => providers)
  def('get_model_capabilities', { model: z.string() }, false, (x) => model(x.model))
  def('create_character', { ...key, ...named, description: z.string() }, true, (x) => {
    const p = db.read(x.project)
    p.characters.push({ id: id(), name: x.name, description: x.description, details: {}, refs: [] })
    return db.save(p).characters.at(-1)
  })
  def('create_scene', { ...key, ...named }, true, (x) => {
    const p = db.read(x.project)
    p.scenes.push({ id: id(), title: x.name, shots: [] })
    return db.save(p).scenes.at(-1)
  })
  def('create_shot', { ...key, scene: uid, prompt: z.string() }, true, (x) => {
    const p = db.read(x.project),
      scene = p.scenes.find((a) => a.id === x.scene)!
    const shot = newShot(x.prompt)
    scene.shots.push(shot)
    db.save(p)
    return shot
  })
  def('update_shot', { ...key, shot: uid, prompt: z.string() }, true, (x) => {
    const p = db.read(x.project),
      shot = p.scenes.flatMap((s) => s.shots).find((s) => s.id === x.shot)!
    shot.prompt = x.prompt
    db.save(p)
    return shot
  })
  def('estimate_generation_cost', { input: jobInput }, false, (x) => ({
    unit: model(x.input.model).unit,
    estimatedUSD: estimate(x.input),
  }))
  def('get_project_budget', key, false, (x) => {
    const { budget, jobLimit } = db.read(x.project)
    return { budget, jobLimit }
  })
  def('get_project_spending', key, false, (x) => {
    const jobs = db.jobs(x.project)
    return { estimatedUSD: sum(jobs), unknown: jobs.filter((j) => j.estimate === null).length }
  })
  def('get_generation_status', job, false, (x) => db.jobs(x.project).find((j) => j.id === x.job) ?? null)
  def('list_generation_results', key, false, (x) => db.jobs(x.project))
  def('submit_generation', { ...key, input: jobInput }, true, async (x) => {
    if (x.input.model !== 'demo')
      throw Error('Paid and external jobs require desktop approval. Submit in Studio.')
    const [j] = queue.enqueue(x.project, x.input)
    await queue.tick(1, j.id)
    return db.jobs(x.project).find((v) => v.id === j.id)
  })
  def('cancel_generation', job, true, (x) =>
    db.atomic(() => {
      const j = db.jobs(x.project).find((j) => j.id === x.job)
      if (!j || j.state !== 'Queued') throw Error('Only queued jobs can be cancelled here')
      j.state = 'Cancelled'
      db.put(j)
      return j
    }),
  )
  def('get_timeline', key, false, (x) => {
    const { clips, tracks, beats } = db.read(x.project)
    return { clips, tracks, beats }
  })
  def('add_asset_to_timeline', { ...key, asset: uid, start: at }, true, (x) => {
    const p = db.read(x.project)
    insert(p, asset(x.project, x.asset), x.start)
    return db.save(p).clips.at(-1)
  })
  def('update_timeline', { ...key, revision: z.int().positive(), clips: z.array(clip) }, true, (x) => {
    const p = db.read(x.project)
    if (p.revision !== x.revision || p.tracks.some((t) => t.lock)) throw Error('Locked or stale project')
    p.clips = x.clips
    checkClips(p, db.assets(p.id))
    return db.save(p).revision
  })
  def('import_asset', { ...key, ...named }, true, async (x) => {
    const inbox = await realpath(join(root, 'Inbox')),
      src = await realpath(join(inbox, x.name))
    if (dirname(src) !== inbox) throw Error('Choose a file inside Inbox')
    const { wave, ...a } = await ingest(db, x.project, src)
    return a
  })
  for (const name of ['export_project', 'render_video'])
    def(name, key, true, async (x) => {
      const folder = join(root, 'Exports')
      await mkdir(folder, { recursive: true })
      const filename = id() + (name === 'render_video' ? '.mp4' : '.oframe'),
        path = join(folder, filename)
      if (name === 'render_video') await render(db, db.read(x.project), path, defaults)
      else await pack(db, x.project, path)
      return { filename }
    })
  def(
    'run_workflow',
    { ...key, index: z.int().nonnegative(), step: z.int().nonnegative(), asset: uid.optional() },
    true,
    (x) => {
      const p = db.read(x.project),
        step = p.workflows[x.index]?.steps[x.step],
        a = x.asset && asset(x.project, x.asset)
      if (step === 'Approval' || step === 'Render') return { requiresHuman: step }
      if (step === 'Storyboard') breakdown(p)
      else if (step === 'Analyze beats' && a && a.kind === 'audio') p.beats = detect(a.wave)
      else if (step === 'Insert' && a) insert(p, a, 0)
      else if (step === 'Assemble' && a && a.kind === 'audio')
        assemble(
          p,
          a,
          db.assets(p.id).filter((a) => a.kind !== 'audio'),
        )
      else throw Error('Check step and asset')
      checkClips(p, db.assets(p.id))
      db.save(p)
      db.log(p.id, 'Workflow step completed ' + step)
      return { step }
    },
  )
  def('get_workflow_status', key, false, (x) =>
    db.history(x.project).filter((r) => r.event.startsWith('Workflow')),
  )
  return actions
}
