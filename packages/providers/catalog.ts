import type { Input, Asset, Job, Project } from '../core/schema.js'
export const providers = [
  'Demo',
  'Gemini',
  'OpenAI',
  'Runway',
  'fal.ai',
  'Replicate',
  'Sync Labs',
  'Vertex AI',
  'ElevenLabs',
  'Local HTTP',
  'ComfyUI',
  'OmniVoice',
] as const
export type Provider = (typeof providers)[number]
export interface Model {
  remoteId?: string
  id: string
  provider: Provider
  title: string
  mode: string
  refs: Asset['kind'][]
  ratio?: boolean
  seed?: boolean
  wan?: boolean
  voice?: boolean
  cloudProject?: boolean
  unit: string
  docs: string
  cancel?: boolean
  output: Asset['kind']
  async?: boolean
  videoRate?: { silent: number; audio?: number; quality: string }
  syncRange?: [number, number]
}
const fal = (
  path: string,
  title: string,
  mode: string,
  refs: Model['refs'],
  output: Model['output'],
  unit: string,
  options: Partial<Model> = {},
): Model => ({
  id: 'fal-ai/' + path,
  provider: 'fal.ai',
  title,
  mode,
  refs,
  output,
  unit,
  docs: 'https://fal.ai/models/fal-ai/' + path + '/api',
  async: true,
  cancel: true,
  ...options,
})
const wan = 'USD 0.04 / 0.06 / 0.08 per second at 480 / 580 / 720p, 16 fps'
function videoRate(silent: number, audio?: number, quality = '720p') {
  return {
    ratio: true,
    videoRate: { silent, audio, quality },
    unit: quality + ' · USD ' + silent + '/s' + (audio === undefined ? '' : ' · ' + audio + '/s with sound'),
  }
}
function runway(id: string, title: string, silent: number, audio?: number, quality = '720p'): Model {
  return {
    id,
    provider: 'Runway',
    title,
    mode: 'Text to video',
    refs: [],
    output: 'video',
    async: true,
    cancel: true,
    docs: 'https://docs.dev.runwayml.com/guides/pricing/',
    ...videoRate(silent, audio, quality),
  }
}
function veo(path: string, title: string, silent: number, audio: number, image = false) {
  const rate = videoRate(silent, audio)
  return fal(
    path,
    title,
    image ? 'Image to video' : 'Text to video',
    image ? ['image'] : [],
    'video',
    rate.unit,
    rate,
  )
}
function firstFrame(source: Model): Model {
  return {
    ...source,
    id: 'runway/image/' + source.id,
    remoteId: source.id,
    mode: 'Image to video',
    refs: ['image'],
  }
}
export const models: Model[] = [
  {
    id: 'demo',
    provider: 'Demo',
    title: 'Ridge fixture',
    mode: 'Simulated image',
    refs: [],
    unit: 'Free • offline sample',
    output: 'image',
    docs: '',
  },
  fal('flux/schnell', 'FLUX.1 schnell', 'Text to image', [], 'image', 'USD 0.003 / megapixel', {
    ratio: true,
    seed: true,
  }),
  {
    id: 'black-forest-labs/flux-schnell',
    provider: 'Replicate',
    title: 'FLUX.1 schnell',
    mode: 'Text to image',
    refs: [],
    unit: 'USD 0.003 / image',
    docs: 'https://replicate.com/black-forest-labs/flux-schnell',
    ratio: true,
    seed: true,
    cancel: true,
    output: 'image',
    async: true,
  },
  fal(
    'flux-kontext',
    'FLUX Kontext',
    'Image to image',
    ['image'],
    'image',
    'USD 0.025 / MP • output dependent',
  ),
  fal('wan/v2.2-a14b/text-to-video', 'Wan 2.2 A14B', 'Text to video', [], 'video', wan, {
    wan: true,
    ratio: true,
    seed: true,
  }),
  fal('wan/v2.2-a14b/image-to-video', 'Wan 2.2 A14B', 'Image to video', ['image'], 'video', wan, {
    wan: true,
    ratio: true,
    seed: true,
  }),
  {
    id: 'lipsync-2',
    syncRange: [0.04, 0.05],
    provider: 'Sync Labs',
    title: 'Lipsync 2',
    mode: 'Lip sync',
    refs: ['video', 'audio'],
    unit: 'From USD 0.04/s at 25 fps • billed by frame',
    docs: 'https://sync.so/docs/product/billing',
    output: 'video',
    async: true,
  },
  {
    id: 'imagen-4.0-fast-generate-001',
    provider: 'Vertex AI',
    title: 'Imagen 4 Fast',
    mode: 'Text to image',
    refs: [],
    unit: 'USD 0.02 / image',
    docs: 'https://cloud.google.com/model-garden/pricing',
    ratio: true,
    cloudProject: true,
    output: 'image',
  },
  {
    id: 'eleven_multilingual_v2',
    provider: 'ElevenLabs',
    title: 'Multilingual v2',
    mode: 'Text to speech',
    refs: [],
    unit: 'Account credits • per character',
    docs: 'https://elevenlabs.io/docs/api-reference/text-to-speech/convert',
    output: 'audio',
    voice: true,
  },
  fal('stable-audio', 'Stable Audio', 'Text to audio', [], 'audio', '30 s • price unverified'),
  fal(
    'veo3.1/reference-to-video',
    'Veo 3.1',
    'Reference to video',
    ['image', 'image'],
    'video',
    '8 s, 720p with audio · USD 0.40/s',
  ),
  fal('wan/v2.7/edit-video', 'Wan 2.7', 'Video to video', ['video'], 'video', '2 s at 720p · USD 0.10/s'),
  {
    id: 'gemini-omni-1.2-flash',
    title: 'Omni Flash 1.2',
    provider: 'Gemini',
    mode: 'Text to video',
    refs: [],
    output: 'video',
    unit: 'Automatic length with audio · variable cost',
    docs: 'https://ai.google.dev/gemini-api/docs/omni',
  },
  {
    id: 'gemini-nano-banana-3',
    title: 'Nano Banana 3',
    provider: 'Gemini',
    mode: 'Text to image',
    refs: [],
    output: 'image',
    unit: 'Token-based · variable cost',
    docs: 'https://ai.google.dev/gemini-api/docs/image-generation',
  },
  ...['flare', 'sunburst'].map(
    (name): Model => ({
      id: 'gpt-image-2.6-' + name,
      provider: 'OpenAI',
      title: 'GPT Image 2.6 ' + (name === 'flare' ? 'Flare' : 'Sunburst'),
      mode: 'Text to image',
      refs: [],
      output: 'image',
      unit: 'Token-based · variable cost',
      docs: 'https://developers.openai.com/api/docs/guides/image-generation',
    }),
  ),
  veo('veo3.1/fast', 'Veo 3.1 Fast', 0.1, 0.15),
  veo('veo3.1', 'Veo 3.1', 0.2, 0.4),
  veo('veo3.1/fast/image-to-video', 'Veo 3.1 Fast', 0.1, 0.15, true),
  firstFrame(runway('gen4_turbo', 'Gen-4 Turbo', 0.05)),
  firstFrame(runway('gen4.5', 'Gen-4.5', 0.12)),
  firstFrame(runway('veo3.1_fast', 'Veo 3.1 Fast', 0.1, 0.15)),
  firstFrame(runway('veo3.1', 'Veo 3.1', 0.2, 0.4)),
  firstFrame(runway('kling3.0_standard', 'Kling 3 Standard', 0.09, 0.13)),
  firstFrame(runway('kling3.0_pro', 'Kling 3 Pro', 0.12, 0.17, '1080p')),
  veo('veo3.1/image-to-video', 'Veo 3.1', 0.2, 0.4, true),
  runway('gen4.5', 'Gen-4.5', 0.12),
  runway('veo3.1', 'Veo 3.1', 0.2, 0.4),
  runway('veo3.1_fast', 'Veo 3.1 Fast', 0.1, 0.15),
  runway('kling3.0_standard', 'Kling 3 Standard', 0.09, 0.13),
  runway('kling3.0_pro', 'Kling 3 Pro', 0.12, 0.17, '1080p'),
  runway('seedance2', 'Seedance 2', 0.3, 0.3),
  runway('seedance2_fast', 'Seedance 2 Fast', 0.24, 0.24),
  runway('wan3', 'Wan 3', 0.1, 0.1),
  {
    id: 'comfy',
    provider: 'ComfyUI',
    title: 'Local graph',
    mode: 'Text to image',
    refs: [],
    unit: 'Local hardware',
    docs: 'https://docs.comfy.org/development/comfyui-server/comms_routes',
    async: true,
    output: 'image',
  },
  {
    id: 'omnivoice',
    provider: 'OmniVoice',
    title: 'OmniVoice',
    mode: 'Voice cloning',
    refs: ['audio'],
    unit: 'Local · Noncommercial weights',
    docs: 'https://huggingface.co/k2-fsa/OmniVoice',
    cancel: true,
    output: 'audio',
  },
  ...(
    [
      { id: 'lipsync-2-pro', title: 'Lipsync 2 Pro', syncRange: [0.067, 0.083] },
      { id: 'sync-3', title: 'Sync 3', syncRange: [0.107, 0.133] },
    ] as const
  ).map(
    (x): Model => ({
      ...x,
      syncRange: [...x.syncRange],
      provider: 'Sync Labs',
      mode: 'Lip sync',
      refs: ['video', 'audio'],
      unit: 'USD ' + x.syncRange.join('–') + '/s at 25 fps',
      docs: 'https://sync.so/docs/models/lipsync',
      output: 'video',
      async: true,
    }),
  ),
  {
    id: 'local',
    provider: 'Local HTTP',
    title: 'Loopback endpoint',
    mode: 'Text to image',
    refs: [],
    unit: 'Self-hosted • no provider estimate',
    docs: '',
    output: 'image',
  },
]
export function model(key: string) {
  const m = models.find((x) => x.id === key)
  if (!m) throw Error('Unknown model')
  return m
}
export const money = (n: number | null) => (n === null ? 'Unknown' : '$' + Number(n.toFixed(5)))
export function estimate(r: Input): number | null {
  const m = model(r.model)
  if (m.provider === 'Demo' || m.provider === 'ComfyUI' || m.provider === 'OmniVoice') return 0
  if (m.videoRate)
    return (
      Math.round(
        (r.seconds ?? 6) *
          (r.soundtrack ? (m.videoRate.audio ?? m.videoRate.silent) : m.videoRate.silent) *
          100,
      ) / 100
    )
  if (m.syncRange && r.sampleLength) return m.syncRange[1] * r.sampleLength
  if (m.mode === 'Reference to video') return 3.2
  if (m.mode === 'Video to video') return 0.2
  if (m.wan)
    return ((r.frames ?? 81) / 16) * { '480p': 0.04, '580p': 0.06, '720p': 0.08 }[r.resolution ?? '720p']
  return (
    (
      {
        'fal-ai/flux/schnell': 0.003,
        'black-forest-labs/flux-schnell': 0.003,
        'imagen-4.0-fast-generate-001': 0.02,
      } as Record<string, number>
    )[m.id] ?? null
  )
}
function compatible(m: Model, r: Input) {
  if (r.seconds !== undefined && !m.videoRate) return false
  if (r.soundtrack !== undefined && m.videoRate?.audio === undefined) return false
  return !(m.videoRate && r.ratio === '1:1')
}
export function validate(r: Input, assets: Asset[]) {
  const m = model(r.model)
  if (m.provider === 'Runway' && r.prompt.length > 1000)
    throw Error('Shorten the description to 1,000 characters for Runway.')
  if (!compatible(m, r)) throw Error('Choose a supported duration, framing and audio option.')
  if (m.mode !== 'Lip sync' && !r.prompt.trim()) throw Error('Enter a prompt')
  if (
    m.refs.length !== r.refs.length ||
    m.refs.some((k, i) => !assets.some((a) => a.id === r.refs[i] && !a.missing && a.kind === k))
  )
    throw Error('Choose matching source media')
  if (
    m.mode === 'Lip sync' &&
    r.refs.some((k) => {
      const a = assets.find((x) => x.id === k)!
      return (
        a.bytes > 100 * 1024 ** 2 ||
        (!a.name.toLowerCase().endsWith(a.kind === 'audio' ? '.wav' : '.mp4') &&
          !a.origin.startsWith('Segment of '))
      )
    })
  )
    throw Error('Use the trimmed MP4 and WAV controls to prepare both sources under 100 MB')
  if (m.provider === 'OmniVoice') {
    const ref = assets.find((x) => x.id === r.refs[0])!
    if (!r.consent || !r.nonCommercial) throw Error('Confirm voice rights and noncommercial use')
    if (!r.transcript?.trim() || r.prompt.length > 600)
      throw Error('Provide the exact transcript and a line of at most 600 characters')
    if (
      !r.sampleLength ||
      r.sampleLength < 3 ||
      r.sampleLength > 20 ||
      ((r.audioIn ?? 0) + r.sampleLength) * 1000 > ref.duration + 1
    )
      throw Error('Select 3 to 20 seconds of clean speech')
  }
  if (m.provider === 'Sync Labs' && r.sampleLength) {
    if (
      r.refs.some(
        (ref, i) => Math.abs(assets.find((a) => a.id === ref)!.duration - r.sampleLength! * 1000) > 42,
      )
    )
      throw Error('Prepare matching audio and video segments first')
  }
  if (m.mode === 'Video to video') {
    const src = assets.find((a) => a.id === r.refs[0])!
    if (src.duration < 2000 || src.duration > 10000 || src.bytes > 18000000)
      throw Error('Choose a 2–10 second MP4 under 18 MB')
  }
  if (m.refs.length && !r.consent) throw Error('Confirm permission to upload source files')
  if (m.voice && !/^[a-zA-Z0-9_-]+$/.test(r.voice || '')) throw Error('A valid voice ID is required')
  if (m.cloudProject && !/^[a-z][a-z0-9-]{4,29}$/.test(r.projectCode || ''))
    throw Error('Enter your Google Cloud project ID')
  if (
    (r.ratio && (!m.ratio || !['16:9', '9:16', '1:1'].includes(r.ratio))) ||
    (!m.seed && r.seed != null) ||
    (!m.wan && (r.frames || r.negative || r.resolution))
  )
    throw Error('Unsupported parameters')
}
export const sum = (jobs: Job[]) => jobs.reduce((n, j) => n + (j.estimate ?? 0), 0)
export function checkBudget(p: Project, jobs: Job[], cost: number | null, count = 1) {
  if (cost === 0) return
  if (cost === null && (p.budget !== null || p.jobLimit !== null))
    throw Error('Unknown price blocked by spending limit')
  if (
    (p.jobLimit !== null && cost! > p.jobLimit) ||
    (p.budget !== null &&
      (jobs.some((j) => j.estimate === null) || sum(jobs) + cost! * count > p.budget + 1e-9))
  )
    throw Error('Generation budget exceeded')
}
// Routing is advisory. The selected request must still pass the queue's budget and confirmation.
export function route(
  mode: string,
  policy: 'local' | 'cost' | 'favorite',
  configured: Provider[],
  p: Project,
  jobs: Job[],
  r: Input,
) {
  const choices = models
    .filter((m) => m.mode === mode && configured.includes(m.provider) && m.provider !== 'Demo')
    .filter((m) =>
      policy === 'local'
        ? ['ComfyUI', 'Local HTTP'].includes(m.provider)
        : policy === 'favorite'
          ? p.favorites.includes(m.id)
          : true,
    )
    .filter((m) => compatible(m, r))
    .filter((m) => (!r.ratio || m.ratio) && (!r.resolution || m.wan) && (r.seed == null || m.seed))
    .map((m) => ({ model: m, estimate: estimate({ ...r, model: m.id }) }))
    .filter((x) => {
      try {
        checkBudget(p, jobs, x.estimate)
        return policy !== 'cost' || x.estimate !== null
      } catch {
        return false
      }
    })
    .sort((a, b) => (a.estimate ?? Infinity) - (b.estimate ?? Infinity))
  return choices[0]
}
