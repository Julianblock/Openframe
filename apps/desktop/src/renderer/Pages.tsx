import { useState, useEffect } from 'react'
import { Plus, Star, FolderOpen, ArrowRight } from 'lucide-react'
import {
  api,
  type Asset,
  type Init,
  type Session,
  type Job,
  field,
  url,
  models,
  model,
  money,
  sum,
  providers,
  duration,
  Dialog,
  tc,
  detect,
  assemble,
  placement,
  id,
  breakdown,
  newShot,
  type Profile,
} from './shared.js'
import type { Options } from '../../../../packages/media/render.js'
import { preset } from './Inspector.js'
import { Wave } from './Timeline.js'
import { Creation } from './Creation.js'
export function Credentials({ init, refresh }: { init: Init; refresh: () => Promise<void> }) {
  return (
    <>
      <p>
        Choose a temporary file containing one API key. OpenFrame encrypts the key using your OS keyring.
        Remove the source file yourself. Vertex uses a short-lived OAuth token. For ComfyUI import a trusted
        API graph with {'{{prompt}}'} as its positive text.
      </p>
      {providers.map((provider) => (
        <div key={provider} className="card row spread">
          <b>{provider}</b>
          {provider === 'Demo' ? (
            <small>Demo mode</small>
          ) : provider === 'Local HTTP' ? (
            <small>127.0.0.1:8189 · Untested</small>
          ) : (
            <>
              <small>
                {init.configured.includes(provider)
                  ? 'Configured · Untested with live credentials'
                  : 'Not configured'}
              </small>
              <button
                type="button"
                className="outline"
                onClick={async () => {
                  await api('credential', { provider })
                  await refresh()
                }}
              >
                {provider === 'ComfyUI' ? 'Import graph' : 'Import key'}
              </button>
              {init.configured.includes(provider) && (
                <button
                  type="button"
                  onClick={async () => {
                    await api('credential', { provider, type: 'clear' })
                    await refresh()
                  }}
                >
                  Clear
                </button>
              )}
            </>
          )}
        </div>
      ))}
    </>
  )
}
function Preview({ a, s }: { a: Asset; s: Session }) {
  return a.kind === 'image' ? <img src={url(s.p, a)} alt={a.name} /> : <video src={url(s.p, a)} controls />
}
export function Page({ s, name, importMedia }: { s: Session; name: string; importMedia: () => void }) {
  const { p, snap, edit, init, refresh } = s,
    key = p.id
  const [q, F] = useState(''),
    [filter, X] = useState('All'),
    [compare, C] = useState<Asset[]>([]),
    [list, L] = useState(false)
  const match = (str: string) => str.toLowerCase().includes(q.toLowerCase())
  const choose = (a: Asset) =>
    C(compare.includes(a) ? compare.filter((x) => x !== a) : [...compare.slice(-1), a])
  const favorite = (k: string) => (
    <button
      type="button"
      title="Favorite"
      onClick={() =>
        edit((d) => {
          d.favorites = d.favorites.includes(k) ? d.favorites.filter((i) => i !== k) : [...d.favorites, k]
        })
      }
    >
      <Star fill={p.favorites.includes(k) ? 'currentColor' : 'none'} />
    </button>
  )
  const search = (filters: string[]) => (
    <div className="row">
      <input placeholder="Search…" {...field(q, F)} />
      <select aria-label="Filter" {...field(filter, X)}>
        {['All', ...filters].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </div>
  )
  const jobAction = async (j: Job, type: string) => {
    await api('job', { key, job: j.id, type })
    await refresh()
  }
  const view = (a: Asset) => (
    <button type="button" onClick={() => choose(a)}>
      {compare.includes(a) ? 'Hide' : 'Preview'}
    </button>
  )
  return (
    <div className="page">
      <h2>{name}</h2>
      {compare.length > 0 && (
        <div className="row compare">
          {compare.map((a) => (
            <div key={a.id}>
              <Preview a={a} s={s} />
              <div className="row spread">
                {a.name}
                {view(a)}
              </div>
            </div>
          ))}
        </div>
      )}
      {name === 'Asset Library' ? (
        <>
          <div className="row spread">
            {search(['video', 'image', 'audio', 'Favorites'])}
            <button type="button" className="outline" onClick={() => L(!list)}>
              {list ? 'Grid' : 'List'}
            </button>
            <button type="button" className="outline" onClick={importMedia}>
              Import footage
            </button>
          </div>
          <p>
            {snap.assets.length} assets ·{' '}
            {(snap.assets.reduce((n, a) => n + a.bytes, 0) / 1048576).toFixed(1)} MB of originals · Preview
            two to compare. Add at {tc(s.time)}.
          </p>
          <div className={list ? '' : 'grid'}>
            {snap.assets
              .filter(
                (a) =>
                  match(a.name + ' ' + (p.tags[a.id] || '')) &&
                  (filter === 'All' ||
                    filter === a.kind ||
                    (filter === 'Favorites' && p.favorites.includes(a.id))),
              )
              .map((a) => (
                <div data-asset={a.id} key={a.id} className={'card ' + (list ? 'row' : '')}>
                  <button type="button" className="thumb" onClick={() => choose(a)}>
                    {a.kind === 'audio' ? <Wave a={a} /> : <img src={url(p, a, 'thumb.jpg')} alt={a.name} />}
                  </button>
                  <div className="row spread">
                    <b>{a.name}</b>
                    {favorite(a.id)}
                  </div>
                  <small>
                    {a.missing ? 'Missing' : a.kind + ' · ' + (a.duration / 1000).toFixed(2) + ' s'}{' '}
                    {a.width ? a.width + ' × ' + a.height : ''}
                  </small>
                  <input
                    placeholder="Tags"
                    {...field(p.tags[a.id] || '', (v) =>
                      edit((d) => {
                        d.tags[a.id] = v
                      }),
                    )}
                  />
                  <div className="row">
                    <button type="button" className="outline" disabled={a.missing} onClick={() => s.add(a)}>
                      <Plus /> Add to timeline
                    </button>
                    {view(a)}
                    <button type="button" title="Reveal" onClick={() => api('reveal', { key, asset: a.id })}>
                      <FolderOpen />
                    </button>
                  </div>
                  {a.missing ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await api('relink', { key, asset: a.id })
                        await refresh()
                      }}
                    >
                      Relink original
                    </button>
                  ) : null}
                  <details>
                    <summary>Provenance</summary>
                    <button
                      type="button"
                      onClick={async () => {
                        await api('detach', { key, asset: a.id })
                        await refresh()
                      }}
                    >
                      Remove unused asset
                    </button>
                    <small>{a.hash}</small>
                    <pre>{JSON.stringify(snap.jobs.find((j) => j.asset === a.id) || a.origin, null, 2)}</pre>
                  </details>
                </div>
              ))}
          </div>
        </>
      ) : name === 'Generation Queue' ? (
        <>
          <p>New jobs require a fresh submission. Check unknown jobs with the provider before retrying.</p>
          {!snap.jobs.length && (
            <button type="button" className="primary" onClick={() => s.go('Studio')}>
              Compose a shot
            </button>
          )}
          {snap.jobs.map((j) => {
            const m = models.find((m) => m.id === j.input.model),
              a = snap.assets.find((a) => a.id === j.asset)
            return (
              <div key={j.id} className="card">
                <div className="row spread">
                  <b>
                    {m?.title || j.input.model} · {m?.provider === 'Demo' ? 'Simulated' : m?.provider}
                  </b>
                  <span>
                    {j.state} {j.review}
                  </span>
                  <code>Est. {money(j.estimate)}</code>
                </div>
                <p>{j.input.prompt}</p>
                <small>
                  {j.external || j.id} {j.error}
                </small>
                <div className="row">
                  {m && (
                    <button type="button" onClick={() => s.load(j.input)}>
                      Reuse settings
                    </button>
                  )}
                  {j.state === 'Queued' && (
                    <button type="button" onClick={() => jobAction(j, 'priority')}>
                      Prioritize
                    </button>
                  )}
                  {(j.state === 'Queued' ||
                    (m?.cancel && j.external && ['Submitted', 'Running', 'Retrying'].includes(j.state))) && (
                    <button type="button" onClick={() => jobAction(j, 'cancel')}>
                      Cancel
                    </button>
                  )}
                  {j.state === 'Interrupted' && j.external && (
                    <button type="button" onClick={() => jobAction(j, 'resume')}>
                      Resume polling
                    </button>
                  )}
                  {a && (
                    <>
                      {view(a)}
                      <button type="button" onClick={() => jobAction(j, 'Rejected')}>
                        Reject
                      </button>
                      <button type="button" onClick={() => jobAction(j, 'Accepted')}>
                        Accept
                      </button>
                      <button type="button" className="outline" onClick={() => s.add(a)}>
                        Add to timeline
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </>
      ) : name === 'Model Catalog' ? (
        <>
          {search(['image', 'video', 'audio', 'References', 'Favorites', 'Local'])}
          <p>
            Documentation reviewed Dec 21, 2026 · List prices are estimates. Cloud integrations require live
            validation.
          </p>
          <div className="grid">
            {models
              .filter(
                (m) =>
                  match(m.title + m.provider + m.mode) &&
                  (filter === 'All' ||
                    filter === m.output ||
                    (filter === 'Favorites' && p.favorites.includes(m.id)) ||
                    (filter === 'References' && m.refs.length) ||
                    (filter === 'Local' && ['Local HTTP', 'Demo', 'ComfyUI'].includes(m.provider))),
              )
              .map((m) => (
                <div className="card" key={m.id}>
                  <div className="row spread">
                    <b>{m.title}</b>
                    {favorite(m.id)}
                  </div>
                  <p>
                    {m.provider} · {m.mode}
                  </p>
                  <small>
                    {m.unit} {m.wan ? ' · 17–161 frames' : ''}
                  </small>
                  <p>
                    {m.refs.join(' + ') || 'Text'} → {m.output}
                  </p>
                  <small>
                    {init.configured.includes(m.provider)
                      ? m.provider === 'Demo'
                        ? 'Demo mode'
                        : 'Untested'
                      : 'Not configured'}
                  </small>
                  <small>{m.docs}</small>
                  <button type="button" className="outline" onClick={() => s.load(preset(m.id))}>
                    Use model <ArrowRight />
                  </button>
                </div>
              ))}
          </div>
        </>
      ) : name === 'Provider Integrations' ? (
        <Credentials init={init} refresh={refresh} />
      ) : name === 'Cost Analytics' ? (
        <Costs s={s} />
      ) : name === 'Settings' ? (
        <>
          <h3>Local diagnostics</h3>
          <p>
            OpenFrame {init.version} · {init.platform} · SQLite {init.health} · FFmpeg / FFprobe{' '}
            {init.binaries.join(' / ')}
          </p>
          <p>Available builds advertise {init.encoders.join(', ')}. Exports use software codecs.</p>
          <div className="row">
            <button
              type="button"
              className="outline"
              onClick={async () => {
                await api('folder')
                await refresh()
              }}
            >
              New media location
            </button>
            {init.library}
          </div>
          <label>
            Concurrent jobs per provider
            <select
              value={init.parallel}
              onChange={async (e) => {
                await api('parallel', { count: +e.target.value })
                await refresh()
              }}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="outline"
            onClick={() =>
              api('writeText', {
                key,
                type: 'json',
                text: JSON.stringify({
                  platform: init.platform,
                  version: init.version,
                  health: init.health,
                  binaries: init.binaries,
                  states: snap.jobs.map((j) => j.state),
                }),
              })
            }
          >
            Save redacted diagnostics
          </button>
          <h3>Local activity</h3>
          {snap.history.map((x, i) => (
            <p key={i}>
              {new Date(x.time).toLocaleString()} · {x.event}
            </p>
          ))}
        </>
      ) : (
        <Creation name={name} s={s} />
      )}
    </div>
  )
}
function Costs({ s }: { s: Session }) {
  const {
    p,
    edit,
    snap: { jobs },
  } = s
  const groups = [
    (j: Job) => models.find((m) => m.id === j.input.model)?.provider || 'Unknown',
    (j: Job) => j.input.model,
    (j: Job) => j.input.scene,
    (j: Job) => new Date(j.created).toISOString().slice(0, 7),
  ]
  return (
    <>
      <h2>
        {money(sum(jobs))} estimated · {jobs.filter((j) => j.estimate === null).length} unknown
      </h2>
      <p>
        USD reservations include failures, cancellations and rejected results. Estimates are not invoices.
        Blank limits disable checks.
      </p>
      <div className="row">
        {(['budget', 'jobLimit'] as const).map((k) => (
          <label key={k}>
            {k === 'budget' ? 'Project limit' : 'Per job limit'}
            <input
              type="number"
              min="0"
              step=".01"
              {...field(String(p[k] ?? ''), (v) =>
                edit((d) => {
                  d[k] = v === '' ? null : +v
                }),
              )}
            />
          </label>
        ))}
      </div>
      <div className="grid">
        {groups.map((fn, i) => (
          <div key={i} className="card">
            <h3>{['Provider', 'Model', 'Scene', 'Month'][i]}</h3>
            {Object.entries(Object.groupBy(jobs, fn)).map(([name, rows]) => (
              <p key={name}>
                {name} · {money(sum(rows!))}
              </p>
            ))}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="outline"
        onClick={() =>
          api('writeText', {
            key: p.id,
            type: 'csv',
            text:
              'id,created,model,state,estimate_USD,review\n' +
              jobs
                .map((j) =>
                  [
                    j.id,
                    j.created,
                    models.find((m) => m.id === j.input.model)?.id || 'unknown',
                    j.state,
                    j.estimate ?? 'unknown',
                    j.review,
                  ].join(','),
                )
                .join('\n'),
          })
        }
      >
        Export CSV ledger
      </button>
    </>
  )
}
export function Export({ s, close, flush }: { s: Session; close: () => void; flush: () => Promise<void> }) {
  const [o, O] = useState<Options>({
      height: 1080,
      fps: 24,
      format: 'mp4',
      codec: 'libx264',
      crf: 20,
      burn: true,
      from: 0,
      to: 0,
    }),
    [progress, P] = useState(-1),
    [error, E] = useState('')
  useEffect(() => window.studio.onProgress(P), [])
  const update = (v: Partial<Options>) => O({ ...o, ...v })
  async function run() {
    P(0)
    E('')
    try {
      await flush()
      const x = await api('render', { key: s.p.id, options: o })
      if (x) close()
    } catch (e) {
      E(String(e))
    } finally {
      P(-1)
    }
  }
  const total = (o.to || duration(s.p)) - o.from
  return (
    <Dialog title="Export timeline" close={progress >= 0 ? () => {} : close}>
      <p>
        {s.p.ratio} · {(total / 1000).toFixed(2)} seconds · Stereo 48 kHz
      </p>
      <div className="row">
        <label>
          Container
          <select
            {...field(o.format, (v) =>
              update({ format: v as Options['format'], codec: v === 'webm' ? 'libvpx-vp9' : 'libx264' }),
            )}
          >
            {['mp4', 'mov', 'webm', 'wav'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {o.format !== 'wav' && (
          <label>
            Codec
            <select {...field(o.codec, (v) => update({ codec: v as Options['codec'] }))}>
              {(o.format === 'webm' ? ['libvpx-vp9', 'libsvtav1'] : ['libx264', 'libx265']).map((x) => (
                <option disabled={!s.init.encoders.includes(x)} key={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {o.format !== 'wav' && (
        <>
          <div className="row">
            <label>
              Short edge
              <select
                value={o.height}
                onChange={(e) => update({ height: +e.target.value as Options['height'] })}
              >
                {[360, 720, 1080, 2160].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              FPS
              <select value={o.fps} onChange={(e) => update({ fps: +e.target.value as Options['fps'] })}>
                {[24, 25, 30, 60].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              CRF
              <input
                type="number"
                min="10"
                max="50"
                value={o.crf}
                onChange={(e) => update({ crf: +e.target.value })}
              />
            </label>
          </div>
          <label className="row">
            <input type="checkbox" checked={o.burn} onChange={(e) => update({ burn: e.target.checked })} />
            Burn captions and titles
          </label>
        </>
      )}
      <div className="row">
        <label>
          Start (ms)
          <input type="number" value={o.from} onChange={(e) => update({ from: +e.target.value })} />
        </label>
        <label>
          End (ms, 0 for all)
          <input type="number" value={o.to} onChange={(e) => update({ to: +e.target.value })} />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {progress >= 0 ? (
        <>
          <progress max={total} value={progress} />
          <button type="button" onClick={() => api('cancelRender')}>
            Cancel render
          </button>
        </>
      ) : (
        <button type="button" className="primary" onClick={run}>
          Choose file and render
        </button>
      )}
    </Dialog>
  )
}
