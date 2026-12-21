import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Clapperboard,
  PanelsTopLeft,
  Users,
  MapPin,
  Images,
  AudioLines,
  Workflow,
  ListChecks,
  Boxes,
  Plug,
  ChartNoAxesColumn,
  Settings,
  FolderOpen,
  Undo2,
  Redo2,
  Upload,
  Plus,
  Check,
  Command,
  BookOpen,
  ChevronDown,
  Film,
  LoaderCircle,
} from 'lucide-react'
import {
  api,
  field,
  project,
  Dialog,
  type Init,
  type Session,
  type Snapshot,
  type Project,
  type Input,
  type Edit,
  templates,
  duration,
  frame,
  sum,
  money,
  insert,
  checkClips,
} from './shared.js'
import { Inspector, preset } from './Inspector.js'
import { Monitor } from './Monitor.js'
import { Timeline, modify } from './Timeline.js'
import { Page, Credentials, Export } from './Pages.js'
import { Color } from './Color.js'
import './style.css'
import './motion.css'
const pages = [
  'Projects',
  'Studio',
  'Script',
  'Storyboard',
  'Characters',
  'Locations',
  'Asset Library',
  'Audio',
  'Workflows',
  'Generation Queue',
  'Model Catalog',
  'Provider Integrations',
  'Cost Analytics',
  'Settings',
]
const icons = [
  FolderOpen,
  Clapperboard,
  BookOpen,
  PanelsTopLeft,
  Users,
  MapPin,
  Images,
  AudioLines,
  Workflow,
  ListChecks,
  Boxes,
  Plug,
  ChartNoAxesColumn,
  Settings,
]
const empty: Snapshot = { assets: [], jobs: [], history: [] }
function App() {
  const [init, I] = useState<Init>(),
    [p, P] = useState<Project>(),
    [snap, S] = useState(empty),
    [page, G] = useState('Studio'),
    [modal, D] = useState(''),
    [error, E] = useState(''),
    [busy, B] = useState(''),
    [saved, A] = useState('Saved'),
    [time, T] = useState(0),
    [playing, H] = useState(false),
    [selected, Q] = useState<string[]>([]),
    [scene, N] = useState(0),
    [r, R] = useState<Input>(preset()),
    [query, F] = useState(''),
    [layout, L] = useState<number[]>(JSON.parse(localStorage.layout || '[314,304,196]'))
  const history = useRef<Project[]>([]),
    redo = useRef<Project[]>([]),
    revision = useRef(0),
    chain = useRef(Promise.resolve()),
    current = useRef(''),
    failed = useRef(false),
    position = useRef(0)
  const seek = (n: number) => {
    position.current = n
    T(n)
  }
  const go = (name: string) => {
    H(false)
    G(name)
    D('')
    F('')
    E('')
  }
  function show(e: unknown) {
    E(String(e).replace(/^Error: Error invoking remote method .*?Error: /, ''))
  }
  async function refresh(key = current.current) {
    const a = await api('init')
    I(a)
    if (key) {
      const data = await api('snapshot', { key })
      if (current.current === key) S((old) => (JSON.stringify(old) === JSON.stringify(data) ? old : data))
    }
  }
  async function open(key: string) {
    await chain.current
    const data = await api('open', { key })
    current.current = key
    failed.current = false
    revision.current = data.revision
    history.current = []
    redo.current = []
    N(0)
    Q([])
    seek(0)
    S(empty)
    A('Saved')
    P(data)
    R(preset('demo', data.scenes[0]?.shots[0]?.prompt))
    go('Studio')
    await refresh(key)
  }
  async function work(message: string, fn: () => Promise<unknown>) {
    B(message)
    try {
      await fn()
    } finally {
      B('')
    }
  }
  useEffect(() => {
    const bad = (e: PromiseRejectionEvent) => {
      e.preventDefault()
      show(e.reason)
    }
    window.addEventListener('unhandledrejection', bad)
    window.addEventListener('error', (e) => show(e.message))
    void (async () => {
      const a = await api('init')
      I(a)
      if (a.current && a.list.some((p) => p.id === a.current)) await open(a.current)
    })()
    const interval = setInterval(() => {
      if (current.current) void refresh()
    }, 3500)
    return () => clearInterval(interval)
  }, [])
  function persist(next: Project) {
    P(next)
    A('Saving…')
    chain.current = chain.current
      .then(async () => {
        if (failed.current) return
        revision.current = await api('save', {
          key: next.id,
          project: { ...next, revision: revision.current },
        })
        A('Saved')
      })
      .catch((e) => {
        failed.current = true
        A('Unsaved')
        show(e)
      })
  }
  const edit: Edit = (fn) => {
    if (!p) return
    if (failed.current) {
      show('Reopen this project before editing')
      return
    }
    try {
      const next = structuredClone(p)
      fn(next)
      project.parse(next)
      if (JSON.stringify(p.clips) !== JSON.stringify(next.clips)) checkClips(next, snap.assets)
      history.current = [...history.current.slice(-59), p]
      redo.current = []
      persist(next)
    } catch (e) {
      show(
        e instanceof Error && e.name === 'ZodError'
          ? 'Invalid value. Check clip length, rate and time bounds.'
          : e,
      )
    }
  }
  function travel(back = true) {
    const old = (back ? history : redo).current.pop()
    if (old && p) {
      ;(back ? redo : history).current.push(p)
      persist(old)
      Q([])
    }
  }
  const toggle = () => {
    if (p && position.current >= duration(p)) seek(0)
    H(!playing)
  }
  useEffect(() => {
    if (!playing || !p) return
    let raf = 0,
      last = performance.now(),
      carry = 0
    function play(now: number) {
      carry += now - last
      last = now
      const next = position.current + Math.floor(carry)
      carry %= 1
      if (next >= duration(p!)) {
        H(false)
        seek(Math.max(0, duration(p!) - 1))
        return
      }
      seek(next)
      raf = requestAnimationFrame(play)
    }
    raf = requestAnimationFrame(play)
    return () => cancelAnimationFrame(raf)
  }, [playing, p])
  const s: Session = {
    p: p!,
    edit,
    snap,
    init: init!,
    refresh,
    go,
    seek,
    time,
    selected,
    select: Q,
    scene,
    setScene: N,
    openExport: () => {
      H(false)
      D('Export')
    },
    add: (a) => {
      edit((d) => insert(d, a, time))
      go('Studio')
    },
    load: (r) => {
      Q([])
      R(r)
      go('Studio')
    },
  }
  async function importMedia() {
    if (p)
      await work('Importing and caching media…', async () => {
        const ids = await api('import', { key: p.id })
        await refresh()
        if (ids.length) go('Asset Library')
      })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!p || modal) return
      const cmd = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase()
      if (cmd && k === 'k') {
        e.preventDefault()
        D('Commands')
        return
      }
      if (
        (e.target as HTMLElement).closest('input,textarea,select') ||
        (k === ' ' && (e.target as HTMLElement).closest('button'))
      )
        return
      if (cmd && k === 'z') {
        e.preventDefault()
        travel(!e.shiftKey)
      } else if (page === 'Studio') {
        if (k === ' ') {
          e.preventDefault()
          toggle()
        }
        if (k === 's' && !cmd) modify(s, 'split')
        if (k === 'backspace' || k === 'delete') modify(s, e.shiftKey ? 'ripple' : 'delete')
        if (k === 'arrowleft' || k === 'arrowright')
          seek(frame(Math.max(0, time + (k === 'arrowleft' ? -42 : 42))))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function resize(axis: number, e: React.PointerEvent) {
    const origin = axis === 1 ? e.clientY : e.clientX
    const drag = (ev: PointerEvent) => {
      const diff = (axis === 1 ? ev.clientY : ev.clientX) - origin
      const v = layout.map((n, i) =>
        i === axis
          ? Math.max(
              [250, 160, 155][axis],
              Math.min([430, window.innerHeight - 415, 230][axis], n + (axis === 2 ? diff : -diff)),
            )
          : n,
      )
      L(v)
      localStorage.layout = JSON.stringify(v)
    }
    window.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', drag), {
      once: true,
    })
  }
  async function create(type: string, name?: string) {
    await work(type === 'demo' ? 'Building the local demo…' : 'Opening project…', async () => {
      const data =
        type === 'file'
          ? await api('unpack')
          : type === 'demo'
            ? await api('demo')
            : await api('new', { type, name })
      if (data) await open(data.id)
    })
  }
  const configure = async () => {
    await refresh()
  }
  const logo = (
    <div className="logo">
      <i>
        <Film />
      </i>
      OpenFrame
    </div>
  )
  const active = snap.jobs.filter((j) =>
    ['Queued', 'Running', 'Submitted', 'Uploading', 'Processing', 'Retrying'].includes(j.state),
  ).length
  return (
    <>
      {init && !p && (
        <div className="welcome">
          <div>
            <div className="intro">
              <div className="poster" />
              <div className="credit">
                <small>01 / 03　·　DEMO FILM</small>
                <h1>Beyond the Ridge</h1>
                <p>AI concept art　/　CC0 landscapes　/　Original score</p>
              </div>
            </div>
            <section>
              {logo}
              <h2>Start a production</h2>
              <p>Edit locally. Bring your own keys when you want to generate. No account needed.</p>
              <strong>Media directory</strong>
              <div className="row spread">
                <small title={init.library}>…/{init.library.split('/').at(-1)}</small>
                <button
                  type="button"
                  className="outline"
                  onClick={async () => {
                    await api('folder')
                    await refresh()
                  }}
                >
                  Choose…
                </button>
              </div>
              <p>
                {init.binaries.every(Boolean)
                  ? '✓ FFmpeg ' + init.binaries[0] + '  ·  FFprobe ' + init.binaries[1]
                  : 'Install FFmpeg with FFprobe on PATH, then restart. See README for setup.'}
              </p>
              <button type="button" onClick={() => D('Providers')}>
                <Plug /> Configure providers (optional)
              </button>
              <div className="choices">
                <button type="button" className="primary" onClick={() => create('demo')}>
                  <Clapperboard /> Open offline demo
                </button>
                <button type="button" className="outline" onClick={() => D('New project')}>
                  <Plus /> New project
                </button>
                <button type="button" onClick={() => D('Projects')}>
                  <FolderOpen /> Open…
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
      {p && init && (
        <div className="app" style={{ gridTemplateColumns: layout[2] + 'px 1fr' }}>
          <nav>
            {logo}
            <div className="navlist">
              {pages.map((name, i) => {
                const Icon = icons[i]
                return (
                  <div key={name} style={{ animationDelay: i * 28 + 'ms' }}>
                    {[0, 6, 9].includes(i) && (
                      <small>{i === 0 ? 'PRODUCTION' : i === 6 ? 'MEDIA & TOOLS' : 'GENERATION'}</small>
                    )}
                    <button type="button" className={page === name ? 'active' : ''} onClick={() => go(name)}>
                      <Icon />
                      {name}
                    </button>
                  </div>
                )
              })}
            </div>
            <Color />
            <button type="button" className="shortcut" onClick={() => D('Commands')}>
              <Command /> Commands <kbd>⌘ K</kbd>
            </button>
            <div className="handle side" onPointerDown={(e) => resize(2, e)} />
          </nav>
          <main>
            <header className="top">
              <button type="button" onClick={() => D('Projects')}>
                <strong>{p.name}</strong>
                <ChevronDown />
              </button>
              <span className="dim">/</span>
              <select aria-label="Current scene" value={scene} onChange={(e) => N(+e.target.value)}>
                {p.scenes.map((a, i) => (
                  <option key={a.id} value={i}>
                    {a.title}
                  </option>
                ))}
              </select>
              <span className="line" />
              <button type="button" title="Undo" disabled={!history.current.length} onClick={() => travel()}>
                <Undo2 />
              </button>
              <button
                type="button"
                title="Redo"
                disabled={!redo.current.length}
                onClick={() => travel(false)}
              >
                <Redo2 />
              </button>
              <small role="status">
                {saved === 'Saved' ? '✓ ' : ''}
                {saved}
              </small>
              <div className="grow" />
              <button type="button" onClick={() => go('Generation Queue')}>
                <ListChecks />
                {active} active
              </button>
              <button type="button" title="Estimated generation cost" onClick={() => go('Cost Analytics')}>
                Est. {money(sum(snap.jobs))}
                {snap.jobs.some((j) => j.estimate === null) ? ' + ?' : ''}
              </button>
              <button type="button" className="outline" onClick={importMedia}>
                <Plus /> Import
              </button>
              <button type="button" className="primary" onClick={s.openExport}>
                <Upload /> Export
              </button>
            </header>
            {page === 'Studio' ? (
              <div
                className="workspace"
                style={{
                  gridTemplateColumns: 'minmax(0,1fr) 5px ' + layout[0] + 'px',
                  gridTemplateRows: 'minmax(0,1fr) 5px min(' + layout[1] + 'px,45vh)',
                }}
              >
                <Monitor s={s} playing={playing} toggle={toggle} />
                <div className="handle" onPointerDown={(e) => resize(0, e)} />
                <Inspector s={s} r={r} set={R} />
                <div className="handle bottom" onPointerDown={(e) => resize(1, e)} />
                <Timeline s={s} undo={() => travel()} redo={() => travel(false)} />
              </div>
            ) : page === 'Projects' ? (
              projects()
            ) : (
              <Page key={page} s={s} name={page} importMedia={importMedia} />
            )}
          </main>
        </div>
      )}
      {modal && modal !== 'Export' && (
        <Dialog title={modal} close={() => D('')}>
          {modal === 'Commands' && (
            <>
              <input autoFocus placeholder="Find a workspace…" {...field(query, F)} />
              {pages
                .filter((n) => n.toLowerCase().includes(query.toLowerCase()))
                .map((n) => (
                  <button type="button" key={n} onClick={() => go(n)}>
                    {n}
                  </button>
                ))}
            </>
          )}
          {modal === 'Providers' && init && <Credentials init={init} refresh={configure} />}
          {modal === 'Projects' && projects()}
          {modal === 'New project' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                void create(String(f.get('type')), String(f.get('name')))
              }}
            >
              <label>
                Project name
                <input autoFocus name="name" required maxLength={120} />
              </label>
              <label>
                Template
                <select name="type">
                  {templates.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <button type="submit" className="primary">
                Create project
              </button>
            </form>
          )}
        </Dialog>
      )}
      {modal === 'Export' && (
        <Export
          s={s}
          close={() => D('')}
          flush={async () => {
            await chain.current
            if (failed.current) throw Error('Resolve save conflict first')
          }}
        />
      )}
      {busy && (
        <div className="busy">
          <LoaderCircle />
          {busy}
        </div>
      )}
      {error && (
        <div role="alert" className="toast">
          {error}
          <button type="button" onClick={() => E('')}>
            Dismiss
          </button>
        </div>
      )}
    </>
  )
  function projects() {
    return (
      <div className="page">
        <h2>Projects</h2>
        <div className="row">
          <button type="button" className="primary" onClick={() => D('New project')}>
            New project
          </button>
          <button type="button" onClick={() => create('file')}>
            Import archive
          </button>
          <button type="button" onClick={() => create('demo')}>
            Open demo
          </button>
        </div>
        {init?.list.map((x) => (
          <div key={x.id} className="card row spread">
            <button type="button" onClick={() => open(x.id)}>
              {x.name} {x.archived ? '(archived)' : ''}
            </button>
            <small>{x.type}</small>
            <button type="button" onClick={async () => open((await api('duplicate', { key: x.id })).id)}>
              Duplicate
            </button>
            <button
              type="button"
              onClick={async () => {
                if (await api('remove', { key: x.id })) {
                  if (p?.id === x.id) {
                    current.current = ''
                    P(undefined)
                    D('')
                  }
                  await refresh()
                }
              }}
            >
              Delete
            </button>
          </div>
        ))}
        {p && (
          <>
            <label>
              Rename current project
              <input
                defaultValue={p.name}
                onBlur={(e) =>
                  edit((d) => {
                    d.name = e.target.value
                  })
                }
              />
            </label>
            <div className="row">
              <button
                type="button"
                onClick={() =>
                  edit((d) => {
                    d.archived = !d.archived
                  })
                }
              >
                {p.archived ? 'Restore' : 'Archive'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await chain.current
                  if (failed.current) throw Error('Resolve save conflict first')
                  await api('pack', { key: p.id })
                }}
              >
                Export portable project
              </button>
            </div>
          </>
        )}
      </div>
    )
  }
}
createRoot(document.getElementById('root')!).render(<App />)
