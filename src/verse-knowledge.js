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
function round(verses,mastered=[],random=Math.random,{maxChars=520}={}){
  const pool=bank(verses),known=new Set(mastered);
  // Start with an unseen verse whenever possible. A long verse can always be
  // paired with short ones, including previously learned verses as needed.
  const source=[...shuffle(pool.filter(v=>!known.has(key(v))),random),...shuffle(pool.filter(v=>known.has(key(v))),random)].map(v=>({v,txt:v.text.trim().replace(/\s+/g," "),len:v.text.length}));
  if(source.length<SIZE)return [];
  const sorted=source.slice().sort((a,b)=>a.len-b.len),picked=[source[0]],texts=new Set([source[0].txt]);
  let total=source[0].len;
  const minFill=(n,extra)=>{
    let sum=0;const used=new Set(texts);if(extra)used.add(extra.txt);
    for(const item of sorted){if(n===0)break;if(used.has(item.txt))continue;used.add(item.txt);sum+=item.len;n--}
    return n===0?sum:Infinity;
  };
  // On the smallest screens even the shortest four partners may exceed the
  // requested budget. Keep the text intact instead of excluding a long verse.
  const budget=Math.max(maxChars,total+minFill(SIZE-1));
  while(picked.length<SIZE){
    const remaining=SIZE-picked.length-1;
    const feasible=item=>!texts.has(item.txt)&&total+item.len+minFill(remaining,item)<=budget;
    const short=item=>item.len<=90,long=item=>item.len>=145;
    const want=!picked.some(long)?long:!picked.some(short)?short:null;
    const next=(want&&source.find(item=>want(item)&&feasible(item)))||source.find(feasible);
    if(!next)return [];
    picked.push(next);texts.add(next.txt);total+=next.len;
  }
  return shuffle(picked.map(item=>item.v),random);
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
function wordProgress(verse,answer){
  // Ignore extra or incorrect words. Count only available occurrences of verse words.
  const words=s=>String(s||"").normalize("NFC").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[^\p{L}\p{N}]+/gu," ").trim().split(/\s+/).filter(Boolean);
  const counts=new Map();
  const verseWords=words(verse),required=Math.min(5,verseWords.length);
  verseWords.forEach(w=>counts.set(w,(counts.get(w)||0)+1));
  let correct=0;
  words(answer).forEach(w=>{
    const available=counts.get(w)||0;
    if(available>0){correct++;counts.set(w,available-1)}
  });
  return {correct:Math.min(correct,required),required,complete:required>0&&correct>=required};
}
function wordsMatch(verse,answer){return wordProgress(verse,answer).complete}
// Compare the book, chapter and verse separately to avoid collisions.
const bookAliasKey=s=>String(s||"").normalize("NFC").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/^(?:евангелие\s+)?(?:по|от)\s+/,"").replace(/[\s.]+/g,"");
const shortAliases={
  "Мф.":["Матфей","Матфея","Матфею","Матф","mf","mt","matthew"],
  "Мк.":["Марк","Марка","Марку","mk","mrk"],
  "Лк.":["Лука","Луки","Луке","lk"],
  "Ин.":["Иоанн","Иоанна","Иоанну","Ин","in","jn"],
  "Эф.":["Еф","Ефесянам","Ефесяне"],
  "Эсф.":["Есф","Есфирь"],"Эккл.":["Еккл","Екклезиаст"],
  "Пс.":["Псалом","Псалтирь"],"Притч.":["Прит","Притча"],
  "Руфь":["Руф"],"Иис. Н.":["Нав","Навин","Иисуса Навина"]
};
const latinLetters={"а":"a","б":"b","в":"v","г":"g","д":"d","е":"e","ж":"zh","з":"z","и":"i","й":"i","к":"k","л":"l","м":"m","н":"n","о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f","х":"h","ц":"ts","ч":"ch","ш":"sh","щ":"sch","ъ":"","ы":"y","ь":"","э":"e","ю":"yu","я":"ya"};
function referenceMatches(answer,verse,books=[]){
  const entered=String(answer||"").normalize("NFC").trim().match(/^(.+?)\s*(\d+)\s*[:.,;\s]+\s*(\d+)\s*\.?$/u);
  const target=String(verse?.cv||"").match(/^(\d+):(\d+)$/);
  if(!entered||!target||Number(entered[2])!==Number(target[1])||Number(entered[3])!==Number(target[2]))return false;
  const book=books.find(b=>b.a===verse.book);
  const alias=bookAliasKey(verse.book);
  const latin=Array.from(alias,c=>latinLetters[c]??c).join("");
  const names=[verse.book,book?.n,latin,...(shortAliases[verse.book]||[])].filter(Boolean).map(bookAliasKey);
  return names.includes(bookAliasKey(entered[1]));
}
return {SIZE,key,bank,round,grade,count,wordsMatch,wordProgress,referenceMatches};
})();
