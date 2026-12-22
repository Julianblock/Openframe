import { clone } from './voice.js'
import { join } from 'node:path'
import { id, jobInput, type Input, type Job } from '../core/schema.js'
import { type Store, active } from '../core/store.js'
import { ingest } from '../media/files.js'
import { adapter } from './adapter.js'
import { checkBudget, estimate, model, validate, type Provider } from './catalog.js'
import { ApiError } from './http.js'
export class Queue {
  running = new Map<string, AbortController>()
  next = new Map<string, number>()
  constructor(
    public db: Store,
    private secret: (p: Provider) => string,
    private art: string,
    private make = adapter,
    private worker = join(art, '..', 'workers', 'voice_worker.py'),
  ) {}
  configured(provider: Provider) {
    return !!this.secret(provider)
  }
  recover() {
    for (const j of this.db.jobs().filter(active)) {
      const linked = this.db.assets(j.project).find((a) => a.origin === j.id)
      if (linked) {
        j.state = 'Completed'
        j.asset = linked.id
      } else if (j.external) j.state = 'Submitted'
      else if (j.state !== 'Queued') j.state = 'Unknown'
      this.db.put(j)
    }
  }
  enqueue(project: string, input: Input, count = 1) {
    const r = jobInput.parse(input),
      m = model(r.model)
    if (!Number.isInteger(count) || count < 1 || count > 8) throw Error('Invalid variation count')
    validate(r, this.db.assets(project))
    if (!this.secret(m.provider)) throw Error('Configure ' + m.provider + ' first')
    return this.db.atomic(() => {
      const cost = estimate(r)
      checkBudget(this.db.read(project), this.db.jobs(project), cost, count)
      return Array.from({ length: count }, (_, i) => {
        const j: Job = {
          id: id(),
          project,
          input: { ...r, seed: r.seed === undefined ? undefined : (r.seed + i) % 2147483648 },
          created: Date.now(),
          state: 'Queued',
          tries: 0,
          priority: 0,
          estimate: cost,
        }
        this.db.put(j)
        return j
      })
    })
  }
  client(j: Job, signal: AbortSignal) {
    const m = model(j.input.model),
      key = this.secret(m.provider)
    if (!key) throw Error('No credential')
    return this.make(
      j,
      key,
      m.provider === 'Demo'
        ? [join(this.art, (j.created % 3) + '.png')]
        : j.input.refs.map((a) => this.db.path(j.project, a)),
      signal,
    )
  }
  async cancel(j: Job) {
    if (j.input.model === 'omnivoice' && j.state === 'Running' && this.running.has(j.id)) {
      this.running.get(j.id)!.abort()
      this.db.put({ ...j, state: 'Cancelled' })
      return
    }
    if (j.state === 'Queued' || (j.external && active(j) && j.state !== 'Processing')) {
      if (j.external) await this.client(j, AbortSignal.timeout(20000)).cancel()
      const latest = this.db.jobs(j.project).find((x) => x.id === j.id)
      if (!latest || !active(latest) || latest.state === 'Processing')
        throw Error('Result already processing')
      this.running.get(j.id)?.abort()
      this.db.put({ ...j, state: 'Cancelled' })
    } else throw Error('Cannot cancel at this stage')
  }
  async tick(limit = 1, only?: string) {
    const jobs = this.db
      .jobs()
      .reverse()
      .filter((j) => active(j) && (!only || only === j.id))
      .sort((a, b) => b.priority - a.priority)
    const busy = new Map<Provider, number>(),
      started = []
    for (const j of jobs) {
      const provider = model(j.input.model).provider
      const n = busy.get(provider) || 0
      if (n >= (provider === 'OmniVoice' ? 1 : limit)) continue
      busy.set(provider, n + 1)
      if (this.running.has(j.id) || (this.next.get(j.id) || 0) > Date.now()) continue
      started.push(this.step(j))
    }
    await Promise.all(started)
  }
  private async step(j: Job) {
    if (j.state === 'Queued') {
      const claimed = this.db.atomic(() => {
        const row = this.db.jobs(j.project).find((v) => v.id === j.id)
        if (row?.state !== 'Queued') return false
        this.db.put({ ...j, state: 'Uploading' })
        return true
      })
      if (!claimed) return
    } else if (!j.external) return
    const controller = new AbortController()
    this.running.set(j.id, controller)
    const save = (state: Job['state']) => {
      if (!controller.signal.aborted) {
        j.state = state
        this.db.put(j)
      }
    }
    try {
      const local = j.input.model === 'omnivoice'
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(local ? 900000 : model(j.input.model).provider === 'Gemini' ? 600000 : 180000),
      ])
      const client = this.client(j, signal)
      save(j.external || local ? 'Running' : 'Uploading')
      const result = local
        ? {
            data: await clone(
              this.db.root,
              this.worker,
              this.db.path(j.project, j.input.refs[0]),
              j.input,
              signal,
            ),
          }
        : await (j.external ? client.poll() : client.submit())
      if (controller.signal.aborted) return
      delete j.error
      if ('external' in result) {
        j.external = result.external
        save('Submitted')
      } else if ('pending' in result) {
        j.tries = 0
        this.next.set(j.id, Date.now() + (model(j.input.model).provider === 'Runway' ? 5000 : 3000))
        save('Running')
      } else if ('failed' in result) {
        j.error = 'Provider rejected or failed the job'
        save('Failed')
      } else {
        save('Processing')
        const m = model(j.input.model)
        const a = await ingest(
          this.db,
          j.project,
          result.data,
          local
            ? 'Synthetic voice · ' + j.input.prompt.slice(0, 38) + '.wav'
            : m.title + (m.provider === 'Demo' ? ' • simulated' : ''),
          j.id,
          undefined,
          undefined,
          m.output,
        )
        j.asset = a.id
        save('Completed')
      }
    } catch (e) {
      if (controller.signal.aborted) return
      if (j.input.model === 'omnivoice') {
        j.error = 'Local synthesis failed. Check the reference, engine files and free memory.'
        save('Failed')
        return
      }
      j.error = e instanceof ApiError ? e.message : 'Request, download or media processing failed'
      if (j.external && ++j.tries <= 5) {
        this.next.set(j.id, Date.now() + 2000 * 2 ** j.tries)
        save('Retrying')
      } else
        save(
          j.external
            ? 'Interrupted'
            : e instanceof ApiError && e.status < 500 && e.status !== 408
              ? 'Failed'
              : 'Unknown',
        )
    } finally {
      this.running.delete(j.id)
    }
  }
}
