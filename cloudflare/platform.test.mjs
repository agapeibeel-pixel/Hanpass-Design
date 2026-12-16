import {createHash} from 'node:crypto';
import {SignJWT,generateKeyPair,exportJWK} from 'jose';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{api,identity,validateDocument} from './platform.mjs';
const admin={email:'design@hanpass.com'},staff={email:'vn@hanpass.com'},other={email:'id@hanpass.com'};
const base='https://studio.example',id='11111111-1111-4111-8111-111111111111';
function environment(){
  const sql=new DatabaseSync(':memory:');
  for(const name of ['0001_projects','0002_card_templates'])sql.exec(readFileSync(new URL('./migrations/'+name+'.sql',import.meta.url),'utf8'));
  const objects=new Map();
  const DB={
    async batch(statements){
      sql.exec('BEGIN');
      try {
        const results=[];
        for(const statement of statements) results.push(await statement.all());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
    prepare(query){
    const statement=sql.prepare(query);
    const scope=(params=[])=>({first:async()=>statement.get(...params),all:async()=>({results:statement.all(...params)}),run:async()=>({meta:statement.run(...params)})});
    return {...scope(),bind:(...params)=>scope(params)};
  }};
  const FILES={put:async(k,v)=>{const bytes=new Uint8Array(await new Response(v).arrayBuffer());objects.set(k,bytes);return {size:bytes.length}},get:async k=>objects.has(k)?{body:objects.get(k),size:objects.get(k).length}:null,delete:async keys=>[keys].flat().forEach(k=>objects.delete(k))};
  return {DB,FILES,sql,CARDNEWS_ADMIN_EMAILS:' DESIGN@hanpass.com , design2@hanpass.com '};
}
const request=(path,method='GET',body,origin=base)=>new Request(base+path,{method,headers:{Origin:origin,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
async function upload(env,user,bytes,space="staff"){
  const result=await api(new Request(base+'/api/design-files?workspace='+space,{method:'POST',headers:{Origin:base,'Content-Type':'application/octet-stream'},body:bytes}),env,user);
  assert.equal(result.status,201);return (await result.json()).url;
}
const documentFor=(ref,docId=id)=>({id:docId,kind:'cardnews',title:'해외송금 가이드',pages:[{name:'표지',svgRef:ref}]});
test('landing and private studio retain separate access rules',async()=>{
  const env={ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',ACCESS_AUD:'aud',ALLOWED_EMAIL_DOMAIN:'hanpass.com'};
  assert.match(await (await worker.fetch(request('/'),env)).text(),/href="\/studio"/);
  assert.match(await (await worker.fetch(request('/'),env)).text(),/href="\/studio\/planner\/"/);
  for(const path of ['/studio/planner/', '/studio/mini.js','/studio/artwork.js', '/studio/planner/services.jpeg', '/studio','/admin','/admin/','/api/brand','/api/templates','/api/templates/'+id,'/api/assets/'+id,'/card-studio.js'])assert.equal((await worker.fetch(request(path),env)).status,401);
  assert.equal((await worker.fetch(request('/studio'),{})).status,503);
  await assert.rejects(identity(new Request(base,{headers:{'Cf-Access-Authenticated-User-Email':admin.email}}),env),e=>e.status===401);
});
test('only configured administrators can publish; role defaults to staff',async()=>{
  const env=environment();
  assert.equal((await (await api(request('/api/session'),env,admin)).json()).role,'admin');
  assert.equal((await (await api(request('/api/session'),env,staff)).json()).role,'staff');
  assert.equal((await (await api(request('/api/session'),{},admin)).json()).role,'staff');
  assert.equal((await api(request('/api/templates/'+id,'PUT',{}),env,staff)).status,403);
});
test('private drafts validate every reference and retain optimistic revisions',async()=>{
  const env=environment(),ref=await upload(env,admin,'page 1'),doc=documentFor(ref);
  assert.throws(()=>validateDocument({...doc,pages:[{name:'bad',svgRef:'https://example.com/file'}]},id));
  assert.throws(()=>validateDocument({...doc,pages:[]},id));
  const write=(document,rev,who=admin)=>api(request('/api/projects/'+id,'PUT',{document,revision:rev}),env,who);
  assert.equal((await write(doc,0)).status,200);assert.equal((await write(doc,1)).status,200);
  assert.equal((await write(doc,1)).status,409);assert.equal((await write(doc,0,staff)).status,403);
  assert.equal((await api(request(ref),env,staff)).status,404);
  assert.equal((await (await api(request('/api/projects'),env,staff)).json()).projects.length,0);
  assert.equal((await api(request('/api/projects/'+id,'PUT',{document:doc,revision:2},'https://other.example'),env,admin)).status,403);
});
test('published snapshots cross account boundaries while working files and employee copies stay private',async()=>{
  const env=environment(),first=await upload(env,admin,'original','admin'),second=await upload(env,admin,'page two','admin');
  const doc={...documentFor(first),workspace:'admin'};doc.pages.push({name:'가입',svgRef:second});
  const publish=(document,revision,who=admin)=>api(request('/api/templates/'+id,'PUT',{document,revision}),env,who);
  assert.equal((await publish(doc,0)).status,200);
  assert.equal((await publish(doc,0)).status,409);
  const list=await (await api(request('/api/templates'),env,staff)).json();
  assert.equal(list.templates[0].pageCount,2);
  const template=await (await api(request('/api/templates/'+id),env,staff)).json();
  assert.deepEqual(template.pages.map(p=>p.name),['표지','가입']);assert.ok(!template.pages[0].svgRef);
  const path=template.pages[0].source;
  assert.equal(await (await api(request(path),env,staff)).text(),'original');
  assert.equal((await api(request('/api/templates/'+id+'/pages/5?revision=1'),env,staff)).status,404);
  const staffRef=await upload(env,staff,'edited translation'),copyId=crypto.randomUUID();
  const own=documentFor(staffRef,copyId);own.title='Vietnam';
  assert.equal((await api(request('/api/projects/'+copyId,'PUT',{document:own,revision:0}),env,staff)).status,200);
  assert.equal((await api(request(staffRef),env,other)).status,404);
  assert.equal(await (await api(request(path),env,other)).text(),'original');
  assert.equal((await publish({...documentFor(staffRef),workspace:'admin'},1)).status,403);
  assert.equal((await publish({...documentFor(second),workspace:'admin'},1)).status,200);
  assert.equal((await api(request(path),env,staff)).status,409);
  assert.equal(await (await api(request(staffRef),env,staff)).text(),'edited translation');
});
test('historical records survive the card-news-only migration',async()=>{
  const env=environment();env.sql.prepare('INSERT INTO projects VALUES(?,?,?,?,?)').run(admin.email,id,'{"format":1}',1,0);
  assert.equal((await (await api(request('/api/projects'),env,admin)).json()).projects.length,0);
  assert.equal(env.sql.prepare('SELECT count(*) n FROM projects').get().n,1);
  assert.equal((await api(request('/api/automation'),env,admin)).status,404);
});

test('staff translations retain their country and cannot become administrative drafts',async()=>{
  const env=environment();
  const ref=await upload(env,staff,'translated');
  const draft={...documentFor(ref),country:'VN',workspace:'staff'};
  const save=document=>api(request('/api/projects/'+id,'PUT',{document,revision:0}),env,staff);
  assert.equal((await save({...draft,workspace:'admin'})).status,403);
  assert.throws(()=>validateDocument({...draft,country:['VN']},id));
  assert.throws(()=>validateDocument({...draft,country:'VN?lang=en'},id));
  assert.equal((await save(draft)).status,200);
  const list=await (await api(request('/api/projects'),env,staff)).json();
  assert.equal(list.projects[0].document.country,'VN');
  assert.equal(list.projects[0].document.workspace,'staff');
});

test('admin browser sign-in goes through the existing Access path and keeps APIs private',async()=>{
  const env={ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',ACCESS_AUD:'aud',ALLOWED_EMAIL_DOMAIN:'hanpass.com'};
  const visit=path=>worker.fetch(new Request(base+path,{headers:{Accept:'text/html'}}),env);
  const response=await visit('/admin');
  assert.equal(response.status,302);
  assert.equal(response.headers.get('Location'),base+'/studio?open=admin');
  assert.equal((await visit('/studio?open=admin')).status,401);
  assert.equal((await visit('/api/templates')).status,401);
});

test('Workers Builds can start on a projects-only database before migration 0002',async()=>{
  for(const firstAccess of ['list','publish']){
    const env=environment();
    const schema=()=>env.sql.prepare("SELECT sql FROM sqlite_master WHERE name='card_templates'").get().sql;
    const expected=schema();
    env.sql.exec('DROP TABLE card_templates');
    if(firstAccess==='list'){
      assert.deepEqual(await (await api(request('/api/templates'),env,staff)).json(),{templates:[]});
    }
    const ref=await upload(env,admin,'artwork','admin');
    const publish=await api(request('/api/templates/'+id,'PUT',{document:{...documentFor(ref),workspace:'admin'},revision:0}),env,admin);
    assert.equal(publish.status,200);
    assert.equal(schema(),expected);
    env.sql.exec(readFileSync(new URL('./migrations/0002_card_templates.sql',import.meta.url),'utf8'));
    assert.equal((await (await api(request('/api/templates'),env,staff)).json()).templates.length,1);
  }
});

test('the home page serves only its public media, leaving studio files and APIs behind Access',async()=>{
  const env={ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',ACCESS_AUD:'aud',ALLOWED_EMAIL_DOMAIN:'hanpass.com',
    ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname)}};
  const html=await (await worker.fetch(request('/'),env)).text();
  assert.match(html,/id="hieut"/);
  for(const path of ['/hanpass.css','/vendor/seed/hanpass.css','/vendor/seed/hanpass.js','/vendor/seed/LICENSE.txt','/vendor/seed/NOTICE.txt','/assets/studio-mark.svg','/intro/intro.css','/intro/intro.js','/intro/motion.wasm','/intro/hanpass.svg','/intro/team.webp','/intro/design.webp','/intro/seoul.webp','/assets/fonts/PretendardVariable.woff2']){
    assert.equal(await (await worker.fetch(request(path),env)).text(),path);
    assert.ok(readFileSync(new URL('../dist'+path,import.meta.url)).length);
  }
  for(const path of ['/design-system','/design-system.html','/design-system.js','/vendor/seed/private.js','/intro/private.svg','/studio','/api/templates','/card-studio.js','/assets/cardnews/01-cover.svg']){
    assert.equal((await worker.fetch(request(path),env)).status,401);
  }
});

test('the C++ intro advances on playback, pauses, and settles after a swipe',async()=>{
  const bytes=readFileSync(new URL('../dist/intro/motion.wasm',import.meta.url));
  const {instance:{exports:motion}}=await WebAssembly.instantiate(bytes);
  motion.begin_scene(0);
  for(let i=0;i<240;i++)motion.advance(1/60,1,0,0,1);
  assert.ok(Math.abs(motion.timeline()-.5)<.0001);
  assert.ok(motion.zoom(0)>motion.zoom(1));
  const progress=motion.timeline();
  motion.advance(1/60,0,0,1,0);
  assert.equal(motion.timeline(),progress);
  assert.ok(motion.offset()>0);
  assert.equal(motion.direction(.02,0),0);
  assert.equal(motion.direction(-.3,0),1);
  assert.equal(motion.direction(.02,1),-1);
  motion.begin_scene(2);
  assert.equal(motion.timeline(),0);
  for(let i=0;i<120;i++)motion.advance(1/60,0,0,0,1);
  assert.ok(Math.abs(motion.offset())<.0001);
  assert.ok(motion.emphasis(2)>.99 && motion.emphasis(0)<.01);
});

test('public gallery lists only administrator-approved flattened covers and revokes old versions', async () => {
  const env = environment();
  Object.assign(env, {ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com', ACCESS_AUD: 'aud', ALLOWED_EMAIL_DOMAIN: 'hanpass.com'});
  const visit = path => worker.fetch(request(path),env);
  const list = async () => (await (await visit('/gallery.json')).json()).templates;
  const source = await upload(env,admin,'private SVG','admin');
  const document = {...documentFor(source),workspace:'admin'};
  // The API validates JPEG boundary markers before storing the opaque bytes.
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 2, 0xff, 0xd9]);
  const cover = {width:1080,height:1350,cover:'data:image/jpeg;base64,'+bytes.toString('base64')};
  const publish = (revision, publicCover, user=admin) =>
    api(request('/api/templates/'+id,'PUT',{document,revision,publicCover}),env,user);
  assert.equal((await publish(0,cover,staff)).status,403);
  assert.equal((await publish(0,{...cover,cover:'data:image/svg+xml;base64,PHN2Zy8+'})).status,400);
  assert.equal((await publish(0)).status,200);
  assert.deepEqual(await list(),[]);
  assert.equal((await visit('/covers/'+id+'/1.jpg')).status,404);
  assert.equal((await publish(1,cover)).status,200);
  const url='/covers/'+id+'/2.jpg';
  assert.deepEqual(await list(),[{id,title:document.title,pageCount:1,width:1080,height:1350,cover:url}]);
  const response=await visit(url);
  assert.equal(response.headers.get('content-type'),'image/jpeg');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
  assert.equal((await publish(1,cover)).status,409);
  assert.equal((await visit(url)).status,200);
  for (const path of [source,'/api/templates/'+id,'/api/templates/'+id+'/pages/0?revision=2','/studio?template='+id,'/studio?template=sample-0']) {
    assert.equal((await visit(path)).status,401);
  }
  assert.equal((await publish(2,null)).status,200);
  assert.deepEqual(await list(),[]);
  assert.equal((await visit(url)).status,404);
  assert.equal((await api(request('/api/templates/'+id),env,staff)).status,200);
});

test('home page keeps the three Illustrator paths and serves only explicitly published covers',async()=>{
  const env={ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname)}};
  const html=await (await worker.fetch(request('/'),env)).text();
  assert.match(html,/href="#gallery"/);
  for (const id of ['hieut','pieup','siot']) assert.ok(html.includes('clip-path="url(#'+id+')"'));
  assert.doesNotMatch(html,/sample-covers|sample-\d|intro\/covers\//);
  assert.match(html,/아직 공개된 템플릿이 없습니다/);
  const privateEnv = {...env, ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com', ACCESS_AUD:'aud'};
  assert.equal((await worker.fetch(request('/intro/covers/sample-0.jpg'),privateEnv)).status,401);
  for(const path of ['/gallery.css','/intro/gallery.js']){
    assert.equal(await (await worker.fetch(request(path),env)).text(),path);
    assert.ok(readFileSync(new URL('../dist'+path,import.meta.url)).length);
  }
  assert.ok(!html.includes('svgRef')&&!html.includes('/assets/cardnews/'));
});

const owner = { email: 'owner@example.org' };
function ownerEnvironment() {
  const env = environment();
  env.CARDNEWS_OWNER_SHA256 = createHash('sha256').update(owner.email).digest('hex');
  env.ALLOWED_EMAIL_DOMAIN = 'hanpass.com';
  return env;
}

test('only the verified owner outside the company can reach admin and manage roles', async (t) => {
  const env = {
    ...ownerEnvironment(),
    ACCESS_TEAM_DOMAIN: 'test-admin.cloudflareaccess.com',
    ACCESS_AUD: 'studio',
    ASSETS: { fetch: async () => new Response(readFileSync(new URL('../dist/index.html', import.meta.url))) },
  };
  const issuer = 'https://' + env.ACCESS_TEAM_DOMAIN;
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(String(url), issuer + '/cdn-cgi/access/certs');
    return Response.json({ keys: [jwk] });
  });
  const visit = async (path, email, audience = env.ACCESS_AUD) => {
    const jwt = await new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject('test')
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
    return worker.fetch(new Request(base + path, { headers: { 'Cf-Access-Jwt-Assertion': jwt } }), env);
  };
  assert.equal((await visit('/api/admins', owner.email, 'other')).status, 401);
  for (const email of [
    'other@example.org',
    'owner+other@example.org',
    'owner@example.org@hanpass.com',
    [owner.email],
  ]) {
    assert.equal((await visit('/api/session', email)).status, 403);
  }
  assert.equal((await visit('/studio?open=admin', owner.email)).headers.get('Location'), base + '/admin');
  assert.equal((await visit('/admin', staff.email)).headers.get('Location'), base + '/studio?open=admin');
  assert.equal((await visit('/admin', owner.email)).status, 200);
  const adminHtml=await (await visit('/admin',owner.email)).text();
  const staffHtml=await (await visit('/studio',owner.email)).text();
  for(const name of ['import','publish','manage-admins','source-files','add','link-images']){
    assert.ok(adminHtml.includes('id="'+name+'"'));
    assert.ok(!staffHtml.includes('id="'+name+'"'));
  }
  const planner = await visit('/studio/planner/',staff.email);
  assert.equal(planner.status,200);
  assert.equal(planner.headers.get('Cache-Control'),'private, no-store');
  assert.equal(await planner.text(),staffHtml);
  assert.ok(adminHtml.includes('id="new-brand"'));
  assert.ok(!staffHtml.includes('id="new-brand"'));
  assert.ok(staffHtml.includes('id="library"'));
  assert.ok(staffHtml.includes('href="/studio/planner/"'));
  assert.ok(!adminHtml.includes('href="/studio/planner/"'));
  assert.doesNotMatch(staffHtml,/id="switch-view"|href="\/admin"/);
  assert.doesNotMatch(await (await visit('/studio',staff.email)).text(),/id="switch-view"|href="\/admin"|id="manage-admins"/);
  assert.ok(!adminHtml.includes('id="library"'));
  assert.equal((await visit('/api/admins', owner.email.toUpperCase())).status, 200);
  assert.equal((await visit('/api/admins', admin.email)).status, 403);
  const companyOwner = 'lead@hanpass.com';
  env.CARDNEWS_COMPANY_OWNER_SHA256 = createHash('sha256').update(companyOwner).digest('hex');
  for (const email of [owner.email, companyOwner.toUpperCase()]) {
    assert.equal((await visit('/admin', email)).status, 200);
    assert.equal((await visit('/api/session', email)).status, 200);
    assert.equal((await (await visit('/api/session', email)).json()).canManageAdmins, true);
    assert.equal((await visit('/api/admins', email)).status, 200);
    const actor = { email: email.toLowerCase() };
    for (const target of [companyOwner, owner.email]) {
      assert.equal((await api(request('/api/admins', 'DELETE', {email:target}), env, actor)).status, 409);
    }
  }
  const grant = request('/api/admins', 'POST', {email:staff.email});
  assert.equal((await api(grant, env, {email:companyOwner})).status, 201);
  assert.equal((await visit('/api/admins', staff.email)).status, 403);
  assert.equal((await visit('/api/admins', 'lead+alias@hanpass.com')).status, 403);
  env.CARDNEWS_COMPANY_OWNER_SHA256 = createHash('sha256').update('other@example.org').digest('hex');
  assert.equal((await visit('/admin', 'other@example.org')).status, 403);
  assert.equal((await worker.fetch(request('/api/admins'), env)).status, 401);
  assert.doesNotMatch(await (await worker.fetch(request('/'), env)).text(), /href="\/admin"/);
});

test('company admin grants survive migration and revocation takes effect on the next write', async () => {
  const env = ownerEnvironment();
  const manage = (user, method, email, origin) =>
    api(request('/api/admins', method, email ? { email } : undefined, origin), env, user);
  const session = async (user) => (await api(request('/api/session'), env, user)).json();
  assert.equal((await session(owner)).canManageAdmins, true);
  assert.equal((await session(admin)).canManageAdmins, false);
  for (const user of [admin, staff, { ...other, canManageAdmins: true }]) {
    assert.equal((await manage(user, 'GET')).status, 403);
    assert.equal((await manage(user, 'POST', staff.email)).status, 403);
    assert.equal((await manage(user, 'DELETE', staff.email)).status, 403);
  }
  assert.equal((await manage(owner, 'POST', staff.email, 'https://other.example')).status, 403);
  for (const email of [
    'other@example.org',
    '*@hanpass.com',
    'a,b@hanpass.com',
    'a@hanpass.com.bad',
    'a@hanpass.com@hanpass.com',
  ]) {
    assert.equal((await manage(owner, 'POST', email)).status, 400);
  }
  for (const user of [owner, admin]) assert.equal((await manage(owner, 'DELETE', user.email)).status, 409);
  assert.equal((await manage(owner, 'POST', ' VN@hanpass.com ')).status, 201);
  assert.equal((await manage(owner, 'POST', staff.email)).status, 409);
  env.sql.exec(readFileSync(new URL('./migrations/0003_card_admins.sql', import.meta.url), 'utf8'));
  const members = (await (await manage(owner, 'GET')).json()).admins;
  assert.deepEqual(
    members.map((m) => m.role),
    ['owner', 'configured', 'configured', 'admin'],
  );
  assert.equal(members.at(-1).email, staff.email);
  assert.equal((await session(staff)).role, 'admin');
  assert.equal((await session(staff)).canManageAdmins, false);
  assert.equal((await manage(staff, 'POST', other.email)).status, 403);
  const doc = { ...documentFor(await upload(env, staff, 'page', 'admin')), workspace: 'admin' };
  const write = (route, revision) =>
    api(request('/api/' + route + '/' + id, 'PUT', { document: doc, revision }), env, staff);
  for (const route of ['projects', 'templates']) assert.equal((await write(route, 0)).status, 200);
  assert.equal((await manage(owner, 'DELETE', staff.email)).status, 200);
  assert.equal((await manage(owner, 'DELETE', staff.email)).status, 404);
  assert.equal((await session(staff)).role, 'staff');
  for (const route of ['projects', 'templates']) assert.equal((await write(route, 1)).status, 403);
});

test('admin and staff drafts, uploads and revisions are scoped even for the same account',async()=>{
  const env=environment();
  const list=(space,who=admin)=>api(request('/api/projects?workspace='+space),env,who);
  const put=(document,revision=0)=>api(request('/api/projects/'+document.id,'PUT',{document,revision}),env,admin);
  const source=await upload(env,admin,'source','admin');
  const original={...documentFor(source),workspace:'admin'};
  const copy=documentFor(await upload(env,admin,'translation'),crypto.randomUUID());
  assert.equal((await put(original)).status,200);
  assert.equal((await put(copy)).status,200);
  assert.equal((await api(request('/api/templates/'+copy.id,'PUT',{document:copy,revision:0}),env,admin)).status,403);
  assert.equal((await put({...copy,id:original.id},1)).status,409);
  assert.equal((await put({...original,workspace:'staff',id:crypto.randomUUID()})).status,403);
  assert.equal((await put({...copy,workspace:'admin',id:crypto.randomUUID()})).status,403);
  assert.equal((await list('admin',staff)).status,403);
  assert.equal((await list('other')).status,400);
  for(const [space,doc] of [['staff',copy],['admin',original]]){
    const body=await (await list(space)).json();
    assert.deepEqual(body.projects.map(p=>p.document.id),[doc.id]);
  }
  env.CARDNEWS_ADMIN_EMAILS='';
  assert.equal((await list('admin')).status,403);
  assert.equal((await api(request(source),env,admin)).status,403);
  assert.equal((await put(original,1)).status,403);
  assert.equal((await put(copy,1)).status,200);
});

test('pre-workspace published originals stay in admin on upgrade',async()=>{
  const env=environment();
  const asset=crypto.randomUUID(),ref='/api/assets/'+asset;
  const json=JSON.stringify(documentFor(ref));
  env.sql.prepare('INSERT INTO assets VALUES(?,?,?,?,?,?)').run(asset,admin.email,'old/'+asset,'application/octet-stream',100,0);
  for(const name of ['projects','card_templates'])
    env.sql.prepare('INSERT INTO '+name+' (owner,id,document,revision,updated_at) VALUES(?,?,?,?,?)').run(admin.email,id,json,1,0);
  for(const [space,count] of [['staff',0],['admin',1]]){
    const body=await (await api(request('/api/projects?workspace='+space),env,admin)).json();
    assert.equal(body.projects.length,count);
  }
  env.CARDNEWS_ADMIN_EMAILS='';
  assert.equal((await api(request(ref),env,admin)).status,403);
});

test('legacy cover refresh requires the publishing admin and preserves the approved revision and artwork', async () => {
  const env=environment();
  const original={...documentFor(await upload(env,admin,'approved','admin')),workspace:'admin'};
  const cover={width:1080,height:1080,cover:'data:image/jpeg;base64,'+Buffer.from([255,216,255,0,255,217]).toString('base64')};
  const put=(revision,publicCover)=>api(request('/api/templates/'+id,'PUT',{document:original,revision,publicCover}),env,admin);
  const refresh=(user=admin,rev=1,payload=cover)=>api(request('/api/templates/'+id+'/cover?revision='+rev,'PUT',payload),env,user);
  const needsRefresh=async user=>(await (await api(request('/api/templates'),env,user)).json()).templates[0].refreshCover;
  assert.equal((await put(0,cover)).status,200);
  assert.equal(await needsRefresh(admin),0);
  env.sql.exec("UPDATE card_templates SET document=json_remove(document,'$.publicCover.renderer')");
  assert.equal(await needsRefresh(admin),1);
  assert.equal(await needsRefresh(staff),0);
  assert.equal((await refresh(staff)).status,403);
  assert.equal((await refresh({email:'design2@hanpass.com'})).status,409);
  assert.equal((await refresh(admin,2)).status,409);
  assert.equal((await refresh(admin,1,{...cover,height:100})).status,400);
  const before=env.sql.prepare('SELECT * FROM card_templates').get();
  const next={...cover,cover:'data:image/jpeg;base64,'+Buffer.from([255,216,255,1,255,217]).toString('base64')};
  assert.equal((await refresh(admin,1,next)).status,200);
  const after=env.sql.prepare('SELECT * FROM card_templates').get();
  assert.equal(after.revision,before.revision);
  assert.equal(after.updated_at,before.updated_at);
  assert.deepEqual(JSON.parse(after.document).pages,JSON.parse(before.document).pages);
  assert.equal(await needsRefresh(admin),0);
  assert.equal((await refresh()).status,409);
  const publicCover=await worker.fetch(request('/covers/'+id+'/1.jpg'),env);
  assert.equal(Buffer.from(await publicCover.arrayBuffer()).toString('base64'),next.cover.split(',')[1]);
  assert.equal((await put(1,null)).status,200);
  assert.equal((await refresh(admin,2)).status,409);
  assert.equal((await worker.fetch(request('/covers/'+id+'/1.jpg'),env)).status,404);
});

test('deleting a design revokes the public cover, template and original while preserving copies', async () => {
  const env = environment();
  const ref = await upload(env, admin, 'private original', 'admin');
  const document = {...documentFor(ref), workspace: 'admin'};
  const cover = {width:1080,height:1350,cover:'data:image/jpeg;base64,'+Buffer.from([255,216,255,0,255,217]).toString('base64')};
  const save = (document, who=admin, revision=0) =>
    api(request('/api/projects/'+document.id, 'PUT', {document, revision}), env, who);
  assert.equal((await save(document)).status, 200);
  assert.equal((await api(request('/api/templates/'+id,'PUT',{document, revision:0, publicCover:cover}), env, admin)).status, 200);
  const updated = await upload(env,admin,'updated draft','admin');
  assert.equal((await save({...documentFor(updated),workspace:'admin'}, admin, 1)).status, 200);
  const copy = documentFor(await upload(env,staff,'staff version'),crypto.randomUUID());
  assert.equal((await save(copy,staff)).status, 200);
  const personal = documentFor(await upload(env,admin,'personal copy'),crypto.randomUUID());
  assert.equal((await save(personal)).status, 200);
  const otherDraft = {...document,id:crypto.randomUUID()};
  assert.equal((await save(otherDraft)).status, 200);
  // Only the other project's previous version still needs the shared upload.
  const replacement = await upload(env,admin,'separate draft','admin');
  assert.equal((await save({...documentFor(replacement,otherDraft.id),workspace:'admin'},admin,1)).status,200);
  const remove = (who=admin, rev=2, published=1, target=id, origin=base) =>
    api(request('/api/projects/'+target+'?revision='+rev+'&published='+published,'DELETE',null,origin),env,who);
  assert.equal((await remove(staff)).status,403);
  assert.equal((await remove({email:'design2@hanpass.com'})).status,409);
  assert.equal((await remove(admin,2,1,id,'https://elsewhere.test')).status,403);
  assert.equal((await remove(admin,1,0,personal.id)).status,409);
  assert.equal((await remove(admin,1)).status,409);
  assert.equal((await remove(admin,2,0)).status,409);
  assert.equal((await remove(admin,0)).status,400);
  const preview = '/covers/'+id+'/1.jpg';
  assert.equal((await worker.fetch(request(preview),env)).status,200);
  const key = env.sql.prepare('SELECT object_key FROM assets WHERE id=?').get(updated.split('/').pop()).object_key;
  assert.ok(await env.FILES.get(key));
  assert.equal((await remove()).status,200);
  assert.equal((await remove()).status,409);
  assert.equal((await worker.fetch(request(preview),env)).status,404);
  assert.deepEqual((await (await worker.fetch(request('/gallery.json'),env)).json()).templates,[]);
  assert.equal((await api(request('/api/templates/'+id),env,staff)).status,404);
  assert.equal((await api(request('/api/templates/'+id+'/pages/0?revision=1'),env,staff)).status,404);
  assert.equal((await api(request(updated),env,admin)).status,404);
  assert.equal(await env.FILES.get(key),null);
  assert.equal((await api(request(ref),env,admin)).status,200);
  assert.equal((await remove(admin,2,0,otherDraft.id)).status,200);
  assert.equal((await api(request(ref),env,admin)).status,404);
  assert.deepEqual((await (await api(request('/api/projects?workspace=admin'),env,admin)).json()).projects,[]);
  for(const [who,doc] of [[admin,personal],[staff,copy]]) {
    assert.equal((await api(request(doc.pages[0].svgRef),env,who)).status,200);
    assert.equal((await (await api(request('/api/projects'),env,who)).json()).projects[0].document.id,doc.id);
  }
});

test('Workers previews isolate storage and sign-in even with dashboard defaults', async () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.deepEqual(config.previews, { vars: { HANPASS_PREVIEW: 'public-only' } });
  assert.equal(config.vars.HANPASS_PREVIEW, undefined);
  const env = {
    ...config.previews.vars,
    ASSETS: { fetch: () => new Response('public asset') },
    get DB() { throw Error('Unexpected database access'); },
    get FILES() { throw Error('Unexpected bucket access'); },
  };
  assert.equal((await worker.fetch(request('/'), env)).status, 200);
  assert.equal(await (await worker.fetch(request('/intro/hanpass.svg'), env)).text(), 'public asset');
  assert.deepEqual(await (await worker.fetch(request('/gallery.json'), env)).json(), { templates: [] });
  for (const path of ['/studio/planner/', '/studio', '/admin', '/api/session', '/api/templates', '/covers/' + id + '/1.jpg', '/card-studio.js']) {
    assert.equal((await worker.fetch(request(path), env)).status, 403);
  }
  assert.equal((await worker.fetch(request('/api/projects/' + id, 'PUT', {}), env)).status, 403);
});

test('reviewers see only submitted staff versions and cannot change a decision or approve themselves', async () => {
  const env=environment();
  const send=(user,path='',input)=>api(request('/api/reviews'+path,input?'POST':'GET',input),env,user);
  const save=async(user,content,revision=0,space='staff')=>{
    const ref=await upload(env,user,content,space);
    const document={...documentFor(ref),workspace:space};
    const res=await api(request('/api/projects/'+id,'PUT',{document,revision}),env,user);
    assert.equal(res.status,200);
  };
  const input={project:id,revision:1};
  const yes={state:'approved',feedback:'OK'};
  await save(staff,'original');
  assert.equal((await send(other,'',input)).status,409);
  assert.equal((await send(staff,'?inbox=team')).status,403);
  const original=await send(staff,'',input);
  assert.equal(original.status,201);
  const key='/'+(await original.json()).id;
  assert.equal((await send(staff,'',input)).status,409);
  await save(staff,'next',1);
  assert.equal((await send(admin,key+'/0')).status,200);
  assert.equal(await (await send(admin,key+'/0')).text(),'original');
  assert.equal((await send(other,key+'/0')).status,404);
  assert.equal((await send(admin,key+'/1')).status,404);
  assert.equal((await send(staff,key,yes)).status,403);
  assert.equal((await send(admin,key,{state:'changes',feedback:' '})).status,400);
  assert.equal((await send(admin,key,yes)).status,200);
  assert.equal((await send(admin,key,yes)).status,409);
  const mine=(await (await send(staff)).json()).reviews;
  assert.deepEqual(mine.map(r=>[r.revision,r.state]),[[1,'approved']]);
  assert.equal((await (await send(other)).json()).reviews.length,0);
  const second=await send(staff,'',{...input,revision:2});
  const note={state:'changes',feedback:'날짜 확인'};
  assert.equal((await send(admin,'/'+(await second.json()).id,note)).status,200);
  assert.equal((await (await send(admin,'?inbox=team')).json()).reviews.length,2);
  await save(admin,'mine');
  const own=await send(admin,'',input);
  assert.equal((await send(admin,'/'+(await own.json()).id,yes)).status,409);
  const another={email:'design2@hanpass.com'};
  await save(another,'admin draft',0,'admin');
  assert.equal((await send(another,'',input)).status,409);
});
test('version history keeps 20 previous saves, scoped by owner and workspace, without stale writes',async()=>{
  const env=environment();
  const ref=await upload(env,admin,new TextEncoder().encode('<svg/>'),'admin');
  const path='/api/projects/'+id;
  const send=revision=>api(request(path,'PUT',{revision,document:{...documentFor(ref),workspace:'admin',title:'v'+(revision+1)}}),env,admin);
  const read=(user,workspace='admin')=>api(request(path+'/versions?workspace='+workspace),env,user);
  for(let i=0;i<24;i++)assert.equal((await send(i)).status,200);
  assert.equal((await send(22)).status,409);
  const {versions}=await (await read(admin)).json();
  assert.equal(versions.length,20);
  assert.equal(versions[0].document.title,'v23');
  assert.equal(versions.at(-1).revision,4);
  assert.deepEqual((await (await read(admin,'staff')).json()).versions,[]);
  assert.deepEqual((await (await read({email:'design2@hanpass.com'})).json()).versions,[]);
  assert.equal((await read(staff)).status,403);
  assert.equal((await read(admin,'any')).status,400);
  env.sql.exec('DELETE FROM projects');
  assert.equal(env.sql.prepare('SELECT count(*) AS n FROM project_versions').get().n,0);
});

test('only admins manage team media, staff can embed a copy, private object keys stay private',async()=>{
  const env=environment();
  const bytes=new Uint8Array([137,80,78,71,13,10,26,10,1]);
  const send=(user,content=bytes,origin=base)=>api(new Request(base+'/api/brand?name=Example&category=product',{
    method:'POST',headers:{Origin:origin,'Content-Type':'image/png'},body:content}),env,user);
  const list=async()=> (await api(request('/api/brand'),env,staff)).json();
  assert.deepEqual((await list()).assets,[]);
  assert.equal((await send(staff)).status,403);
  assert.equal((await send(admin,bytes,'https://other.example')).status,403);
  assert.equal((await send(admin,'<svg/>')).status,415);
  const created=await send(admin);
  assert.equal(created.status,201);
  const item=await created.json();
  const path='/api/brand/'+item.id;
  assert.deepEqual((await list()).assets,[{id:item.id,name:'Example',category:'product',mime:'image/png'}]);
  assert.equal((await api(request(path,'DELETE'),env,staff)).status,403);
  const copy=await api(request(path),env,staff);
  assert.equal(copy.headers.get('Content-Type'),'image/png');
  assert.deepEqual(new Uint8Array(await copy.arrayBuffer()),bytes);
  assert.equal((await api(request(path,'DELETE'),env,admin)).status,200);
  assert.equal((await api(request(path),env,staff)).status,404);
  assert.equal(await env.FILES.get('brand/'+item.id),null);
});
