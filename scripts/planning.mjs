import { _electron as electron } from 'playwright'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = mkdtempSync(join(tmpdir(), 'openframe-planning-'))
console.log(root)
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
  await app.evaluate(({ dialog, safeStorage, clipboard }) => {
    globalThis.tally = 0
    clipboard.readText = async () => 'example-test-only-placeholder'
    safeStorage.isEncryptionAvailable = () => true
    safeStorage.getSelectedStorageBackend = () => 'test'
    safeStorage.encryptString = (x) => Buffer.from([...x].reverse().join(''))
    safeStorage.decryptString = (b) => [...String(b)].reverse().join('')
    dialog.showMessageBox = async (_w, d) => ({
      response:
        d.message.startsWith('Paste your clipboard') || d.message.startsWith('Send this idea') ? 1 : 0,
    })
    globalThis.fetch = async (url, opts) => {
      if (
        url !== 'https://api.openai.com/v1/responses' ||
        opts.headers.Authorization !== 'Bearer example-test-only-placeholder'
      )
        throw Error('Unexpected destination')
      globalThis.tally++
      const r = JSON.parse(JSON.parse(opts.body).input)
      const story = r.answers.length > 0
      if (story && r.answers[0].answer !== 'The boat captain') throw Error('Missing creative answer')
      const data = {
        format: 'Music video',
        visual: 'moving footage',
        extras: ['lip sync'],
        questions: story
          ? []
          : [
              {
                ask: 'Who sings as the ferry leaves the harbor?',
                options: ['The boat captain', 'A passenger', 'A singer on shore'],
              },
            ],
        beats: story
          ? [
              { title: 'Last departure', description: 'A captain sings at the wheel of a midnight ferry.' },
              { title: 'Goodbye', description: 'From the shore, amber light recedes into fog.' },
            ]
          : [],
      }
      return Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(data) }] }],
        usage: { input_tokens: 560, output_tokens: 114 },
      })
    }
  })
  await click('Gemini')
  await page.getByLabel('Gemini key').waitFor()
  await click('OpenAI')
  assert(await page.getByRole('button', { name: 'Continue with OpenAI' }).isDisabled())
  await click('Paste')
  await click('Save key')
  await click('Continue with OpenAI')
  assert.equal(await app.evaluate(() => globalThis.tally), 0)
  await page
    .getByLabel('Describe your idea')
    .fill('A music video with a singing crew on the last ferry. Use Kling and lip sync.')
  await click('Start')
  await page.getByText(/Who sings/).waitFor()
  await page.getByText(/What you’ll need/).click()
  await page.getByRole('dialog').getByText('Set up Runway').waitFor()
  await page.getByRole('dialog').getByText('Set up Sync Labs').waitFor()
  await click('Close dialog')
  await click('The boat captain')
  await page.getByText(/What you’ll need/).click()
  await page.getByText('Set up Sync Labs').waitFor()
  // The screenshot must identify simulated output even when shared outside the guide.
  await page.locator('.guideSheet h2').evaluate((el) => el.append(' · Mock response'))
  await shot('requirements', true)
  await click('Set up Sync Labs')
  await page.getByLabel('Sync Labs key').waitFor()
  await click('Back to my plan')
  await page.getByLabel('How should').selectOption('offline')
  await page.getByText(/No visual key needed/).waitFor()
  await page.getByText(/Review or edit descriptions/).click()
  assert.match(await page.locator('.shotPlan textarea').first().inputValue(), /midnight ferry/)
  assert.equal(await app.evaluate(() => globalThis.tally), 2)
  assert(!(await page.locator('body').innerText()).includes('example-test-only-placeholder'))
  console.log('Mock AI setup, interview, answers, routing and cost disclosure passed.')
} catch (e) {
  await shot('failure')
  throw e
} finally {
  await app.close()
}
