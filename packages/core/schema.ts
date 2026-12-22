import { z } from 'zod'
export const id = (): string => crypto.randomUUID()
export const uid = z.uuid()
const ms = z.int().min(0).max(86400000)
const line = z.string().max(500)
export const track = z.object({
  id: uid,
  name: line,
  kind: z.enum(['video', 'audio', 'text']),
  mute: z.boolean(),
  solo: z.boolean(),
  lock: z.boolean(),
})
export const clip = z.object({
  id: uid,
  track: uid,
  asset: uid.optional(),
  text: z.string().max(600).optional(),
  start: ms,
  length: ms.min(40),
  offset: ms,
  rate: z.number().min(0.5).max(2),
  volume: z.number().min(0).max(4),
  fadeIn: ms,
  fadeOut: ms,
  size: z.int().min(12).max(100).default(42),
})
export const profile = z.object({
  id: uid,
  name: line,
  description: z.string(),
  details: z.record(line, z.string()),
  refs: z.array(uid),
})
export const shot = z.object({
  id: uid,
  title: line,
  prompt: z.string(),
  notes: z.string(),
  asset: uid.optional(),
  seconds: z.number().positive(),
  people: z.array(uid),
  place: uid.optional(),
})
export const scene = z.object({ id: uid, title: line, shots: z.array(shot) })
export const jobInput = z.object({
  model: line,
  negative: line.optional(),
  seconds: z.union([z.literal(4), z.literal(6), z.literal(8)]).optional(),
  soundtrack: z.boolean().optional(),
  frames: z.int().min(17).max(161).optional(),
  resolution: z.enum(['480p', '580p', '720p']).optional(),
  prompt: z.string().max(8000),
  ratio: line.optional(),
  seed: z.int().min(0).max(2147483647).optional(),
  refs: z.array(uid).max(8),
  voice: line.optional(),
  transcript: z.string().trim().max(1200).optional(),
  nonCommercial: z.boolean().optional(),
  targetSeconds: z.number().min(1).max(30).optional(),
  steps: z.union([z.literal(16), z.literal(32), z.literal(48)]).optional(),
  audioIn: z.number().min(0).max(86400).optional(),
  videoIn: z.number().min(0).max(86400).optional(),
  sampleLength: z.number().min(1).max(60).optional(),
  occlusion: z.boolean().optional(),
  projectCode: line.optional(),
  scene: line,
  consent: z.boolean().default(false),
  shot: uid.optional(),
  timelineClip: uid.optional(),
})
export const steps = z.enum(['Storyboard', 'Analyze beats', 'Assemble', 'Insert', 'Approval', 'Render'])
export const project = z.object({
  performance: z
    .object({
      song: uid,
      performers: z.int().min(1).max(200).optional(),
      stem: uid.optional(),
      sync: z.boolean(),
      engine: z.enum([
        'fal-ai/veo3.1/fast/image-to-video',
        'runway/image/veo3.1_fast',
        'runway/image/gen4.5',
        'runway/image/kling3.0_standard',
      ]),
      rows: z
        .array(
          z.object({
            shot: uid,
            clip: uid,
            start: ms,
            length: ms.min(1000).max(8000),
            sing: z.boolean(),
            motion: uid.optional(),
            synced: uid.optional(),
            reuse: uid.optional(),
          }),
        )
        .min(1)
        .max(200),
    })
    .optional(),
  version: z.literal(1),
  id: uid,
  revision: z.int().nonnegative(),
  name: line.min(1),
  type: line,
  archived: z.boolean(),
  ratio: z.enum(['16:9', '9:16', '1:1']),
  budget: z.number().nonnegative().nullable(),
  jobLimit: z.number().nonnegative().nullable(),
  script: z.string().max(1000000),
  scenes: z.array(scene),
  characters: z.array(profile),
  locations: z.array(profile),
  tracks: z.array(track),
  clips: z.array(clip),
  beats: z.array(ms),
  prompts: z.array(jobInput),
  favorites: z.array(line),
  tags: z.record(uid, line),
  workflows: z.array(z.object({ name: line, steps: z.array(steps).max(50) })),
})
export type Project = z.infer<typeof project>
export type Clip = z.infer<typeof clip>
export type Track = z.infer<typeof track>
export type Input = z.infer<typeof jobInput>
export type Profile = z.infer<typeof profile>
export interface Asset {
  id: string
  name: string
  kind: 'image' | 'audio' | 'video'
  hash: string
  duration: number
  width: number
  height: number
  audio: boolean
  wave: number[]
  bytes: number
  origin: string
  missing?: boolean
  proxy: boolean
}
export type State =
  | 'Queued'
  | 'Uploading'
  | 'Submitted'
  | 'Running'
  | 'Downloading'
  | 'Processing'
  | 'Completed'
  | 'Failed'
  | 'Cancelled'
  | 'Interrupted'
  | 'Unknown'
  | 'Retrying'
export interface Job {
  id: string
  project: string
  input: Input
  state: State
  external?: string
  asset?: string
  estimate: number | null
  created: number
  error?: string
  review?: 'Accepted' | 'Rejected'
  tries: number
  priority: number
}
export const templates = [
  'Blank',
  'Short film',
  'Music video',
  'Episodic show',
  'Commercial',
  'Social video',
  'Documentary',
  'Animation',
]
export function lane(kind: Track['kind'], name: string): Track {
  return { id: id(), kind, name, mute: false, solo: false, lock: false }
}
export function blank(name: string, type = 'Blank'): Project {
  return project.parse({
    id: id(),
    revision: 0,
    version: 1,
    name,
    type,
    archived: false,
    ratio: type === 'Social video' ? '9:16' : '16:9',
    budget: null,
    jobLimit: null,
    script: '',
    scenes: [{ id: id(), title: 'Scene 01', shots: [] }],
    characters: [],
    locations: [],
    tracks: [
      lane('video', 'Picture'),
      lane('video', 'Overlay'),
      lane('audio', 'Score'),
      lane('audio', 'Dialogue'),
      lane('text', 'Titles'),
    ],
    clips: [],
    beats: [],
    prompts: [],
    favorites: [],
    tags: {},
    workflows: [
      { name: 'Song to rough cut', steps: ['Analyze beats', 'Approval', 'Assemble'] },
      { name: 'Script breakdown', steps: ['Storyboard'] },
      { name: 'Review master', steps: ['Approval', 'Render'] },
    ],
  })
}
export function placement(track: string, start: number, length: number, asset?: string, text?: string): Clip {
  return {
    id: id(),
    track,
    start,
    length,
    asset,
    text,
    offset: 0,
    rate: 1,
    volume: 1,
    fadeIn: 0,
    fadeOut: 0,
    size: 42,
  }
}
export const end = (c: Clip) => c.start + c.length
export const duration = (p: Project) => p.clips.reduce((t, c) => Math.max(t, end(c)), 0)
export const enabled = (p: Project) =>
  p.tracks
    .filter((t) => !t.mute && (!p.tracks.some((x) => x.solo && x.kind === t.kind) || t.solo))
    .flatMap((t) => p.clips.filter((c) => c.track === t.id).sort((a, b) => a.start - b.start))
export const newShot = (prompt = ''): z.infer<typeof shot> => ({
  id: id(),
  title: 'New shot',
  prompt,
  notes: '',
  seconds: 4,
  people: [],
})
export const frame = (t: number) => Math.round((Math.round((t * 24) / 1000) * 1000) / 24)
