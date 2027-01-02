import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const source=await readFile(new URL("../auth.js",import.meta.url),"utf8");
const ctx={window:{}};vm.runInNewContext(await readFile(new URL("../src/local-progress.js",import.meta.url),"utf8"),ctx);
const sync=ctx.window.OgonekLocalProgress,clone=x=>JSON.parse(JSON.stringify(x));
class Disk{
  m=new Map();get length(){return this.m.size}key(i){return [...this.m.keys()][i]}
  getItem(k){return this.m.get(k)??null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}
}
const disk=new Disk();disk.setItem("ogonek-owner","reader");
let time=1000;
const journal=sync.create(disk,{now:()=>++time,random:()=>"phone"});
const mark=(s,k,p,day="2027-01-01")=>{const t=clone(s);t[k].read.push(p);t[k].log.push({p,d:day});t.xp+=10;return t};
const base={v:3,schedDef:{id:"spb"},nt:{read:[0],log:[{p:0,d:"2026-12-31"}]},ot:{read:[0],log:[{p:0,d:"2026-12-31"}]},xp:20,frzDays:[],plans:{song:{def:{id:"song",books:["Песн."]},nt:{read:[],log:[]},ot:{read:[0],log:[{p:0,d:"2026-12-31"}]},frzDays:[]}}};
const a=clone(base);a.plans.song.ot.read.push(1);a.plans.song.ot.log.push({p:1,d:"2027-01-01"});
const entry=journal.append("reader",base,a);
assert.ok(entry);assert.equal(journal.list("reader").length,1);
// Crash between journal write and full UI cache write; reopening recovers exact mark.
const reopened=sync.recoverCache(base,journal.list("reader"));
assert.deepEqual(clone(reopened.plans.song.ot.read),[0,1]);
assert.deepEqual(clone(sync.recoverCache(reopened,journal.list("reader")).plans.song.ot.read),[0,1]);
// Another device marks a different passage/schedule while this phone is offline.
const cloud=mark(base,"nt",1);
cloud.plans.song.ot.read.push(2);cloud.plans.song.ot.log.push({p:2,d:"2027-01-01"});
const merged=sync.applyEntries(cloud,journal.list("reader"),{acknowledge:true}).state;
assert.deepEqual(clone(merged.nt.read),[0,1]);
assert.deepEqual(clone(merged.plans.song.ot.read).sort(),[0,1,2]);
assert.deepEqual(clone(sync.applyEntries(merged,[entry],{acknowledge:true}).state),clone(merged));
// Undo while offline after reconnect; do not erase remote passage or other schedule.
const canceled=clone(a);canceled.plans.song.ot.read=[0];canceled.plans.song.ot.log=canceled.plans.song.ot.log.filter(x=>x.p!==1);
const cancel=journal.append("reader",a,canceled);
const res=sync.applyEntries(merged,journal.list("reader"),{acknowledge:true}).state;
assert.deepEqual(clone(res.plans.song.ot.read).sort(),[0,2]);
assert.deepEqual(clone(res.nt.read),[0,1]);
assert.deepEqual(clone(res.plans.song.ot.log.map(x=>x.p)).sort(),[0,2]);
journal.ack("reader",[entry]);assert.equal(journal.list("reader").length,1);
assert.equal(journal.list("other").length,0);
const reload=sync.create(disk,{now:()=>++time,random:()=>"reopened"});
assert.equal(reload.list("reader")[0].id,cancel.id);
// Switching main schedule on another device must not remap indexes.
const switched=clone(cloud);switched.schedDef=switched.plans.song.def;
switched.plans.spb={nt:switched.nt,ot:switched.ot,frzDays:[],def:{id:"spb"}};
switched.nt=switched.plans.song.nt;switched.ot=switched.plans.song.ot;delete switched.plans.song;
const switchedMerge=sync.applyEntries(switched,[entry],{acknowledge:true}).state;
assert.deepEqual(clone(switchedMerge.ot.read).sort(),[0,1,2]);
assert.deepEqual(clone(switchedMerge.plans.spb.nt.read),[0,1]);
// An edited definition must not interpret a passage index in another plan.
const changed=clone(base);changed.plans.song.def.books=["Быт."];
assert.equal(sync.applyEntries(changed,[entry],{acknowledge:true}).blocked[0],"song");
// Completion archive and acknowledgement merge without discarding other books.
const done=clone(base);done.finished=[{id:"song",name:"Песнь песней",end:"2027-01-01",cel:true}];
const archive=journal.append("reader",base,done);
const existing=clone(base);existing.finished=[{id:"gen",name:"Бытие",end:"2026-12-20"}];
assert.equal(sync.applyEntries(existing,[archive]).state.finished.length,2);
// A prior snapshot has no cancellation history. Recover only logged additions.
const old=clone(base);old.nt.read=[];old.nt.log=[];old.plans.song.ot.read.push(1);old.plans.song.ot.log.push({p:1,d:"2027-01-01"});
const legacy=sync.applyPatch(base,sync.legacyPatch(base,old)).state;
assert.deepEqual(clone(legacy.nt.read),[0]);assert.deepEqual(clone(legacy.plans.song.ot.read),[0,1]);
console.log("PASS local-first recovery, cancellation, multi-device merge, archive, conflict and legacy migration");

