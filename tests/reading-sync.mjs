import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

// Test actual auth.js publisher so mocks cannot silently diverge from production.
const source = await readFile(new URL("../auth.js",import.meta.url),"utf8");
const start = source.indexOf("  async function commitReadingPresence(s, profileUpdate, progressState) {");
const end = source.indexOf("\n  // друг ищется",start);
assert.ok(start>=0 && end>start,"Atomic publisher must be present in auth.js");
const writes=[],cards=[],timers=[],notices=[];
let fail=false,publicFail=false,day="2026-11-20",cloudProfileReady=true;
const friendPreviews = { friend: { n: "Друг", p: "" } };
const build=new Function("writes","cards","timers","notices","isFail","isPublicFail","getReady","friendCardIndex",`
  let pubTimer=null,presenceSequence=0,presencePending=false,globeHide=false;
  let progressVerified=true,profileReady=true,lastFof="",myProfile={};

  const me={uid:"reader",photoURL:""},myRef="profiles/reader",myCode="ABC123",db={};
  const F={
    serverTimestamp:()=>({server:true}),
    deleteField:()=>({deleted:true}),
    doc:(_,...parts)=>parts.join("/"),
    setDoc:(ref,data)=>{if(ref.startsWith("users/")&&isFail())return Promise.reject(Error("offline"));cards.push({ref,data});return Promise.resolve()},
    writeBatch:()=>{
      const staged=[];
      return {
        set(ref,data){staged.push({op:"set",ref,data});return this},
        delete(ref){staged.push({op:"delete",ref});return this},
        commit(){ if(isFail()||isPublicFail())return Promise.reject(Error("offline"));
                  writes.push(staged);return Promise.resolve() }
      };
    }
  };
  const O=()=>({
    today:()=>"2026-11-20",
    toast:m=>notices.push(m),
    summary:()=>({
      gems:15,rubies:3,streak:49,best:50,keys:["nt","ot"],
      heroFlameDay:"2026-11-20",
      globeSchedule:{name:"Церковь в Санкт-Петербурге",passages:[
        {ref:"Исх. 2:1–25",last:"2026-11-20",ahead:0,label:"Ветхий Завет"},
        {ref:"Мф. 20:1–16",last:"2026-11-20",ahead:0,label:"Новый Завет"}]}
    })
  });
  const globeDoc=s=>({
    name:"Илья",photo:"",lit:s.heroFlameDay,seen:"2026-11-20",
    refs:s.globeSchedule.passages.map(p=>p.label+": "+p.ref),
    plan:s.globeSchedule.name,b:3,spots:[],streak:49,fc:0
  });
  const fLit=()=>true,myName=()=>"Илья",myPhoto=()=>"";
  const setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
  const clearTimeout=()=>{};
  `+source.slice(source.indexOf("  function hideGlobe(p)"),source.indexOf("  async function savePrivacy"))+source.slice(start,end)+`
  return {publishSummary,hidden:v=>{globeHide=v},privacy:v=>{myProfile.privacy=v},pending:()=>presencePending,
     ready:v=>{profileReady=v}};
`);
const pub=build(writes,cards,timers,notices,()=>fail,()=>publicFail,()=>cloudProfileReady,()=>friendPreviews);
const privateProgress={v:3,schedDef:{id:"spb"},nt:{read:[0],log:[]},ot:{read:[0,1],log:[]}};
const checkRefs=batch=>{
  assert.deepEqual(batch.map(x=>x.ref),["users/reader","profiles/reader","globe/reader"]);
  assert.deepEqual(batch.map(x=>x.op),["set","set","set"]);
  assert.deepEqual(batch[0].data,privateProgress);
  assert.deepEqual(batch[1].data.fof,friendPreviews);
  assert.equal(batch[1].data.globeSchedule.passages[0].ref,"Исх. 2:1–25");
  assert.equal(batch[2].data.refs[0],"Ветхий Завет: Исх. 2:1–25");
  assert.equal(batch[1].data.flameDay,"2026-11-20");
  assert.equal(batch[2].data.lit,"2026-11-20");
};
await pub.publishSummary(true,privateProgress);
assert.equal(timers.length,0,"Reading must begin cloud sync before iOS suspends the page");
assert.equal(writes.length,1);
checkRefs(writes[0]);
assert.equal(pub.pending(),false);
assert.equal(cards.length,1);

