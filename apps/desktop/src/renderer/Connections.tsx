import { useEffect, useState } from 'react'
import {
  ChevronDown,
  KeyRound,
  ClipboardPaste,
  ExternalLink,
  Check,
  Search,
  ShieldCheck,
  Globe,
  AudioLines,
  HardDrive,
  FileInput,
} from 'lucide-react'
import { api, type Init, type Provider, models, providers, field } from './shared.js'
import logo from '../../../../demo/mark.svg'
const files = import.meta.glob('./marks/*.svg', { eager: true, import: 'default' }) as Record<string, string>
const marks: Record<string, string> = {
  Gemini: 'gemini-color',
  OpenAI: 'openai',
  Runway: 'runway',
  'fal.ai': 'fal-color',
  ElevenLabs: 'elevenlabs',
  'Vertex AI': 'vertexai-color',
  Replicate: 'replicate',
  ComfyUI: 'comfyui-color',
  'Sync Labs': 'sync',
  Ollama: 'ollama',
}
export function Mark({ name }: { name: string }) {
  const src = name === 'Demo' ? logo : files['./marks/' + marks[name] + '.svg']
  return (
    <span className="mark">
      {src ? <img src={src} alt="" /> : name === 'OmniVoice' ? <AudioLines /> : <Globe />}
    </span>
  )
}
const descriptions: Record<Provider | string, [string, string]> = {
  Gemini: [
    'Google · Omni Flash video, Nano Banana images, AI planning',
    'Use a Google AI Studio API key. Choose Omni Flash to make a video. For Veo 3.1, use a Runway or fal.ai key.',
  ],
  OpenAI: [
    'GPT Image · Flare and Sunburst, AI planning',
    'Create an API key on the OpenAI platform and set up API billing. A ChatGPT subscription is separate. OpenAI has discontinued the Sora API.',
  ],
  Runway: [
    'Gen-4.5, Veo, Kling, Seedance, Wan',
    'Open Runway Dev, create a project and copy a key from API Keys. Use your Runway credits for any model listed here, including Kling.',
  ],
  'fal.ai': [
    'Veo, Wan, FLUX and Stable Audio',
    'Sign in to fal.ai, create an API key and copy the whole code. Choose Veo 3.1 Fast for a movie from a description, or animate an image with Veo 3.1.',
  ],
  Replicate: ['FLUX image generation', 'Use your Replicate API token to generate stills with FLUX schnell.'],
  'Sync Labs': [
    'Lip sync & dubbing',
    'Paste a Sync API key to use Lipsync 2, Lipsync 2 Pro or Sync 3. Check alignment locally before uploading.',
  ],
  ElevenLabs: [
    'Voice synthesis',
    'Paste your API key and enter a voice ID you are authorized to use in Generate.',
  ],
  'Vertex AI': [
    'Imagen 4 Fast',
    'This is the advanced Google Cloud connection. For a Google AI Studio key, select Gemini above. Use a short-lived Google Cloud OAuth token. Supply your project ID when generating. Reimport expired tokens.',
  ],
  ComfyUI: [
    'Custom image graphs',
    'Start ComfyUI on port 8188. Import a trusted API JSON graph with {{prompt}} in the positive CLIPTextEncode field.',
  ],
  'Local HTTP': [
    'Custom image endpoint',
    'POST a JSON prompt to http://127.0.0.1:8189/generate. Your server should return a PNG or JPEG.',
  ],
  Demo: ['Offline sample frames', 'Uses prebuilt images. No key or network required.'],
  OmniVoice: [
    'Local voice cloning',
    'Use clean speech with permission. Published weights are for noncommercial use only. Install from the source checkout with Git, curl and uv.',
  ],
  Ollama: [
    'Script & assistant',
    'Start Ollama on port 11434 and enter an installed model tag in the assistant or Script. Check local-only operation before using private material.',
  ],
}
type ConnectionsProps = {
  init: Init
  refresh: () => Promise<void>
  focus?: Provider
  choose?: (key: string) => void
}
const cloud = providers.filter((x) => !['Demo', 'ComfyUI', 'OmniVoice', 'Local HTTP'].includes(x))
const local = [...providers.filter((x) => !cloud.includes(x)), 'Ollama']
export function Account({
  provider,
  init,
  refresh,
  close,
}: { provider: Provider; close: () => void } & ConnectionsProps) {
  return (
    <div className="setup">
      <div className="row">
        <Mark name={provider} />
        <h3>{provider}</h3>
      </div>
      <p>{descriptions[provider][1]}</p>
      <p>
        The key connects your account. Saving it costs nothing. You will review any paid request separately.
      </p>
      <KeyEditor provider={provider} init={init} refresh={refresh} />
      <button
        type="button"
        className={init.configured.includes(provider) ? 'primary' : 'outline'}
        onClick={close}
      >
        Back to my shot
      </button>
    </div>
  )
}
export function KeyEditor({ provider, init, refresh }: { provider: Provider } & ConnectionsProps) {
  const [pending, P] = useState(false),
    [busy, B] = useState(''),
    [message, M] = useState('')
  const set = init.configured.includes(provider)
  useEffect(
    () => () => {
      void api('credential', { provider, type: 'forget' })
    },
    [provider],
  )
  async function act(type: string) {
    if (busy) return
    B(type)
    M('')
    try {
      const status = await api('credential', { provider, type })
      if (status === 'Cancelled') return
      if (type === 'paste') P(true)
      if (['clear', 'install', 'save', 'forget'].includes(type)) {
        P(false)
        await refresh()
      }
      M(status)
    } catch (e) {
      M(String(e).replace(/.*Error: /, ''))
    } finally {
      B('')
    }
  }
  const graph = provider === 'ComfyUI'
  return (
    <div className="keyEditor">
      {!graph && (
        <>
          <div className="row spread">
            <b>{provider === 'Vertex AI' ? 'Access token' : provider + ' API key'}</b>
            <button type="button" className="getKey" disabled={!!busy} onClick={() => act('portal')}>
              {provider === 'Vertex AI' ? 'Token instructions' : 'Get a key'} <ExternalLink />
            </button>
          </div>
          <div className="row">
            <input
              type="password"
              aria-label={provider + ' key'}
              autoComplete="off"
              readOnly
              value={pending || set ? '••••••••••••••••' : ''}
              placeholder="Paste your key here"
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
                  e.preventDefault()
                  void act('paste')
                }
              }}
              onPaste={(e) => {
                e.preventDefault()
                void act('paste')
              }}
            />
            <button type="button" className="outline" disabled={!!busy} onClick={() => act('paste')}>
              <ClipboardPaste />
              Paste
            </button>
          </div>
          <small>
            {pending
              ? 'Unsaved key · Save within five minutes.'
              : set
                ? 'Saved on this computer. Paste a new key to replace it.'
                : 'Copy the key from your account. Click Paste, confirm, then Save key.'}
          </small>
        </>
      )}
      <div className="row keyActions">
        {!graph && (
          <>
            <button
              type="button"
              className="primary"
              disabled={!!busy || !pending}
              onClick={() => act('save')}
            >
              Save key
            </button>
            <button
              type="button"
              className="outline"
              disabled={!!busy || (!set && !pending)}
              onClick={() => act(pending ? 'testDraft' : 'test')}
            >
              {busy.startsWith('test') ? 'Checking…' : 'Test connection'}
            </button>
          </>
        )}
        <button type="button" disabled={!!busy} onClick={() => act('install')}>
          <FileInput />
          {graph ? 'Import graph' : 'Import key'}
        </button>
        {(pending || set) && (
          <button type="button" disabled={!!busy} onClick={() => act(pending ? 'forget' : 'clear')}>
            {pending ? 'Discard' : graph ? 'Remove graph' : 'Remove key'}
          </button>
        )}
      </div>
      {message && <p role="status">{message}</p>}
    </div>
  )
}
export function Credentials({ init, refresh, focus, choose }: ConnectionsProps) {
  const [q, F] = useState(''),
    [tab, T] = useState('All'),
    [open, O] = useState<string>(focus || '')
  const shown = (group: string[], category: string) =>
    group
      .filter(
        (n) =>
          (tab === 'All' || tab === category) &&
          [
            n,
            descriptions[n][0],
            ...models.filter((m) => m.provider === n).map((m) => m.title + ' ' + m.mode),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
      )
      .sort((a, b) => Number(b === focus) - Number(a === focus))
  const groups = [shown([...cloud], 'Cloud'), shown(local, 'Local')]
  return (
    <section className="connections">
      <h3>What do you want to make?</h3>
      <p>
        Choose an account for the task you want. An API key is a private code that lets OpenFrame use that
        account. Your provider may charge for each result.
      </p>
      <div className="connectionTools row">
        <label className="search grow">
          <Search />
          <input
            aria-label="Find provider"
            placeholder="Find a model or company"
            {...field(q, (x) => {
              F(x)
              O('')
            })}
          />
        </label>
        <div className="switches">
          {['All', 'Cloud', 'Local'].map((x) => (
            <button
              type="button"
              className={x === tab ? 'on' : ''}
              key={x}
              onClick={() => {
                T(x)
                O('')
              }}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="row findModel">
        {['Veo', 'Kling', 'Wan', 'Seedance', 'Gemini', 'OpenAI', 'Lip sync'].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={q === n}
            onClick={() => {
              T('All')
              F(q === n ? '' : n)
              O('')
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="security">
        <ShieldCheck />
        <span>
          Saved keys are encrypted on this device. Testing contacts the provider without generating media or
          spending credits.
        </span>
      </div>
      {groups.map((rows, i) =>
        !rows.length ? null : (
          <section key={i ? 'local' : 'cloud'}>
            <div className="overline">
              {i ? 'On your computer' : 'Cloud accounts'} · {rows.length}
            </div>
            {rows.map((n) => {
              const set = init.configured.includes(n as Provider),
                expanded = open === n
              const options = models
                .filter((m) => m.provider === n)
                .sort(
                  (a, b) =>
                    Number(b.title.toLowerCase().includes(q.trim().toLowerCase())) -
                    Number(a.title.toLowerCase().includes(q.trim().toLowerCase())),
                )
              return (
                <div key={n} className={'connection ' + (expanded ? 'expanded' : '')}>
                  <button type="button" aria-expanded={expanded} onClick={() => O(expanded ? '' : n)}>
                    <Mark name={n} />
                    <b>{n}</b>
                    <span>{descriptions[n][0]}</span>
                    <small className={set ? 'connected' : ''}>
                      {n === 'Demo'
                        ? 'Demo mode'
                        : n === 'Ollama' || n === 'Local HTTP'
                          ? 'On demand'
                          : n === 'OmniVoice'
                            ? set
                              ? 'Installed'
                              : 'Not installed'
                            : set
                              ? n === 'ComfyUI'
                                ? 'Graph saved'
                                : 'Key saved'
                              : n === 'ComfyUI'
                                ? 'Import graph'
                                : '+ Add key'}
                    </small>
                    <ChevronDown />
                  </button>
                  {expanded && (
                    <div className="connectionInfo">
                      <p>{descriptions[n][1]}</p>
                      {n === 'OmniVoice' && !set && (
                        <code>npm run voice:setup -- --accept-noncommercial</code>
                      )}
                      {(i === 0 || n === 'ComfyUI') && (
                        <KeyEditor provider={n as Provider} init={init} refresh={refresh} />
                      )}
                      {options.map((m) => (
                        <div key={m.id} className="modelLine">
                          <div>
                            <b>{m.title}</b> · {m.mode}
                            <small>{m.unit}</small>
                          </div>
                          {choose && (
                            <button type="button" className="outline" onClick={() => choose(m.id)}>
                              Use model
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        ),
      )}
      {!groups.flat().length &&
        (/sora/i.test(q) ? (
          <p>OpenAI discontinued the Sora API. Try Veo or Gemini Omni for video.</p>
        ) : (
          <p>No match. Clear the search or try a model name like Veo.</p>
        ))}
    </section>
  )
}
export function Setup({
  init,
  refresh,
  focus,
  choose,
  practice,
  providersOnly = false,
}: ConnectionsProps & { providersOnly?: boolean; practice: () => void }) {
  const [tab, T] = useState(providersOnly ? 1 : 0)
  return (
    <div className="setup">
      <div className="switches">
        {['Essentials', 'API keys & models', 'First edit'].map((label, i) => (
          <button className={tab === i ? 'on' : ''} type="button" key={label} onClick={() => T(i)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <h3>Make a first cut from one idea</h3>
          <ol className="firstSteps">
            <li>On Create, describe what you want to see. Try “A music video of a city at midnight.”</li>
            <li>
              Drop in your song, or use the sample music. Choose <b>Start</b> for a few questions or{' '}
              <b>Choose for me</b> to skip them.
            </li>
            <li>
              Try the free illustrated draft to check timing. For custom footage, choose AI video and connect
              the account shown.
            </li>
            <li>
              Play the result, then choose <b>Save MP4</b>. To change the shots, choose <b>Edit in Studio</b>.
            </li>
          </ol>
          <h3>Prefer to practice editing photos?</h3>
          <button type="button" className="primary" onClick={practice}>
            Make my first movie
          </button>
          <h3>Where your files go</h3>
          <div className="row">
            <HardDrive />
            <small className="grow">{init.library}</small>
            <button
              className="outline"
              type="button"
              onClick={async () => {
                await api('folder')
                await refresh()
              }}
            >
              Change folder
            </button>
          </div>
          <h3>Can this computer play and save movies?</h3>
          <p>
            OpenFrame uses two free tools. FFmpeg makes the video and FFprobe checks it. If both have a check
            mark, you’re ready.
          </p>
          {init.binaries.map((v, i) => (
            <div className="row" key={i ? 'probe' : 'ff'}>
              {v && <Check />}
              <b>{i ? 'FFprobe' : 'FFmpeg'}</b>
              {v || 'Missing · install FFmpeg on PATH and restart'}
            </div>
          ))}
          <p>
            {init.encoders.includes('libx264')
              ? 'H.264 software encoder available.'
              : 'Install an FFmpeg build with libx264 for proxies and MP4.'}{' '}
            Keys are optional. Use the demo to try editing offline.
          </p>
          <button type="button" className="primary" onClick={() => T(1)}>
            <KeyRound /> Set up providers
          </button>
        </>
      ) : tab === 1 ? (
        <Credentials focus={focus} choose={choose} init={init} refresh={refresh} />
      ) : (
        <>
          <h3>Make a movie from two photos</h3>
          <p>
            Start with two pictures and music. Make the camera move, blend the pictures together and save your
            video. Everything in the lesson runs on this computer.
          </p>
          <button type="button" className="primary" onClick={practice}>
            Make my first movie
          </button>
          {tour.map(([title, detail]) => (
            <div key={title}>
              <b>{title}</b>
              <p>{detail}</p>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
export const tour = [
  [
    'Bring in footage',
    'Drop a picture onto the preview. Under Shot, describe what should move or choose Pan & zoom for a free video.',
  ],
  ['Find your cut', 'Click the ruler to seek. Space plays or pauses. Step one frame with the arrow keys.'],
  [
    'Shape the shot',
    'Select a clip for properties. Drag its edges to trim or right-click where you want to split. Undo with ⌘/Ctrl Z.',
  ],
  [
    'Add a voice',
    'Select a video below. Click Lip sync above the shot settings, then drop a recording to hear it with the video.',
  ],
  [
    'Ask the assistant',
    'Ask “Open storyboard”, “Go to 3 seconds” or “Split selected clip”. Edits wait for approval.',
  ],
  [
    'Deliver',
    'Choose Export, pick a format and save to a new file. Projects also exports an editable archive.',
  ],
]
