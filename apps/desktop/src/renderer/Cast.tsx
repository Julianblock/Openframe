import { useState, useRef, useEffect } from 'react'
import { Play, Pause, ImagePlus, AudioLines, ArrowRight } from 'lucide-react'
import {
  api,
  id,
  type Asset,
  type Project,
  type Init,
  type Provider,
  url,
  Dialog,
  model,
  estimate,
  money,
} from './shared.js'
import { KeyEditor } from './Connections.js'
import {
  blocker,
  cameras,
  assign,
  castInfo,
  remaining,
  moveCut,
  requestFor,
  type Performance,
} from '../../../../packages/core/cast.js'
import './cast.css'

const stamp = (n: number) =>
  Math.floor(n / 60000) +
  ':' +
  String(Math.floor(n / 1000) % 60).padStart(2, '0') +
  '.' +
  String(n % 1000).padStart(3, '0')
export function Cast({
  initial,
  init,
  refresh,
  close,
  open,
}: {
  initial: Project
  init: Init
  refresh: () => Promise<void>
  close: () => void
  open: (k: string) => Promise<void>
}) {
  const [p, set] = useState(initial),
    [assets, library] = useState<Asset[]>([]),
    [i, select] = useState(0),
    [error, warn] = useState(''),
    [busy, wait] = useState(''),
    [account, key] = useState<Provider>(),
    [rights, consent] = useState(false),
    [playing, play] = useState(false)
  const audio = useRef<HTMLAudioElement>(null),
    video = useRef<HTMLVideoElement>(null)
  const run = p.performance!,
    r = run.rows[i],
    { shot, actor } = castInfo(p, r)
  const asset = (k?: string) => assets.find((a) => a.id === k && !a.missing)
  const song = asset(run.song),
    visual = asset(shot.asset)
  const next = run.rows[i + 1]
  const camera = model(run.engine),
    sync = !!r.motion && r.sing && !r.synced
  const needSync = run.rows.some((x) => x.sing && !x.synced)
  const locked = !!r.motion || !!r.reuse
  const waiting = run.rows.findIndex((x) => x.sing && x.motion && !x.synced)
  const problem =
    blocker(p, assets) ||
    (!sync && waiting >= 0
      ? 'Review and sync shot ' + (waiting + 1) + ' before paying for another take.'
      : undefined)
  const keys: Provider[] = [
    ...(!run.rows.some((x) => !x.motion && !x.reuse) ? [] : [camera.provider]),
    ...(needSync ? ['Sync Labs' as const] : []),
  ]
  const missing = keys.filter((k) => !init.configured.includes(k))
  const cost = estimate(requestFor(p, r, sync))
  const actors = p.characters.filter((c) => asset(c.refs[0])?.kind === 'image')
  const clips = assets.filter(
    (a, j) =>
      a.kind === 'video' &&
      !a.missing &&
      a.duration >= r.length &&
      assets.findIndex((x) => x.hash === a.hash && !x.missing) === j &&
      !a.origin.startsWith('Segment of '),
  )
  useEffect(() => {
    api('snapshot', { key: initial.id })
      .then((x) => library(x.assets))
      .catch((e) => warn(String(e)))
  }, [initial.id])
  function stop() {
    audio.current?.pause()
    video.current?.pause()
    play(false)
  }
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      if (!audio.current || audio.current.ended || audio.current.currentTime * 1000 >= r.start + r.length) {
        audio.current?.pause()
        video.current?.pause()
        play(false)
      }
    }, 20)
    return () => clearInterval(timer)
  }, [r, playing])
  async function preview() {
    if (playing) return stop()
    try {
      audio.current!.currentTime = r.start / 1000
      const v = video.current
      if (v) {
        v.currentTime = 0
        await v.play()
      }
      await audio.current!.play()
      play(true)
    } catch {
      stop()
      warn('Wait for the preview to load, then play again.')
    }
  }
  async function task(label: string, fn: () => Promise<void>) {
    if (busy) return
    stop()
    wait(label)
    warn('')
    try {
      await fn()
    } catch (e) {
      warn(String(e).split('Error: ').at(-1) || 'Check this shot.')
    } finally {
      wait('')
    }
  }
  async function save(fn: (d: Project, plan: Performance) => void) {
    const d = structuredClone(p)
    fn(d, d.performance!)
    d.revision = await api('save', { key: p.id, project: d })
    set(d)
    consent(false)
  }
  const edit = (fn: Parameters<typeof save>[0]) => task('Saving', () => save(fn))
  function add(stem = false, files?: File[]) {
    void task('Importing', async () => {
      const ids = files
        ? await window.studio.drop(p.id, files)
        : await api('import', { key: p.id, type: stem ? 'voice' : 'photo' })
      if (!ids.length) return
      const media = (await api('snapshot', { key: p.id })).assets
      library(media)
      await save((d, plan) => {
        for (const aid of ids) {
          const a = media.find((x) => x.id === aid)!
          if (stem) {
            if (a.kind !== 'audio' || Math.abs(a.duration - song!.duration) > 42)
              throw Error('Use a vocals-only file with the same start and duration as the song.')
            plan.stem = aid
          } else {
            if (a.kind !== 'image') throw Error('Choose a clear JPG, PNG or WebP portrait for each avatar.')
            if (d.characters.some((c) => c.refs[0] === aid))
              throw Error('This image already has a performer.')
            d.characters.push({
              id: id(),
              name: a.name.replace(/\.[^.]+$/, '').slice(0, 80),
              description: '',
              refs: [aid],
              details: {},
            })
          }
        }
      })
    })
  }
  async function send() {
    await task(sync ? 'Syncing' : 'Animating', async () => {
      const d = await api('castRun', {
        key: p.id,
        asset: r.shot,
        from: p.revision,
        type: sync ? 'sync' : 'motion',
      })
      library((await api('snapshot', { key: p.id })).assets)
      set(d)
    })
  }
  const status = (x: typeof r) =>
    x.synced
      ? 'Lip sync ready'
      : x.reuse
        ? 'Cutaway'
        : x.motion
          ? x.sing
            ? 'Needs sync'
            : 'Motion ready'
          : castInfo(p, x).actor?.name || 'Choose avatar'
  return (
    <Dialog
      title="Cast & song"
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="castTop">
        <AudioLines />
        <strong>{song?.name || 'Loading recording…'}</strong>
        <span>
          {song && stamp(song.duration)} · {run.rows.length} shots · {p.beats.length} detected accents
        </span>
        <button type="button" className="primary" disabled={!!busy} onClick={() => open(p.id)}>
          Open in Studio <ArrowRight />
        </button>
      </div>
      <div className="castGrid" inert={!!busy}>
        <section className="castLeft">
          <h3>1 · Add your performers</h3>
          <label>
            How many performers?
            <select
              value={run.performers ?? ''}
              onChange={(e) => {
                const n = Number(e.target.value)
                void edit((_, plan) => {
                  plan.performers = n
                })
              }}
            >
              <option value="" disabled>
                Choose a count
              </option>
              {run.rows.map((row, n) => (
                <option key={row.shot} value={n + 1}>
                  {n + 1} {n === 0 ? 'performer' : 'performers'}
                </option>
              ))}
            </select>
          </label>
          <p>
            {run.performers && actors.length < run.performers
              ? 'Add photo ' + (actors.length + 1) + ' of ' + run.performers + '. '
              : ''}
            One clear face per image.
          </p>
          <button
            type="button"
            className="portraitDrop"
            onClick={() => add()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              add(false, Array.from(e.dataTransfer.files))
            }}
          >
            <ImagePlus />
            Add avatar or drop photos
          </button>
          {actors.map((c) => (
            <div key={c.id} className="performer">
              <img alt="" src={url(p, asset(c.refs[0])!)} />
              <input
                aria-label={'Name for ' + c.name}
                defaultValue={c.name}
                maxLength={80}
                onBlur={(e) => {
                  const name = e.currentTarget.value.trim()
                  if (name && name !== c.name)
                    void edit((d) => {
                      d.characters.find((x) => x.id === c.id)!.name = name
                    })
                  else e.currentTarget.value = c.name
                }}
              />
            </div>
          ))}
          {!!actors.length && (
            <button
              type="button"
              className="outline"
              onClick={() =>
                edit((d, plan) => {
                  let n = 0
                  for (const row of plan.rows)
                    if (!castInfo(d, row).actor && !row.reuse && !row.motion)
                      assign(d, row, assets, actors[n++ % actors.length].id)
                })
              }
            >
              Fill empty shots in order
            </button>
          )}
          <h3>2 · Choose a section</h3>
          <p>Listen first. Match each line to one performer.</p>
          <div className="castList">
            {run.rows.map((x, n) => (
              <button
                type="button"
                key={x.shot}
                aria-pressed={i === n}
                onClick={() => {
                  stop()
                  select(n)
                  warn('')
                }}
              >
                <b>{String(n + 1).padStart(2, '0')}</b>
                <time>{stamp(x.start)}</time>
                <span>{status(x)}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="castPreview" key={r.shot}>
          <h3>
            Shot {i + 1} · {shot.title}
          </h3>
          <div className="castFrame">
            {visual ? (
              visual.kind === 'image' ? (
                <img src={url(p, visual)} alt={actor?.name} />
              ) : (
                <video ref={video} key={visual.id} muted playsInline src={url(p, visual)} />
              )
            ) : (
              <span>Choose an avatar below</span>
            )}
          </div>
          {song && <audio ref={audio} src={url(p, song)} preload="auto" />}
          <button className="castListen" disabled={!song} type="button" onClick={preview}>
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : 'Play section'}{' '}
            <time>
              {stamp(r.start)} – {stamp(r.start + r.length)}
            </time>
          </button>
          {next && !locked && !next.motion && !next.reuse && (
            <details>
              <summary>Adjust where the next shot starts</summary>
              <label key={next.start}>
                Cut at (seconds from start)
                <input
                  type="number"
                  step="0.01"
                  min={Math.max(r.start + 1000, next.start + next.length - 8000) / 1000}
                  max={Math.min(r.start + 8000, next.start + next.length - 1000) / 1000}
                  defaultValue={next.start / 1000}
                  onBlur={(e) => {
                    const ms = Math.round(e.currentTarget.valueAsNumber * 1000)
                    e.currentTarget.value = String(next.start / 1000)
                    if (ms !== next.start) void edit((d) => moveCut(d, i, ms))
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                />
              </label>
            </details>
          )}
          <label>
            Who’s on screen?
            <select
              disabled={!!r.motion}
              value={r.reuse || actor?.id || ''}
              onChange={(e) => {
                const v = e.target.value
                void edit((d, plan) =>
                  assign(
                    d,
                    plan.rows[i],
                    assets,
                    actors.find((c) => c.id === v)?.id,
                    clips.find((c) => c.id === v)?.id,
                  ),
                )
              }}
            >
              <option value="">Choose avatar</option>
              {actors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              {!!clips.length && (
                <optgroup label="Reuse as a silent cutaway">
                  {clips.map((a, n) => (
                    <option key={a.id} value={a.id}>
                      {n + 1} · {a.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <label className="castCheck">
            <input
              type="checkbox"
              disabled={locked}
              checked={r.sing}
              onChange={() =>
                edit((_, plan) => {
                  plan.rows[i].sing = !r.sing
                })
              }
            />
            Lip sync this section
          </label>
          {!r.reuse && (
            <label>
              What happens in this shot?
              <textarea
                key={shot.id}
                disabled={locked}
                rows={4}
                maxLength={900}
                defaultValue={shot.prompt}
                onBlur={(e) => {
                  const prompt = e.currentTarget.value
                  if (prompt !== shot.prompt)
                    void edit((d, plan) => {
                      castInfo(d, plan.rows[i]).shot.prompt = prompt
                    })
                }}
              />
            </label>
          )}
          <p>
            {r.reuse
              ? 'Reusing footage from your library. This shot has no singing.'
              : r.synced
                ? 'Review the mouth movements against your original song.'
                : r.motion
                  ? 'Watch the take. Check that the face stays clear before syncing.'
                  : 'The image is a still preview. Motion and lip sync are separate approvals.'}
          </p>
        </section>
        <section className="castRight">
          <h3>3 · Review this shot</h3>
          <p>Each step runs once. Nothing uploads until you confirm.</p>
          <label>
            Image to video
            <select
              disabled={run.rows.some((x) => !!x.motion)}
              value={run.engine}
              onChange={(e) => {
                const engine = e.target.value as Performance['engine']
                void edit((_, plan) => {
                  plan.engine = engine
                })
              }}
            >
              {cameras.map((k) => (
                <option key={k} value={k}>
                  {model(k).title} · {model(k).provider}
                </option>
              ))}
            </select>
          </label>
          {needSync && (
            <>
              <h4>Lip sync · Sync Labs</h4>
              <p>
                We’ll send the matching section of {run.stem ? 'your vocal track' : 'the full mix'}. Isolated
                vocals can work better for singing. The final cut keeps your original song.
              </p>
              <button
                type="button"
                className="outline"
                disabled={run.rows.some((x) => !!x.synced)}
                onClick={() =>
                  run.stem
                    ? edit((_, plan) => {
                        plan.stem = undefined
                      })
                    : add(true)
                }
              >
                {run.stem ? 'Use full mix' : 'Add aligned vocals (optional)'}
              </button>
            </>
          )}
          <div className="castPrice">
            <span>Remaining estimate</span>
            <b>{money(remaining(p))}</b>
          </div>
          <p>All shots · USD · Actual charges may vary. Test one shot first.</p>
          {missing.map((k) => (
            <button type="button" key={k} className="outline" onClick={() => key(k)}>
              Set up {k}
            </button>
          ))}
          {!locked && actor && (
            <details>
              <summary>See the exact motion prompt</summary>
              <p>{requestFor(p, r, false).prompt}</p>
            </details>
          )}
          {problem && <p role="status">{problem}</p>}
          {!locked || sync ? (
            <>
              <label className="castCheck">
                <input type="checkbox" checked={rights} onChange={() => consent(!rights)} />I checked every
                performer and have permission to use these faces and recordings.
              </label>
              <button
                type="button"
                className="primary"
                disabled={!!problem || !rights || !!missing.length}
                onClick={send}
              >
                {sync ? 'Sync' : 'Animate'} shot {i + 1} · est. {money(cost)}
              </button>
            </>
          ) : (
            <strong>{status(r)}</strong>
          )}
        </section>
      </div>
      {error && (
        <p role="alert" className="castWarning">
          {error}
        </p>
      )}
      {busy && (
        <div className="castBusy" role="status">
          {busy}…{' '}
          {['Animating', 'Syncing'].includes(busy) && (
            <button type="button" onClick={() => api('stopMovie')}>
              Request cancellation
            </button>
          )}
        </div>
      )}
      {account && (
        <Dialog title={'Set up ' + account} close={() => key(undefined)}>
          <KeyEditor provider={account} init={init} refresh={refresh} />
          <button type="button" onClick={() => key(undefined)}>
            Back to cast
          </button>
        </Dialog>
      )}
    </Dialog>
  )
}