const before=writes.length;
pub.publishSummary(false);
assert.equal(writes.length,before);
assert.equal(timers.pop().ms,1200);

pub.ready(false);
assert.equal(await pub.publishSummary(true,privateProgress),"private-only");
assert.equal(writes.length,before,"Do not publish public profile before privacy loaded");
assert.deepEqual(cards.filter(x=>x.ref==="users/reader").at(-1).data,privateProgress,"Private reading must not depend on profile loading");
assert.equal(pub.pending(),true);
pub.ready(true);
await pub.publishSummary(true,privateProgress);
assert.equal(writes.length,before+1);
checkRefs(writes.at(-1));

pub.hidden(true);
await pub.publishSummary(true,privateProgress);
assert.deepEqual(writes.at(-1).map(x=>x.ref),["users/reader","profiles/reader","globe/reader"]);
assert.deepEqual(writes.at(-1).map(x=>x.op),["set","set","delete"]);
pub.hidden(false);
pub.privacy({audience:"private",gems:true,activity:true,streak:true,shelf:true});
await pub.publishSummary(true,privateProgress);
const hidden= writes.at(-1);
assert.deepEqual(hidden.map(x=>x.op),["set","set","delete"]);
assert.deepEqual(hidden[0].data,privateProgress);
for(const k of ["rubies","gems","streak","best","globeSchedule","heroFlameDay","books","ntNext","otNext"])assert.deepEqual(hidden[1].data[k],{deleted:true},k+" must be erased from public profile");
pub.privacy(undefined);


fail=true;
const prior=writes.length;
assert.equal(await pub.publishSummary(true,privateProgress),false);
assert.equal(writes.length,prior,"Network failure cannot leave globe newer than private progress");
assert.equal(pub.pending(),true);
assert.ok(notices.some(n=>n.includes("синхрониз")));
fail=false;
assert.equal(await pub.publishSummary(true,privateProgress),true);
assert.equal(writes.length,prior+1);
assert.equal(pub.pending(),false);

// A rejected public batch must never lose a privately completed book.
publicFail=true;
const writesBeforePublicFailure=writes.length;
assert.equal(await pub.publishSummary(true,privateProgress),"private-only");
assert.equal(writes.length,writesBeforePublicFailure);
assert.deepEqual(cards.filter(x=>x.ref==="users/reader").at(-1).data,privateProgress);
assert.equal(pub.pending(),true,"Retry public presence only after the actual reading is stored");
publicFail=false;
assert.equal(await pub.publishSummary(true),true);
assert.equal(pub.pending(),false);
console.log("PASS private progress survives rejected public profile/globe writes");