// Test real private queue from auth.js with a mocked transaction and storage.
const start=source.indexOf("  function retryLater()");
const end=source.indexOf("  // друг ищется",start);
assert.ok(start>0&&end>start);
const disk2=new Disk();disk2.setItem("ogonek-owner","reader");
const j=sync.create(disk2,{now:()=>++time,random:()=>"auth"});
let remote=clone(base),local=clone(base),offline=true,publicFails=true,publications=0;
const queue=new Function("LocalSync","journal","getCloud","setCloud","getLocal","setLocal","isOffline","publish",`
let me={uid:"reader"},progressVerified=true,profileReady=false,activeProgressWrite=null,needsInitialProgressWrite=false,retryTimer=null,presenceRevision=0,presencePending=false,lastReadingSyncAt="",lastReadingSyncError="";
const navigator={onLine:true},document={hidden:false},db={};
const setTimeout=()=>1,clearTimeout=()=>{},syncStatus=()=>{},republishPresence=()=>{};
const hasPendingProgress=()=>journal.list(me.uid).length>0||needsInitialProgressWrite;
const O=()=>({getState:getLocal,normalizeState:s=>s,acceptSyncedState:setLocal,toast:()=>{}});
const F={doc:()=>1,runTransaction:async(_,fn)=>{if(isOffline())throw Error("offline");let value;const result=await fn({get:async()=>({exists:()=>true,data:getCloud}),set:(_,v)=>value=v});setCloud(value);return result}};
const publishSummary=()=>Promise.resolve(publish());
`+source.slice(start,end)+`return {queueProgressWrite,retryProgressWrite};`)(sync,j,()=>remote,v=>remote=clone(v),()=>local,v=>local=clone(v),()=>offline,()=>{publications++;return !publicFails});
local=mark(base,"ot",1);j.append("reader",base,local);
assert.equal(await queue.queueProgressWrite(),false);assert.equal(j.list("reader").length,1);assert.equal(publications,0);
remote=mark(base,"nt",1);
offline=false;assert.equal(await queue.retryProgressWrite(),true);assert.equal(j.list("reader").length,0);
assert.deepEqual(remote.nt.read,[0,1]);assert.deepEqual(remote.ot.read,[0,1]);
assert.equal(remote.xp,40);assert.equal(publications,1,"Public failure cannot prevent private save");
assert.match(source,/F\.runTransaction\(db,async tx=>/);
assert.doesNotMatch(source,/F\.setDoc\(F\.doc\(db,"users"/);
assert.match(source,/journal\.ack\(uid,rows\)/);
console.log("PASS real auth queue: offline retry sends transaction, private save independent of public profile");
