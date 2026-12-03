import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app=readFileSync(new URL("../src/app.js",import.meta.url),"utf8");
const start=app.indexOf("function gemBibleCropBounds(");
const end=app.indexOf("function openGemBiblePreview(",start);
assert(start>=0&&end>start);
const ctx=vm.createContext({GEM_MATCH_BY_REF:new Map()});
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
if(!gemBibleQuizCrop({url,lines:2},custom))throw Error("Known-length crop rejected");
if(gemBibleVerifiedCrop({url,lines:2},custom))throw Error("Unverified crop marked verified");
const valid={items:{[key]:{lines:2,top:85,bottom:138,mask:{x:17,y:93,w:26,h:23,color:"#63583b"},verified:true}}};
if(gemBibleQuizCrop({url,lines:2},valid)?.url!==url)throw Error("Verified crop rejected");
valid.items[key].verified=false;
if(gemBibleVerifiedCrop({url,lines:2},valid))throw Error("Unverified item marked verified");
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
const allCal=gemBibleSeedCalibration(null);
for(const [path,lines,bottom] of [["gen/1/26",9,366],["gen/2/2",4,238],["gen/2/18",3,212]]){
 const crop=gemBibleQuizCrop({url:BIBLE+path,lines},allCal);
 if(!crop||crop.estimated||crop.top!==125||crop.bottom!==bottom||crop.mask.y+crop.mask.h>crop.bottom)throw Error("Owner screenshot preset invalid: "+path);
}
for(const [n,bottom] of [[3,212],[4,238],[9,366]]){
 if(gemBibleMatchProfile(n,BIBLE+"gen/99/18").bottom!==bottom)throw Error("Fit differs from successful screenshot");
}
if(gemBibleQuizCrop({url:BIBLE+"gen/99/18",lines:15},allCal))throw Error("Long verse accepted");
const unknown=gemBibleQuizCrop({url:BIBLE+"gen/99/18"},allCal);
if(!unknown?.unknownLength||unknown.bottom!==238)throw Error("Unknown length must use provisional four-line crop");
`,ctx);
assert(app.includes('iframe.setAttribute("inert","")')&&app.includes('gem-match-live-shield'));
const css=readFileSync(new URL("../styles/base.css",import.meta.url),"utf8");
assert(css.includes(".gem-match-live-shield{")&&css.includes("pointer-events:none!important"));
assert(!app.includes("Пробный тест · стихи с сайта")&&!app.includes("startGemBibleDemo"));
ctx.fullBank=data.window.OgonekImportantVerses.map((v,i)=>({...v,url:"https://bible.recoveryversion.ru/gen/99/"+(i+1)}));
vm.runInContext(`
const available=fullBank.filter(v=>gemBibleQuizCrop(v,allCal));
if(available.length!==1185)throw Error("Bank coverage changed: "+available.length);
if(available.filter(v=>gemBibleQuizCrop(v,allCal).unknownLength).length!==622)throw Error("Unknown lengths not marked");
if(gemBibleQuizCrop({url:BIBLE+"gen/2/2",lines:15},allCal))throw Error("Known long verse not excluded");
GEM_MATCH_BY_REF.set("Быт. 5:24",{lines:2});
if(!gemBibleQuizCrop({book:"Быт.",cv:"5:24",url:BIBLE+"gen/5/24"},allCal))throw Error("Saved reference cannot resolve metadata");
`,ctx);
assert(!app.includes("gemReplaceMatch(")&&!app.includes("заменить вопрос"));
assert(app.includes('function openGemBibleGallery()')&&!app.includes('pageSize=3'));
assert(app.includes('gemBibleLiveFrame(crop,key)')&&app.includes('gemBibleLiveFrame(crop,"Стих "+(row+1)'));
assert(app.includes('gemBibleResizeLiveFrame(live)')&&app.includes('vslove-bible-gallery-reviewed-v1'));
const galleryStart=app.indexOf("function gemBibleGalleryLowerBound("),galleryEnd=app.indexOf("function openGemBibleGallery()",galleryStart);
vm.runInContext(app.slice(galleryStart,galleryEnd),ctx);
vm.runInContext(`
if(gemBibleGalleryLowerBound(1185,i=>i>=600)!==600)throw Error("Gallery scroll binary search failed");
if(gemBibleGalleryLowerBound(1185,()=>false)!==1185)throw Error("Gallery end failed");
for(const [a,b,x,y] of [[0,5,0,8],[600,606,597,609],[1181,1185,1178,1185]]){
 const window=gemBibleGalleryWindow(1185,a,b);
 if(window[0]!==x||window[1]!==y)throw Error("Incorrect lazy frame window");
}
`,ctx);
assert(app.includes('vslove-bible-gallery-index-v2')&&app.includes('active.delete(i)'));
assert(css.includes('gem-bible-gallery-list{display:flex')&&css.includes('gem-bible-gallery-row{grid-template-rows:auto')&&css.includes('gem-bible-gallery-slot'));

const reportStart=app.indexOf("function gemBibleReviewReport("),reportEnd=app.indexOf("function openGemBibleGallery()",reportStart);
vm.runInContext(app.slice(reportStart,reportEnd),ctx);
vm.runInContext(`
const review=gemBibleReviewReport([{book:"Быт.",cv:"1:26",url:BIBLE+"gen/1/26"},{book:"Быт.",cv:"2:2",url:BIBLE+"gen/2/2"},{book:"Быт.",cv:"2:18",url:BIBLE+"gen/2/18"}],new Set(["Быт. 1:26","Быт. 2:2"]),new Set(["Быт. 2:2"]));
if(review.ok!==1||review.needsFix!==1||review.pending!==1||review.total!==3)throw Error("Review state export failed");
if(review.verses[1].status!=="needs_fix"||review.verses[2].status!=="pending")throw Error("Review status precedence failed");
`,ctx);
assert(app.includes("Сохранить проверку")&&app.includes("bible-review-results.json"));
assert(!app.includes("gem-bible-gallery-jump")&&app.includes("vslove-bible-gallery-fix-v1"));

vm.runInContext(`
for(const path of ["num/6/24","num/6/25","num/6/26","job/42/6"]){
 const crop=gemBibleQuizCrop({url:BIBLE+path},allCal);
 if(crop?.unknownLength||crop.bottom!==186)throw Error("Two-line screenshot correction missing: "+path);
}
for(const path of ["psa/2/7","psa/2/8","deut/6/5","deut/30/14"]){
 const crop=gemBibleQuizCrop({url:BIBLE+path},allCal);
 if(crop?.unknownLength||crop.bottom!==212)throw Error("Three-line screenshot correction missing: "+path);
}
`,ctx);

vm.runInContext(`
for(const path of ["psa/119/147","psa/119/148","ss/2/16","ss/4/12","ss/4/13"]){
 const crop=gemBibleQuizCrop({url:BIBLE+path},allCal);
 if(crop?.unknownLength||crop.bottom!==212)throw Error("Three-line screenshot correction missing: "+path);
}
`,ctx);
ctx.window={OgonekBibleMeasuredCrops:{"gen/99/1":{lines:4,top:90,bottom:203,mask:{x:18,y:98,w:14,h:23,color:"#63583b"}},"gen/99/2":{lines:15,excluded:true}}};
vm.runInContext(`
if(gemBibleQuizCrop({url:BIBLE+"gen/99/1"},allCal)?.top!==90)throw Error("Measured crop not applied");
if(gemBibleQuizCrop({url:BIBLE+"gen/99/2"},allCal))throw Error("Measured long verse accepted");
`,ctx);

ctx.window={OgonekBibleMeasuredCrops:{}};
vm.runInContext(`
for(const [path,lines,top,bottom] of [["ss/8/14",4,143,256],["psa/23/1",2,69,130]]){
 const crop=gemBibleQuizCrop({url:BIBLE+path,lines},allCal);
 if(!crop?.estimated||crop.top!==top||crop.bottom!==bottom||crop.mask.y!==top+8)throw Error("Estimated shifted crop missing: "+path);
}
`,ctx);
