import { useEffect, useState, type PointerEvent } from 'react'
import {
  Blend,
  Scissors,
  Copy,
  Trash2,
  Magnet,
  Plus,
  Lock,
  Unlock,
  EyeOff,
  Eye,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  Type,
} from 'lucide-react'
import {
  joinStyle,
  sequence,
  type Session,
  type Clip,
  type Asset,
  type Track,
  url,
  id,
  lane,
  duration,
  tc,
  placement,
  insert,
  end,
  split,
  trim,
  frame,
} from './shared.js'
export function modify(s: Session, op: string) {
  const { edit, selected, time } = s
  edit((p) => {
    const items = p.clips.filter(
      (c) => selected.includes(c.id) && !p.tracks.find((t) => t.id === c.track)?.lock,
    )
    if (op === 'split')
      p.clips = p.clips.flatMap((c) =>
        items.includes(c) && time > c.start + 39 && time < end(c) - 39 ? split(c, time) : [c],
      )
    else if (op === 'copy') {
      // Find the first space for the whole selection, keeping A/V offsets intact.
      if (!items.length) return
      let delta = Math.max(...items.map(end)) - Math.min(...items.map((c) => c.start))
      while (true) {
        let next = delta
        for (const c of items)
          for (const other of p.clips)
            if (c.track === other.track && end(c) + delta > other.start && c.start + delta < end(other))
              next = Math.max(next, end(other) - c.start)
        if (next === delta) break
        delta = next
      }
      p.clips.push(...items.map((c) => ({ ...c, id: id(), start: c.start + delta })))
    } else
      for (const item of items.sort((a, b) => b.start - a.start)) {
        p.clips = p.clips.filter((c) => c !== item)
        if (op === 'ripple')
          for (const c of p.clips) if (c.track === item.track && c.start >= end(item)) c.start -= item.length
      }
  })
  if (op === 'delete' || op === 'ripple') s.select([])
}
export function Wave({ a, c }: { a: Asset; c?: Clip }) {
  const src = c
    ? a.wave.slice(Math.floor(c.offset / 20), Math.ceil((c.offset + c.length * c.rate) / 20))
    : a.wave
  const step = Math.max(1, Math.ceil(src.length / 700))
  let path = ''
  for (let i = 0; i < src.length; i += step) {
    const v = Math.max(...src.slice(i, i + step), 2) / 2
    path += 'M' + i / step + ' ' + (50 - v) + 'v' + 2 * v
  }
  return (
    <svg
      aria-hidden="true"
      className="wave"
      preserveAspectRatio="none"
      viewBox={'0 0 ' + (src.length / step || 1) + ' 100'}
    >
      <path stroke="currentColor" strokeWidth=".68" d={path} />
    </svg>
  )
}
export function Timeline({ s, undo, redo }: { s: Session; undo: () => void; redo: () => void }) {
  const { p, edit, time, seek, snap, selected, select } = s
  const [zoom, Z] = useState(70),
    [magnet, M] = useState(true),
    [ghost, G] = useState<Clip>()
  const px = zoom / 1000,
    seconds = Math.max(20, Math.ceil(duration(p) / 1000) + 6)
  useEffect(() => {
    if (selected.length === 1)
      document
        .querySelector<HTMLElement>('[data-clip="' + selected[0] + '"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected])
  const snapTo = (v: number, except?: string) => {
    let n = Math.max(0, frame(v))
    if (magnet)
      for (const b of [
        ...p.clips.filter((c) => c.id !== except).flatMap((c) => [c.start, end(c)]),
        ...p.beats,
        time,
      ])
        if (Math.abs(v - b) * px < 6) n = b
    return n
  }
  function move(e: PointerEvent, c: Clip, edge: string) {
    e.stopPropagation()
    if (e.button !== 0) return
    if (e.shiftKey) {
      select(selected.includes(c.id) ? selected.filter((i) => i !== c.id) : [...selected, c.id])
      return
    }
    if (!selected.includes(c.id)) select([c.id])
    if (time < c.start + c.fadeIn || time >= end(c)) {
      s.stop()
      s.seek(c.start + Math.min(c.fadeIn, c.length - 1))
    }
    const x = e.clientX
    let next = c
    function drag(ev: globalThis.PointerEvent) {
      const dt = (ev.clientX - x) / px
      if (Math.abs(ev.clientX - x) < 2) return
      try {
        if (edge === 'in') next = trim(c, snapTo(c.start + dt, c.id), end(c))
        else if (edge === 'out') next = trim(c, c.start, snapTo(end(c) + dt, c.id))
        else {
          const tid = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-lane]')
            ?.dataset.lane
          const target = p.tracks.find(
            (t) => t.id === tid && !t.lock && t.kind === p.tracks.find((x) => x.id === c.track)?.kind,
          )
          next = { ...c, start: snapTo(c.start + dt, c.id), track: target?.id || c.track }
        }
        G(next)
      } catch {
        /* Ignore out-of-bounds gestures. */
      }
    }
    function up() {
      window.removeEventListener('pointermove', drag)
      G(undefined)
      if (next !== c)
        edit((d) => {
          d.clips = d.clips.map((a) => (a.id === c.id ? next : a))
        })
    }
    window.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', up, { once: true })
  }
  function scrub(e: PointerEvent<HTMLElement>) {
    if (e.type === 'pointerdown' && e.button !== 0) return
    if (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    seek(Math.max(0, frame((e.clientX - e.currentTarget.getBoundingClientRect().left) / px)))
  }
  function change(t: Track, key: 'mute' | 'lock' | 'solo') {
    edit((d) => {
      d.tracks.find((x) => x.id === t.id)![key] = !t[key]
    })
  }
  return (
    <section className="timeline">
      <header>
        <b>Timeline</b>
        <span className="line" />
        <button
          type="button"
          disabled={!selected.length}
          title="Split (S)"
          onClick={() => modify(s, 'split')}
        >
          <Scissors />
        </button>
        <button type="button" disabled={!selected.length} title="Duplicate" onClick={() => modify(s, 'copy')}>
          <Copy />
        </button>
        <button type="button" disabled={!selected.length} title="Delete" onClick={() => modify(s, 'delete')}>
          <Trash2 />
        </button>
        <button
          type="button"
          disabled={!selected.length}
          title="Ripple delete"
          onClick={() => modify(s, 'ripple')}
        >
          Ripple
        </button>
        <button
          type="button"
          title="Add title"
          onClick={() => {
            const c = placement(
              p.tracks.find((t) => t.kind === 'text' && !t.lock)?.id || '',
              time,
              2000,
              undefined,
              'New title',
            )
            if (!c.track) throw Error('Unlock titles')
            edit((d) => d.clips.push(c))
            select([c.id])
          }}
        >
          <Type />
        </button>
        <button type="button" title="Snapping" className={magnet ? 'active' : ''} onClick={() => M(!magnet)}>
          <Magnet />
        </button>
        <select
          aria-label="Add a track"
          value=""
          onChange={(e) => {
            const kind = e.target.value as Track['kind']
            edit((d) => {
              d.tracks.push(lane(kind, kind + ' ' + (p.tracks.length + 1)))
            })
          }}
        >
          <option disabled value="">
            + Track
          </option>
          <option value="video">Video</option>
          <option value="audio">Audio</option>
          <option value="text">Text</option>
        </select>
        <div className="grow" />
        <ZoomOut />
        <input
          aria-label="Timeline zoom"
          type="range"
          min="8"
          max="240"
          value={zoom}
          onChange={(e) => Z(+e.target.value)}
        />
        <ZoomIn />
      </header>
      <div className="scroll">
        <div className="sheet" style={{ width: seconds * zoom + 170 }}>
          <div className="track ruler">
            <div className="trackname">
              <code>{tc(time)}</code>
            </div>
            <div className="rail" onPointerDown={scrub} onPointerMove={scrub}>
              {Array.from(
                { length: Math.ceil(seconds / Math.ceil(60 / zoom)) },
                (_, i) => i * Math.ceil(60 / zoom),
              ).map((i) => (
                <small style={{ left: i * zoom }} key={i}>
                  {Math.floor(i / 60)}:{String(i % 60).padStart(2, '0')}
                </small>
              ))}
            </div>
          </div>
          {p.tracks.map((t) => (
            <div key={t.id} data-lane={t.id} className={'track ' + t.kind}>
              <div className="trackname">
                <b>{t.name}</b>
                <button
                  type="button"
                  title="Solo"
                  className={t.solo ? 'active' : ''}
                  onClick={() => change(t, 'solo')}
                >
                  S
                </button>
                <button type="button" title="Mute or hide" onClick={() => change(t, 'mute')}>
                  {t.kind === 'audio' ? t.mute ? <VolumeX /> : <Volume2 /> : t.mute ? <EyeOff /> : <Eye />}
                </button>
                <button type="button" title="Lock" onClick={() => change(t, 'lock')}>
                  {t.lock ? <Lock /> : <Unlock />}
                </button>
              </div>
              <fieldset
                aria-label="Drop media"
                className="rail"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const a = snap.assets.find((a) => a.id === e.dataTransfer.getData('asset'))
                  if (a) {
                    const time = snapTo((e.clientX - e.currentTarget.getBoundingClientRect().left) / px)
                    edit((d) => insert(d, a, time, t.id))
                  }
                }}
                onPointerDown={scrub}
                onPointerMove={scrub}
              >
                {p.clips
                  .map((c) => (ghost?.id === c.id ? ghost : c))
                  .filter((c) => c.track === t.id)
                  .sort((a, b) => a.start - b.start)
                  .map((c) => {
                    const a = snap.assets.find((a) => a.id === c.asset)
                    return (
                      <button
                        type="button"
                        key={c.id}
                        data-clip={c.id}
                        disabled={t.lock}
                        onClick={(e) => {
                          if (!e.detail) select([c.id])
                        }}
                        onPointerDown={(e) => move(e, c, '')}
                        className={'clip ' + (selected.includes(c.id) ? 'chosen' : '')}
                        style={{ left: c.start * px, width: c.length * px, opacity: t.mute ? 0.45 : 1 }}
                      >
                        {a && a.kind !== 'audio' && (
                          <div
                            className="film"
                            style={{
                              backgroundImage:
                                'url(' + url(p, a, a.kind === 'image' ? 'thumb.jpg' : 'strip.jpg') + ')',
                              backgroundSize:
                                a.kind === 'image' ? 'auto 100%' : (a.duration / c.rate) * px + 'px 100%',
                              backgroundPositionX: (-c.offset / c.rate) * px,
                            }}
                          />
                        )}
                        {a?.kind === 'audio' && <Wave a={a} c={c} />}
                        <span>{a?.name || c.text}</span>
                        <i onPointerDown={(e) => move(e, c, 'in')} />
                        <i onPointerDown={(e) => move(e, c, 'out')} />
                      </button>
                    )
                  })}
                {t.kind === 'video' &&
                  !t.lock &&
                  !ghost &&
                  sequence(p, t.id).map((a, i, list) => {
                    const b = list[i + 1],
                      style = b && joinStyle(a, b)
                    if (!style) return null
                    return (
                      <button
                        type="button"
                        key={a.id}
                        aria-label={'Transition after shot ' + (i + 1)}
                        title={style + ' · Change transition'}
                        className={'joinButton ' + (style === 'Cut' ? '' : 'mixed')}
                        style={{ left: ((end(a) + b.start) * px) / 2 }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => s.tools('Transition', a)}
                      >
                        {style === 'Cut' ? <Plus /> : <Blend />}
                      </button>
                    )
                  })}
              </fieldset>
            </div>
          ))}
          {p.beats.map((b, i) => (
            <i className="beat" key={i} style={{ left: 170 + b * px }} />
          ))}
          <div className="head" style={{ left: 170 + time * px }} />
        </div>
      </div>
    </section>
  )
}
