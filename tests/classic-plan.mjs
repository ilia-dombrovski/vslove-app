import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const window={};const ctx=vm.createContext({window});
for(const p of ["bible-schedule.js","icons.js","classic-plan.js"])vm.runInContext(fs.readFileSync(new URL("../src/"+p,import.meta.url),"utf8"),ctx);
const {BOOKS,SECTIONS}=window.OgonekBibleSchedule;
const {title,emblem}=window.VSloveClassicPlan;
const {EMBLEMS,iconSvg}=window.OgonekIcons;
const ids=arr=>arr.map(b=>b.a);
assert.equal(title(BOOKS,SECTIONS,[]),"");
assert.equal(title(BOOKS,SECTIONS,[BOOKS[0].a]),BOOKS[0].n);
assert.equal(title(BOOKS,SECTIONS,ids(BOOKS)),"Вся Библия");
assert.equal(title(BOOKS,SECTIONS,ids(BOOKS.filter(b=>b.t==="nt"))),"Новый Завет");
assert.equal(title(BOOKS,SECTIONS,ids(BOOKS.filter(b=>b.s==="gosp"))),"Евангелия");
const plans=[];
for(let i=0;i<80;i++){const id="plan"+i,emb=emblem(BOOKS,[BOOKS[i%BOOKS.length].a],plans,id,null,EMBLEMS);assert.ok(!plans.some(p=>p.emb===emb));assert.ok(iconSvg(emb).includes("<svg"));plans.push({id,emb});}
assert.equal(emblem(BOOKS,[BOOKS[0].a],plans,plans[0].id,plans[0].emb,EMBLEMS),plans[0].emb);
assert.notEqual(emblem(BOOKS,[BOOKS[0].a],plans,"new",plans[0].emb,EMBLEMS),plans[0].emb);
console.log("classic-plan: OK");
