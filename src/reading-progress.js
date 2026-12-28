window.OgonekReadingProgress=(function(){
function create({getState,KEYS,DAYS,WD,PLAN_START,today,add,dayNo,isOffDay,part,dueBy,todayP,save,primaryBible=true,getMainPlan}){
const datesOf=k=>new Set(getState()[k].log.map(x=>x.d));
// Ministry plans use nt/ot storage too; distinguish them by their definition.
function isMinistry(id,p){return !!(p?.def?.ms||getState().myScheds?.[id]?.ms)}
function bibleLogs(){
  const logs=[];if(primaryBible)KEYS.forEach(k=>logs.push(getState()[k].log));
  Object.entries(getState().plans||{}).forEach(([id,p])=>{if(p&&!isMinistry(id,p))["nt","ot"].forEach(k=>{if(p[k])logs.push(p[k].log||[])})});
  // Conference reading is actual Scripture (Exodus and Psalms).
  logs.push(getState().conf?.log||[]);return logs;
}
function bibleReadDates(){return new Set(bibleLogs().flatMap(log=>log.map(x=>x.d)))}
function legacyBibleHistory(){
  const s=getState(),nonBible=new Set(),actual=bibleReadDates();
  if(!primaryBible)KEYS.forEach(k=>s[k].log.forEach(x=>nonBible.add(x.d)));
  Object.entries(s.plans||{}).forEach(([id,p])=>{if(p&&isMinistry(id,p))["nt","ot"].forEach(k=>(p[k]?.log||[]).forEach(x=>nonBible.add(x.d)))});
  // Untyped older history may contain deleted plans. Preserve past dates unless
  // known to be ministry-only; never light today's flame from history alone.
  return (s.hist||[]).filter(d=>d<today()&&(!nonBible.has(d)||actual.has(d)));
}
// завет «участвует» в дне, если в расписании на этот день есть его отрывок (в своём расписании может быть только один завет)
function keyHasPart(k,d){const i=planIdx(d);return i<0||!!part(k,Math.max(0,Math.min(i,DAYS-1))).book}
function activeKeys(){const t=today();return KEYS.filter(k=>datesOf(k).has(t)||keyHasPart(k,t))}
function bothSet(){const sets=KEYS.map(datesOf),all=new Set(sets.flatMap(x=>[...x]));return new Set([...all].filter(d=>KEYS.every((k,i)=>sets[i].has(d)||!keyHasPart(k,d))))}
/* Пропущенный день «закрывается» лишним прочитанным отрывком (сверх одного в день), но только в течение 7 дней
   и если подряд пропущено не больше 7 дней. Иначе серия начинается заново (рекорд сохраняется). */
const REPAIR_WIN=7,REPAIR_MAX=7;
function mainPlan(){try{return getMainPlan?.()||null}catch(e){return null}}
function advanceDays(plan,t){
  const advance=new Set();
  if(!plan)return advance;
  const marks={};
  for(const k of plan.keys){
    const tr=plan.progress[k]||{},read=new Set(tr.read||[]),m=new Map();
    for(const x of tr.log||[])if(read.has(x.p)&&x.d&&(!m.has(x.p)||x.d<m.get(x.p)))m.set(x.p,x.d);
    marks[k]=m;
  }
  for(let p=0;p<plan.length;p++){
    const d=plan.dates?.[p]||add(plan.start,p);if(d>t)break;
    const ks=plan.keys.filter(k=>plan.hasPart(k,p));
    if(ks.length&&ks.every(k=>marks[k].get(p)<=d))advance.add(d);
  }
  return advance;
}
function recovery(){
  const s=getState(),t=today(),advance=advanceDays(mainPlan(),t),paid=new Set(),counts=new Map();
  // One passage in each Testament is a regular day. Use the largest single log.
  for(const log of bibleLogs()){
    const daily=new Map();
    for(const {d} of log||[])if(d&&d<=t)daily.set(d,(daily.get(d)||0)+1);
    for(const [d,n] of daily)counts.set(d,Math.max(counts.get(d)||0,n));
  }
  const lit=new Set([...counts.keys(),...legacyBibleHistory()]);
  const covered=new Set([...advance,...(primaryBible?s.frzDays||[]:[])]);
  const first=[...lit].sort()[0];
  let pending=[],run=[];
  for(let d=first;d&&d<=t;d=add(d,1)){
    if(!lit.has(d)&&d<t&&!covered.has(d)&&!(primaryBible&&WD&&isOffDay(d))){
      run.push(d);
      if(run.length<=REPAIR_MAX)pending.push(d);
      else if(run.length===REPAIR_MAX+1)pending=pending.filter(x=>!run.includes(x));
    }else run=[];
    if(lit.has(d)){
      pending=pending.filter(x=>dayNo(d)-dayNo(x)<=REPAIR_WIN);
      for(let n=counts.get(d)||0;n>1&&pending.length;n--)paid.add(pending.pop());
    }
  }
  // Keep previously granted dates without spending the same extra readings twice.
  for(const d of s.repairLegacy||[])paid.add(d);
  for(const dates of Object.values(s.repairHistory||{}))if(Array.isArray(dates))for(const d of dates)paid.add(d);
  return {paid,advance};
}
function repaidDays(){return recovery().paid}

// Show partial progress across the original gap, including its already repaid tail.
function streakGap(){
  const s=withFrozen(anySet()),t=today();let cur=s.has(t)?t:add(t,-1),after=0;
  while(s.has(cur)){after++;cur=add(cur,-1)}
  const gap=[];while(!s.has(cur)&&gap.length<60){gap.push(cur);cur=add(cur,-1)}
  if(!gap.length||!s.has(cur))return null;
  let before=0;while(s.has(cur)){before++;cur=add(cur,-1)}
  gap.reverse();const due=add(gap[0],REPAIR_WIN),ok=gap.length<=REPAIR_MAX&&due>=t;
  const remaining=gap.length,paid=repaidDays();
  for(let d=add(gap[remaining-1],1);d<t&&paid.has(d);d=add(d,1)){gap.push(d);after--}
  return {gap,after,before,todayRead:s.has(t),ok,due,closed:gap.length-remaining,remaining}}
function withFrozen(set){const s=new Set(set);if(primaryBible)getState().frzDays.forEach(d=>s.add(d));try{if(getMainPlan){const r=recovery();r.paid.forEach(d=>s.add(d));r.advance.forEach(d=>s.add(d))}else repaidDays().forEach(d=>s.add(d))}catch(e){}
  if(primaryBible&&WD){let d=PLAN_START<today()?PLAN_START:today();const t=today();while(d<=t){if(isOffDay(d))s.add(d);d=add(d,1)}} // выходные дни расписания не прерывают серию
  return s}
function streakOf(set){let cur=today();if(!set.has(cur))cur=add(cur,-1);let n=0;while(set.has(cur)){n++;cur=add(cur,-1)}return n}
// серия дней растёт, если в день прочитан хотя бы один завет (горит хотя бы маленький огонёк)
function anySet(){return new Set([...bibleReadDates(),...legacyBibleHistory()])}
const streak=k=>streakOf(withFrozen(k?datesOf(k):anySet()));
/* заморозки = на сколько дней вы впереди плана (по обоим заветам).
   Пропущенный день сохраняет серию, если к концу этого дня оба завета были прочитаны по плану включительно. */
/* заморозки = на сколько дней вы впереди плана (по обоим заветам).
   Пропущенный день сохраняет серию, если к концу этого дня оба завета были прочитаны по плану включительно. */
const planIdx=d=>dueBy(d)-1;
function readBy(k,d){return getState()[k].log.filter(x=>x.d<=d).length}
function freezesNow(){if(!primaryBible)return 0;const t=today(),tp=Math.max(0,todayP());
  // сегодняшний отрывок считается «должным», только когда вы уже читали сегодня — так число не прыгает в течение дня
  return Math.max(0,Math.min(...KEYS.map(k=>getState()[k].log.length-Math.min(DAYS,tp+(datesOf(k).has(t)?1:0)))))}
function coveredDay(d){const due=Math.min(DAYS,planIdx(d)+1);return due>0&&KEYS.every(k=>readBy(k,d)>=due)}
function applyFreezes(){
  if(getMainPlan){const plan=mainPlan();if(!primaryBible||!plan?.primary)return 0;const s=getState(),actual=anySet(),old=new Set(s.frzDays||[]),r=recovery();const gap=[...r.advance].filter(d=>d<today()&&!old.has(d)&&!actual.has(d));if(gap.length){s.frzDays.push(...gap);save()}return gap.length}
  if(!primaryBible)return 0;
  const s=withFrozen(anySet());if(!s.size)return 0;
  const last=[...s].sort().pop(), y=add(today(),-1);
  if(last>=y)return 0;
  const gap=[];let d=add(last,1);while(d<=y){gap.push(d);d=add(d,1)}
  if(gap.every(coveredDay)){getState().frzDays.push(...gap);save();return gap.length}
  return 0;
}
function level(xp){let k=1;while(xp>=50*k*(k+1))k++;const lo=50*(k-1)*k,hi=50*k*(k+1);return {k,pct:(xp-lo)/(hi-lo)*100}}


return {bibleReadDates,datesOf,keyHasPart,activeKeys,bothSet,repaidDays,streakGap,withFrozen,streakOf,anySet,streak,planIdx,readBy,freezesNow,coveredDay,applyFreezes,level,REPAIR_WIN,REPAIR_MAX};
}
return {create};
})();
