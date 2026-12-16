import {brand} from './brand.mjs';
import {updateVersion, versionList} from './versions.mjs';
import { reviews } from './reviews.mjs';
import {deleteDesign} from './delete-design.mjs';
import {workspacePage} from './workspaces.mjs';
import {publicGallery} from './covers.mjs';
import {admins,isOwner,normalizeEmail,roleFor} from './admins.mjs';
import {templates,withTemplates} from './templates.mjs';
import {landing,introAssets} from './landing.mjs';
import {createRemoteJWKSet, jwtVerify} from 'jose';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const keys=new Map();
export const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};

export async function identity(req,env){
  if(!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD)fail('팀 로그인 연결을 준비 중입니다.',503);
  if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM_DOMAIN))fail('로그인 설정을 확인해 주세요.',503);
  const token=req.headers.get('Cf-Access-Jwt-Assertion')||req.headers.get('Cookie')?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
  if(!token)fail('한패스 팀 로그인이 필요합니다.',401);
  const issuer='https://'+env.ACCESS_TEAM_DOMAIN;
  if(!keys.has(issuer))keys.set(issuer,createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs')));
  let payload;
  try{({payload}=await jwtVerify(token,keys.get(issuer),{issuer,audience:env.ACCESS_AUD,algorithms:['RS256'],requiredClaims:['exp','iat','sub','email']}))}catch{fail('로그인이 만료되었습니다. 다시 로그인해 주세요.',401)}
  const email=normalizeEmail(payload.email);
  if(!email||(!email.endsWith('@'+env.ALLOWED_EMAIL_DOMAIN)&&!(await isOwner(env,email))))fail('한패스 팀 계정만 사용할 수 있습니다.',403);
  return {email};
}

async function readBody(req,limit){
  if(Number(req.headers.get('Content-Length'))>limit)fail('파일 또는 요청이 너무 큽니다.',413);
  const reader=req.body?.getReader();if(!reader)return new Uint8Array();
  const chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();fail('파일 또는 요청이 너무 큽니다.',413)}chunks.push(value)}
  const out=new Uint8Array(size);let offset=0;for(const part of chunks){out.set(part,offset);offset+=part.length}return out;
}

export function validateDocument(d,id){
  if(!d||typeof d!=='object'||Array.isArray(d)||d.id!==id||!UUID.test(id))fail('디자인 ID가 올바르지 않습니다.');
  if(d.kind!=='cardnews'||typeof d.title!=='string'||!d.title.trim()||d.title.length>120)fail('카드뉴스 이름을 확인해 주세요.');
  if(!Array.isArray(d.pages)||!d.pages.length||d.pages.length>100)fail('아트보드 개수를 확인해 주세요.');
  const pages=d.pages.map(p=>{
    if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>120||typeof p.svgRef!=='string'||!p.svgRef.startsWith('/api/assets/')||!UUID.test(p.svgRef.slice(12)))fail('아트보드 원본을 먼저 업로드해 주세요.');
    return {name:p.name,svgRef:p.svgRef};
  });
  if(d.country!==undefined && (typeof d.country!=='string'||!/^[A-Z]{2}$/.test(d.country)))fail('국가 코드를 확인해 주세요.');
  return {id,kind:'cardnews',title:d.title,pages,country:d.country,workspace:d.workspace==='admin'?'admin':'staff'};
}

// Old projects predate the workspace field. Preserve published originals in admin.
const projectSpace = `COALESCE(json_extract(projects.document,'$.workspace'),
  CASE WHEN EXISTS (SELECT 1 FROM card_templates t WHERE t.id=projects.id AND t.owner=projects.owner)
       THEN 'admin' ELSE 'staff' END)`;

// R2 keys for new uploads carry their workspace. Classify older owner-only keys
// by the private project that references them, without rewriting existing files.
const assetSpace = `CASE
  WHEN assets.object_key LIKE '%/admin/%' THEN 'admin'
  WHEN assets.object_key LIKE '%/staff/%' THEN 'staff'
  WHEN EXISTS (SELECT 1 FROM projects, json_each(projects.document,'$.pages') p
    WHERE projects.owner=assets.owner AND ${projectSpace}='admin'
      AND json_extract(p.value,'$.svgRef')='/api/assets/'||assets.id) THEN 'admin'
  ELSE 'legacy' END`;

