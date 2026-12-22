import { startCast, runCast, recoverSong } from '../../../../packages/media/cast.js'
import { direct } from '../../../../packages/providers/director.js'
import { requestSchema } from '../../../../packages/core/director.js'
import { checkSong, produce } from '../../../../packages/media/production.js'
import { briefSchema } from '../../../../packages/core/brief.js'
import { cameraMove } from '../../../../packages/media/motion.js'
import { checkConnection, portals } from '../../../../packages/providers/connections.js'
import { suggest } from '../../../../packages/providers/local.js'
import { clipboard, app, BrowserWindow, dialog, ipcMain, protocol, session, shell } from 'electron'
import { join, basename, extname } from 'node:path'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { mkdir, copyFile, stat, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir, homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { Store } from '../../../../packages/core/store.js'
import { blank, project, uid, jobInput } from '../../../../packages/core/schema.js'
import { pack, unpack } from '../../../../packages/core/portable.js'
import { demo, practice } from '../../../../packages/media/demo.js'
import { ff, input, run, ingest, checksum } from '../../../../packages/media/files.js'
import { render, settings } from '../../../../packages/media/render.js'
import { Queue } from '../../../../packages/providers/queue.js'
import { providers, model, estimate, money } from '../../../../packages/providers/catalog.js'
import { Vault } from './vault.js'
if (process.platform === 'darwin') process.env.PATH += ':/opt/homebrew/bin:/usr/local/bin'
const root = process.env.OPENFRAME_HOME || join(homedir(), '.openframe-studio')
if (process.env.OPENFRAME_HOME) app.setPath('userData', root)
protocol.registerSchemesAsPrivileged([
  { scheme: 'studio', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } },
])
if (!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(start)
app.on('window-all-closed', () => app.quit())
async function start() {
  const db = new Store(root),
    vault = new Vault(root),
    art = join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'demo')
  const queue = new Queue(db, (p) => vault.read(p), art)
  queue.recover()
  setInterval(() => void queue.tick(Number(db.get('parallel') || 1)).catch(() => {}), 1600)
  const files = join(app.getAppPath(), 'dist/ui/index.html')
  const win = new BrowserWindow({
    title: 'OpenFrame Studio ' + app.getVersion(),
    width: 1510,
    height: 960,
    minWidth: 1080,
    minHeight: 730,
    backgroundColor: '#f7f8fa',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.on('page-title-updated', (event) => event.preventDefault())
  app.on('second-instance', () => {
    win.show()
    win.focus()
  })
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  protocol.handle('studio', async (req) => {
    try {
      const u = new URL(req.url),
        [, aid, part] = u.pathname.split('/')
      const mime = (
        {
          'thumb.jpg': 'image/jpeg',
          'strip.jpg': 'image/jpeg',
          'proxy.mp4': 'video/mp4',
          'proxy.m4a': 'audio/mp4',
        } as Record<string, string>
      )[part]
      if (typeof mime !== 'string') throw Error()
      const path = db.path(uid.parse(u.hostname), uid.parse(aid), part)
      const { size } = await stat(path),
        match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '')
      const start = Number(match?.[1] || 0),
        end = Math.min(Number(match?.[2] || size - 1), size - 1)
      if (start > end) return new Response(null, { status: 416 })
      const headers = new Headers({
        'content-type': mime,
        'accept-ranges': 'bytes',
        'content-length': String(end - start + 1),
      })
      if (match) headers.set('content-range', `bytes ${start}-${end}/${size}`)
      return new Response(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, {
        headers,
        status: match ? 206 : 200,
      })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
  const binaries = await Promise.all(
    ['ffmpeg', 'ffprobe'].map(async (name) => {
      try {
        return String(await run(name, ['-version'])).split(' ')[2]
      } catch {
        return null
      }
    }),
  )
  const encoders = await run('ffmpeg', ['-hide_banner', '-encoders'])
    .then((b) =>
      ['libx264', 'libx265', 'libvpx-vp9', 'libsvtav1', 'h264_videotoolbox', 'h264_nvenc', 'h264_qsv'].filter(
        (x) => String(b).includes(x),
      ),
    )
    .catch(() => [])
  let controller: AbortController | undefined
  win.on('closed', () => production?.abort())
  async function pick(extensions: string[], multiple = false) {
    const r = await dialog.showOpenDialog(win, {
      properties: multiple ? ['openFile', 'multiSelections'] : ['openFile'],
      filters: [{ name: 'Files', extensions }],
    })
    return r.filePaths
  }
  async function output(name: string) {
    const r = await dialog.showSaveDialog(win, { defaultPath: name })
    if (!r.canceled && r.filePath && extname(r.filePath).toLowerCase() === extname(name)) return r.filePath
    if (!r.canceled) throw Error('Check the file extension')
  }
  const confirm = async (message: string) =>
    (await dialog.showMessageBox(win, { message, buttons: ['Cancel', 'Confirm'], defaultId: 0, cancelId: 0 }))
      .response === 1
  let song: string | undefined, production: AbortController | undefined
  let planning = false
  const schema = z.object({
    direction: requestSchema.optional(),
    brief: briefSchema.optional(),
    key: uid.optional(),
    asset: uid.optional(),
    job: uid.optional(),
    name: z.string().max(150).optional(),
    type: z.string().max(60).optional(),
    project: project.optional(),
    provider: z.enum(providers).optional(),
    input: jobInput.optional(),
    count: z.int().min(1).max(8).optional(),
    options: settings.optional(),
    text: z.string().max(8000000).optional(),
    from: z.number().nonnegative().optional(),
    length: z.number().positive().optional(),
  })
  async function handle(action: string, data: unknown, drop?: string[]) {
    const a = schema.parse(data || {})
    if (action === 'init')
      return {
        list: db.list().map((item) => {
          const project = db.read(item.id)
          const repairable =
            !project.performance &&
            project.scenes.length === 1 &&
            project.scenes[0].shots.length > 0 &&
            db
              .assets(item.id)
              .some(
                (a) =>
                  a.kind === 'audio' &&
                  a.origin === 'Imported' &&
                  project.clips.some((c) => c.asset === a.id && c.start === 0 && c.length === a.duration),
              )
          return { ...item, repairable, performance: !!project.performance }
        }),
        current: db.get('current'),
        library: db.library,
        binaries,
        encoders,
        planEstimate: Number(db.get('planningUSD') || 0),
        planUnknown: Number(db.get('planningUnknown') || 0),
        parallel: Number(db.get('parallel') || 1),
        configured: providers.filter((p) => vault.has(p)),
        version: app.getVersion(),
        platform: process.platform,
        health: db.db.prepare('PRAGMA quick_check').get()?.quick_check,
      }
    if (action === 'parallel') return db.set('parallel', String(z.int().min(1).max(8).parse(a.count)))
    if (action === 'folder') {
      const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] })
      if (!r.canceled) db.set('library', r.filePaths[0])
      return
    }
    if (action === 'credential') {
      const provider = z.enum(providers).parse(a.provider)
      const what = z
        .enum(['install', 'paste', 'save', 'clear', 'test', 'testDraft', 'portal', 'forget'])
        .parse(a.type)
      if (what === 'forget') {
        vault.forget()
        return ''
      }
      if (what === 'install' || what === 'clear') {
        if (
          what === 'clear' &&
          !(await confirm('Remove your saved ' + provider + ' connection from this computer?'))
        )
          return 'Cancelled'
        await vault.configure(provider, what === 'clear')
        return ''
      }
      const site = portals[provider]
      if (!site) throw Error('This service needs no API key.')
      if (what === 'portal') {
        await shell.openExternal(site)
        return ''
      }
      if (what === 'paste') {
        if (
          !(await confirm(
            'Paste your clipboard as a ' +
              provider +
              ' key? It stays on this computer until you choose Test connection or approve a request.',
          ))
        )
          return 'Cancelled'
        vault.stage(provider, await clipboard.readText())
        return 'Pasted'
      }
      if (what === 'save') {
        await vault.save(provider)
        return 'Saved on this computer'
      }
      return checkConnection(provider, what === 'testDraft' ? vault.pending(provider) : vault.read(provider))
    }
    if (action === 'direct') {
      const r = requestSchema.parse(a.direction)
      if (planning) throw Error('Finish the current AI request first.')
      planning = true
      let approved = false
      const record = (cost: number | null) =>
        db.atomic(() => {
          const key = cost === null ? 'planningUnknown' : 'planningUSD'
          db.set(key, String(Number(db.get(key) || 0) + (cost ?? 1)))
        })
      try {
        const result = await direct(
          r,
          () => vault.read(r.planner),
          async (msg) => {
            approved = await confirm(msg)
            return approved
          },
        )
        if (result) record(result.estimate)
        return result
      } catch (e) {
        if (approved) record(null)
        throw e
      } finally {
        planning = false
      }
    }
    if (action === 'chooseSong') {
      if (production) throw Error('Finish this movie first.')
      const path = drop?.[0] ?? (await pick(['wav', 'mp3', 'flac', 'm4a', 'aac', 'aiff', 'ogg']))[0]
      if (!path) return
      const info = await checkSong(path)
      song = path
      return info
    }
    if (action === 'stopMovie') {
      production?.abort()
      return
    }
    if (action === 'castStart') return startCast(db, briefSchema.parse(a.brief), song)
    if (action === 'produce') {
      if (production) throw Error('Already making a movie.')
      const brief = briefSchema.parse(a.brief)
      const selected = brief.engine === 'offline' ? undefined : model(brief.engine)
      if (selected && !vault.has(selected.provider)) throw Error('Connect ' + selected.provider + ' first.')
      production = new AbortController()
      try {
        return await produce(
          queue,
          brief,
          song,
          confirm,
          (info) => {
            if (!win.isDestroyed()) win.webContents.send('production', info)
          },
          production.signal,
        )
      } finally {
        production = undefined
      }
    }
    if (action === 'new') return db.save(blank(a.name || 'Untitled', a.type))
    if (action === 'practice') return practice(db, art)
    if (action === 'demo') return demo(db, art)
    if (action === 'unpack') {
      const [src] = await pick(['oframe'])
      if (src) return unpack(db, src)
      return
    }
    if (action === 'cancelRender') {
      controller?.abort()
      return
    }
    const k = uid.parse(a.key),
      p = db.read(k)
    switch (action) {
      case 'recoverSong':
        return recoverSong(db, k)
      case 'castRun': {
        if (production) throw Error('Finish this shot first.')
        if (a.from !== p.revision) throw Error('Reopen the project to see the latest changes.')
        const step = z.enum(['motion', 'sync']).parse(a.type)
        production = new AbortController()
        try {
          return await runCast(queue, p, uid.parse(a.asset), step === 'sync', confirm, production.signal)
        } finally {
          production = undefined
        }
      }
      case 'saveMovie': {
        const movie = db
          .assets(k)
          .find((x) => x.id === a.asset && x.kind === 'video' && x.origin === 'Guided export')
        if (!movie) throw Error('Movie missing from project.')
        const path = await output('OpenFrame.mp4')
        if (!path) return
        await copyFile(db.path(k, movie.id), path, 1)
        shell.showItemInFolder(path)
        return basename(path)
      }
      case 'suggest':
        if (
          a.name &&
          a.text &&
          (await confirm(
            'Send this text (including recent chat for assistant requests) to Ollama on localhost? Use a local-only model.',
          ))
        )
          return suggest(a.name, a.text)
        return
      case 'open':
        db.set('current', k)
        return p
      case 'save':
        if (a.project?.id !== k || !a.project.revision) throw Error('Invalid revision')
        return db.save(a.project).revision
      case 'duplicate':
        return db.duplicate(k)
      case 'remove':
        if (
          await confirm('Delete ' + p.name + ' and its history? Source media copies will remain on disk.')
        ) {
          db.remove(k)
          return true
        }
        return false
      case 'snapshot':
        return { jobs: db.jobs(k), assets: db.assets(k), history: db.history(k) }
      case 'import': {
        const ids = []
        const extensions = [
          'mp4',
          'mov',
          'webm',
          'mkv',
          'avi',
          'png',
          'jpg',
          'jpeg',
          'webp',
          'wav',
          'mp3',
          'flac',
          'ogg',
          'aac',
          'm4a',
          'aiff',
        ]
        const sources =
          drop ??
          (a.type === 'sample'
            ? [join(art, 'ridge.png')]
            : await pick(
                a.type === 'photo'
                  ? ['jpg', 'jpeg', 'png', 'webp']
                  : a.type === 'voice'
                    ? ['wav', 'mp3', 'flac', 'ogg', 'aac', 'm4a', 'aiff']
                    : extensions,
                !a.type,
              ))
        for (const path of sources) {
          if (!extensions.includes(extname(path).slice(1).toLowerCase()))
            throw Error('Choose JPG, PNG, WebP, a video or an audio file.')
          ids.push((await ingest(db, k, path)).id)
        }
        return ids
      }
      case 'relink': {
        const target = db.assets(k).find((x) => x.id === a.asset)
        if (!target?.missing) throw Error('Select a missing asset')
        const [src] = await pick(['*'])
        if (!src) return
        if ((await checksum(src)) !== target.hash) throw Error('Original checksum differs')
        const dest = db.path(k, target.id)
        await mkdir(join(dest, '..'), { recursive: true })
        await copyFile(src, dest, 1)
        return
      }
      case 'detach': {
        const aid = uid.parse(a.asset)
        if (!(await confirm('Remove this asset from the project? Media on disk is retained.'))) return
        db.atomic(() => {
          const current = db.read(k)
          if (current.tags[aid] || current.favorites.includes(aid))
            throw Error('Remove tags and favorite first')
          delete current.tags[aid]
          if (JSON.stringify([current, db.jobs(k)]).includes(aid))
            throw Error('Asset still used in project or generation history')
          db.db.prepare('DELETE FROM assets WHERE project=? AND id=?').run(k, aid)
        })
        return
      }
      case 'reveal':
        shell.showItemInFolder(db.path(k, uid.parse(a.asset)))
        return
      case 'motion':
        return cameraMove(db, k, uid.parse(a.asset), { move: a.name, seconds: a.length, ratio: a.type })
      case 'segment': {
        const asset = db.assets(k).find((x) => x.id === a.asset),
          start = a.from || 0,
          len = a.length || 0
        if (!asset || asset.kind === 'image' || !len || start + len > asset.duration / 1000 + 0.01)
          throw Error('Check source segment bounds')
        const tmp = await mkdtemp(join(tmpdir(), 'of-')),
          video = asset.kind === 'video',
          path = join(tmp, video ? 'clip.mp4' : 'sound.wav')
        try {
          await ff([
            '-ss',
            String(start),
            ...input(db.path(k, asset.id)),
            '-t',
            String(len),
            ...(video
              ? ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '25', '-an']
              : ['-vn', '-c:a', 'pcm_s16le']),
            path,
          ])
          return await ingest(db, k, path, asset.name + ' • ' + len + 's', 'Segment of ' + asset.id)
        } finally {
          await rm(tmp, { recursive: true })
        }
      }
      case 'readText': {
        const [src] = await pick(['md', 'txt', 'fountain', 'srt', 'vtt'])
        if (!src) return
        if ((await stat(src)).size > 1000000) throw Error('Text too large')
        return readFile(src, 'utf8')
      }
      case 'writeText': {
        const ext = z.enum(['md', 'vtt', 'srt', 'csv', 'json']).parse(a.type),
          dest = await output('OpenFrame.' + ext)
        if (dest) await writeFile(dest, a.text || '', { flag: 'wx' })
        return
      }
      case 'generate': {
        const r = jobInput.parse(a.input),
          m = model(r.model)
        if (
          m.provider !== 'Demo' &&
          m.provider !== 'OmniVoice' &&
          !(await confirm(
            [
              'Submit ' + (a.count || 1) + ' × ' + m.title + ' to ' + m.provider + '?',
              'Estimated total: ' +
                (estimate(r) == null
                  ? 'Unknown. Check your account pricing before you continue.'
                  : money(estimate(r)! * (a.count || 1)) + ' USD'),
              m.videoRate
                ? (r.seconds ?? 6) +
                  ' seconds · ' +
                  (r.ratio || '16:9') +
                  ' · ' +
                  (r.soundtrack ? 'with sound' : 'silent')
                : '',
              m.unit,
              'Your description and ' +
                r.refs.length +
                ' selected file(s) will be sent. Charges can differ from estimates.',
            ]
              .filter(Boolean)
              .join('\n'),
          ))
        )
          return
        return queue.enqueue(k, r, a.count)
      }
      case 'job': {
        const j = db.jobs(k).find((x) => x.id === a.job)
        if (!j) throw Error('Unknown job')
        if (a.type === 'cancel') return queue.cancel(j)
        if (a.type === 'resume' && j.external && j.state === 'Interrupted') {
          j.state = 'Submitted'
          j.tries = 0
        } else if (a.type === 'priority') j.priority++
        else j.review = z.enum(['Accepted', 'Rejected']).parse(a.type)
        db.put(j)
        return
      }
      case 'pack': {
        const dest = await output('Project.oframe')
        if (dest) await pack(db, k, dest)
        return
      }
      case 'render': {
        if (controller) throw Error('Render in progress')
        const o = settings.parse(a.options),
          dest = await output('OpenFrame.' + o.format)
        if (!dest) return
        controller = new AbortController()
        try {
          await render(db, p, dest, o, controller.signal, (n) => win.webContents.send('progress', n))
          shell.showItemInFolder(dest)
          return basename(dest)
        } finally {
          controller = undefined
        }
      }
      default:
        throw Error('Unknown action')
    }
  }
  ipcMain.handle('studio', async (e, action, data) => {
    if (
      e.sender !== win.webContents ||
      e.senderFrame !== win.webContents.mainFrame ||
      e.senderFrame.url !== pathToFileURL(files).href
    )
      throw Error('Invalid sender')
    try {
      if (action === 'native-song')
        return await handle('chooseSong', {}, [z.string().min(1).max(4096).parse(data)])
      if (action === 'native-media') {
        const request = z
          .object({ key: uid, paths: z.array(z.string().min(1).max(4096)).min(1).max(32) })
          .parse(data)
        return await handle('import', { key: request.key }, request.paths)
      }
      return await handle(action, data)
    } catch (err) {
      throw Error(
        err instanceof z.ZodError
          ? 'Invalid fields. Check values.'
          : err instanceof Error && err.message.includes('EEXIST')
            ? 'File exists. Choose a new filename.'
            : err instanceof Error
              ? err.message
              : 'Action failed',
      )
    }
  })
  await win.loadFile(files)
}
