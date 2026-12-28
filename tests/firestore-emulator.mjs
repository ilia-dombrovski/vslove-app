import assert from "node:assert/strict";
import {initializeTestEnvironment,assertSucceeds,assertFails} from "@firebase/rules-unit-testing";
import {doc,setDoc,getDoc,deleteDoc,serverTimestamp,onSnapshot,writeBatch,increment,getDocs,collection} from "firebase/firestore";
import {readFileSync} from "node:fs";
const env=await initializeTestEnvironment({projectId:"demo-v-slove",firestore:{rules:readFileSync("firestore.rules","utf8")}});
try {
 const day="2026-11-20";
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();
  await setDoc(doc(db,"profiles/a"),{friends:["b"],flameDay:day});
  await setDoc(doc(db,"profiles/b"),{friends:["a"]});
 });
 const a=env.authenticatedContext("a").firestore(), b=env.authenticatedContext("b").firestore(), c=env.authenticatedContext("c").firestore();
 const globe={name:"A",photo:"",b:0,refs:["Быт. 1"],plan:"Библия",streak:1,lit:day,seen:day,fc:1};
 await assertFails(setDoc(doc(b,"globe/a"),globe));
 await assertSucceeds(setDoc(doc(a,"globe/a"),globe));
 await assertSucceeds(getDoc(doc(b,"globe/a")));
 // City privacy: default and legacy records are private; only mutually confirmed friends can see saved cities.
 const cityA=doc(a,"globeLocalities/a"), cityB=doc(b,"globeLocalities/a");
 await assertSucceeds(setDoc(cityA,{city:"moscow"}));
 await assertSucceeds(getDoc(cityA));
 await assertFails(getDoc(cityB));
 await assertFails(setDoc(cityB,{city:"spb",show:true}));
 await assertSucceeds(setDoc(cityA,{city:"moscow",show:false}));
 await assertFails(getDoc(cityB));
 await assertFails(setDoc(cityA,{city:"unknown",show:true}));
 await assertSucceeds(setDoc(cityA,{city:"saki",show:false}));
 await assertSucceeds(setDoc(cityA,{city:"geo_12345",show:false}));
 await assertFails(getDoc(cityB));
 await assertFails(setDoc(cityA,{city:"geo_0",show:false}));
 await assertFails(setDoc(cityA,{city:"moscow",show:"true"}));
 await assertSucceeds(setDoc(cityA,{city:"moscow",show:true}));
 assert.equal((await assertSucceeds(getDoc(cityB))).data().city,"moscow");
 await assertFails(getDocs(collection(b,"globeLocalities")));
 await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),"globeLocalities/a")));
 await assertFails(getDoc(doc(c,"globeLocalities/a")));
 await assertFails(setDoc(cityA,{city:"moscow",show:true,extra:"x"}));
 await assertFails(setDoc(cityA,{city:"x".repeat(1000),show:true}));
 await assertSucceeds(setDoc(doc(a,"profiles/a"),{globeHide:true},{merge:true}));
 await assertSucceeds(getDoc(cityB)); // Profile locality is independent of globe visibility.
 await assertSucceeds(deleteDoc(doc(a,"globe/a")));
 assert.equal((await assertSucceeds(getDoc(cityB))).data().city,"moscow");
 await assertFails(setDoc(doc(a,"globe/a"),globe));
 await assertSucceeds(setDoc(doc(b,"profiles/b"),{friends:[]},{merge:true}));
 await assertFails(getDoc(cityB));
 await assertSucceeds(setDoc(doc(b,"profiles/b"),{friends:["a"]},{merge:true}));
 await assertSucceeds(setDoc(doc(a,"profiles/a"),{globeHide:false},{merge:true}));
 await assertSucceeds(setDoc(doc(a,"globe/a"),globe));
 await assertSucceeds(setDoc(cityA,{city:"moscow",show:false}));
 await assertFails(getDoc(cityB));
 await assertSucceeds(deleteDoc(cityA));
 // Live globe subscribers must receive changes from another signed-in account.
 const changed = new Promise((resolve,reject) => {
  let unsubscribe = () => {};
  const timer = setTimeout(() => { unsubscribe(); reject(new Error("Globe update was not delivered in real time")); }, 10000);
  unsubscribe = onSnapshot(doc(b,"globe/a"), reader => {
   if (reader.exists() && reader.data().lit === "2026-11-21") {
    clearTimeout(timer); unsubscribe(); resolve();
   }
  }, err => { clearTimeout(timer); unsubscribe(); reject(err); });
 });
 await assertSucceeds(setDoc(doc(a,"globe/a"),{...globe,lit:"2026-11-21",seen:"2026-11-21"}));
 await changed;
 // Restore the day used by the encouragement rules test.
 await assertSucceeds(setDoc(doc(a,"globe/a"),globe));
 // Private chapter, friend-visible chapter, and globe flame MUST change together.
 const triple=writeBatch(a);
 triple.set(doc(a,"users/a"),{v:3,ot:{read:[0,1],log:[{p:1,d:day}]}});
 // Old books:[["Быт.",date,1]] became nonempty when Genesis was
 // completed. Firestore rejects arrays containing arrays (invalid-argument).
 await assert.rejects(
   Promise.resolve().then(()=>setDoc(doc(a,"profiles/a"),
     {books:[["Быт.",day,1]]},{merge:true})),
   err=>err&&err.code==="invalid-argument");
 const finishedBooks=[{a:"Быт.",d:day,n:1}];
 triple.set(doc(a,"profiles/a"),{globeSchedule:{name:"Церковь",passages:[
   {ref:"Исх. 2:1–25",label:"Ветхий Завет",last:day}]},heroFlameDay:day,
   books:finishedBooks}, {merge:true});
 triple.set(doc(a,"globe/a"),{...globe,refs:["Ветхий Завет: Исх. 2:1–25"]});
 await assertSucceeds(triple.commit());
 const publicProfile=await assertSucceeds(getDoc(doc(b,"profiles/a")));
 const publicGlobe=await assertSucceeds(getDoc(doc(b,"globe/a")));
 const privateUser=await assertSucceeds(getDoc(doc(a,"users/a")));
 assert.equal(publicProfile.data().globeSchedule.passages[0].ref,"Исх. 2:1–25");
 assert.deepEqual(publicProfile.data().books,[{a:"Быт.",d:day,n:1}]);
 assert.equal(publicGlobe.data().refs[0],"Ветхий Завет: Исх. 2:1–25");
 assert.deepEqual(privateUser.data().ot.read,[0,1]);
 await assertFails(getDoc(doc(b,"users/a")));
 // A rejected batched write must not update even the authorized documents.
 const denied=writeBatch(b);
 denied.set(doc(b,"users/a"),{v:3,ot:{read:[999]}});
 denied.set(doc(b,"profiles/b"),{about:"should not be saved"}, {merge:true});
 await assertFails(denied.commit());
 const unaffected=await assertSucceeds(getDoc(doc(a,"profiles/b")));
 assert.equal(unaffected.data().about,undefined);
 const msg={from:"a",name:"A",photo:"",msg:0,day,at:serverTimestamp()};
 const path="cheers/b/inbox/a_"+day;
 await assertFails(setDoc(doc(c,path),msg));
 await assertSucceeds(setDoc(doc(a,path),msg));
 await assertFails(setDoc(doc(a,path),msg));
 await assertFails(getDoc(doc(c,path)));
 await assertSucceeds(getDoc(doc(b,path)));
 await assertSucceeds(deleteDoc(doc(b,path)));
 // A completed reader must not be sent a stale encouragement, even by an old client.
 await env.withSecurityRulesDisabled(async c=>{
  await setDoc(doc(c.firestore(),"profiles/b"),{friends:["a"],heroFlameDay:day});
 });
 await assertFails(setDoc(doc(a,path),msg));
 // The invitation kind is independent of this reading-presence check.
 await assertSucceeds(setDoc(doc(a,path+"_inv"),{...msg,kind:"invite"}));
 // Only signed-in clients may increment a single counter for the current UTC day.
 const utcDay=new Date().toISOString().slice(0,10), countPath="section_counts/"+utcDay;
 const open=(db,k)=>setDoc(doc(db,countPath),{[k]:increment(1)},{merge:true});
 await assertSucceeds(open(a,"home"));
 await assertSucceeds(open(b,"globe"));
 await assertSucceeds(open(a,"globe"));
 await assertSucceeds(open(b,"library"));
 await assertSucceeds(open(a,"path"));
 await assertSucceeds(open(b,"schedule"));
 await assertSucceeds(open(a,"friends"));
 await assertFails(setDoc(doc(a,countPath),{path:increment(2)},{merge:true}));
 await assertFails(setDoc(doc(a,countPath),{schedule:increment(1),friends:increment(1)},{merge:true}));
 await assertFails(open(env.unauthenticatedContext().firestore(),"home"));
 await assertSucceeds(getDoc(doc(a,countPath)));
 const anon=env.unauthenticatedContext().firestore();
 await assertSucceeds(getDocs(collection(anon,"section_counts")));
 const {recordUsage}=await import("../src/usage.js");
 const sdk=await import("firebase/firestore");
 const {submitVote,receipt,pollId}=await import("../survey/store.js");
 const poll="survey_totals/"+pollId;
 const vote=[["read","streak","stats","library","diamonds","cheer","groups","globe"],["read","groups","stats"]];
 await assertFails(submitVote(sdk,anon,"a",vote));
 await assertFails(submitVote(sdk,b,"a",vote));
 await assertFails(setDoc(receipt(sdk,a,"a"),{done:true}));
 const deferral=(db,id)=>doc(db,poll+"/deferrals/"+id);
 const postpone=(db,id)=>setDoc(deferral(db,id),{used:true});
 await assertFails(postpone(anon,"a"));
 await assertFails(postpone(b,"a"));
 await assertFails(setDoc(deferral(a,"a"),{used:true,answers:["read"]}));
 await assertSucceeds(postpone(a,"a"));
 await assertFails(postpone(a,"a"));
 await assertFails(deleteDoc(deferral(a,"a")));
 await assertFails(getDoc(deferral(b,"a")));
 await assertFails(getDoc(deferral(anon,"a")));
 await assertFails(getDocs(collection(a,poll+"/deferrals")));
 assert.deepEqual((await getDoc(deferral(a,"a"))).data(),{used:true});
 assert.equal((await getDoc(doc(anon,poll))).exists(),false);
 await assertSucceeds(submitVote(sdk,a,"a",vote));
 await assertFails(submitVote(sdk,a,"a",vote));
 await assertFails(getDoc(receipt(sdk,b,"a")));
 await assertFails(getDoc(receipt(sdk,anon,"a")));
 await assertFails(deleteDoc(receipt(sdk,a,"a")));
 await assertFails(getDocs(collection(a,poll+"/receipts")));
 assert.deepEqual((await getDoc(receipt(sdk,a,"a"))).data(),{done:true});
 await assertFails(setDoc(doc(b,poll),{total:increment(1)},{merge:true}));
 const inc=()=>increment(1);
 async function malformed(fields){
   const batch=writeBatch(b);
   batch.set(receipt(sdk,b,"b"),{done:true});
   batch.set(doc(b,poll),{total:inc(),used:{stats:inc()},keep:{groups:inc()},...fields},{merge:true});
   return batch.commit();
 }
 await assertFails(malformed({uid:"b"}));
 await assertFails(malformed({keep:{read:inc(),groups:inc(),stats:inc(),globe:inc()}}));
 await assertFails(malformed({used:{none:inc(),read:inc()}}));
 await assertFails(malformed({keep:{unknown:inc()}}));
 await assertFails(malformed({onlyUsed:inc()}));
 await assertFails(malformed({used:{read:increment(2)}}));
 await assertSucceeds(submitVote(sdk,b,"b",[["none"],["read"]]));
 await assertSucceeds(submitVote(sdk,c,"c",[["read"],["none"]]));
 await assertFails(postpone(b,"b"));
 const summary=(await assertSucceeds(getDoc(doc(anon,poll)))).data();
 assert.deepEqual(summary,{total:3,onlyUsed:1,onlyKeep:1,
   used:{read:2,streak:1,stats:1,library:1,diamonds:1,cheer:1,groups:1,globe:1,none:1},
   keep:{read:2,groups:1,stats:1,none:1}});
 console.log("PASS survey totals, validation, receipt privacy and duplicate prevention");
 const track=(db,id,key)=>recordUsage(sdk,db,id,utcDay,key);
 await assertSucceeds(track(a,"a","start"));
 await assertSucceeds(track(a,"a","start"));
 await assertSucceeds(track(b,"b","start"));
 await assertSucceeds(track(a,"a","pass"));
 const daily="usage_daily/"+utcDay;
 const totals=(await assertSucceeds(getDoc(doc(anon,daily)))).data();
 assert.deepEqual(totals,{last:"pass",active:2,start:{events:3,users:2},pass:{events:1,users:1}});
 await assertFails(getDoc(doc(anon,"usage_seen/a")));
 await assertFails(getDoc(doc(b,"usage_seen/a")));
 await assertFails(getDocs(collection(a,"usage_seen")));
 await assertFails(setDoc(doc(anon,daily),{last:"start"},{merge:true}));
 await assertFails(setDoc(doc(a,daily),{pass:{events:2,users:2}},{merge:true}));
 await assertFails(setDoc(doc(a,daily),{uid:"a",pass:{events:2}},{merge:true}));
 await assertFails(track(a,"a","unknown"));
 await assertFails(deleteDoc(doc(a,daily)));
 await assertFails(deleteDoc(doc(a,countPath)));
 await assertFails(setDoc(doc(a,countPath),{globe:increment(2)},{merge:true}));
 await assertFails(setDoc(doc(a,countPath),{home:increment(1),library:increment(1)},{merge:true}));
 await assertFails(setDoc(doc(a,countPath),{uid:"a"},{merge:true}));
 await assertFails(setDoc(doc(a,"section_counts/2000-01-01"),{home:1}));
 await env.withSecurityRulesDisabled(async ctx=>{
   const snap=await getDoc(doc(ctx.firestore(),countPath));
   assert.deepEqual(snap.data(),{home:1,globe:2,library:1,path:1,schedule:1,friends:1});
 });
 console.log("PASS public aggregate counters and private daily markers");
 await assertSucceeds(setDoc(doc(a,"profiles/a"),{friends:["b"],privacy:{audience:"friends"}},{merge:true}));
 await assertSucceeds(getDoc(doc(b,"profiles/a")));
 await assertFails(getDoc(doc(c,"profiles/a")));
 const hide=writeBatch(a);
 hide.set(doc(a,"profiles/a"),{privacy:{audience:"private"}},{merge:true});
 hide.set(doc(a,"privacyVersion/a"),{v:1});
 hide.delete(doc(a,"globe/a"));
 await assertSucceeds(hide.commit());
 await assertSucceeds(getDoc(doc(a,"profiles/a")));
 await assertFails(getDoc(doc(b,"profiles/a")));
 await assertFails(getDoc(doc(b,"cards/a")));
 await assertFails(setDoc(doc(a,"globe/a"),globe));
 await assertFails(setDoc(doc(c,"profiles/a"),{followers:["c"]},{merge:true}));
 // Friends-of-friends request works even if the target shares profile details only with friends.
 const sender=env.authenticatedContext("sender").firestore(), target=env.authenticatedContext("target").firestore();
 await assertSucceeds(setDoc(doc(sender,"profiles/sender"),{friends:[],following:[],followers:[]}));
 await assertSucceeds(setDoc(doc(target,"profiles/target"),{friends:[],following:[],followers:[],privacy:{audience:"friends"}}));
 await assertFails(getDoc(doc(sender,"profiles/target")));
 const request=writeBatch(sender);
 request.update(doc(sender,"profiles/target"),{followers:["sender"]});
 request.update(doc(sender,"profiles/sender"),{following:["target"]});
 await assertSucceeds(request.commit());
 assert.deepEqual((await getDoc(doc(target,"profiles/target"))).data().followers,["sender"]);
 const accept=writeBatch(target);
 accept.update(doc(target,"profiles/target"),{friends:["sender"],following:["sender"]});
 accept.update(doc(target,"profiles/sender"),{friends:["target"]});
 await assertSucceeds(accept.commit());
 await assertSucceeds(getDoc(doc(sender,"profiles/target")));
 // Private sender is rejected atomically; neither half of the request remains.
 await assertSucceeds(setDoc(doc(sender,"profiles/sender"),{privacy:{audience:"private"}},{merge:true}));
 const deniedFriendRequest=writeBatch(sender);
 deniedFriendRequest.update(doc(sender,"profiles/b"),{followers:["sender"]});
 deniedFriendRequest.update(doc(sender,"profiles/sender"),{following:["target","b"]});
 await assertFails(deniedFriendRequest.commit());
 assert.deepEqual((await getDoc(doc(sender,"profiles/sender"))).data().following,["target"]);
 console.log("PASS Firestore emulator: ownership, globe sync, encouragement, invitation and inbox access");
} finally {await env.cleanup()}
