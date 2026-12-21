import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  Plus,
  Search,
  Play,
  Film,
  Music,
  Image as Picture,
  ChevronRight,
  FolderInput,
  ArrowRight,
  X,
} from 'lucide-react'
import {
  api,
  Dialog,
  url,
  type Session,
  type Asset,
  field,
  end,
  trim,
  insert,
  duration,
  tc,
} from './shared.js'
import { Wave, modify } from './Timeline.js'
import { tour } from './Connections.js'

export function Bin({ s, importMedia }: { s: Session; importMedia: () => void }) {
  const [q, F] = useState('')
  const rows = s.snap.assets.filter((a) => (a.name + ' ' + a.kind).toLowerCase().includes(q.toLowerCase()))
  return (
    <aside className="mediaBin">
      <header>
        <b>Project media</b>
        <small>{s.snap.assets.length}</small>
        <div className="grow" />
        <button type="button" title="Import media" onClick={importMedia}>
          <FolderInput />
        </button>
      </header>
      <label className="search">
        <Search />
        <input aria-label="Search media" placeholder="Search footage" {...field(q, F)} />
      </label>
      <div className="binRows">
        {rows.map((a) => (
          <button
            type="button"
            className="bin"
            key={a.id}
            draggable={!a.missing}
            data-asset={a.id}
            disabled={a.missing}
            title="Preview or drag to timeline"
            onClick={() => s.preview(a)}
            onDragStart={(e) => e.dataTransfer.setData('asset', a.id)}
          >
            <div className="pict">
              {a.kind === 'audio' ? <Wave a={a} /> : <img alt="" src={url(s.p, a, 'thumb.jpg')} />}
              <Play />
            </div>
            <span>
              <b>{a.name}</b>
              <small>
                {a.kind === 'audio' ? <Music /> : a.kind === 'video' ? <Film /> : <Picture />}
                {(a.duration / 1000).toFixed(2)}s
              </small>
            </span>
          </button>
        ))}
        {!rows.length && <p>{q ? 'No matching footage.' : 'Import footage or generate a take.'}</p>}
      </div>
      <button type="button" className="openLibrary" onClick={() => s.go('Asset Library')}>
        Asset Library <ChevronRight />
      </button>
    </aside>
  )
}

