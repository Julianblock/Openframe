// Opt-in. Supply the synthetic fixture documented in docs/performance.md.
import { _electron as electron } from 'playwright'
import { mkdtempSync, symlinkSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { Store } from '../dist/packages/core/store.js'
import { probe } from '../dist/packages/media/files.js'
const reference = process.env.OPENFRAME_SYNTHETIC_REFERENCE
if (!reference)
  throw Error('Specify OPENFRAME_SYNTHETIC_REFERENCE. Only use the documented synthetic test voice.')
const root = mkdtempSync(join(tmpdir(), 'of-local-voice-'))
symlinkSync(
  join(process.env.OPENFRAME_HOME || join(homedir(), '.openframe-studio'), 'engines'),
  join(root, 'engines'),
  'junction',
)
const app = await electron.launch({
  executablePath: process.env.OPENFRAME_BIN,
  args: process.env.OPENFRAME_BIN ? [] : ['.'],
  env: { ...process.env, OPENFRAME_HOME: root },
})
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(20000)
  const click = async (name) => page.getByRole('button', { name, exact: true }).first().click()
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] })
  }, resolve(reference))
  await click('Studio')
  await click('New project')
  await page.getByLabel('Project name').fill('Synthetic recording')
  await click('Create project')
  await click('Voice')
  await click('Import recording')
  await page
    .getByLabel('Voice reference')
    .locator('option')
    .filter({ hasText: /wav/i })
    .waitFor({ state: 'attached' })
  await page
    .getByLabel('Exact words')
    .fill('My name is Mara. I followed the river until the light began to fade.')
  await page.getByLabel('New dialogue').fill('We crossed the mountains and saw the sea for the first time.')
  await page.getByLabel('Delivery').selectOption('16')
  await page.getByLabel('Target seconds').fill('4')
  const submit = page.getByRole('button', { name: 'Generate local voice' })
  assert(await submit.isDisabled())
  await page.getByLabel(/explicit permission/).check()
  assert(await submit.isDisabled())
  await page.getByLabel(/noncommercial under/).check()
  await submit.click()
  await page.locator('.take').waitFor()
  await page
    .locator('.take audio, .take [role=alert], .take:has-text("Failed")')
    .first()
    .waitFor({ timeout: 900000 })
  assert.equal(await page.locator('.take audio').count(), 1, await page.locator('.take').innerText())
  if (process.env.OPENFRAME_SCREENSHOTS) {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1510, 960))
    await page.locator('.recording').evaluate((el) => (el.scrollTop = 0))
    await page.waitForTimeout(600)
    await page.screenshot({ path: 'docs/voice.png' })
  }
  await page.getByText('Use for lip sync').click()
  assert.match(
    await page.getByLabel('Replacement audio').locator('option:checked').innerText(),
    /Synthetic voice/,
  )
} finally {
  await app.close()
}
const db = new Store(root)
const j = db.jobs()[0]
assert.equal(j.state, 'Completed')
assert.equal(j.estimate, 0)
const path = db.path(j.project, j.asset)
const info = await probe(path)
assert(Math.abs(info.duration - 4000) <= 100)
assert.equal(info.kind, 'audio')
console.log({ path, info })
