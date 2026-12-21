import { Mark } from './Connections.js'
import { useState } from 'react'
import { Sparkles, Bookmark, Plus } from 'lucide-react'
import {
  api,
  type Session,
  type Input,
  type Clip,
  field,
  models,
  model,
  estimate,
  money,
  validate,
  url,
  route,
} from './shared.js'
export const preset = (key = 'demo', prompt = ''): Input => ({
  model: key,
  refs: [],
  prompt,
  consent: false,
  scene: '',
  ratio: model(key).ratio ? '16:9' : undefined,
})
export const camera = [
  'Extreme wide|Wide|Full|Medium|Medium close-up|Close-up|Extreme close-up',
  'Eye level|Low angle|High angle|Overhead|Dutch angle|Over the shoulder|Point of view',
  'Static|Pan|Tilt|Dolly in|Dolly out|Tracking shot|Truck left|Truck right|Orbit|Crane|Handheld|Drone|Push in|Pull back',
  'Wide angle|Standard|Telephoto|Anamorphic|Shallow depth of field|Deep focus|Documentary|Naturalistic|Western|Film noir|Music video|Handheld realism',
  'Golden hour|Blue hour|Overcast|Hard sunlight|Soft studio|Neon|Low key|High key|Moonlight|Practical lighting',
]
export function Inspector({ s, r, set }: { s: Session; r: Input; set: (v: Input) => void }) {
  const { p, edit, snap, selected, select } = s
  const c = p.clips.find((c) => selected.includes(c.id))

  const [count, C] = useState(1),
    [busy, B] = useState(false)
  const m = model(r.model),
    cost = estimate(r)
  const update = (a: Partial<Input>) => set({ ...r, ...a })
  const latest = snap.jobs[0],
    result = snap.assets.find((a) => a.id === latest?.asset)
  function chooseMode(mode: string) {
    const matches = models.filter((x) => x.mode === mode)
    const preferred = matches.find(
      (x) => s.init.configured.includes(x.provider) && x.provider !== 'Local HTTP',
    )
    const defaultKey = mode === 'Text to video' ? 'fal-ai/veo3.1/fast' : matches[0].id
    s.load(preset(preferred?.id || defaultKey, r.prompt))
  }
  async function submit() {
    if (!s.init.configured.includes(m.provider)) {
      s.openProviders(m.provider)
      return
    }
    validate(r, snap.assets)
    B(true)
    try {
      await api('generate', { key: p.id, input: { ...r, scene: p.scenes[s.scene]?.title || '' }, count })
      await s.refresh()
    } finally {
      B(false)
    }
  }
  return (
    <aside className="inspect">
      <header>
        <button type="button" className={!c ? 'active' : ''} onClick={() => select([])}>
          <Sparkles />
          Generate
        </button>
        {c ? (
          <b>Clip settings</b>
        ) : (
          <>
            <div className="grow" />
            <Mark name={m.provider} />
          </>
        )}
      </header>
      {c ? (
        <Properties c={c} s={s} />
      ) : (
        <>
          <div className="forms">
            <div>
              <b>Create</b>
              <span className="formatTabs">
                {[
                  ['Video', 'Text to video'],
                  ['Image', 'Text to image'],
                  ['Audio', 'Text to speech'],
                ].map(([name, mode]) => (
                  <button
                    type="button"
                    aria-pressed={m.mode === mode}
                    key={name}
                    onClick={() => chooseMode(mode)}
                  >
                    {name}
                  </button>
                ))}
              </span>
            </div>
            <label>
              Generation type
              <select {...field(m.mode, (mode) => chooseMode(mode))}>
                {[...new Set(models.map((x) => x.mode))].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Model
              <select {...field(r.model, (key) => set(preset(key, r.prompt)))}>
                {models
                  .filter((x) => x.mode === m.mode)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title} · {x.provider}
                    </option>
                  ))}
              </select>
            </label>
            {m.provider === 'Demo' ? (
              <button type="button" className="outline" onClick={() => s.openProviders()}>
                Connect an API key
              </button>
            ) : (
              <button
                type="button"
                className="connectionShortcut"
                onClick={() => s.openProviders(m.provider)}
              >
                <Mark name={m.provider} />
                {m.provider}
                <span>{s.init.configured.includes(m.provider) ? 'Manage →' : 'Add key →'}</span>
              </button>
            )}
            {m.videoRate && (
              <div className="row">
                <label>
                  Length
                  <select
                    aria-label="Video length"
                    value={r.seconds ?? 6}
                    onChange={(e) => update({ seconds: Number(e.target.value) as 4 | 6 | 8 })}
                  >
                    {[4, 6, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} seconds
                      </option>
                    ))}
                  </select>
                </label>
                {m.videoRate.audio !== undefined && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={!!r.soundtrack}
                      onChange={(e) => update({ soundtrack: e.target.checked })}
                    />
                    Sound
                  </label>
                )}
              </div>
            )}
            {m.provider === 'Demo' && (
              <small>Free practice image. Choose Video above to make a movie from your description.</small>
            )}
            {m.mode !== 'Lip sync' && (
              <>
                <label>
                  {m.voice ? 'Words to speak' : 'Describe your shot'}
                  <textarea
                    rows={4}
                    placeholder="Describe your shot…"
                    {...field(r.prompt, (prompt) => update({ prompt }))}
                  />
                </label>
                <div className="row">
                  <button type="button" className="outline" onClick={() => edit((d) => d.prompts.push(r))}>
                    <Bookmark /> Save preset
                  </button>
                  <select
                    aria-label="Load prompt"
                    value=""
                    onChange={(e) =>
                      s.load([...p.prompts, ...snap.jobs.map((j) => j.input)][+e.target.value])
                    }
                  >
                    <option disabled value="">
                      History
                    </option>
                    {[...p.prompts, ...snap.jobs.map((j) => j.input)].map((a, i) => (
                      <option key={i} value={i}>
                        {a.prompt.slice(0, 36) || a.model}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            {models.filter((x) => x.mode === m.mode).length > 1 && (
              <details>
                <summary>Help me choose a model</summary>
                {(['cost', 'favorite', 'local'] as const).map((policy, i) => {
                  const best = route(m.mode, policy, s.init.configured, p, snap.jobs, r)
                  return (
                    <button
                      key={policy}
                      type="button"
                      disabled={!best}
                      onClick={() => best && set({ ...r, model: best.model.id })}
                    >
                      {['Lowest estimate', 'Favorite', 'Local only'][i]} ·{' '}
                      {best ? best.model.provider + ' ' + money(best.estimate) : 'No match'}
                    </button>
                  )
                })}
                <small>
                  Matches configured models, active controls and limits. Clear aspect constraints for local
                  models.
                </small>
                {m.ratio && (
                  <button type="button" onClick={() => update({ ratio: undefined })}>
                    Clear ratio constraint
                  </button>
                )}
              </details>
            )}
            {m.voice && (
              <label>
                Authorized voice ID
                <input {...field(r.voice || '', (voice) => update({ voice }))} />
              </label>
            )}
            {m.cloudProject && (
              <label>
                Google project ID
                <input {...field(r.projectCode || '', (projectCode) => update({ projectCode }))} />
              </label>
            )}
            {m.refs.map((kind, i) => {
              const a = snap.assets.find((a) => a.id === r.refs[i])
              return (
                <div key={i}>
                  <label>
                    Source {kind} {i + 1}
                    <select
                      {...field(r.refs[i] || '', (id) => {
                        const refs = [...r.refs]
                        refs[i] = id
                        update({ refs, consent: false })
                      })}
                    >
                      <option value="">Select media</option>
                      {snap.assets
                        .filter((a) => a.kind === kind)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  {a &&
                    (kind === 'image' ? (
                      <img width="100" src={url(p, a)} alt={a.name} />
                    ) : (
                      <Segment
                        key={a.id}
                        s={s}
                        aid={a.id}
                        onDone={(id) => {
                          const refs = [...r.refs]
                          refs[i] = id
                          update({ refs, consent: false })
                        }}
                      />
                    ))}
                </div>
              )
            })}
            {!!m.refs.length && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={r.consent}
                  onChange={(e) => update({ consent: e.target.checked })}
                />
                I have consent to send these files and use the likeness and voice.
              </label>
            )}
            {m.mode === 'Video to video' && (
              <small>Use a 2–10 s MP4 under 18 MB. Output uses the first two seconds.</small>
            )}
            {m.mode === 'Lip sync' && (
              <small>
                Prepare matching MP4 and WAV segments below 100 MB. Use one clearly visible face. Singing and
                duration mismatches can affect quality. Sync stores uploaded assets.
              </small>
            )}
            {m.wan && (
              <>
                <label>
                  Negative prompt
                  <input {...field(r.negative || '', (negative) => update({ negative }))} />
                </label>
                <div className="row">
                  <label>
                    Frames at 16 fps
                    <input
                      type="number"
                      min={17}
                      max={161}
                      value={r.frames ?? 81}
                      onChange={(e) => update({ frames: +e.target.value })}
                    />
                  </label>
                  <label>
                    Resolution
                    <select
                      value={r.resolution ?? '720p'}
                      onChange={(e) => update({ resolution: e.target.value as Input['resolution'] })}
                    >
                      {['480p', '580p', '720p'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            <div className="row">
              {m.ratio && (
                <label>
                  Aspect
                  <select {...field(r.ratio || '', (ratio) => update({ ratio: ratio || undefined }))}>
                    <option value={''}>Default</option>
                    {(m.videoRate ? ['16:9', '9:16'] : ['16:9', '9:16', '1:1']).map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              )}
              {m.seed && (
                <label>
                  Seed
                  <input
                    type="number"
                    placeholder="Random"
                    value={r.seed ?? ''}
                    onChange={(e) => update({ seed: e.target.value ? +e.target.value : undefined })}
                  />
                </label>
              )}
              <label>
                Variations
                <input type="number" min={1} max={8} value={count} onChange={(e) => C(+e.target.value)} />
              </label>
            </div>
            {!m.voice && m.mode !== 'Lip sync' && (
              <details>
                <summary>Cinematography · prompt hints</summary>
                {camera.map((line, i) => (
                  <select
                    key={line}
                    aria-label="Add prompt hint"
                    value=""
                    onChange={(e) =>
                      update({ prompt: [r.prompt, e.target.value].filter(Boolean).join(', ') })
                    }
                  >
                    <option value="" disabled>
                      {['Size', 'Angle', 'Movement', 'Lens & look', 'Lighting'][i]}
                    </option>
                    {line.split('|').map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                ))}
              </details>
            )}
            {latest && (
              <div className="box">
                <button type="button" onClick={() => s.go('Generation Queue')}>
                  Latest · {latest.state} →
                </button>
                {result && (
                  <button type="button" onClick={() => s.add(result)}>
                    <Plus /> Add result
                  </button>
                )}
                {latest.error && <p>{latest.error}</p>}
              </div>
            )}
          </div>
          <footer>
            <small>{m.unit} · Dec 21, 2026</small>
            <div className="row spread">
              <b>Estimate · {count}×</b>
              <b>{money(cost === null ? null : cost * count)}</b>
            </div>
            <button type="button" className="primary" disabled={busy} onClick={submit}>
              <Sparkles />
              {s.init.configured.includes(m.provider)
                ? m.provider === 'Demo'
                  ? 'Generate demo'
                  : 'Generate'
                : 'Configure ' + m.provider}
            </button>
          </footer>
        </>
      )}
    </aside>
  )
}
function Segment({ s, aid, onDone }: { s: Session; aid: string; onDone: (id: string) => void }) {
  const a = s.snap.assets.find((a) => a.id === aid)!
  const [from, F] = useState(0),
    [length, L] = useState(Math.min(5, a.duration / 1000))
  return (
    <>
      <video style={{ maxHeight: 130, width: '100%' }} src={url(s.p, a)} controls />
      <div className="row">
        <label>
          Start (s)
          <input type="number" value={from} onChange={(e) => F(+e.target.value)} />
        </label>
        <label>
          Length (s)
          <input type="number" value={length} onChange={(e) => L(+e.target.value)} />
        </label>
      </div>
      <button
        type="button"
        className="outline"
        onClick={async () => {
          const x = await api('segment', { key: s.p.id, asset: aid, from, length })
          await s.refresh()
          onDone(x.id)
        }}
      >
        Use trimmed {a.kind === 'audio' ? 'WAV' : '25 fps MP4'}
      </button>
    </>
  )
}
export function Properties({ c, s }: { c: Clip; s: Session }) {
  const a = s.snap.assets.find((x) => x.id === c.asset)
  const update = (v: Partial<Clip>) =>
    s.edit((d) => {
      Object.assign(d.clips.find((x) => x.id === c.id)!, v)
    })
  return (
    <fieldset disabled={s.p.tracks.find((t) => t.id === c.track)?.lock} className="forms">
      <h3>{a?.name || 'Text overlay'}</h3>
      {c.text !== undefined && (
        <label>
          Caption
          <textarea {...field(c.text, (text) => update({ text }))} />
        </label>
      )}
      <label>
        Track
        <select {...field(c.track, (track) => update({ track }))}>
          {s.p.tracks
            .filter((t) => !t.lock && t.kind === s.p.tracks.find((x) => x.id === c.track)?.kind)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
      </label>
      {(['start', 'length', 'offset', 'rate', 'volume', 'fadeIn', 'fadeOut', 'size'] as const).map(
        (key, i) =>
          ((i === 7 && !c.asset) ||
            (i !== 7 && (i !== 4 || a?.audio) && (![2, 3].includes(i) || (a && a.kind !== 'image')))) && (
            <label key={key}>
              {
                [
                  'Position (ms)',
                  'Duration (ms)',
                  'Source in (ms)',
                  'Playback speed',
                  'Volume',
                  'Fade in (ms)',
                  'Fade out (ms)',
                  'Font size',
                ][i]
              }
              <input
                type="number"
                step={i === 3 || i === 4 ? 0.1 : 1}
                defaultValue={c[key]}
                key={c.id + c[key]}
                onBlur={(e) => {
                  const n = +e.target.value
                  if (n !== c[key])
                    update(
                      key === 'rate'
                        ? { rate: n, length: Math.round((c.length * c.rate) / n) }
                        : { [key]: n },
                    )
                }}
              />
            </label>
          ),
      )}
      <button type="button" className="outline" onClick={() => s.select([])}>
        Done
      </button>
    </fieldset>
  )
}
