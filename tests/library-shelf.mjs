import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

// Load the actual schedule catalogue and the production shelf functions, not a second implementation.
const ctx=vm.createContext({window:{}});
vm.runInContext(readFileSync(new URL("../src/bible-schedule.js",import.meta.url),"utf8"),ctx);
const engine=ctx.window.OgonekBibleSchedule;
const source=readFileSync(process.argv[2]||new URL("../src/app.js",import.meta.url),"utf8");
const extract=(start,end)=>{
  const a=source.indexOf(start),b=source.indexOf(end,a);
  assert.ok(a>=0&&b>a,start);return source.slice(a,b);
};
vm.runInContext(`
const {BOOKS,BOOK,dayParts,buildSched}=window.OgonekBibleSchedule;
const SCHED=buildSched({id:"spb"}),PLAN=SCHED.plan,KEYS=SCHED.keys,T={nt:{bi:0},ot:{bi:2}};
const noActive=()=>false,noPlan=()=>false;
let state;
`+extract("const GEM_OFFSETS=", "function gemReadCoverage()")
+extract("function books", "function nextBookHint()")
+extract("function shelfCycles(", "function shelfCelebrationKey(")
+`
globalThis.inspectShelf=s=>{
  state=s;const cycles=shelfReading();
  return JSON.stringify({lit:[...shelfLitBooks(cycles)],books:booksSummary(),
    history:Object.fromEntries([...cycles.books].map(([id,h])=>[id,h.done])),
    testaments:Object.fromEntries(cycles.testaments)});
};
`,ctx);
const inspect=s=>JSON.parse(ctx.inspectShelf(s));
const oldDay="2026-09-27",newDay="2026-09-28",church=engine.buildSched({id:"spb"});
const positions=(schedule,k,ids)=>schedule.plan.flatMap((row,p)=>engine.dayParts(row,k).some(([b])=>ids.includes(b))?[p]:[]);
const track=(read,d)=>({read,log:read.map(p=>({p,d}))});
const empty=()=>track([],newDay);
const initial={nt:track(positions(church,"nt",["Мф."]),oldDay),ot:track(positions(church,"ot",["Быт."]),oldDay)};
const expected=["Быт.","Мф."];
const check=(s,count=1)=>{
  const result=inspect(s);
  for(const id of expected){
    assert.ok(result.lit.includes(id),id+" must stay lit");
    assert.equal(result.history[id].length,count);
    assert.equal(result.books.find(b=>b[0]===id)[2],count);
  }
  assert.ok(!result.lit.includes("Исх."),"Unread Exodus must not be lit");
  return result;
};
check(initial);
const def={id:"repeat",name:"Повторение",custom:true,shelfRepeat:true,layout:"balanced-v2",books:expected,start:newDay,by:"chapters",amount:1};
const state={...initial,plans:{repeat:{def,nt:empty(),ot:empty()}},extra:{repeat:true}};
const before=JSON.stringify(state);
check(state);
assert.equal(JSON.stringify(state),before,"Shelf computation is read-only");
const schedule=engine.buildSched(def),k=schedule.keys[0];
state.plans.repeat[k]=track([0],newDay);
check(state);
state.extra.repeat=false;
check(state);
state.plans.repeat[k]=track(schedule.plan.map((_,p)=>p),newDay);
check(state,2);
state.plans.repeat[k]=empty();
check(state,1);
console.log("PASS Genesis and Matthew stay lit when starting, pausing, repeating and undoing a reading");

const testament=engine.BOOKS.filter(b=>b.t==="nt").map(b=>b.a);
const archiveDef={id:"archived-nt",name:"Новый Завет",custom:true,layout:"balanced-v2",books:testament,start:"2026-09-01",by:"chapters",amount:26};
const archive={id:archiveDef.id,def:archiveDef,start:archiveDef.start,end:oldDay,gone:true,cel:true};
const archived={nt:empty(),ot:empty(),finished:[archive]};
const first=inspect(archived);
assert.equal(first.lit.length,27);
assert.equal(first.testaments.nt.done.length,1);
assert.equal(first.books.length,27);
const nextDef={...archiveDef,id:"second-nt",start:newDay,shelfRepeat:true};
const next={...archived,plans:{"second-nt":{def:nextDef,nt:empty(),ot:empty()}},extra:{"second-nt":true}};
const second=inspect(next);
assert.deepEqual(second.lit,first.lit);
assert.deepEqual(second.books,first.books);
assert.equal(second.testaments.nt.done.length,1);
assert.equal(second.testaments.ot.done.length,0);
console.log("PASS archived Testament books stay lit; completed cycle is preserved");
