import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app=readFileSync(new URL("../src/app.js",import.meta.url),"utf8");
const start=app.indexOf("function gemBibleCropBounds(");
const end=app.indexOf("function openGemBiblePreview(",start);
assert(start>=0&&end>start);
const ctx=vm.createContext({});
vm.runInContext('const BIBLE="https://bible.recoveryversion.ru/";function gemOfficialVerseUrl(v){return v.url||null}\n'+app.slice(start,end),ctx);
vm.runInContext(`
const p=gemBibleSuggestedProfiles();
if(Object.keys(p).length!==14)throw Error("Expected 14 fitting groups");
for(let n=1;n<=14;n++){
 const a=p["340x480:"+n];
 if(!a||a.top<0||a.bottom>480||a.bottom-a.top<32||a.mask.y<a.top||a.mask.y+a.mask.h>a.bottom)throw Error("Invalid geometry "+n);
 if(n!==9&&!a.estimated)throw Error("Estimated profile must be marked");
}
if(p["340x480:9"].bottom!==325||p["340x480:9"].top!==85)throw Error("Owner preset changed");
if(p["340x480:15"])throw Error("Too long for frame");
const custom=gemBibleSeedCalibration({profiles:{"340x480:3":{top:12,bottom:112}},items:{}});
if(custom.profiles["340x480:3"].top!==12)throw Error("Saved override lost");
if(custom.items[BIBLE+"gen/1/26@340x480"].verified!==false)throw Error("Unverified geometry approved");
const imported=gemBibleImportCalibration({version:3,profiles:p,items:{}},new Set());
if(!imported.profiles["340x480:2"].estimated)throw Error("Estimate flag lost");
if(gemBibleEstimateLines(null)!==0)throw Error("Missing verse text is not a known length");
const url=BIBLE+"gen/2/2",key=url+"@340x480";
if(gemBibleFits({url,text:("x".repeat(32)+" ").repeat(15)},custom))throw Error("15 estimated lines accepted");
if(!gemBibleFits({url,text:("x".repeat(32)+" ").repeat(14)},custom))throw Error("14 estimated lines rejected");
if(!gemBibleFits({url,text:null},custom))throw Error("Unknown length must remain for calibration");
const excluded=gemBibleImportCalibration({version:3,profiles:{},items:{[key]:{lines:15,excluded:true}}},new Set([url]));
if(!excluded.items[key].excluded||gemBibleFits({url,text:"short"},excluded))throw Error("Measured long verse accepted");
if(gemBibleFits({url,text:"short"},{items:{[key]:{lines:16}}}))throw Error("Legacy long item accepted");
if(gemBibleQuizCrop({url,lines:2},custom))throw Error("Unverified crop used in a quiz");
const valid={items:{[key]:{lines:2,top:85,bottom:138,mask:{x:17,y:93,w:26,h:23,color:"#63583b"},verified:true}}};
if(gemBibleQuizCrop({url,lines:2},valid)?.url!==url)throw Error("Verified crop rejected");
valid.items[key].verified=false;
if(gemBibleQuizCrop({url,lines:2},valid))throw Error("Unverified item accepted");
if(gemBibleFits({url,lines:15},custom))throw Error("Metadata length limit ignored");
`,ctx);
assert(app.includes("const profile=(item||estimated)?"),"Unknown length must not auto-apply a one-line profile");
console.log("Bible crop geometry tests passed");

const data=vm.createContext({window:{}});
vm.runInContext(readFileSync(new URL("../src/important-verses.js",import.meta.url),"utf8"),data);
assert.equal(data.window.OgonekImportantVerses.length,1185);
assert(data.window.OgonekImportantVerses.every(v=>!("text" in v)));
assert(!app.includes("gemButton(vv[j].text"));

vm.runInContext(`
if(!gemBibleTestHost("test.bible-fire.ru")||!gemBibleTestHost("vslove-test.web.app")||gemBibleTestHost("bible-fire.ru"))throw Error("Demo host restriction broken");
const demo=gemBibleDemoCrop({url:BIBLE+"gen/2/2",lines:4},gemBibleSeedCalibration(null));
if(!demo?.estimated||demo.top!==125||demo.bottom!==238)throw Error("Demo must use provisional geometry");
if(gemBibleQuizCrop({url:BIBLE+"gen/2/2",lines:4},gemBibleSeedCalibration(null)))throw Error("Demo crop leaked into scored quiz");
`,ctx);

vm.runInContext(`
for(const path of ["gen/1/26","gen/2/2","gen/2/18"]){
 const crop=gemBibleDemoCrop({url:BIBLE+path,lines:4},gemBibleSeedCalibration(null));
 if(!crop?.estimated||crop.top!==125||crop.mask.y<crop.top||crop.mask.y+crop.mask.h>crop.bottom)throw Error("Screenshot preset invalid: "+path);
}
`,ctx);
assert(app.includes('iframe.setAttribute("inert","")')&&app.includes('gem-match-live-shield'));
const css=readFileSync(new URL("../styles/base.css",import.meta.url),"utf8");
assert(css.includes(".gem-match-live-shield{")&&css.includes("pointer-events:none!important"));

vm.runInContext(`
const finalShort=gemBibleDemoCrop({url:BIBLE+"gen/2/18",lines:3},gemBibleSeedCalibration(null));
if(finalShort.top!==125||finalShort.bottom!==212)throw Error("Gen 2:18 bottom must exclude next verse");
`,ctx);

ctx.fullBank=data.window.OgonekImportantVerses.map((v,i)=>({...v,url:"https://bible.recoveryversion.ru/gen/99/"+(i+1)}));
vm.runInContext(`
const allCal=gemBibleSeedCalibration(null);
for(const [n,bottom] of [[3,212],[4,238],[9,366]]){
 if(gemBibleMatchProfile(n,BIBLE+"gen/99/18").bottom!==bottom)throw Error("Fit differs from successful screenshot");
}
if(gemBibleMatchProfile(15,BIBLE+"gen/99/18"))throw Error("Long verse accepted");
const allQuestions=gemBibleDemoQuestions(fullBank,allCal);
const shown=new Set(allQuestions.flatMap(q=>q.verses.map(v=>v.url)));
if(shown.size!==563)throw Error("Missing eligible bank references: "+shown.size);
if(allQuestions.some(q=>q.verses.length!==3||new Set(q.verses.map(v=>v.textGroup||v.url)).size!==3))throw Error("Invalid demo triple");
if(fullBank.some(v=>!v.lines&&shown.has(v.url)))throw Error("Unknown length silently cropped");
`,ctx);
assert(app.includes("!run.demo&&!run.review")&&app.includes("function nextGemBibleDemo("));
