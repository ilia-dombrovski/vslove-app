import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function shelfCycles('),source.indexOf('function shelfReading('));
const ctx=vm.createContext({});vm.runInContext(code,ctx);
const e=(d,a,z,cycle)=>({d,a,z,cycle});
const cycle=ctx.shelfCycles;
assert.equal(cycle(4,[e('2026-01-01',0,2),e('2026-01-02',3,4)]).done.length,0);
const both=[e('2026-01-01',0,2),e('2026-01-02',2,4),e('2026-01-03',0,4)];
assert.equal(cycle(4,both).done.length,2);
assert.equal(cycle(4,[...both,e('2026-01-03',0,4)]).done.length,2);
assert.equal(cycle(4,[e('2026-01-01',0,4),e('2026-01-01',0,4,'repeat')]).done.length,2);
assert.equal(cycle(4,[...both,e('2026-01-04',0,1)]).n,1);
const books=new Map([['a',cycle(4,both)],['b',cycle(2,[e('2026-01-04',0,2),e('2026-01-05',0,2)])]]);
assert.equal(ctx.shelfTestament(['a','b'],books).done.length,2);
assert.equal(ctx.shelfTestament(['a','b'],books).done[0].end,'2026-01-04');
assert.equal(ctx.shelfTestament(['a','b'],books).done[1].end,'2026-01-05');
// Reading one section twice before finishing the other is retained.
const surplus=cycle(4,[e('2026-01-01',0,2),e('2026-01-02',0,2),e('2026-01-03',2,4),e('2026-01-04',2,4)]);
assert.equal(surplus.done.length,2);
// Two independently completed schedules on one date must not collapse.
const one=cycle(4,[e('2026-01-01',0,4)]);
assert.equal(ctx.shelfMergeHistories(one,[one.done,one.done]).done.length,2);
assert.equal(ctx.shelfMergeHistories(surplus,[one.done]).done.length,2);
console.log('Shelf cycle tests passed');
// Real church schedule followed by a full personal schedule, as well as two
// complete independently marked personal plans, must both give two cycles.
const library=vm.createContext({window:{},noActive:()=>false,noPlan:()=>false});
vm.runInContext(fs.readFileSync(new URL('../src/bible-schedule.js',import.meta.url),'utf8'),library);
const engine=library.window.OgonekBibleSchedule;
vm.runInContext('const {BOOKS,BOOK,dayParts,buildSched}=window.OgonekBibleSchedule;'+source.slice(source.indexOf('const GEM_OFFSETS='),source.indexOf('function gemReadCoverage()'))+source.slice(source.indexOf('function shelfCycles('),source.indexOf('function shelfCelebrationKey(')),library);
const def={id:'my-full-nt-history',custom:true,layout:'balanced-v2',name:'Новый Завет',books:engine.BOOKS.filter(b=>b.t==='nt').map(b=>b.a),mode:'seq',by:'chapters',amount:3,start:'2026-12-21'};
const progress=(S,date)=>({def:S.def,nt:{read:S.plan.map((_,i)=>i),log:S.plan.map((_,p)=>({p,d:date}))},ot:{log:[],read:[]}});
library.SCHED=engine.buildSched({id:'spb'});
library.state={...progress(library.SCHED,'2026-12-20'),plans:{[def.id]:progress(engine.buildSched(def),'2026-12-21')}};
let result=library.shelfReading();
assert.equal(result.testaments.get('nt').done.length,2);
assert.equal(result.testaments.get('nt').seen.size,0);
library.state={nt:{log:[],read:[]},ot:{log:[],read:[]},plans:{[def.id]:progress(engine.buildSched(def),'2026-12-21'),other:progress(engine.buildSched({...def,id:'other'}),'2026-12-21')}};
result=library.shelfReading();
assert.equal(result.testaments.get('nt').done.length,2);
assert.equal(result.testaments.get('nt').seen.size,0);
console.log('Real schedule regressions passed');
// Disabled Bible plans and completed enabled plans do not suppress the hint.
library.noActive=()=>true;
assert.equal(library.shelfReading().activeBibleReading,false);
library.noActive=()=>false;
const whole=library.SCHED;
const all=whole.plan.map((_,i)=>i);
library.state={nt:{read:all,log:[]},ot:{read:all,log:[]},plans:{}};
assert.equal(library.shelfReading().activeBibleReading,false);
const single={...def,id:'my-single-book',books:['Мф.']};
library.state.plans[single.id]={def:single,nt:{read:[],log:[]}};
library.state.extra={[single.id]:true};
assert.equal(library.shelfReading().activeBibleReading,true);
library.state.extra={};
assert.equal(library.shelfReading().activeBibleReading,false);
console.log('Active Bible schedule hint regressions passed');

// The profile count resets with both completed testament shelves and then
// reflects new books rather than historical completions.
const full={...def,id:'my-all',books:engine.BOOKS.map(b=>b.a)};
const fullSchedule=engine.buildSched(full);
const allRead=progress(fullSchedule,'2026-12-21');
allRead.ot={read:fullSchedule.plan.map((_,i)=>i),log:fullSchedule.plan.map((_,p)=>({p,d:'2026-12-21'}))};
library.noActive=()=>true;
library.state={nt:{read:[],log:[]},ot:{read:[],log:[]},plans:{[full.id]:allRead}};
assert.equal(library.shelfReading().testaments.get('ot').done.length,1);
assert.equal(library.shelfReading().testaments.get('nt').done.length,1);
assert.equal(library.shelfVisibleCount(),0);
console.log('Profile shelf count matches current cycles');
vm.runInContext(source.slice(source.indexOf('function gemReadCoverage('),source.indexOf('function chaptersDone(')),library);
let read=library.gemReadCoverage();
assert.equal(read('Мф.','1'),false);
assert.equal(read('Быт.','1'),false);
assert.equal(read.cycle('Мф.'),1);
assert.equal(read.id('question',['Мф.']),'question~nt1');
const repeat={...single,id:'my-next-matthew',amount:1};
library.state.plans[repeat.id]={def:repeat,nt:{read:[0],log:[{p:0,d:'2026-12-21'}]},ot:{read:[],log:[]}};
read=library.gemReadCoverage();
assert.equal(read('Мф.','1'),true);
assert.equal(read('Мф.','2'),false);
assert.equal(read('Быт.','1'),false);
console.log('Questions unlock again only for reread passages, including same-day repeats');
// The book celebration uses the library's completion history, not a plan title
// or a once-per-book/day flag.
library.msShelf=()=>[];
vm.runInContext(source.slice(source.indexOf('function bkEvents('),source.indexOf('function bkSnap(')),library);
const old=library.bkEvents();
const oldMatthew=old.find(o=>o.bible==='Мф.');
assert.equal(vm.runInContext('bkKey({bible:"Мф.",cycle:1})',library),'b@Мф.');
assert.equal(vm.runInContext('bkKey({bible:"Мф.",cycle:2})',library),'b@Мф.@2');
assert.equal(oldMatthew.cycle,1);
const fullRepeat=engine.buildSched(repeat);
library.state.plans[repeat.id]=progress(fullRepeat,'2026-12-21');
const bothMatthew=library.bkEvents().filter(o=>o.bible==='Мф.');
assert.equal(bothMatthew.length,2);
assert.equal(bothMatthew[1].cycle,2);
console.log('Book celebrations have distinct keys for repeat readings');