assert.match(source,/O\(\)\.setRemote\(\(progressSnapshot\)\s*=>\s*\{/,
  "Private reading save must use atomic publisher");
assert.doesNotMatch(source,/chain\.then\(\(\)\s*=>\s*F\.setDoc\(ref,\s*s\)\)/,
  "An old queued /users write can no longer revert to Genesis");
assert.match(source,/getDocFromServer\(ref\)/,"Friend read must come from server");

// Test the real local-vs-cloud recovery decision.
const helperStart=source.indexOf("  // Keep the entire unsent reading snapshot");
const helperEnd=source.indexOf("  // имя, которое видят друзья:",helperStart);
assert.ok(helperStart>=0&&helperEnd>helperStart);
const storage=new Map(),get=k=>storage.get(k)||null;
const choose=new Function("lsGet","day",`
  const O=()=>({today:()=>day});
  `+source.slice(helperStart,helperEnd)+`
  return preferLocalProgress;
`)(get,"2026-11-20");
const old={schedDef:{id:"spb"},nt:{read:[0],log:[]},ot:{read:[0],log:[]}};
const newState={schedDef:{id:"spb"},nt:{read:[0],log:[]},ot:{read:[0,1],log:[{d:"2026-11-20",p:1}]}};
assert.equal(choose(newState,old,"reader"),true,"Protect newer Exodus reading from old Genesis cloud");
assert.equal(choose(old,newState,"reader"),false,"Never overwrite newer cloud with stale device");
assert.equal(choose({...newState,schedDef:{id:"my-other"}},old,"reader"),false);
const staleWithLaterReading={...old,ot:{read:[0,1,2],log:[{p:0,d:"2026-11-18"},{p:1,d:"2026-11-19"},{p:2,d:"2026-11-20"}]}};
assert.equal(choose(staleWithLaterReading,old,"reader"),false,"Do not resurrect an earlier removed mark when a newer reading exists");
const bothToday={...staleWithLaterReading,ot:{read:[0,1,2],log:[{p:1,d:"2026-11-20"},{p:2,d:"2026-11-20"}]}};
assert.equal(choose(bothToday,old,"reader"),true,"Recover genuinely newer reading from both additions today");
const planDef={id:"song",name:"Песнь Песней"};
const songOld={...old,plans:{song:{def:planDef,ot:{read:[0],log:[{p:0,d:"2026-11-19"}]}}}};
const songDone={...old,plans:{song:{def:planDef,ot:{read:[0,1,2],log:[{p:0,d:"2026-11-19"},{p:1,d:"2026-11-20"},{p:2,d:"2026-11-20"}]}}}};
assert.equal(choose(songDone,songOld,"reader"),true,"Recover newer personal Song of Songs even when primary didn't change");
assert.equal(choose(songOld,songDone,"reader"),false,"Do not revert a newer personal schedule");
assert.equal(choose({...songDone,ot:{read:[],log:[]}},songOld,"reader"),false,"Personal plan recovery cannot erase another track");
storage.set("ogonek-reading-pending-reader","1");
assert.equal(choose(newState,old,"reader"),true,"Retry known unsynced local progress");
// A failed correction must remain pending as an exact private snapshot and
// retry after the network comes back, not only update public presence.
const retryStart=source.indexOf("  function retryProgressWrite()");
const retryEnd=source.indexOf("  // друг ищется",retryStart);
const attempts=[], flags=new Map();
let network=false;
const retry=new Function("attempts","flags","network",`
  let pendingProgressWrite=null,activeProgressWrite=null,presenceRevision=0,me={uid:"reader"};
  const lsGet=k=>flags.get(k)||null,lsSet=(k,v)=>flags.set(k,v);
  `+source.slice(helperStart,helperEnd)+`
  const publishSummary=(_immediate,state)=>{attempts.push(state);return Promise.resolve(network())};
  `+source.slice(retryStart,retryEnd)+`
  return {queueProgressWrite,retryProgressWrite,pending:()=>pendingProgressWrite};
`)(attempts,flags,()=>network);
const corrected={ot:{read:[0,2],log:[{p:0,d:"2026-11-18"},{p:2,d:"2026-11-20"}]}};
assert.equal(await retry.queueProgressWrite(corrected),false);
assert.deepEqual(JSON.parse(flags.get("ogonek-reading-pending-reader")).state,corrected);
assert.deepEqual(attempts.at(-1),corrected);
network=true;
assert.equal(await retry.retryProgressWrite(),true);
assert.deepEqual(attempts.at(-1),corrected);
assert.equal(flags.get("ogonek-reading-pending-reader"),null);
assert.equal(retry.pending(),null);
// Two rapid marks/celebration saves must wait for the first commit. A
// rejected earlier attempt cannot send its stale snapshot after a newer one.
const pendingCalls=[], queueFlags=new Map();
const concurrent=new Function("calls","flags",`
  let pendingProgressWrite=null,activeProgressWrite=null,presenceRevision=0,me={uid:"reader"};
  const lsGet=k=>flags.get(k)||null,lsSet=(k,v)=>flags.set(k,v);
  const publishSummary=(_immediate,state)=>new Promise(resolve=>calls.push({state,resolve}));
  `+source.slice(helperStart,helperEnd)+source.slice(retryStart,retryEnd)+`
  return {queueProgressWrite,retryProgressWrite,savedPendingProgress,choosePendingProgress};
`)(pendingCalls,queueFlags);
const first=concurrent.queueProgressWrite(songOld), completed=concurrent.queueProgressWrite(songDone);
assert.equal(pendingCalls.length,1,"Do not overlap writes");
assert.deepEqual(concurrent.savedPendingProgress("reader").state,songDone,"Pending snapshot survives reload");
assert.deepEqual(concurrent.choosePendingProgress(songOld,songOld,"reader"),songDone,"Startup restores exact saved personal completion");
pendingCalls[0].resolve(false);
await first;
await Promise.resolve();
assert.equal(pendingCalls.length,2);
assert.deepEqual(pendingCalls[1].state,songDone);
const newerOtherTab=JSON.stringify({token:"other-tab",state:{...songDone,xp:99}});
queueFlags.set("ogonek-reading-pending-reader",newerOtherTab);
pendingCalls[1].resolve(true);
assert.equal(await completed,true);
assert.equal(queueFlags.get("ogonek-reading-pending-reader"),newerOtherTab,"Older tab cannot clear newer durable work");
console.log("PASS serialized personal plan and shelf saves; exact retry snapshot");
assert.doesNotMatch(source,/publishSummary\(true, O\(\)\.getState\(\)\)/,"Read-only startup must not overwrite private reading");
console.log("PASS retry private correction and prevent stale historical recovery");
// Read-only self-check: diagnose if /users, /profiles or /globe still
// reports Genesis when this device has already reached Exodus.
const diagnosticStart=source.indexOf("  function nextPassagesFromState(state) {");
const diagnosticEnd=source.indexOf("  function toggleUserMenu()",diagnosticStart);
assert.ok(diagnosticStart>=0&&diagnosticEnd>diagnosticStart);
const diagnostic=source.slice(diagnosticStart,diagnosticEnd);
const diagnosticsHelperEnd=diagnostic.indexOf("  function profilePassages(data) {");
const helper=new Function("window",diagnostic.slice(0,diagnosticsHelperEnd)+";return nextPassagesFromState")({
  OgonekBibleSchedule:{buildSched:()=>({
    keys:["nt","ot"],plan:[
      ["Мф.","19:16–30","Быт.","50:1–26"],
      ["Мф.","20:1–16","Исх.","1:1–22"]
    ]
  })}
});
const local={nt:{read:[0]},ot:{read:[0],skip:[]}};
const oldCloud={nt:{read:[]},ot:{read:[],skip:[]}};
assert.match(helper(local),/ВЗ: Исх\. 1:1–22 \(1 отметок\)/);
assert.match(helper(oldCloud),/ВЗ: Быт\. 50:1–26 \(0 отметок\)/);
assert.match(diagnostic,/F\.getDocFromServer\(F\.doc\(db,name,uid\)\)/);
assert.doesNotMatch(diagnostic,/(?:F\.setDoc|F\.writeBatch|F\.deleteDoc)\(/,
  "Sync diagnosis must never change user data");
console.log("PASS read-only diagnosis compares Genesis/Exodus without changing progress");
console.log("PASS atomic 3-way reading sync and recovery of locally newer passage");

/* Actual notification preview handler, without Firebase or the push server. */
{
  const begin=source.indexOf("  function openNotifySettings() {");
  const end=source.indexOf("  async function enableReminder()",begin);
  assert.ok(begin>=0&&end>begin);
  const handler=source.slice(begin,end);
  let settings, permission="granted", delivered=[], failure=false, warnings=[];
  const registration={showNotification:async(...args)=>{
    if(failure)throw Error("denied");
    delivered.push(args);
  }};
  const capture=new Function("O","notifyStatus","navigator","pushDeadline","enableReminder","console",
    handler+";openNotifySettings();")(
    ()=>({openNotify:opts=>{settings=opts}}),()=>permission,
    {serviceWorker:{ready:Promise.resolve(registration)}},
    promise=>promise,()=>{}, {warn:e=>warnings.push(e)}
  );
  assert.equal(await settings.test(),"");
  assert.deepEqual(delivered,[["В Слове",{
    body:"Так будет выглядеть напоминание: пламя сегодня ещё не горит 🙏",
    icon:"icon-192.png",tag:"ogonek-test"
  }]]);
  permission="denied";
  assert.match(await settings.test(),/разрешите/);
  assert.equal(delivered.length,1);
  permission="granted";failure=true;
  assert.match(await settings.test(),/Не получилось/);
  assert.equal(delivered.length,1);assert.equal(warnings.length,1);
  console.log("PASS local system notification preview without network or FCM");
}

