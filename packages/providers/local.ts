import { z } from 'zod'
import { bounded } from './http.js'
const nodes = z.record(
  z.string().regex(/^\d+$/),
  z.object({
    class_type: z.enum([
      'KSampler',
      'KSamplerAdvanced',
      'CheckpointLoaderSimple',
      'CLIPTextEncode',
      'EmptyLatentImage',
      'VAEDecode',
      'SaveImage',
    ]),
    inputs: z.record(z.string(), z.unknown()),
  }),
)
export function graph(json: string, prompt: string) {
  const g = nodes.parse(JSON.parse(json))
  let found = false
  for (const n of Object.values(g)) {
    if (n.class_type === 'CLIPTextEncode' && n.inputs.text === '{{prompt}}') {
      n.inputs.text = prompt
      found = true
    }
    if (n.class_type === 'SaveImage') n.inputs.filename_prefix = 'OpenFrame'
  }
  if (!found) throw Error('Set a CLIPTextEncode text field to {{prompt}} in the local API workflow')
  return g
}
export async function suggest(model: string, prompt: string, request = fetch) {
  if (!/^[a-z0-9_.:/-]+$/i.test(model) || model.includes('cloud')) throw Error('Choose a local model tag')
  const res = await request('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false }),
    signal: AbortSignal.timeout(120000),
  })
  return z
    .string()
    .max(80000)
    .parse(JSON.parse(String(await bounded(res, 2000000))).response)
}