export function Viewer({ s, a, close }: { s: Session; a: Asset; close: () => void }) {
  return (
    <Dialog title={a.name} close={close}>
      <div className="viewer">
        {a.kind === 'image' ? (
          <img alt={a.name} src={url(s.p, a)} />
        ) : a.kind === 'audio' ? (
          <audio controls src={url(s.p, a)} />
        ) : (
          <video controls src={url(s.p, a)} />
        )}
        <div className="row spread">
          <small>
            {a.kind} · {(a.duration / 1000).toFixed(2)} s
          </small>
          {a.kind === 'image' && (
            <button
              type="button"
              className="outline"
              onClick={() => {
                close()
                s.append([a])
              }}
            >
              Photo to video
            </button>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => {
              close()
              s.add(a)
            }}
          >
            <Plus />
            Insert at {tc(s.time)}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
export type MenuEntry = { title: string; run: () => void; disabled?: boolean; hint?: string }
export type Context = { x: number; y: number; items: MenuEntry[]; title: string }
export function editorMenu(
  e: MouseEvent,
  s: Session,
  open: (x: Context) => void,
  importMedia: () => void,
  toggle: () => void,
) {
  const target = e.target as HTMLElement
  if (target.closest('input,textarea,select,[contenteditable]')) return
  const clip = target.closest<HTMLElement>('[data-clip]'),
    track = target.closest<HTMLElement>('[data-lane]'),
    asset = target.closest<HTMLElement>('[data-asset]')
  const c = s.p.clips.find((x) => x.id === clip?.dataset.clip),
    t = s.p.tracks.find((x) => x.id === track?.dataset.lane)
  const a = s.snap.assets.find((x) => x.id === (asset?.dataset.asset || c?.asset))
  const items: MenuEntry[] = []
  const action = (title: string, run: () => void, disabled = false, hint = '') =>
    items.push({ title, run, disabled, hint })
  if (c && clip && !t?.lock) {
    const at =
      e.clientX === 0
        ? s.time
        : Math.round(
            c.start +
              (c.length * (e.clientX - clip.getBoundingClientRect().left)) /
                clip.getBoundingClientRect().width,
          )
    const ids = s.selected.includes(c.id) ? s.selected : [c.id]
    s.select(ids)
    const blocked = t?.lock || at < c.start + 40 || end(c) - at < 40
    action('Clip properties', () => s.tools('Edit', c))
    action(
      'Split here',
      () => {
        s.seek(at)
        modify({ ...s, selected: [c.id], time: at }, 'split')
      },
      blocked,
      'S',
    )
    action(
      'Trim start to here',
      () =>
        s.edit((d) => {
          d.clips = d.clips.map((x) => (x.id === c.id ? trim(x, at, end(x)) : x))
        }),
      blocked,
    )
    action(
      'Trim end to here',
      () =>
        s.edit((d) => {
          d.clips = d.clips.map((x) => (x.id === c.id ? trim(x, x.start, at) : x))
        }),
      blocked,
    )
    action('Duplicate', () => modify({ ...s, selected: ids }, 'copy'), t?.lock, '⌘ D')
    action('Ripple delete', () => modify({ ...s, selected: ids }, 'ripple'), t?.lock, '⇧ ⌫')
    action('Delete', () => modify({ ...s, selected: ids }, 'delete'), t?.lock, '⌫')
  } else if (t && track) {
    for (const [key, title] of [
      ['mute', 'Mute'],
      ['solo', 'Solo'],
      ['lock', 'Lock'],
    ] as const)
      action(t[key] ? 'Un' + title.toLowerCase() : title, () =>
        s.edit((d) => {
          d.tracks.find((x) => x.id === t.id)![key] = !t[key]
        }),
      )
    action(
      'Remove empty track',
      () =>
        s.edit((d) => {
          d.tracks = d.tracks.filter((x) => x.id !== t.id)
        }),
      t.lock ||
        s.p.clips.some((x) => x.track === t.id) ||
        s.p.tracks.filter((x) => x.kind === t.kind).length === 1,
    )
  } else if (target.closest('.stage,.ruler,.timeline')) {
    action('Play / pause', toggle, false, 'Space')
    action('Add beat marker', () =>
      s.edit((d) => {
        d.beats = [...new Set([...d.beats, s.time])].sort((a, b) => a - b)
      }),
    )
    action('Export timeline', s.openExport)
  }
  if (a && !t?.lock) {
    if (a.kind === 'image')
      action('Photo to video', () => (c ? s.tools('Shot', c) : s.append([a])), a.missing)
    if (c && a.kind === 'video') action('Lip sync this shot', () => s.tools('Lip sync', c))
    if (c && a.kind !== 'audio') action('Change transition', () => s.tools('Transition', c))
    action('Preview source', () => s.preview(a), a.missing)
    if (!c) {
      action('Insert at playhead', () => s.add(a), a.missing)
      action(
        'Append to end',
        () => {
          s.edit((d) => insert(d, a, duration(d)))
          s.go('Studio')
        },
        a.missing,
      )
    }
    if (a.kind === 'audio')
      action('Use as voice reference', () =>
        s.load({ model: 'omnivoice', refs: [a.id], scene: '', consent: false, prompt: '' }),
      )
    if (a.kind === 'video' || a.kind === 'audio')
      action('Open in lip sync', () =>
        s.load({
          model: 'sync-3',
          refs: a.kind === 'video' ? [a.id] : ['', a.id],
          scene: '',
          consent: false,
          prompt: '',
        }),
      )
    action('Reveal original', () => api('reveal', { key: s.p.id, asset: a.id }))
  }
  if (!items.length) {
    action('Import footage', importMedia)
    action('Provider setup', () => s.go('Provider Integrations'))
    action('Open editor', () => s.go('Studio'))
  }
  e.preventDefault()
  open({ x: e.clientX, y: e.clientY, items, title: a?.name || c?.text || t?.name || 'OpenFrame' })
}
export function Menu({ menu, close }: { menu: Context; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    const away = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('blur', close)
    return () => {
      window.removeEventListener('pointerdown', away, true)
      window.removeEventListener('blur', close)
    }
  }, [menu])
  return (
    <div
      role="menu"
      ref={ref}
      className="context"
      style={{
        left: Math.min(menu.x, innerWidth - 246),
        top: Math.max(6, Math.min(menu.y, innerHeight - 56 - menu.items.length * 33)),
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close()
        const choices = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          choices[
            (choices.indexOf(document.activeElement as HTMLButtonElement) +
              (e.key === 'ArrowUp' ? -1 : 1) +
              choices.length) %
              choices.length
          ]?.focus()
        }
      }}
    >
      <small>{menu.title}</small>
      {menu.items.map((i) => (
        <button
          role="menuitem"
          type="button"
          key={i.title}
          disabled={i.disabled}
          onClick={() => {
            close()
            i.run()
          }}
        >
          {i.title}
          <kbd>{i.hint}</kbd>
        </button>
      ))}
    </div>
  )
}
export function Tour({ close }: { close: () => void }) {
  const [step, T] = useState(0)
  const [rect, R] = useState<DOMRect>()
  useEffect(() => {
    const position = () => {
      const el = document.querySelector(
        ['.mediaBin', '.ruler', '.timeline', '.navlist [aria-label="Voice"]', '.ask', '.deliver'][step],
      )
      el?.scrollIntoView({ block: 'nearest' })
      R(el?.getBoundingClientRect())
    }
    position()
    window.addEventListener('resize', position)
    return () => window.removeEventListener('resize', position)
  }, [step])
  return (
    <div className="tour">
      {rect && <i style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />}
      <section
        role="dialog"
        aria-label="Guided tour"
        style={{
          top:
            rect && rect.y > innerHeight * 0.5
              ? Math.max(10, rect.y - 224)
              : Math.min(
                  innerHeight - 232,
                  Math.max(105, (rect?.height || 0) > 300 ? 150 : (rect?.bottom || 0) + 10),
                ),
          left: Math.min(
            innerWidth - 381,
            Math.max(18, step === 0 ? (rect?.right || 250) + 18 : rect?.left || 160),
          ),
        }}
      >
        <div className="row spread">
          <small>
            QUICK TOUR　{step + 1} / {tour.length}
          </small>
          <button type="button" onClick={close} aria-label="Finish tour">
            <X />
          </button>
        </div>
        <h3>{tour[step][0]}</h3>
        <p>{tour[step][1]}</p>
        <div className="row spread">
          <button type="button" disabled={!step} onClick={() => T(step - 1)}>
            Back
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => (step === tour.length - 1 ? close() : T(step + 1))}
          >
            {step === tour.length - 1 ? 'Finish' : 'Next'} <ArrowRight />
          </button>
        </div>
      </section>
    </div>
  )
}
