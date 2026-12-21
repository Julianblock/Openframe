import { get } from 'node:https'
import { lookup } from 'node:dns/promises'
import { isIPv4 } from 'node:net'
export class ApiError extends Error {
  constructor(public status: number) {
    super(
      (
        {
          401: 'Credentials invalid or expired',
          402: 'Insufficient balance',
          403: 'Access denied',
          422: 'Input rejected',
          429: 'Rate limited',
        } as Record<number, string>
      )[status] || 'Provider HTTP ' + status,
    )
  }
}
export async function bounded(r: Response, max = 128 * 1024 ** 2) {
  if (!r.ok) throw new ApiError(r.status)
  if (!r.body) throw Error('No response')
  let n = 0
  const chunks = []
  for await (const part of r.body) {
    n += part.length
    if (n > max) throw Error('Response too large')
    chunks.push(part)
  }
  return Buffer.concat(chunks)
}
export function publicIPv4(s: string) {
  return (
    isIPv4(s) &&
    !/^(0|10|127|169\.254|192\.(0|168)|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|198\.(1[89]|51)|203\.0|22[4-9]|2[3-5]\d)\./.test(
      s,
    )
  )
}
export async function download(raw: string, signal: AbortSignal) {
  const u = new URL(raw)
  if (u.protocol !== 'https:' || u.port || u.username || u.password) throw Error('Unsafe result URL')
  const { address } = await lookup(u.hostname, { family: 4 })
  if (!publicIPv4(address)) throw Error('Private result URL')
  return new Promise<Buffer>((resolve, reject) => {
    const req = get(
      u,
      { agent: false, family: 4, signal, lookup: (_name, _options, cb) => cb(null, address, 4) },
      (res) => {
        if (res.statusCode !== 200) {
          res.destroy()
          reject(Error('Download rejected'))
          return
        }
        const chunks: Buffer[] = []
        let n = 0
        res.on('data', (b: Buffer) => {
          n += b.length
          if (n > 256 * 1024 ** 2) res.destroy(Error('Result too large'))
          else chunks.push(b)
        })
        res.on('end', () => resolve(Buffer.concat(chunks)))
        res.on('error', reject)
      },
    )
    req.on('error', reject)
  })
}
