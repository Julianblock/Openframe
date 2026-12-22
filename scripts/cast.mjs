import { portraits } from './portraits.mjs'
import { _electron as electron } from 'playwright'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { ff } from '../dist/packages/media/files.js'
const root = mkdtempSync(join(tmpdir(), 'openframe-cast-'))
console.log(root)
const song = join(root, 'Harbor lights · test.wav')
await ff(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=19.75', song])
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
  await app.evaluate(
    ({ dialog }, files) => {
      globalThis.fetch = async () => {
        throw Error('No network in cast test')
      }
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [files.shift()] })
    },
    [song, ...portraits(root)],
  )
  await click('Work offline')
  await page
    .getByLabel('Describe your idea')
    .fill(
      'River and Sky trade verses on the night ferry. Warm deck lights, sea mist. I can upload images of both avatars for lip sync to my song.',
    )
  await click('Choose for me')
  await page.getByText(/Your song → avatar photos/).waitFor()
  assert(await page.getByRole('button', { name: 'Set up cast for free' }).isDisabled())
  await click('Add song')
  await click('Set up cast for free')
  await page.getByLabel('How many performers?').selectOption('2')
  await page.getByText(/Add photo 1 of 2/).waitFor()
  await click('Add avatar or drop photos')
  await page.locator('.performer input').first().fill('River')
  await page.locator('.performer input').first().blur()
  await click('Add avatar or drop photos')
  await page.locator('.performer input').nth(1).fill('Sky')
  await page.locator('.performer input').nth(1).blur()
  await click('Fill empty shots in order')
  await page.locator('.castList button').nth(1).click()
  await page.locator('.castFrame img[alt="Sky"]').waitFor()
  await page.getByRole('button', { name: /Play section/ }).click()
  await page.waitForFunction(() => document.querySelector('.castPreview audio')?.currentTime > 5.15)
  await page.getByRole('button', { name: /Pause/ }).click()
  assert(await page.getByRole('button', { name: /Animate shot 2/ }).isDisabled())
  await page
    .locator('.castPreview textarea')
    .fill('Sky sings the response from the top deck. Amber lamps pass behind her as the ferry pulls away.')
  await page.locator('.castPreview textarea').blur()
  await shot('cast', true)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1080, 730))
  await shot('compact-cast')
  await click('Close dialog')
  await click('Create')
  await click('Cast & song projects')
  await page
    .getByRole('button', { name: /Resume ·/ })
    .first()
    .click()
  await page.locator('.castFrame img[alt="River"]').waitFor()
  const data = await page.evaluate(async () => {
    const api = window.studio.invoke
    const p = await api('open', { key: (await api('init')).list[0].id })
    const snap = await api('snapshot', { key: p.id })
    return { count: p.clips.length, jobs: snap.jobs.length, ms: p.clips[0].length }
  })
  assert.deepEqual(data, { count: 5, jobs: 0, ms: 19750 })
  await click('Open in Studio')
  await page.locator('.transport').first().waitFor()
  console.log('Song, avatar assignment, matched playback, unpaid resume and timeline passed.')
} catch (e) {
  await shot('failure')
  throw e
} finally {
  await app.close()
}
