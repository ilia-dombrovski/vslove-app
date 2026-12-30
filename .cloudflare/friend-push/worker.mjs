import { createEncouragementConfig } from '../../src/encouragement-config.js';
const { KIND } = createEncouragementConfig();
const PROJECT = 'fire-app-a69cc';
const ORIGIN = 'https://bible-fire.ru';
const DB = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
let cached;
const encoder = new TextEncoder();
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const enc = obj => b64(encoder.encode(JSON.stringify(obj)));
async function accessToken(env) {
  if (cached?.exp > Date.now() + 60000) return cached.token;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  if (sa.project_id !== PROJECT) throw Error('Wrong Firebase project');
  const now = Math.floor(Date.now()/1000);
  const head = enc({alg:'RS256',typ:'JWT'}), payload = enc({iss:sa.client_email,scope:'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',aud:TOKEN_URL,iat:now,exp:now+3600});
  const key = await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,'')), c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const signature = b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(head+'.'+payload)));
  const r = await fetch(TOKEN_URL,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+payload+'.'+signature})});
  if (!r.ok) throw Error('OAuth failed');
  const result = await r.json(); cached={token:result.access_token,exp:Date.now()+result.expires_in*1000}; return cached.token;
}
const str = (f,k) => f?.[k]?.stringValue;
const time = (f,k) => Date.parse(f?.[k]?.timestampValue || '');
const pathOK = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(x);
const json = (body,status=200) => Response.json(body,{status,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}});
async function dbGet(path,token){const r=await fetch(DB+'/'+path,{headers:{Authorization:'Bearer '+token}}); if(r.status===404)return null; if(!r.ok)throw Error('Firestore read failed');return r.json();}
async function patch(path,token,fields,mask,updateTime){const q=new URLSearchParams(); for(const field of mask)q.append('updateMask.fieldPaths',field);q.set('currentDocument.updateTime',updateTime);return fetch(DB+'/'+path+'?'+q,{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({fields})});}
async function authenticate(req,env){const auth=req.headers.get('Authorization')||'';if(!auth.startsWith('Bearer ')||auth.length>8192)return null;const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(env.FIREBASE_WEB_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:auth.slice(7)})});if(!res.ok)return null;const user=(await res.json()).users?.[0];return user&&!user.disabled?user.localId:null;}
export function makePayload(doc,settings,id,sender,now=Date.now()){
  const f=doc?.fields, s=settings?.fields; if(!f||!s||str(f,'from')!==sender||s.friends?.booleanValue===false||f.friendPushDeliveredAt||time(f,'friendPushLeaseUntil')>now)return null;
  const at=time(f,'at'); if(!Number.isFinite(at)||at<now-3600000||at>now+60000)return null;
  const kind=str(f,'kind')||'cheer'; if(kind!=='cheer'&&kind!=='invite')return null;
  const day=str(f,'day');if(!/^\d{4}-\d{2}-\d{2}$/.test(day||'')||id!==sender+'_'+day+(kind==='invite'?'_inv':''))return null;
  const n=Number(f.msg?.integerValue),copy=KIND[kind];if(!Number.isInteger(n)||!copy.list[n])return null;
  const tokens=[...new Set((s.tokens?.arrayValue?.values||[]).map(v=>v.stringValue).filter(v=>typeof v==='string'&&v.length&&v.length<=4096))];if(!tokens.length)return null;
  return {tokens,data:{title:(str(f,'name')?.trim().slice(0,60)||'Друг')+' '+copy.verb,body:copy.list[n],tag:'cheer-'+id,url:'./'}};
}
export default {async fetch(req,env){
  if(req.headers.get('Origin')!==ORIGIN)return json({ok:false},403);
  if(req.method==='OPTIONS')return json({ok:true});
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
    try{for(const t of p.tokens){const r=await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({message:{token:t,data:p.data,webpush:{headers:{Urgency:'high',TTL:'3600'}}}})});if(r.ok)delivered=true;}}
    finally{const fields=delivered?{friendPushDeliveredAt:{timestampValue:new Date().toISOString()}}:{};await patch(path,token,fields,['friendPushLeaseUntil',...(delivered?['friendPushDeliveredAt']:[])],claimed.updateTime);}
    return json({ok:true,accepted:delivered});
  }catch{return json({ok:false},503);}
}};
