import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const ctx=vm.createContext({window:{}});
vm.runInContext(read("src/important-verses.js"),ctx);
const verses=ctx.window.OgonekImportantVerses;
assert.equal(verses.length,1185);
// The owner supplied all 1185 texts in the completed verse bank.
assert.equal(verses.filter(v=>typeof v.text==="string"&&v.text.trim()).length,1185);
assert.equal(new Set(verses.map(v=>v.book+" "+v.cv)).size,1185);
const app=read("src/app.js"),i=app.indexOf("const GEM_MATCH_VERSES="),j=app.indexOf("function gemComposition(",i);
assert(i>=0&&j>i);
vm.runInContext(app.slice(i,j),ctx);
vm.runInContext(`
const pool=gemMatchPool(GEM_MATCH_VERSES,()=>true,new Set());
if(pool.length<2||pool.some(q=>q.verses.length!==3||q.verses.some(v=>!v.text)))throw Error("Local pool missing text");
const q=pool[0],stored={...q,verses:q.verses.map(({book,cv})=>({book,cv}))};
if(JSON.stringify(gemLocalMatch(stored))!==JSON.stringify(q))throw Error("Reference-only saved question not restored");
// Быт. 2:7 is now covered; use a real verse outside the supplied bank.
if(GEM_MATCH_VERSES.some(v=>v.book==="Быт."&&v.cv==="1:1"))throw Error("Missing-reference fixture is no longer absent");
stored.verses[0]={book:"Быт.",cv:"1:1"};
if(gemLocalMatch(stored)!==null)throw Error("Missing text must not be fabricated");
if(gemLocalMatch({kind:"text",id:"x"}).id!=="x")throw Error("Other question affected");
`,ctx);
assert(!app.includes("gemBibleQuizCrop")&&!app.includes("openGemBibleGallery")&&!app.includes("openGemBiblePreview"));
assert(!read("index.html").includes("bible-crop-measured"));
assert(!read("styles/base.css").includes("gem-bible-gallery"));
console.log("Restored local verse bank and saved-question compatibility");

vm.runInContext(read("src/verse-knowledge.js"),ctx);
vm.runInContext(`
const knowledge=window.OgonekVerseKnowledge;
const full=knowledge.bank(window.OgonekImportantVerses);
if(full.length!==1185)throw Error("Not all verses are available");
const perfect={0:0,1:1,2:2,3:3,4:4};
let mastered=[];
for(let i=0;i<1185&&mastered.length<full.length;i++){
  const round=knowledge.round(full,mastered);
  if(round.length!==5||new Set(round.map(knowledge.key)).size!==5||new Set(round.map(v=>v.text.trim())).size!==5)throw Error("Invalid five-verse round");
  if(round.reduce((n,v)=>n+v.text.length,0)>520)throw Error("Oversized verse round");
  if(!round.some(v=>v.text.length<=90)||!round.some(v=>v.text.length>=145))throw Error("Short and long verses must be mixed");
  const mixed=knowledge.grade(round,{0:0,1:2,2:1,3:3,4:4},[]);
  if(mixed.right!==3||mixed.gain!==3)throw Error("Incorrect partial reward");
  const result=knowledge.grade(round,perfect,mastered);
  if(result.right!==5||result.gain<1)throw Error("No new verse mastered");
  if(knowledge.grade(round,perfect,result.mastered).gain!==0)throw Error("Repeated reward");
  if(knowledge.grade(round,{0:0},mastered)!==null)throw Error("Incomplete submission accepted");
  mastered=result.mastered;
}
if(knowledge.count(full,mastered)!==1185)throw Error("Some verses cannot be mastered");
if(knowledge.round(full,mastered).length!==5)throw Error("Practice unavailable after completion");
`,ctx);
console.log("Verse knowledge: all 1185 verses, five unique pairs, partial credit, no repeat rewards");
