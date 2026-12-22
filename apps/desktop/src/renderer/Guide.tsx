import { Cast } from './Cast.js'
import { requiredInputs } from '../../../../packages/core/brief.js'
import type { Project } from './shared.js'
import { PlannerSetup, Requirements, type Mode } from './Planner.js'
import { chooseEngine, planners, type Advice } from '../../../../packages/core/director.js'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  Clapperboard,
  ChevronDown,
  CircleHelp,
  Dices,
  Download,
  Ellipsis,
  Film,
  FolderOpen,
  ImagePlay,
  KeyRound,
  LoaderCircle,
  Music2,
  PanelLeft,
  Play,
  Plus,
  Scissors,
  SquarePen,
  Theater,
  Tv,
  Video,
  X,
  Megaphone,
} from 'lucide-react'
import {
  type Brief,
  type Format,
  type Progress,
  type Song,
  engines,
  formats,
  guides,
  identify,
  lengthInText,
  plan,
  quote,
} from '../../../../packages/core/brief.js'
import { type Init, type Provider, api, field, model, money, Dialog } from './shared.js'
import { Color } from './Color.js'
import mark from '../../../../demo/mark.svg'
import './guide.css'

type Props = {
  init: Init
  open: (key: string) => Promise<void>
  dialog: (s: string) => void
  keys: (p?: Provider) => void
  photo: () => void
  refresh: () => Promise<void>
}
const icons = [Music2, Theater, Play, Film, Tv, Megaphone]
const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
type Step = 'idea' | 'format' | 'question' | 'review' | 'making' | 'done'
type History = { advice?: Advice; step: Step; answers: Brief['answers']; format?: Format }
export function Guide({ init, open, dialog, keys, photo, refresh }: Props) {
  const [cast, showCast] = useState<Project>()
  const [chooseCast, picker] = useState(false)
  const castProjects = init.list.filter((x) => !x.archived && (x.performance || x.repairable))
  async function enterCast(source?: Init['list'][number]) {
    if (loading) return
    read(true)
    warn('')
    try {
      const p = source
        ? await api(source.performance ? 'open' : 'recoverSong', { key: source.id })
        : await api('castStart', { brief })
      if (!p.performance || p.performance.rows.some((r) => !p.scenes[0]?.shots.some((s) => s.id === r.shot)))
        throw Error('The storyboard changed. Restore missing shots in Studio first.')
      showCast(p)
      picker(false)
      await refresh()
    } catch (e) {
      warn(String(e).split('Error: ').at(-1) || 'Unable to open song.')
    } finally {
      read(false)
    }
  }
  useEffect(() => {
    if (!init.resumeCast || sessionStorage.castOpened) return
    sessionStorage.castOpened = 'true'
    const first = castProjects.find((x) => x.performance)
    if (first) void enterCast(first)
  }, [])
  const [small, collapse] = useState(localStorage.collapsed === 'true')
  const [idea, write] = useState(''),
    [reply, say] = useState(''),
    [format, pick] = useState<Format>(),
    [more, expand] = useState(false)
  const [song, attach] = useState<Song>(),
    [loading, read] = useState(false),
    [step, go] = useState<Step>('idea'),
    [stack, remember] = useState<History[]>([])
  const [answers, answer] = useState<Brief['answers']>({}),
    [brief, change] = useState<Brief>(),
    [error, warn] = useState(''),
    [progress, report] = useState<Progress>(),
    [movie, finish] = useState<{ key: string; asset: string }>(),
    [saved, save] = useState('')
  const [mode, selectMode] = useState<Mode | undefined>(() =>
    localStorage.planner === 'Offline'
      ? 'Offline'
      : planners.find((x) => x === localStorage.planner && init.configured.includes(x)),
  )
  const [advice, setAdvice] = useState<Advice>()
  const [config, configure] = useState(false)
  const [thinking, think] = useState(false)
  const setup = config || !mode || (step === 'idea' && mode !== 'Offline' && !init.configured.includes(mode))
  function choose(m: Mode) {
    localStorage.planner = m
    selectMode(m)
    configure(false)
    setAdvice(undefined)
    warn('')
  }
  const box = useRef<HTMLTextAreaElement>(null)
  const making = step === 'making'
  const g = guides[format || 'Something else']
  const recent = init.list.filter((x) => !x.archived).slice(0, 4)
  const followups = advice?.questions.map((q, i) => ({ ...q, key: 'q' + i })) || []
  const question = advice
    ? followups.find((q) => !answers[q.key])
    : g.questions.find((q) => !answers[q.key] && !q.known?.test(idea))
  const shots = brief && brief.seconds >= 2 ? plan(brief) : []
  const needs = brief && requiredInputs(brief)
  const performance = needs?.sync || (needs?.photo && (needs.song || song || brief?.format === 'Music video'))
  const wants = requiredInputs({ idea, answers })
  const service = brief && brief.engine !== 'offline' ? model(brief.engine) : undefined
  const connected = !service || init.configured.includes(service.provider)
  const ready = init.binaries.every(Boolean) && init.encoders.includes('libx264')
  useEffect(() => window.studio.onProduction(report), [])
  useEffect(() => {
    if (step === 'idea' || step === 'question') box.current?.focus()
  }, [step, question?.key, setup, thinking])
  function back() {
    const prev = stack.at(-1)
    if (!prev) return
    say('')
    warn('')
    setAdvice(prev.advice)
    pick(prev.format)
    answer(prev.answers)
    go(prev.step)
    remember(stack.slice(0, -1))
  }
  function reset() {
    configure(false)
    setAdvice(undefined)
    pick(undefined)
    write('')
    answer({})
    say('')
    go('idea')
    remember([])
    warn('')
    attach(undefined)
    save('')
    finish(undefined)
    report(undefined)
    change(undefined)
    box.current?.focus()
  }
  async function addSong(file?: File) {
    if (loading || making) return
    read(true)
    warn('')
    try {
      const s = await (file ? window.studio.songFile(file) : api('chooseSong'))
      if (s) {
        attach(s)
        if (!format) pick('Music video')
        if (brief) change({ ...brief, audio: 'song', seconds: s.duration / 1000, edits: undefined })
      }
    } catch {
      warn('Choose a song between 2 seconds and 10 minutes. Try WAV, MP3, M4A or FLAC.')
    } finally {
      read(false)
    }
  }
  async function advance(f?: Format, a = answers, quick = false) {
    if (thinking || !mode) return
    if (mode !== 'Offline') {
      const phase = step === 'idea' && !quick ? 'interview' : 'story'
      const history = { step, answers, format, advice }
      if (step === 'question' && !quick && followups.some((q) => !a[q.key])) {
        remember([...stack, history])
        answer(a)
        say('')
        warn('')
        return
      }
      think(true)
      warn('')
      try {
        const result = await api('direct', {
          direction: {
            planner: mode,
            phase,
            idea,
            format,
            songSeconds: song ? song.duration / 1000 : undefined,
            answers: followups.filter((q) => a[q.key]).map((q) => ({ question: q.ask, answer: a[q.key] })),
          },
        })
        if (!result) return
        const kind = result.format
        const seconds = song
          ? song.duration / 1000
          : (lengthInText(idea) ?? (kind === 'Music video' ? 12 : 24))
        const engine = chooseEngine(result, init.configured, [idea, ...Object.values(a)].join(' '))
        change({
          idea: idea.trim(),
          answers: a,
          format: kind,
          seconds,
          engine,
          audio: song ? 'song' : 'score',
          requirePhoto: result.extras.includes('photo') || advice?.extras.includes('photo'),
          requireSync: result.extras.includes('lip sync') || advice?.extras.includes('lip sync'),
          story: result.beats.length ? result.beats : undefined,
          portrait:
            /portrait|vertical|9:16/i.test(idea) ||
            (kind === 'Short / Reel' && !/horizontal|landscape|16:9/i.test(idea)),
        })
        remember([...stack, history])
        say('')
        answer(a)
        pick(kind)
        setAdvice(result)
        go(phase === 'interview' ? 'question' : 'review')
      } catch (e) {
        warn(String(e).split('Error: ').at(-1) || 'Planning failed.')
      } finally {
        think(false)
        await refresh()
      }
      return
    }
    warn('')
    say('')
    remember([...stack, { step, answers, format }])
    answer(a)
    pick(f)
    if (!f) {
      go('format')
      return
    }
    if (!quick && guides[f].questions.some((q) => !a[q.key] && !q.known?.test(idea))) {
      go('question')
      return
    }
    const filled = { ...a }
    for (const q of guides[f].questions)
      if (!filled[q.key] && !q.known?.test(idea)) filled[q.key] = q.options[0]
    change({
      format: f,
      idea: idea.trim(),
      answers: filled,
      seconds: song ? song.duration / 1000 : (lengthInText(idea) ?? (f === 'Music video' ? 12 : 24)),
      engine: 'offline',
      audio: song ? 'song' : 'score',
      portrait:
        /portrait|vertical|9:16/i.test(idea) ||
        (f === 'Short / Reel' && !/horizontal|landscape|16:9/i.test(idea)),
    })
    go('review')
  }
  function next(quick = false) {
    if (/sk-(?:proj-)?[\w-]{20,}|AIza[\w-]{20,}/i.test(idea + reply)) {
      warn('That looks like a private key. Remove it and use API keys & models.')
      return
    }
    if (!idea.trim()) {
      box.current?.focus()
      warn('Describe what you’d like to see, or try an example.')
      return
    }
    if (step === 'question' && question)
      advance(format, reply.trim() ? { ...answers, [question.key]: reply.trim() } : answers, quick)
    else advance(format || identify(idea) || (quick ? 'Something else' : undefined), {}, quick)
  }
  async function make() {
    if (!brief || making) return
    if (!ready) {
      dialog('Setup')
      return
    }
    if (brief.edits?.some((x) => !x.trim())) {
      warn('Fill in every shot description first.')
      return
    }
    if (!connected) {
      keys(service?.provider)
      return
    }
    warn('')
    report(undefined)
    go('making')
    try {
      const result = await api('produce', { brief })
      if (result) {
        finish(result)
        go('done')
      } else go('review')
    } catch (e) {
      warn(String(e).split('Error: ').at(-1) || 'Please try again.')
      go('review')
    } finally {
      await refresh()
    }
  }
  const add = (
    <button type="button" className="attachSound" disabled={loading} onClick={() => void addSong()}>
      {song ? <AudioLines /> : <Plus />}
      {loading ? (
        'Reading song…'
      ) : song ? (
        <span>
          {song.name} · {clock(song.duration / 1000)}
        </span>
      ) : (
        'Add song'
      )}
    </button>
  )
  const example = () => {
    const f = format || 'Music video'
    pick(f)
    write(guides[f].example)
    warn('')
    box.current?.focus()
  }
  const formatButtons = (all = false) => (
    <div className="formatButtons">
      {formats.slice(0, all ? formats.length : 6).map((f, i) => {
        const Icon = icons[i] || Video
        return (
          <button
            type="button"
            key={f}
            aria-pressed={format === f}
            onClick={() => {
              expand(false)
              if (step === 'format') advance(f)
              else {
                pick(f === format ? undefined : f)
                box.current?.focus()
              }
            }}
          >
            <Icon />
            {f}
          </button>
        )
      })}
      {!all && (
        <button type="button" aria-label="More formats" title="More formats" onClick={() => expand(true)}>
          <Ellipsis />
        </button>
      )}
    </div>
  )
  return (
    <div className={'guideHome' + (small ? ' collapsed' : '')}>
      {cast && (
        <Cast
          initial={cast}
          open={open}
          close={() => {
            showCast(undefined)
            void refresh()
          }}
          init={init}
          refresh={refresh}
        />
      )}
      {chooseCast && (
        <Dialog title="Cast & song projects" close={() => picker(false)}>
          <p>
            Resume a performance or make a free copy of an older song plan. The copy keeps your recording,
            timing, shot descriptions and library. Your original edit and spending history stay intact.
          </p>
          {castProjects.map((x) => (
            <button
              key={x.id}
              type="button"
              disabled={loading}
              className="outline"
              style={{ width: '100%', marginBottom: 10, whiteSpace: 'normal' }}
              onClick={() => enterCast(x)}
            >
              {x.performance ? 'Resume' : 'Set up a copy'} · {x.name}
            </button>
          ))}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
      <div className="guideRail" inert={making || loading || thinking}>
        <div className="railBrand">
          <div className="logo">
            <img src={mark} alt="" />
            OpenFrame
          </div>
          <button
            type="button"
            aria-label="Toggle sidebar"
            onClick={() => {
              localStorage.collapsed = String(!small)
              collapse(!small)
            }}
          >
            <PanelLeft />
          </button>
        </div>
        <button type="button" className="active" title="Create" onClick={reset}>
          <SquarePen />
          <span>Create</span>
        </button>
        <button type="button" title="Projects" onClick={() => dialog('Projects')}>
          <FolderOpen />
          <span>Projects</span>
        </button>
        <button type="button" title="Studio" onClick={() => dialog('Studio')}>
          <Clapperboard />
          <span>Studio</span>
        </button>
        <button type="button" title="Photo to video" className="startPhoto" onClick={photo}>
          <ImagePlay />
          <span>Photo to video</span>
        </button>
        <button type="button" title="API keys & models" onClick={() => keys()}>
          <KeyRound />
          <span>API keys & models</span>
        </button>
        <div className="recents">
          {recent.length > 0 && <small>Recent projects</small>}
          {recent.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.name}
              aria-label={'Continue ' + p.name}
              onClick={() => open(p.id)}
            >
              <Film />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <Color />
        <button type="button" title="Setup & tutorial" onClick={() => dialog('Setup')}>
          <CircleHelp />
          <span>Setup & tutorial</span>
        </button>
      </div>
      <section
        aria-label="Movie guide"
        className={'canvas ' + (setup ? 'choosing' : step)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!setup && !thinking && (step === 'idea' || step === 'review') && e.dataTransfer.files.length)
            void addSong(e.dataTransfer.files[0])
        }}
      >
        {step === 'idea' && !thinking && castProjects.length > 0 && (
          <button
            className="castEntry"
            type="button"
            onClick={() => {
              warn('')
              picker(true)
            }}
          >
            <AudioLines />
            Cast & song projects
          </button>
        )}
        <div className="headland" />
        <div className="skyDrift" aria-hidden="true" />
        {!setup && step === 'idea' && (
          <button
            type="button"
            className="modeSwitch"
            disabled={thinking || loading}
            onClick={() => configure(true)}
          >
            {mode === 'Offline' ? 'Offline · Add AI' : mode + ' · AI guide'} <ChevronDown />
          </button>
        )}
        {setup ? (
          <PlannerSetup init={init} mode={mode} refresh={refresh} choose={choose} />
        ) : thinking ? (
          <div className="guideContent guideSheet progressSheet" role="status">
            <LoaderCircle />
            <h2>
              {mode} is planning your {format?.toLowerCase() || 'video'}…
            </h2>
            <p>Only text is shared. No footage is being generated.</p>
          </div>
        ) : (
          <>
            {stack.length > 0 && !making && step !== 'done' && (
              <button type="button" className="backGuide" disabled={loading} onClick={back}>
                <ArrowLeft />
                Back
              </button>
            )}
            <div className="guideContent" key={step + (question?.key || '')}>
              {step === 'idea' && (
                <>
                  <h1>What are we building?</h1>
                  <div className="promptBox">
                    <textarea
                      ref={box}
                      aria-label="Describe your idea"
                      rows={2}
                      maxLength={600}
                      placeholder={format ? g.example : 'Describe the video you want to make…'}
                      {...field(idea, write)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !loading) {
                          e.preventDefault()
                          next()
                        }
                      }}
                    />
                    <div className="composerTools">
                      {add}
                      {song && (
                        <button type="button" aria-label="Remove song" onClick={() => attach(undefined)}>
                          <X />
                        </button>
                      )}
                      <div className="flexSpace" />
                      {!idea.trim() ? (
                        <button type="button" onClick={example}>
                          <Dices />
                          Try an example
                        </button>
                      ) : (
                        <button type="button" disabled={loading} onClick={() => next(true)}>
                          Choose for me
                        </button>
                      )}
                      <button type="button" className="goGuide" disabled={loading} onClick={() => next()}>
                        Start
                        <ArrowRight />
                      </button>
                    </div>
                  </div>
                  {(wants.sync || wants.photo || song || format === 'Music video') && (
                    <button
                      type="button"
                      className="formatNote"
                      disabled={loading}
                      onClick={() => {
                        if (/sk-(?:proj-)?[\w-]{20,}|AIza[\w-]{20,}/i.test(idea))
                          return warn('Remove the key and use API keys & models.')
                        remember([...stack, { step, answers, format }])
                        change({
                          idea: idea.trim() || 'Music performance',
                          format: format || 'Music video',
                          answers,
                          seconds: song ? song.duration / 1000 : 12,
                          engine: 'offline',
                          audio: song ? 'song' : 'silent',
                          portrait: /9:16|vertical/i.test(idea),
                          requireSync: true,
                          requirePhoto: true,
                        })
                        go('review')
                      }}
                    >
                      Set up avatars & lip sync without an AI planning call →
                    </button>
                  )}
                  {formatButtons()}
                  {format && (
                    <button className="formatNote" type="button" onClick={() => pick(undefined)}>
                      {format} selected ·{' '}
                      {song ? 'I’ll use the full song.' : 'Describe your idea and press Start.'} <X />
                    </button>
                  )}
                  {more && (
                    <Dialog title="What are you making?" close={() => expand(false)}>
                      {formatButtons(true)}
                    </Dialog>
                  )}
                </>
              )}
              {(step === 'format' || step === 'question') && (
                <div className="conversation">
                  <div className="yourIdea">
                    <span>{idea}</span>
                    {Object.values(answers).map((a, i) => (
                      <span key={i}>{a}</span>
                    ))}
                  </div>
                  {advice && brief && (
                    <Requirements
                      compact
                      init={init}
                      ready={ready}
                      refresh={refresh}
                      brief={brief}
                      advice={advice}
                    />
                  )}
                  <div aria-live="polite" className="askGuide">
                    <img src={mark} alt="" />
                    {step === 'format' ? 'Which format fits your idea?' : question?.ask}
                  </div>
                  {step === 'format'
                    ? formatButtons(true)
                    : question && (
                        <>
                          <div className="formatButtons">
                            {question.options.map((o) => (
                              <button
                                key={o}
                                type="button"
                                onClick={() => advance(format, { ...answers, [question.key]: o })}
                              >
                                {o}
                              </button>
                            ))}
                          </div>
                          <div className="promptBox">
                            <textarea
                              ref={box}
                              aria-label="Your answer"
                              rows={2}
                              placeholder="Or tell me in your own words…"
                              maxLength={160}
                              {...field(reply, say)}
                              onKeyDown={(e) => {
                                if (
                                  e.key === 'Enter' &&
                                  !e.shiftKey &&
                                  !e.nativeEvent.isComposing &&
                                  reply.trim()
                                ) {
                                  e.preventDefault()
                                  next()
                                }
                              }}
                            />
                            <div className="composerTools">
                              <button type="button" onClick={() => next(true)}>
                                Choose for me
                              </button>
                              <div className="flexSpace" />
                              <button
                                type="button"
                                className="goGuide"
                                disabled={!reply.trim()}
                                onClick={() => next()}
                              >
                                Next
                                <ArrowRight />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                </div>
              )}
              {step === 'review' && brief && (
                <div className="guideSheet">
                  <h2>{advice ? advice.planner + '’s shot plan' : 'Here’s the plan'}</h2>
                  <p className="planIdea">{idea}</p>
                  {Object.keys(brief.answers).length > 0 && <p>{Object.values(brief.answers).join(' · ')}</p>}
                  {performance ? (
                    <>
                      <div className="castIntro">
                        <strong>
                          {needs?.sync
                            ? 'Your song → avatar photos → motion → lip sync'
                            : 'Your song → avatar photos → motion'}
                        </strong>
                        <p>
                          Attach your recording. Next, add a photo for each performer and assign them to the
                          timed shots. You can listen and rearrange the cast for free. Each AI step needs
                          separate approval.
                        </p>
                        <div className="row">
                          {add}
                          <label>
                            Frame
                            <select
                              value={String(brief.portrait)}
                              onChange={(e) => change({ ...brief, portrait: e.target.value === 'true' })}
                            >
                              <option value="false">Wide · 16:9</option>
                              <option value="true">Vertical · 9:16</option>
                            </select>
                          </label>
                          <button
                            className="goGuide"
                            type="button"
                            disabled={loading || !song || !ready}
                            onClick={() => enterCast()}
                          >
                            Set up cast for free <ArrowRight />
                          </button>
                        </div>
                        {!ready && (
                          <button type="button" onClick={() => dialog('Setup')}>
                            Install video tools
                          </button>
                        )}
                      </div>
                      {advice && (
                        <Requirements
                          init={init}
                          ready={ready}
                          refresh={refresh}
                          brief={brief}
                          advice={advice}
                        />
                      )}
                    </>
                  ) : needs?.photo ? (
                    <div className="castIntro">
                      <p>This idea needs an image. Add it as the first frame before making video.</p>
                      <button type="button" onClick={photo}>
                        Photo to video
                      </button>
                      <button type="button" onClick={() => change({ ...brief, requireSync: true })}>
                        Use a recording and lip sync
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="outline"
                        onClick={() =>
                          change({
                            ...brief,
                            requireSync: true,
                            audio: song ? 'song' : 'silent',
                            seconds: song ? song.duration / 1000 : brief.seconds,
                          })
                        }
                      >
                        Add avatars & lip sync
                      </button>
                      <div className="reviewFields">
                        <label>
                          Length in seconds
                          <input
                            type="number"
                            min="2"
                            max="600"
                            step="any"
                            disabled={brief.audio === 'song'}
                            value={brief.seconds || ''}
                            onChange={(e) =>
                              change({ ...brief, seconds: Math.min(600, +e.target.value), edits: undefined })
                            }
                          />
                        </label>
                        <label>
                          Screen
                          <select
                            value={String(brief.portrait)}
                            onChange={(e) => change({ ...brief, portrait: e.target.value === 'true' })}
                          >
                            <option value="false">Wide · 16:9</option>
                            <option value="true">Vertical · 9:16</option>
                          </select>
                        </label>
                        <label>
                          Sound
                          <select
                            value={brief.audio}
                            onChange={(e) =>
                              change({
                                ...brief,
                                audio: e.target.value as Brief['audio'],
                                seconds:
                                  e.target.value === 'song' && song ? song.duration / 1000 : brief.seconds,
                                edits: undefined,
                              })
                            }
                          >
                            {song && <option value="song">My song</option>}
                            <option value="score">Sample music</option>
                            <option value="silent">No music</option>
                          </select>
                        </label>
                        {add}
                      </div>
                      <label>
                        How should I make the visuals?
                        <select
                          value={brief.engine}
                          onChange={(e) => change({ ...brief, engine: e.target.value as Brief['engine'] })}
                        >
                          {engines.map((v) => (
                            <option key={v} value={v}>
                              {v === 'offline'
                                ? 'Free illustrated draft · On this computer'
                                : (model(v).output === 'image' ? 'AI stills' : 'AI video') +
                                  ' · ' +
                                  model(v).title +
                                  ' via ' +
                                  model(v).provider}
                            </option>
                          ))}
                        </select>
                      </label>
                      {advice && (
                        <Requirements
                          init={init}
                          ready={ready}
                          refresh={refresh}
                          brief={brief}
                          advice={advice}
                          update={(extras) => {
                            setAdvice({ ...advice, extras })
                            change({
                              ...brief,
                              requireSync: extras.includes('lip sync'),
                              requirePhoto: extras.includes('photo'),
                            })
                          }}
                        />
                      )}
                      {brief.seconds >= 2 ? (
                        <>
                          <p>
                            {service
                              ? (shots[0].seconds ? shots.length + ' × ' + shots[0].seconds + ' s · ' : '') +
                                service.unit +
                                ' · ' +
                                money(quote(brief).cost) +
                                ' total estimate. Only shot descriptions are sent. You’ll confirm before spending.'
                              : 'A moving sketch of a city, coast or mountains, chosen by keywords. For scenes with specific people or actions, choose AI video.'}
                          </p>
                          <details>
                            <summary>
                              {shots.length} {shots.length === 1 ? 'shot' : 'shots'} · Review or edit
                              descriptions <ChevronDown />
                            </summary>
                            <div className="shotPlan">
                              {shots.map((shot, i) => (
                                <label key={i}>
                                  {i + 1} · {shot.title}
                                  <textarea
                                    rows={3}
                                    maxLength={900}
                                    value={brief.edits?.[i] ?? shot.prompt}
                                    onChange={(e) =>
                                      change({
                                        ...brief,
                                        edits: shots.map((x, j) =>
                                          i === j ? e.target.value : (brief.edits?.[j] ?? x.prompt),
                                        ),
                                      })
                                    }
                                  />
                                </label>
                              ))}
                            </div>
                          </details>
                          <div className="composerTools">
                            {progress?.key && (
                              <button type="button" onClick={() => open(progress.key!)}>
                                Open partial project
                              </button>
                            )}
                            <div className="flexSpace" />
                            <button
                              type="button"
                              className="goGuide"
                              disabled={loading || (needs?.song && brief.audio !== 'song')}
                              onClick={make}
                            >
                              {needs?.song && brief.audio !== 'song'
                                ? 'Attach your recording'
                                : connected
                                  ? 'Make my ' +
                                    (brief.format === 'Something else' ? 'video' : brief.format.toLowerCase())
                                  : 'Connect ' + service?.provider}
                              <ArrowRight />
                            </button>
                          </div>
                        </>
                      ) : (
                        <p role="alert">Enter a length between 2 and 600 seconds.</p>
                      )}
                    </>
                  )}{' '}
                </div>
              )}
              {making && (
                <div className="guideSheet progressSheet" role="status">
                  <LoaderCircle />
                  <h2>{progress?.message || 'Preparing your movie'}</h2>
                  <progress max={1} value={progress?.fraction || 0} />
                  <button type="button" onClick={() => api('stopMovie')}>
                    Stop after this step
                  </button>
                </div>
              )}
              {movie && step === 'done' && (
                <div className="guideSheet finished">
                  <div className="row spread">
                    <h2>Your first cut</h2>
                    <button
                      type="button"
                      onClick={() => {
                        go('review')
                        report(undefined)
                        save('')
                        finish(undefined)
                      }}
                    >
                      <ArrowLeft />
                      Change plan
                    </button>
                  </div>
                  <video
                    controls
                    playsInline
                    src={'studio://' + movie.key + '/' + movie.asset + '/proxy.mp4'}
                  />
                  <div className="composerTools">
                    <button type="button" onClick={reset}>
                      Start over
                    </button>
                    <div className="flexSpace" />
                    <button type="button" onClick={() => open(movie.key)}>
                      <Scissors />
                      Edit in Studio
                    </button>
                    <button
                      type="button"
                      className="goGuide"
                      onClick={async () => {
                        const dest = await api('saveMovie', movie)
                        if (dest) save(dest)
                      }}
                    >
                      {saved ? <Check /> : <Download />}
                      {saved ? 'Saved · Save again' : 'Save MP4'}
                    </button>
                  </div>
                </div>
              )}
              {!ready && step !== 'review' && (
                <button type="button" className="formatNote" onClick={() => dialog('Setup')}>
                  Install FFmpeg and FFprobe before making a movie →
                </button>
              )}
              {error && (
                <div role="alert" className="guideError">
                  {error}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
