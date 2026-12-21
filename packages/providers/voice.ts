import { spawn } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Input } from '../core/schema.js'
import { ff, input } from '../media/files.js'

export function voiceEngine(root: string) {
  const base = join(root, 'engines')
  const python = join(base, 'omnivoice', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  const model = join(base, 'omnivoice-model')
  const ready =
    existsSync(python) &&
    statSync(join(model, 'model.safetensors'), { throwIfNoEntry: false })?.size === 2450344112 &&
    statSync(join(model, 'audio_tokenizer/model.safetensors'), { throwIfNoEntry: false })?.size === 805665628
  return { python, model, ready }
}

export async function clone(root: string, worker: string, source: string, r: Input, signal: AbortSignal) {
  const engine = voiceEngine(root)
  if (!engine.ready || !r.consent || !r.nonCommercial || !r.transcript?.trim())
    throw Error('Voice setup or permission missing')
  const work = await mkdtemp(join(tmpdir(), 'of-voice-'))
  try {
    const ref = join(work, 'reference.wav'),
      output = join(work, 'take.wav')
    await ff(
      [
        '-ss',
        String(r.audioIn ?? 0),
        ...input(source),
        '-t',
        String(r.sampleLength ?? 10),
        '-ac',
        '1',
        '-ar',
        '24000',
        '-c:a',
        'pcm_s16le',
        ref,
      ],
      signal,
    )
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(engine.python, ['-I', worker, engine.model, ref, output], {
        cwd: work,
        stdio: ['pipe', 'ignore', 'ignore'],
        signal,
        windowsHide: true,
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          USERPROFILE: process.env.USERPROFILE,
          SystemRoot: process.env.SystemRoot,
          TEMP: tmpdir(),
          TMPDIR: tmpdir(),
          OPENFRAME_VOICE_CPU: process.env.OPENFRAME_VOICE_CPU,
        },
      })
      proc.on('error', reject)
      proc.on('close', (code) => (code === 0 ? resolve() : reject(Error('OmniVoice worker failed'))))
      proc.stdin.on('error', reject)
      proc.stdin.end(
        JSON.stringify({
          consent: r.consent,
          text: r.prompt,
          transcript: r.transcript,
          duration: r.targetSeconds,
          steps: r.steps ?? 32,
        }),
      )
    })
    return await readFile(output)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
