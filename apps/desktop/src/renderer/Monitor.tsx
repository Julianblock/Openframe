import { Lesson } from './Lesson.js'
import { useEffect, useRef } from 'react'
import {
  ImagePlus,
  Plus,
  SkipBack,
  SkipForward,
  Maximize,
  Play,
  Pause,
  StepBack,
  StepForward,
} from 'lucide-react'
import {
  audioTail,
  url,
  tc,
  enabled,
  end,
  frame,
  duration,
  type Clip,
  type Asset,
  type Session,
} from './shared.js'
function Layer({
  s,
  c,
  a,
  playing,
  volume,
}: {
  s: Session
  c: Clip
  a?: Asset
  playing: boolean
  volume: number
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const t = s.time - c.start,
    visible = t >= 0 && t < c.length
  const opacity = Math.min(1, c.fadeIn ? t / c.fadeIn : 1, c.fadeOut ? (c.length - t) / c.fadeOut : 1)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!visible) {
      el.pause()
      return
    }
    const target = (c.offset + t * c.rate) / 1000
    if (Math.abs(el.currentTime - target) > (playing ? 0.1 : 0.015)) el.currentTime = target
    el.playbackRate = c.rate
    const tail = audioTail(s.p, c)
    el.volume = Math.max(
      0,
      Math.min(1, c.volume * volume * Math.min(opacity, tail ? (c.length - t) / tail : 1)),
    )
    if (playing && el.paused) void el.play().catch(() => {})
    else if (!playing) el.pause()
  }, [visible, playing, t, c, opacity, volume])
  const style = { opacity, display: visible ? '' : 'none' }
  if (!a)
    return (
      <span className="title" style={{ ...style, fontSize: c.size / 10.8 + 'cqh' }}>
        {c.text}
      </span>
    )
  if (a.kind === 'image') return <img alt={a.name} style={style} src={url(s.p, a)} />
  return (
    <video
      aria-label={a.name}
      style={{ ...style, display: a.kind === 'audio' ? 'none' : style.display }}
      preload="auto"
      src={url(s.p, a)}
      ref={ref}
    />
  )
}
export function Monitor({ s, playing, toggle }: { s: Session; playing: boolean; toggle: () => void }) {
  const { p, edit, time, seek } = s,
    total = duration(p)
  const ref = useRef<HTMLFieldSetElement>(null)
  return (
    <section className="monitor">
      <header>
        <b>Preview</b>
        <button className="outline" type="button" onClick={() => s.bring()}>
          <Plus />
          Add shot
        </button>
        <span className="dim">24 fps</span>
        <div className="grow" />
        <select
          aria-label="Canvas ratio"
          value={p.ratio}
          onChange={(e) =>
            edit((d) => {
              d.ratio = e.target.value as typeof d.ratio
            })
          }
        >
          {['16:9', '9:16', '1:1'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button type="button" title="Fullscreen preview" onClick={() => ref.current?.requestFullscreen()}>
          <Maximize />
        </button>
      </header>
      {s.lesson >= 0 && <Lesson s={s} />}
      <fieldset
        aria-label="Drop a shot on the preview"
        className="stage"
        ref={ref}
        onDragOver={(e) => {
          e.preventDefault()
          e.currentTarget.classList.add('dropHere')
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) e.currentTarget.classList.remove('dropHere')
        }}
        onDrop={(e) => {
          e.preventDefault()
          e.currentTarget.classList.remove('dropHere')
          const a = s.snap.assets.find((a) => a.id === e.dataTransfer.getData('asset'))
          if (a) s.append([a])
        }}
      >
        <div
          className="screen"
          style={{
            aspectRatio: p.ratio.replace(':', '/'),
            width: 'min(100cqw, ' + (p.ratio === '16:9' ? 177.77 : p.ratio === '1:1' ? 100 : 56.25) + 'cqh)',
          }}
        >
          {!p.clips.some((c) => p.tracks.find((t) => t.id === c.track)?.kind === 'video') && (
            <button type="button" className="dropStart" onClick={() => s.bring()}>
              <ImagePlus />
              <b>Drop a photo or video here</b>
              <span>or click to choose files</span>
            </button>
          )}
          {enabled(p)
            .filter((c) => c.start < time + 1100 && end(c) > time - 250)
            .map((c) => (
              <Layer
                key={c.id}
                s={s}
                c={c}
                a={s.snap.assets.find((a) => a.id === c.asset)}
                playing={playing}
                volume={1}
              />
            ))}
          <div id="timingPreview" />
        </div>
      </fieldset>
      <footer className="transport">
        <code>{tc(time)}</code>
        <div className="row">
          <button type="button" title="Start" onClick={() => seek(0)}>
            <SkipBack />
          </button>
          <button type="button" title="Previous frame" onClick={() => seek(Math.max(0, frame(time - 42)))}>
            <StepBack />
          </button>
          <button type="button" className="play" title="Play or pause (Space)" onClick={toggle}>
            {playing ? <Pause /> : <Play />}
          </button>
          <button type="button" title="Next frame" onClick={() => seek(frame(time + 42))}>
            <StepForward />
          </button>
          <button type="button" title="End" onClick={() => seek(Math.max(0, total - 1))}>
            <SkipForward />
          </button>
        </div>
        <code>{tc(total)}</code>
      </footer>
    </section>
  )
}
