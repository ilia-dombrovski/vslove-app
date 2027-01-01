import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../src/app.js",import.meta.url),"utf8");
const group=readFileSync(new URL("../src/reading-groups.js",import.meta.url),"utf8");
const extract=(s,a,b)=>{
  const start=s.indexOf(a),end=s.indexOf(b,start);
  assert.ok(start>=0&&end>start,a);return s.slice(start,end);
};
const run=new Function(`
  let prompt="", saves=0, renders=0, notices=[], undoSnap={state:"stale"},modal=null; const xmapOpen=new Set(["__prim"]);
  const t="2027-01-01",p=94, XP_PART=10, T={ot:{label:"Ветхий Завет"}};
  const state={xp:100,ot:{read:[p-1,p,p+1],log:[{p:p-1,d:"2026-12-30"},{p,d:"2026-12-31"},{p:p+1,d:t}]},nt:{read:[p],log:[{p,d:"2026-12-31"}]}};
  const today=()=>t,todayP=()=>p+1,parse=d=>new Date(d+"T12:00:00"),part=(k,p)=>({book:"Исх.",ref:"35:1–35"}),refStr=x=>x.book+" "+x.ref;
  const dayLabel=p=>String(p),save=()=>saves++,render=()=>renders++,toast=m=>notices.push(m),complete=()=>{throw Error("Backdating not allowed")};
  function el(tag,cls,text=""){return {tag,cls,textContent:text,children:[],style:{},setAttribute(){},addEventListener(_,fn){this.click=fn},append(...nodes){this.children.push(...nodes)},remove(){if(modal===this)modal=null},focus(){}}}
  const document={querySelector:()=>modal,addEventListener(){},removeEventListener(){},body:{append(m){modal=m;prompt=m.children[0].children.map(c=>c.textContent).join(" ")}}};
  const action=i=>modal.children[0].children.at(-1).children[i].click();
  function button(){return {classList:{add(){}},addEventListener(_,fn){this.click=fn}}}
  `+extract(app,"function removePassageMark(","$(\"celebUndo\")")+
  extract(app,"function schedCheck(","function repairInfo(")+`
  const b=button();schedCheck(b,"ot",p,true);
  return {state,click:()=>b.click(),cancel:()=>action(0),confirm:()=>action(1),mapOpen:()=>xmapOpen.has("__prim"),prompt:()=>prompt,saves:()=>saves,renders:()=>renders,undo:()=>undoSnap,
  past:()=>{const c=button();schedCheck(c,"ot",p,false);c.click()}};
`)();
const before=structuredClone(run.state);
run.click();
assert.match(run.prompt(),/Исх\. 35:1–35.*31 декабря/);
run.cancel();assert.deepEqual(run.state,before);
assert.equal(run.saves(),0);
run.click();run.confirm();
assert.deepEqual(run.state.ot,{read:[93,95],log:[before.ot.log[0],before.ot.log[2]]});
assert.deepEqual(run.state.nt,before.nt);
assert.equal(run.state.xp,90);
assert.equal(run.saves(),1);
assert.equal(run.renders(),1);
assert.equal(run.undo(),null);
assert.equal(run.mapOpen(),false);
run.click();run.confirm();run.past();
assert.equal(run.saves(),1);
assert.match(app,/confirmTap\(btn,"Нажмите ещё раз",\(\)=>complete\(k,viewP\)\)/);
console.log("PASS correct one historical passage only, cancel and repeat are safe, no backdating");

const card=new Function("today","add","dayParts",
  extract(app,"function hasEarlierUnread(","const ahead=")+";return {hasEarlierUnread,nextUnreadAfter};"
)(()=>"2027-01-01",(d,p)=>new Date(Date.parse(d)+p*86400000).toISOString().slice(0,10),(row)=>row||[]);
const S={start:"2026-12-30",plan:[["Исх. 34"],["Исх. 35"],["Исх. 36"],["Исх. 37"],["Исх. 38"]]};
assert.equal(card.hasEarlierUnread(S,"ot",{read:[0,2]},1),true);
assert.equal(card.nextUnreadAfter(S,"ot",{read:[0,2]},1),3);
assert.equal(card.hasEarlierUnread(S,"ot",{read:[0,1,2,4]},3),false,"future gap must not hide today's completed card");
assert.equal(card.hasEarlierUnread(S,"ot",{read:[0,1,2]},3),false);
console.log("PASS missing due passage takes priority; already marked next passage is skipped");

const check=new Function(`
  let refs=["Исх. 35:1–35","Мк. 6:1–29"],any=false,rendered=0,notices=[],timer;
  const planToday=()=>({refs,any}),planId=()=>"spb",window={ogPlanNext:()=>({refs})};
  const O=()=>({toast:m=>notices.push(m)}),renderAll=()=>rendered++;
  const setTimeout=fn=>{timer=fn;return 1},clearTimeout=()=>{};
  `+extract(group,"function confirmGroupMark(","function markNext(")+`
  function button(shown=refs){return {textContent:"Прочитал(а)",closest:()=>({querySelectorAll:()=>shown.map(textContent=>({textContent}))})}}
  return {button,confirmGroupMark,change:()=>refs=["Исх. 36:1–38"],done:()=>any=true,expire:()=>timer(),rendered:()=>rendered};
`)();
let b=check.button();
assert.equal(check.confirmGroupMark(b,"mark"),false);
assert.equal(check.confirmGroupMark(b,"mark"),true);
b=check.button();
assert.equal(check.confirmGroupMark(b,"next"),false);
check.expire();
assert.equal(check.confirmGroupMark(b,"next"),false);
check.change();
assert.equal(check.confirmGroupMark(b,"next"),false);
assert.equal(check.rendered(),1);
b=check.button();check.done();
assert.equal(check.confirmGroupMark(b,"mark"),false);
console.log("PASS group readings require two taps; changing passage cancels confirmation");
