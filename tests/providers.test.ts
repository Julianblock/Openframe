import {test,expect,vi} from 'vitest'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Store} from '../packages/core/store.js'
import {blank,id,type Job} from '../packages/core/schema.js'
import {Queue} from '../packages/providers/queue.js'
import {adapter} from '../packages/providers/adapter.js'
import {models,estimate,validate} from '../packages/providers/catalog.js'
import {ApiError,publicIPv4} from '../packages/providers/http.js'
const input={model:models[1].id,prompt:'sunset',refs:[],scene:'one',consent:false}
function setup(make?:typeof adapter){
 const db=new Store(mkdtempSync(join(tmpdir(),'of-')))
 const p=db.save(blank('Example'))
 return {q:new Queue(db,()=> 'fixture','demo',make),p,db}
}
test('bound spending including batches and unknown prices',()=>{
 const {q,p,db}=setup();db.save({...p,budget:.005})
 expect(()=>q.enqueue(p.id,input,2)).toThrow(/budget/)
 expect(()=>q.enqueue(p.id,{...input,model:'local'})).toThrow(/Unknown/)
 expect(estimate({...input,model:models[4].id,frames:81})).toBeCloseTo(.405)
 expect(()=>validate({...input,model:'lipsync-2'},[])).toThrow(/source/)
})
test.each(models.filter(m=>m.provider!=='Demo'))('serialize $id with mock fetch',async m=>{
 const j:Job={id:id(),input:{...input,model:m.id,voice:'speaker',projectCode:'studio6'},state:'Queued',project:id(),tries:0,priority:0,created:0,estimate:0}
 const mock=vi.fn(async (_url:unknown,_init?:RequestInit)=>Response.json({id:'abc',request_id:'abc',predictions:[{bytesBase64Encoded:'YQ=='}]}))
 const a=adapter(j,'fixture',m.refs.map(()=> 'demo/0.png'),new AbortController().signal,mock)
 const res=await a.submit()
 expect(mock.mock.calls[0][1]?.method).toBe('POST')
 expect(String(mock.mock.calls[0][0])).not.toContain('fixture')
 expect('external' in res).toBe(!!m.async)
 if(m.provider==='Sync Labs')expect((mock.mock.calls[0][1]!.body as FormData).has('video')).toBe(true)
 else expect(String(mock.mock.calls[0][1]?.body)).toContain('sunset')
})
test('never retry ambiguous submissions and redact errors',async()=>{
 const submit=vi.fn(async()=>{throw Error('secret timeout')})
 const {db,p,q}=setup(()=>({submit,poll:submit,cancel:submit}))
 q.enqueue(p.id,input);await q.tick();q.recover();await q.tick()
 expect(submit).toHaveBeenCalledOnce();expect(db.jobs()[0].state).toBe('Unknown');expect(JSON.stringify(db.jobs())).not.toContain('secret')
})
test('recover remote ID, back off polls, persist local result',async()=>{
 let calls=0
 const {db,p,q}=setup(()=>({submit:async()=>({external:'remote'}),poll:async()=>{if(!calls++)throw new ApiError(429);return {pending:true}},cancel:async()=>{}}))
 q.enqueue(p.id,input);await q.tick();q.recover();await q.tick()
 expect(db.jobs()[0]).toMatchObject({external:'remote',state:'Retrying'})
 await q.tick();expect(calls).toBe(1)
 const fresh=new Queue(db,()=> 'fixture','demo')
 fresh.enqueue(p.id,{...input,model:'demo'});fresh.next.set(db.jobs()[1].id,Infinity);await fresh.tick()
 expect(db.assets(p.id)[0].origin).toBe(db.jobs()[0].id)
 expect(publicIPv4('127.0.0.1')).toBe(false)
})
