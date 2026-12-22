import { z } from 'zod'
import { estimate, model } from '../providers/catalog.js'

export const formats = [
  'Music video',
  'Skit',
  'YouTube video',
  'Movie',
  'Show',
  'Commercial',
  'Short / Reel',
  'Documentary',
  'Animation',
  'Trailer',
  'Podcast',
  'Explainer',
  'Something else',
] as const
export type Format = (typeof formats)[number]
export type Question = { key: string; ask: string; options: string[]; known?: RegExp }
type Guide = { match: RegExp; example: string; questions: Question[]; beats: string[] }
function ask(key: string, question: string, options: string, known?: RegExp): Question {
  return { key, ask: question, options: options.split('|'), known }
}
function guide(match: RegExp, example: string, questions: Question[], beats: string): Guide {
  return { match, example, questions, beats: beats.split('|') }
}
export const guides: Record<Format, Guide> = {
  'Music video': guide(
    /music (video|film)|song|music vid|visuali[sz]er|my track|music clip/i,
    'A midnight drive through Tokyo, with the neon reflected in the rain.',
    [
      ask(
        'treatment',
        'What should we see while the song plays?',
        'Tell a story|Follow a performer|Dreamy scenery|Abstract shapes',
        /perform(er|ance)|abstract|scenery|story/i,
      ),
      ask(
        'pace',
        'How should it move with the music?',
        'Follow the beat|Long, slow shots|Fast cuts',
        /fast cuts|slow shots|on the beat/i,
      ),
    ],
    'Open with a striking image|Follow the movement|Find a small detail|Build to the strongest beat|Return to the opening image',
  ),
  Skit: guide(
    /skit|sketch|comedy bit/i,
    'A barista takes every order way too literally.',
    [
      ask(
        'cast',
        'Who gets into trouble?',
        'Two best friends|Awkward strangers|One very serious person',
        /friends|strangers|siblings/i,
      ),
      ask(
        'ending',
        'How should the joke land?',
        'A sudden twist|An awkward silence|A callback to the opening',
        /twist|punchline|callback/i,
      ),
    ],
    'Set up the ordinary situation|Introduce the misunderstanding|Make it worse|Hold on the reaction|Land the punchline',
  ),
  'YouTube video': guide(
    /youtube|vlog|channel video/i,
    'I tried living without a phone for seven days.',
    [
      ask(
        'audience',
        'Who are you making this for?',
        'Curious newcomers|Fans of my channel|People learning a skill',
        /beginners|newcomers|my subscribers/i,
      ),
      ask(
        'structure',
        'What will keep them watching?',
        'A challenge|A personal story|A step-by-step demonstration|A review',
        /challenge|step.by.step|review/i,
      ),
    ],
    'Show the payoff first|Introduce the question|Show the process|Reveal the surprise|Leave one takeaway',
  ),
  Movie: guide(
    /movie|feature film|short film|cinema|\bfilm\b/i,
    'A lighthouse keeper spots a signal from an abandoned island.',
    [
      ask(
        'genre',
        'What kind of film do you have in mind?',
        'Thriller|Romance|Drama|Sci-fi|Comedy',
        /thriller|romance|drama|sci.fi|comedy|horror/i,
      ),
      ask(
        'conflict',
        'What stands in the main character’s way?',
        'A secret|A race against time|An impossible choice',
        /secret|race against time|impossible choice/i,
      ),
    ],
    'Establish the world|Introduce the lead|Reveal the obstacle|Force a choice|Hold on the aftermath',
  ),
  Show: guide(
    /\bshow\b|episode|series|pilot|sitcom/i,
    'A neighborhood diner where every customer comes from a different decade.',
    [
      ask(
        'series',
        'What kind of show is this?',
        'Sitcom|Drama series|Reality series|Talk show',
        /sitcom|drama series|reality series|talk show/i,
      ),
      ask(
        'episode',
        'Where are we in the series?',
        'The pilot|A standalone episode|A season finale',
        /pilot|season finale|standalone/i,
      ),
    ],
    'Cold open|Introduce a recurring character|Set up the episode problem|Change the stakes|End on a hook for next time',
  ),
  Commercial: guide(
    /commercial|advert|promo|\bad\b|brand video/i,
    'An ad for a tiny coffee shop that opens before sunrise.',
    [
      ask(
        'audience',
        'Who needs to see this?',
        'First-time customers|Returning customers|Busy professionals',
        /for (busy|new|first.time|returning) /i,
      ),
      ask(
        'action',
        'What should viewers do next?',
        'Visit the store|Try it today|Learn more|Book a demo',
        /visit the store|try it today|learn more|book a demo/i,
      ),
    ],
    'Catch the eye|Show the need|Show the product in use|Reveal the benefit|Close on the product and invitation',
  ),
  'Short / Reel': guide(
    /tiktok|shorts\b|short video|reel\b|vertical video/i,
    'A sunrise hike with a surprise at the summit.',
    [
      ask('hook', 'How should we grab attention?', 'Start at the end|A surprising detail|Before and after'),
      ask(
        'pace',
        'How quick should the cuts feel?',
        'Fast cuts|Follow the beat|Long, slow shots',
        /fast cuts|slow shots/i,
      ),
    ],
    'Open on a hook|Cut to the setup|Build anticipation|Reveal the payoff|Loop back to the first frame',
  ),
  Documentary: guide(
    /documentary|nonfiction|docuseries/i,
    'A day with the people who repair old fishing boats.',
    [
      ask(
        'lens',
        'Whose perspective should lead?',
        'The people involved|An outside observer|A local historian',
      ),
      ask('evidence', 'What should the camera focus on?', 'Daily routines|Places and details|Interviews'),
    ],
    'Establish the place|Observe a person at work|Show a telling detail|Widen the context|Return to the human story',
  ),
  Animation: guide(
    /animation|cartoon|animated/i,
    'A paper boat leaves a flooded city and finds the sea.',
    [
      ask(
        'medium',
        'What should the animation look like?',
        'Cut paper|Clay stop motion|Watercolor|Hand-drawn lines',
        /cut paper|clay|watercolo.r|hand.drawn/i,
      ),
      ask(
        'motion',
        'How should the characters move?',
        'Playful and bouncy|Slow and graceful|Snappy and expressive',
      ),
    ],
    'Introduce the world|Reveal the character|Start a journey|Transform the scene|Settle on a final pose',
  ),
  Trailer: guide(
    /trailer|teaser/i,
    'A teaser for a mystery set on a silent train.',
    [
      ask('tone', 'How should the trailer feel?', 'Suspenseful|Epic|Fun and bright'),
      ask('reveal', 'How much do we give away?', 'Keep it mysterious|Reveal the hero|Show the big set piece'),
    ],
    'Open on a mystery|Flash to the hero|Raise the stakes|Accelerate the action|Cut away before the answer',
  ),
  Podcast: guide(
    /podcast|interview/i,
    'A conversation about the first night of a world tour.',
    [
      ask('speakers', 'Who is speaking?', 'A solo host|Two hosts|A host and a guest'),
      ask(
        'treatment',
        'What belongs on screen?',
        'Illustrated cutaways|A studio conversation|Atmospheric scenery',
      ),
    ],
    'Open with the topic|Set the scene|Illustrate the conversation|Focus on a detail|End on a reflection',
  ),
  Explainer: guide(
    /tutorial|how.to|explainer|explain /i,
    'Explain how light travels through a camera lens.',
    [
      ask('audience', 'Who is learning this?', 'Absolute beginners|Students|Experienced viewers'),
      ask('method', 'How should we teach it?', 'A real example|A visual analogy|One step at a time'),
    ],
    'Pose the question|Show the parts|Demonstrate the first step|Connect the steps|Recap the answer',
  ),
  'Something else': guide(
    /$^/,
    'A quiet portrait of a city just before everyone wakes up.',
    [
      ask('goal', 'What do you want people to take away?', 'A feeling|A new idea|A memorable story'),
      ask('treatment', 'How should we tell it?', 'Through a character|Through places|Through details'),
    ],
    'Set the scene|Find the subject|Explore a detail|Change perspective|Leave a lasting image',
  ),
}
export function identify(text: string) {
  const order: Format[] = [
    'Music video',
    'Trailer',
    'Short / Reel',
    'Skit',
    'Commercial',
    'Podcast',
    'Documentary',
    'YouTube video',
    'Show',
    'Animation',
    'Explainer',
    'Movie',
  ]
  return order.find((f) => guides[f].match.test(text))
}
export function lengthInText(text: string) {
  const m = text.match(/\b(\d+(?:\.\d+)?)\s*[- ]?\s*(seconds?|secs?|s|minutes?|mins?|min|m)\b/i)
  if (!m) return
  const value = Math.round(Number(m[1]) * (m[2].toLowerCase().startsWith('m') ? 60 : 1))
  return value >= 2 && value <= 600 ? value : undefined
}
export const engines = [
  'offline',
  'fal-ai/veo3.1/fast',
  'veo3.1_fast',
  'gen4.5',
  'kling3.0_standard',
  'fal-ai/flux/schnell',
  'black-forest-labs/flux-schnell',
] as const
export const briefSchema = z.object({
  format: z.enum(formats),
  idea: z.string().trim().min(1).max(600),
  answers: z.record(z.string().max(32), z.string().max(160)).refine((x) => Object.keys(x).length <= 8),
  seconds: z.number().min(2).max(600),
  portrait: z.boolean(),
  engine: z.enum(engines),
  audio: z.enum(['song', 'score', 'silent']),
  requireSync: z.boolean().optional(),
  requirePhoto: z.boolean().optional(),
  story: z
    .array(z.object({ title: z.string().max(70), description: z.string().max(550) }))
    .min(1)
    .max(12)
    .optional(),
  edits: z.array(z.string().trim().min(1).max(900)).max(200).optional(),
})
export type Brief = z.infer<typeof briefSchema>
export function requiredInputs(b: Pick<Brief, 'idea' | 'answers' | 'requireSync' | 'requirePhoto'>) {
  const text = [b.idea, ...Object.values(b.answers)].join(' ')
  const sync =
    !!b.requireSync ||
    /lip[ -]?(?:sync|synch|sing)|sing(?:ing|s)? (?:along|to (?:my|the) (?:song|track))|mouth (?:animation|movements?)/i.test(
      text,
    )
  const photo =
    !!b.requirePhoto ||
    /\bavatars?\b|(?:upload|attach|supply|bring|provide|use|animate|reference|my|own|from)\b.{0,48}\b(?:images?|portraits?|pictures?|photos?|headshots?|pics?)\b|(?:image|photo)[ -]to[ -]video|character references?/i.test(
      text,
    )
  const song =
    sync ||
    /(?:uploaded|existing|recorded|my|attached)\s+(?:song|track|recording)|(?:song|track).{0,18}recorded|sync.{0,20}(?:song|music|track)/i.test(
      text,
    )
  return { sync, photo, song }
}
export type Song = { name: string; duration: number }
export type Progress = { message: string; fraction: number; key?: string }
export function plan(b: Brief, wave: number[] = []) {
  const length = Math.round(b.seconds * 1000)
  const film = b.engine !== 'offline' && model(b.engine).output === 'video'
  const pace = b.answers.pace || b.idea
  const period = /slow|linger/i.test(pace) ? 8 : /fast|rapid/i.test(pace) ? 4 : 6
  const n = Math.ceil(length / (period * 1000))
  const seconds = ([4, 6, 8] as const).find((v) => v * 1000 >= length / n) ?? 8
  const points = [0]
  for (let i = 1; i < n; i++) {
    const ideal = Math.round((length * i) / n)
    const radius = Math.min(450, Math.floor(length / n / 6))
    const lo = film ? Math.max(ideal - radius, length - (n - i) * seconds * 1000) : ideal - radius
    const hi = film ? Math.min(ideal + radius, points[i - 1] + seconds * 1000) : ideal + radius
    let best = Math.max(lo, Math.min(ideal, hi)),
      score = 0
    for (let j = Math.ceil(lo / 20); j <= Math.floor(hi / 20); j++) {
      const rise = (wave[j] || 0) - (wave[j - 2] || 0) - Math.abs(j * 20 - ideal) / 60
      if (rise > score) {
        score = rise
        best = j * 20
      }
    }
    points.push(best)
  }
  points.push(length)
  const beats = guides[b.format].beats
  const lines = b.idea
    .split(/(?:\n|[.!?]\s+|,?\s+then\s+)/i)
    .map((x) => x.trim())
    .filter(Boolean)
  const brief = [b.format, b.idea, ...Object.values(b.answers)].join('. ')
  const angles = [
    'Wide establishing view',
    'Medium tracking shot',
    'Extreme close-up',
    'Overhead angle',
    'Low angle',
    'Slow push in',
  ]
  return points.slice(0, -1).map((start, i) => {
    const part = b.story?.[n === 1 ? 0 : Math.round((i * (b.story.length - 1)) / (n - 1))]
    const title = part?.title ?? beats[n === 1 ? 0 : Math.round((i * (beats.length - 1)) / (n - 1))]
    const line = lines[Math.min(lines.length - 1, Math.floor((i * lines.length) / n))] || b.idea
    const prompt =
      b.edits?.[i] ??
      (part
        ? part.description + (n > (b.story?.length || 0) ? '. ' + angles[i % angles.length] : '')
        : undefined) ??
      [
        brief.slice(0, 684),
        title,
        angles[i % angles.length],
        lines.length > 1 ? 'Focus on ' + line.slice(0, 95) : '',
        'Consistent subjects and palette. No on-screen text.',
      ]
        .filter(Boolean)
        .join('. ')
        .slice(0, 900)
    return { start, length: points[i + 1] - start, title, line, prompt, seconds: film ? seconds : undefined }
  })
}
export function quote(b: Brief) {
  const shots = plan(b)
  const rate =
    b.engine === 'offline'
      ? 0
      : estimate({
          model: b.engine,
          seconds: shots[0].seconds,
          prompt: b.idea,
          scene: '',
          refs: [],
          consent: false,
        })
  if (rate === null) throw Error('Cannot price this model.')
  return { count: shots.length, cost: Math.round(rate * shots.length * 100000) / 100000 }
}
