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
