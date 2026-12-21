import { graph } from './local.js'
import { readFile, stat } from 'node:fs/promises'
import { model, type Model } from './catalog.js'
import type { Job } from '../core/schema.js'
import { bounded, download } from './http.js'
import { ff, input } from '../media/files.js'
export type Result = { external: string } | { data: Buffer } | { pending: true } | { failed: true }
export interface Adapter {
  submit(): Promise<Result>
  poll(): Promise<Result>
  cancel(): Promise<void>
}
export function adapter(
  job: Job,
  key: string,
  paths: string[],
  signal: AbortSignal,
  request = fetch,
  receive = download,
): Adapter {
  const r = job.input,
    m = model(r.model),
    provider = m.provider
  const comfy = 'http://127.0.0.1:8188'
  const runway = 'https://api.dev.runwayml.com/v1'
  const rep = 'https://api.replicate.com/v1',
    fal = 'https://queue.fal.run/',
    sync = 'https://api.sync.so/v2/generate'
  const headers: Record<string, string> =
    provider === 'Runway'
      ? { Authorization: 'Bearer ' + key, 'X-Runway-Version': '2024-11-06' }
      : provider === 'Gemini'
        ? { 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' }
        : provider === 'Sync Labs'
          ? { 'x-api-key': key }
          : provider === 'ElevenLabs'
            ? { 'xi-api-key': key }
            : provider === 'Local HTTP' || provider === 'ComfyUI'
              ? {}
              : { Authorization: (provider === 'fal.ai' ? 'Key ' : 'Bearer ') + key }
  async function send(url: string, payload?: unknown, method = payload ? 'POST' : 'GET') {
    const form = payload instanceof FormData
    return bounded(
      await request(url, {
        method,
        redirect: 'error',
        signal,
        headers: {
          ...headers,
          ...(form ? { 'Idempotency-Key': job.id } : { 'Content-Type': 'application/json' }),
        },
        body: form ? payload : JSON.stringify(payload),
      }),
    )
  }
  async function json(...args: Parameters<typeof send>) {
    return JSON.parse(String(await send(...args)))
  }
  function accepted(x: unknown): Result {
    if (typeof x !== 'string' || !/^[-a-zA-Z0-9_]{1,180}$/.test(x)) throw Error('Invalid response')
    return { external: x }
  }
  const ref = job.external,
    base =
      provider === 'Runway'
        ? runway + '/tasks/' + ref
        : provider === 'fal.ai'
          ? fal + m.id.split('/').slice(0, 2).join('/') + '/requests/' + ref
          : provider === 'Replicate'
            ? rep + '/predictions/' + ref
            : sync + '/' + ref
  return {
    async submit() {
      switch (provider) {
        case 'OpenAI': {
          const result = await json('https://api.openai.com/v1/images/generations', {
            model: m.id,
            prompt: r.prompt,
          })
          return decoded(result.data?.[0]?.b64_json)
        }
        case 'Gemini': {
          const result = await json('https://generativelanguage.googleapis.com/v1beta/interactions', {
            model: m.id,
            input: r.prompt,
          })
          if (result.status !== 'completed' || !Array.isArray(result.steps)) throw Error('Invalid response')
          const output = result.steps
            .filter((v: { type: string }) => v.type === 'model_output')
            .flatMap((v: { content: unknown[] }) => v.content)
          return decoded(output.find((v: { type: string }) => v?.type === m.output)?.data)
        }
        case 'Runway': {
          const landscape = r.ratio !== '9:16'
          const ratio =
            m.videoRate?.quality === '1080p'
              ? landscape
                ? '1920:1080'
                : '1080:1920'
              : landscape
                ? '1280:720'
                : '720:1280'
          const withImage = m.mode === 'Image to video'
          const promptImage = withImage ? await firstFrame(paths[0], landscape, signal) : undefined
          return accepted(
            (
              await json(runway + (withImage ? '/image_to_video' : '/text_to_video'), {
                model: m.remoteId ?? m.id,
                promptImage,
                promptText: r.prompt,
                duration: r.seconds ?? 6,
                ratio,
                audio: m.videoRate?.audio === undefined ? undefined : !!r.soundtrack,
              })
            ).id,
          )
        }
        case 'OmniVoice':
          throw Error('Use the desktop voice worker')
        case 'Demo':
          return { data: await readFile(paths[0]) }
        case 'fal.ai':
          return accepted((await json(fal + m.id, await falInput(m, job, paths, signal))).request_id)
        case 'Replicate':
          return accepted(
            (
              await json(rep + '/models/' + m.id + '/predictions', {
                input: { prompt: r.prompt, aspect_ratio: r.ratio, seed: r.seed, output_format: 'png' },
              })
            ).id,
          )
        case 'Sync Labs': {
          const form = new FormData()
          form.set('model', m.id)
          if (r.occlusion && m.id !== 'sync-3')
            form.set('options', JSON.stringify({ occlusion_detection_enabled: true }))
          for (const [i, path] of paths.entries()) {
            if ((await stat(path)).size > 100 * 1024 ** 2) throw Error('Clip exceeds upload limit')
            const content = await readFile(path)
            if (i ? content.toString('ascii', 8, 12) !== 'WAVE' : content.toString('ascii', 4, 8) !== 'ftyp')
              throw Error('Prepare WAV and MP4 segments before uploading')
            form.set(
              m.refs[i],
              new Blob([new Uint8Array(content)], { type: i ? 'audio/wav' : 'video/mp4' }),
              i ? 'voice.wav' : 'picture.mp4',
            )
          }
          return accepted((await json(sync, form)).id)
        }
        case 'Vertex AI': {
          const result = await json(
            'https://us-central1-aiplatform.googleapis.com/v1/projects/' +
              r.projectCode +
              '/locations/us-central1/publishers/google/models/' +
              m.id +
              ':predict',
            { instances: [{ prompt: r.prompt }], parameters: { sampleCount: 1, aspectRatio: r.ratio } },
          )
          return { data: Buffer.from(result.predictions[0].bytesBase64Encoded, 'base64') }
        }
        case 'ElevenLabs':
          return {
            data: await send('https://api.elevenlabs.io/v1/text-to-speech/' + r.voice, {
              text: r.prompt,
              model_id: m.id,
            }),
          }
        case 'ComfyUI':
          return accepted((await json(comfy + '/prompt', { prompt: graph(key, r.prompt) })).prompt_id)
        case 'Local HTTP':
          return { data: await send('http://127.0.0.1:8189/generate', { prompt: r.prompt }) }
      }
    },
    async poll() {
      if (!ref || !m.async) throw Error('No remote job')
      if (provider === 'ComfyUI') {
        const row = (await json(comfy + '/history/' + ref))[ref]
        if (!row) return { pending: true }
        if (row.status?.status_str === 'error') return { failed: true }
        const first = Object.values(
          row.outputs as Record<string, { images?: { filename: string }[] }>,
        ).flatMap((v) => v.images || [])[0]
        if (!first || !/^[a-z0-9_.-]+$/i.test(first.filename)) throw Error('Unexpected Comfy output')
        return {
          data: await send(comfy + '/view?type=output&filename=' + encodeURIComponent(first.filename)),
        }
      }
      const status = await json(base + (provider === 'fal.ai' ? '/status' : ''))
      if (
        ['NO_OP', 'FAILED', 'REJECTED', 'CANCELED', 'CANCELLED', 'failed', 'canceled'].includes(status.status)
      )
        return { failed: true }
      if (
        [
          'IN_QUEUE',
          'IN_PROGRESS',
          'PENDING',
          'THROTTLED',
          'PROCESSING',
          'RUNNING',
          'starting',
          'processing',
          'QUEUED',
          'POST_PROCESSING',
        ].includes(status.status)
      )
        return { pending: true }
      if (!['COMPLETED', 'SUCCEEDED', 'succeeded'].includes(status.status)) throw Error('Unknown response')
      const data = provider === 'fal.ai' ? await json(base) : status
      const url =
        data.images?.[0]?.url ??
        data.video?.url ??
        data.audio_file?.url ??
        data.outputUrl ??
        (Array.isArray(data.output) ? data.output[0] : data.output)
      if (typeof url !== 'string') throw Error('No result')
      return { data: await receive(url, signal) }
    },
    async cancel() {
      if (!m.cancel || !ref) throw Error('Cancellation unavailable')
      if (provider === 'Runway') {
        const res = await request(base, { method: 'DELETE', headers, signal, redirect: 'error' })
        if (!res.ok) throw Error('Cancel rejected')
        return
      }
      await send(base + '/cancel', undefined, provider === 'fal.ai' ? 'PUT' : 'POST')
    },
  }
}
function decoded(data: unknown): Result {
  if (typeof data !== 'string' || !data.length || data.length % 4 === 1 || /[^a-zA-Z0-9=+/]/.test(data))
    throw Error('Invalid response')
  const buffer = Buffer.from(data, 'base64')
  if (!buffer.length) throw Error('Invalid response')
  return { data: buffer }
}
// Match the framing shown in Studio and keep inline images below the Runway data URI limit.
async function firstFrame(path: string, wide: boolean, signal: AbortSignal) {
  const size = wide ? '1280:720' : '720:1280'
  const bytes = await ff(
    [
      ...input(path),
      '-vf',
      'scale=' + size + ':force_original_aspect_ratio=increase,crop=' + size + ',setsar=1',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      'pipe:1',
    ],
    signal,
  )
  const uri = 'data:image/jpeg;base64,' + bytes.toString('base64')
  if (uri.length > 5000000) throw Error('Choose a smaller picture')
  return uri
}
async function falInput(m: Model, j: Job, paths: string[], signal: AbortSignal) {
  const { prompt, seed, ratio = '16:9', negative, frames, resolution } = j.input
  if (m.mode === 'Video to video') {
    const bytes = await readFile(paths[0])
    if (bytes.toString('ascii', 4, 8) !== 'ftyp') throw Error('MP4 required')
    return {
      prompt,
      video_url: 'data:video/mp4;base64,' + bytes.toString('base64'),
      duration: 2,
      resolution: '720p',
    }
  }
  const png = async (path: string) =>
    'data:image/png;base64,' +
    (
      await ff([...input(path), '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'], signal)
    ).toString('base64')
  if (m.mode === 'Reference to video')
    return {
      prompt,
      image_urls: await Promise.all(paths.map(png)),
      generate_audio: true,
      duration: '8s',
      resolution: '720p',
    }
  const image_url = paths.length ? await png(paths[0]) : undefined
  if (m.videoRate)
    return {
      prompt,
      image_url,
      aspect_ratio: ratio,
      duration: (j.input.seconds ?? 6) + 's',
      generate_audio: !!j.input.soundtrack,
      resolution: '720p',
    }
  if (m.wan)
    return {
      prompt,
      image_url,
      seed,
      aspect_ratio: ratio,
      negative_prompt: negative,
      num_frames: frames ?? 81,
      resolution: resolution ?? '720p',
    }
  if (m.output === 'audio') return { prompt, seconds_total: 30 }
  if (image_url) return { prompt, image_url }
  return {
    prompt,
    seed,
    image_size: ratio === '1:1' ? 'square_hd' : ratio === '16:9' ? 'landscape_16_9' : 'portrait_16_9',
    num_images: 1,
  }
}
