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
await ff(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=5', song])
const app = await electron.launch({
  executablePath: process.env.OPENFRAME_BIN,
  args: [
    ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : []),
    ...(process.env.OPENFRAME_BIN ? [] : ['.']),
  ],
  env: { ...process.env, OPENFRAME_HOME: root },
})
const page = await app.firstWindow()
page.setDefaultTimeout(15000)
page.on('pageerror', (e) => console.error(e))
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
async function shot(name, doc = false) {
  await page.waitForTimeout(550)
  await page.screenshot({
    path: join(doc && process.env.OPENFRAME_SCREENSHOTS ? 'docs' : root, name + '.png'),
  })
}
async function drop(...files) {
  await page.evaluate(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.hidden = true
    document.body.append(input)
  })
  const input = page.locator('input[type=file]')
  await input.setInputFiles(files)
  await input.evaluate((el) => {
    const transfer = new DataTransfer()
    for (const file of el.files) transfer.items.add(file)
    document
      .querySelector('.stage')
      .dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    el.remove()
  })
  await page.locator('.busy').waitFor({ state: 'hidden' })
}
try {
  await app.evaluate(({ dialog, shell }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file })
    dialog.showMessageBox = async () => ({ response: 0 })
    shell.showItemInFolder = () => {}
    globalThis.fetch = async () => {
      throw Error('No network allowed')
    }
  }, movie)
  await page.locator('.startPhoto').click({ trial: true })
  await shot('welcome')
  await page.locator('.startPhoto').click()
  await page.locator('.stage').waitFor()
  await shot('empty')
  await drop(resolve('demo/ridge.png'))
  await click('Landscape')
  await shot('photo', true)
  await click('Connect fal.ai')
  await page.getByLabel('fal.ai key').waitFor()
  await click('Close dialog')
  assert.match(await page.getByLabel('What should happen').inputValue(), /Clouds/)
  await click('Pan & zoom · Free')
  await click('Make free clip')
  await page.getByLabel('Take preview').waitFor()
  await shot('take')
  await click('Replace shot')
  await click('Lip sync this shot')
  await drop(song)
  await page.getByTitle('Play selected range').click()
  await page.waitForFunction(
    () => Number(document.querySelector('[aria-label="Audition position"]').value) > 0.15,
  )
  await page.getByTitle('Play selected range').click()
  await page.locator('#timingPreview video').waitFor()
  await shot('sync-editor', true)
  await page.getByText('Test a short section').click()
  await click('Save matched files locally')
  await page.getByText('Saved MP4 and WAV to library').waitFor()
  await click('Add voice only · Free')
  await page.locator('.audio .clip').waitFor()
  await click('Shot')
  await drop(resolve('demo/fog.jpg'))
  await click('Transition after shot 1')
  await click('Dissolve')
  await page.locator('.joinButton.mixed').waitFor()
  await page.waitForFunction(() => document.querySelector('.transport code').textContent >= '00:00:03:17')
  await page.getByTitle('Play or pause (Space)').click()
  await shot('transition', true)
  assert.equal(await page.locator('.transport code').last().textContent(), '00:00:07:12')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1080, 730))
  await page.locator('.clip').last().click()
  await shot('small')
  await click('Export')
  await page.getByText('Advanced settings').click()
  await page.getByLabel('Short edge').selectOption('360')
  await click('Save MP4')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  const info = await probe(movie)
  assert.equal(info.duration, 7500)
  console.log('Photo, offline motion, in-place lip sync preparation and dissolve export OK', info)
} catch (e) {
  await shot('failure')
  console.error((await page.locator('body').innerText()).slice(-1200))
  throw e
} finally {
  await app.close()
}
