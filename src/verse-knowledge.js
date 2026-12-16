// Independent verse matching practice. Rewards are unique verse references, not repeatable points.
window.OgonekVerseKnowledge=(function(){
const SIZE=5, key=v=>v.book+" "+v.cv;
function bank(verses){
  const seen=new Set();
  return verses.filter(v=>{
    if(!v||!v.book||!v.cv||typeof v.text!=="string"||!v.text.trim()||seen.has(key(v)))return false;
    seen.add(key(v));return true;
  });
}
function shuffle(items,random=Math.random){
  const out=items.slice();
  for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
  return out;
}
function round(verses,mastered=[],random=Math.random){
  const pool=bank(verses),known=new Set(mastered);
  // New verses first; after the full bank has been mastered, keep practicing.
  const source=[...shuffle(pool.filter(v=>!known.has(key(v))),random),...shuffle(pool.filter(v=>known.has(key(v))),random)];
  const picked=[],texts=new Set();
  for(const v of source){
    const t=v.text.trim().replace(/\s+/g," ");
    if(texts.has(t))continue;
    texts.add(t);picked.push(v);
    if(picked.length===SIZE)return shuffle(picked,random);
  }
  return [];
}
function grade(verses,pairs,mastered=[]){
  const ids=verses.map((_,i)=>i),selected=Object.values(pairs);
  if(verses.length!==SIZE||Object.keys(pairs).length!==SIZE||!ids.every(i=>selected.includes(i)))return null;
  const known=new Set(mastered),correct=ids.filter(i=>pairs[i]===i);
  let gain=0;
  for(const i of correct){const k=key(verses[i]);if(!known.has(k)){known.add(k);gain++}}
  return {right:correct.length,gain,mastered:[...known]};
}
function count(verses,mastered=[]){
  const known=new Set(mastered);
  return bank(verses).filter(v=>known.has(key(v))).length;
}
return {SIZE,key,bank,round,grade,count};
})();
