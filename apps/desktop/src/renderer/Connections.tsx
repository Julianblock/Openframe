import { useState } from 'react'
import {
  ChevronDown,
  KeyRound,
  Check,
  Search,
  ShieldCheck,
  Globe,
  AudioLines,
  HardDrive,
  FileInput,
} from 'lucide-react'
import { api, type Init, type Provider, providers, field } from './shared.js'
import logo from '../../../../demo/mark.svg'
const files = import.meta.glob('./marks/*.svg', { eager: true, import: 'default' }) as Record<string, string>
const marks: Record<string, string> = {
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
  'fal.ai': [
    'Image, video & sound',
    'Import a plain text file containing your fal key. Wan, Veo, FLUX and Stable Audio are available in Generate.',
  ],
  Replicate: ['FLUX image generation', 'Use your Replicate API token to generate stills with FLUX schnell.'],
  'Sync Labs': [
    'Lip sync & dubbing',
    'Import a Sync API key to use Lipsync 2, Lipsync 2 Pro or Sync 3. Check alignment locally before uploading.',
  ],
  ElevenLabs: [
    'Voice synthesis',
    'Import your API key and enter a voice ID you are authorized to use in Generate.',
  ],
  'Vertex AI': [
    'Imagen 4 Fast',
    'Use a short-lived Google Cloud OAuth token. Supply your project ID when generating. Reimport expired tokens.',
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
export function Credentials({ init, refresh }: { init: Init; refresh: () => Promise<void> }) {
  const [q, F] = useState(''),
    [tab, T] = useState('All'),
    [open, O] = useState(''),
    [status, S] = useState(''),
    [working, W] = useState('')
  const cloud = providers.filter((x) => !['Demo', 'ComfyUI', 'OmniVoice', 'Local HTTP'].includes(x))
  const local = [...providers.filter((x) => !cloud.includes(x)), 'Ollama']
  async function configure(n: string, clear = false) {
    W(n)
    S('')
    try {
      await api('credential', { provider: n as Provider, type: clear ? 'clear' : 'install' })
      await refresh()
    } catch (e) {
      S(String(e))
    } finally {
      W('')
    }
  }
  return (
    <section className="connections">
      <div className="connectionTools row">
        <div className="switches">
          {['All', 'Cloud', 'Local'].map((x) => (
            <button type="button" className={x === tab ? 'on' : ''} key={x} onClick={() => T(x)}>
              {x}
            </button>
          ))}
        </div>
        <div className="grow" />
        <label className="search">
          <Search />
          <input aria-label="Find provider" placeholder="Find a provider" {...field(q, F)} />
        </label>
      </div>
      <div className="security">
        <ShieldCheck />
        <span>
          Keys stay in your OS keyring. Import a temporary file containing only the token, then delete the
          file. Connecting does not test or spend credits.
        </span>
      </div>
      {[cloud, local].map((group, i) => {
        const label = i ? 'Local' : 'Cloud'
        const rows = group.filter(
          (n) =>
            (tab === 'All' || tab === label) &&
            (n + descriptions[n].join(' ')).toLowerCase().includes(q.toLowerCase()),
        )
        if (!rows.length) return null
        return (
          <section key={label}>
            <div className="overline">
              {label} · {rows.length}
            </div>
            {rows.map((n) => {
              const set = init.configured.includes(n as Provider),
                configurable = i === 0 || n === 'ComfyUI',
                expanded = open === n
              const action = n === 'ComfyUI' ? 'graph' : n === 'Vertex AI' ? 'token' : 'key'
              return (
                <div key={n} className={'connection ' + (expanded ? 'expanded' : '')}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => {
                      O(expanded ? '' : n)
                      S('')
                    }}
                  >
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
                              ? 'Configured'
                              : 'Not configured'}
                    </small>
                    <ChevronDown />
                  </button>
                  {expanded && (
                    <div className="connectionInfo">
                      <p>{descriptions[n][1]}</p>
                      {n === 'OmniVoice' && !set && (
                        <code>npm run voice:setup -- --accept-noncommercial</code>
                      )}
                      {configurable && (
                        <div className="row">
                          <button
                            type="button"
                            className="primary"
                            disabled={!!working}
                            onClick={() => configure(n)}
                          >
                            <FileInput />
                            {working === n ? 'Waiting…' : (set ? 'Replace ' : 'Import ') + action}
                          </button>
                          {set && (
                            <button type="button" disabled={!!working} onClick={() => configure(n, true)}>
                              Remove {action}
                            </button>
                          )}
                          <small>{set ? 'Stored · Live access unverified' : 'Native file picker'}</small>
                        </div>
                      )}
                      {status && <p role="alert">{status}</p>}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        )
      })}
      {![...cloud, ...local].some((n) =>
        (n + descriptions[n].join(' ')).toLowerCase().includes(q.toLowerCase()),
      ) && <p>No matching provider.</p>}
    </section>
  )
}
export function Setup({
  init,
  refresh,
  providersOnly = false,
}: {
  init: Init
  refresh: () => Promise<void>
  providersOnly?: boolean
}) {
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
          <h3>Local workspace</h3>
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
        <Credentials init={init} refresh={refresh} />
      ) : (
        <>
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
    'Import files or try the demo. Drag a thumbnail from the media bin to a matching timeline track.',
  ],
  ['Find your cut', 'Click the ruler to seek. Space plays or pauses. Step one frame with the arrow keys.'],
  [
    'Shape the shot',
    'Select a clip for properties. Drag its edges to trim or right-click where you want to split. Undo with ⌘/Ctrl Z.',
  ],
  [
    'Add a voice',
    'Use Voice to create a permitted local take. In Lip sync, align it to a performance and preview timing before sending.',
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
