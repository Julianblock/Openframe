import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { project, uid, id, type Project, type Asset, type Job } from './schema.js'
export class Store {
  db: DatabaseSync
  constructor(public root: string) {
    mkdirSync(root, { recursive: true, mode: 0o700 })
    this.db = new DatabaseSync(join(root, 'studio.sqlite'))
    this.db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON')
    this.atomic(() => {
      const v = this.db.prepare('PRAGMA user_version').get()!.user_version
      if (!v)
        this.db.exec(`
 CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE projects(id TEXT PRIMARY KEY,rev INTEGER,updated INTEGER,data TEXT NOT NULL);
 CREATE TABLE assets(project TEXT REFERENCES projects ON DELETE CASCADE,id TEXT,dir TEXT,info TEXT,PRIMARY KEY(project,id));
 CREATE TABLE jobs(id TEXT PRIMARY KEY,project TEXT REFERENCES projects ON DELETE CASCADE,body TEXT);
 CREATE INDEX queue ON jobs(project);
 CREATE TABLE history(project TEXT REFERENCES projects ON DELETE CASCADE,time INTEGER,event TEXT);
 PRAGMA user_version=1;`)
      else if (v !== 1) throw Error('Newer database schema. Upgrade OpenFrame.')
    })
  }
  atomic<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      this.db.exec('COMMIT')
      return result
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  get(key: string) {
    return this.db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value as string | undefined
  }
  set(key: string, value: string) {
    this.db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(key, value)
  }
  castList() {
    const candidates = this.db
      .prepare(`
 SELECT p.id, json_type(data,'$.performance') IS NOT NULL AS performance,
 (json_type(data,'$.performance') IS NULL AND json_array_length(data,'$.scenes')=1
 AND json_array_length(data,'$.scenes[0].shots')>0 AND EXISTS (
 SELECT 1 FROM assets a JOIN json_each(data,'$.clips') c
 ON a.id=json_extract(c.value,'$.asset')
 WHERE a.project=p.id AND json_extract(info,'$.kind')='audio'
 AND json_extract(info,'$.origin')='Imported'
 AND json_extract(c.value,'$.start')=0 AND json_extract(c.value,'$.length')=json_extract(info,'$.duration')
 )) AS repairable FROM projects p`)
      .all()
    const byId = new Map(candidates.map((x) => [x.id, x]))
    return this.list().map((item) => ({
      ...item,
      repairable: !!byId.get(item.id)?.repairable,
      performance: !!byId.get(item.id)?.performance,
    }))
  }
  list() {
    return this.db
      .prepare(
        "SELECT id, updated, json_extract(data,'$.name') name,json_extract(data,'$.type') type,json_extract(data,'$.archived') archived FROM projects ORDER BY updated DESC",
      )
      .all() as unknown as { id: string; updated: number; name: string; type: string; archived: number }[]
  }
  read(key: string) {
    const row = this.db.prepare('SELECT data FROM projects WHERE id=?').get(key)
    if (!row) throw Error('Project unavailable')
    return project.parse(JSON.parse(String(row.data)))
  }
  save(input: Project) {
    const p = project.parse(input)
    const prev = p.revision++
    if (!prev)
      this.db
        .prepare('INSERT INTO projects VALUES (?,?,?,?)')
        .run(p.id, p.revision, Date.now(), JSON.stringify(p))
    else if (
      !this.db
        .prepare('UPDATE projects SET rev=?,updated=?,data=? WHERE id=? AND rev=?')
        .run(p.revision, Date.now(), JSON.stringify(p), p.id, prev).changes
    )
      throw Error('Project changed elsewhere. Reopen from Projects before editing.')
    return p
  }
  remove(key: string) {
    if (this.jobs(key).some(active)) throw Error('Finish pending jobs first')
    this.db.prepare('DELETE FROM projects WHERE id=?').run(key)
  }
  duplicate(key: string) {
    return this.atomic(() => {
      const p = this.read(key)
      p.name += ' copy'
      p.id = id()
      p.revision = 0
      this.save(p)
      this.db.prepare('INSERT INTO assets SELECT ?,id,dir,info FROM assets WHERE project=?').run(p.id, key)
      return this.read(p.id)
    })
  }
  get library() {
    return this.get('library') || join(this.root, 'Media')
  }
  path(key: string, aid: string, part = 'original') {
    const row = this.db.prepare('SELECT dir FROM assets WHERE project=? AND id=?').get(key, aid)
    if (!row) throw Error('Missing asset')
    return join(String(row.dir), uid.parse(aid), part)
  }
  assets(key: string) {
    return this.db
      .prepare('SELECT * FROM assets WHERE project=?')
      .all(key)
      .map(
        (r) =>
          ({
            ...JSON.parse(String(r.info)),
            missing: !existsSync(join(String(r.dir), String(r.id), 'original')),
          }) as Asset,
      )
  }
  add(key: string, a: Asset, dir = this.library) {
    this.db.prepare('INSERT INTO assets VALUES (?,?,?,?)').run(key, a.id, dir, JSON.stringify(a))
  }
  jobs(key?: string) {
    return (
      key
        ? this.db.prepare('SELECT body FROM jobs WHERE project=? ORDER BY rowid DESC').all(key)
        : this.db.prepare('SELECT body FROM jobs ORDER BY rowid DESC').all()
    ).map((r) => JSON.parse(String(r.body)) as Job)
  }
  put(j: Job) {
    this.db
      .prepare('INSERT INTO jobs VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body')
      .run(j.id, j.project, JSON.stringify(j))
  }
  log(key: string, event: string) {
    this.db.prepare('INSERT INTO history VALUES (?,?,?)').run(key, Date.now(), event)
  }
  history(key: string) {
    return this.db
      .prepare('SELECT time,event FROM history WHERE project=? ORDER BY rowid DESC LIMIT 100')
      .all(key) as unknown as { time: number; event: string }[]
  }
}
export const active = (j: Job) =>
  !['Completed', 'Cancelled', 'Failed', 'Unknown', 'Interrupted'].includes(j.state)
