import {test,expect} from 'vitest'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Store} from '../packages/core/store.js'
import {demo} from '../packages/media/demo.js'
import {duration} from '../packages/core/schema.js'
test('real animated demo, soundtrack, art and provenance',async()=>{
 const db=new Store(mkdtempSync(join(tmpdir(),'studio-')))
 const p=await demo(db,'demo')
 expect(duration(p)).toBe(12000)
 expect(db.assets(p.id).filter(a=>a.proxy)).toHaveLength(4)
 expect(db.assets(p.id).find(a=>a.kind==='audio')!.wave.length).toBeGreaterThan(500)
 expect(db.jobs(p.id)).toHaveLength(3);db.db.close()
},60000)
