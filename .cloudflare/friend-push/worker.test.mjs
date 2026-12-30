import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{makePayload} from './worker.mjs';
const now=Date.now(), sender='sender123', id=sender+'_2026-12-30';
const doc={fields:{from:{stringValue:sender},day:{stringValue:'2026-12-30'},name:{stringValue:'Илья'},msg:{integerValue:'0'},at:{timestampValue:new Date(now).toISOString()}}};
const settings={fields:{tokens:{arrayValue:{values:[{stringValue:'test-token'},{stringValue:'test-token'}]}}}};
test('valid payload, duplicate tokens removed',()=>{let p=makePayload(doc,settings,id,sender,now);assert.equal(p.tokens.length,1);assert.equal(p.data.title,'Илья воодушевляет вас');});
test('rejects spoofed, stale, muted, delivered, leased, or wrong message',()=>{assert.equal(makePayload(doc,settings,id,'other',now),null);assert.equal(makePayload(doc,settings,id,sender,now+3600001),null);assert.equal(makePayload(doc,{fields:{...settings.fields,friends:{booleanValue:false}}},id,sender,now),null);for(const field of ['friendPushDeliveredAt','friendPushLeaseUntil'])assert.equal(makePayload({fields:{...doc.fields,[field]:{timestampValue:new Date(now+10000).toISOString()}}},settings,id,sender,now),null);assert.equal(makePayload(doc,settings,id+'_inv',sender,now),null);});
test('unauthorized origin and token rejected without access to service account',async()=>{let req=new Request('https://bible-fire.ru/api/friend-push',{method:'POST',headers:{Origin:'https://other.example'}});assert.equal((await worker.fetch(req,{})).status,403);req=new Request('https://bible-fire.ru/api/friend-push',{method:'POST',headers:{Origin:'https://bible-fire.ru'}});assert.equal((await worker.fetch(req,{})).status,401);});
test('refresh rejects requests without a trusted GitHub token',async()=>{
  const r=await worker.fetch(new Request('https://push.bible-fire.ru/token-refresh',{method:'POST',body:'{}'}),{});
  assert.equal(r.status,401);
});
test('health reports missing tokens without exposing credentials',async()=>{
  const r=await worker.fetch(new Request('https://push.bible-fire.ru/health'),{PUSH_AUTH:{get:async()=>null}});
  assert.equal(r.status,503); assert.deepEqual(await r.json(),{ready:false,backgroundTest:true});
});

test('background self-test rejects unauthorized callers before using a device token',async()=>{const r=await worker.fetch(new Request('https://push.bible-fire.ru/api/push-test',{method:'POST',headers:{Origin:'https://bible-fire.ru'},body:JSON.stringify({deviceToken:'example'})}),{});assert.equal(r.status,401);});
