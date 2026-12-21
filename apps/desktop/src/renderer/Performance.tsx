import { createPortal } from 'react-dom'
import { useState, useRef, useEffect } from 'react'
import { Plus, Play, Pause, RotateCcw, ArrowRight } from 'lucide-react'
import {
  api,
  type Asset,
  type Clip,
  type Session,
  type Input,
  models,
  model,
  field,
  url,
  money,
  validate,
  voiceOver,
} from './shared.js'
import { Wave } from './Timeline.js'
import { Mark } from './Connections.js'

export function Performance({
  s,
  voice,
  r,
  importMedia,
  inline,
}: {
  s: Session
  voice: boolean
  r: Input
  inline?: Clip
  importMedia: () => void
}) {
  const { assets, jobs } = s.snap
  const [monitor, setMonitor] = useState<HTMLElement | null>(null)
  const [audition, showAudition] = useState(false)
  useEffect(() => {
    if (inline) setMonitor(document.getElementById('timingPreview'))
  }, [inline?.id])
  const sounds = assets.filter((a) => a.kind === 'audio' && !a.missing),
    videos = assets.filter((a) => a.kind === 'video' && !a.missing)
  const returning = model(r.model).mode === (voice ? 'Voice cloning' : 'Lip sync')
  const [sound, A] = useState(returning ? r.refs[voice ? 0 : 1] : ''),
    [film, V] = useState(returning ? r.refs[0] : '')
  const a = sounds.find((x) => x.id === sound) || (inline ? undefined : sounds[0]),
    v = videos.find((x) => x.id === film) || videos[0]
  const [which, W] = useState(voice ? 'omnivoice' : returning ? r.model : 'sync-3'),
    m = model(which)
  const [start, S] = useState(voice && returning ? r.audioIn || 0 : 0),
    [offset, O] = useState(inline ? r.videoIn || 0 : 0),
    [length, L] = useState(returning ? r.sampleLength || 5 : 5)
  const [transcript, R] = useState(voice && returning ? r.transcript || '' : ''),
    [text, T] = useState(voice && returning ? r.prompt : ''),
    [target, D] = useState(returning && r.targetSeconds ? String(r.targetSeconds) : ''),
    [steps, Q] = useState<16 | 32 | 48>(returning ? r.steps || 32 : 32)
  const [consent, C] = useState(false),
    [nc, N] = useState(false),
    [occlusion, K] = useState(returning ? (r.occlusion ?? true) : true),
    [busy, B] = useState(''),
    [at, P] = useState(0),
    [playing, H] = useState(false)
  const [note, E] = useState(''),
    [submitted, J] = useState('')
  const soundRef = useRef<HTMLAudioElement>(null),
    videoRef = useRef<HTMLVideoElement>(null)
  const max = Math.max(
    0,
    Math.min(
      voice ? 20 : 60,
      inline ? (inline.offset + inline.length * inline.rate) / 1000 - offset : Infinity,
      (a?.duration || 0) / 1000 - start,
      voice ? Infinity : (v?.duration || 0) / 1000 - offset,
    ),
  )
  const unit = voice ? 1 : 40
  const len = (Math.floor((Math.min(max, length) * 1000 + 0.00001) / unit) * unit) / 1000
  const job =
    jobs.find((x) => x.id === submitted) ||
    (!inline
      ? jobs.find((j) =>
          voice
            ? j.input.model === 'omnivoice'
            : models.find((m) => m.id === j.input.model)?.mode === 'Lip sync',
        )
      : jobs.find(
          (j) =>
            j.input.timelineClip === inline.id &&
            models.some((m) => m.id === j.input.model && m.mode === 'Lip sync') &&
            assets.some((x) => x.id === j.input.refs[0] && x.origin === 'Segment of ' + inline.asset),
        ))
  const output = assets.find((x) => x.id === job?.asset)
  function stop() {
    soundRef.current?.pause()
    videoRef.current?.pause()
    H(false)
  }
  function seek(t: number) {
    if (soundRef.current) soundRef.current.currentTime = start + t
    if (videoRef.current) videoRef.current.currentTime = offset + t
    P(t)
  }
  useEffect(() => {
    stop()
    seek(0)
    if (a) A(a.id)
    if (v) V(v.id)
    C(false)
    E('')
  }, [a?.id, v?.id, start, offset, len, which])
  useEffect(() => {
    if (!playing) return
    let frame: number
    const tick = () => {
      const t = (soundRef.current?.currentTime || 0) - start
      if (t >= len - 0.016 || soundRef.current?.ended) {
        stop()
        seek(0)
        return
      }
      const video = videoRef.current
      if (video && Math.abs(video.currentTime - offset - t) > 0.08) video.currentTime = offset + t
      P(t)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  async function play() {
    if (playing) return stop()
    s.stop()
    showAudition(true)
    seek(at >= len - 0.02 ? 0 : at)
    try {
      await Promise.all([soundRef.current?.play(), videoRef.current?.play()])
      H(true)
    } catch {
      stop()
      E('Could not play the source. Check its proxy.')
    }
  }
  useEffect(() => {
    if (inline) {
      showAudition(false)
      if (playing) stop()
    }
  }, [s.time])
  const ready = s.init.configured.includes(m.provider)
  const [pair, Pair] = useState<{ key: string; refs: string[] }>()
  const pairKey = JSON.stringify([a?.id, v?.id, offset, start, len])
  const prepared =
    pair?.key === pairKey && pair.refs.every((id) => assets.some((x) => x.id === id && !x.missing))
  async function prepare() {
    if (prepared && pair) return pair.refs
    if (!a || !v) throw Error('Choose voice and video first.')
    const segment = (asset: Asset, from: number) =>
      api('segment', { key: s.p.id, asset: asset.id, from, length: len })
    const video = await segment(v, offset)
    const audio = await segment(a, start)
    const refs = [video.id, audio.id]
    Pair({ key: pairKey, refs })
    await s.refresh()
    return refs
  }
  async function savePair() {
    stop()
    E('')
    B('Preparing matched segments…')
    try {
      await prepare()
    } catch {
      E('Could not prepare the selected range. Check your media and FFmpeg installation.')
    } finally {
      B('')
    }
  }
  async function submit() {
    if (busy) return
    if (!ready) {
      stop()
      s.openProviders(m.provider)
      return
    }
    B(voice ? 'Preparing reference…' : 'Preparing matched segments…')
    E('')
    stop()
    try {
      if (!a) throw Error('Choose a recording first.')
      const request: Input = {
        model: which,
        prompt: voice ? text.trim() : '',
        scene: s.p.scenes[s.scene]?.title || '',
        refs: [a.id],
        consent,
        sampleLength: len,
        audioIn: start,
      }
      if (voice)
        Object.assign(request, {
          transcript: transcript.trim(),
          nonCommercial: nc,
          steps,
          targetSeconds: target ? Number(target) : undefined,
        })
      else {
        request.refs = await prepare()
        request.timelineClip = inline?.id
        request.videoIn = offset
        request.occlusion = occlusion && which !== 'sync-3'
      }
      if (voice) validate(request, assets)
      const result = await api('generate', { key: s.p.id, input: request })
      if (result) {
        J(result[0].id)
        C(false)
        await s.refresh()
      }
    } catch (e) {
      E(String(e).replace(/.*Error: /, ''))
    } finally {
      B('')
    }
  }
  const rate = m.syncRange
  function placeVoice() {
    if (!inline || !a) return
    stop()
    if (s.edit((p) => voiceOver(p, inline.id, a, offset, start, len))) {
      s.tools('Edit', inline)
      s.playFrom(inline.start + Math.round(offset * 1000) - inline.offset)
    }
  }
  return (
    <div className={inline ? 'forms recording inlineSync' : 'page recording'}>
      <div className="pageTitle">
        <div>
          {!inline && <small className="overline">PERFORMANCE</small>}
          <h2>{voice ? 'Voice studio' : 'Lip sync'}</h2>
        </div>
        <button type="button" className="outline" onClick={importMedia}>
          <Plus />
          {inline ? 'Add voice' : voice ? 'Import recording' : 'Import sources'}
        </button>
      </div>
      <div className="performance">
        <section>
          {!inline && (
            <div className="row spread">
              <b>{voice ? 'Reference performance' : 'Timing monitor'}</b>
              <small>{voice ? 'LOCAL AUDIO' : 'SOURCE PREVIEW · NO INFERENCE'}</small>
            </div>
          )}
          {!voice && (
            <>
              {inline ? (
                <small>Selected video · {v?.name} · Source speed</small>
              ) : (
                <label>
                  Performance video
                  <select {...field(v?.id || '', V)}>
                    {!v && <option>Import footage</option>}
                    {videos.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {v && monitor ? (
                createPortal(
                  <div className="timingOverlay" hidden={!audition}>
                    <video muted playsInline ref={videoRef} src={url(s.p, v)} aria-label="Timing preview" />
                    <span>Voice preview · Original face</span>
                  </div>,
                  monitor,
                )
              ) : v ? (
                <video muted playsInline ref={videoRef} src={url(s.p, v)} aria-label="Timing preview" />
              ) : (
                <div className="noSource">Import a performance with a clearly visible face.</div>
              )}
            </>
          )}
          <label>
            {voice ? 'Voice reference' : 'Replacement audio'}
            <select {...field(a?.id || '', A)}>
              {(!a || inline) && <option value="">Choose a voice recording…</option>}
              {sounds.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          {a ? (
            <>
              <audio ref={soundRef} src={url(s.p, a)} />
              <div className="scope">
                <Wave a={a} />
                <div
                  style={{
                    left: (100 * start * 1000) / a.duration + '%',
                    width: (100 * len * 1000) / a.duration + '%',
                  }}
                >
                  <i style={{ left: (len ? (100 * at) / len : 0) + '%' }} />
                </div>
              </div>
              <div className="row audition">
                <button type="button" title="Preview from start" onClick={() => seek(0)}>
                  <RotateCcw />
                </button>
                <button
                  type="button"
                  className="play"
                  title="Play selected range"
                  onClick={play}
                  disabled={!len}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <input
                  aria-label="Audition position"
                  type="range"
                  min={0}
                  max={len}
                  step={0.01}
                  value={Math.min(len, at)}
                  onChange={(e) => {
                    s.stop()
                    showAudition(true)
                    seek(+e.target.value)
                  }}
                />
                <code>
                  {at.toFixed(2)} / {len.toFixed(2)}s
                </code>
              </div>
            </>
          ) : (
            <p>
              {inline
                ? 'Drop an audio file here or click Add voice. Use a video with one clear face.'
                : 'Import a clean recording to get started.'}
            </p>
          )}
          {inline && audition && (
            <button
              type="button"
              onClick={() => {
                stop()
                showAudition(false)
              }}
            >
              Back to timeline preview
            </button>
          )}
          {inline && a && (
            <>
              <button
                className="outline"
                type="button"
                disabled={len < 0.04 || inline.rate !== 1}
                onClick={placeVoice}
              >
                Add voice only · Free
              </button>
              <small>
                Replaces this shot’s sound without changing the face. To animate the mouth, use Sync Labs
                below.
              </small>
            </>
          )}
          <details open={!inline} className="timingFields">
            <summary>Adjust timing in seconds</summary>
            <div className="row">
              {!voice && (
                <label>
                  Video in · s
                  <input
                    type="number"
                    min={0}
                    step={0.04}
                    value={offset}
                    onChange={(e) => O(Math.max(0, +e.target.value))}
                  />
                </label>
              )}
              <label>
                Audio in · s
                <input
                  type="number"
                  min={0}
                  step={0.04}
                  value={start}
                  onChange={(e) => S(Math.max(0, +e.target.value))}
                />
              </label>
              <label>
                Length · s
                <input
                  type="number"
                  min={1}
                  step={0.04}
                  value={length}
                  onChange={(e) => L(Math.max(0, +e.target.value))}
                />
              </label>
            </div>
          </details>
          {len < length && (
            <small>Range limited to {len.toFixed(2)} seconds by source length or model limit.</small>
          )}
          {voice ? (
            <>
              <label>
                Exact words in the selected recording
                <textarea
                  rows={3}
                  placeholder="Transcribe only the highlighted speech…"
                  {...field(transcript, R)}
                />
              </label>
              <small>
                Use 3–20 seconds from one consenting speaker. Avoid music and overlapping dialogue.
              </small>
            </>
          ) : (
            <>
              <details open={!inline} className="timingFields">
                <summary>Test a short section</summary>
                <div className="row">
                  <button className="outline" type="button" onClick={() => L(3)}>
                    3 s test
                  </button>
                  <button className="outline" type="button" onClick={() => L(max)}>
                    Match shorter source
                  </button>
                  {!inline && (
                    <button type="button" onClick={() => s.go('Voice')}>
                      Create a voice →
                    </button>
                  )}
                </div>
                {!inline && (
                  <p>
                    Use one clearly visible face and isolated vocals for singing. Preview the two sources
                    together and adjust the in points by 40 ms per frame. Only the chosen range is prepared at
                    25 fps.
                  </p>
                )}
                <button
                  type="button"
                  className="outline"
                  disabled={!!busy || len < 1 || prepared}
                  onClick={savePair}
                >
                  {prepared ? 'Saved MP4 and WAV to library' : 'Save matched files locally'}
                </button>
              </details>
            </>
          )}
        </section>
        <section>
          <div className="row">
            <Mark name={m.provider} />
            <div>
              <b>{m.provider}</b>
              <small>{voice ? 'On device · No provider fee' : 'Cloud · Billable video generation'}</small>
            </div>
          </div>
          {voice ? (
            <>
              <label>
                New dialogue
                <textarea
                  rows={4}
                  maxLength={600}
                  placeholder="Write the new performance…"
                  {...field(text, T)}
                />
              </label>
              <div className="row">
                <label>
                  Delivery
                  <select value={steps} onChange={(e) => Q(+e.target.value as typeof steps)}>
                    <option value={16}>Draft · 16 steps</option>
                    <option value={32}>Standard · 32</option>
                    <option value={48}>Detail · 48</option>
                  </select>
                </label>
                <label>
                  Target seconds
                  <input type="number" min={1} max={30} placeholder="Natural" {...field(target, D)} />
                </label>
              </div>
              <label className="row">
                <input type="checkbox" checked={nc} onChange={(e) => N(e.target.checked)} />
                My use is noncommercial under the OmniVoice model license (CC BY-NC).
              </label>
            </>
          ) : (
            <>
              <label>
                Performance model
                <select {...field(which, W)}>
                  {models
                    .filter((x) => x.mode === 'Lip sync')
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                </select>
              </label>
              {!inline && (
                <p>
                  {which === 'sync-3'
                    ? 'For challenging angles, obstructions and singing. Automatic obstruction detection.'
                    : which === 'lipsync-2-pro'
                      ? 'Extra facial detail for close-ups and fine features.'
                      : 'A lower-cost starting point for frontal dialogue.'}
                </p>
              )}
              {which !== 'sync-3' && (
                <label className="row">
                  <input type="checkbox" checked={occlusion} onChange={(e) => K(e.target.checked)} />
                  Detect partially covered faces
                </label>
              )}
              {rate && (!inline || len > 0) && (
                <div className="estimate">
                  <b>
                    {money(rate[0] * len)} – {money(rate[1] * len)}
                  </b>
                  <small>
                    Estimated USD for {len.toFixed(2)} s at 25 fps · upper estimate reserved. Rates reviewed
                    Dec 21, 2026. Check plan limits.
                  </small>
                </div>
              )}
            </>
          )}
          {(!inline || ready) && (
            <label className="row">
              <input type="checkbox" checked={consent} onChange={(e) => C(e.target.checked)} />
              {voice
                ? 'I have explicit permission to clone this voice and will disclose the synthetic performance.'
                : 'I have permission to animate this face and send the selected footage and voice to Sync Labs.'}
            </label>
          )}
          {!ready && (
            <small>
              {voice
                ? 'Engine not installed. Setup includes the optional installer command.'
                : 'Import a Sync Labs key to submit. Timing preview is free.'}
            </small>
          )}
          <button
            type="button"
            className="primary"
            onClick={submit}
            disabled={
              !!busy ||
              (ready &&
                (!consent || len < (voice ? 3 : 1) || (voice && (!text.trim() || !transcript.trim() || !nc))))
            }
          >
            {busy ||
              (!ready
                ? inline
                  ? 'Connect Sync Labs'
                  : 'Open provider setup'
                : voice
                  ? 'Generate local voice'
                  : 'Review & submit')}{' '}
            <ArrowRight />
          </button>
          {note && <p role="alert">{note}</p>}
          {job && (
            <div className="take">
              <div className="row spread">
                <b>
                  {voice ? 'Synthetic take' : 'Sync take'} · {job.state}
                </b>
                <button type="button" onClick={() => s.go('Generation Queue')}>
                  Queue →
                </button>
              </div>
              {job.error && <p>{job.error}</p>}
              {output && (
                <>
                  {voice ? (
                    <audio controls src={url(s.p, output)} />
                  ) : (
                    <video controls src={url(s.p, output)} />
                  )}
                  <div className="row">
                    {inline && (
                      <button type="button" className="primary" onClick={() => s.append([output], inline.id)}>
                        Replace shot
                      </button>
                    )}
                    <button
                      type="button"
                      className="outline"
                      onClick={() => (inline ? s.append([output]) : s.add(output))}
                    >
                      {inline ? 'Add to end' : 'Insert take'}
                    </button>
                    {voice && (
                      <button
                        type="button"
                        onClick={() =>
                          s.load({
                            model: 'sync-3',
                            refs: ['', output.id],
                            prompt: '',
                            scene: '',
                            consent: false,
                          })
                        }
                      >
                        Use for lip sync →
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