async function ownsAssets(env,doc,owner){
  const ids=[...new Set(doc.pages.map(p=>p.svgRef.slice(12)))];
  for(let i=0;i<ids.length;i+=50){
    const batch=ids.slice(i,i+50);
    const sql="SELECT count(*) n FROM assets WHERE owner=? AND content_type='application/octet-stream' AND id IN ("+batch.map(()=>'?').join(',')+")";
    const row=await withTemplates(env.DB,()=>env.DB.prepare(sql+` AND (${assetSpace}) IN (?, 'legacy')`).bind(owner,...batch,doc.workspace).first());
    if(row.n!==batch.length)return false;
  }
  return true;
}

export async function api(req,env,user){
  const url=new URL(req.url),path=url.pathname,owner=user.email;
  if(req.method!=='GET'&&req.method!=='HEAD'&&req.headers.get('Origin')!==url.origin)return json({error:'다른 출처의 요청은 허용되지 않습니다.'},403);

  if(path==='/api/session'&&req.method==='GET'){
    const role=await roleFor(env,owner);
    return json({email:owner,role:role==='staff'?'staff':'admin',canManageAdmins:role==='owner',storage:'cloudflare',database:Boolean(env.DB),files:Boolean(env.FILES)});
  }
  if(path==='/api/admins'&&env.DB)return admins(req,env,user,{json,readBody});
  if(!env.DB||!env.FILES) return json({error:'저장소 연결을 준비 중입니다.'},503);
  if(path==='/api/brand'||path.startsWith('/api/brand/'))return brand(req,env,user,{json,readBody});
  if(path==='/api/reviews'||path.startsWith('/api/reviews/'))return reviews(req,env,user,{json,readBody});
  if(path==='/api/templates'||path.startsWith('/api/templates/'))return templates(req,env,user,{json,readBody,validateDocument,ownsAssets});
  if(path==='/api/projects'&&req.method==='GET'){
    const space=url.searchParams.get('workspace')??'staff';
    if(!['admin','staff'].includes(space))return json({error:'작업 공간을 확인해 주세요.'},400);
    if(space==='admin'&&await roleFor(env,owner)==='staff')return json({error:'관리자 전용 작업입니다.'},403);
    const rows=await withTemplates(env.DB,()=>env.DB.prepare(`
      SELECT document,revision,updated_at FROM projects
      WHERE owner=? AND json_extract(document,'$.kind')='cardnews' AND ${projectSpace}=?
      ORDER BY updated_at DESC`).bind(owner,space).all());
    return json({projects:rows.results.map(r=>({document:JSON.parse(r.document),revision:r.revision,updated:r.updated_at}))});
  }
  const history=path.match(/^\/api\/projects\/([a-f0-9-]+)\/versions$/i);
  if(history&&UUID.test(history[1])&&req.method==='GET'){
    const workspace=url.searchParams.get('workspace');
    if(!['staff','admin'].includes(workspace))return json({error:'작업 공간을 확인해 주세요.'},400);
    if(workspace==='admin'&&await roleFor(env,owner)==='staff')return json({error:'관리자 전용 작업입니다.'},403);
    return json({versions:await withTemplates(env.DB,()=>versionList(env.DB,projectSpace,owner,history[1],workspace))});
  }
  const project=path.match(/^\/api\/projects\/([a-f0-9-]+)$/i);
  if(project&&UUID.test(project[1])&&req.method==='DELETE')
    return deleteDesign(env,owner,project[1],url.searchParams,projectSpace,json);
  if(project&&UUID.test(project[1])&&req.method==='PUT'){
    if(!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON 요청이 필요합니다.'},415);
    let input;try{input=JSON.parse(new TextDecoder().decode(await readBody(req,2*1024*1024)))}catch(e){if(e.status)throw e;return json({error:'올바른 JSON이 아닙니다.'},400)}
    const d=validateDocument(input.document,project[1]),revision=input.revision;
    if(d.workspace==='admin'&&await roleFor(env,owner)==='staff')return json({error:'관리자 전용 작업입니다.'},403);
    if(!Number.isSafeInteger(revision)||revision<0)return json({error:'저장 버전을 확인해 주세요.'},400);
    if(!await ownsAssets(env,d,owner))return json({error:'사용할 수 없는 원본입니다.'},403);
    const now=Date.now(),document=JSON.stringify({...d,updated:now});
    const result=revision===0
      ?await env.DB.prepare('INSERT OR IGNORE INTO projects(owner,id,document,revision,updated_at) VALUES(?,?,?,1,?)').bind(owner,d.id,document,now).run()
      :await withTemplates(env.DB,()=>updateVersion(env.DB,projectSpace,owner,d,revision,document,now));
    if(!result.meta.changes)return json({error:'다른 창에서 수정된 디자인입니다. 새로고침 후 복사본으로 보관해 주세요.',conflict:true},409);
    return json({revision:revision+1,updated:now});
  }
  if(path==='/api/design-files'&&req.method==='POST'){
    if(req.headers.get('Content-Type')!=='application/octet-stream'||!req.body)return json({error:'원본 파일이 필요합니다.'},415);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner)))).map(v=>v.toString(16).padStart(2,'0')).join('');
    const space=url.searchParams.get('workspace')??'staff';
    if(!['admin','staff'].includes(space))return json({error:'작업 공간을 확인해 주세요.'},400);
    if(space==='admin'&&await roleFor(env,owner)==='staff')return json({error:'관리자 전용 작업입니다.'},403);
    const id=crypto.randomUUID(),key=hash+'/'+space+'/'+id;
    // Streaming avoids loading the original file into Worker memory. Provider limits still apply.
    const object=await env.FILES.put(key,req.body,{httpMetadata:{contentType:'application/octet-stream'}});
    try{await env.DB.prepare('INSERT INTO assets(id,owner,object_key,content_type,byte_size,created_at) VALUES(?,?,?,?,?,?)').bind(id,owner,key,'application/octet-stream',object.size,Date.now()).run()}catch(e){await env.FILES.delete(key);throw e}
    return json({id,url:'/api/assets/'+id},201);
  }
  const asset=path.match(/^\/api\/assets\/([a-f0-9-]+)$/i);
  if(asset&&UUID.test(asset[1])&&['GET','HEAD'].includes(req.method)){
    const record=await withTemplates(env.DB,()=>env.DB.prepare(`
      SELECT object_key,content_type,${assetSpace} AS space FROM assets WHERE id=? AND owner=?`).bind(asset[1],owner).first());
    if(record?.space==='admin'&&await roleFor(env,owner)==='staff')return json({error:'관리자 전용 작업입니다.'},403);
    if(!record)return json({error:'이미지를 찾을 수 없습니다.'},404);
    const object=await env.FILES.get(record.object_key);if(!object)return json({error:'이미지를 찾을 수 없습니다.'},404);
    return new Response(req.method==='HEAD'?null:object.body,{headers:{'Content-Type':record.content_type,'Content-Length':String(object.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(record.content_type==='application/octet-stream'?{'Content-Disposition':'attachment; filename="design.svg"'}:{})}});
  }
  return json({error:'지원하지 않는 요청입니다.'},404);
}

