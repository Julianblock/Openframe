import { useState, useEffect, useRef } from 'react'
import { ArrowUp, X, SlidersHorizontal } from 'lucide-react'
import { type Provider, type Session, api, field, tc, duration, placement, id } from './shared.js'
import { modify } from './Timeline.js'
import { Mark } from './Connections.js'
type Message = { self?: boolean; text: string; action?: string; clip?: string; before?: string; at?: number }
const intents: [RegExp, string][] = [
  [/voice clon|clone.*voice|omnivoice|voice studio/i, 'Voice'],
  [/lip.?sync|dubb/i, 'Lip sync'],
  [/api.?key|provider|integration/i, 'Provider Integrations'],
  [/setup|set up/i, 'Setup'],
  [/tutorial|tour/i, 'Tour'],
  [/story.?board|shot list/i, 'Storyboard'],
  [/screenplay|script/i, 'Script'],
  [/asset|library|media bin/i, 'Asset Library'],
  [/song|music|audio|beat/i, 'Audio'],
  [/cost|budget|spend/i, 'Cost Analytics'],
  [/models?/i, 'Model Catalog'],
  [/queue|generation history/i, 'Generation Queue'],
  [/export|render/i, 'Export'],
  [/editor|timeline|studio/i, 'Studio'],
  [/appearance|palette|colou?r/i, 'Appearance'],
]
export function Assistant({
  s,
  pages,
  close,
  navigate,
}: {
  s: Session
  pages: string[]
  close: () => void
  navigate: (p: string) => void
}) {
  const [draft, D] = useState(''),
    [messages, M] = useState<Message[]>([]),
    [busy, B] = useState(false),
    [config, C] = useState(false),
    [model, L] = useState(localStorage.ollamaTag || '')
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    log.current?.scrollTo({
      top: log.current.scrollHeight,
      behavior:
        document.documentElement.dataset.pause === 'true' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
    })
  }, [messages, busy])
  function reply(text: string, extra: Partial<Message> = {}) {
    M((old) => [...old, { text, ...extra }])
  }
  async function ask(value: string) {
    const q = value.trim()
    if (!q || busy) return
    D('')
    reply(q, { self: true })
    const jump = q.match(/(?:seek|go|jump|move.*playhead).*?(\d+\.?\d*)\s*(s|sec|second)/i)
    if (jump) {
      const at = Math.min(duration(s.p), Math.round(Number(jump[1]) * 1000))
      navigate('Studio')
      s.seek(at)
      reply('Moved the playhead to ' + tc(at) + '.')
      return
    }
    const edit = q.match(/^(?:please )?(split|duplicate|delete|fade|cut)\b/i)
    if (edit) {
      const clip =
        s.selected[0] || s.p.clips.find((c) => s.time >= c.start && s.time < c.start + c.length)?.id
      if (!clip) {
        reply('Select a clip first, then ask again.')
        return
      }
      const c = s.p.clips.find((c) => c.id === clip)
      if (!c) {
        reply('Select a clip first.')
        return
      }
      const op = edit[1].toLowerCase().replace('cut', 'split')
      if (s.p.tracks.find((t) => t.id === c.track)?.lock) {
        reply('That track is locked. Unlock it to edit.')
        return
      }
      if (op === 'split' && (s.time - c.start < 40 || c.start + c.length - s.time < 40)) {
        reply('Move the playhead inside the clip to split it.')
        return
      }
      reply(
        'Ready to ' +
          op +
          ' “' +
          (s.snap.assets.find((a) => a.id === c.asset)?.name || c.text) +
          '”' +
          (op === 'split' ? ' at ' + tc(s.time) : op === 'fade' ? ' over the final half second' : '') +
          '.',
        { action: op, clip, before: JSON.stringify(c), at: s.time },
      )
      return
    }
    if (/^(how|what|can i|help)/i.test(q) && /split|trim|cut/i.test(q)) {
      reply(
        'Right-click a clip where you want to cut and choose Split here. For a precise trim, select a clip and change Source in or Duration.',
      )
      return
    }
    if (/(photo|image|picture).*(video|move|motion|animate)|animate.*(photo|picture|image)/i.test(q)) {
      s.tools('Shot')
      reply(
        'Drop a picture on the preview. Describe the action under AI motion or choose Pan & zoom for a free clip.',
      )
      return
    }
    if (/transition|dissolve/i.test(q)) {
      s.tools('Transition')
      reply('Choose two neighboring shots and click a transition to try it. Undo restores the previous cut.')
      return
    }
    const providers: [RegExp, Provider, string][] = [
      [
        /open\s?ai|chatgpt|sora/i,
        'OpenAI',
        'Use a platform API key for still images. Sora was retired. Choose Veo or Omni Flash for video.',
      ],
      [
        /gemini|nano banana|google ai studio|omni flash/i,
        'Gemini',
        'Use a Google AI Studio key for Omni Flash video or Nano Banana images.',
      ],
      [
        /runway|kling|seedance/i,
        'Runway',
        'Use a Runway developer key for Gen-4.5, Kling, Seedance, Wan or Veo.',
      ],
      [
        /veo|fal\.ai|\bwan\b/i,
        'fal.ai',
        'Veo and Wan are available through fal.ai or Runway. Choose Video in Generate to see both options.',
      ],
      [
        /elevenlabs/i,
        'ElevenLabs',
        'Paste the ElevenLabs key here and use an authorized voice ID in Generate.',
      ],
      [/sync labs/i, 'Sync Labs', 'Connect your Sync Labs account here for lip sync.'],
    ]
    const found = providers.find(([pattern]) => pattern.test(q))
    if (found && !/^(write|draft|suggest|describe|generate)/i.test(q)) {
      reply(found[2] + ' I opened the account settings. Click Paste, then Save key. Never put a key in chat.')
      s.openProviders(found[1])
      return
    }
    const name =
      intents.find(([pattern]) => pattern.test(q))?.[1] ||
      pages.find((x) => q.toLowerCase().includes(x.toLowerCase()))
    if (name && !/^(how|what|why|suggest|write|explain)/i.test(q)) {
      navigate(name)
      reply('Opened ' + name + '.')
      return
    }
    if (/summar|about.*project|duration|how long/i.test(q)) {
      reply(
        s.p.name +
          ' has ' +
          s.p.clips.length +
          ' clips across ' +
          s.p.tracks.length +
          ' tracks, lasting ' +
          (duration(s.p) / 1000).toFixed(2) +
          ' seconds.',
      )
      return
    }
    if (!model) {
      reply(
        'I can open workspaces, seek, summarize your cut or propose a split, fade, duplicate or deletion. For open-ended questions, choose a local Ollama model above.',
      )
      return
    }
    B(true)
    try {
      const text = await api('suggest', {
        key: s.p.id,
        name: model,
        text:
          'You assist a film editor in OpenFrame Studio. Give concise instructions. You cannot perform actions. Current duration in ms: ' +
          duration(s.p) +
          '. Recent conversation: ' +
          JSON.stringify(messages.slice(-6).map((x) => [x.self ? 'user' : 'assistant', x.text])) +
          '\nQuestion: ' +
          q,
      })
      reply(text || 'No message sent.')
    } catch {
      reply('No response from Ollama. Check the server and installed model tag.')
    } finally {
      B(false)
    }
  }
  function apply(m: Message) {
    const current = s.p.clips.find((c) => c.id === m.clip)
    if (
      !current ||
      m.before !== JSON.stringify(current) ||
      s.p.tracks.find((t) => t.id === current.track)?.lock
    ) {
      reply('That clip changed. Select the clip and ask again.')
      return
    }
    if (m.action === 'fade')
      s.edit((p) => {
        const c = p.clips.find((x) => x.id === m.clip)!
        if (!p.tracks.find((t) => t.id === c.track)?.lock) c.fadeOut = Math.min(500, c.length - c.fadeIn)
      })
    else modify({ ...s, time: m.at!, selected: [current.id] }, m.action === 'duplicate' ? 'copy' : m.action!)
    M((rows) =>
      rows.map((row) => (row === m ? { text: 'Edit requested. Review the timeline or use Undo.' } : row)),
    )
    navigate('Studio')
  }
  return (
    <aside className="assistant">
      <header>
        <Mark name="Demo" />
        <b>Assistant</b>
        <div className="grow" />
        <button type="button" title="Chat model" onClick={() => C(!config)}>
          <SlidersHorizontal />
        </button>
        <button type="button" title="Close assistant" onClick={close}>
          <X />
        </button>
      </header>
      {config && (
        <div className="chatConfig">
          <label>
            Ollama model tag
            <input
              placeholder="Installed local model"
              {...field(model, (x) => {
                L(x)
                localStorage.ollamaTag = x
              })}
            />
          </label>
          <small>
            Leave blank for offline commands. Ollama receives your question and recent chat after
            confirmation.
          </small>
        </div>
      )}
      <div className="chatlog" ref={log} aria-live="polite">
        <h3>Where do you want to start?</h3>
        <p>I can take you around the studio or help with the current cut.</p>
        {[
          'Summarize my project',
          'Show my API keys',
          'Where is Veo?',
          'Go to 2 seconds',
          'Split selected clip',
          'Open lip sync',
          'Start tutorial',
        ].map((x) => (
          <button type="button" key={x} onClick={() => ask(x)}>
            {x}
          </button>
        ))}
        {messages.map((m, i) => (
          <div className={m.self ? 'you' : 'answer'} key={i}>
            {m.text}
            {m.action && (
              <div className="row">
                <button type="button" onClick={() => apply(m)}>
                  Apply edit
                </button>
                <button type="button" onClick={() => M((rows) => rows.filter((row) => row !== m))}>
                  Dismiss
                </button>
              </div>
            )}
          </div>
        ))}
        {busy && <small>Waiting for Ollama…</small>}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void ask(draft)
        }}
      >
        <div className="row">
          <input aria-label="Ask assistant" placeholder="Ask or give a command…" {...field(draft, D)} />
          <button type="submit" className="primary" disabled={!draft.trim() || busy} title="Send">
            <ArrowUp />
          </button>
        </div>
        <small>{model ? 'Commands + Ollama · ' + model : 'Offline commands · No model required'}</small>
      </form>
    </aside>
  )
}
