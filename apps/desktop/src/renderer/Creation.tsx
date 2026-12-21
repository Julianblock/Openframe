import { useState } from 'react'
import {
  api,
  type Session,
  field,
  url,
  detect,
  assemble,
  placement,
  id,
  breakdown,
  newShot,
  type Profile,
  steps,
  insert,
} from './shared.js'
import { parseCaptions, subtitles } from '../../../../packages/core/captions.js'
import { preset } from './Inspector.js'
import { Wave } from './Timeline.js'
export function Creation({ s, name }: { s: Session; name: string }) {
  const { p, snap, edit, scene, setScene } = s,
    key = p.id,
    assets = snap.assets
  const [source, A] = useState(''),
    [lyrics, Y] = useState(''),
    [index, I] = useState(0),
    [step, U] = useState(0)
  const [llm, M] = useState(''),
    [draft, W] = useState(''),
    [busy, B] = useState(false)
  const audio = assets.filter((a) => a.kind === 'audio'),
    visual = assets.filter((a) => a.kind !== 'audio')
  const song = audio.find((x) => x.id === source) || audio[0]
  const picture = assets.find((x) => x.id === source) || visual[0]
  const audioField = (
    <label>
      Song
      <select {...field(song?.id || '', A)}>
        {audio.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  )
  const text = p.tracks.find((t) => t.kind === 'text' && !t.lock)?.id
  if (name === 'Script')
    return (
      <>
        <div className="row">
          <button
            type="button"
            className="outline"
            onClick={async () => {
              const script = await api('readText', { key })
              if (script)
                edit((d) => {
                  d.script = script
                })
            }}
          >
            Import Markdown / Fountain
          </button>
          <button type="button" onClick={() => api('writeText', { key, type: 'md', text: p.script })}>
            Save Markdown
          </button>
          <button
            type="button"
            className="primary"
            disabled={!p.script.trim()}
            onClick={() => {
              edit(breakdown)
              setScene(0)
              s.go('Storyboard')
            }}
          >
            Replace board from script
          </button>
        </div>
        <p>Start scenes with INT., EXT. or # and separate shots with blank lines.</p>
        <details>
          <summary>Draft scenes with Ollama · localhost</summary>
          <div className="row">
            <input placeholder="Installed local model tag" {...field(llm, M)} />
            <button
              type="button"
              disabled={!llm || busy}
              onClick={async () => {
                B(true)
                try {
                  const result = await api('suggest', {
                    key,
                    name: llm,
                    text:
                      'Suggest the next scene in Fountain screenplay format. Return only the scene. ' +
                      p.script,
                  })
                  if (result) W(result)
                } finally {
                  B(false)
                }
              }}
            >
              {busy ? 'Drafting…' : 'Suggest next scene'}
            </button>
          </div>
          {draft && (
            <>
              <pre>{draft}</pre>
              <button
                type="button"
                onClick={() => {
                  edit((d) => {
                    d.script += '\n\n' + draft
                  })
                  W('')
                }}
              >
                Append draft
              </button>
            </>
          )}
        </details>
        <textarea
          className="script"
          rows={23}
          {...field(p.script, (v) =>
            edit((d) => {
              d.script = v
            }),
          )}
        />
      </>
    )
  if (name === 'Audio')
    return (
      <>
        {song && (
          <div className="card">
            {audioField}
            <audio controls src={url(p, song)} />
            <div className="thumb">
              <Wave a={song} />
            </div>
            <p>
              {p.beats.length} markers ·{' '}
              {p.beats.length > 1
                ? Math.round(((p.beats.length - 1) * 60000) / (p.beats.at(-1)! - p.beats[0])) +
                  ' BPM estimate'
                : 'Analysis is optional'}
            </p>
            <div className="row">
              <button
                type="button"
                className="outline"
                onClick={() =>
                  edit((d) => {
                    d.beats = detect(song.wave)
                  })
                }
              >
                Detect transients
              </button>
              <button
                type="button"
                onClick={() =>
                  edit((d) => {
                    d.beats = [...new Set([...d.beats, s.time])].sort((a, b) => a - b)
                  })
                }
              >
                Mark playhead
              </button>
              <button type="button" onClick={() => s.add(song)}>
                Add audio
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  edit((d) => assemble(d, song, visual))
                  s.go('Studio')
                }}
              >
                Replace edit with beat cut
              </button>
            </div>
            <label>
              Markers (milliseconds)
              <textarea
                key={p.beats.join()}
                defaultValue={p.beats.join()}
                onBlur={(e) =>
                  edit((d) => {
                    d.beats = e.target.value
                      .split(',')
                      .filter(Boolean)
                      .map(Number)
                      .sort((a, b) => a - b)
                  })
                }
              />
            </label>
          </div>
        )}
        {!song && <p>Use Import to add a song or voice recording.</p>}
        <h3>Lyrics and captions</h3>
        <div className="row">
          <input placeholder="Caption at current playhead" {...field(lyrics, Y)} />
          <button
            type="button"
            className="outline"
            disabled={!lyrics || !text}
            onClick={() => {
              edit((d) => d.clips.push(placement(text!, s.time, 2000, undefined, lyrics)))
              Y('')
            }}
          >
            Add line
          </button>
        </div>
        <div className="row">
          <button
            type="button"
            disabled={!text}
            onClick={async () => {
              const raw = await api('readText', { key })
              if (raw) {
                const clips = parseCaptions(raw, text!)
                if (!clips.length) throw Error('No valid cues')
                edit((d) => d.clips.push(...clips))
              }
            }}
          >
            Import SRT / VTT
          </button>
          {['srt', 'vtt'].map((type) => (
            <button
              type="button"
              key={type}
              onClick={() => api('writeText', { key, type, text: subtitles(p.clips, type === 'vtt') })}
            >
              Export {type}
            </button>
          ))}
          <button type="button" className="primary" onClick={() => s.load(preset('lipsync-2'))}>
            Open lip sync
          </button>
        </div>
      </>
    )
  if (name === 'Storyboard') {
    const board = p.scenes[scene] || p.scenes[0],
      pos = p.scenes.indexOf(board)
    const change = (fn: (x: typeof board) => void) => edit((d) => fn(d.scenes[pos]))
    const order = (i: number, j: number) => change((x) => x.shots.splice(j, 0, x.shots.splice(i, 1)[0]))
    return (
      <>
        <div className="row">
          <input
            aria-label="Scene title"
            {...field(board.title, (v) =>
              change((x) => {
                x.title = v
              }),
            )}
          />
          <button
            type="button"
            disabled={pos === 0}
            onClick={() => {
              edit((d) => d.scenes.splice(pos - 1, 0, d.scenes.splice(pos, 1)[0]))
              setScene(pos - 1)
            }}
          >
            Move earlier
          </button>
          <button
            type="button"
            className="outline"
            onClick={() => {
              edit((d) => d.scenes.push({ id: id(), title: 'New scene', shots: [] }))
              setScene(p.scenes.length)
            }}
          >
            New scene
          </button>
          <button type="button" className="primary" onClick={() => change((b) => b.shots.push(newShot()))}>
            Add shot
          </button>
        </div>
        <div className="grid">
          {board.shots.map((shot, i) => {
            const refs = [
              ...p.characters.filter((x) => shot.people.includes(x.id)),
              ...p.locations.filter((x) => x.id === shot.place),
            ]
            const a = visual.find((a) => a.id === shot.asset)
            function patch(v: Partial<typeof shot>) {
              change((b) => Object.assign(b.shots[i], v))
            }
            return (
              <fieldset
                aria-label="Storyboard shot"
                className="card"
                key={shot.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('shot', String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const n = e.dataTransfer.getData('shot')
                  if (n) order(+n, i)
                }}
              >
                <div className="row">
                  <b>{i + 1}</b>
                  <input aria-label="Shot title" {...field(shot.title, (title) => patch({ title }))} />
                  <button type="button" disabled={!i} onClick={() => order(i, i - 1)}>
                    ←
                  </button>
                </div>
                {a && <img className="still" alt={a.name} src={url(p, a, 'thumb.jpg')} />}
                <select
                  aria-label="Shot image"
                  {...field(shot.asset || '', (asset) => patch({ asset: asset || undefined }))}
                >
                  <option value="">Choose frame</option>
                  {visual.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={4}
                  placeholder="Shot description"
                  {...field(shot.prompt, (prompt) => patch({ prompt }))}
                />
                <label>
                  Seconds
                  <input
                    type="number"
                    value={shot.seconds}
                    onChange={(e) => patch({ seconds: +e.target.value })}
                  />
                </label>
                <input placeholder="Continuity notes" {...field(shot.notes, (notes) => patch({ notes }))} />
                <select
                  aria-label="Location"
                  {...field(shot.place || '', (v) => patch({ place: v || undefined }))}
                >
                  <option value="">Location</option>
                  {p.locations.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                {p.characters.map((x) => (
                  <label className="row" key={x.id}>
                    <input
                      type="checkbox"
                      checked={shot.people.includes(x.id)}
                      onChange={(e) =>
                        patch({
                          people: e.target.checked
                            ? [...shot.people, x.id]
                            : shot.people.filter((k) => k !== x.id),
                        })
                      }
                    />
                    {x.name}
                  </label>
                ))}
                <small>Prompt guidance only unless a source image is attached. Appearance may vary.</small>
                <button
                  type="button"
                  className="outline"
                  onClick={() => {
                    const ref = refs
                      .flatMap((x) => x.refs)
                      .find((k) => assets.some((a) => a.id === k && a.kind === 'image'))
                    s.load({
                      ...preset(
                        'fal-ai/wan/v2.2-a14b/' + (ref ? 'image' : 'text') + '-to-video',
                        [
                          shot.prompt,
                          ...refs.map(
                            (x) => x.name + ', ' + x.description + ', ' + Object.values(x.details).join(', '),
                          ),
                          shot.notes,
                        ].join('. '),
                      ),
                      shot: shot.id,
                      refs: ref ? [ref] : [],
                      frames: Math.max(17, Math.min(161, Math.round(shot.seconds * 16) + 1)),
                    })
                  }}
                >
                  Compose shot
                </button>
              </fieldset>
            )
          })}
        </div>
      </>
    )
  }
  if (name === 'Workflows') {
    const flow = p.workflows[index]
    const patch = (fn: (f: typeof flow) => void) => edit((d) => fn(d.workflows[index]))
    function run() {
      const action = flow.steps[step]
      if (action === 'Render') s.openExport()
      else if (action !== 'Approval') {
        if ((action === 'Analyze beats' || action === 'Assemble') && !song) throw Error('Select a song')
        if (action === 'Insert' && !picture) throw Error('Select an asset')
        edit((d) => {
          if (action === 'Analyze beats') d.beats = detect(song.wave)
          if (action === 'Assemble') assemble(d, song, visual)
          if (action === 'Storyboard') breakdown(d)
          if (action === 'Insert') insert(d, picture, s.time)
        })
      }
      U(step + 1)
    }
    return (
      <>
        <p>Local guided sequences. Review each edit before advancing. Assembly replaces non-title clips.</p>
        <select
          aria-label="Workflow"
          value={index}
          onChange={(e) => {
            I(+e.target.value)
            U(0)
          }}
        >
          {p.workflows.map((w, i) => (
            <option key={i} value={i}>
              {w.name}
            </option>
          ))}
        </select>
        {audioField}
        <label>
          Insertion asset
          <select {...field(picture?.id || '', A)}>
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {flow.steps.map((x, i) => (
          <div className="card row" key={i}>
            {i < step ? '✓' : i + 1}
            <b>{x}</b>
            {i === step && (
              <button type="button" className="primary" onClick={run}>
                {x === 'Approval' ? 'Approve' : 'Run step'}
              </button>
            )}
          </div>
        ))}
        <div className="row">
          <select
            aria-label="Append step"
            value=""
            onChange={(e) => patch((f) => f.steps.push(steps.parse(e.target.value)))}
          >
            <option disabled value="">
              Append step
            </option>
            {steps.options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button type="button" onClick={() => patch((f) => f.steps.pop())}>
            Remove last
          </button>
          <button type="button" onClick={() => U(0)}>
            Reset
          </button>
        </div>
      </>
    )
  }
  const kind = name === 'Characters' ? 'characters' : 'locations'
  return (
    <>
      <button
        type="button"
        className="primary"
        onClick={() =>
          edit((d) => d[kind].push({ id: id(), name: 'Untitled', description: '', details: {}, refs: [] }))
        }
      >
        Add {kind.slice(0, -1)}
      </button>
      <p>
        Use references with permission. The composer uses one compatible image and includes written details in
        the prompt.
      </p>
      <div className="grid">
        {p[kind].map((x, i) => {
          function patch(fn: (a: Profile) => void) {
            edit((d) => fn(d[kind][i]))
          }
          return (
            <div className="card" key={x.id}>
              <input
                aria-label="Name"
                {...field(x.name, (v) =>
                  patch((a) => {
                    a.name = v
                  }),
                )}
              />
              <textarea
                placeholder="Description"
                {...field(x.description, (v) =>
                  patch((a) => {
                    a.description = v
                  }),
                )}
              />
              {(kind === 'characters'
                ? ['Personality', 'Appearance', 'Clothing', 'Voice profile', 'Continuity']
                : ['Architecture', 'Geography', 'Palette', 'Lighting', 'Weather', 'Continuity']
              ).map((k) => (
                <label key={k}>
                  {k}
                  <input
                    {...field(x.details[k] || '', (v) =>
                      patch((a) => {
                        a.details[k] = v
                      }),
                    )}
                  />
                </label>
              ))}
              <select
                aria-label="Attach reference"
                value=""
                onChange={(e) => patch((a) => a.refs.push(e.target.value))}
              >
                <option disabled value="">
                  Add reference
                </option>
                {visual
                  .filter((a) => !x.refs.includes(a.id))
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
              <div className="refs">
                {visual
                  .filter((a) => x.refs.includes(a.id))
                  .map((a) => (
                    <button
                      type="button"
                      title="Remove reference"
                      key={a.id}
                      onClick={() =>
                        patch((v) => {
                          v.refs = v.refs.filter((k) => k !== a.id)
                        })
                      }
                    >
                      <img width="110" alt={a.name} src={url(p, a, 'thumb.jpg')} />
                    </button>
                  ))}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
