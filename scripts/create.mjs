import { _electron as electron } from 'playwright'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { ff, probe } from '../dist/packages/media/files.js'
const root = mkdtempSync(join(tmpdir(), 'openframe-shot-'))
console.log(root)
const song = join(root, 'test-tone.wav'),
  movie = join(root, 'join.mp4')
await ff(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=8.5', song])
const app = await electron.launch({
  executablePath: process.env.OPENFRAME_BIN,
  args: [
    ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : []),
    ...(process.env.OPENFRAME_BIN ? [] : ['.']),
  ],
  env: { ...process.env, OPENFRAME_HOME: root },
})
const page = await app.firstWindow()
page.setDefaultTimeout(35000)
page.on('pageerror', (e) => console.error(e))
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
async function shot(name, docs = false) {
  await page.waitForTimeout(900)
  await page.screenshot({
    path: join(docs && process.env.OPENFRAME_SCREENSHOTS ? 'docs' : root, name + '.png'),
  })
}
try {
  await app.evaluate(({ dialog, shell }, file) => {
    shell.showItemInFolder = () => {}
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file })
    globalThis.fetch = async () => {
      throw Error('No network allowed in this test')
    }
  }, movie)
  await shot('ai-setup', true)
  await click('Work offline')
  const idea = page.getByLabel('Describe your idea')
  await idea.waitFor()
  await shot('welcome', true)
  await idea.fill('A 15-second skit about a barista who takes every order literally.')
  await idea.press('Enter')
  await click('Awkward strangers')
  await shot('interview', true)
  await click('Back')
  await click('Two best friends')
  await click('A sudden twist')
  assert.equal(await page.getByLabel('Length in seconds').inputValue(), '15')
  await page.getByLabel('How should').selectOption('gen4.5')
  await click('Connect Runway')
  await page.getByRole('dialog').waitFor()
  await click('Close dialog')
  await click('Create')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1080, 730))
  await shot('compact')
  await click('More formats')
  await page.getByRole('dialog').getByText('Documentary').click()
  await click('Try an example')
  await click('Start')
  await click('A local historian')
  await click('Choose for me')
  await shot('small-review')
  await click('Create')
  await page.evaluate(() => {
    const el = document.createElement('input')
    el.type = 'file'
    el.hidden = true
    document.body.append(el)
  })
  const file = page.locator('input[type=file]')
  await file.setInputFiles(song)
  await file.evaluate((el) => {
    const transfer = new DataTransfer()
    transfer.items.add(el.files[0])
    document
      .querySelector('.canvas')
      .dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    el.remove()
  })
  await page.getByText(/test-tone.wav/).waitFor()
  await idea.fill('A midnight drive through Tokyo, with the neon reflected in the rain.')
  await click('Choose for me')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1510, 960))
  await shot('plan', true)
  await click('Make my music video')
  await page.locator('.finished video').waitFor()
  await page.locator('.finished video').evaluate(async (v) => {
    v.muted = true
    await v.play()
  })
  await shot('first-cut', true)
  await click('Save MP4')
  await page.getByText('Saved · Save again').waitFor()
  const info = await probe(movie)
  console.log(info)
  assert.ok(info.audio && info.width === 1280 && Math.abs(info.duration - 8500) < 120)
  await click('Edit in Studio')
  await page.locator('.screen video').first().waitFor()
  await click('Back to Create')
  await page.getByRole('button', { name: /Continue A midnight/ }).click()
  await page.locator('.screen video').first().waitFor()
} catch (e) {
  await shot('failure')
  throw e
} finally {
  await app.close()
}