export default {async fetch(req,env){
  try{
    const url=new URL(req.url);
    if(['/', '/index.html'].includes(url.pathname)&&['GET','HEAD'].includes(req.method))return new Response(req.method==='HEAD'?null:landing,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'}});

    if(introAssets.has(url.pathname) && ['GET','HEAD'].includes(req.method))return env.ASSETS.fetch(req);

    // Branch previews serve the public shell only, even if the dashboard has default bindings.
    if(env.HANPASS_PREVIEW==='public-only'){
      if(req.method==='GET' && url.pathname==='/gallery.json')return json({templates:[]});
      return json({error:'미리보기에서는 공개 홈 화면만 볼 수 있습니다.'},403);
    }

    if(req.method==='GET' && (url.pathname==='/gallery.json'||url.pathname.startsWith('/covers/')))return await publicGallery(req,env,json);

    const adminPage=['/admin','/admin/'].includes(url.pathname);
    // The existing Access application starts interactive sign-in on /studio.
    // Preserve its JWT checks and redirect only a browser navigation, never an API.
    let user;
    try {
      user=await identity(req,env);
    } catch(error) {
      if(adminPage && error.status===401 && req.method==='GET' && req.headers.get('Accept')?.includes('text/html')){
        return Response.redirect(new URL('/studio?open=admin',url),302);
      }
      throw error;
    }
    if(url.pathname==='/studio' && url.searchParams.get('open')==='admin' && await roleFor(env,user.email)!=='staff'){
      return Response.redirect(new URL('/admin',url),302);
    }
    if(adminPage&&await roleFor(env,user.email)==='staff')return Response.redirect(new URL('/studio?open=admin',url),302);
    if(adminPage||['/studio','/studio/','/studio/planner','/studio/planner/'].includes(url.pathname)){
      const shell=await env.ASSETS.fetch(new Request(new URL('/',url)));
      if(!shell.ok)return shell;
      return new Response(req.method==='HEAD'?null:workspacePage(await shell.text(),adminPage),{
        headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'}
      });
    }

    const response=new URL(req.url).pathname.startsWith('/api/')?await api(req,env,user):await env.ASSETS.fetch(req);
    const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','same-origin');headers.set('X-Frame-Options','DENY');
    return new Response(response.body,{status:response.status,headers});
  }catch(e){return json({error:e.status?e.message:'저장 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'},e.status||500)}
}};
