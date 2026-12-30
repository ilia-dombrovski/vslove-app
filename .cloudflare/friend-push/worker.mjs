import { createEncouragementConfig } from '../../src/encouragement-config.js';
const { KIND } = createEncouragementConfig();
const PROJECT = 'fire-app-a69cc';
const ORIGIN = 'https://bible-fire.ru';
const DB = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const ISSUER = 'https://token.actions.githubusercontent.com';
const AUD = 'https://push.bible-fire.ru/token-refresh';
const encoder = new TextEncoder();
const decode = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
const decodeJson = s => JSON.parse(new TextDecoder().decode(decode(s)));
export function allowedClaims(c, now=Math.floor(Date.now()/1000)) {
  return c.iss===ISSUER && c.aud===AUD &&
    c.repository_id==='1403143007' && c.repository_owner_id==='337335259' &&
    c.repository==='ilia-dombrovski/vslove-app' && c.ref==='refs/heads/main' &&
    c.workflow_ref==='ilia-dombrovski/vslove-app/.github/workflows/refresh-push-token.yml@refs/heads/main' &&
    ['schedule','push','workflow_dispatch'].includes(c.event_name) &&
    Number.isInteger(c.exp) && Number.isInteger(c.nbf) && Number.isInteger(c.iat) &&
    c.exp>now && c.nbf<=now+30 && c.iat<=now+30 && c.iat>=now-600 && c.exp-c.iat<=900;
}
async function trustedWorkflow(req) {
  const jwt=(req.headers.get('Authorization')||'').match(/^Bearer ([A-Za-z0-9._-]{1,12000})$/)?.[1];
  if(!jwt)return false;
  const parts=jwt.split('.'); if(parts.length!==3)return false;
  const [h,p,s]=parts, header=decodeJson(h), claims=decodeJson(p);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||!allowedClaims(claims))return false;
  const r=await fetch(ISSUER+'/.well-known/jwks'); if(!r.ok)return false;
  const jwk=(await r.json()).keys?.find(k=>k.kid===header.kid&&k.kty==='RSA');
  if(!jwk)return false;
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),encoder.encode(h+'.'+p));
}
async function accessToken(env) {
  const value=await env.PUSH_AUTH.get('google','json');
  if(!value||typeof value.token!=='string'||value.exp<=Date.now()+30000)throw Error('OAuth unavailable');
  return value.token;
}
async function refresh(req,env) {
  try {
    if(!await trustedWorkflow(req))return json({ok:false},401);
    const raw=await req.text(); if(raw.length>8192)return json({ok:false},400);
    const {token,exp}=JSON.parse(raw), now=Date.now();
    if(typeof token!=='string'||! /^[A-Za-z0-9._~-]{20,4096}$/.test(token)||!Number.isInteger(exp)||exp<now+120000||exp>now+3660000)return json({ok:false},400);
    await env.PUSH_AUTH.put('google',JSON.stringify({token,exp}),{expiration:Math.floor(exp/1000)});
    return json({ok:true});
  }catch{return json({ok:false},503);}
}
const str = (f,k) => f?.[k]?.stringValue;
const time = (f,k) => Date.parse(f?.[k]?.timestampValue || '');
const pathOK = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(x);
const json = (body,status=200) => Response.json(body,{status,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}});
async function dbGet(path,token){const r=await fetch(DB+'/'+path,{headers:{Authorization:'Bearer '+token}}); if(r.status===404)return null; if(!r.ok)throw Error('Firestore read failed');return r.json();}
async function patch(path,token,fields,mask,updateTime){const q=new URLSearchParams(); for(const field of mask)q.append('updateMask.fieldPaths',field);q.set('currentDocument.updateTime',updateTime);return fetch(DB+'/'+path+'?'+q,{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({fields})});}
async function authenticate(req,env){const auth=req.headers.get('Authorization')||'';if(!auth.startsWith('Bearer ')||auth.length>8192)return null;const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(env.FIREBASE_WEB_API_KEY || 'AIzaSyBYIOlOcQ3xw5nsyM0h4O_Ab4BktRy0nRM'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:auth.slice(7)})});if(!res.ok)return null;const user=(await res.json()).users?.[0];return user&&!user.disabled?user.localId:null;}
export function makePayload(doc,settings,id,sender,now=Date.now()){
  const f=doc?.fields, s=settings?.fields; if(!f||!s||str(f,'from')!==sender||s.friends?.booleanValue===false||f.friendPushDeliveredAt||time(f,'friendPushLeaseUntil')>now)return null;
  const at=time(f,'at'); if(!Number.isFinite(at)||at<now-3600000||at>now+60000)return null;
  const kind=str(f,'kind')||'cheer'; if(kind!=='cheer'&&kind!=='invite')return null;
  const day=str(f,'day');if(!/^\d{4}-\d{2}-\d{2}$/.test(day||'')||id!==sender+'_'+day+(kind==='invite'?'_inv':''))return null;
  const n=Number(f.msg?.integerValue),copy=KIND[kind];if(!Number.isInteger(n)||!copy.list[n])return null;
  const tokens=[...new Set((s.tokens?.arrayValue?.values||[]).map(v=>v.stringValue).filter(v=>typeof v==='string'&&v.length&&v.length<=4096))];if(!tokens.length)return null;
  return {tokens,data:{title:(str(f,'name')?.trim().slice(0,60)||'Друг')+' '+copy.verb,body:copy.list[n],tag:'cheer-'+id,url:'https://bible-fire.ru/'}};
}
async function testPush(req,env,ctx){
  try{
    const uid=await authenticate(req,env); if(!pathOK(uid))return json({ok:false,reason:'auth'},401);
    const raw=await req.text(); if(raw.length>8192)return json({ok:false,reason:'request'},400);
    const {deviceToken}=JSON.parse(raw);
    if(typeof deviceToken!=='string'||deviceToken.length>4096||!deviceToken)return json({ok:false,reason:'token'},400);
    const token=await accessToken(env), path='push/'+uid, settings=await dbGet(path,token);
    if(!settings?.fields?.tokens?.arrayValue?.values?.some(v=>v.stringValue===deviceToken))return json({ok:false,reason:'registration'},409);
    if(time(settings.fields,'lastPushTestAt')>Date.now()-60000)return json({ok:false,reason:'rate'},429);
    const claim=await patch(path,token,{lastPushTestAt:{timestampValue:new Date().toISOString()}},['lastPushTestAt'],settings.updateTime);
    if(!claim.ok)return json({ok:false,reason:'rate'},409);
    const data={title:'В Слове',body:'Проверка фоновых уведомлений. Всё работает!',tag:'push-test',url:'https://bible-fire.ru/'};
    const message={token:deviceToken,data,notification:{title:data.title,body:data.body},webpush:{headers:{Urgency:'high',TTL:'120'},fcm_options:{link:data.url}}};
    const send=(validate_only)=>fetch('https://fcm.googleapis.com/v1/projects/'+PROJECT+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({message,validate_only})});
    const check=await send(true);
    if(!check.ok){const error=(await check.json().catch(()=>({}))).error; const reason=error?.details?.find(d=>d.errorCode)?.errorCode||error?.status||'FCM';return json({ok:false,reason},422);}
    ctx.waitUntil((async()=>{await new Promise(r=>setTimeout(r,10000));const r=await send(false);if(!r.ok)console.warn('Background test FCM HTTP',r.status);})().catch(()=>{}));
    return json({ok:true,delay:10});
  }catch{return json({ok:false,reason:'server'},503);}
}
export default {async fetch(req,env,ctx){
  const pathname=new URL(req.url).pathname;
  if(pathname==='/token-refresh'&&req.method==='POST')return refresh(req,env);
  if(pathname==='/health'&&req.method==='GET'){
    try{await accessToken(env);return json({ready:true,backgroundTest:true});}catch{return json({ready:false,backgroundTest:true},503);}
  }
  if(req.headers.get('Origin')!==ORIGIN)return json({ok:false},403);
  if(req.method==='OPTIONS')return json({ok:true});
  if(req.method==='POST'&&pathname==='/api/push-test')return testPush(req,env,ctx);
  if(req.method!=='POST'||new URL(req.url).pathname!=='/api/friend-push')return json({ok:false},404);
  try{
    const sender=await authenticate(req,env); if(!pathOK(sender))return json({ok:false},401);
    const raw=await req.text(); if(raw.length>1024)return json({ok:false},400);
    const {recipient,id}=JSON.parse(raw);if(!pathOK(recipient)||!pathOK(id)||recipient===sender||!id.startsWith(sender+'_'))return json({ok:false},400);
    const token=await accessToken(env),path=`cheers/${recipient}/inbox/${id}`;
    const doc=await dbGet(path,token);if(!doc||str(doc.fields,'from')!==sender)return json({ok:false},404);
    const settings=await dbGet('push/'+recipient,token),p=makePayload(doc,settings,id,sender);if(!p)return json({ok:true,queued:false});
    // Leave unusually large token arrays to the existing fallback, within Worker subrequest limits.
    if(p.tokens.length>20)return json({ok:true,queued:true});
    const claim=await patch(path,token,{friendPushLeaseUntil:{timestampValue:new Date(Date.now()+180000).toISOString()}},['friendPushLeaseUntil'],doc.updateTime);
    if(!claim.ok)return json({ok:true,queued:true});
    const claimed=await claim.json();let delivered=false;
    try{for(const t of p.tokens){const r=await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({message:{token:t,data:p.data,notification:{title:p.data.title,body:p.data.body},webpush:{headers:{Urgency:'high',TTL:'3600'},fcm_options:{link:p.data.url}}}})});if(r.ok)delivered=true;else console.warn('Friend push FCM HTTP',r.status);}}
    finally{const fields=delivered?{friendPushDeliveredAt:{timestampValue:new Date().toISOString()}}:{};await patch(path,token,fields,['friendPushLeaseUntil',...(delivered?['friendPushDeliveredAt']:[])],claimed.updateTime);}
    return json({ok:true,accepted:delivered});
  }catch{return json({ok:false},503);}
}};
