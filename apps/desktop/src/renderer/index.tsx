import { Lesson } from './Lesson.js'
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
  MessageCircle,
  Mic2,
  Speech,
  LifeBuoy,
  KeyRound,
  ArrowRight,
  LoaderCircle,
} from 'lucide-react'
import {
  api,
  field,
  project,
  Dialog,
  type Asset,
  type Init,
  type Provider,
  model,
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
import { Page, Export } from './Pages.js'
import { Color } from './Color.js'
import logoMark from '../../../../demo/mark.svg'
import { Setup } from './Connections.js'
import { Assistant } from './Assistant.js'
import { Performance } from './Performance.js'
import { Bin, Viewer, Menu, editorMenu, Tour, type Context } from './EditorTools.js'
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
  'Voice',
  'Lip sync',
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
  Mic2,
  Speech,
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
    [focusProvider, FocusProvider] = useState<Provider>(),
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
    [chat, Chat] = useState(false),
    [lesson, LessonStep] = useState(-1),
    [tour, TourOpen] = useState(false),
    [menu, MenuOpen] = useState<Context>(),
    [preview, Preview] = useState<Asset>(),
    [take, Take] = useState<Input>(preset()),
    [width, Width] = useState(innerWidth),
    [layout, L] = useState<number[]>(JSON.parse(localStorage.layout || '[298,285,222]'))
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
    MenuOpen(undefined)
    Preview(undefined)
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
    LessonStep(-1)
    Take(preset())
    Chat(false)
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
    })()
    const measure = () => Width(innerWidth)
    window.addEventListener('resize', measure)
    const interval = setInterval(() => {
      if (current.current) void refresh()
    }, 3500)
    return () => {
      clearInterval(interval)
      window.removeEventListener('resize', measure)
    }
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
    preview: (asset) => {
      H(false)
      Preview(asset)
    },
    openProviders: (provider) => {
      FocusProvider(provider)
      D('Providers')
    },
    openExport: () => {
      H(false)
      D('Export')
    },
    add: (a) => {
      edit((d) => insert(d, a, time))
      go('Studio')
    },
    load: (r) => {
      LessonStep(-1)
      Q([])
      const mode = model(r.model).mode
      const request = { ...r, consent: false, nonCommercial: false }
      if (mode === 'Voice cloning' || mode === 'Lip sync') {
        Take(request)
        go(mode === 'Lip sync' ? mode : 'Voice')
      } else {
        R(request)
        go('Studio')
      }
    },
  }
  async function importMedia() {
    if (p)
      await work('Importing and caching media…', async () => {
        const ids = await api('import', { key: p.id })
        await refresh()
        if (ids.length && !['Studio', 'Voice', 'Lip sync'].includes(page)) go('Asset Library')
      })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!p || modal || menu || document.querySelector('dialog[open]')) return
      if (tour) {
        if (e.key === 'Escape') TourOpen(false)
        return
      }
      const cmd = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase()
      if (cmd && k === '/') {
        e.preventDefault()
        Chat(!chat)
        return
      }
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
        if (cmd && k === 'd') {
          e.preventDefault()
          modify(s, 'copy')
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
              Math.min([430, window.innerHeight - 415, 340][axis], n + (axis === 2 ? diff : -diff)),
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
  async function startLesson() {
    D('')
    H(false)
    await work('Preparing your own practice copy…', async () => {
      await chain.current
      if (failed.current) throw Error('Fix the save error before opening another project.')
      const demo = await api('demo')
      await open(demo.id)
      LessonStep(0)
    })
  }
  const configure = async () => {
    await refresh()
  }
  const logo = (
    <div className="logo">
      <img src={logoMark} alt="" />
      OpenFrame
    </div>
  )
  const last = init?.list.find((x) => x.id === init.current && !x.archived)
  function navigate(name: string) {
    if (name === 'Setup') D('Setup')
    else if (name === 'Tour') {
      go('Studio')
      Chat(false)
      TourOpen(true)
    } else if (name === 'Appearance') {
      D('')
      document.querySelector<HTMLButtonElement>('nav [aria-label="Appearance"]')?.click()
    } else if (name === 'Export') s.openExport()
    else go(name)
  }
  const active = snap.jobs.filter((j) =>
    ['Queued', 'Running', 'Submitted', 'Uploading', 'Processing', 'Retrying'].includes(j.state),
  ).length
  return (
    <>
      {init && !p && (
        <div className="welcome">
          <div className="intro">
            <div className="poster" />
            <div className="credit">
              <small>01　/　DEMO FILM</small>
              <h1>
                Beyond
                <br />
                the Ridge
              </h1>
              <button type="button" onClick={() => create('demo')}>
                <Clapperboard /> Open offline demo <ArrowRight />
              </button>
            </div>
          </div>
          <section>
            <div className="row spread">
              {logo}
              <Color />
            </div>
            <div className="launch">
              <h2>Start a production</h2>
              <p>Edit on this device. Connect your own models when you’re ready. No account required.</p>
              {last && (
                <button type="button" className="primary" onClick={() => open(last.id)}>
                  Continue {last.name} <ArrowRight />
                </button>
              )}
              <div className="choices">
                <button
                  type="button"
                  className={last ? 'outline' : 'primary'}
                  onClick={() => D('New project')}
                >
                  <Plus />
                  New project
                </button>
                <button type="button" className="outline" onClick={() => D('Projects')}>
                  <FolderOpen /> Open…
                </button>
              </div>
              <button className="practice" type="button" onClick={startLesson}>
                <Clapperboard />
                <span>
                  Make my first movie<small>Follow along with sample footage · No key needed</small>
                </span>
                <ArrowRight />
              </button>
              <div className="overline">WORKSPACE</div>
              <button type="button" className="guide" onClick={() => D('Setup')}>
                <LifeBuoy />
                <span>
                  Setup & tutorial
                  <small>
                    {init.binaries.every(Boolean)
                      ? 'FFmpeg and FFprobe ready · Choose storage'
                      : 'Install FFmpeg and FFprobe to edit'}
                  </small>
                </span>
                <ArrowRight />
              </button>
              <button type="button" className="guide" onClick={() => s.openProviders()}>
                <KeyRound />
                <span>
                  API keys & models<small>Veo, Kling, Gemini, OpenAI, Runway and more</small>
                </span>
                <ArrowRight />
              </button>
            </div>
            <small>OpenFrame Studio　/　{init.version}</small>
          </section>
        </div>
      )}
      {p && init && (
        <div
          className={'app' + (chat ? ' chatting' : '')}
          role="application"
          aria-label="Production workspace"
          onContextMenu={(e) => {
            if (!(e.target as HTMLElement).closest('dialog')) editorMenu(e, s, MenuOpen, importMedia, toggle)
          }}
        >
          <nav>
            <div className="navlist">
              {pages.map((name, i) => {
                const Icon = icons[i]
                return (
                  <button
                    key={name}
                    aria-label={name}
                    aria-current={page === name ? 'page' : undefined}
                    title={name}
                    type="button"
                    className={page === name ? 'active' : ''}
                    onClick={() => go(name)}
                  >
                    <Icon />
                    {
                      [
                        'Projects',
                        'Studio',
                        'Script',
                        'Board',
                        'Cast',
                        'Places',
                        'Library',
                        'Audio',
                        'Voice',
                        'Lip sync',
                        'Flows',
                        'Queue',
                        'Models',
                        'Keys',
                        'Costs',
                        'Settings',
                      ][i]
                    }
                  </button>
                )
              })}
            </div>
            <button type="button" onClick={() => D('Setup')}>
              <LifeBuoy />
              Setup
            </button>
            <Color />
            <button type="button" title="Commands (⌘ K)" onClick={() => D('Commands')}>
              <Command />
              Find
            </button>
          </nav>
          <main>
            <header className="top">
              {logo}
              <span className="line" />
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
              <button type="button" className="ask" aria-pressed={chat} onClick={() => Chat(!chat)}>
                <MessageCircle />
                Assistant
              </button>
              <button type="button" className="primary deliver" onClick={s.openExport}>
                <Upload /> Export
              </button>
            </header>
            {page === 'Studio' ? (
              <div
                className="workspace"
                style={{
                  gridTemplateColumns:
                    (chat && width < 1450 ? '0px 0px ' : layout[2] + 'px 4px ') +
                    'minmax(0,1fr) 4px ' +
                    layout[0] +
                    'px',
                  gridTemplateRows: 'minmax(0,1fr) 5px min(' + layout[1] + 'px,45vh)',
                }}
              >
                <Bin s={s} importMedia={importMedia} />
                <div className="handle" onPointerDown={(e) => resize(2, e)} />
                <Monitor s={s} playing={playing} toggle={toggle} />
                <div className="handle" onPointerDown={(e) => resize(0, e)} />
                {lesson >= 0 ? (
                  <Lesson
                    s={s}
                    stage={lesson}
                    next={LessonStep}
                    exit={() => {
                      LessonStep(-1)
                      Q([])
                    }}
                    playing={playing}
                    play={toggle}
                    stop={() => H(false)}
                  />
                ) : (
                  <Inspector s={s} r={r} set={R} />
                )}
                <div className="handle bottom" onPointerDown={(e) => resize(1, e)} />
                <Timeline s={s} undo={() => travel()} redo={() => travel(false)} />
              </div>
            ) : page === 'Voice' || page === 'Lip sync' ? (
              <Performance key={page} s={s} r={take} voice={page === 'Voice'} importMedia={importMedia} />
            ) : page === 'Projects' ? (
              projects()
            ) : (
              <Page key={page} s={s} name={page} importMedia={importMedia} />
            )}
          </main>
          {chat && <Assistant pages={pages} navigate={navigate} s={s} close={() => Chat(false)} />}
        </div>
      )}
      {p && menu && <Menu menu={menu} close={() => MenuOpen(undefined)} />}
      {p && tour && <Tour close={() => TourOpen(false)} />}
      {p && preview && <Viewer s={s} a={preview} close={() => Preview(undefined)} />}
      {modal && modal !== 'Export' && (
        <Dialog title={modal} close={() => D('')}>
          {modal === 'Commands' && (
            <>
              <input autoFocus placeholder="Find a workspace…" {...field(query, F)} />
              {[...pages, 'Setup', 'Tour', 'Appearance', 'Export']
                .filter((n) => n.toLowerCase().includes(query.toLowerCase()))
                .map((n) => (
                  <button type="button" key={n} onClick={() => navigate(n)}>
                    {n}
                  </button>
                ))}
            </>
          )}
          {(modal === 'Setup' || modal === 'Providers') && init && (
            <>
              <Setup
                practice={startLesson}
                focus={modal === 'Providers' ? focusProvider : undefined}
                choose={p ? (key) => s.load(preset(key, r.prompt)) : undefined}
                providersOnly={modal === 'Providers'}
                init={init}
                refresh={configure}
              />
              {p && modal === 'Setup' && (
                <button type="button" className="outline" onClick={() => navigate('Tour')}>
                  Start guided tour
                </button>
              )}
            </>
          )}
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
          onRendered={() => {
            if (lesson === 4) LessonStep(5)
          }}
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
