import { _electron as electron } from 'playwright'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { probe } from '../dist/packages/media/files.js'
const root = mkdtempSync(join(tmpdir(), 'of-first-movie-'))
const output = join(root, 'first.mp4')
const app = await electron.launch({
  executablePath: process.env.OPENFRAME_BIN,
  args: [
    ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : []),
    ...(process.env.OPENFRAME_BIN ? [] : ['.']),
  ],
  env: { ...process.env, OPENFRAME_HOME: root },
})
const watchdog = setTimeout(() => {
  console.error('Timed out waiting for the Electron lesson.')
  app.process().kill()
  process.exit(1)
}, 120_000)
const page = await app.firstWindow({ timeout: 30000 })
page.setDefaultTimeout(45000)
const click = async (name) => {
  console.log('Lesson action', name)
  await page.getByRole('button', { name, exact: true }).first().click()
}
const shot = async (name) => {
  if (!process.env.OPENFRAME_SCREENSHOTS) return
  await page.waitForTimeout(500)
  await page.screenshot({
    path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/' + name + '.png' : join(root, name + '.png'),
  })
}
console.log('Fresh test directory', root)
try {
  await app.evaluate(({ dialog, clipboard, safeStorage, shell }, file) => {
    shell.showItemInFolder = () => {}
    // No access to the system clipboard, a live key, or a real provider in this harness.
    clipboard.readText = async () => 'example-test-only-placeholder'
    dialog.showMessageBox = async (_w, d) => ({
      response:
        d.message.startsWith('Paste your clipboard') || d.message.startsWith('Remove your saved') ? 1 : 0,
    })
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file })
    safeStorage.isEncryptionAvailable = () => true
    safeStorage.getSelectedStorageBackend = () => 'test'
    safeStorage.encryptString = (x) => Buffer.from([...x].reverse().join(''))
    safeStorage.decryptString = (b) => [...String(b)].reverse().join('')
    globalThis.fetch = async (url, init) => {
      if (
        !url.startsWith('https://generativelanguage.googleapis.com/v1beta/models?') ||
        init.method !== 'GET' ||
        init.headers['x-goog-api-key'] !== 'example-test-only-placeholder'
      )
        throw Error('Unexpected connection')
      return Response.json({ models: [{ name: 'test' }] })
    }
  }, output)
  await page.getByText('API keys & models').click()
  await click('Veo')
  assert.equal(await page.locator('.connection').count(), 2)
  await page.locator('.connection').filter({ hasText: 'Runway' }).first().locator('button').first().click()
  await page.getByText('Kling 3 Pro', { exact: true }).waitFor()
  await click('Veo')
  await page
    .locator('.connection')
    .filter({ hasText: 'Google · Omni' })
    .first()
    .locator('button')
    .first()
    .click()
  await shot('keys')
  await click('Paste')
  await page.getByText(/Unsaved key/).waitFor()
  assert.equal(await page.locator('input[type=password]').inputValue(), '••••••••••••••••')
  await click('Test connection')
  await page.getByText(/Connected ·/).waitFor()
  await click('Save key')
  await page.getByText('Saved on this computer', { exact: true }).waitFor()
  assert(!readFileSync(join(root, 'keys', 'Gemini.bin'), 'utf8').includes('example-test-only-placeholder'))
  await click('Test connection')
  await page.getByText(/Connected ·/).waitFor()
  assert(!(await page.content().then((s) => s.includes('example-test-only-placeholder'))))
  await click('Remove key')
  await page.getByText(/Copy the key from/).waitFor()
  await click('Close dialog')
  await page.getByText('Make my first movie').first().click()
  await click('Play the movie')
  await page.waitForTimeout(400)
  await click('Find my first cut')
  await shot('lesson')
  const clips = page.locator('.clip')
  assert.equal(await clips.count(), 4)
  await click('Split at 2 seconds')
  assert.equal(await clips.count(), 5)
  await page.getByLabel('Opening title').fill('My first movie')
  await click('Add opening title')
  await click('Apply volume')
  await click('Export my movie')
  await page.getByLabel('Short edge').selectOption('360')
  await click('Choose file and render')
  await click('Finish lesson')
  const info = await probe(output)
  assert.equal(info.duration, 12000)
  assert.equal(info.audio, true)
  await page.locator('.formatTabs').getByText('Video').click()
  await page.getByLabel('Video length').selectOption('4')
  await page.getByLabel('Sound', { exact: true }).check()
  await page.locator('.inspect footer').getByText('$0.6', { exact: true }).waitFor()
  await shot('video')
  await click('Configure fal.ai')
  await page.getByLabel('fal.ai key').waitFor()
  await click('Close dialog')
  assert.equal(await page.getByLabel('Video length').inputValue(), '4')
  console.log('Masked key, fixture probe, first movie and Veo estimate OK', info)
} catch (e) {
  console.error((await page.locator('body').innerText()).slice(-1000))
  await page.screenshot({ path: join(root, 'failure.png'), timeout: 5000 }).catch(() => {})
  throw e
} finally {
  await app.close()
  clearTimeout(watchdog)
}
