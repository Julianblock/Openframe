// Explicit opt-in only. Never invoked by npm ci, the app, or a test.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, mkdirSync, existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
const dir = join(process.env.OPENFRAME_HOME || join(homedir(), '.openframe-studio'), 'engines')
const ref = 'e3c7218c3b4ed7271d712a47f88085bda802bada'
const revision = '3fc979d1cd72492cd679c5ac2611e0d7ac047ba1'
if (!process.argv.includes('--accept-noncommercial')) {
  console.error(
    'Review https://huggingface.co/k2-fsa/OmniVoice before installing CC-BY-NC weights. Pass --accept-noncommercial to continue.',
  )
  process.exit(1)
}
mkdirSync(dir, { recursive: true })
function run(cmd, args) {
  const result = spawnSync(cmd, args, { cwd: dir, stdio: 'inherit' })
  if (result.status !== 0)
    throw Error(cmd + ' failed. Check offline setup instructions and available disk space.')
}
const python = join(dir, 'omnivoice', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
if (!existsSync(python)) run('uv', ['venv', '--python', '3.12', 'omnivoice'])
run('uv', [
  'pip',
  'install',
  '--python',
  python,
  'torch==2.8.0',
  'torchaudio==2.8.0',
  'transformers==5.5.4',
  'git+https://github.com/k2-fsa/OmniVoice.git@' + ref,
])
const hashes = {
  'audio_tokenizer/model.safetensors': 'fe7c5e8785e0a05833e1bfc3e002ec7f55af21e306b2e7154a448c1f54ccfb0d',
  'model.safetensors': '730839316de585f4c8298ec0e1712efc10fb19c6fa4e36eb741cb8d51ebcf6aa',
  'tokenizer.json': '408f669b7e2b045fdf54201d815bd364e6667dbd845115da81239c40bc6dcfd1',
}
const model = join(dir, 'omnivoice-model')
mkdirSync(join(model, 'audio_tokenizer'), { recursive: true })
async function valid(path, hash) {
  if (!existsSync(path)) return false
  if (!hash) return true
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(path)) digest.update(chunk)
  return digest.digest('hex') === hash
}
for (const item of [
  'README.md',
  'config.json',
  'tokenizer_config.json',
  'chat_template.jinja',
  'audio_tokenizer/LICENSE',
  'audio_tokenizer/config.json',
  'audio_tokenizer/preprocessor_config.json',
  ...Object.keys(hashes),
]) {
  const path = join(model, item)
  if (await valid(path, hashes[item])) continue
  run('curl', [
    '-fL',
    '--retry',
    '3',
    '--proto',
    '=https',
    'https://huggingface.co/k2-fsa/OmniVoice/resolve/' + revision + '/' + item,
    '-o',
    path + '.partial',
  ])
  if (!(await valid(path + '.partial', hashes[item]))) throw Error('Download failed checksum for ' + item)
  renameSync(path + '.partial', path)
}
run(python, ['-I', '-c', 'from omnivoice import OmniVoice; print("OmniVoice installed. Restart OpenFrame.")'])
