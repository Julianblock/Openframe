import { _electron as electron } from 'playwright'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { ff, probe } from '../dist/packages/media/files.js'
const root = mkdtempSync(join(tmpdir(), 'openframe-e2e-'))
const output = join(root, 'movie.mp4'),
  song = join(root, 'music.wav')
await ff(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', song])
let app, page
async function launch() {
  app = await electron.launch({
    executablePath: process.env.OPENFRAME_BIN,
    args: [
      ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : []),
      ...(process.env.OPENFRAME_BIN ? [] : ['.']),
    ],
    env: { ...process.env, OPENFRAME_HOME: root },
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(45000)
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await app.evaluate(
    ({ dialog, shell }, [file, audio, output]) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file, audio] })
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: output })
      shell.showItemInFolder = () => {}
    },
    [resolve('demo/0.png'), song, output],
  )
}
async function capture({ path }) {
  try {
    await page.screenshot({ path })
  } catch (e) {
    const data = await app.evaluate(async ({ BrowserWindow }) => {
      const img = await BrowserWindow.getAllWindows()[0].webContents.capturePage()
      return img.toPNG().toString('base64')
    })
    if (!data) throw e
    writeFileSync(path, Buffer.from(data, 'base64'))
  }
}
async function guide(name) {
  if (!process.env.OPENFRAME_SCREENSHOTS && !process.env.OPENFRAME_GUIDE) return
  await page.waitForTimeout(600)
  await capture({ path: 'docs/' + name + '.png' })
}
const click = async (name) => page.getByRole('button', { name, exact: true }).first().click()
try {
  await launch()
  await click('Work offline')
  await page.locator('.startPhoto').waitFor()
  await page.waitForTimeout(1200)
  await capture({
    path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/welcome.png' : join(root, 'welcome.png'),
  })
  assert.equal(await page.locator('html').getAttribute('data-scheme'), 'Daylight')
  await page.getByText('Setup & tutorial').click()
  await page.getByRole('dialog').getByRole('button', { name: 'API keys & models', exact: true }).click()
  assert.equal(await page.locator('.connection .mark img').count(), 11)
  await page.getByRole('button', { name: /Sync Labs/ }).click()
  await page.getByText('Import key', { exact: true }).waitFor()
  await page.waitForTimeout(550)
  await capture({
    path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/connections.png' : join(root, 'connections.png'),
  })
  await click('Close dialog')
  await click('Studio')
  await click('Open offline demo')
  await page
    .locator('.screen video')
    .first()
    .evaluate(
      (v) =>
        new Promise((resolve, reject) => {
          if (v.readyState >= 2) return resolve()
          v.onloadeddata = resolve
          v.onerror = () => reject(Error('media load'))
        }),
    )
  await page.waitForTimeout(900)
  await capture({
    path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/studio.png' : join(root, 'studio.png'),
  })
  console.log('Demo ready')
  await click('Storyboard')
  await page.getByText('Compose shot').first().waitFor()
  await page.waitForTimeout(650)
  await capture({
    path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/storyboard.png' : join(root, 'board.png'),
  })
  await click('Studio')
  if (process.env.OPENFRAME_SCREENSHOTS || process.env.OPENFRAME_GUIDE) {
    await click('Export')
    await guide('export')
    await click('Close dialog')
  }
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k')
  await page.getByPlaceholder('Find a workspace…').fill('Model')
  await page.keyboard.press('Escape')
  await click('Appearance')
  await page.getByTitle('Glacier').click()
  await page.getByTitle('Daylight').click()
  await guide('palettes')
  await click('Done')
  await page.locator('.mediaBin .bin').first().waitFor()
  await click('Setup')
  await click('Start guided tour')
  await click('Next')
  await click('Next')
  await guide('tour')
  await click('Finish tour')
  const clips = page.locator('.clip')
  const original = await clips.count()
  await clips.first().click({ button: 'right' })
  await guide('clip-menu')
  await page.getByRole('menuitem', { name: /Split here/ }).click()
  assert.equal(await clips.count(), original + 1)
  await page.getByTitle('Undo', { exact: true }).click()
  assert.equal(await clips.count(), original)
  await click('Assistant')
  const ask = page.getByLabel('Ask assistant')
  await ask.fill('Open storyboard')
  await ask.press('Enter')
  await page.getByText('Compose shot').first().waitFor()
  await ask.fill('Go to 2 seconds')
  await ask.press('Enter')
  await page.locator('.transport code').first().waitFor()
  await click('Summarize my project')
  await page.getByText(/clips across/).waitFor()
  await click('Split selected clip')
  assert.equal(await clips.count(), original)
  await click('Apply edit')
  assert.equal(await clips.count(), original + 1)
  await page.getByTitle('Undo', { exact: true }).click()
  await page.waitForTimeout(600)
  await capture({
    path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/assistant.png' : join(root, 'assistant.png'),
  })
  await page.getByTitle('Close assistant').click()
  await click('Voice')
  await page.getByLabel('New dialogue').fill('Take two')
  await click('Lip sync')
  await click('3 s test')
  await page.getByLabel('Performance model').selectOption('lipsync-2-pro')
  await page.getByLabel('Detect partially covered faces').waitFor()
  await page.getByTitle('Play selected range').click()
  await page.waitForFunction(
    () => Number(document.querySelector('[aria-label="Audition position"]').value) > 0.12,
  )
  await page.getByTitle('Play selected range').click()
  await page.locator('.recording').evaluate((el) => (el.scrollTop = 0))
  await page.waitForTimeout(600)
  await capture({ path: process.env.OPENFRAME_SCREENSHOTS ? 'docs/timing.png' : join(root, 'timing.png') })
  await click('Save matched files locally')
  await page.getByText('Saved MP4 and WAV to library').waitFor()
  const pair = await page.evaluate(async () => {
    const { current } = await window.studio.invoke('init', {})
    const { assets } = await window.studio.invoke('snapshot', { key: current })
    return assets
      .filter((a) => a.origin.startsWith('Segment of '))
      .map((a) => [a.kind, a.duration])
      .sort()
  })
  assert.deepEqual(pair, [
    ['audio', 3000],
    ['video', 3000],
  ])
  await click('Open provider setup')
  await click('Close dialog')
  assert.equal(await page.getByLabel('Performance model').inputValue(), 'lipsync-2-pro')
  await click('Studio')

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1080, 730))
  await page.waitForTimeout(250)
  await capture({ path: join(root, 'small.png') })
  const bounds = await page.locator('.timeline').boundingBox()
  assert.ok(bounds.y + bounds.height <= 731)
  await page.getByTitle('Play or pause (Space)').click()
  await page.waitForTimeout(400)
  await page.getByTitle('Play or pause (Space)').click()
  assert.notEqual(await page.locator('.transport code').first().innerText(), '00:00:00:00')
  await click('Projects')
  await click('New project')
  await page.getByLabel('Project name').fill('First cut')
  await click('Create project')
  await page.getByText('First cut', { exact: true }).waitFor()
  await click('Import')
  await page.getByText('music.wav', { exact: true }).first().waitFor()
  await click('Studio')
  await click('More')
  await page.getByPlaceholder('Describe your shot…').fill('Simulated sunset')
  await click('Generate demo')
  await click('Add result')
  await page.locator('.clip').first().click()
  await page.locator('.ruler .rail').click({ position: { x: 140, y: 8 } })
  await page.getByTitle('Split (S)').click()
  assert.equal(await page.locator('.clip').count(), 2)
  await page.getByTitle('Undo', { exact: true }).click()
  assert.equal(await page.locator('.clip').count(), 1)
  await page.getByTitle('Redo', { exact: true }).click()
  assert.equal(await page.locator('.clip').count(), 2)
  await page.locator('.clip').first().click()
  await click('Edit')
  await page.getByLabel('Duration (ms)').fill('1800')
  await page.keyboard.press('Tab')
  await page.getByTitle('Start', { exact: true }).click()
  await click('Asset Library')
  await page.locator('.card').filter({ hasText: 'music.wav' }).getByText('Add to timeline').click()
  await page.locator('.audio .clip').waitFor()
  await page.getByText('Saved', { exact: false }).first().waitFor()
  await click('Appearance')
  await page.getByTitle('Iris').click()
  await click('Done')
  await app.close()
  await launch()
  await click('Continue First cut')
  assert.equal(await page.locator('html').getAttribute('data-scheme'), 'Iris')
  await page.locator('.audio .clip').waitFor()
  assert.equal(await page.locator('.clip').count(), 3)
  await page.locator('.clip').first().click()
  await click('Edit')
  assert.equal(await page.getByLabel('Duration (ms)').inputValue(), '1800')
  await click('Export')
  await page.getByText('Advanced settings').click()
  await page.getByLabel('Short edge').selectOption('360')
  await click('Save MP4')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  const info = await probe(output)
  assert.equal(info.audio, true)
  assert.equal(info.duration, 4000)
  console.log({ info, root })
} catch (e) {
  if (page) {
    await capture({ path: join(root, 'failure.png') }).catch(() => {})
    console.error((await page.locator('body').innerText()).slice(-600))
  }
  throw e
} finally {
  await app?.close()
}
