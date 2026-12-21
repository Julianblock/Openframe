import { voiceEngine } from '../../../../packages/providers/voice.js'
import { graph } from '../../../../packages/providers/local.js'
import { safeStorage, dialog } from 'electron'
import { readFile, writeFile, rm, stat, mkdir } from 'node:fs/promises'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Provider } from '../../../../packages/providers/catalog.js'
export class Vault {
  constructor(private root: string) {}
  private file(provider: Provider) {
    return join(this.root, 'keys', provider + '.bin')
  }
  private guard() {
    if (
      !safeStorage.isEncryptionAvailable() ||
      (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')
    )
      throw Error('OS keyring unavailable. Unlock or install a supported keyring.')
  }
  has(p: Provider) {
    if (p === 'OmniVoice') return voiceEngine(this.root).ready
    return p === 'Demo' || p === 'Local HTTP' || existsSync(this.file(p))
  }
  read(p: Provider) {
    if (p === 'OmniVoice') return this.has(p) ? 'local' : ''
    if (p === 'Demo' || p === 'Local HTTP') return 'local'
    if (!this.has(p)) return ''
    this.guard()
    return safeStorage.decryptString(readFileSync(this.file(p)))
  }
  private draft?: { provider: Provider; secret: string; expires: number }
  private timer?: ReturnType<typeof setTimeout>
  forget() {
    clearTimeout(this.timer)
    this.draft = undefined
  }
  stage(provider: Provider, value: string) {
    this.forget()
    const secret = value.trim()
    if (!/^[!-~]{6,8192}$/.test(secret)) throw Error('Copy just the key, without a label, spaces or quotes.')
    this.draft = { provider, secret, expires: Date.now() + 300000 }
    this.timer = setTimeout(() => this.forget(), 300000)
  }
  pending(p: Provider) {
    if (!this.draft || this.draft.provider !== p || Date.now() >= this.draft.expires)
      throw Error('Paste your key again. Unsaved keys expire after five minutes.')
    return this.draft.secret
  }
  async save(p: Provider) {
    this.guard()
    const value = this.pending(p)
    await this.write(p, value)
    this.forget()
  }
  private async write(p: Provider, secret: string) {
    await mkdir(join(this.root, 'keys'), { recursive: true, mode: 0o700 })
    await writeFile(this.file(p), safeStorage.encryptString(secret), { mode: 0o600 })
  }
  async configure(p: Provider, clear: boolean) {
    if (p === 'Demo' || p === 'Local HTTP' || p === 'OmniVoice') throw Error('No key required')
    this.forget()
    if (clear) {
      await rm(this.file(p), { force: true })
      return
    }
    this.guard()
    const pick = await dialog.showOpenDialog({
      title: 'Select a file containing only the ' + p + ' key',
      properties: ['openFile'],
    })
    if (pick.canceled) return
    const src = pick.filePaths[0]
    if ((await stat(src)).size > 64000) throw Error('Key file too large')
    const secret = (await readFile(src, 'utf8')).trim()
    if (p === 'ComfyUI') graph(secret, 'preview')
    else if (!/^[!-~]{6,8192}$/.test(secret)) throw Error('Expected one token without whitespace')
    await this.write(p, secret)
  }
}
