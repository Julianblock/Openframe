import type { Provider } from './catalog.js'
import { bounded } from './http.js'

// Both browser links and read-only probe destinations are pinned here, never supplied by the renderer.
export const portals: Partial<Record<Provider, string>> = {
  Gemini: 'https://aistudio.google.com/apikey',
  OpenAI: 'https://platform.openai.com/api-keys',
  Runway: 'https://dev.runway.com/',
  'fal.ai': 'https://fal.ai/dashboard/keys',
  Replicate: 'https://replicate.com/account/api-tokens',
  'Sync Labs': 'https://sync.so/docs/api-reference/guides/authentication',
  ElevenLabs: 'https://elevenlabs.io/app/settings/api-keys',
  'Vertex AI': 'https://cloud.google.com/vertex-ai/generative-ai/docs/start/gcp-auth',
}
const probes: Partial<Record<Provider, string>> = {
  Gemini: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
  OpenAI: 'https://api.openai.com/v1/models',
  Runway: 'https://api.dev.runwayml.com/v1/organization',
  'fal.ai': 'https://api.fal.ai/v1/models?limit=1',
  Replicate: 'https://api.replicate.com/v1/account',
  'Sync Labs': 'https://api.sync.so/v2/generations?limit=1',
  ElevenLabs: 'https://api.elevenlabs.io/v1/user',
  'Vertex AI': 'https://cloudresourcemanager.googleapis.com/v1/projects?pageSize=1',
}
export async function checkConnection(provider: Provider, secret: string, request = fetch) {
  const url = probes[provider]
  if (!url || !secret) return 'Add a key first'
  const headers: Record<string, string> =
    provider === 'Gemini'
      ? { 'x-goog-api-key': secret }
      : provider === 'Sync Labs'
        ? { 'x-api-key': secret }
        : provider === 'ElevenLabs'
          ? { 'xi-api-key': secret }
          : { Authorization: (provider === 'fal.ai' ? 'Key ' : 'Bearer ') + secret }
  if (provider === 'Runway') headers['X-Runway-Version'] = '2024-11-06'
  try {
    const res = await request(url, {
      method: 'GET',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) {
      await res.body?.cancel()
      if (res.status === 429) return 'Rate limited. Try later.'
      if (res.status === 401 || res.status === 400) return 'Key rejected. Copy the full key and try again.'
      if (res.status === 403) return 'Permission denied. Check read access for this key.'
      return 'Check failed (HTTP ' + res.status + '). Try again later.'
    }
    const body = JSON.parse(String(await bounded(res, 4194304)))
    if (!body || typeof body !== 'object' || body.error) return 'Unexpected response. Check your connection.'
    return provider === 'fal.ai'
      ? 'Catalog reachable. Generation access unverified.'
      : 'Connected · model access and balance unverified'
  } catch {
    return 'Could not connect. Check your internet or try later.'
  }
}
