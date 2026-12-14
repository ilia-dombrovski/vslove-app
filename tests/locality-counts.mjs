import assert from "node:assert/strict";
import {localityBands} from "../functions/locality-counts.js";
const rows=Array.from({length:10},(_,i)=>({uid:"m"+i,city:"moscow"}));
rows.push({uid:"m0",city:"moscow"},{uid:"s1",city:"spb"},{uid:"s2",city:"spb"},{uid:"x",city:"unknown"});
assert.deepEqual(localityBands(rows),[{id:"moscow",band:"10–19"}]);
assert.deepEqual(localityBands([...rows,{uid:"s3",city:"spb"}]),[{id:"moscow",band:"10–19"},{id:"spb",band:"3–9"}]);
assert.deepEqual(localityBands([]),[]);
console.log("PASS anonymous locality bands and minimum group size");
