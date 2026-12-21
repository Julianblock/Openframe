import { useState } from 'react'
import {
  ImagePlus,
  Film,
  Speech,
  Blend,
  SlidersHorizontal,
  Plus,
  Sparkles,
  Play,
  ArrowRight,
  WandSparkles,
  Check,
} from 'lucide-react'
import {
  api,
  type Session,
  type Clip,
  type Input,
  type Asset,
  type Tool,
  field,
  estimate,
  model,
  models,
  validate,
  url,
  cuts,
  sequence,
  transition,
  joinStyle,
  end,
} from './shared.js'
import { Inspector, Properties, preset } from './Inspector.js'
import { Performance } from './Performance.js'
import { Mark } from './Connections.js'

const options = models.filter((m) => m.mode === 'Image to video' && m.videoRate)
const hints = [
  [
    'Gentle',
    'The camera slowly moves closer. The subject moves naturally in a light breeze. Keep the scene and lighting consistent.',
  ],
  [
    'Portrait',
    'The subject blinks, turns slightly toward the camera and smiles. Keep their face and clothing consistent.',
  ],
  [
    'Landscape',
    'Clouds drift slowly overhead and a breeze ripples through the foreground as the camera glides forward.',
  ],
  [
    'Orbit',
    'The camera curves smoothly around the subject, revealing more of the background. Keep the subject in focus.',
  ],
]
type Draft = {
  prompt: string
  model: string
  seconds: 4 | 6 | 8
  audio: boolean
  move: string
  local: boolean
  consent: boolean
  job?: string
  result?: string
  busy?: boolean
  error?: string
}
const tabs = [
  ['Shot', Film],
  ['Lip sync', Speech],
  ['Transition', Blend],
  ['Edit', SlidersHorizontal],
  ['Generate', Sparkles],
] as const
export function Desk({ s, r, set }: { s: Session; r: Input; set: (r: Input) => void }) {
  const [drafts, update] = useState<Record<string, Draft>>({})
  const c = s.p.clips.find((c) => c.id === s.selected[0])
  const a = s.snap.assets.find((a) => a.id === c?.asset)
  const video = a?.kind === 'video'
  const draftKey = c?.id + '-' + a?.id
  const previous =
    c &&
    a &&
    s.snap.jobs.find(
      (j) =>
        j.input.timelineClip === c.id &&
        j.input.refs[0] === a.id &&
        options.some((m) => m.id === j.input.model),
    )
  const d = drafts[draftKey] ?? {
    prompt: previous?.input.prompt || '',
    job: previous?.id,
    model:
      previous?.input.model || (options.find((m) => s.init.configured.includes(m.provider)) || options[0]).id,
    seconds: previous?.input.seconds ?? 4,
    audio: previous?.input.soundtrack ?? false,
    move: 'Zoom in',
    local: s.lesson >= 0,
    consent: false,
  }
  const patch = (v: Partial<Draft>) =>
    update((old) => ({ ...old, [draftKey]: { ...(old[draftKey] || d), ...v } }))
  const label = s.tool === 'Shot' ? 'Photo to video' : s.tool
  return (
    <aside className="inspect desk">
      <fieldset className="toolTabs" aria-label="Shot tools">
        {tabs.map(([title, Icon]) => (
          <button type="button" key={title} aria-pressed={title === s.tool} onClick={() => s.tools(title)}>
            <Icon />
            {title === 'Generate' ? 'More' : title}
          </button>
        ))}
      </fieldset>
      {s.tool === 'Generate' ? (
        <Inspector s={{ ...s, selected: [] }} r={r} set={set} />
      ) : s.tool === 'Transition' ? (
        <Transitions s={s} c={c} />
      ) : s.tool === 'Edit' && c ? (
        <Properties c={c} s={s} />
      ) : s.tool === 'Lip sync' && video && c ? (
        <Performance
          key={draftKey + s.dub}
          inline={c}
          s={s}
          voice={false}
          r={{
            ...preset('sync-3'),
            refs: [a.id, s.dub || ''],
            videoIn: c.offset / 1000,
            sampleLength: c.length / 1000,
          }}
          importMedia={() => s.bring('voice')}
        />
      ) : s.tool === 'Shot' && a?.kind === 'image' && c ? (
        <Animate key={draftKey} s={s} c={c} a={a} d={d} patch={patch} />
      ) : (
        <div className="forms guidance">
          {s.tool === 'Shot' && video && c ? (
            <>
              <h3>{a.name}</h3>
              <p>Pick what should happen next.</p>
              <button type="button" className="primary" onClick={() => s.bring('photo')}>
                <ImagePlus />
                Add next photo
              </button>
              <button type="button" className="outline" onClick={() => s.tools('Lip sync')}>
                <Speech />
                Lip sync this shot
              </button>
              <button type="button" className="outline" onClick={() => s.tools('Transition')}>
                <Blend />
                Transition between shots
              </button>
              <button type="button" onClick={() => s.tools('Edit')}>
                Trim, volume & speed
              </button>
              <button
                type="button"
                onClick={() => s.load({ ...preset('fal-ai/wan/v2.7/edit-video'), refs: [a.id] })}
              >
                Restyle this video with AI
              </button>
            </>
          ) : s.tool === 'Shot' ? (
            <>
              <h3>Photo to video</h3>
              <p>Drop a picture on the preview. It will appear as a four-second shot below.</p>
              <button type="button" className="primary" onClick={() => s.bring('photo')}>
                <ImagePlus />
                Choose a photo
              </button>
              <button type="button" className="sample" onClick={() => s.bring('sample')}>
                <span>Try a sample photo</span>
                <ArrowRight />
              </button>
              <p>
                Describe what should move with AI, or pan and zoom for free. Your original stays untouched.
              </p>
              <button type="button" className="outline" onClick={() => s.load(preset('fal-ai/veo3.1/fast'))}>
                Make a video from words
              </button>
              <button type="button" className="outline" onClick={() => s.load(preset('fal-ai/flux/schnell'))}>
                Create an image
              </button>
            </>
          ) : (
            <>
              <h3>{label}</h3>
              <p>
                {s.tool === 'Lip sync'
                  ? 'Select a video with a visible face, then add the voice you want it to match. A still photo needs motion first.'
                  : 'Select a clip below to change its length, volume or speed.'}
              </p>
              {a?.kind === 'image' && (
                <button type="button" onClick={() => s.tools('Shot')}>
                  Animate this photo
                </button>
              )}
              {s.p.clips.map((x) => {
                const v = s.snap.assets.find((z) => z.id === x.asset)
                return v?.kind === 'video' ? (
                  <button key={x.id} type="button" className="outline" onClick={() => s.tools(s.tool, x)}>
                    {v.name}
                  </button>
                ) : null
              })}
              <button type="button" className="primary" onClick={() => s.bring()}>
                <Plus />
                Add footage
              </button>
            </>
          )}
        </div>
      )}
    </aside>
  )
}

