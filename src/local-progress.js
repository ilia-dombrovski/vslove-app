/* Local-first change journal. No Firebase dependency: works while offline,
   including before auth.js has loaded. Only acknowledged entries are removed. */
window.OgonekLocalProgress = (function(){
  "use strict";
  const OWNER="ogonek-owner", PREFIX="ogonek-progress-op-v2:", LEGACY="ogonek-reading-pending-";
  const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
  const obj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
  const own=(x,k)=>Object.prototype.hasOwnProperty.call(x||{},k);
  const safe=k=>k!=="__proto__"&&k!=="constructor"&&k!=="prototype";
  const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).filter(safe).sort().map(k=>[k,stable(x[k])])):x;
  const eq=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
  const planId=s=>String(s?.schedDef?.id||s?.sched||"spb");
  const blank=()=>({read:[],log:[]});
  // The main schedule changes position in the old schema when the user
  // switches schedules. Index progress by its stable ID before diffing.
  function model(s){
    const root=copy(s)||{},tracks=copy(root.plans)||{},id=planId(root);
    tracks[id]={nt:root.nt||blank(),ot:root.ot||blank(),frzDays:root.frzDays||[],def:root.schedDef||{id}};
    for(const k of ["nt","ot","frzDays","plans","_readingSync","_localReadingAck"])delete root[k];
    return {root,tracks};
  }
  function state(m,meta){
    const out=copy(m.root),tracks=copy(m.tracks),id=planId(out);
    const active=tracks[id]||{nt:blank(),ot:blank(),frzDays:[]};
    delete tracks[id];
    out.nt=active.nt||blank();out.ot=active.ot||blank();out.frzDays=active.frzDays||[];
    for(const tr of Object.values(tracks))if(obj(tr)){tr.nt=tr.nt||blank();tr.ot=tr.ot||blank();tr.frzDays=tr.frzDays||[]}
    if(Object.keys(tracks).length||own(out,"plans"))out.plans=tracks;
    else delete out.plans;
    if(meta)out._readingSync=copy(meta);
    return out;
  }
  // Set operations are keyed by actual passage, not the array's index.
  // Mark/cancel affects the selected passage even when another device read
  // a different passage while this device was offline.
  function listKey(path){
    const k=path.at(-1), track=path[0]==="tracks", reading=track&&["nt","ot"].includes(path[2]);
    if(path.join(".")==="root.conf.log")return x=>String(x?.u);
    if(reading&&k==="log")return x=>Number.isInteger(x?.p)?"p:"+x.p:JSON.stringify(stable(x));
    if(path.join(".")==="root.finished")return x=>x?.id!=null?"id:"+x.id:JSON.stringify(stable(x));
    if((reading&&(k==="read"||k==="skip"||path[3]==="pg"))||
      (track&&k==="frzDays")||["hist","repairLegacy"].includes(k)||
      path.join(".")==="root.verseKnowledge.mastered"||path.join(".")==="root.gems.used")
      return x=>JSON.stringify(stable(x));
    return null;
  }
  const toMap=(a,key)=>new Map((Array.isArray(a)?a:[]).map(v=>[key(v),v]));
  function diff(before,after,path=[],out=[]){
    if(eq(before,after))return out;
    const key=listKey(path);
    if(key&&(Array.isArray(before)||Array.isArray(after))){
      const a=toMap(before,key),b=toMap(after,key);
      const put=[],remove=[];
      for(const [id,x] of b)if(!a.has(id)||!eq(a.get(id),x))put.push(x);
      for(const [id,x] of a)if(!b.has(id))remove.push(x);
      if(put.length||remove.length)out.push({kind:"list",path,put:copy(put),remove:copy(remove)});
      return out;
    }
    if(obj(after)&&(obj(before)||before===undefined)){
      if(!Object.keys(after).length&&before===undefined){out.push({kind:"set",path,value:{},missing:true});return out}
      for(const k of new Set([...Object.keys(before||{}),...Object.keys(after)]))if(safe(k))diff(before?.[k],after[k],path.concat(k),out);
      return out;
    }
    if(after===undefined){out.push({kind:"remove",path,previous:copy(before)});return out}
    const op={kind:"set",path,value:copy(after)};
    if(before===undefined)op.missing=true;else op.previous=copy(before);
    out.push(op);return out;
  }
  function makePatch(before,after){
    const a=model(before),b=model(after),changes=diff(a,b);
    // Keep schedule definitions with affected reading operations. If the
    // same schedule was edited on another device, never use old indexes in
    // the new definition. A deliberate local definition change is applied
    // first by the patch itself.
    const guards={};
    for(const op of changes)if(op.path[0]==="tracks"&&op.path.length>2){
      const id=op.path[1],old=a.tracks[id]?.def,next=b.tracks[id]?.def;
      if(old&&next)guards[id]={before:copy(old),after:copy(next)};
    }
    return {changes,guards};
  }
  function getAt(root,path){let x=root;for(const k of path){if(!safe(k)||!obj(x)||!own(x,k))return undefined;x=x[k]}return x}
  function parentAt(root,path,create){let x=root;for(const k of path.slice(0,-1)){if(!safe(k)||!obj(x))return null;if(!obj(x[k])){if(!create)return null;x[k]={}}x=x[k]}return obj(x)?x:null}
  function applyPatch(s,patch){
    if(!patch?.changes?.length)return {state:copy(s),blocked:[]};
    const m=model(s),blocked=new Set();
    for(const [id,g] of Object.entries(patch.guards||{})){
      const remote=m.tracks[id]?.def;
      // A deleted or redesigned schedule must not be silently recreated
      // with passages using incompatible indices.
      if(!remote||(!eq(remote,g.before)&&!eq(remote,g.after)))blocked.add(id);
    }
    const readingOps=patch.changes.filter(op=>op.kind==="list"&&op.path[0]==="tracks"&&["nt","ot"].includes(op.path[2])&&op.path.at(-1)==="read");
    const readingChanged=readingOps.some(op=>{
      const have=new Set(getAt(m,op.path)||[]);
      return (op.put||[]).some(x=>!have.has(x))||(op.remove||[]).some(x=>have.has(x));
    });
    for(const op of patch.changes){
      const p=op.path;
      if(!Array.isArray(p)||!p.length||!p.every(safe)||!["root","tracks"].includes(p[0]))continue;
      if(p[0]==="tracks"&&blocked.has(p[1]))continue;
      const k=p.at(-1),current=getAt(m,p);
      if(op.kind==="remove"){
        // Removing a whole field/plan must not delete another reader's
        // changes made since the original state was observed.
        if(eq(current,op.previous)){const at=parentAt(m,p,false);if(at)delete at[k]}
      }else if(op.kind==="list"){
        const key=listKey(p);if(!key)continue;
        const map=toMap(current,key);
        for(const x of op.remove||[])map.delete(key(x));
        for(const x of op.put||[]) {
          const id=key(x);
          // Archive metadata can be acknowledged independently on two
          // devices. Preserve additional flags already present remotely.
          if(p.join(".")==="root.finished"&&obj(map.get(id)))map.set(id,{...map.get(id),...copy(x)});
          else map.set(id,copy(x));
        }
        const at=parentAt(m,p,true);if(at)at[k]=[...map.values()];
      }else if(op.kind==="set"){
        // A scalar change is real local intent. Do not copy unchanged fields.
        // XP/best and other counters are kept monotonic in concurrent writes,
        // unless the local action explicitly decreased the observed value.
        let v=copy(op.value);
        if(p.join(".")==="root.best"&&Number.isFinite(current)&&Number.isFinite(v))v=Math.max(current,v);
        else if(p.join(".")==="root.xp"&&Number.isFinite(current)&&Number.isFinite(v)&&Number.isFinite(op.previous)&&readingOps.length){
          v=readingChanged?Math.max(0,current+v-op.previous):current;
        }
        const at=parentAt(m,p,true);if(at)at[k]=v;
      }
    }
    // A definition conflict must keep all potentially incompatible data on
    // the phone (the caller refuses to acknowledge the batch).
    const result=state(m,s?._readingSync);
    return {state:result,blocked:[...blocked]};
  }
  // Keep the journal per operation, rather than one shared "pending" bit.
  // Different tabs cannot clear or overwrite each other's queued operations.
  function create(storage,{now=()=>Date.now(),random=()=>Math.random().toString(36).slice(2)}={}){
    const actor=now().toString(36)+"-"+random();let seq=0,lastTime=0;
    const read=k=>{try{return storage.getItem(k)}catch(e){return null}};
    const owner=()=>read(OWNER);
    const prefix=uid=>PREFIX+uid+":";
    const list=uid=>{
      if(!uid)return [];
      const rows=[];
      for(let i=0;i<storage.length;i++){
        const key=storage.key(i);if(!key?.startsWith(prefix(uid)))continue;
        try{const row=JSON.parse(storage.getItem(key));if(row?.id&&row?.patch&&row.uid===uid)rows.push({...row,key})}catch(e){}
      }
      return rows.sort((a,b)=>a.at-b.at||(a.actor===b.actor?a.seq-b.seq:a.id.localeCompare(b.id)));
    };
    function append(uid,before,after,extra={}){
      if(!uid)return null;
      const patch=makePatch(before,after);
      if(!patch.changes.length)return null;
      return appendPatch(uid,patch,extra);
    }
    function appendPatch(uid,patch,extra={}){
      const at=lastTime=Math.max(lastTime,now()),n=++seq,id=actor+"-"+n.toString(36),key=prefix(uid)+id;
      const row={...extra,id,uid,actor,seq:n,at,patch};
      storage.setItem(key,JSON.stringify(row)); // throws visibly if disk is full
      return {...row,key};
    }
    function ack(uid,rows){for(const row of rows)if(row.uid===uid&&row.key===prefix(uid)+row.id)storage.removeItem(row.key)}
    return {owner,list,append,appendPatch,ack,legacy:uid=>read(LEGACY+uid),
      clearLegacy:(uid,marker)=>{if(read(LEGACY+uid)===marker)storage.removeItem(LEGACY+uid)}};
  }
  function applyEntries(remote,entries,{acknowledge=false,seedAlreadyApplied=false}={}){
    let result=copy(remote),blocked=[];if(seedAlreadyApplied&&result)delete result._localReadingAck;
    const meta=copy(result?._readingSync)||{},receipts=meta.acks||{};
    for(const row of entries){
      if(Number(receipts[row.actor]?.n||0)>=row.seq)continue;
      const applied=seedAlreadyApplied?{state:result,blocked:[]}:applyPatch(result,row.patch);
      if(applied?.blocked?.length){blocked.push(...applied.blocked);break}
      result=applied?.state||applied;
      if(acknowledge)receipts[row.actor]={n:row.seq,at:row.at};
    }
    if(acknowledge&&result){
      // Receipts bound document size. Recently active tabs are retained.
      const actors=Object.keys(receipts).sort((a,b)=>receipts[b].at-receipts[a].at).slice(0,200);
      result._readingSync={v:2,acks:Object.fromEntries(actors.map(a=>[a,receipts[a]]))};
    }
    return {state:result,blocked};
  }
  // Legacy snapshot had no baseline. Only recover actual logged additions;
  // never infer cancellations by comparing two whole device snapshots.
  function legacyPatch(remote,local){
    const a=model(remote),b=model(local),changes=[];
    for(const [id,track] of Object.entries(b.tracks)){
      const r=a.tracks[id];
      if(!r||!eq(r.def,track.def))continue;
      for(const k of ["nt","ot"]){
        const have=new Set(r[k]?.read||[]),logs=new Map((track[k]?.log||[]).map(e=>[e.p,e]));
        const add=(track[k]?.read||[]).filter(p=>!have.has(p)&&logs.get(p)?.d);
        if(add.length){
          changes.push({kind:"list",path:["tracks",id,k,"read"],put:add,remove:[]},
            {kind:"list",path:["tracks",id,k,"log"],put:add.map(p=>logs.get(p)),remove:[]});
        }
      }
    }
    const guards=Object.fromEntries([...new Set(changes.map(x=>x.path[1]))].map(id=>[id,{before:copy(a.tracks[id].def),after:copy(a.tracks[id].def)}]));
    return {changes,guards};
  }
  function preview(remote,entries){
    const ret=applyEntries(remote,entries);
    if(ret.state&&!ret.blocked.length){ret.state._localReadingAck={};for(const row of entries)ret.state._localReadingAck[row.actor]=Math.max(ret.state._localReadingAck[row.actor]||0,row.seq)}
    return ret;
  }
  function recoverCache(cached,rows){
    if(!cached)return cached;
    const known=cached._localReadingAck||{},remaining=rows.filter(r=>Number(known[r.actor]||0)<r.seq);
    if(!remaining.length)return cached;
    const ret=applyEntries(cached,remaining);
    if(ret.blocked.length)return cached;
    ret.state._localReadingAck={...known};
    for(const r of remaining)ret.state._localReadingAck[r.actor]=Math.max(ret.state._localReadingAck[r.actor]||0,r.seq);
    return ret.state;
  }
  return {create,makePatch,applyEntries,applyPatch,legacyPatch,preview,recoverCache,eq,copy};
})();
