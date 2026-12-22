import { z } from 'zod'
import { requiredInputs, engines, formats, type Brief } from './brief.js'
import { model, models, type Provider } from '../providers/catalog.js'

export const planners = ['OpenAI', 'Gemini'] as const
export type Planner = (typeof planners)[number]
export const textModels = {
  OpenAI: { id: 'gpt-5.4-mini', name: 'GPT-5.4 mini', input: 0.75, output: 4.5 },
  Gemini: { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite', input: 0.25, output: 1.5 },
}
export const needs = [
  'photo',
  'existing footage',
  'lip sync',
  'spoken voice',
  'clone voice',
  'generate music',
  'captions',
  'unsupported',
] as const
export const styles = ['moving footage', 'still images', 'illustrated timing draft'] as const
export const requestSchema = z.strictObject({
  planner: z.enum(planners),
  phase: z.enum(['interview', 'story']),
  idea: z.string().trim().min(1).max(600),
  format: z.enum(formats).optional(),
  songSeconds: z.number().min(2).max(600).optional(),
  answers: z.array(z.strictObject({ question: z.string().max(180), answer: z.string().max(160) })).max(2),
})
export type DirectionRequest = z.infer<typeof requestSchema>
const creative = z
  .string()
  .trim()
  .min(1)
  .refine(
    (s) =>
      !/(?:https?:|www\.|api[ -]?key|access token|credentials?|password|\b(?:openai|gemini|sync labs|replicate|elevenlabs|fal\.ai|runway|veo|kling)\b|\$\d|sk-proj-|AIza[\w-]{20})/i.test(
        s,
      ),
  )
export const directionSchema = z.strictObject({
  format: z.enum(formats),
  visual: z.enum(styles),
  extras: z.array(z.enum(needs)).max(needs.length),
  questions: z
    .array(
      z.strictObject({
        ask: creative.pipe(z.string().max(180)),
        options: z
          .array(creative.pipe(z.string().max(60)))
          .min(2)
          .max(4),
      }),
    )
    .max(2),
  beats: z
    .array(
      z.strictObject({
        title: creative.pipe(z.string().max(70)),
        description: creative.pipe(z.string().max(550)),
      }),
    )
    .max(12),
})
export type Direction = z.infer<typeof directionSchema>
export type Advice = Direction & { estimate: number | null; planner: Planner }
// Named routes are restricted to the subset supported by automatic assembly.
export function otherRoute(text: string) {
  if (/\bsuno\b/i.test(text))
    return 'OpenFrame can import an exported song from Suno. It cannot generate through Suno.'
  if (/\b(sora|luma|higgsfield|minimax)\b/i.test(text))
    return 'This guide cannot submit to the named service. Choose an alternative or import existing footage.'
  if (/\b(wan|seedance|nano banana|omni flash|gpt image|gen[- ]?4 turbo)\b/i.test(text))
    return 'That model family is in Studio, outside automatic assembly. Use Models to check the exact version and account.'
  if (/\b(transcri(?:be|ption)|vocal separation|remove vocals|upscal(?:e|ing))\b/i.test(text))
    return 'This guide cannot transcribe, separate stems or upscale. Prepare those inputs separately.'
}
export function chooseEngine(direction: Direction, configured: Provider[], idea: string): Brief['engine'] {
  const output = direction.visual === 'moving footage' ? 'video' : 'image'
  if (
    direction.visual === 'illustrated timing draft' ||
    direction.extras.includes('unsupported') ||
    !!otherRoute(idea) ||
    /\b(offline|free only|no paid|no cloud)\b/i.test(idea)
  )
    return 'offline'
  const allowed = engines.filter((x) => x !== 'offline' && model(x).output === output)
  const named = allowed.filter((x) => {
    const m = model(x)
    return /\bkling\b/i.test(idea)
      ? m.title.includes('Kling')
      : /\bveo\b/i.test(idea)
        ? m.title.includes('Veo')
        : /gen[- ]?4\.5/i.test(idea)
          ? m.title.includes('Gen-4.5')
          : true
  })
  if (!named.length) return 'offline'
  const options = named
  return (
    options.find((x) => idea.toLowerCase().includes(model(x).provider.toLowerCase())) ??
    options.find((x) => configured.includes(model(x).provider)) ??
    options[0] ??
    'offline'
  )
}
export type Requirement = { task: string; detail: string; provider?: Provider; later?: boolean }
export function checklist(b: Brief, extras: Direction['extras'], ready: boolean) {
  const list: Requirement[] = []
  const limitation = otherRoute([b.idea, ...Object.values(b.answers)].join(' '))
  if (limitation) list.push({ task: 'Separate step needed', detail: limitation })
  if (!ready)
    list.push({
      task: 'Install video tools',
      detail: 'Open Setup to check FFmpeg, FFprobe and H.264 support.',
    })
  const required = requiredInputs(b)
  if (required.sync || required.photo) {
    const provider = b.engine !== 'offline' && model(b.engine).provider === 'Runway' ? 'Runway' : 'fal.ai'
    list.push({
      task: 'Avatar photos',
      detail:
        'Add one portrait per performer. Choose who appears in each shot. Motion sends the selected photo and description.',
      provider,
    })
    if (required.sync)
      list.push({
        task: 'Lip sync',
        detail:
          'Approve each face video and matching song excerpt separately. A full-length isolated vocal track is optional.',
        provider: 'Sync Labs',
      })
    return list
  }
  if (b.engine === 'offline')
    list.push({ task: 'Animated scenery', detail: 'Made on this computer. No visual provider key.' })
  else {
    const m = model(b.engine)
    list.push({
      task: m.title,
      detail:
        'This selection uses ' +
        m.provider +
        ' for ' +
        (m.output === 'video' ? 'video clips.' : 'still images.') +
        (m.title === 'Veo 3.1 Fast'
          ? ' Choose either Runway or fal.ai here. A Gemini key cannot pay for these routes.'
          : ''),

      provider: m.provider,
    })
  }
  if (b.format === 'Music video' || b.audio === 'song')
    list.push({
      task: 'Soundtrack',
      detail:
        b.audio === 'song'
          ? 'Your song stays local.'
          : b.audio === 'score'
            ? 'Using sample music. Add your song for the full cut.'
            : 'No music selected.',
    })
  for (const need of new Set(extras)) {
    const later = true
    const service = (mode: string) => models.find((x) => x.mode === mode)?.provider
    switch (need) {
      case 'photo':
        list.push({
          later,
          task: 'Animate a photo',
          detail:
            'Use Photo to video with a JPG, PNG or WebP. Local pan and zoom is free. For AI motion choose a compatible model there.',
        })
        break
      case 'existing footage':
        list.push({
          later,
          task: 'Your footage',
          detail: 'Drop your own clips into Studio. They are not included in this generated cut.',
        })
        break
      case 'spoken voice':
        list.push({
          later,
          task: 'Dialogue or narration',
          detail: 'Import your own recording for free, or use text to speech with an authorized voice ID.',
          provider: service('Text to speech'),
        })
        break
      case 'lip sync':
        list.push({
          later,
          task: 'Lip sync',
          detail:
            'Use a clear face video and a matching vocal recording with permission. Preview timing in Studio before sending both.',
          provider: service('Lip sync'),
        })
        break
      case 'clone voice':
        if (b.format === 'Commercial') {
          list.push({
            later,
            task: 'Commercial voice rights',
            detail:
              'Use licensed recordings. The bundled workflow for local voice cloning uses noncommercial weights.',
          })
          break
        }
        list.push({
          later,
          task: 'Local voice cloning',
          detail:
            'Open Voice. Use 3–20 s of authorized speech with a transcript. Noncommercial weights only. No API key.',
          provider: service('Voice cloning'),
        })
        break
      case 'generate music':
        list.push({
          later,
          task: 'Generate music',
          detail: 'Studio offers a 30-second sound model. You can also import your own music.',
          provider: service('Text to audio'),
        })
        break
      case 'captions':
        list.push({
          later,
          task: 'Captions',
          detail: 'Enter text or import subtitles in Studio. Automatic transcription is unavailable.',
        })
        break
      case 'unsupported':
        list.push({
          later,
          task: 'Check unsupported requests',
          detail: 'Some requested work has no confirmed route here. Check Models before buying credits.',
        })
        break
    }
  }
  return list
}