function Animate({
  s,
  c,
  a,
  d,
  patch,
}: {
  s: Session
  c: Clip
  a: Asset
  d: Draft
  patch: (v: Partial<Draft>) => void
}) {
  const m = model(d.model),
    ready = s.init.configured.includes(m.provider)
  const ratio = s.p.ratio === '1:1' ? '16:9' : s.p.ratio
  const request: Input = {
    ...preset(m.id, d.prompt.trim()),
    ratio,
    refs: [a.id],
    timelineClip: c.id,
    consent: d.consent,
    seconds: d.seconds,
    soundtrack: m.videoRate?.audio === undefined ? undefined : d.audio,
    scene: s.p.scenes[s.scene]?.title || '',
  }
  const job = s.snap.jobs.find((j) => j.id === d.job)
  const result = s.snap.assets.find((x) => x.id === (d.result || job?.asset))
  const waiting =
    d.job && (!job || !['Failed', 'Cancelled', 'Interrupted', 'Unknown', 'Completed'].includes(job.state))
  const locked = s.p.tracks.find((t) => t.id === c.track)?.lock
  async function run() {
    if (d.busy || waiting) return
    s.stop()
    if (!d.local && !ready) {
      s.openProviders(m.provider)
      return
    }
    patch({ busy: true, error: undefined })
    try {
      if (d.local) {
        const item = await api('motion', {
          key: s.p.id,
          asset: a.id,
          name: d.move,
          length: d.seconds,
          type: s.p.ratio,
        })
        patch({ result: item.id, job: undefined })
        if (s.lesson === 0) s.step(1)
      } else {
        validate(request, s.snap.assets)
        const rows = await api('generate', { key: s.p.id, input: request })
        if (!rows) return
        patch({ job: rows[0].id, consent: false, result: undefined })
      }
      await s.refresh()
    } catch (e) {
      patch({ error: String(e).replace(/.*Error: /, '') })
    } finally {
      patch({ busy: false })
    }
  }
  const cost = '$' + estimate(request)!.toFixed(2)
  return (
    <>
      <div className="forms maker">
        <div className="sourceLine">
          <img src={url(s.p, a)} alt="" />
          <div>
            <b>Photo to video</b>
            <small>{a.name}</small>
          </div>
        </div>
        <div className="switches">
          <button
            type="button"
            aria-pressed={!d.local}
            onClick={() => {
              patch({ local: false })
              if (s.lesson >= 0) s.step(-1)
            }}
          >
            <WandSparkles />
            AI motion
          </button>
          <button type="button" aria-pressed={d.local} onClick={() => patch({ local: true })}>
            Pan & zoom · Free
          </button>
        </div>
        {d.local ? (
          <>
            <label>
              Camera move
              <select {...field(d.move, (move) => patch({ move }))}>
                {['Zoom in', 'Zoom out', 'Pan left', 'Pan right'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <p>
              Moves the camera over a still photo. Works offline. The edges are cropped to fill the frame.
            </p>
          </>
        ) : (
          <>
            <label>
              What should happen in this shot?
              <textarea
                rows={3}
                maxLength={1000}
                placeholder="The clouds roll in as the camera glides closer…"
                {...field(d.prompt, (prompt) => patch({ prompt }))}
              />
            </label>
            <div className="ideas">
              {hints.map(([title, prompt]) => (
                <button type="button" key={title} title={prompt} onClick={() => patch({ prompt })}>
                  {title}
                </button>
              ))}
            </div>
            <label>
              Make it with
              <select {...field(d.model, (model) => patch({ model, consent: false, audio: false }))}>
                {options.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} · {x.provider} {s.init.configured.includes(x.provider) ? '✓' : ''}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="row">
          <label>
            Length
            <select
              aria-label="Shot length"
              value={d.seconds}
              onChange={(e) => patch({ seconds: +e.target.value as Draft['seconds'] })}
            >
              {[4, 6, 8].map((t) => (
                <option key={t} value={t}>
                  {t} seconds
                </option>
              ))}
            </select>
          </label>
          {!d.local && m.videoRate?.audio !== undefined && (
            <label className="row">
              <input type="checkbox" checked={d.audio} onChange={(e) => patch({ audio: e.target.checked })} />
              Add sound
            </label>
          )}
        </div>
        {!d.local && (
          <>
            <small>
              {m.unit} · {ratio} · Edges may be cropped.
            </small>
            {!ready ? (
              <small>
                Connect a {m.provider} account to animate the subject. You can check the price before paying.
              </small>
            ) : (
              <label className="row">
                <input
                  type="checkbox"
                  checked={d.consent}
                  onChange={(e) => patch({ consent: e.target.checked })}
                />
                I have permission to send this photo and description to {m.provider} and animate anyone
                pictured.
              </label>
            )}
          </>
        )}
      </div>
      <footer>
        {d.error && <small role="alert">{d.error}</small>}
        {result ? (
          <div className="resultBar">
            <video key={result.id} src={url(s.p, result)} controls aria-label="Take preview" />
            <small>
              {d.result ? 'Local camera move' : job && model(job.input.model).title} ·{' '}
              {result.duration / 1000}s · Original kept in Project media
            </small>
            <div className="row">
              <button
                type="button"
                className="primary"
                disabled={locked}
                onClick={() => {
                  s.append([result], c.id)
                  if (s.lesson === 1) {
                    s.step(2)
                    s.tools('Transition')
                  }
                }}
              >
                <Check />
                Replace shot
              </button>
              <button type="button" className="outline" onClick={() => s.append([result])}>
                Add to end
              </button>
              <button
                type="button"
                title="Keep in media and try again"
                onClick={() => {
                  patch({ result: undefined, job: undefined })
                  if (s.lesson === 1) s.step(0)
                }}
              >
                ×
              </button>
            </div>
          </div>
        ) : waiting ? (
          <div role="status">
            {job?.state || 'Queued'} · {job && model(job.input.model).title}{' '}
            <button type="button" onClick={() => s.go('Generation Queue')}>
              View queue
            </button>
          </div>
        ) : (
          <>
            {job && (
              <small role="alert">
                {job.state} · {job.error || 'See Queue for details.'}
                {['Unknown', 'Interrupted'].includes(job.state) &&
                  ' Check the provider before submitting again to avoid duplicate charges.'}
              </small>
            )}
            {!d.local && (
              <div className="row spread">
                <span className="row">
                  <Mark name={m.provider} />
                  {m.provider}
                </span>
                <b>Est. {cost} USD</b>
              </div>
            )}
            <button
              type="button"
              className="primary"
              disabled={d.busy || (!d.local && ready && (!d.consent || !request.prompt))}
              onClick={run}
            >
              {d.busy
                ? 'Preparing…'
                : d.local
                  ? 'Make free clip'
                  : ready
                    ? 'Review & generate'
                    : 'Connect ' + m.provider}
              <ArrowRight />
            </button>
          </>
        )}
      </footer>
    </>
  )
}
function Transitions({ s, c }: { s: Session; c?: Clip }) {
  const [ms, M] = useState(500)
  const joins = s.p.tracks
    .filter((t) => t.kind === 'video' && !t.lock)
    .flatMap((t) => {
      const list = sequence(s.p, t.id)
      return list.slice(0, -1).flatMap((a, i) => (joinStyle(a, list[i + 1]) ? [{ a, b: list[i + 1] }] : []))
    })
  const pair = joins.find((j) => j.a.id === c?.id) || joins.find((j) => j.b.id === c?.id) || joins[0]
  const shot = (x: Clip) => s.snap.assets.find((v) => v.id === x.asset)
  return (
    <div className="forms guidance">
      <h3>Between shots</h3>
      {pair ? (
        <>
          <label>
            Where?
            <select
              value={pair.a.id}
              onChange={(e) => s.tools('Transition', joins.find((j) => j.a.id === e.target.value)?.a)}
            >
              {joins.map(({ a, b }, i) => (
                <option key={a.id} value={a.id}>
                  {i + 1}. {shot(a)?.name} → {shot(b)?.name}
                </option>
              ))}
            </select>
          </label>
          <div className="pair">
            {[pair.a, pair.b].map(
              (x) => shot(x) && <img key={x.id} src={url(s.p, shot(x)!, 'thumb.jpg')} alt={shot(x)!.name} />,
            )}
          </div>
          <label>
            Transition length
            <select value={ms} onChange={(e) => M(+e.target.value)}>
              {[250, 500, 1000, 2000].map((t) => (
                <option key={t} value={t}>
                  {t / 1000} seconds
                </option>
              ))}
            </select>
          </label>
          {cuts.map((style) => (
            <button
              key={style}
              type="button"
              className="outline"
              data-coach={s.lesson === 2 && style === 'Dissolve'}
              aria-pressed={style === joinStyle(pair.a, pair.b)}
              onClick={() => {
                if (s.edit((p) => transition(p, pair.a.id, style, ms))) {
                  s.playFrom(Math.max(0, end(pair.a) - ms - 800))
                  if (s.lesson === 2) s.step(3)
                }
              }}
            >
              {style}
              {style === joinStyle(pair.a, pair.b) && <Check />}
            </button>
          ))}
          <small>
            Choose an effect to apply and play it. Dissolve overlaps the pictures and moves following shots
            earlier on this row. Cut removes the effect.
          </small>
          <button type="button" onClick={() => s.playFrom(Math.max(0, end(pair.a) - ms - 800))}>
            <Play />
            Replay transition
          </button>
        </>
      ) : (
        <p>
          Add two shots side by side on the same unlocked picture row. Then choose how one changes into the
          next.
        </p>
      )}
      <button type="button" className="outline" onClick={() => s.bring()}>
        <Plus />
        Add another shot
      </button>
    </div>
  )
}
