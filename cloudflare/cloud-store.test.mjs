import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../dist/cloud-store.js',import.meta.url),'utf8');
function boot(handler,storage=new Map(),pathname='/studio'){
  const timers=[];
  const context=vm.createContext({window:{},location:{hostname:'studio.example',pathname},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},fetch:async(url,options)=>{
    if(url==='/api/session')return Response.json({email:'one@hanpass.com',storage:'cloudflare',role:'admin'});
    return handler(url,options);
  },AbortSignal,structuredClone,Map,JSON,Error,Object,setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{},addEventListener:()=>{}});
  vm.runInContext(source,context);return {ready:context.window.HanpassCloud,timers,storage};
}
const doc={id:'11111111-1111-4111-8111-111111111111',format:0,theme:5,title:'첫 문구',desc:'설명',image:'',updated:1};
const tick=()=>new Promise(resolve=>setTimeout(resolve,10));
test('client loads server data and sends the correct revision',async()=>{
  const sent=[];const b=boot(async(url,options)=>{if(!options?.method)return Response.json({projects:[{document:doc,revision:3}]});sent.push(JSON.parse(options.body));return Response.json({revision:4})});
  const client=await b.ready;assert.equal((await client.load()).length,1);client.save({...doc,title:'수정'});await tick();
  assert.equal(sent[0].revision,3);assert.equal(sent[0].document.title,'수정');
  assert.equal(b.storage.get('hanpass-cardnews-cloud:one@hanpass.com:staff:pending'),'{}');
});
test('failed network save survives reload in a per-user pending queue',async()=>{
  const b=boot(async(url,options)=>{if(!options?.method)return Response.json({projects:[]});throw Error('offline')});
  const client=await b.ready;await client.load();client.save(doc);await tick();
  const queue=JSON.parse(b.storage.get('hanpass-cardnews-cloud:one@hanpass.com:staff:pending'));assert.equal(queue[doc.id].document.title,doc.title);
  const reloaded=await boot(async()=>Response.json({projects:[]}),b.storage).ready;
  assert.equal((await reloaded.load())[0].title,doc.title);
});
test('client keeps conflict data instead of overwriting the server',async()=>{
  let writes=0;const b=boot(async(url,options)=>{if(!options?.method)return Response.json({projects:[]});writes++;return Response.json({error:'conflict'},{status:409})});
  const client=await b.ready;await client.load();client.save(doc);await tick();client.save({...doc,title:'또 수정'});await tick();
  assert.equal(writes,1);const queue=JSON.parse(b.storage.get('hanpass-cardnews-cloud:one@hanpass.com:staff:pending'));assert.equal(queue[doc.id].blocked,true);assert.equal(queue[doc.id].document.title,'또 수정');
});

test('pending changes migrate only into their own workspace', async()=>{
  const admin={...doc,id:'admin-id',workspace:'admin'};
  const key='hanpass-cardnews-cloud:one@hanpass.com:pending';
  const storage=new Map([[key, JSON.stringify({
    [doc.id]:{document:doc}, [admin.id]:{document:admin}
  })]]);
  for(const [route,space,item,wrong] of [['/studio','staff',doc,admin],['/admin','admin',admin,doc]]){
    const client=await boot(async url=>{
      assert.ok(url.endsWith('workspace='+space));
      return Response.json({projects:[]});
    },storage,route).ready;
    const loaded=await client.load();
    assert.equal(loaded.length,1);
    assert.equal(loaded[0].id,item.id);
    assert.throws(()=>client.save(wrong),/작업 공간/);
  }
  assert.equal(storage.get(key),'{}');
});

test('design removal uses the displayed admin revision and never deletes unsynced changes', async()=>{
  const original={...doc,workspace:'admin'};
  const calls=[];
  const handler=async(url,options)=>{
    if(!options.method)return Response.json({projects:[{document:original,revision:4}]});
    calls.push([url,options.method]);
    return Response.json({deleted:doc.id});
  };
  const staff=await boot(handler).ready;
  await assert.rejects(staff.deleteDesign(original,2),/관리자/);
  const client=await boot(handler,new Map(),'/admin').ready;
  const [entry]=await client.load();
  await client.deleteDesign(entry,2);
  assert.deepEqual(calls,[['/api/projects/'+doc.id+'?revision=4&published=2','DELETE']]);
  await assert.rejects(client.deleteDesign(entry,2),/새로고침/);
  const offline=await boot(async()=>{throw Error('offline')},new Map(),'/admin').ready;
  offline.save(original);
  await assert.rejects(offline.deleteDesign(original,0),/저장/);
});
