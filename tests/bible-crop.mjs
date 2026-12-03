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
`,ctx);
assert(app.includes("const profile=(item||estimated)?"),"Unknown length must not auto-apply a one-line profile");
console.log("Bible crop geometry tests passed");
