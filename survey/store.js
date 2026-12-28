import {valid} from "./model.js?v=20261228111000";

export const pollId="features202612";
export const receipt=(F,db,uid)=>F.doc(db,"survey_totals",pollId,"receipts",uid);

// One atomic commit. The private receipt never contains the choices.
export function submitVote(F,db,uid,answers){
  if(!Array.isArray(answers)||answers.length!==2||!valid(answers[0],0)||!valid(answers[1],1))
    throw new Error("Invalid survey answers");
  const counts=ids=>Object.fromEntries(ids.map(id=>[id,F.increment(1)]));
  const only=ids=>F.increment(ids.length===1&&ids[0]==="read"?1:0);
  const [used,keep]=answers;
  const batch=F.writeBatch(db);
  batch.set(receipt(F,db,uid),{done:true});
  batch.set(F.doc(db,"survey_totals",pollId),{
    total:F.increment(1),used:counts(used),keep:counts(keep),
    onlyUsed:only(used),onlyKeep:only(keep)
  },{merge:true});
  return batch.commit();
}
