(function(){
const {PLAN_SPB,BOOKS,BOOK,STORE_KEY,SECTIONS,SECCOL,ALLSEC,OTSEC,NTSEC,TEMPLATES,SPB_START,SPB_NAME,sd,refOfSpan,splitBooks,chapParts,dayParts,readingDates,countDates,buildSched}=window.OgonekBibleSchedule;
const {iconSvg,uiIconSvg}=window.OgonekIcons;
const icoEl=k=>{const s=el("span","ico");s.innerHTML=iconSvg(k);return s};
const uiIco=k=>{const s=el("span","ui-ico");s.innerHTML=uiIconSvg(k);return s};
// Старые планы хранят произвольный emb. Для показа достаточно вида книги.
function scheduleBookKind(def){
  if(!def?.ms)return "bible";
  return msBook(def.ms)?.k==="ls"?"life-study":"ministry";
}
function scheduleEmblem(id,def){
  if(isGroupSchedule(id))return "flame";
  if(id==="conf")return "peak";
  return scheduleBookKind(def);
}
function finishedEmblem(f){
  // В профиле друга передаётся только ключ значка, без определения плана.
  if(!f.id&&!f.def)return iconSvg(f.e)?f.e:"bible";
  return scheduleEmblem(f.id,f.def||xDef(f.id));
}
const {iso,parse,add,today,dayNo,plural,daysWord}=window.OgonekDates;
const {fixAbbr}=window.OgonekStateSchema;
const SCHED=(()=>{let s=null;try{s=fixAbbr(JSON.parse(localStorage.getItem(STORE_KEY)))}catch(e){}
  try{return buildSched(s&&s.schedDef)}catch(e){console.warn(e);return buildSched({id:"spb"})}})();

/* Вопросы по тексту: день плана церкви → {nt:[вопрос, верный, неверный, неверный], ot:[...]}; в своих расписаниях их нет */
const QUIZ=SCHED.spb&&window.QUIZ_D||{}; // данные вопросов — в data.js
const QUIZ2=SCHED.spb&&window.QUIZ2_D||{};
var QCH=window.QCH||{}; // «В какой главе…» — в data.js
const XP_QUIZ=5;
const PLAN=SCHED.plan;
const DAYS=PLAN.length;
const FULL=Object.fromEntries(BOOKS.map(b=>[b.a,b.n]));
/* Адреса глав на bible.recoveryversion.ru: https://bible.recoveryversion.ru/<код>/<глава>.
   «gen» и «matt» подтверждены; остальные — по сокращениям Восстановительного перевода, поправьте здесь, если какой-то не открывается. */
const SLUG=Object.fromEntries(BOOKS.map(b=>[b.a,b.u]));
const BIBLE="https://bible.recoveryversion.ru/";
const {verseChips,normVerse,verseUrl,verseNb}=window.OgonekBibleVerses.create(SLUG,BIBLE);
const WEEKDAYS=["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
const T={nt:{label:SCHED.labels.nt,short:SCHED.short.nt,bi:0,ri:1},ot:{label:SCHED.labels.ot,short:SCHED.short.ot,bi:2,ri:3}};
const KEYS=SCHED.keys;
const XP_PART=10, XP_BOTH=10, XP_ANSWER=15;
function rowPassage(d,k){
  const bi=k==="nt"?0:2, segments=dayParts(d,k).map(([book,ref])=>({book,ref}));
  const x={book:d?.[bi]||"",ref:d?.[bi+1]||""};
  if(k==="nt"&&d?.[4]){x.url=d[4];x.title=d[5]}
  if(segments.length>1)x.segments=segments;
  return x;
}
function part(k,p){return rowPassage(PLAN[Math.min(p,DAYS-1)],k)}
function passageSegments(x){return x.segments||[x]}
function refStr(x){return passageSegments(x).filter(y=>y.book&&y.ref).map(y=>y.book+" "+y.ref).join("; ")}
function passageRefs(x){return passageSegments(x).filter(y=>y.book&&y.ref).map(y=>el("a","reading-segment-link",refStr(y))).map((a,i)=>{a.href=chapterUrl(passageSegments(x)[i]);a.target="_blank";a.rel="noopener";return a})}
function readingLeaf(x,cls){const a=el(x.segments?"div":"a",cls);if(!x.segments){a.href=chapterUrl(x);a.target="_blank";a.rel="noopener"}else a.classList.add("reading-multi-leaf");return a}
function passageDate(date){
  const now=today();
  return date===now?"Сегодня":date===add(now,1)?"Завтра":date===add(now,-1)?"Вчера":ruFmt(date,1);
}
function passageArrow(){
  const icon=sv("svg",{viewBox:"0 0 24 24",class:"passage-arrow","aria-hidden":"true",fill:"none",stroke:"currentColor","stroke-width":2.4,"stroke-linecap":"round","stroke-linejoin":"round"});
  icon.append(sv("path",{d:"M5 19 19 5M6 5h13v13"}));
  return icon;
}
function leafRefs(item,read){
  return passageSegments(item).map(x=>{
    const ref=item.segments?readingLeaf(x,"reading-segment-link"):el("span","name");
    const gospel={"Мф.":"Матфея","Мк.":"Марка","Лк.":"Луки","Ин.":"Иоанна"};
    const full=gospel[x.book]||FULL[x.book]||x.book;
    const book=el("span","passage-book",full.length>10?x.book:full);
    if(!read)book.append(passageArrow());
    ref.append(book," ",el("span","passage-range",x.ref.replaceAll("—","–")));
    return ref;
  });
}
function chapterUrl(x){ // открывает с первого стиха отрывка: /matt/1/3
  if(x.url)return x.url; // книга служения — страница на ministrybooks.online
  const m=/^(\d+)(?::(\d+))?/.exec(x.ref)||[], ch=m[1]||1, v=m[2]||1;
  return SLUG[x.book]?BIBLE+SLUG[x.book]+"/"+ch+"/"+v:BIBLE;
}
const PLAN_START=SCHED.start;
// дни чтения: каждый день или только выбранные дни недели
const WD=SCHED.wd, SDATES=SCHED.dates;
const planDate=p=>!WD?sd.add(PLAN_START,p):p<SDATES.length?SDATES[Math.max(0,p)]:sd.add(SDATES[SDATES.length-1],Math.ceil((p-SDATES.length+1)*7/WD.filter(Boolean).length));
function datesBefore(d){if(!WD)return Math.round((sd.parse(d)-sd.parse(PLAN_START))/864e5);let lo=0,hi=SDATES.length;while(lo<hi){const m=(lo+hi)>>1;if(SDATES[m]<d)lo=m+1;else hi=m}return d>SDATES[SDATES.length-1]?SDATES.length+Math.floor(Math.round((sd.parse(d)-sd.parse(SDATES[SDATES.length-1]))/864e5-1)*WD.filter(Boolean).length/7):lo}
const todayP=()=>datesBefore(iso(new Date()));
// сколько отрывков должно быть прочитано к концу дня d
const dueBy=d=>Math.max(0,Math.min(DAYS,datesBefore(sd.add(d,1))));
const isOffDay=d=>!!WD&&!WD[sd.dow(d)];
function shortDay(p){return ruFmt(planDate(p),1)}
function dayLabel(p){return ruFmt(planDate(p),2)}
function startDay(k,book){return PLAN.findIndex(d=>d[T[k].bi]===book)}
const BOOKSTARTS=[];KEYS.forEach(k=>PLAN.forEach((d,i)=>{if(!i||PLAN[i-1][T[k].bi]!==d[T[k].bi])BOOKSTARTS.push({i,k,book:d[T[k].bi]})}));

const QUESTIONS=["Что в сегодняшнем чтении больше всего коснулось вас?","Что этот отрывок открывает о Боге?","Какой стих вы хотели бы запомнить сегодня? Почему?","Есть ли здесь обещание, которое можно взять для себя?","Что вы узнали о человеке и его отношениях с Богом?","За что из прочитанного можно поблагодарить Господа?","Какой вопрос возник у вас при чтении?","Есть ли в отрывке пример, которому стоит последовать?","Как прочитанное связано с вашим сегодняшним днём?","Как связаны сегодняшние отрывки из Нового и Ветхого Завета?","О чём вы хотите помолиться после этого чтения?","Что в тексте показывает Христа?","Чему этот отрывок учит о жизни церкви?","Какую одну мысль вы расскажете сегодня другому человеку?"];

/* ---------- dates ---------- */

/* ---------- state ---------- */
const KEY=STORE_KEY;
const {fresh,migrate}=window.OgonekStateSchema.create(KEYS);
function score(s){s=migrate(s);return confScore(s)+s.nt.read.length+s.ot.read.length+Object.values(s.plans||{}).reduce((a,x)=>a+((x.nt&&x.nt.read)||[]).length+((x.ot&&x.ot.read)||[]).length,0)+Object.keys(s.answers).length+Object.keys(s.quiz||{}).length+((s.gems&&s.gems.used)||[]).length}
const readSet=k=>new Set(state[k].read);
function nextP(k){const r=readSet(k);let p=0;while(p<DAYS&&(r.has(p)||(SCHED.def.layout==="balanced-v2"&&!part(k,p).book)))p++;return p}
let state=fresh();
try{state=migrate(JSON.parse(localStorage.getItem(KEY)||"null"))}catch(e){}
let remoteSave=null;
let localReadingReady=false;
function saveLocalState(pending=false){
  try{
    localStorage.setItem(KEY,JSON.stringify(state));
    // A returning reader can save before the cloud save handler is installed.
    if(pending||(localReadingReady&&!remoteSave)){
      const owner=localStorage.getItem("ogonek-owner");
      if(owner)localStorage.setItem("ogonek-reading-pending-"+owner,"1");
    }
  }catch(e){}
}
function save(){
  saveLocalState();
  const p=remoteSave?remoteSave(JSON.parse(JSON.stringify(state))):null;
  if(window.Ogonek&&window.Ogonek.onSave)try{window.Ogonek.onSave()}catch(e){}
  if(window.ogGroupRender)try{window.ogGroupRender()}catch(e){}
  return p;
}

const {bibleReadDates,datesOf,keyHasPart,activeKeys,bothSet,repaidDays,streakGap,withFrozen,streakOf,anySet,streak,planIdx,readBy,freezesNow,coveredDay,applyFreezes,level,REPAIR_WIN,REPAIR_MAX}=window.OgonekReadingProgress.create({getState:()=>state,KEYS,DAYS,WD,PLAN_START,today,add,dayNo,isOffDay,part,dueBy,todayP,save,primaryBible:!SCHED.ms,getMainPlan:mainRecoveryPlan});

/* (awards are defined after the reaction helpers below) */

/* ---------- render ---------- */
const $=id=>document.getElementById(id);
const {FLAME,reduceMotion,reduceReadingMotion,vibrate,burst,ignite,readingSparkSource,flyReadingSparks,cancelReadingSparks}=window.OgonekProgressVisual;
const {fireSound}=window.OgonekSounds;
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}

// Follow the system until a theme is explicitly chosen on this device.
const systemDark=matchMedia("(prefers-color-scheme: dark)");
function syncTheme(){
  const dark=(document.documentElement.dataset.theme|| (systemDark.matches?"dark":"light"))==="dark";
  $("guestTheme").setAttribute("aria-pressed",String(dark));
  $("guestTheme").title=dark?"Включить светлую тему":"Включить тёмную тему";
  if(!document.documentElement.classList.contains("auth-starting")){
    document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).backgroundColor;
  }
  document.querySelector(".theme-menu")?.setAttribute("aria-checked",String(dark));
}
$("guestTheme").onclick=()=>{
  const theme=$("guestTheme").getAttribute("aria-pressed")==="true"?"light":"dark";
  document.documentElement.dataset.theme=theme;
  try{localStorage.setItem("vslove-theme",theme)}catch(e){}
  syncTheme();
};
systemDark.addEventListener("change",syncTheme);
syncTheme();

// Remember which column was tapped before rendering the new pair.
const readingPageTurns=new Map();
function readingPageState(next,total,todays){
  const finished=next>=total;
  const last=todays.length?todays[todays.length-1].p:null;
  return {finished,last,doneToday:last!==null,shown:finished?(last??Math.max(0,total-1)):next};
}
function skipReadingPageTurn(){
  return reduceReadingMotion() ||
    (!!window.VSloveReaderMode?.isClassic() &&
     (document.body.dataset.page!=="home" || matchMedia("(prefers-reduced-motion: reduce)").matches));
}
function snapshotReadingPage(id,k,from,reverse){
  if(skipReadingPageTurn())return;
  const key=id+"|"+k;
  const old=[...document.querySelectorAll(".reading-book-page")].find(p=>p.dataset.readingKey===key);
  if(!old||(!reverse&&Number(old.dataset.shown)!==from))return;
  const outgoing=!reverse
    ?[old.querySelector(".passage-tile"),old.querySelector(".passage-done")].filter(Boolean):[];
  readingPageTurns.set(key,{outgoing,reverse});
}
function markReadingPageTurn(id,k,from){snapshotReadingPage(id,k,from,false)}
function markReadingPageReverse(id,k){snapshotReadingPage(id,k,null,true)}
function readingPage(id,k,view){
  const page=el("div","reading-book-page");
  page.dataset.readingKey=id+"|"+k;page.dataset.shown=String(view.shown);
  const def=id===SCHED.id?SCHED.def:xDef(id);
  page.dataset.bookKind=scheduleBookKind(def);
  return page;
}
function readingCheck(){
  const icon=sv("svg",{viewBox:"0 0 24 24",class:"reading-check","aria-hidden":"true",fill:"none",stroke:"currentColor","stroke-width":2.5,"stroke-linecap":"round","stroke-linejoin":"round"});
  icon.append(sv("path",{d:"M4 13l5 5L20 6"}));
  return icon;
}
function mountReadingActions(page,view,btn,previousRef,onUndo){
  const marks=el("div","scroll-mark-actions paired-actions");
  if(previousRef){
    const done=el("div","passage-done");
    done.classList.toggle("read-earlier",!view.doneToday);
    done.append(readingCheck(),"Прочитано");
    marks.append(done);
    if(view.doneToday){
      const undo=el("button","undolink reading-undo-btn");
      undo.type="button";
      undo.title="Отменить последнюю отметку";
      undo.setAttribute("aria-label",undo.title+": "+previousRef);
      const icon=sv("svg",{viewBox:"0 0 24 24","aria-hidden":"true",fill:"none",stroke:"currentColor","stroke-width":2.1,"stroke-linecap":"round","stroke-linejoin":"round"});
      icon.append(sv("path",{d:"M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v2"}));
      undo.append(icon);
      undo.addEventListener("click",onUndo);
      page.append(undo);
    }
  }
  if(!view.finished)marks.append(btn);
  page.append(marks);
}

// Keep undo tied to the last tap even when reading out of order.
function previousReading(view,st,next,passage){
  if(view.doneToday)return view.last;
  const read=new Set(st.read);
  for(let p=next-1;p>=0;p--)if(read.has(p)&&passage(p).book)return p;
  return null;
}

function readingMapKey(id,k){return id+"|"+k}
function readingScheduleIcon(id,def){
  const icon=icoEl(scheduleEmblem(id,def));icon.classList.add("reading-schedule-icon");icon.setAttribute("aria-hidden","true");return icon;
}
function readingScheduleTitle(id,name,def){
  const h=el("h2","reading-schedule-title");h.append(readingScheduleIcon(id,def),el("span",null,name));return h;
}

// Count actual scheduled passages. Reading ahead never cancels an earlier gap.
function readingPosition(S,st,primary,passage){
  const cut=primary?todayP():xCut(S.id,S),read=new Set(st.read),skip=new Set(st.skip||[]);
  const current=primary?cut:dayNo(today())-dayNo(S.start);
  const dueToday=!primary||!isOffDay(today());
  // Меню объединяет задания одной главы или сообщения, счётчик на карточке — тоже.
  const lateUnits=S.ms?new Set():null;
  let late=0,ahead=0;
  for(let p=0;p<Math.min(cut,S.plan.length);p++){
    if(read.has(p)||skip.has(p)||!passage(p).book)continue;
    if(lateUnits)lateUnits.add(S.plan[p][6]||p);else late++;
  }
  if(lateUnits)late=lateUnits.size;
  for(const p of read)if(p>=current+Number(dueToday)&&p<S.plan.length&&!skip.has(p)&&passage(p).book)ahead++;
  const covered=dueToday&&read.has(current)&&current>=0&&current<S.plan.length;
  return {late,ahead,covered:covered?current:null};
}
function readingStatus(key,position,view,label){
  const {late,ahead,covered}=position;
  const space=window.VSloveReaderMode?.isClassic()?" · ":" ";
  const [text,status]=view.finished?["Завершено","done"]:
    late?["Догнать"+space+late,"behind"]:
    ahead?["Заранее"+space+ahead,"ahead"]:
    covered!==null?["По плану","done"]:["Сегодня","today"];
  const button=xmapBtn(key,text,label);
  button.classList.add("scroll-status",status);
  return button;
}
const STRONG_PULSE_MARKS=10;
function markButtonUses(){
  if(state.markButtonUses>=STRONG_PULSE_MARKS)return STRONG_PULSE_MARKS;
  // Use existing reading logs, since "read" also includes automatically filled blank days.
  const logged=plan=>(plan.nt?.log?.length||0)+(plan.ot?.log?.length||0);
  const marks=Object.values(state.plans||{}).reduce((n,plan)=>n+logged(plan),logged(state));
  return Math.max(state.markButtonUses||0,marks);
}
function renderReadingSchedule(grid,S,primary){
  const id=S.id,paired=S.keys.length===2,keys=paired?["nt","ot"]:S.keys;
  const mapKey=readingMapKey(id,paired?"both":keys[0]),open=xmapOpen.has(mapKey);
  grid.classList.add("home-plan");grid.dataset.mapKey=mapKey;
  const head=el("header","thead reading-testament-head");
  const name=primary?S.name:xName(id),def=S.def||xDef(id);
  head.append(readingScheduleTitle(id,name,def));
  grid.append(head);
  if(open)head.append(xmapBtn(mapKey,"Вернуться к чтению",name));
  for(const k of keys){
    if(open)break;
    const label=primary?T[k].label:S.labels[k];
    const st=primary?state[k]:xSt(id)[k],np=primary?nextP(k):xNext(id,k);
    const todays=st.log.filter(e=>e.d===today()),view=readingPageState(np,S.plan.length,todays);
    const passage=p=>primary?part(k,p):part2(S,k,p);
    const free=S.ms&&def.by==="free";
    const position=free?null:readingPosition(S,st,primary,passage);
    const card=el("div","tcard reading-testament-card");
    card.setAttribute("role","group");card.setAttribute("aria-label",label);card.classList.add(k==="ot"?"reading-ot-card":"reading-nt-card");grid.append(card);
    const page=readingPage(id,k,view),key=page.dataset.readingKey;
    const status=free?xmapBtn(mapKey,view.finished?"Завершено":"Свободно",name):readingStatus(mapKey,position,view,paired?label:name);
    if(free)status.classList.add("scroll-status","free");
    if(paired){
      const row=el("div","passage-heading");
      row.append(el("h3",null,label),status);card.append(row);
    }else head.append(status);
    card.append(page);
    const scheduledDate=p=>primary?planDate(p):add(S.start,p);
    const x=passage(view.shown);
    const btn=el("button","tbtn",readLabel());btn.type="button";
    if(!view.finished){
      if(!free&&scheduledDate(view.shown)<=today()){
        btn.classList.add("reading-due");
        if(markButtonUses()>=STRONG_PULSE_MARKS)btn.classList.add("reading-soft");
      }
      btn.setAttribute("aria-label",readLabel()+" — "+refStr(x));
      markOnTap(btn,"Нажмите ещё раз",()=>{
        // Count the confirmation before the undo snapshot. Undoing reading keeps the hint quiet.
        state.markButtonUses=Math.min(STRONG_PULSE_MARKS,markButtonUses()+1);
        if(primary)complete(k,np,btn);else xMark(id,k,np,btn);
        const updated=[...document.querySelectorAll(".reading-book-page")].find(p=>p.dataset.readingKey===key);
        const marked=updated?.querySelector(".passage-done");
        if(marked)window.OgonekProgressVisual.animateMark(marked);
      });
    }
    page.classList.add("scroll-page");
    const previous=previousReading(view,st,np,passage);
    const tile=(p,active)=>{
      const item=passage(p),box=el("div","passage-tile"+(active?" current":""));
      const read=st.read.includes(p);
      box.classList.toggle("is-read",read);
      const date=free?"":passageDate(scheduledDate(p));
      const content=el("div",active?"scroll-ink":"passage-preview");
      const pages=S.ms?ministryPages(item.ref):[];
      if(pages.length){
        content.append(ministryCard(S,k,p,item,date,pages,st,primary));
      }else{
        const link=readingLeaf(item,active?"tlink scroll-ref":"passage-ref");
        link.append(...leafRefs(item,read),el("span","passage-date",date));
        content.append(link);
      }
      box.append(content);
      return box;
    };
    const paper=view.finished?el("div","passage-tile current boundary end","План завершён"):tile(view.shown,true);
    const left=previous===null?el("div","passage-tile boundary","Начало плана"):tile(previous,false);
    page.append(left,paper);
    if(previous!==null){
      left.classList.toggle("read-earlier",!view.doneToday);
      page.classList.add("has-previous");
      btn.classList.add("nextmark");
    }
    mountReadingActions(page,view,btn,previous===null?"":refStr(passage(previous)),()=>primary?undoMark(k,view.last):xUndo(id,k));
    const snap=readingPageTurns.get(key);readingPageTurns.delete(key);
    if(!snap||skipReadingPageTurn())continue;
    page.classList.add("reading-page-turn");
    if(snap.reverse)page.classList.add("reading-page-reverse");
    else if(snap.outgoing.length){
      page.classList.add("reading-from-right");
      // Reuse the detached left column until the incoming pair covers it.
      for(const node of snap.outgoing){
        node.inert=true;node.setAttribute("aria-hidden","true");node.classList.add("reading-outgoing");
        (node.matches(".passage-done")?page.querySelector(".scroll-mark-actions"):page).append(node);
      }
    }
    btn.setAttribute("aria-disabled","true");
    const finish=()=>{
      snap.outgoing.forEach(node=>node.remove());
      page.classList.remove("reading-page-turn","reading-page-reverse","reading-from-right");
      btn.removeAttribute("aria-disabled");
    };
    paper.addEventListener("animationend",e=>{if(e.target===paper)finish()});
    setTimeout(finish,1500);
  }
  if(open){
    const map=S.ms&&!primary?xmapEl(id,keys[0]):churchMapEl(paired?["ot","nt"]:keys,primary?undefined:id);
    if(map){map.classList.add("scroll-map");grid.append(map)}
  }
}
function render(){
  try{noteFinished()}catch(e){console.warn(e)}
  const t=today(), st=streak(), both=bothSet().has(t), lv=level(state.xp);
  $("streak").textContent=st; $("streakWord").textContent=plural(st,"день подряд","дня подряд","дней подряд");
  renderMainFlame();
  // Render the recovery state on the first paint too, before any reading action.
  try{renderRepair()}catch(e){console.warn(e)}

  $("howReadLabel").textContent=readLabel();
  const tg=$("testaments");rememberReadingMapScroll(tg);tg.textContent="";
  renderReadingSchedule(tg,SCHED,true);positionReadingMaps(tg);

  $("planNow").textContent=SCHED.name;
  $("quizCard").hidden=!SCHED.spb;
  renderSchedule();
  renderPath();
  renderGems();
  renderQuiz();

  // calendar: 5 weeks ending this week (Mon first)
  const cal=$("cal");cal.textContent="";
  ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].forEach(w=>cal.append(el("div","wd",w)));
  const now=parse(t), dow=(now.getDay()+6)%7, startD=add(t,-dow-28), bs=SCHED.ms?new Set():bothSet(), any=anySet(), frz=new Set(SCHED.ms?[]:state.frzDays);
  for(let i=0;i<35;i++){
    const d=add(startD,i),e=el("div","cell",parse(d).getDate());
    if(bs.has(d))e.classList.add("done");else if(any.has(d))e.classList.add("half");else if(frz.has(d))e.classList.add("frozen");
    if(d===t)e.classList.add("today"); if(d>t)e.classList.add("future");
    e.title=d; cal.append(e);
  }
  $("calMonth").textContent=now.toLocaleDateString("ru-RU",{month:"long",year:"numeric"});

  {const n=shelfVisibleCount();const icon=icoEl("lib");icon.setAttribute("aria-hidden","true");
    $("booksOpen").replaceChildren(icon,"Моя библиотека · Библия "+n+" из 66");
    let ls=0,mo=0;try{const m=msShelf();ls=m.filter(o=>o.B.k==="ls").length;mo=m.length-ls}catch(e){}
    $("libSub").textContent="Жизнеизучение: начато "+ls+" · книги служения: "+mo;const lb=$("libBarI");if(lb)lb.style.width=Math.max(n?3:0,Math.round(n/66*100))+"%";const lnn=$("libBarN");if(lnn)lnn.textContent="Библия · "+n+" из 66"}
  const pr=$("prog");pr.textContent="";
  KEYS.forEach(k=>{
    const a=state[k].read.length, cur=part(k,nextP(k));
    const row=el("div","prog-row");
    const v=el("span","num",a+" / "+DAYS+" дн.");
    const bar=el("div","bar");const i=el("i");i.style.width=(a/DAYS*100).toFixed(1)+"%";bar.append(i);
    row.append(el("span",null,T[k].label+(nextP(k)<DAYS?" · сейчас: "+(FULL[cur.book]||cur.book):"")),v,bar);pr.append(row);
  });

  const bg=$("badges");bg.textContent="";
  const aw=awards(); $("awardsCount").textContent=aw.filter(a=>a.ok).length+" из "+aw.length;
  for(const [key,group] of Object.entries(AWARD_GROUPS)){
    const items=aw.filter(a=>a.group===key);
    if(!items.length)continue;
    bg.append(el("h4",null,group.name));
    for(const a of items){
      const row=el("div","badge"+(a.ok?"":" locked"));
      const medal=el("div","medalsvg");medal.innerHTML=medalSvg(a,60);
      const copy=el("div","badge-copy");
      copy.append(el("b",null,a.name),el("span","bdesc",a.desc));
      const status=el("span","badge-status");
      status.setAttribute("role","img");
      status.setAttribute("aria-label",a.ok?"Получена":"Ещё не получена");
      if(a.ok)status.append(readingCheck());
      else status.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
      row.append(medal,copy,status);bg.append(row);
    }
  }
  try{renderExtras()}catch(e){console.warn(e)}
  try{applyNoPlan()}catch(e){console.warn(e)}
}

/* ---------- pace: days ahead of / behind the plan ---------- */
const SVGNS="http://www.w3.org/2000/svg";
function sv(tag,attrs,text){const e=document.createElementNS(SVGNS,tag);for(const a in attrs)e.setAttribute(a,attrs[a]);if(text!=null)e.textContent=text;return e}
// for each date since the plan start: passages read by that date minus passages due by that date
function paceSeries(){
  const t=today(), start=PLAN_START<=t?PLAN_START:t, n=dayNo(t)-dayNo(start)+1;
  const dates=[];for(let i=0;i<n;i++)dates.push(add(start,i));
  const out={dates,nt:[],ot:[]};
  KEYS.forEach(k=>{
    // считаем прочитанные отрывки (каждый один раз), а не записи журнала: повторные отметки не дают «опережения», а отрывок, отмеченный прочитанным без записи в журнале (после синхронизации с другого устройства), не даёт ложного «отставания»
    const first={};state[k].log.forEach(x=>{if(x.p!=null&&(!(x.p in first)||x.d<first[x.p]))first[x.p]=x.d});
    state[k].read.forEach(p=>{if(!(p in first))first[p]=start});
    const counts={};let run=0;Object.values(first).forEach(d=>{if(d<start)run++;else counts[d]=(counts[d]||0)+1});
    dates.forEach((d,i)=>{
      run+=counts[d]||0;
      let v=run-dueBy(d);
      if(d===t&&v<0)v=run-dueBy(add(d,-1)); // today's passage isn't overdue until the day ends
      out[k].push(v);
    });
  });
  return out;
}
let rz;window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>renderPath(),150)});

/* ---------- quiz: questions answered strictly from the passage ---------- */
function viewDay(k){const t=today(),todays=state[k].log.filter(x=>x.d===t);return todays.length?todays[todays.length-1].p:Math.min(nextP(k),DAYS-1)}
function shuffled(arr,seed){const a=arr.slice();let x=seed*9301+49297;for(let i=a.length-1;i>0;i--){x=(x*9301+49297)%233280;const j=Math.floor(x/233280*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// state.quiz[id] = {ok: solved, first: solved on the first try, wrong: [wrong picks]}
function quizRes(id){
  const r=state.quiz[id]; if(!r)return null;
  if(r.pick!==undefined&&r.wrong===undefined)return {ok:r.ok,first:!!r.ok,wrong:r.ok?[]:[r.pick]}; // older format
  return r;
}
const CHECK_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
function quizCard(item){
  const {q,id,seed}=item;
  const card=el("div","qcard");card.dataset.id=id;
  card.append(el("div","qtext",q[0]));
  const res=quizRes(id), solved=!!(res&&res.ok), wrong=(res&&res.wrong)||[], opts=el("div","qopts");
  shuffled([q[1],q[2],q[3]],seed).forEach(o=>{
    const b=el("button","qopt");b.type="button";
    const mark=el("span","qmark");b.append(el("span",null,o),mark);
    if(solved&&o===q[1]){b.classList.add("right");mark.innerHTML=CHECK_SVG}
    if(wrong.includes(o)){b.classList.add("wrong");mark.innerHTML=CROSS_SVG}
    if(solved||wrong.includes(o))b.disabled=true;
    else b.addEventListener("click",()=>answerQuiz(item,o));
    opts.append(b);
  });
  card.append(opts);
  return card;
}
const QUIZ_VERDICT_MS=1800, QUIZ_ADVANCE_MS=2000;
let quizPinned=null, quizTimer=null; // answered question stays 2 s, then the next one takes its place
function pendingQuiz(){
  const items=[];
  KEYS.forEach((k,ki)=>state[k].read.forEach(p=>{
    const q=QUIZ[p]?.[k],id=k+"-"+p;
    if(q&&!quizRes(id)?.ok)items.push({k,p,q,id,seed:p*2+ki+1});
  }));
  items.sort((a,b)=>a.p-b.p||KEYS.indexOf(a.k)-KEYS.indexOf(b.k));
  if(!SCHED.spb||!Object.keys(QCH).length)return items;
  // Use the same chapter coverage as diamonds, but keep independent answers.
  const solved=Object.keys(state.quiz).filter(id=>quizRes(id)?.ok);
  const chapters=chapterQuestions(gemReadCoverage(),new Set(solved));
  if(chapters.length){
    // Mix in chapters even if the reader has a long backlog of passage questions.
    const first=2-solved.length%3;
    chapters.forEach((item,i)=>{
      item.seed=item.chap.c*13+item.chap.book.length;
      items.splice(first+i*3,0,item);
    });
  }
  return items;
}
function renderQuiz(){
  if(!state.quiz)state.quiz={};
  const box=$("quiz"), items=pendingQuiz();
  const count=$("quizCount");
  const day=today(),answered=Object.values(state.quiz).filter(r=>r?.ok&&r.d===day).length;
  const progress=$("quizProgress");
  progress.max=Math.max(1,answered+items.length);
  progress.value=answered;
  progress.hidden=!items.length&&!answered;
  $("quizPreview").textContent=items.length?items.length+" "+plural(items.length,"вопрос","вопроса","вопросов")+" по чтению":answered?"На сегодня всё":"По прочитанным отрывкам";
  count.textContent=items.length?"ещё "+items.length:"";
  count.hidden=!items.length;
  count.setAttribute("aria-label","Осталось вопросов: "+items.length);
  const cur=quizPinned||items[0];
  $("quizTitle").textContent=cur?(cur.chap?"Назовите главу":refStr(part(cur.k,cur.p))):"Вопросы";
  const key=cur?.id||"none";
  const fresh=box.dataset.cur!==key; box.dataset.cur=key; box.textContent="";
  if(!cur){const any=state.nt.read.length+state.ot.read.length;box.append(el("p","hint",any?"Все вопросы отвечены. Новый вопрос появится после следующего прочитанного отрывка.":"Вопросы появятся после того, как вы прочитаете отрывок."));return}
  const card=quizCard(cur); if(fresh)card.classList.add("qin"); box.append(card);
}
function quizReaction(card,ok){
  if(!card)return;
  const v=el("div","qverdict "+(ok?"ok":"no"));
  v.setAttribute("role","status");
  const ic=el("span","qvicon");ic.innerHTML=ok?CHECK_SVG:CROSS_SVG;
  v.append(ic,el("span",null,ok?"Правильно!":"Неправильно"));
  card.append(v);
  card.classList.add(ok?"flash-ok":"shake");
  if(ok){const r=card.getBoundingClientRect();burst(r.left+r.width/2,r.top+40,36)}
  setTimeout(()=>v.remove(),QUIZ_VERDICT_MS);
}
function answerQuiz(item,pick){
  const {id,q}=item, prev=quizRes(id)||{ok:false,first:false,wrong:[]};
  if(prev.ok||prev.wrong.includes(pick))return;
  const ok=pick===q[1], firstTry=prev.wrong.length===0;
  const next={ok,first:ok&&firstTry,wrong:ok?prev.wrong:prev.wrong.concat([pick])};if(ok)next.d=today();
  state.quiz[id]=next;
  if(next.first)state.xp+=XP_QUIZ;
  vibrate(ok?[40,30,40]:[160]);
  if(ok){clearTimeout(quizTimer);quizPinned=item;quizTimer=setTimeout(()=>{quizPinned=null;renderQuiz()},QUIZ_ADVANCE_MS)}
  save();render();quizReaction(document.querySelector('#quiz .qcard[data-id="'+id+'"]'),ok);

  checkAwards();
}

/* ---------- path: everyone walks the same zigzag trail of plan days ---------- */
let myPathPhoto="";
let pathPeople=[]; // friends: {id,name,photo,gender,nt,ot}
let pathZoom=1, pathKeep=null; const pathOpen=new Set();
try{pathZoom=Math.min(3,Math.max(0.5,Number(localStorage.getItem("ogonek-path-zoom"))||1))}catch(e){}
function setPathZoom(z){
  z=Math.min(3,Math.max(0.5,Math.round(z*100)/100)); if(z===pathZoom)return;
  const pb=$("pathBox"); if(pb&&pb.scrollWidth)pathKeep={x:(pb.scrollLeft+pb.clientWidth/2)/pb.scrollWidth,y:(pb.scrollTop+pb.clientHeight/2)/pb.scrollHeight};
  pathZoom=z; try{localStorage.setItem("ogonek-path-zoom",String(z))}catch(e){}
  $("pzLevel").textContent=Math.round(z*100)+"%"; renderPath();
}
const PCOL=["#3d93e2","#34a874","#8a6cf2","#e0475b","#2bb3b1","#c7559c","#5b6bd6"];
function hashCol(id){let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))|0;return PCOL[Math.abs(h)%PCOL.length]}
// день церковного плана, в который читается эта книга и глава (для друзей со своим расписанием)
function spbDayOfRef(s){const m=/^(.*\S)\s+(\d[\d:–—\-]*)$/.exec(s||"");if(!m||!BOOK[m[1]])return null;const book=m[1],[c]=chapRange(m[2]),bi=BOOK[book].t==="nt"?0:2;
  let first=-1;for(let i=0;i<PLAN_SPB.length;i++){const d=PLAN_SPB[i];if(d[bi]!==book)continue;if(first<0)first=i;const [a,z]=chapRange(d[bi+1]);if(c>=a&&c<=z)return i}
  return null}
const RU_DF={1:new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short"}),2:new Intl.DateTimeFormat("ru-RU",{weekday:"short",day:"numeric",month:"long"})},RU_DC=new Map();
function ruFmt(ds,kind){const key=kind+ds;let v=RU_DC.get(key);if(v===undefined){v=RU_DF[kind].format(parse(ds));if(kind===2)v=v.charAt(0).toUpperCase()+v.slice(1);RU_DC.set(key,v)}return v}
function pathAvatar(person){
  const avatar=el("span","road-avatar");
  avatar.setAttribute("aria-hidden","true");
  avatar.style.backgroundColor=hashCol(person.id);
  const placeholder=()=>{
    avatar.innerHTML='<svg viewBox="0 0 32 32" fill="currentColor"><circle cx="16" cy="11" r="6"/><path d="M4 29a12 11 0 0 1 24 0Z"/></svg>';
  };
  if(person.photo){
    const img=el("img");
    img.alt="";img.referrerPolicy="no-referrer";
    img.onerror=placeholder;
    img.src=person.photo;
    avatar.append(img);
  }else placeholder();
  return avatar;
}
function renderDayPath(){
  const box=$("path"); if(!box)return;
  // путь всегда идёт по общему расписанию церкви (как раньше), даже если вы сейчас читаете по своему
  const P=PLAN_SPB, DAYS=P.length;
  const planDate=i=>add(SPB_START,i), todayP=()=>dayNo(today())-dayNo(SPB_START);
  const shortDay=i=>ruFmt(planDate(i),1);
  const dayLabel=i=>ruFmt(planDate(i),2);
  const part=(k,i)=>{const d=P[Math.max(0,Math.min(i,DAYS-1))],bi=k==="nt"?0:2;return {book:d[bi],ref:d[bi+1]}};
  const readSet=k=>SCHED.spb?new Set(state[k].read):new Set();
  let myRef="";
  const mePos=SCHED.spb?Math.floor((nextP("nt")+nextP("ot"))/2):(()=>{const ps=[];KEYS.forEach(k=>{const np=nextP(k);if(np>=SCHED.plan.length)return;const r=refStr({book:PLAN[np][T[k].bi],ref:PLAN[np][T[k].ri]});myRef+=(myRef?" и ":"")+r;const x=spbDayOfRef(r);if(x!=null)ps.push(x)});return ps.length?Math.floor(ps.reduce((a,b)=>a+b,0)/ps.length):0})();
  // друзья на церковном расписании — по дню плана; на своём расписании — по книге и главе, которые они сейчас читают
  const people=[{id:"me",name:"Вы",photo:myPathPhoto,pos:mePos,me:true,ref:myRef}].concat(pathPeople.map(f=>{
    if((f.plan||"spb")==="spb")return {id:f.id,name:f.name||"Друг",photo:f.photo||"",pos:Math.floor(((f.nt||0)+(f.ot||0))/2)};
    const ks=Array.isArray(f.keys)&&f.keys.length?f.keys:["nt","ot"], ps=[], refs=[];
    ks.forEach((k,j)=>{const r=f.refs&&f.refs[j];if(!r)return;refs.push(r);const p=spbDayOfRef(r);if(p!=null)ps.push(p)});
    if(!ps.length)return null;
    return {id:f.id,name:f.name||"Друг",photo:f.photo||"",pos:Math.floor(ps.reduce((a,b)=>a+b,0)/ps.length),ref:refs.join(" и ")};
  }).filter(Boolean));
  const tp=Math.min(DAYS-1,Math.max(0,todayP()));
  const card=$("pathCard"),pb=$("pathBox");
  const mine=Math.min(mePos,DAYS-1);
  const preview=mePos>=DAYS?"Путь пройден":"День "+(mine+1)+" из "+DAYS;
  $("pathPreview").textContent=preview+(people.length>1?" · "+(people.length-1)+" "+plural(people.length-1,"друг","друга","друзей"):"");
  if(!card.open||!pb.clientWidth)return;

  // Keep the same path for all plans. Only redraw when readings or friends change.
  const groups=new Map();
  for(const person of people){
    const i=Math.max(0,Math.min(person.pos,DAYS-1));
    if(!groups.has(i))groups.set(i,[]);
    groups.get(i).push(person);
  }
  const rn=readSet("nt"),ro=readSet("ot");
  const signature=JSON.stringify([tp,[...rn],[...ro],people,people.map(p=>freshNotes(p))]);
  let road=box.querySelector(".day-road");
  if(!road||renderDayPath.signature!==signature){
    renderDayPath.signature=signature;
    road=el("div","day-road");
    // One Tab stop for the whole plan. The day dialog also lists every reader.
    road.setAttribute("role","group");
    road.setAttribute("aria-label","Дни чтения. Перемещайтесь стрелками вверх и вниз.");
    road.addEventListener("keydown",event=>{
      const current=event.target.closest(".road-day");
      if(!current||event.altKey||event.metaKey||event.ctrlKey)return;
      const next={ArrowDown:current.nextElementSibling,ArrowUp:current.previousElementSibling,
        Home:road.querySelector(".road-day"),End:road.lastElementChild}[event.key];
      if(!next?.classList?.contains("road-day"))return;
      event.preventDefault();
      centerRoadDay(next,false);
      next.querySelector(".road-stop").focus({preventScroll:true});
    });
    const pattern=[50,34,26,34,50,66,74,66];
    const x=i=>pattern[i%pattern.length];
    // The first day is at the bottom. Leave space below each new book for its sign.
    const steps=sv("svg",{preserveAspectRatio:"none",class:"road-line","aria-hidden":"true"});
    road.append(steps);
    const signHeight=74, weekHeight=44, faceLimit=6;
    let top=0, previousY=0, line="";
    for(let i=DAYS-1;i>=0;i--){
      const books=[];
      for(const col of [0,2]){
        const book=P[i][col];
        if(book&&(!i||P[i-1][col]!==book))books.push({name:FULL[book]||book,nt:col===0});
      }
      const readers=groups.get(i)||[];
      const week=i%7===0?i/7+1:0;
      const stage=i===0?"Старт":i===DAYS-1?"Финиш":i===364?"Второй год":"";
      // A full row of portraits sits below both the readings and the day coin.
      const crowded=readers.length>=3;
      const dayHeight=(crowded?156:readers.length?128:100)+(i===tp?28:0);
      const y=top+dayHeight/2-(crowded?26:0), mid=(previousY+y)/2;
      line+=i===DAYS-1?`M${x(i)} ${y}`:` C${x(i+1)} ${mid} ${x(i)} ${mid} ${x(i)} ${y}`;
      previousY=y;
      const height=dayHeight+books.length*signHeight+(week||stage?weekHeight:0);
      top+=height;
      const readings=[["nt",rn],["ot",ro]].filter(([k])=>part(k,i).book);
      const done=readings.filter(([,read])=>read.has(i)).length;
      const complete=done===readings.length;
      const row=el("div","road-day"), button=el("button","road-stop");
      row.style.setProperty("--pos",x(i)+"%");
      row.style.setProperty("--day-height",dayHeight+"px");
      row.style.height=height+"px";
      row.dataset.day=i+1;
      row.classList.toggle("road-left",x(i)>50);
      row.dataset.done=complete?2:done;
      if(crowded)row.classList.add("road-crowded");
      if(i===mine)row.classList.add("my-stop");
      if(i===tp){
        row.classList.add("plan-stop");
        button.setAttribute("aria-current","date");
        const frame=el("span","road-frame");
        frame.append(el("span","road-plan","По плану"));
        button.append(frame);
      }
      button.type="button";
      button.tabIndex=i===mine?0:-1;
      const label=dayLabel(i);
      const milestone=books.length?". Начало чтения: "+books.map(b=>b.name).join(", "):"";
      const refs=readings.map(([k])=>refStr(part(k,i)));
      const boundary=[stage,week?"Неделя "+week:""].filter(Boolean).join(" · ");
      const heading=[boundary,i===tp?"По плану":"",label].filter(Boolean).join(". ");
      const progress=SCHED.spb?". Прочитано "+done+" из "+readings.length:"";
      const count=readers.length?". Читателей: "+readers.length:"";
      button.setAttribute("aria-label",heading+milestone+". "+refs.join(", ")+progress+count);
      button.setAttribute("aria-haspopup","dialog");
      const coin=el("span","road-coin",complete?"":String(i+1));
      if(complete)coin.innerHTML=CHECK_SVG;
      const copy=el("span","road-copy");
      copy.append(el("b",null,shortDay(i)));
      for(const ref of refs)copy.append(el("small","road-ref",ref));
      if(i===tp){
        const body=el("span","road-body");
        body.append(coin,copy);
        button.append(body);
      }else button.append(coin,copy);
      if(boundary){
        const divider=el("div","road-boundary");
        divider.style.height=weekHeight+"px";
        divider.append(el("span",week?"road-week":"road-stage",boundary));
        row.append(divider);
      }
      if(books.length){
        const signs=el("button","road-signs");
        signs.type="button";signs.tabIndex=-1;
        signs.style.height=books.length*signHeight+"px";
        signs.onclick=()=>button.click();
        for(const book of books){
          const sign=el("span","road-book "+(book.nt?"nt":"ot"));
          sign.append(el("small",null,book.nt?"Начало · Новый Завет":"Начало · Ветхий Завет"),el("b",null,book.name));
          signs.append(sign);
        }
        row.append(signs);
      }
      button.addEventListener("click",()=>showPathDay(i,label,readers));
      row.append(button);
      if(readers.length){
        const faces=el("div","road-faces");
        for(const person of readers.slice(0,faceLimit)){
          const face=el("button","road-person");
          face.type="button";
          face.tabIndex=-1;
          face.title=person.name+(person.ref?" · "+person.ref:"");
          face.setAttribute("aria-label",face.title);
          face.append(pathAvatar(person));
          if(person.me)face.classList.add("me");
          if(person.me||readers.length===1)face.append(el("span","road-name",person.name.split(" ")[0]));
          if(freshNotes(person).length)face.classList.add("with-note");
          face.addEventListener("click",()=>window.Ogonek.onPersonClick?window.Ogonek.onPersonClick(person.id):button.click());
          faces.append(face);
        }
        if(readers.length>faceLimit){
          const more=el("button","road-more","+"+(readers.length-faceLimit));
          more.type="button";
          more.title="Показать всех читателей за день";
          more.setAttribute("aria-label",more.title+" · "+label+" · "+readers.length);
          more.setAttribute("aria-haspopup","dialog");
          more.onclick=()=>showPathDay(i,label,readers,true);
          faces.append(more);
        }
        row.append(faces);
      }
      road.append(row);
    }
    steps.setAttribute("viewBox","0 0 100 "+top);
    steps.append(sv("path",{d:line,fill:"none","vector-effect":"non-scaling-stroke"}));
    box.replaceChildren(road);
  }
  // Inserting the path may add a vertical scrollbar that takes up layout width.
  const width=pb.clientWidth;
  road.style.width=width+"px";
  road.style.zoom=pathZoom;
  // Keep the frame at viewport width even when the path scales or pans.
  const frame=road.querySelector(".road-frame");
  frame.style.setProperty("--scale",pathZoom);
  frame.style.width=(width-10)+"px";
  frame.parentElement.style.setProperty("--extra",Math.max(0,(width/pathZoom-width)/2)+"px");
  $("pathLegend").title="Перейти к дню по плану · "+dayLabel(tp);
  $("pathLegend").onclick=()=>{
    pb.dataset.touched="1";
    centerRoadDay(road.querySelector(".plan-stop"),true);
  };
  if(pathKeep){
    pb.scrollLeft=pathKeep.x*pb.scrollWidth-pb.clientWidth/2;
    pb.scrollTop=pathKeep.y*pb.scrollHeight-pb.clientHeight/2;
    pathKeep=null;
  }else if(!pb.dataset.touched)centerRoadDay(road.querySelector(".my-stop"),false);
}
function centerRoadDay(row,smooth){
  if(!row)return;
  const stop=row.querySelector(".road-stop");
  if(stop.tabIndex!==0){
    const previous=row.parentElement.querySelector('.road-stop[tabindex="0"]');
    if(previous)previous.tabIndex=-1;
    stop.tabIndex=0;
  }
  const pb=$("pathBox"),bounds=pb.getBoundingClientRect();
  const coin=row.querySelector(".road-coin").getBoundingClientRect();
  pb.scrollTo({top:pb.scrollTop+coin.top+coin.height/2-bounds.top-pb.clientHeight/2,
    left:pb.scrollLeft+coin.left+coin.width/2-bounds.left-pb.clientWidth/2,
    behavior:smooth&&!reduceMotion()&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"smooth":"instant"});
}
function showPathDay(i,label,readers,readersOnly=false){
  const dialog=el("dialog","page-dialog road-dialog"), close=el("button","page-close","×");
  const title=readersOnly?"Читатели · "+readers.length:label;
  dialog.setAttribute("aria-label",readersOnly?title+" · "+label:label);
  close.setAttribute("aria-label","Закрыть");
  close.onclick=()=>dialog.close();
  const subtitle=readersOnly?"День "+(i+1)+" · "+label:"Неделя "+(1+Math.floor(i/7))+" · День "+(i+1);
  dialog.append(close,el("small",null,subtitle),el("h3",null,title));
  if(!readersOnly)for(const k of ["nt","ot"]){
    if(!PLAN_SPB[i][k==="nt"?0:2])continue;
    const passage=rowPassage(PLAN_SPB[i],k);
    const link=readingLeaf(passage,"day-ref");
    const done=SCHED.spb&&state[k].read.includes(i);
    link.append(el("small",null,(k==="nt"?"Новый Завет":"Ветхий Завет")+(done?" · Прочитано":"")),...leafRefs(passage,false));
    dialog.append(link);
  }
  const list=readersOnly?el("div","day-readers"):dialog;
  if(readersOnly)dialog.append(list);
  for(const p of readers){
    const open=el("button","day-reader"), name=el("span",null,p.name);
    open.append(pathAvatar(p),name);
    open.disabled=!window.Ogonek.onPersonClick;
    open.onclick=()=>{dialog.close();window.Ogonek.onPersonClick(p.id)};
    if(p.ref)name.append(el("small",null,p.ref));
    list.append(open);
    const notes=freshNotes(p);
    if(notes.length){
      const note=el("button","day-note",notes[0].v);
      note.onclick=()=>{dialog.close();openNotes(p.name,notes)};
      list.append(note);
    }
  }
  dialog.onclose=()=>dialog.remove();
  dialog.setAttribute("closedby","any");
  document.body.append(dialog);dialog.showModal();
}
// A dialog can restore :focus-visible to the day even after a tap.
$("path").addEventListener("pointerdown",event=>{
  if(event.target.closest(".road-stop,.road-signs"))$("path").classList.add("pointer-day");
});
document.addEventListener("keydown",event=>{
  if(event.key==="Tab"||$("path").contains(event.target))$("path").classList.remove("pointer-day");
},true);
for(const ev of ["wheel","touchstart","pointerdown","keydown"])$("pathBox").addEventListener(ev,()=>$("pathBox").dataset.touched="1",{passive:true});
// Reveal the activities as the reader reaches them. Keep native summary controls
// independent, and never scroll the page on an automatic expansion.
function setupReadingActivities(){
  const cards=[$("quizCard"),$("pathCard")],automatic=new Set(),manual=new Set();
  const animations=new Map();
  const still=()=>matchMedia("(prefers-reduced-motion: reduce)").matches||reduceMotion();
  const closing=card=>card.classList.contains("closing");
  function stop(card){
    animations.get(card)?.cancel();
    animations.delete(card);
    card.classList.remove("closing");
  }
  function slide(card,expand){
    // Keep details open while shrinking. A second tap starts at the visible height.
    const current=card.getBoundingClientRect().height;
    const interrupted=animations.has(card);
    stop(card);
    if(!current||still()||!card.animate){if(!expand)card.open=false;return}
    const full=interrupted?card.getBoundingClientRect().height:current;
    const closed=card.querySelector("summary").getBoundingClientRect().height+card.offsetHeight-card.clientHeight;
    const from=expand&&!interrupted?closed:current,to=expand?full:closed;
    if(full<=closed||Math.abs(to-from)<1){if(!expand)card.open=false;return}
    card.classList.toggle("closing",!expand);
    const distance=Math.min(1,Math.abs(to-from)/(full-closed));
    const duration=(card.id==="pathCard"?480:400)*(expand?1:.85)*Math.sqrt(distance);
    const animation=card.animate([
      {height:from+"px",overflow:"hidden"},
      {height:to+"px",overflow:"hidden"}
    ],{duration,easing:"cubic-bezier(.33,0,.22,1)",fill:"both"});
    animations.set(card,animation);
    animation.finished.then(()=>{
      if(animations.get(card)!==animation)return;
      if(!expand)card.open=false;
      stop(card);
    },()=>{}); // Cancellation is expected when reversing direction.
  }
  for(const card of cards){
    card.querySelector("summary").addEventListener("click",event=>{
      automatic.delete(card);
      manual.add(card);
      if(card.open){
        event.preventDefault();
        slide(card,closing(card));
      }
    });
    // Measure after rendering the path, before the browser paints the open details.
    const observer=new MutationObserver(()=>{
      if(!card.open){stop(card);return}
      if(card.id==="pathCard"){delete $("pathBox").dataset.touched;renderPath()}
      if(!automatic.has(card)){
        manual.add(card);
        card.scrollIntoView({block:"nearest",behavior:still()?"instant":"smooth"});
      }
      slide(card,true);
    });
    observer.observe(card,{attributes:true,attributeFilter:["open"]});
  }
  function update(down){
    if(document.body.dataset.page!=="home"||window.VSloveReaderMode?.isClassic()||document.querySelector("dialog[open],.fmodal:not([hidden])"))return;
    const bottom=$("botNav")?.getBoundingClientRect().top||innerHeight;
    for(const card of cards){
      if(!card.offsetHeight)continue;
      const head=card.querySelector("summary").getBoundingClientRect();
      if(down){
        if((card.open&&!closing(card))||manual.has(card)||head.bottom>bottom-8||head.top<0)continue;
        // Opening an earlier card must not push an already open section away.
        if(card===cards[0]&&cards[1].open)continue;
        automatic.add(card);
        if(closing(card))slide(card,true);else card.open=true;
      }else if(automatic.has(card)&&(scrollY<=0||head.top>bottom-30)&&!card.querySelector(":focus-visible")){
        automatic.delete(card);
        slide(card,false);
      }
    }
    if(!down&&scrollY<=0)manual.clear();
  }
  let last=Math.max(0,scrollY);
  window.addEventListener("vslove:section-page",()=>{
    for(const card of cards){
      if(automatic.has(card)||closing(card))card.open=false;
      stop(card);
    }
    automatic.clear();manual.clear();last=0;
  });
  window.addEventListener("scroll",()=>{
    const y=Math.max(0,scrollY);
    if(y===last||y>0&&Math.abs(y-last)<12&&y+innerHeight<document.documentElement.scrollHeight-1)return;
    update(y>last);
    last=y;
  },{passive:true});
  // On large screens the collapsed page can fit without a scrollbar.
  function startScroll(event,delta){
    if(scrollY>0||event.target.closest?.(".reading-map-scroll,#pathBox"))return;
    if(delta>0&&document.documentElement.scrollHeight<=innerHeight)update(true);
    else if(delta<0&&automatic.size)update(false);
  }
  window.addEventListener("wheel",e=>{if(!e.ctrlKey)startScroll(e,e.deltaY)},{passive:true});
  let startY;
  window.addEventListener("touchstart",e=>{startY=e.touches[0].clientY},{passive:true});
  window.addEventListener("touchmove",e=>{
    const delta=startY-e.touches[0].clientY;
    if(e.touches.length===1&&Math.abs(delta)>16)startScroll(e,delta);
  },{passive:true});
}
setupReadingActivities();
function renderPath(){let cm=false;try{cm=pathModeConf()}catch(e){}if(cm){$("pathPreview").textContent="Конференция";return renderConfPath()}try{confPathChrome(false)}catch(e){}return renderDayPath()}
function renderBiblePath(){
  const box=$("path"); if(!box)return;
  // путь — вся Библия от Бытия до Откровения; каждый стоит там, где сейчас читает (по любому расписанию)
  const W=Math.max(280,box.clientWidth||320), cx=W/2, A=Math.min(90,W*0.26), B=72, C=6, padB=120, padT=90, NTGAP=70;
  const geo=[];let v=padB;
  BOOKS.forEach((b,i)=>{if(b.a==="Мф.")v+=NTGAP;const h=B+C*b.v.length;geo.push({b,i,v0:v,node:v+20,h});v+=h});
  const H=v+padT, Y=vv=>H-vv, X=vv=>cx+A*Math.sin(vv/170*Math.PI);
  const G=Object.fromEntries(geo.map(x=>[x.b.a,x]));
  // место отрывка на пути: книга, глава и (если есть) стих
  const vOf=(book,ref)=>{const g=G[book];if(!g)return null;const [c]=chapRange(String(ref||"1"));const ch=Math.max(1,Math.min(g.b.v.length,c||1));
    const m=/^\d+:(\d+)/.exec(String(ref||""));const fr=m?(Math.min(+m[1],g.b.v[ch-1])-1)/g.b.v[ch-1]:0;return g.node+30+(ch-1+fr)*C};
  const parseRef=s=>{const m=/^(.*\S)\s+(\d[\d:–—\-]*)$/.exec(s||"");return m&&BOOK[m[1]]?{book:m[1],ref:m[2]}:null};
  const svg=sv("svg",{width:W,height:H,viewBox:"0 0 "+W+" "+H,class:"pathsvg",role:"img","aria-label":"Путь: вся Библия от Бытия до Откровения — где вы и ваши друзья"});
  let d="";for(let vv=padB-40;vv<=H-padT+40;vv+=10)d+=(d?"L":"M")+X(vv).toFixed(1)+" "+Y(vv).toFixed(1);
  svg.append(sv("path",{d,fill:"none",stroke:"var(--trail)","stroke-width":8,"stroke-linecap":"round","stroke-linejoin":"round"}));
  // книги: кружок в начале книги и табличка с названием
  const done=new Set(booksSummary().map(x=>x[0]));
  const people=[];
  KEYS.forEach(k=>{const np=nextP(k);if(np>=DAYS)return;const x=part(k,np);const vv=vOf(x.book,x.ref);if(vv!=null)people.push({id:"me",key:"me-"+k,name:"Вы",photo:myPathPhoto,v:vv,me:true,ref:refStr(x)})});
  const reading=new Set(people.map(p=>parseRef(p.ref)&&parseRef(p.ref).book));
  const fs=W<360?11:12;
  geo.forEach(g=>{
    const nx=X(g.node), ny=Y(g.node), right=nx<=cx;
    const n=sv("g",{class:"pnode"+(done.has(g.b.a)?" both":reading.has(g.b.a)?" one":"")});
    n.append(sv("circle",{cx:nx,cy:ny,r:13}));n.append(sv("text",{x:nx,y:ny+4,"text-anchor":"middle"},String(g.i+1)));
    n.append(sv("title",{},g.b.n+" · "+g.b.v.length+" "+plural(g.b.v.length,"глава","главы","глав")+(done.has(g.b.a)?" · прочитана":"")));svg.append(n);
    const name=g.b.n, sec=(SECTIONS.find(s=>s[0]===g.b.s)||[,""])[1];
    const bw=Math.ceil(Math.max(name.length*fs*0.56,sec.length*6.3)+34), bh=34, bx=right?W-8-bw:8, by=ny-bh/2;
    const t=sv("g",{class:"pbook "+g.b.t+(done.has(g.b.a)?" done":"")});t.style.setProperty("--c",SECCOL[g.b.s]);
    t.append(sv("line",{x1:right?bx:bx+bw,y1:ny,x2:nx+(right?15:-15),y2:ny,class:"pbookln"}));
    t.append(sv("rect",{x:bx,y:by,width:bw,height:bh,rx:10}));
    t.append(sv("rect",{x:bx+8,y:by+8,width:5,height:bh-16,rx:2,class:"pbookspine"}));
    t.append(sv("text",{x:bx+20,y:by+13,class:"pbooklab"},sec));
    t.append(sv("text",{x:bx+20,y:by+27,class:"pbookname","font-size":fs},name+(done.has(g.b.a)?" ✓":"")));
    t.append(sv("title",{},name+" · "+sec));svg.append(t);
  });
  // заветы: начало, граница и конец Библии
  {const g0=geo[0], s0=Y(g0.node)+48, st=sv("g",{class:"pstart"}), x0=X(g0.node), tx=Math.min(W-95,Math.max(95,x0));
   st.append(sv("line",{x1:x0,y1:s0-14,x2:x0,y2:s0+10}));st.append(sv("path",{d:"M"+x0+" "+(s0-14)+"h22l-6 6 6 6h-22z"}));
   st.append(sv("text",{x:tx,y:s0+28,"text-anchor":"middle"},"Начало Библии · Ветхий Завет"));
   st.append(sv("text",{x:tx,y:s0+44,"text-anchor":"middle",class:"pstartsub"},"«В начале сотворил Бог…»"));svg.append(st);
   const mt=G["Мф."], yv=Y(mt.v0-NTGAP/2);svg.append(sv("line",{x1:10,x2:W-10,y1:yv,y2:yv,class:"ptestline"}));
   const lab=sv("text",{x:cx,y:yv-6,"text-anchor":"middle",class:"ptestlab"},"Новый Завет");svg.append(lab);
   const last=geo[geo.length-1], ye=Y(last.v0+last.h)-18;svg.append(sv("text",{x:cx,y:ye,"text-anchor":"middle",class:"pweek"},"Конец Библии"));}
  // где по вашему расписанию нужно быть сегодня
  {const tp=Math.min(DAYS-1,Math.max(0,todayP()));KEYS.forEach(k=>{const x=part(k,tp);const vv=vOf(x.book,x.ref);if(vv==null)return;
    const px=X(vv), py=Y(vv), dr=px>cx?-1:1;svg.append(sv("circle",{cx:px,cy:py,r:21,class:"pplanring"}));
    const t=sv("text",{x:px-dr*26,y:py+4,"text-anchor":dr>0?"end":"start",class:"pplantag"},"по плану");t.append(sv("title",{},"По плану сегодня: "+refStr(x)));svg.append(t)})}
  // друзья — по их собственным отрывкам, какое бы расписание у них ни было
  pathPeople.forEach(f=>{const ks=Array.isArray(f.keys)&&f.keys.length?f.keys:["nt","ot"];
    ks.forEach((k,j)=>{let r=f.refs&&f.refs[j]?parseRef(f.refs[j]):null;
      if(!r&&(f.plan||"spb")==="spb"){const p=Math.min(PLAN_SPB.length-1,f[k]||0),dd=PLAN_SPB[p],bi=k==="nt"?0:2;r={book:dd[bi],ref:dd[bi+1]}}
      if(!r)return;const vv=vOf(r.book,r.ref);if(vv!=null)people.push({id:f.id,key:f.id+"-"+k,name:f.name||"Друг",photo:f.photo||"",v:vv,ref:r.book+" "+r.ref})})});
  // люди: кто рядом (в пределах ~2 глав) — стоят рядом
  const groups={};{let cur=null,start=-1e9;people.slice().sort((a,b)=>a.v-b.v).forEach(pp=>{if(!cur||pp.v-start>34){start=pp.v;cur=String(Math.round(pp.v));groups[cur]=[]}groups[cur].push(pp)})}
  let meY=0;
  const drawPerson=(pp,x,y,j,crowd)=>{
    const col=pp.me?"var(--flame)":hashCol(pp.id), cid="pc"+pp.key.replace(/[^a-zA-Z0-9]/g,"")+j;
    const g=sv("g",{class:"pperson"+(pp.me?" me":"")});
    g.append(sv("circle",{cx:x,cy:y,r:16,fill:col,stroke:"var(--surface)","stroke-width":3}));
    if(pp.photo){const cp=sv("clipPath",{id:cid});cp.append(sv("circle",{cx:x,cy:y,r:13}));g.append(cp);
      g.append(sv("image",{href:pp.photo,x:x-13,y:y-13,width:26,height:26,"clip-path":"url(#"+cid+")",preserveAspectRatio:"xMidYMid slice",referrerpolicy:"no-referrer"}))}
    else g.append(sv("text",{x,y:y+5,"text-anchor":"middle",class:"pinit"},(pp.name||"?").trim().charAt(0).toUpperCase()));
    if(!crowd||pathZoom>=1.5){let nm=pp.me?"Вы":(pp.name||"").split(" ")[0];if(crowd&&nm.length>7)nm=nm.slice(0,6)+"…";g.append(sv("text",{x,y:y+30,"text-anchor":"middle",class:"pname"+(crowd?" small":"")},nm))}
    g.append(sv("title",{},(pp.me?"Вы":pp.name)+" · читает "+pp.ref));
    if(window.Ogonek&&window.Ogonek.onPersonClick){g.style.cursor="pointer";g.addEventListener("click",()=>window.Ogonek.onPersonClick(pp.me?"me":pp.id))}
    try{noteBadge(g,pp,x,y)}catch(e){}
    svg.append(g); if(pp.me&&!meY)meY=y;
  };
  Object.entries(groups).forEach(([key,gr])=>{
    gr.sort((a,b)=>(b.me?1:0)-(a.me?1:0)||a.v-b.v);
    const vv=gr[0].v, nx=X(vv), by=Y(vv), dir=nx>cx?-1:1;
    const space=dir>0?W-nx-34:nx-34, perRow=Math.max(1,Math.floor(space/36));
    const open=pathOpen.has(key), maxShow=open?gr.length:Math.min(gr.length,perRow*2+1);
    const shown=gr.length>maxShow?maxShow-1:maxShow;
    const crowd=gr.length>1, rowH=crowd&&pathZoom<1.5?38:46;
    drawPerson(gr[0],nx,by,0,crowd);
    for(let j=1;j<shown;j++){const q=j-1,r=Math.floor(q/perRow),c=q%perRow;drawPerson(gr[j],nx+dir*(34+c*36),by+r*rowH,j,crowd)}
    if(shown<gr.length){
      const q=shown-1,r=Math.floor(q/perRow),c=q%perRow,x=nx+dir*(34+c*36),y=by+r*rowH;
      const g=sv("g",{class:"pmore",tabindex:0,role:"button"});
      g.append(sv("circle",{cx:x,cy:y,r:16}));g.append(sv("text",{x,y:y+5,"text-anchor":"middle"},"+"+(gr.length-shown)));
      g.append(sv("title",{},gr.slice(shown).map(pp=>pp.name).join(", ")));
      const openIt=()=>{pathOpen.add(key);renderPath()};g.addEventListener("click",openIt);g.addEventListener("keydown",e=>{if(e.key==="Enter")openIt()});
      svg.append(g);
    }else if(open&&gr.length>perRow*2+1){
      const r=Math.ceil((gr.length-1)/perRow),x=nx+dir*34,y=by+r*rowH-8;
      const t=sv("text",{x,y,"text-anchor":dir>0?"start":"end",class:"pless"},"свернуть");
      t.addEventListener("click",()=>{pathOpen.delete(key);renderPath()});svg.append(t);
    }
  });
  svg.setAttribute("width",Math.round(W*pathZoom));svg.setAttribute("height",Math.round(H*pathZoom));
  box.textContent="";box.append(svg);
  $("pathSub").textContent="";
  const pb=$("pathBox");
  if(pb&&pathKeep){pb.scrollLeft=pathKeep.x*pb.scrollWidth-pb.clientWidth/2;pb.scrollTop=pathKeep.y*pb.scrollHeight-pb.clientHeight/2;pathKeep=null}
  else if(pb&&!pb.dataset.touched){pb.scrollTop=Math.max(0,meY*pathZoom-pb.clientHeight/2);pb.scrollLeft=(pb.scrollWidth-pb.clientWidth)/2}
  if(pb&&!pb.dataset.bound){pb.dataset.bound="1";["wheel","touchstart","pointerdown"].forEach(ev=>pb.addEventListener(ev,()=>{pb.dataset.touched="1"},{passive:true}))}
}

$("pzIn").addEventListener("click",()=>setPathZoom(pathZoom*1.25));
$("pzOut").addEventListener("click",()=>setPathZoom(pathZoom/1.25));
$("pzLevel").addEventListener("click",()=>setPathZoom(1));
$("pzMe").addEventListener("click",()=>pathCenterMe(true));
$("pzLevel").textContent=Math.round(pathZoom*100)+"%";
(function(){ // Ctrl+колесо и щипок двумя пальцами
  const pb=$("pathBox"), pts=new Map(); let d0=0,z0=1;
  pb.addEventListener("wheel",e=>{if(!e.ctrlKey)return;e.preventDefault();setPathZoom(pathZoom*(e.deltaY<0?1.1:1/1.1))},{passive:false});
  const dist=()=>{const a=[...pts.values()];return Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};
  pb.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pts.size===2){d0=dist();z0=pathZoom}});
  pb.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pts.size===2&&d0>0)setPathZoom(z0*dist()/d0)});
  ["pointerup","pointercancel","pointerleave"].forEach(t=>pb.addEventListener(t,e=>{pts.delete(e.pointerId);if(pts.size<2)d0=0}));
})();

/* ---------- schedule ---------- */
/* Список поверх прокручиваемой формы, включая Safari на iPhone. */
function schedulePicker(button,label,items,value,change){
  const text=el("span","schedule-value"),chevron=el("span","chev");
  chevron.setAttribute("aria-hidden","true");
  button.type="button";
  button.classList.add("schedule-picker");
  button.setAttribute("aria-haspopup","dialog");
  button.setAttribute("aria-expanded","false");
  button.replaceChildren(text,chevron);
  function setValue(next){
    const item=items.find(i=>i.value===next);
    value=next;
    text.textContent=item?.title||"";
    button.setAttribute("aria-label",label+", "+text.textContent);
  }
  setValue(value);
  button.onclick=e=>openScheduleMenu(button,label,items,value,e.detail>0,next=>{
    if(next===value)return;
    setValue(next);
    change(next);
  });
  return setValue;
}
function openScheduleMenu(button,label,items,value,byPointer,choose){
  const menu=el("dialog","schedule-menu"),list=el("div");
  menu.classList.toggle("by-pointer",byPointer);
  menu.setAttribute("aria-label",label);
  list.setAttribute("role","listbox");
  list.setAttribute("aria-label",label);
  menu.append(list);
  function close(item){
    window.visualViewport?.removeEventListener("resize",place);
    window.removeEventListener("resize",place);
    menu.close();
    menu.remove();
    button.setAttribute("aria-expanded","false");
    if(item)choose(item.value);
    button.focus({preventScroll:true});
  }
  const enabled=[];
  let group=list,groupLabel,active;
  for(const item of items){
    if(item.group!==groupLabel){
      groupLabel=item.group;
      group=el("div");
      group.setAttribute("role","group");
      group.setAttribute("aria-label",groupLabel);
      group.append(el("div","schedule-group",groupLabel));
      list.append(group);
    }
    const option=el("button",null,item.title);
    option.type="button";
    option.setAttribute("role","option");
    option.setAttribute("aria-selected",String(item.value===value));
    option.disabled=!!item.disabled;
    option.tabIndex=-1;
    if(!option.disabled){
      enabled.push(option);
      if(item.value===value)active=option;
    }
    option.onclick=()=>close(item);
    group.append(option);
  }
  active=active||enabled[0];
  if(!active)return;
  active.tabIndex=0;
  active.autofocus=true;
  menu.oncancel=e=>{e.preventDefault();close()};
  menu.onclick=e=>{if(e.target===menu)close()};
  let prefix="",typedAt=0;
  menu.onkeydown=e=>{
    menu.classList.remove("by-pointer");
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return}
    const index=enabled.indexOf(active);
    let next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:enabled.length-1}[e.key];
    if(e.key.length===1&&e.key!==" "&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
      prefix=(e.timeStamp-typedAt<800?prefix:"")+e.key.toLowerCase();
      typedAt=e.timeStamp;
      next=enabled.findIndex(o=>o.textContent.toLowerCase().startsWith(prefix));
    }
    if(next==null)return;
    e.preventDefault();
    if(!enabled[next])return;
    active.tabIndex=-1;
    active=enabled[next];
    active.tabIndex=0;
    active.focus({preventScroll:true});
    active.scrollIntoView({block:"nearest"});
  };
  function place(){
    const r=button.getBoundingClientRect(),view=window.visualViewport;
    const top=(view?.offsetTop||0)+12,bottom=top+(view?.height||innerHeight)-24;
    const left=(view?.offsetLeft||0)+12,width=(view?.width||innerWidth)-24;
    const above=r.top-top-6,below=bottom-r.bottom-6;
    menu.style.width=Math.min(width,Math.max(260,r.width))+"px";
    menu.style.left=Math.max(left,Math.min(r.left,left+width-menu.offsetWidth))+"px";
    menu.style.maxHeight=Math.min(420,(bottom-top)*.55,Math.max(above,below,120))+"px";
    const y=below>=menu.offsetHeight||below>=above?r.bottom+6:r.top-6-menu.offsetHeight;
    menu.style.top=Math.max(top,Math.min(y,bottom-menu.offsetHeight))+"px";
    menu.scrollTop=active.offsetTop-(menu.clientHeight-active.offsetHeight)/2;
  }
  button.setAttribute("aria-expanded","true");
  document.body.append(menu);
  menu.showModal();
  place();
  window.addEventListener("resize",place);
  window.visualViewport?.addEventListener("resize",place);
}

let selWeek=null;
const weeks=Array.from({length:Math.ceil(DAYS/7)},(_,i)=>({
  value:i+1,title:shortDay(i*7)+" – "+shortDay(Math.min(DAYS-1,i*7+6))
}));
const showWeek=schedulePicker($("wkSel"),"Неделя плана",weeks,currentWeek(),w=>{selWeek=w;renderSchedule()});
function currentWeek(){return Math.floor(Math.min(Math.max(0,todayP()),DAYS-1)/7)+1}
function renderSchedule(){
  const w=selWeek||currentWeek(), max=Math.ceil(DAYS/7);
  showWeek(w); $("wkPrev").disabled=w<=1; $("wkNext").disabled=w>=max;
  const box=$("sched");box.textContent="";
  const rs=Object.fromEntries(KEYS.map(k=>[k,readSet(k)]));
  for(let i=0;i<7;i++){
    const p=(w-1)*7+i; if(p>=DAYS)break;
    const row=el("div","srow"+(p===todayP()?" snext":""));
    row.append(el("div","sday",(p===todayP()?"Сегодня · ":"")+dayLabel(p)));
    KEYS.forEach(k=>{
      const x=part(k,p), done=rs[k].has(p);
      const item=el("div","sitem"+(done?" sdone":""));
      const a=readingLeaf(x,"sref");a.title=FULL[x.book]||x.book;
      a.append(el("span","stag",T[k].short),...(x.segments?passageRefs(x):[el("span",null,refStr(x))]));
      const c=el("button","scheck");c.type="button";
      c.setAttribute("aria-pressed",done?"true":"false");
      c.setAttribute("aria-label",(done?"Снять отметку: ":"Отметить прочитанным: ")+T[k].label+", "+dayLabel(p));
      c.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      schedCheck(c,k,p,done);
      item.append(a,c);row.append(item);
    });
    box.append(row);
  }
}
$("wkPrev").addEventListener("click",()=>{selWeek=Math.max(1,(selWeek||currentWeek())-1);renderSchedule()});
$("wkNext").addEventListener("click",()=>{selWeek=Math.min(Math.ceil(DAYS/7),(selWeek||currentWeek())+1);renderSchedule()});

/* ---------- actions ---------- */
let toastT;
function dismissReadingToast(){clearTimeout(toastT);$("toast").hidden=true}
function toast(msg,action){
  const t=$("toast");t.textContent="";t.append(el("span",null,msg));
  if(action){const b=el("button","toastbtn",action.label);b.type="button";b.addEventListener("click",()=>{t.hidden=true;action.fn()});t.append(b)}
  t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,Math.max(action?6000:3500,msg.length*55));
}
/* Reuse the same celebration as the profile's Save button, at the confirmed tap. */
function readingTapFeedback(btn){
  if(!btn.matches(".tbtn,.nextmark")||reduceMotion())return;
  const r=btn.getBoundingClientRect();
  if(!r.width||!r.height)return;
  if(!btn.closest(".home-plan"))burst(r.left+r.width/2,r.top+r.height/2,30,undefined,false,true);
  vibrate([30,40,30]);
}
/* two taps to confirm: first tap arms the button, second tap within 4 s confirms */
function confirmTap(btn,armedText,fn){
  btn.addEventListener("click",()=>{
    if(btn.closest(".reading-page-turn"))return;
    if(btn.dataset.armed){clearTimeout(btn._t);delete btn.dataset.armed;btn.classList.remove("armed");readingTapFeedback(btn);fn();return}
    btn.dataset.armed="1";btn.classList.add("armed");vibrate(12);
    const orig=btn.innerHTML;
    if(armedText)btn.textContent=armedText;else toast("Нажмите ещё раз, чтобы отметить прочитанным");
    btn._t=setTimeout(()=>{delete btn.dataset.armed;btn.classList.remove("armed");btn.innerHTML=orig},4000);
  });
}
function markOnTap(btn,armedText,mark){
  if(!window.VSloveReaderMode?.isClassic()){
    confirmTap(btn,armedText,mark);
    return;
  }
  btn.addEventListener("click",function applyMark(){
    if(btn.closest(".reading-page-turn"))return;
    btn.removeEventListener("click",applyMark);
    mark();
  });
}
/* undo: restores the exact state from before the last mark */
let undoSnap=null;
function undoLast(){
  if(!undoSnap)return;
  markReadingPageReverse(SCHED.id,undoSnap.k);
  state=undoSnap.state;undoSnap=null;
  chestQueue=[];$("chest").hidden=true;$("celebrate").hidden=true;
  cancelReadingSparks();save();render();
}
function undoMark(k,p){
  if(undoSnap&&undoSnap.k===k&&undoSnap.p===p)return undoLast();
  unmark(k,p);
}

const {IC,medalSvg}=window.OgonekAwardVisual;
const quizRight=()=>Object.values(state.quiz||{}).filter(x=>x&&x.ok&&(x.first||(x.first===undefined&&x.pick!==undefined))).length;
// книга прочитана: в её дорожке пройден последний день с этой книгой (книги нет в расписании — награды нет)
function bookLast(b){for(const k of KEYS){let L=-1;PLAN.forEach((d,i)=>{if(dayParts(d,k).some(([book])=>book===b)&&(L<0||i===L+1))L=i});if(L>=0)return {k,L}}return null}
const bookDone=b=>{const x=bookLast(b);return !!x&&nextP(x.k)>x.L};
const AWARD_GROUPS={
  streak:{name:"Серии чтения",reason:"За регулярное чтение"},
  books:{name:"Книги Библии",reason:"За чтение Библии"},
  quiz:{name:"Вопросы",reason:"За ответы на вопросы"},
  plan:{name:"Расписание",reason:"За чтение по расписанию"}
};
const AWARDS=[
  {id:"s3",group:"streak",name:"Первая искра",desc:"3 дня подряд",tier:"bronze",icon:IC.flame("3"),ok:()=>state.best>=3},
  {id:"s7",group:"streak",name:"Неделя",desc:"7 дней подряд",tier:"silver",icon:IC.flame("7"),ok:()=>state.best>=7},
  {id:"s30",group:"streak",name:"Месяц",desc:"30 дней подряд",tier:"gold",icon:IC.flame("30"),ok:()=>state.best>=30},
  {id:"s100",group:"streak",name:"Сто дней",desc:"100 дней подряд",tier:"ruby",icon:IC.flame("100"),ok:()=>state.best>=100},
  {id:"s364",group:"streak",name:"Год без пропусков",desc:"364 дня подряд",tier:"flame",icon:IC.flame("364"),ok:()=>state.best>=364},
  {id:"mt",group:"books",name:"Матфей",desc:"Прочитано Евангелие по Матфею",tier:"blue",icon:IC.book(),book:"Мф.",ok:()=>bookDone("Мф.")},
  {id:"gosp",group:"books",name:"Четыре Евангелия",desc:"Прочитаны все четыре Евангелия",tier:"violet",icon:IC.gospels(),book:"Ин.",ok:()=>["Мф.","Мк.","Лк.","Ин."].every(bookDone)},
  {id:"acts",group:"books",name:"Деяния",desc:"Прочитана книга Деяний",tier:"ruby",icon:IC.fire3(),book:"Деян.",ok:()=>bookDone("Деян.")},
  {id:"gen",group:"books",name:"Бытие",desc:"Прочитана книга Бытия",tier:"gold",icon:IC.sun(),book:"Быт.",ok:()=>bookDone("Быт.")},
  {id:"pent",group:"books",name:"Пятикнижие",desc:"Прочитаны пять книг Моисея",tier:"silver",icon:IC.tablets(),book:"Втор.",ok:()=>["Быт.","Исх.","Лев.","Числ.","Втор."].every(bookDone)},
  {id:"ruth",group:"books",name:"Судьи и Руфь",desc:"Прочитаны книги Судей и Руфь",tier:"green",icon:IC.wheat(),book:"Руфь",ok:()=>bookDone("Суд.")&&bookDone("Руфь")},
  {id:"quiz10",group:"quiz",name:"Знаток текста",desc:"10 верных ответов с первого раза",tier:"blue",icon:IC.quiz(),ok:()=>quizRight()>=10},
  {id:"year",group:"plan",name:"Первый год плана",desc:"Прочитаны первые 364 дня плана",tier:"gold",icon:IC.crown(),ok:()=>KEYS.every(k=>state[k].read.length>=(SCHED.spb?Math.min(364,DAYS):DAYS))},
  {id:"bible",group:"plan",name:"Вся Библия",desc:"Прочитаны все 728 дней плана",tier:"flame",icon:IC.bible(),ok:()=>KEYS.every(k=>state[k].read.length>=DAYS)}
];
if(!SCHED.spb){const y=AWARDS.find(a=>a.id==="year");if(y){y.name="Расписание пройдено";y.desc="Прочитаны все дни расписания «"+SCHED.name+"»"}}
function awards(){return AWARDS.filter(a=>!a.book||bookLast(a.book)).filter(a=>a.id!=="quiz10"||SCHED.spb||quizRight()>0).filter(a=>a.id!=="bible"||SCHED.spb).map(a=>Object.assign({},a,{ok:a.ok()}))}

/* new award → chest pops up; tap to open it and reveal the medal */
let chestQueue=[];
// One shared queue for every reading plan, including several books in one day.
let bkQueue=[],bkTimer=0,bkActive=null;
function checkAwards(){
  if(!state.seenAwards)state.seenAwards=[];
  const fresh=AWARDS.filter(a=>a.ok()&&!state.seenAwards.includes(a.id));
  if(!fresh.length)return;
  fresh.forEach(a=>{state.seenAwards.push(a.id);if(!window.VSloveReaderMode?.isClassic())chestQueue.push(a)});
  save();
  showChest();
}
function showChest(){if(window.VSloveReaderMode?.isClassic())return;
  const ov=$("chest");
  if(!ov.hidden||!$("celebrate").hidden||!chestQueue.length||bkQueue.length||bkActive||document.querySelector(".bkcel,.celov"))return;
  const a=chestQueue[0];
  ov.classList.remove("open");
  $("chestTitle").textContent="Новая награда";
  $("chestDesc").textContent=AWARD_GROUPS[a.group].reason;
  $("chestMedal").innerHTML=medalSvg(a,140);
  $("chestBtn").textContent="Открыть сундук";
  $("toast").hidden=true;ov.hidden=false;$("chestBtn").focus();
  vibrate([30,40,30]);
}
$("chestBtn").addEventListener("click",()=>{
  const ov=$("chest");
  if(!ov.classList.contains("open")){
    ov.classList.add("open");
    const a=chestQueue[0];
    $("chestTitle").textContent=a.name;
    $("chestDesc").textContent=a.desc;
    $("chestBtn").textContent=chestQueue.length>1?"Следующая награда":"Забрать награду";
    vibrate([80,50,80,50,200]);
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      const r=$("chestArt").getBoundingClientRect();
      burst(r.left+r.width/2,r.top+r.height*.4,32,["#ffbe48","#ffdd84","#fff","#72c5ff"]);
    }
  }else{
    chestQueue.shift();ov.hidden=true;ov.classList.remove("open");
    setTimeout(showChest,250);
  }
});

function complete(k,pp,sourceButton){
  const st=state[k], p=(pp==null?nextP(k):pp); if(p>=DAYS||readSet(k).has(p))return;
  const mainReading=isMainFlamePlan(SCHED.id);
  const sparkSource=mainReading?readingSparkSource(sourceButton,$("heroFlame")):null;
  undoSnap={state:JSON.parse(JSON.stringify(state)),k,p};const bkB=bkSnap();
  const previousPage=nextP(k),shelfBefore=SCHED.ms?null:shelfCounts();
  const t=today(),bothBefore=bothSet().has(t);
  st.log.push({d:t,p}); st.read.push(p);
  try{if(!SCHED.ms)autoRepair()}catch(e){console.warn(e)} // дочитали вчерашнее — серия возвращается до подсчёта праздника
  let gain=XP_PART;
  const bothNow=!bothBefore&&bothSet().has(t);
  const common=streak();
  state.best=Math.max(state.best,common);
  if(bothNow)gain+=XP_BOTH;
  state.xp+=gain;
  markReadingPageTurn(SCHED.id,k,previousPage);
  save(); render();readingPageTurns.delete(SCHED.id+"|"+k);
  dismissReadingToast();
  if(mainReading)flyReadingSparks(sparkSource,$("heroFlame"),mainFlameLevel());
  try{bkCheck(bkB);bkRecoverToday()}catch(e){console.warn(e)}
  checkAwards();shelfAfterReading(shelfBefore);
  try{askVerseSoon(k,p,bothNow?700:1400)}catch(e){console.warn(e)}
}
function unmark(k,p){
  const st=state[k]; if(!readSet(k).has(p))return;
  markReadingPageReverse(SCHED.id,k);
  st.read=st.read.filter(x=>x!==p); st.log=st.log.filter(x=>x.p!==p);
  state.xp=Math.max(0,state.xp-XP_PART);
  cancelReadingSparks();save(); render();
}
$("celebUndo").addEventListener("click",undoLast);
$("celebClose").addEventListener("click",()=>{$("celebrate").hidden=true;setTimeout(showChest,250)});





/* ---------- Алмазы: награда за знание текста и повторение ---------- */
const GEM_UNLOCK=10, GEM_N=10;
function gemReward(right,last,streak){
  const base=right>=10?5:right===9?4:right===8?3:right===7?2:0;
  const improvement=right>=7&&Number.isInteger(last)&&right>last?1:0;
  const next=right>=7?(streak||0)+1:0;
  const bonus=next>0&&next%5===0?3:0;
  return {base,improvement,bonus,next,total:base+improvement+bonus};
}
// Отрывки цитат из служения Уитнесса Ли; начальный перечень для проверки.
// Полный текст Восстановительного перевода и ссылки на точные стихи
// существующих вопросов требуют отдельной редакторской сверки.
// Источник: предоставленный владельцем PDF «В Слове. Важные стихи. Ветхий и Новый Завет».
const GEM_MATCH_VERSES=window.OgonekImportantVerses||[];
const GEM_LOCAL_TEXT=new Map(GEM_MATCH_VERSES.filter(v=>typeof v.text==="string"&&v.text.trim()).map(v=>[v.book+" "+v.cv,v.text]));
// Existing dev runs may contain references only from the retired online experiment.
function gemLocalMatch(it){
  if(!it||it.kind!=="match")return it||null;
  if(!Array.isArray(it.verses)||it.verses.length!==3)return null;
  const verses=it.verses.map(v=>({...v,text:GEM_LOCAL_TEXT.get(v.book+" "+v.cv)}));
  if(verses.some(v=>!v.text)||new Set(verses.map(v=>v.text.trim())).size!==3)return null;
  return {...it,verses};
}
const GEM_LEGACY_REFS=["Мф. 5:3","Мф. 5:8","Мф. 16:18","Ин. 14:6","Ин. 15:5","Ин. 1:14","Мф. 1:21","Мф. 2:15","Мф. 3:17","Мф. 4:4","Быт. 1:26","Быт. 2:7","Быт. 3:15"];
function gemMatchPool(verses,readVerse,used,cycleId=(id)=>id){
  const keyOf=v=>v.book+" "+v.cv;
  const legacyIndex=new Map(GEM_LEGACY_REFS.map((v,i)=>[v,i]));
  const eligible=verses.map((v,i)=>({v,i})).filter(x=>typeof x.v.text==="string"&&x.v.text.trim()&&readVerse(x.v));
  const out=[],seen=new Set(),n=eligible.length;
  const add=(a,b,c)=>{
    if(a===b||a===c||b===c)return;
    const triple=[eligible[a],eligible[b],eligible[c]].sort((x,y)=>x.i-y.i);
    if(new Set(triple.map(x=>x.v.text.trim())).size!==3)return;
    const key=triple.map(x=>x.i).join("-"),baseId="match-pdf-v1-"+key,id=cycleId(baseId,triple.map(x=>x.v.book));
    if(seen.has(id)||used.has(id))return;seen.add(id);
    const old=triple.map(x=>legacyIndex.get(keyOf(x.v)));
    if(id===baseId&&old.every(Number.isInteger)){
      const k=old.sort((x,y)=>x-y).join("-");
      const legacyId=k==="0-1-2"?"match-v1-0":k==="3-4-5"?"match-v1-1":"match-v2-"+k;
      if(used.has(legacyId))return;
    }
    out.push({id,b:4,kind:"match",verses:triple.map(({v})=>({book:v.book,cv:v.cv,text:v.text}))});
  };
  if(n<=16){
    for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++)add(a,b,c);
  }else{
    // Линейное число сочетаний вместо миллионов троек при прочтении всей Библии.
    const d=Math.floor(n/3);
    for(let a=0;a<n;a++)for(const [x,y] of [[1,2],[1,3],[2,4],[3,7],[d,2*d],[d+1,2*d+2],[5,11],[7,13]])add(a,(a+x)%n,(a+y)%n);
  }
  return out;
}
function gemComposition(pool){
  return {chapter:pool.filter(x=>x.b===3),text:pool.filter(x=>x.b===1||x.b===2),match:pool.filter(x=>x.kind==="match")};
}
function gemReady(groups){return groups.chapter.length>=1&&groups.text.length>=7&&groups.match.length>=2}
function gemPick(groups){
  if(!gemReady(groups))return [];
  const matches=gemShuffle(groups.match),first=matches[0];
  const refs=new Set(first.verses.map(v=>v.book+" "+v.cv));
  // По возможности шесть разных стихов в двух заданиях.
  const overlap=q=>q.verses.filter(v=>refs.has(v.book+" "+v.cv)).length;
  const second=matches.slice(1).sort((a,b)=>overlap(a)-overlap(b))[0];
  const text=gemShuffle(groups.text).slice(0,7);
  return [...text.slice(0,3),first,second,...text.slice(3,6),gemShuffle(groups.chapter)[0],text[6]];
}
function gemShuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function chapRange(ref){let m=/^(\d+):\d+[–—-](\d+):\d+$/.exec(ref);if(m)return [+m[1],+m[2]];m=/^(\d+)[–—-](\d+)$/.exec(ref);if(m)return [+m[1],+m[2]];const a=parseInt(ref,10)||1;return [a,a]}
// Сопоставляем вопросы с прочитанными стихами, а не с номером дня текущего плана.
// Идентификаторы вопросов первого и второго банков остаются прежними.
const GEM_OFFSETS=Object.fromEntries(BOOKS.map(b=>{const off=[0];b.v.forEach(n=>off.push(off[off.length-1]+n));return [b.a,off]}));
function gemSpan(book,ref){
  const b=BOOK[book],o=GEM_OFFSETS[book];if(!b||!o)return null;
  const m=/^(\d+)(?::(\d+))?(?:[–—-](\d+)(?::(\d+))?)?$/.exec(String(ref||"").replace(/\s/g,""));if(!m)return null;
  const c1=+m[1],v1=m[2]?+m[2]:1;
  let c2=c1,v2=m[2]?v1:b.v[c1-1];
  if(m[3]){if(m[4]){c2=+m[3];v2=+m[4]}else if(m[2])v2=+m[3];else{c2=+m[3];v2=b.v[c2-1]}}
  if(c1<1||c2<c1||c2>b.v.length||v1<1||v1>b.v[c1-1]||v2<1||v2>b.v[c2-1])return null;
  const from=o[c1-1]+v1-1,to=o[c2-1]+v2;
  return from<to?[from,to]:null;
}
// A new testament cycle unlocks questions only for passages actually reread.
function gemReadCoverage(){
  const cycles=shelfReading(),bits={},ordinal=Object.fromEntries(["ot","nt"].map(t=>[t,cycles.testaments.get(t).done.length]));
  function scan(sched,st){
    if(!sched||sched.ms||!st)return;
    const days=new Map();
    for(const k of sched.keys){
      const log=new Map((st[k]?.log||[]).map(e=>[e.p,e.d]));
      for(const p of new Set(st[k]?.read||[])){
        const d=sched.plan[p];if(!d)continue;
        const day=log.get(p)||"legacy-"+k+"-"+p;
        if(!days.has(day))days.set(day,new Map());
        const covered=days.get(day);
        for(const [book,ref] of dayParts(d,k)){
          const span=gemSpan(book,ref);if(!span)continue;
          if(!covered.has(book))covered.set(book,new Set());
          const seen=covered.get(book);for(let i=span[0];i<span[1];i++)seen.add(i);
        }
      }
    }
    for(const covered of days.values())for(const [book,seen] of covered){
      if(!bits[book])bits[book]=new Uint32Array(GEM_OFFSETS[book].at(-1));
      for(const i of seen)bits[book][i]++;
    }
  }
  scan(SCHED,state);
  for(const [id,st] of Object.entries(state.plans||{})){
    if(id===SCHED.id||!st||(!st.def&&id!=="spb"))continue;
    try{scan(buildSched(st.def||{id}),st)}catch(e){}
  }
  const prefix={};
  for(const b of BOOKS){
    const archived=cycles.books.get(b.a)?.done.filter(x=>x.archived).length||0;
    const values=bits[b.a],required=ordinal[b.t]+1,missing=new Uint32Array(GEM_OFFSETS[b.a].at(-1)+1);
    for(let i=0;i<missing.length-1;i++)missing[i+1]=missing[i]+((values?.[i]||0)+archived>=required?0:1);
    prefix[b.a]=missing;
  }
  const read=(book,ref)=>{const span=gemSpan(book,ref),p=prefix[book];return !!(span&&p&&p[span[0]]===p[span[1]])};
  read.cycle=book=>ordinal[BOOK[book]?.t]||0;
  read.id=(id,books)=>{const tags=[...new Set(books.map(b=>BOOK[b]?.t).filter(Boolean))].sort().map(t=>ordinal[t]?t+ordinal[t]:"").filter(Boolean);return tags.length?id+"~"+tags.join("-"):id};
  return read;
}
function chaptersDone(read=gemReadCoverage()){
  let count=0;for(const b of BOOKS)for(let c=1;c<=b.v.length;c++)if(read(b.a,String(c)))count++;return count;
}
function chapterQuestions(read,used){
  const out=[];
  for(const b of BOOKS)for(let c=1;c<=b.v.length;c++){
    const key=b.t+"|"+b.a+"|"+c,id=read.id?read.id("3-"+key,[b.a]):"3-"+key,q=QCH[key];
    if(!q||used.has(id)||!read(b.a,String(c)))continue;
    const near=[];for(let d=-4;d<=4;d++){const x=c+d;if(d&&x>=1&&x<=b.v.length)near.push(x)}
    const w=shuffled(near,c*7+b.a.length).slice(0,2);
    if(w.length===2)out.push({id,b:3,chap:{book:b.a,c},q:[q,"Глава "+c,"Глава "+w[0],"Глава "+w[1]]});
  }
  return out;
}
function gemPool(read=gemReadCoverage()){
  const used=new Set(state.gems.used),out=[];
  for(let p=0;p<PLAN_SPB.length;p++){
    const d=PLAN_SPB[p];
    for(const k of ["nt","ot"]){
      const bi=k==="nt"?0:2,book=d[bi],ref=d[bi+1];
      if(!read(book,ref))continue;
      for(const [b,Q] of [[2,window.QUIZ2_D||{}],[1,window.QUIZ_D||{}]]){
        const id=read.id?read.id(b+"-"+k+"-"+p,[book]):b+"-"+k+"-"+p,q=Q[p]&&Q[p][k];
        if(Array.isArray(q)&&q.length>=4&&new Set(q.slice(1,4)).size===3&&!used.has(id))out.push({id,b,k,p,sourceRef:{book,ref},q});
      }
    }
  }
  out.push(...chapterQuestions(read,used));
  out.push(...gemMatchPool(GEM_MATCH_VERSES,v=>read(v.book,v.cv),used,read.id));
  return out;
}
function gemIsCurrentTest(run){
  return !!(run&&Array.isArray(run.qs)&&run.qs.map(x=>x.kind==="match"?"M":x.b===3?"C":"T").join("")==="TTTMMTTTCT");
}
function gemWrongCount(run){return run.res.filter(x=>x===false).length}
function gemFailed(run){return !!(run&&!run.review&&gemWrongCount(run)>=4)}
function gemReleaseUnanswered(g,run){
  const unused=new Set(run.qs.slice(run.res.length).map(x=>x.id));
  g.used=g.used.filter(id=>!unused.has(id));
}
function gemRecordFailure(g,run){
  gemReleaseUnanswered(g,run);
  delete g.retry;
  g.lastScore=run.res.filter(Boolean).length;
  g.lastIncomplete=run.res.length<run.qs.length;
  g.successStreak=0;g.step=0;g.tests++;
  delete g.active;delete g.open;
}
function gemDiscardUnanswered(){
  const g=state.gems,run=g.active;if(!run)return;
  // Отвеченные задания остаются использованными; незаданные возвращаем в запас.
  gemReleaseUnanswered(g,run);delete g.active;delete g.open;save();
}
function gemPending(){const g=state.gems;return Object.keys(g.review||{}).filter(id=>gemLocalMatch(g.review[id])&&!(g.corrected||{})[id]);}
function gemButton(label,fn,cls="btn-gem"){const b=el("button",cls,label);b.type="button";b.addEventListener("click",fn);return b}
const verseKnowledge=window.OgonekVerseKnowledge;
function knowledgeCount(){return verseKnowledge.count(GEM_MATCH_VERSES,state.verseKnowledge.mastered)}
function knowledgeAvailableVerses(read=gemReadCoverage()){
  return verseKnowledge.bank(GEM_MATCH_VERSES).map(v=>({...v,readingCycle:read.cycle(v.book)})).filter(v=>read(v.book,v.cv)||(!v.readingCycle&&knowledgeLevel(v)>1));
}
function knowledgeRewardIcon(){const icon=el("span","knowledge-reward-icon");icon.setAttribute("aria-hidden","true");return icon}
let rubyCelebrationTimer=null;
function celebrateRubyGain(gain){
  if(!(gain>0))return;
  clearTimeout(rubyCelebrationTimer);
  document.querySelector(".ruby-earned-overlay")?.remove();
  const overlay=el("div","ruby-earned-overlay"+(reduceMotion()?" ruby-earned-static":""));
  overlay.setAttribute("role","status");
  overlay.setAttribute("aria-live","polite");
  const scene=el("div","ruby-earned-scene"),halo=el("div","ruby-earned-halo");
  halo.setAttribute("aria-hidden","true");
  const art=el("div","ruby-earned-art"),stone=el("div","ruby-earned-stone");
  stone.append(knowledgeRewardIcon());art.append(stone,el("span","ruby-earned-glint","✦"));
  art.setAttribute("aria-hidden","true");
  const particles=el("div","ruby-earned-particles");particles.setAttribute("aria-hidden","true");
  if(!reduceMotion())for(let i=0;i<12;i++){
    const p=el("i","ruby-earned-particle"),angle=i*Math.PI*2/12,radius=75+(i%5)*14;
    p.style.setProperty("--dx",Math.round(Math.cos(angle)*radius)+"px");
    p.style.setProperty("--dy",Math.round(Math.sin(angle)*radius)+"px");
    p.style.setProperty("--delay",(i%6)*45+"ms");
    p.style.setProperty("--spin",(i%2?1:-1)*(110+i*10)+"deg");
    p.style.setProperty("--spark",["#b44935","#e18b60","#faf0d8","#deb982"][i%4]);
    particles.append(p);
  }
  scene.append(halo,particles,art,el("div","ruby-earned-title",gain===1?"Рубин получен!":"Рубины получены!"),el("div","ruby-earned-count","+"+gain+" "+plural(gain,"рубин","рубина","рубинов")));
  overlay.append(scene);document.body.append(overlay);
  rubyCelebrationTimer=setTimeout(()=>{overlay.remove();rubyCelebrationTimer=null},reduceMotion()?2100:2850);
  vibrate([45,50,80]);
}
function knowledgeCycleKey(v){const k=verseKnowledge.key(v);return v.readingCycle?k+"~"+v.readingCycle:k}
function knowledgeLevel(v){
  const k=knowledgeCycleKey(v),p=state.verseKnowledge;
  if((p.mastered||[]).includes(k))return 4;
  return (p.levels||{})[k]||1;
}
function knowledgeAdvance(verses,stage){
  const p=state.verseKnowledge;p.levels=p.levels||{};
  let gain=0;
  verses.forEach(v=>{
    const k=knowledgeCycleKey(v),base=verseKnowledge.key(v);
    if(stage===3){
      p.mastered=p.mastered||[];if(!p.mastered.includes(base)){p.mastered.push(base);gain++}
      if(!p.mastered.includes(k))p.mastered.push(k);
      delete p.levels[k];
    }else if(knowledgeLevel(v)===stage)p.levels[k]=stage+1;
  });
  save();return gain;
}
function knowledgeOpenStage(stage){
  const all=knowledgeAvailableVerses(),pool=all.filter(v=>knowledgeLevel(v)===stage);
  if(!pool.length){toast(stage===1?"Все стихи уже распределены по следующим этапам":"Пока нет стихов для этого этапа");return}
  if(stage===1){
    const width=Math.min(520,window.innerWidth),height=window.visualViewport?.height||window.innerHeight;
    const maxChars=Math.max(410,Math.min(600,Math.round(520*(width/390)*(height/730))));
    const vv=verseKnowledge.round(pool,[],Math.random,{maxChars});
    if(vv.length!==verseKnowledge.SIZE){toast("Для сопоставления нужно 5 стихов. Сейчас доступно: "+pool.length);return}
    knowledgeStage(1,vv);return;
  }
  knowledgeStage(stage,pool.slice(0,5));
}
function startVerseKnowledge(){knowledgeOpenStage(1)}
function knowledgeNormalize(s){return String(s||"").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[.,;:!?«»"“”'()]/g," ").replace(/\\s+/g," ").trim()}
function knowledgeRef(s){return knowledgeNormalize(s).replace(/[.\\s]/g,"").replace(/[–—]/g,"-")}
function knowledgeStage(stage,verses){
  state.verseKnowledge.progress={stage,verses};save();
  openGem({knowledge:true,stage,verses,qs:[{kind:stage===1?"match":"knowledge-input",id:"knowledge-"+stage,verses}],res:[],review:false});
}
function knowledgeVerseCard(v){
  const card=el("article","knowledge-learned-verse");
  card.append(el("b","knowledge-learned-ref",v.book+" "+v.cv),el("p","knowledge-learned-text",v.text));
  return card;
}
function renderLibraryVerses(){
  const section=$("libraryVerses");if(!section)return;
  section.querySelector(".library-verses-count").textContent=String(knowledgeCount());
  if(!section.open)return;
  const known=new Set(state.verseKnowledge.mastered||[]);
  const verses=verseKnowledge.bank(GEM_MATCH_VERSES).filter(v=>known.has(verseKnowledge.key(v)));
  const list=section.querySelector(".library-verses-list");
  list.replaceChildren();
  if(!verses.length){list.append(el("p","library-verses-empty","Здесь появятся стихи, которые вы выучите на всех трёх этапах."));return}
  let book=null;
  for(const v of verses){
    if(book!==v.book){book=v.book;list.append(el("h3","library-verses-book",FULL[book]||book))}
    list.append(knowledgeVerseCard(v));
  }
}
function libraryVersesSection(open=false){
  const section=el("details","library-verses");section.id="libraryVerses";section.open=open;
  const summary=el("summary","library-verses-summary"),classic=window.VSloveReaderMode?.isClassic();
  const art=classic?icoEl("book"):el("span","library-verses-art");
  art.setAttribute("aria-hidden","true");
  if(!classic)art.append(el("span","library-verses-pages"),el("span","library-verses-bookmark"));
  const copy=el("span","library-verses-copy");copy.append(el("b",null,"Мои стихи"),el("span",null,"Выученные места Писания"));
  const tail=el("span","library-verses-tail");tail.append(el("span","library-verses-count",String(knowledgeCount())),el("span","library-verses-chevron"));
  summary.append(art,copy,tail);section.append(summary,el("div","library-verses-list"));
  section.addEventListener("toggle",()=>{if(section.open)renderLibraryVerses()});
  return section;
}
function showLearnedVerses(){
  closeGem();setPage("awards");
  const section=$("libraryVerses");if(!section)return;
  section.open=true;renderLibraryVerses();
  requestAnimationFrame(()=>{if(curPage!=="awards"||!section.isConnected)return;section.querySelector("summary")?.focus({preventScroll:true});section.scrollIntoView({block:"start",behavior:"auto"})});
}
function knowledgeInput(sheet,r,it){
  const stage=r.stage,verses=it.verses;
  sheet.classList.add("gem-knowledge-sheet","gem-knowledge-input-sheet");
  const progress=el("div","knowledge-steps");
  ["Стихи","Ссылки","Слова"].forEach((name,i)=>{
    const step=el("span",i+1===stage?"current":i+1<stage?"complete":"",String(i+1)+" · "+name);
    progress.append(step);
  });sheet.append(progress);
  sheet.append(el("p","hint",stage===2?"Посмотрите на стих и напишите его место в Библии.":"Напишите любые 5 слов из стиха в любом порядке. Если слов меньше пяти, введите весь стих. Лишние слова не учитываются."));
  const form=el("form","knowledge-answer-form"),inputs=[];
  verses.forEach((v,i)=>{
    const card=el("div","knowledge-answer-card");
    card.append(el("div","knowledge-answer-number","Стих "+(i+1)+" из "+verses.length));
    card.append(el("div","knowledge-answer-prompt",stage===2?v.text:v.book+" "+v.cv));
    const required=stage===3?verseKnowledge.wordProgress(v.text,"").required:0;
    const input=el("input","knowledge-answer-input");input.type="text";input.autocomplete="off";input.spellcheck=false;input.placeholder=stage===2?"Например: Ин. 3:16":required<5?"Введите стих целиком":"Любые 5 слов в любом порядке";input.required=true;
    input.setAttribute("aria-label",stage===2?"Ссылка на стих "+(i+1):"Слова стиха "+(i+1));inputs.push(input);
    const answerRow=stage===2?el("div","knowledge-reference-row"):null;
    if(answerRow)answerRow.append(input);else card.append(input);
    if(stage===2){
      const status=el("div","knowledge-single-status");status.setAttribute("role","status");
      const verify=gemButton("Проверить",()=>checkSingle(),"knowledge-single-check");
      function checkSingle(){
        if(input.disabled)return;
        const key=knowledgeCycleKey(v),progress=state.verseKnowledge;
        progress.refAttempts=progress.refAttempts||{};
        const ok=knowledgeRef(input.value)===knowledgeRef(v.book+" "+v.cv);
        input.classList.toggle("knowledge-answer-wrong",!ok);
        input.classList.toggle("knowledge-answer-right",ok);
        if(!ok){
          const attempts=(progress.refAttempts[key]||0)+1;
          if(attempts>=2){
            delete progress.refAttempts[key];
            progress.levels=progress.levels||{};
            progress.levels[key]=1;
            input.disabled=true;verify.disabled=true;
            verify.textContent="↩ Этап 1";
            status.textContent="Две ошибки. Этот стих возвращён на первый этап — сопоставление стиха и ссылки.";
            status.classList.add("is-returned");
            save();renderGems();
          }else{
            progress.refAttempts[key]=attempts;
            status.textContent="Неверная ссылка. Осталась одна попытка.";
            save();
          }
          vibrate([120]);return;
        }
        delete progress.refAttempts[key];
        knowledgeAdvance([v],2);input.disabled=true;verify.disabled=true;
        verify.innerHTML=CHECK_SVG+"Верно";status.textContent="Верно! Стих перешёл на третий этап.";
        status.classList.add("is-correct");card.classList.add("knowledge-card-correct");
        vibrate([60,35,90]);
        const rect=card.getBoundingClientRect();burst(rect.left+rect.width/2,rect.top+rect.height/2,28);
        renderGems();
      }
      input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();checkSingle()}});
      answerRow.append(verify);card.append(answerRow,status);
    }
    if(stage===3){
      const counter=el("div","knowledge-word-counter","0/"+required);
      counter.setAttribute("role","status");counter.setAttribute("aria-label","Правильных слов: 0 из "+required);
      input.addEventListener("input",()=>{
        const progress=verseKnowledge.wordProgress(v.text,input.value),n=progress.correct;
        counter.textContent=n+"/"+required;counter.classList.toggle("has-words",n>0);counter.classList.toggle("complete",progress.complete);
        counter.setAttribute("aria-label","Правильных слов: "+n+" из "+required);
        input.classList.toggle("knowledge-answer-right",progress.complete);
        input.classList.remove("knowledge-answer-wrong");
      });
      card.append(counter);
    }
    form.append(card);
  });
  if(stage===2){
    sheet.append(form,gemButton("Перейти к этапу 3",()=>knowledgeOpenStage(3),"btn-main"));
    return;
  }
  const result=el("p","knowledge-answer-result");result.setAttribute("role","status");
  const submit=gemButton("Проверить ответы",()=>{},"btn-main");submit.type="submit";
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const correct=[],failures=[];
    verses.forEach((v,i)=>{
      if(inputs[i].disabled)return;
      const answer=inputs[i].value;
      const ok=stage===2?knowledgeRef(answer)===knowledgeRef(v.book+" "+v.cv):verseKnowledge.wordsMatch(v.text,answer);
      inputs[i].classList.toggle("knowledge-answer-wrong",!ok);inputs[i].classList.toggle("knowledge-answer-right",ok);
      inputs[i].disabled=ok;if(ok)correct.push(v);else failures.push(i+1);
    });
    const gain=knowledgeAdvance(correct,stage);
    if(gain){renderGems();celebrateRubyGain(gain)}else vibrate(correct.length?[30]:[120]);
    if(failures.length){
      result.textContent="Перешли дальше: "+correct.length+". Исправьте оставшиеся: "+failures.join(", ")+".";
      return;
    }
    sheet.textContent="";
    const resultTitle=el("h2",null,stage===2?"Ссылки запомнены!":"Стихи запомнены!");
    resultTitle.id="gemQuestionTitle";
    sheet.append(knowledgeRewardIcon(),resultTitle,
      el("p","hint",stage===2?"Правильные стихи перешли на третий этап.":"Вы завершили третий этап."),
      el("div","gain",stage===3?"+"+gain+" "+plural(gain,"рубин","рубина","рубинов"):correct.length+" стихов → этап 3"));
    if(stage===3){
      const heading=el("h3","knowledge-learned-heading",correct.length===1?"Выученный стих":"Выученные стихи");
      sheet.append(heading);
      correct.forEach(v=>sheet.append(knowledgeVerseCard(v)));
    }
    sheet.append(gemButton(stage===2?"Перейти к этапу 3":"Продолжить третий этап",()=>knowledgeOpenStage(3),"btn-main"),gemButton("Мои стихи",showLearnedVerses,"linkbtn"),gemButton("Все этапы",openGemMenu,"linkbtn"));
    if(!gain)renderGems();
  });
  form.append(result,submit);sheet.append(form);
}
function answerVerseKnowledge(r,it,pairs){
  if(gemRun!==r||r.feedback)return;
  const ids=it.verses.map((_,i)=>i),correct=ids.filter(i=>pairs[i]===i).map(i=>it.verses[i]);
  knowledgeAdvance(correct,1);
  r.feedback={ok:correct.length===verseKnowledge.SIZE,right:correct.length};
  drawGemQ();vibrate(correct.length?[30]:[160]);
}
function gemArt(type){
  const art=el("span","gem-art gem-art-"+type);
  art.setAttribute("aria-hidden","true");
  return art;
}
function gemBalances(){
  const balances=el("div","gem-balances");
  balances.setAttribute("role","group");
  balances.setAttribute("aria-label","Мои камни");
  for(const type of ["diamond","ruby"]){
    const item=el("div","gem-balance"),count=el("strong","gem-balance-count"),label=el("span","gem-balance-label");
    count.id="gemTotal-"+type;
    label.id="gemLabel-"+type;
    item.append(gemArt(type),count,label);
    balances.append(item);
  }
  return balances;
}
function gemTabs(selected){
  const tabs=el("div","gem-tabs");
  tabs.setAttribute("role","tablist");tabs.setAttribute("aria-label","Задания");
  function select(type){
    for(const tab of tabs.children){
      const on=tab.id==="gemTab-"+type;
      tab.setAttribute("aria-selected",String(on));
      tab.tabIndex=on?0:-1;
      $(tab.getAttribute("aria-controls")).hidden=!on;
      if(on&&document.activeElement!==tab)tab.focus({preventScroll:true});
    }
    tabs.closest(".gem-menu-sheet").scrollTop=0;
  }
  for(const [type,label] of [["diamond","Тест по Библии"],["ruby","Заучивание стихов"]]){
    const tab=gemButton(label,()=>select(type),"gem-tab");
    tab.id="gemTab-"+type;tab.setAttribute("role","tab");
    tab.setAttribute("aria-controls","gemPanel-"+type);
    tab.setAttribute("aria-selected",String(selected===type));
    tab.tabIndex=selected===type?0:-1;
    tab.addEventListener("keydown",e=>{
      if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
      e.preventDefault();
      select(e.key==="Home"?"diamond":e.key==="End"?"ruby":type==="ruby"?"diamond":"ruby");
    });
    tabs.append(tab);
  }
  return tabs;
}
function gemPanel(type){
  const panel=el("section","gem-panel gem-"+type+"-section");
  panel.id="gemPanel-"+type;
  panel.setAttribute("role","tabpanel");
  panel.setAttribute("aria-labelledby","gemTab-"+type);
  panel.hidden=$("gemTab-"+type).getAttribute("aria-selected")!=="true";
  return panel;
}
function renderGems(){
  const g=state.gems,chip=$("gemChipText"),box=$("gemsBody");
  if(chip)chip.textContent=String(g.n);
  const rubyChip=$("rubyChipText"),rubies=knowledgeCount();if(rubyChip)rubyChip.textContent=String(rubies);
  $("gemChip")?.setAttribute("aria-label","Драгоценные камни. Алмазы: "+g.n+". Рубины: "+rubies+". Открыть меню");
  renderLibraryVerses();
  if(!box)return;
  $("gemTotal-diamond").textContent=g.n;
  $("gemLabel-diamond").textContent=plural(g.n,"алмаз","алмаза","алмазов");
  $("gemTotal-ruby").textContent=rubies;
  $("gemLabel-ruby").textContent=plural(rubies,"рубин","рубина","рубинов");
  const read=gemReadCoverage(),helpOpen=!!box.querySelector(".gem-help[open]");
  box.replaceChildren(diamondPanel(read,helpOpen),rubyPanel(read,rubies));
}
function gemReadingButton(){
  return gemButton("Перейти к чтению",()=>{closeGem();setPage("home")},"gem-secondary gem-reading");
}
function diamondPanel(read,helpOpen){
  const panel=gemPanel("diamond"),g=state.gems,run=g.active,pending=gemPending();
  const ch=chaptersDone(read),groups=gemComposition(gemPool(read)),ready=gemReady(groups);
  const finished=run&&(gemFailed(run)||run.res.length===run.qs.length);
  const test=el("div","gem-test-card");
  test.append(el("p","gem-intro","10 вопросов по прочитанным главам"));
  const started=run&&run.res.length>0;
  const action=gemButton(finished?"Посмотреть результат":started?"Продолжить тест":"Начать тест",startGemTest,"btn-main gem-start-test");
  action.disabled=!run&&(ch<GEM_UNLOCK||!ready);
  if(started||(!run&&ch<GEM_UNLOCK)){
    const progress=el("div","gem-progress"),bar=el("progress");
    bar.max=run?run.qs.length:GEM_UNLOCK;bar.value=run?run.res.length:ch;
    const label=run?"Отвечено":"Прочитано глав для теста";
    bar.setAttribute("aria-label",label);
    progress.append(el("span",null,label),el("b",null,bar.value+" из "+bar.max),bar);
    test.append(progress);
  }else if(!run&&!ready){
    const missing=[];
    if(groups.text.length<7)missing.push("по тексту");
    if(!groups.chapter.length)missing.push("по главам");
    if(groups.match.length<2)missing.push("на соединение стихов");
    test.append(el("p","gem-notice","Прочитайте ещё несколько глав, чтобы появились задания "+missing.join(", ")+"."));
  }
  test.append(action);
  if(action.disabled&&!pending.length)test.append(gemReadingButton());
  if(pending.length){
    const review=el("div","gem-review");
    review.append(gemButton("Повторить ошибки · "+pending.length,startGemReview,"gem-secondary"),
      el("p",null,"Вернитесь к заданиям, в которых ошиблись. За каждый исправленный ответ вы получите 1 алмаз."));
    test.append(review);
  }
  panel.append(test);

  const help=el("details","activity gem-help");help.open=helpOpen;
  const title=el("summary"),label=el("span");
  label.append(el("b",null,"Правила и бонусы"),el("small",null,"Как получить алмазы"));
  title.append(gemArt("diamond"),label,el("i"));
  const body=el("div","gem-help-body");
  body.append(el("p",null,"В тесте 7 вопросов по тексту, один вопрос о номере главы и два задания на соединение стихов со ссылками. Можно прерваться и продолжить позже."));
  const table=el("table","gem-prizes");
  const headings=table.createTHead().insertRow();
  headings.append(el("th",null,"Верных ответов"),el("th",null,"Награда"));
  const bodyRows=table.createTBody();
  for(let score=GEM_N;score>=7;score--){
    const amount=gemReward(score,null,0).base,row=bodyRows.insertRow();
    row.insertCell().textContent=score+" из "+GEM_N;
    row.insertCell().append(gemPrize(amount));
    if(run&&!finished&&score===GEM_N-gemWrongCount(run))row.className="gem-maximum";
  }
  body.append(table,el("p","gem-notice","После четвёртой ошибки тест заканчивается без награды."));
  const bonuses=el("ul","gem-bonuses");
  for(const [amount,name,copy] of [
    [1,"Улучшение результата","Дайте больше верных ответов, чем в прошлый раз, но не меньше 7."],
    [3,"Пять тестов подряд","Получайте бонус за каждые 5 тестов подряд с результатом от 7 из 10."],
    [1,"Повторить ошибки","Здесь собраны задания, в которых вы ошиблись. Исправьте ошибку, чтобы получить алмаз. Задание исчезнет из списка. Если снова ошибётесь, оно останется для следующей попытки."]
  ]){
    const item=el("li");
    item.append(el("b",null,name),gemPrize(amount),el("p",null,copy));
    bonuses.append(item);
  }
  if(g.lastScore!=null){
    const last=g.lastIncomplete?"Прошлый тест завершён досрочно. Верных ответов — "+g.lastScore+".":"В прошлый раз — "+g.lastScore+" из "+GEM_N+".";
    bonuses.children[0].append(el("small",null,last));
    bonuses.children[1].append(el("small",null,"Сейчас в серии "+((g.successStreak||0)%5)+" из 5."));
  }
  if(pending.length){
    const links=el("div","gem-review-links");
    for(const v of gemRefs(g.review[pending[0]]).filter(v=>v&&v.book&&v.ref)){
      const link=el("a","linkbtn",v.book+" "+v.ref);
      link.href=chapterUrl(v);link.target="_blank";link.rel="noopener";links.append(link);
    }
    if(links.childElementCount)bonuses.lastElementChild.append(el("small",null,"Перечитайте перед повторением"),links);
  }
  body.append(el("h3",null,"Дополнительные алмазы"),bonuses);
  help.append(title,body);panel.append(help);
  return panel;
}
function gemPrize(amount){
  const reward=el("span","gem-prize");
  reward.append(el("b",null,"+"+amount),gemArt("diamond"));
  reward.setAttribute("role","img");
  reward.setAttribute("aria-label",amount+" "+plural(amount,"алмаз","алмаза","алмазов"));
  return reward;
}
function rubyPanel(read,rubies){
  const panel=gemPanel("ruby"),verses=knowledgeAvailableVerses(read);
  const intro=el("header","gem-intro");
  intro.append(el("h3",null,"Огранка рубина"),el("p",null,"Выучите стих за три шага и получите рубин"));
  panel.append(intro);
  const levels=el("ol","knowledge-stage-menu");
  const stages=[
    ["Кристалл","Соедините стих и ссылку"],
    ["Огранка","Напишите ссылку по памяти"],
    ["Полировка","Вспомните слова стиха"]
  ];
  const counts=stages.map((_,i)=>verses.filter(v=>knowledgeLevel(v)===i+1).length);
  const needMore=counts[0]<verseKnowledge.SIZE;
  stages.forEach(([cut,label],i)=>{
    const stage=i+1,count=counts[i];
    const row=el("li"),button=gemButton("",()=>knowledgeOpenStage(stage),"knowledge-stage-tile");
    button.disabled=stage===1?needMore:!count;
    const art=gemArt(stage===3?"ruby":"cut-"+stage);
    const copy=el("span","knowledge-stage-copy");
    let status=count+" "+plural(count,"стих","стиха","стихов");
    if(button.disabled)status=i?"После этапа "+i:count+" из "+verseKnowledge.SIZE+" стихов";
    copy.append(el("small",null,stage+". "+cut+" · "+status),el("b",null,label));
    button.append(art,copy,el("span",button.disabled?"gem-lock":"gem-chevron"));
    button.setAttribute("aria-label","Этап "+stage+". "+cut+". "+label+". "+status);
    row.append(button);levels.append(row);
  });
  panel.append(levels);
  if(needMore){
    panel.append(el("p","gem-notice","Отмечайте прочитанные главы, чтобы собрать пять стихов для первого задания."));
    if(!counts[1]&&!counts[2])panel.append(gemReadingButton());
  }
  if(rubies)panel.append(gemButton("Мои выученные стихи · "+rubies,showLearnedVerses,"gem-secondary"));
  return panel;
}
function openGemMenu(opener){
  if(window.VSloveReaderMode?.isClassic())return;
  if(opener instanceof HTMLElement)gemOpener=opener;
  const G=window.OgonekGlobe;if(G?.isOpen?.())G.close();
  const selected=gemRun?.knowledge?"ruby":"diamond";
  closeGem();
  const modal=el("div","fmodal gmodal gem-menu-modal"),sheet=el("div","fsheet gems gem-menu-sheet");
  sheet.setAttribute("role","region");sheet.setAttribute("aria-labelledby","gemMenuTitle");
  const head=el("div","fhead gem-menu-head"),title=el("h2",null,"Драгоценные камни");
  title.id="gemMenuTitle";
  const box=el("div","gemsbody");box.id="gemsBody";
  title.tabIndex=-1;
  head.append(title);sheet.append(head,gemBalances(),gemTabs(selected),box);modal.append(sheet);
  document.body.append(modal);document.addEventListener("keydown",gemEsc);
  renderGems();title.focus({preventScroll:true});
}
let gemRun=null,gemMatchCleanup=null,gemFeedbackTimer=null,gemOpener=null;
function focusGemOpener(){const opener=gemOpener?.isConnected&&gemOpener.getClientRects().length?gemOpener:$("gemNav")||$("gemChip");opener?.focus()}
function closeGem(){clearTimeout(gemFeedbackTimer);gemFeedbackTimer=null;if(gemMatchCleanup){gemMatchCleanup();gemMatchCleanup=null;}const m=document.querySelector(".fmodal.gmodal");if(m)m.remove();document.removeEventListener("keydown",gemEsc);gemRun=null}
function gemEsc(e){if(e.key==="Escape"){if(gemRun){openGemMenu();return}closeGem();focusGemOpener()}}
function openGem(run){if(window.VSloveReaderMode?.isClassic())return;closeGem();gemRun=run;const modal=el("div","fmodal gmodal gem-practice-modal"+(run.knowledge?" gem-knowledge-modal":"")),sheet=el("div","fsheet gtest");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");modal.append(sheet);document.body.append(modal);document.addEventListener("keydown",gemEsc);drawGemQ()}
function startGemTest(){
  const g=state.gems;if(g.active){
    const run=g.active;
    if(gemFailed(run)||run.res.length===run.qs.length){delete run.feedback;openGem(run);return}
    const pending=run.qs.slice(run.res.length).map(gemLocalMatch);
    if(pending.some(q=>!q)){
      if(!confirm("В старом тесте есть стихи, текста которых пока нет в файле. Начать новый тест? Уже начисленные алмазы сохранятся."))return;
      gemDiscardUnanswered();
    }else if(!gemIsCurrentTest(run)&&run.res.length===0)gemDiscardUnanswered();
    else{
      run.qs=run.qs.slice(0,run.res.length).map(q=>gemLocalMatch(q)||q).concat(pending);
      if(run.feedback&&!gemLocalMatch(run.qs[run.res.length-1])){delete run.feedback;delete run.matchDraft;delete run.optionDraft}
      save();openGem(run);return
    }
  }
  const read=gemReadCoverage();if(chaptersDone(read)<GEM_UNLOCK)return;
  const pick=gemPick(gemComposition(gemPool(read)));if(pick.length!==GEM_N)return;
  delete g.retry;
  g.used=[...new Set(g.used.concat(pick.map(x=>x.id)))];g.active={qs:pick,res:[],review:false};save();openGem(g.active);renderGems()
}
function startGemReview(){
  const g=state.gems,qs=gemPending().map(id=>gemLocalMatch(g.review[id])).filter(Boolean);
  if(!qs.length)return;
  // One pass over all outstanding mistakes; wrong answers stay in the pool for the next pass.
  openGem({qs,res:[],review:true,gain:0});
}
function gemRefs(it){
  if(it.kind==="match")return it.verses.map(v=>({book:v.book,ref:v.cv}));
  if(it.book&&it.cv)return [{book:it.book,ref:it.cv}];
  if(it.chap)return [{book:it.chap.book,ref:String(it.chap.c)}];
  if(it.sourceRef)return [it.sourceRef];
  const old=/^[12]-(nt|ot)-(\d+)$/.exec(it.id||"");
  if(old){const d=PLAN_SPB[+old[2]],bi=old[1]==="nt"?0:2;if(d)return [{book:d[bi],ref:d[bi+1]}]}
  return [part(it.k,it.p)];
}
function gemQuestionMotion(card,r){
  if(!r.feedback){card.classList.add("qin");return}
  const ok=r.feedback.ok;
  quizReaction(card,ok);
  clearTimeout(gemFeedbackTimer);
  gemFeedbackTimer=setTimeout(()=>{
    if(gemRun!==r||!r.feedback)return;
    gemFeedbackTimer=null;delete r.feedback;delete r.matchDraft;delete r.optionDraft;
    if(gemFailed(r)||r.res.length===r.qs.length)finishGem();else{if(!r.review)save();drawGemQ()}
  },ok?QUIZ_ADVANCE_MS:QUIZ_VERDICT_MS);
}
function gemAnswer(it,ok,answer,choice){
  const r=gemRun,g=state.gems;if(!r||r.done||r.feedback||r.res.length>=r.qs.length||r.qs[r.res.length].id!==it.id)return;
  if(!r.review&&g.active!==r){openGemMenu();return}
  r.res.push(ok);r.feedback={ok,answer,choice:choice??null};
  if(r.review){
    if(ok&&g.review&&g.review[it.id]&&!(g.corrected||{})[it.id]){
      g.corrected=g.corrected||{};g.corrected[it.id]=true;delete g.review[it.id];g.n+=1;r.gain=(r.gain||0)+1;save();renderGems();
    }
  }else{
    if(!ok){g.review=g.review||{};if(!(g.corrected||{})[it.id])g.review[it.id]=it}
    save();
  }
  vibrate(ok?[30]:[55]);drawGemQ()
}
function drawGemQ(){
  const sheet=document.querySelector(".fmodal.gmodal .fsheet");
  if(!sheet||!gemRun)return;
  if(gemMatchCleanup){gemMatchCleanup();gemMatchCleanup=null}
  clearTimeout(gemFeedbackTimer);gemFeedbackTimer=null;
  sheet.classList.remove("gem-match-sheet","gem-knowledge-sheet");
  const scroll=gemRun.feedback?sheet.scrollTop:0;
  sheet.textContent="";
  const r=gemRun,g=state.gems;
  if(gemFailed(r)&&!r.feedback){finishGem();return}
  // Knowledge matching checks the five pairs as one round without pushing to res.
  // Its feedback must keep showing question 0, not index -1 (blank modal).
  const i=r.knowledge?0:(r.feedback?r.res.length-1:r.res.length),it=r.qs[i];
  if(!it){finishGem();return}
  const head=el("div","fhead");
  const title=el("h2","gem-question-title",r.knowledge?"Знание стихов":(r.review?"Повторение ":"Вопрос ")+(i+1)+" из "+r.qs.length);
  title.id="gemQuestionTitle";title.tabIndex=-1;sheet.setAttribute("aria-labelledby",title.id);
  const x=gemButton("×",openGemMenu,"fclose");
  x.setAttribute("aria-label",r.knowledge||r.review?"Вернуться к драгоценным камням":"Закрыть и продолжить позже");
  head.append(title,x);sheet.append(head);
  const answered=!!r.feedback;
  if(!answered)title.focus({preventScroll:true});
  if(r.knowledge&&it.kind==="knowledge-input"){knowledgeInput(sheet,r,it);return}
  const card=it.kind==="match"?sheet:el("div","qcard");
  if(card!==sheet)sheet.append(card);
  if(!r.knowledge){
    const label=it.kind==="match"?"Соедините стихи и ссылки":it.chap?"Номер главы":"Знание текста · Восстановительный перевод";
    card.append(el("div","gem-prompt qref",label));
  }
  if(it.kind==="match"){
    sheet.classList.add("gem-match-sheet");
    if(r.knowledge){
      sheet.classList.add("gem-knowledge-sheet");
      if(answered){
        const result=el("div","gem-knowledge-result");
        result.setAttribute("role","status");
        result.append(el("b",null,"Этап 1 из 3 · Верно: "+r.feedback.right+"/"+verseKnowledge.SIZE));
        sheet.append(result);
      }else{
        sheet.append(el("div","gem-knowledge-info","Этап 1 из 3 · Соедините стихи и ссылки"));
      }
    }
    const vv=it.verses,ids=vv.map((_,j)=>j),ns="http://www.w3.org/2000/svg";
    if(!r.matchDraft||r.matchDraft.id!==it.id){
      r.matchDraft={id:it.id,order:gemShuffle(ids),refOrder:gemShuffle(ids),pairs:{},selected:null};
      // Исключаем совпадение всех трёх по горизонтали.
      if(r.matchDraft.order.every((j,n)=>j===r.matchDraft.refOrder[n]))r.matchDraft.order.push(r.matchDraft.order.shift());
    }
    const draft=r.matchDraft,pairs=draft.pairs;
    const persist=()=>{if(!r.knowledge&&!r.review&&g.active===r)save()};
    const board=el("div","gem-match-board"),left=el("div","gem-match-column"),right=el("div","gem-match-column"),overlay=document.createElementNS(ns,"svg");
    overlay.style.cssText="position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:2";
    overlay.setAttribute("aria-hidden","true");board.style.gridTemplateRows="repeat("+ids.length+",auto)";board.append(left,right,overlay);
    const refNodes={},verseNodes={};
    const check=gemButton("Проверить",()=>{
      if(Object.keys(pairs).length!==ids.length)return;
      if(r.knowledge){answerVerseKnowledge(r,it,pairs);return}
      const ok=ids.every(j=>pairs[j]===j);
      gemAnswer(it,ok,null);
    },"btn-main");
    function point(btn,side){
      const b=board.getBoundingClientRect(),q=btn.getBoundingClientRect();
      return {x:(side==="left"?q.right:q.left)-b.left,y:q.top+q.height/2-b.top};
    }
    function pairColor(j){
      if(answered)return pairs[j]===+j?"var(--success)":"var(--danger)";
      return "var(--pair-"+draft.refOrder.indexOf(+j)+")";
    }
    function line(a,b,color,lane,temp=false){
      const x=a.x+(b.x-a.x)*lane;
      let d=`M${a.x} ${a.y} C${x} ${a.y} ${x} ${b.y} ${b.x} ${b.y}`;
      if(!temp){
        // Keep long connections in separate lanes, with rounded turns at the cards.
        const turn=Math.sign(b.y-a.y)*Math.min(42,Math.abs(b.y-a.y)/2);
        d=`M${a.x} ${a.y} C${a.x+6} ${a.y} ${x} ${a.y+turn*.35} ${x} ${a.y+turn} V${b.y-turn} C${x} ${b.y-turn*.35} ${b.x-6} ${b.y} ${b.x} ${b.y}`;
        overlay.append(sv("path",{d,class:"gem-path-edge"}));
      }
      const path=sv("path",{d,fill:"none",stroke:color,"stroke-width":4,"stroke-linecap":"round"});
      if(temp)path.setAttribute("stroke-dasharray","4 5");
      overlay.append(path);
      if(!temp){
        for(const pt of [a,b])overlay.append(sv("circle",{cx:pt.x,cy:pt.y,r:4,stroke:color,class:"gem-path-stop"}));
      }
    }
    let drag=null,skipClick=false;
    function drawLines(){
      if(!board.isConnected)return;
      overlay.replaceChildren();
      const links=draft.refOrder.filter(j=>verseNodes[pairs[j]]);
      links.forEach(j=>{
        const lane=.2+.6*draft.refOrder.indexOf(j)/(ids.length-1);
        line(point(refNodes[j],"left"),point(verseNodes[pairs[j]],"right"),pairColor(j),lane);
      });
      if(drag&&drag.moved){
        const b=board.getBoundingClientRect();
        line(point(refNodes[drag.j],"left"),{x:drag.x-b.left,y:drag.y-b.top},pairColor(drag.j),.5,true);
      }
    }
    function refresh(){
      for(const j of ids){
        const selected=draft.selected===j,from=ids.find(k=>pairs[k]===j);
        refNodes[j].style.borderColor=selected||pairs[j]!==undefined?pairColor(j):"";
        refNodes[j].setAttribute("aria-pressed",String(selected));
        verseNodes[j].style.borderColor=from!==undefined?pairColor(from):"";
        if(answered){
          refNodes[j].disabled=verseNodes[j].disabled=true;
          const state=pairs[j]===j?"right":"wrong";
          refNodes[j].classList.add(state);verseNodes[j].classList.add(state);
        }
      }
      check.disabled=Object.keys(pairs).length!==ids.length;
      drawLines();
    }
    function connect(from,to){
      if(answered||!ids.includes(from)||!ids.includes(to))return;
      for(const k of Object.keys(pairs))if(pairs[k]===to)delete pairs[k];
      pairs[from]=to;draft.selected=null;persist();refresh();
    }
    draft.refOrder.forEach((j,row)=>{
      const b=gemButton(vv[j].book+" "+vv[j].cv,()=>{
        if(skipClick){skipClick=false;return}
        draft.selected=draft.selected===j?null:j;persist();refresh()
      },"qopt");
      b.classList.add("gem-match-ref");b.style.gridRow=String(row+1);if(r.knowledge)b.dataset.knowledgeRef=String(j);
      b.addEventListener("pointerdown",e=>{
        if(answered||e.button!==0||drag)return;
        skipClick=false;drag={j,id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false};
        try{b.setPointerCapture(e.pointerId)}catch(err){}
      });
      b.addEventListener("pointermove",e=>{
        if(!drag||drag.id!==e.pointerId)return;
        drag.x=e.clientX;drag.y=e.clientY;
        if(Math.hypot(drag.x-drag.sx,drag.y-drag.sy)>7)drag.moved=true;
        if(drag.moved)drawLines();
      });
      b.addEventListener("pointerup",e=>{
        if(!drag||drag.id!==e.pointerId)return;
        const d=drag;drag=null;
        if(d.moved){
          skipClick=true;
          const hit=document.elementFromPoint(e.clientX,e.clientY);
          const target=hit&&hit.closest("[data-gem-verse]");
          if(target&&board.contains(target))connect(j,+target.dataset.gemVerse);
          else{draft.selected=j;persist();refresh()}
          setTimeout(()=>{skipClick=false},0);
        }else drawLines();
      });
      b.addEventListener("pointercancel",()=>{drag=null;drawLines()});
      b.addEventListener("lostpointercapture",()=>{if(drag&&drag.j===j){drag=null;drawLines()}});
      refNodes[j]=b;left.append(b);
    });
    draft.order.forEach((j,row)=>{
      const b=gemButton(vv[j].text,()=>{
        if(draft.selected===null){toast("Сначала выберите ссылку слева");return}
        connect(draft.selected,j)
      },"qopt");
      b.dataset.gemVerse=String(j);
      b.classList.add("gem-match-verse");b.style.gridRow=String(row+1);if(answered&&pairs[j]!==j){b.append(el("small","gem-knowledge-correction",vv[j].book+" "+vv[j].cv))}
      verseNodes[j]=b;right.append(b);
    });
    sheet.append(board);
    if(!answered){sheet.append(check);persist()}
    else if(r.knowledge)sheet.append(gemButton("К этапам",openGemMenu,"btn-main"));
    sheet.scrollTop=scroll;
    refresh();
    if(!r.knowledge)gemQuestionMotion(board,r);
    function fitKnowledge(){
      if(r.knowledge&&sheet.isConnected){
        // Prefer normal readable size; compact just enough for the viewport.
        // Never clip or ellipsize Scripture: small/zoomed screens may scroll.
        sheet.style.removeProperty("--knowledge-font");
        for(let size=17;size>=12.5&&sheet.scrollHeight>sheet.clientHeight+1;size-=.5){
          sheet.style.setProperty("--knowledge-font",size+"px");
        }
      }
      drawLines();
    }
    const resize=r.knowledge?fitKnowledge:drawLines;
    window.addEventListener("resize",resize);
    if(r.knowledge)window.visualViewport?.addEventListener("resize",resize);
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(drawLines):null;
    if(observer){
      observer.observe(board);
      for(const node of board.querySelectorAll(".qopt"))observer.observe(node);
    }
    if(r.knowledge)fitKnowledge();
    const frame=requestAnimationFrame(resize);
    gemMatchCleanup=()=>{window.removeEventListener("resize",resize);if(r.knowledge)window.visualViewport?.removeEventListener("resize",resize);observer?.disconnect();cancelAnimationFrame(frame)};
    return;
  }
  card.append(el("div","qtext",it.q[0]));
  const opts=el("div","qopts");
  if(!r.optionDraft||r.optionDraft.id!==it.id)r.optionDraft={id:it.id,order:gemShuffle(it.q.slice(1))};
  r.optionDraft.order.forEach(o=>{
    const b=gemButton("",()=>gemAnswer(it,o===it.q[1],null,o),"qopt");
    const mark=el("span","qmark");mark.setAttribute("aria-hidden","true");b.append(el("span",null,o),mark);
    if(answered){
      b.disabled=true;
      if(o===it.q[1]){b.classList.add("right");mark.innerHTML=CHECK_SVG;}
      else if(o===r.feedback.choice){b.classList.add("wrong");mark.innerHTML=CROSS_SVG;}
    }
    opts.append(b);
  });
  card.append(opts);
  sheet.scrollTop=scroll;
  gemQuestionMotion(card,r);
}
function finishGem(){
  const r=gemRun,g=state.gems,failed=gemFailed(r);
  if(!r||r.done||(!failed&&r.res.length!==r.qs.length))return;
  const right=r.res.filter(Boolean).length;
  let gain=r.review?(r.gain||0):0;
  if(!r.review){
    if(g.active!==r){openGemMenu();return}
    if(failed){
      gemRecordFailure(g,r);
    }else{
      const result=gemReward(right,g.lastScore,g.successStreak);
      gain=result.total;g.n+=gain;g.lastScore=right;g.lastIncomplete=false;g.successStreak=result.next;g.step=0;g.tests++;if(right===GEM_N)g.perfect++;
      delete g.active;delete g.open;delete g.retry;
    }
    save();renderGems()
  }
  r.done=true;const sheet=document.querySelector(".fmodal.gmodal .fsheet");if(!sheet)return;
  if(gemMatchCleanup){gemMatchCleanup();gemMatchCleanup=null;}
  clearTimeout(gemFeedbackTimer);gemFeedbackTimer=null;
  sheet.textContent="";sheet.className="fsheet gresult";sheet.scrollTop=0;
  const content=el("div","gem-result-content");
  const title=el("h2"),score=el("p","score");
  title.id="gemResultTitle";title.tabIndex=-1;
  sheet.setAttribute("aria-labelledby",title.id);
  if(gain){
    const art=el("div","gem-reward-art");
    art.setAttribute("aria-hidden","true");
    art.append(gemArt("diamond"),el("span","gem-glint"));
    title.append(document.createTextNode("Вы получили "),el("strong","gain",gain+" "+plural(gain,"алмаз","алмаза","алмазов")));
    content.append(art);
  }else{
    title.textContent=r.review?"Повторение завершено":"Тест завершён";
  }
  if(failed)score.textContent="В этот раз 4 ошибки. За тест алмазы не начислены, но их можно получить за исправление ошибок.";
  else if(r.review){
    if(!right)score.textContent="Пока не удалось исправить ошибки. Можно попробовать ещё раз.";
    else if(right===r.qs.length)score.textContent=right===1?"Вы исправили ошибку!":"Вы исправили все ошибки!";
    else score.textContent="Исправлено ошибок — "+right+" из "+r.qs.length+".";
  }
  else score.textContent="Вы ответили верно на "+right+" из "+r.qs.length+" вопросов.";
  content.append(title,score);
  const actions=el("div","gem-result-actions");
  actions.append(gemButton("Готово",openGemMenu,"btn-main"));
  const pending=gemPending().length;
  if(pending)actions.append(gemButton("Повторить ошибки · "+pending,startGemReview,"gem-result-secondary"));
  sheet.append(content,actions);
  title.focus({preventScroll:true});
  if(gain)vibrate([60,40,60]);
}
// Старый формат прерванного теста не содержит самих вопросов.
if(state.gems.open&&!state.gems.active){delete state.gems.open}

/* в карточках заветов двойное нажатие не увеличивает экран:
   нажатие на кнопку обрабатываем сами и отменяем стандартный жест браузера */
(function(){
  const box=$("testaments"); let sx=0, sy=0, moved=false, last=0;
  box.addEventListener("touchstart",e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;moved=false},{passive:true});
  box.addEventListener("touchmove",e=>{const t=e.touches[0];if(Math.abs(t.clientX-sx)>10||Math.abs(t.clientY-sy)>10)moved=true},{passive:true});
  box.addEventListener("touchend",e=>{
    const now=Date.now(), quick=now-last<400; last=now;
    if(moved)return;
    const b=e.target.closest("button");
    if(b&&!b.disabled){e.preventDefault();b.click();return}   // кнопка: сразу нажимаем, без зума
    if(quick&&!e.target.closest("a"))e.preventDefault();       // двойной тап по пустому месту — без зума
  },{passive:false});
  box.addEventListener("dblclick",e=>e.preventDefault());
})();
$("gemChip").addEventListener("click",()=>openGemMenu($("gemChip")));

/* ---------- установка на экран телефона ---------- */
(function(){
  if(window.self!==window.top)return; // внутри Claude не показываем
  const standalone=()=>(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  const INST="ogonek-installed", lsg=k=>{try{return localStorage.getItem(k)}catch(e){return null}}, lss=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
  // открыто как приложение (со значка) — запоминаем, что Огонёк установлен, и больше не предлагаем
  if(standalone()){lss(INST,"1");return}
  if(lsg(INST))return;
  const ua=navigator.userAgent, isIOS=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&"ontouchend" in document), isAndroid=/Android/.test(ua);
  let deferred=null; const HIDE="ogonek-install-hide";
  // предложение показывается раз в день: после показа (или «×») — снова только завтра, пока Огонёк не установлен
  const hidden=()=>lsg(HIDE)===today();
  const card=$("installCard"), link=$("installLink");
  link.hidden=false; link.addEventListener("click",()=>openGuide());
  const show=()=>{if(hidden())return;card.hidden=false;lss(HIDE,today())};
  if(isIOS||isAndroid)show();
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;show()});
  const installed=()=>{lss(INST,"1");card.hidden=true;link.hidden=true};
  window.addEventListener("appinstalled",()=>{installed();toast("«В Слове» добавлено на экран!")});
  // Android/Chrome умеет сказать, что приложение уже установлено
  if(navigator.getInstalledRelatedApps)navigator.getInstalledRelatedApps().then(a=>{if(a&&a.length)installed()}).catch(()=>{});
  $("installHide").addEventListener("click",()=>{card.hidden=true;lss(HIDE,today())});
  $("installGo").addEventListener("click",async()=>{
    if(deferred){deferred.prompt();try{const r=await deferred.userChoice;if(r.outcome==="accepted")card.hidden=true}catch(e){}deferred=null;return}
    openGuide();
  });
  const SHARE='<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PLUS='<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const DOTS='<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="19" r="2" fill="currentColor"/></svg>';
  const ico='<img src="icon-192.png" alt="">';
  const host=location.host||"bible-fire.ru";
  const STEPS={
    ios:[
      ["Откройте «В Слове» в браузере <b>Safari</b> (синий компас). В других браузерах на iPhone так не получится.",'<div class="url">'+'<span>🔒</span><b>'+host+'</b></div>'],
      ["Внизу экрана нажмите кнопку <b>«Поделиться»</b> — квадрат со стрелкой вверх.",'<div class="bar"><span>‹</span><span>›</span><span class="hl">'+SHARE+'</span><span>📖</span><span>⧉</span></div>'],
      ["В появившемся списке пролистайте вниз и нажмите <b>«На экран „Домой“»</b>.",'<div class="menu"><div>Скопировать <span>⧉</span></div><div>Добавить в закладки <span>📖</span></div><div class="hl">На экран «Домой» <span>'+PLUS+'</span></div></div>'],
      ["Справа вверху нажмите <b>«Добавить»</b>.",'<div class="addhdr"><span>Отменить</span><span class="hl">Добавить</span></div>'],
      ["Готово! На экране телефона появился значок «В Слове» — нажимайте на него, как на приложение.",'<div class="home"><i></i><i></i><span>'+ico+'</span><i></i><em></em><em></em><em><b>В Слове</b></em><em></em></div>']
    ],
    android:[
      ["Откройте «В Слове» в браузере <b>Chrome</b> (цветной круг).",'<div class="url"><span>🔒</span><b>'+host+'</b><span>'+DOTS+'</span></div>'],
      ["Справа вверху нажмите <b>три точки ⋮</b>.",'<div class="url"><span>🔒</span><b>'+host+'</b><span class="hl" style="border-radius:50%;padding:4px">'+DOTS+'</span></div>'],
      ["В меню нажмите <b>«Добавить на главный экран»</b> (или <b>«Установить приложение»</b>).",'<div class="menu"><div>Новая вкладка</div><div>История</div><div class="hl">Добавить на главный экран <span>'+PLUS+'</span></div></div>'],
      ["Нажмите <b>«Установить»</b> или <b>«Добавить»</b>.",'<div class="addhdr"><span>Отмена</span><span class="hl">Установить</span></div>'],
      ["Готово! Значок «В Слове» появится на экране телефона.",'<div class="home"><i></i><i></i><span>'+ico+'</span><i></i><em></em><em></em><em><b>В Слове</b></em><em></em></div>']
    ]
  };
  function openGuide(){
    let tab=isIOS?"ios":"android";
    const modal=el("div","fmodal"),sheet=el("div","fsheet iguide");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
    const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
    modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
    const draw=()=>{
      sheet.textContent="";
      const head=el("div","fhead"),h=el("h2",null,"«В Слове» на экран телефона");const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);head.append(h,x);
      const tabs=el("div","itabs");[["ios","iPhone"],["android","Android"]].forEach(([k,t])=>{const b=el("button","itab"+(tab===k?" on":""),t);b.type="button";b.addEventListener("click",()=>{tab=k;draw()});tabs.append(b)});
      const ol=el("ol","isteps");STEPS[tab].forEach(([txt,mock])=>{const li=el("li"),p=el("p");p.innerHTML="<span>"+txt+"</span>";const m=el("div","mock");m.innerHTML=mock;li.append(p,m);ol.append(li)});
      const ok=el("button","btn-main","Понятно");ok.type="button";ok.addEventListener("click",close);
      sheet.append(head,tabs,ol,ok);
    };
    draw();modal.append(sheet);document.body.append(modal);
  }
})();
/* ---------- путеводитель: что такое Библия и как устроено приложение ---------- */
(function(){
  const G={law:["Закон (Пятикнижие)","#c2410c"],hist:["Исторические книги","#e8650a"],poet:["Поэтические книги","#d4a017"],proph:["Пророки","#9a6b3f"],
    gosp:["Евангелия","#6b4fd8"],acts:["Деяния","#1d6fd6"],ep:["Послания","#0e9aa7"],rev:["Откровение","#c7559c"]};
  const OT=[["Бытие",50,"law"],["Исход",40,"law"],["Левит",27,"law"],["Числа",36,"law"],["Второзаконие",34,"law"],["Иисус Навин",24,"hist"],["Судьи",21,"hist"],["Руфь",4,"hist"],["1 Царств",31,"hist"],["2 Царств",24,"hist"],["3 Царств",22,"hist"],["4 Царств",25,"hist"],["1 Паралипоменон",29,"hist"],["2 Паралипоменон",36,"hist"],["Эздра",10,"hist"],["Неемия",13,"hist"],["Эсфирь",10,"hist"],["Иов",42,"poet"],["Псалмы",150,"poet"],["Притчи",31,"poet"],["Экклезиаст",12,"poet"],["Песнь Песней",8,"poet"],["Исайя",66,"proph"],["Иеремия",52,"proph"],["Плач Иеремии",5,"proph"],["Иезекииль",48,"proph"],["Даниил",12,"proph"],["Осия",14,"proph"],["Иоиль",3,"proph"],["Амос",9,"proph"],["Авдий",1,"proph"],["Иона",4,"proph"],["Михей",7,"proph"],["Наум",3,"proph"],["Аввакум",3,"proph"],["Софония",3,"proph"],["Аггей",2,"proph"],["Захария",14,"proph"],["Малахия",4,"proph"]];
  const NT=[["Евангелие по Матфею",28,"gosp"],["Евангелие по Марку",16,"gosp"],["Евангелие по Луке",24,"gosp"],["Евангелие по Иоанну",21,"gosp"],["Деяния",28,"acts"],["Римлянам",16,"ep"],["1 Коринфянам",16,"ep"],["2 Коринфянам",13,"ep"],["Галатам",6,"ep"],["Эфесянам",6,"ep"],["Филиппийцам",4,"ep"],["Колоссянам",4,"ep"],["1 Фессалоникийцам",5,"ep"],["2 Фессалоникийцам",3,"ep"],["1 Тимофею",6,"ep"],["2 Тимофею",4,"ep"],["Титу",3,"ep"],["Филимону",1,"ep"],["Евреям",13,"ep"],["Иакова",5,"ep"],["1 Петра",5,"ep"],["2 Петра",3,"ep"],["1 Иоанна",5,"ep"],["2 Иоанна",1,"ep"],["3 Иоанна",1,"ep"],["Иуды",1,"ep"],["Откровение",22,"rev"]];
  const inPlan=new Set(KEYS.flatMap(k=>PLAN.flatMap(d=>dayParts(d,k).map(([b])=>FULL[b])).filter(Boolean)));

  const fl=(o)=>'<svg viewBox="0 0 64 80"><path d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z" fill="'+(o?"var(--off)":"var(--flame)")+'"/><path d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z" fill="'+(o?"var(--flame)":"var(--flame2)")+'"/></svg>';
  const GEM='<span class="gemicon" style="width:28px;height:28px"></span>';
  function shelf(list,title,info){
    const w=el("div","shelf"),h=el("div","shelfhead");h.append(el("span",null,title),el("span",null,list.length+" "+plural(list.length,"книга","книги","книг")));
    const row=el("div","shelfrow");
    list.forEach(([n,c,g])=>{const sp=el("span","spine"+(inPlan.has(n)?" plan":""));sp.style.height=Math.round(26+Math.sqrt(c)*4.2)+"px";sp.style.background=G[g][1];
      sp.title=n+" — "+c+" "+plural(c,"глава","главы","глав");
      const show=()=>{row.querySelectorAll(".on").forEach(x=>x.classList.remove("on"));sp.classList.add("on");info.innerHTML="<b>"+n+"</b> · "+G[g][0].toLowerCase()+" · "+c+" "+plural(c,"глава","главы","глав")+(SCHED.spb?(inPlan.has(n)?" · <b>читаем в 1-й год</b>":" · читаем во 2-й год"):(inPlan.has(n)?" · <b>есть в вашем расписании</b>":""))};
      sp.addEventListener("mouseenter",show);sp.addEventListener("click",show);row.append(sp)});
    w.append(h,row);return w;
  }
  function route(k){
    const segs=[];BOOKSTARTS.filter(b=>b.k===k).forEach((b,j,a)=>{const end=j+1<a.length?a[j+1].i:DAYS;segs.push([b.book,end-b.i])});
    const pal=k==="nt"?["#6b4fd8","#8a6cf2","#5b3fc0","#7c5ce6","#1d6fd6","#0e9aa7","#0b7f8a"]:["#c2410c","#e8650a","#d4570b","#b45309","#a8541f","#e07b39","#c96a2b","#9a4a16"];
    const bar=el("div","rbar");segs.forEach(([b,n],j)=>{const d=el("div",null,n>=32?b:"");d.style.flex=n+" 0 0";d.style.background=pal[j%pal.length];d.title=(FULL[b]||b)+" — "+n+" "+daysWord(n);bar.append(d)});
    const wrap=el("div","groute");const l=el("div","rl",T[k].label);l.style.color="var(--s-"+k+")";
    const ls=el("div","rlist");ls.innerHTML=segs.map(([b,n])=>'<span style="white-space:nowrap"><b>'+(FULL[b]||b)+"</b> "+n+"&nbsp;"+daysWord(n)+"</span>").join(" · ");
    wrap.append(l,bar,ls);return wrap;
  }
  function open(){
    const modal=el("div","fmodal"),sheet=el("div","fsheet bguide");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Путеводитель");
    const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
    modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
    const head=el("div","fhead"),h=el("h2",null,"Путеводитель по Библии");const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);head.append(h,x);
    const sec=(t)=>{const d=el("section","gsec");if(t)d.append(el("h3",null,t));sheet.append(d);return d};
    sheet.append(head);
    // 1. что такое Библия
    let d=sec("Что такое Библия");
    const p1=el("p","glead");p1.innerHTML="Библия — это не одна книга, а <b>целая библиотека</b>. В ней 66 книг, которые писали около 40 человек на протяжении примерно 1500 лет: цари и пастухи, рыбаки и врачи. Но у всех этих книг одна главная тема — <b>личная история любви Бога к человеку</b> и Его желание войти в жизнь каждого из нас.";
    const nums=el("div","gnum");nums.innerHTML="<div><b>66</b><span>книг</span></div><div><b>1189</b><span>глав</span></div><div><b>2</b><span>года на всю Библию</span></div>";
    d.append(p1,nums);
    // 2. полка
    d=sec("Книжная полка");
    const info=el("div","shelfinfo");info.textContent="Нажмите на корешок, чтобы узнать, что это за книга. Высота — сколько в книге глав.";
    d.append(shelf(OT,"Ветхий Завет",info),shelf(NT,"Новый Завет",info),info);
    const lg=el("div","glegend");Object.values(G).forEach(([n,c])=>{const s=el("span");const i=el("i");i.style.background=c;s.append(i,document.createTextNode(n));lg.append(s)});
    const s0=el("span");s0.innerHTML='<i style="background:#555;position:relative"></i>';s0.firstChild.innerHTML='<b style="position:absolute;left:3px;top:3px;width:4px;height:4px;border-radius:50%;background:#fff"></b>';s0.append(document.createTextNode("точка — читаем в 1-й год, остальное — во 2-й"));lg.append(s0);
    d.append(lg);
    // 3. два завета
    d=sec("Два Завета");
    const two=el("div","gtwo");
    two.innerHTML='<div class="gtest"><h4>Ветхий Завет · 39 книг</h4><p>Написан до прихода Иисуса Христа.</p><ul><li>сотворение мира и первые люди</li><li>история народа Израиля</li><li>закон, который Бог дал через Моисея</li><li>псалмы и мудрые изречения</li><li>пророчества о грядущем Христе</li></ul></div>'+
      '<div class="gtest nt"><h4>Новый Завет · 27 книг</h4><p>Написан после жизни Иисуса на земле.</p><ul><li>четыре Евангелия — жизнь, смерть и воскресение Иисуса</li><li>Деяния — как появилась церковь</li><li>послания (письма) апостолов</li><li>Откровение — о том, чем всё завершится</li></ul></div>';
    d.append(two);
    // 4. как читать ссылку
    d=sec("Как читать «Мф. 3:7–17»");
    const r=el("div","gref");r.innerHTML='<div class="r1"><span class="rbig">Мф.</span><span class="rlab">книга<br>(Евангелие по Матфею)</span></div><div class="r2"><span class="rbig">3</span><span class="rlab">глава</span></div><span class="rsep">:</span><div class="r3"><span class="rbig">7–17</span><span class="rlab">стихи<br>с 7-го по 17-й</span></div>';
    const n1=el("p","gnote");n1.innerHTML="Каждая книга разделена на <b>главы</b>, а глава — на короткие пронумерованные <b>стихи</b>. Так любое место легко найти. Если отрывок переходит в следующую главу, пишут так: <b>Быт. 2:19–3:6</b> — с 19-го стиха 2-й главы по 6-й стих 3-й главы. В приложении «В Слове» на номер отрывка можно просто нажать — текст откроется сам.";
    d.append(r,n1);
    // 5. как читает Огонёк
    d=sec("Как читаем в приложении «В Слове»");
    const p5=el("p");
    if(SCHED.spb)p5.innerHTML="Читаем по Восстановительному переводу: <b>вся Библия за 2 года</b>, примерно <b>10 минут в день</b>. Каждый день — <b>два коротких отрывка</b> (в среднем около 40 стихов): один из Нового Завета и один из Ветхого. Читаем книги по порядку, без пропусков. Все начали 28 сентября и идут по одному пути.";
    else p5.append("Ваше расписание — ",el("b",null,"«"+SCHED.name+"»"),": "+DAYS+" "+plural(DAYS,"день","дня","дней")+" чтения, с "+parse(PLAN_START).toLocaleDateString("ru-RU",{day:"numeric",month:"long"})+" по "+parse(planDate(DAYS-1)).toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"})+". Сменить его можно в разделе «Расписание».");
    const day=el("div","gday");const pt=Math.min(DAYS-1,Math.max(0,todayP()));
    day.innerHTML=KEYS.map(k=>'<div style="border-left:4px solid var(--s-'+k+')"><span class="muted">Сегодня, '+T[k].label+'</span><b>'+refStr(part(k,pt))+'</b></div>').join("");
    const p6=el("p");p6.innerHTML=SCHED.spb?"Сейчас идёт <b>"+(todayP()>=364?2:1)+"-й год</b> из двух. Маршрут на два года — какие книги и сколько дней на каждую:":"Маршрут — какие книги и сколько дней на каждую:";
    const mo=el("div","rmonths");[0,.25,.5,.75,1].forEach(f=>mo.append(el("span",null,shortDay(Math.round(f*(DAYS-1))))));
    d.append(p5,day,p6,...KEYS.map(route),mo);
    // 6. что значат цифры
    d=sec("Что значат цифры и значки");
    const ul=el("ul","gkeys");
    [[fl(false)+"","<b>Серия — дней подряд.</b> Каждый день, когда вы прочитали хотя бы один отрывок, пламя горит и серия растёт. Прочитали оба завета — огонь горит в полную силу. Пропустили день — пламя тлеет: в течение 7 дней после каждого пропуска прочитайте один дополнительный отрывок за этот день. Например, два отрывка Нового Завета за день закроют один пропуск. Если пропущено больше 7 дней подряд или срок прошёл — серия начинается заново, рекорд сохраняется."],
     [fl(true),"<b>Маленькое пламя</b> — сегодня прочитан один завет из двух. Серия уже засчитана, но можно дочитать и второй."],
     ['<span style="color:var(--ok)">+2</span>',"<b>Опережение.</b> НЗ и ВЗ — на сколько дней вы впереди плана (зелёным) или позади (красным). «По плану» — вы идёте точно в график."],
     ['<span style="color:var(--ok)">+1</span>',"<b>Чтение заранее.</b> Когда оба завета прочитаны на будущий день, этот день уже покрыт чтением. Если в такой день не открыли приложение, серия сохраняется."],
     ['<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="var(--flame)"/><text x="15" y="19" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">12</text></svg>',"<b>Кружки на пути</b> — дни расписания церкви, в кружке число месяца. Оранжевый — прочитаны оба завета, светлый — один. Синий пунктир «По плану сегодня» показывает, где все должны быть сегодня. Кто читает по своему расписанию, стоит в тот день, где читается его книга и глава."],
     ['<svg viewBox="0 0 30 30"><rect x="3" y="7" width="24" height="16" rx="4" fill="var(--surface)" stroke="var(--s-ot)" stroke-width="1.6"/><rect x="7" y="11" width="3" height="8" rx="1" fill="var(--s-ot)"/></svg>',"<b>Таблички с книгами</b> на пути показывают, где начинается новая книга: Исход, Левит, Числа… Пролистайте путь вверх — увидите весь путь."],
     [GEM,"<b>Алмазы</b> — за тесты по прочитанным главам. Начисляются за правильные ответы и исправление ошибок."]
    ].forEach(([ic,t])=>{const li=el("li"),k=el("span","gk");k.innerHTML=ic;const p=el("p");p.innerHTML=t;li.append(k,p);ul.append(li)});
    d.append(ul);
    // 7. советы
    d=sec("Несколько советов");
    const tips=el("ol","gtips");["Читайте в одно и то же время — утром или перед сном.","Не страшно, если что-то непонятно. Читайте дальше: многое проясняется по ходу.","Перед чтением можно коротко помолиться и попросить Бога открыть смысл.","Отмечайте стих, который тронул, и поделитесь им с другом.","Читайте вместе с друзьями — так легче не бросить."].forEach(t=>tips.append(el("li",null,t)));
    d.append(tips);
    const ok=el("button","btn-main","Понятно, начнём!");ok.type="button";ok.addEventListener("click",close);sheet.append(ok);
    modal.append(sheet);document.body.append(modal);sheet.scrollTop=0;
  }
  $("guideOpen").addEventListener("click",open);if($("guideLink"))$("guideLink").addEventListener("click",open);
  window.__openGuide=open;
})();
/* ---------- выбор расписания: общее церковное или своё ---------- */
function planProgress(id){if(id===SCHED.id)return KEYS.reduce((a,k)=>a+state[k].read.length,0);const x=(state.plans||{})[id];return x?((x.nt&&x.nt.read)||[]).length+((x.ot&&x.ot.read)||[]).length:0}
function switchPlan(def){
  if(def.id===SCHED.id&&JSON.stringify(def)===JSON.stringify(SCHED.def))return;
  // человек выбрал расписание: «без расписания» больше нет, указатель «Изменить — в профиле» загорается
  try{const np=noPlan();state.planChosen=true;if(state.ptrEdit===undefined)state.ptrEdit="on";
    if(np){state.tracks={spb:true,conf:false};const c=confSt();if(!c.log.length)delete c.joined}
    else if(state.tracks&&state.tracks.spb===false)state.tracks=Object.assign({},state.tracks,{spb:true});
    localStorage.setItem("ogonek-app-mode","spb")}catch(e){}
  state.plans=state.plans||{};
  // текущий прогресс откладываем — к этому расписанию можно вернуться
  if(KEYS.some(k=>state[k].read.length)||state.frzDays.length)state.plans[SCHED.id]={nt:state.nt,ot:state.ot,frzDays:state.frzDays,def:SCHED.def};
  if(!SCHED.ms)state.hist=[...new Set([...(state.hist||[]),...state.nt.log.map(x=>x.d),...state.ot.log.map(x=>x.d),...state.frzDays])].sort().slice(-800);
  const back=def.id!==SCHED.id&&state.plans[def.id]&&!def.fresh?state.plans[def.id]:null;
  delete def.fresh;
  state.nt=back?back.nt:{log:[],read:[]}; state.ot=back?back.ot:{log:[],read:[]}; state.frzDays=back?back.frzDays||[]:[];
  if(back&&back.def)def=back.def;
  delete state.plans[def.id];
  state.schedDef=def; state.sched=def.id;
  if(def.custom){state.myScheds=state.myScheds||{};state.myScheds[def.id]=def}
  saveAndReloadPlan();
  toast("Переключаем расписание…");
}
function saveAndReloadPlan(){
  const reload=()=>location.reload();
  let pending;try{pending=save()}catch(e){}
  Promise.race([Promise.resolve(pending),new Promise(r=>setTimeout(r,2500))]).then(reload,reload);
}
function fmtLong(d){return parse(d).toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"})}
function schedSummary(S){if(S.def?.by==="free")return "Свободное чтение";if(S.spb)return "Вся Библия за 2 года · с 28 сентября 2026 · сейчас "+(todayP()>=364?2:1)+"-й год";const last=S.dates?S.dates[S.dates.length-1]:add(S.start,S.plan.length-1);
  return S.plan.length+" "+plural(S.plan.length,"день","дня","дней")+" · с "+fmtLong(S.start)+" по "+fmtLong(last)}
function versesPerDay(S){let v=0;S.plan.forEach(d=>S.keys.forEach(k=>dayParts(d,k).forEach(([book,ref])=>{const span=gemSpan(book,ref);if(span)v+=span[1]-span[0]})));return Math.round(v/S.plan.length)}
function openPlans(start,E){
  if(start!=="custom"&&start!=="ms"&&noPlan()){openWelcome();return}
  if(start!=="custom"&&state.ptrEdit==="on"&&!isLogged()){state.ptrEdit="done";save();try{applyPtr()}catch(e){}} // без входа указатель ведёт сюда
  const modal=el("div","fmodal plans"),sheet=el("div","fsheet psheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Расписание чтения");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc);setTimeout(()=>{window.__planPick=null;if(window.__planPickClosed){const f=window.__planPickClosed;window.__planPickClosed=null;f()}},0)};
  const esc=e=>{
    if(e.key!=="Escape"||e.defaultPrevented)return;
    close();
  };
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  const head=title=>{const h=el("div","fhead");
    h.append(el("h2",null,title));const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);h.append(x);return h};
  // The native date control handles gestures, keyboard input and validation.
  // Its intrinsic width on iOS must not determine the width of the date row.
  function syncDate(input){
    const value=input.closest(".plan-date")?.querySelector(".plan-date-text");
    if(!value)return;
    value.textContent=input.value?parse(input.value).toLocaleDateString("ru-RU",{day:"numeric",month:"short",year:"numeric"}).replace(/\s*г\.$/,""):"Выбрать";
  }
  function field(label,input){
    const l=el("label","pfield");
    l.append(el("span",null,label));
    if(input.type!=="date"){l.append(input);return l}
    const wrap=el("span","plan-date"),value=el("span","plan-date-text");
    value.setAttribute("aria-hidden","true");
    wrap.append(value,input);l.append(wrap);syncDate(input);
    input.addEventListener("input",()=>syncDate(input));
    input.addEventListener("change",()=>syncDate(input));
    return l;
  }
  function showReadingMaterial(def,description){
    const material=el("div","psecs plan-reading-material");
    const title=el("div","classic-plan-preview");
    title.append(icoEl(scheduleBookKind(def)),el("b",null,description));
    material.append(el("span","plab","Что читаем"),title);
    sheet.append(material);
    return material;
  }
  function schedulePreview(){
    const section=el("section","pprev");
    const body=el("div","plan-preview-body");
    body.setAttribute("role","status");
    section.append(el("h3","plan-preview-title","Предпросмотр расписания"),body);
    sheet.append(section);
    return {section,body};
  }
  let draftsOpen=false;
  function list(){
    sheet.textContent="";sheet.classList.remove("msform");sheet.append(head("Добавить расписание"));sheet.scrollTop=0;
    const opt=(ic,title,sub,cls,fn)=>{const b=el("button","wopt "+cls);b.type="button";b.append(icoEl(ic));const t=el("span","ptxt");t.append(el("b",null,title),el("span","wopt-sub",sub));b.append(t);b.addEventListener("click",fn);return b};
    sheet.append(
      opt("bible","Библия","Ветхий Завет, Новый Завет или отдельные книги","bib",()=>custom()),
      el("h3","plan-section","Жизнеизучение и книги служения"),
      opt("life-study","Жизнеизучение","Всех книг Библии","lsb",()=>ms(null,"ls")),
      opt("ministry","Книги служения","По категориям","msb",()=>ms(null,"other")),
      el("h3","plan-section","Готовые расписания"));
    {
      const active=churchOn();
      const ch=opt("bible",SPB_NAME,"Вся Библия за 2 года","spb church-option"+(active?" church-active":""),()=>{if(churchOn())return;close();enableChurch()});
      const copy=ch.querySelector(".ptxt");
      const tags=el("span","wopt-tags");
      const shared=el("span","wopt-tag");shared.append(uiIco("users"),el("span",null,"Совместное"));
      const dates=el("span","wopt-tag");dates.append(uiIco("calendar"),el("span",null,"Общие даты"));
      dates.title="Даты общие для всех читающих — выбрать свои нельзя";
      tags.append(shared,dates);copy.append(tags);
      if(active){
        ch.disabled=true;
        const status=el("span","church-status");status.append(uiIco("check"),el("span",null,"Уже читаю"));
        copy.append(status);
      }
      sheet.append(ch);
    }
    if(!confClosed()&&!(tracks().conf&&confSt().joined))sheet.append(opt("peak","Челлендж «Божья гора»","Исход 19–20 и Псалом 119 · до 28 октября · с друзьями","ch",()=>{close();state.planChosen=true;confJoin();render();toast("Вы в челлендже! Он на главной")}));
    sheet.append(scheduleDraftsPanel({open:draftsOpen,onToggle:v=>{draftsOpen=v},beforeRestore:close,refresh:list}));

  }
  function card(name,desc,id,go){
    const b=el("button","pitem"+(id===SCHED.id?" on":""));b.type="button";
    const t=el("div","ptxt");t.append(el("b",null,name),el("span",null,desc));
    const n=planProgress(id);if(n&&id!==SCHED.id)t.append(el("span","pdone","Продолжить · прочитано отрывков: "+n));
    b.append(t);if(id===SCHED.id)b.append(el("span","pmark","✓"));b.addEventListener("click",go);return b;
  }
  function custom(E){
    if(E&&E.ms)return ms(E);
    // Personal Bible schedules use the same simple editor in both reader modes.
    const simple=!!(window.VSloveClassicPlan&&!window.__planPick);
    const locked=!!E&&!window.__planPick;
    const auto=window.VSloveClassicPlan;
    sheet.classList.remove("msform");sheet.classList.toggle("pickmode",!!window.__planPick);
    sheet.textContent="";sheet.append(head(E?"Изменить расписание":"Библия"));sheet.scrollTop=0;
    const f={name:E?.name||"",start:today(),mode:"par",by:"end",end:add(today(),364),amount:3};
    if(simple&&!E){f.by="chapters";f.amount=1;f.mode="seq"}
    const template=E&&TEMPLATES.find(t=>t.id===E.id);
    if(E){
      f.start=E.start||f.start;
      f.mode=E.mode||template?.mode||"seq";
      f.by=E.by||"end";
      f.end=E.end||add(f.start,(E.days||template?.days||365)-1);
      f.amount=E.amount||f.amount;
    }
    f.emb="bible";
    const nmf=el("div","pname"),nm=el("input");nm.value=f.name;nm.maxLength=40;nm.placeholder="Например: Евангелия";nm.setAttribute("aria-label","Название расписания");
    const nmh=el("span","pnh","Название расписания");nmh.append(el("small",null," — видите вы и друзья"));
    const nmMsg=el("span","pnmsg","👆 Напишите название — без него расписание не сохранить");
    nm.addEventListener("input",()=>{f.name=nm.value.trim();if(f.name)nmf.classList.remove("need")});
    const nmRow=el("div","pnrow");nmRow.append(nm);nmf.append(nmh,nmRow,nmMsg);
    const st=el("input");st.type="date";st.value=f.start;st.addEventListener("change",()=>{f.start=st.value||today();upd()});
    const stF0=field("Дата начала",st);if(!simple&&!locked)sheet.append(nmf);
    // что читать: включите Ветхий и/или Новый Завет, затем отметьте нужные книги (название раздела — выбрать весь раздел)
    const originalBooks=E&&(Array.isArray(E.books)&&E.books.length?E.books:BOOKS.filter(b=>(E.sec?.length?E.sec:template?.sec||ALLSEC).includes(b.s)).map(b=>b.a));
    f.books=new Set(originalBooks||[]);
    if(locked){
      const selected=BOOKS.filter(b=>f.books.has(b.a));
      const fullTestament=selected.length===66||selected.length===39&&selected.every(b=>b.t==="ot")||selected.length===27&&selected.every(b=>b.t==="nt");
      showReadingMaterial(E,fullTestament?autoName(f.books):selected.map(b=>b.n).join(", "));
    }else showBookPicker();
    function showBookPicker(){
      const secBox=el("div","psecs");const cnt=el("span","pcnt");const lab=el("span","plab plan-books-heading","Что читать");lab.append(cnt);secBox.append(lab);
      // Быстрый выбор книг: все 66 или целиком один Завет.
      const quick=el("div","ptest ptest-select"),qAll=el("button","pchip pt-full","Вся Библия"),qOt=el("button","pchip pt-ot","Ветхий Завет"),qNt=el("button","pchip pt-nt","Новый Завет");
      const presets=[[qAll,BOOKS],[qOt,BOOKS.filter(b=>b.t==="ot")],[qNt,BOOKS.filter(b=>b.t==="nt")]];
      const selectedExactly=list=>f.books.size===list.length&&list.every(b=>f.books.has(b.a));
      presets.forEach(([b,list])=>{b.type="button";quick.append(b);b.addEventListener("click",()=>{
        f.books=selectedExactly(list)?new Set():new Set(list.map(book=>book.a));search.value="";details.open=false;drawSecs();upd();
      })});
      const details=el("details","book-picker"),summary=el("summary",null,"Выбрать отдельные книги");
      const arrow=el("span","chev");arrow.setAttribute("aria-hidden","true");summary.append(arrow);
      const search=el("input","nsearch"),secs=el("div","pbooks");
      search.type="search";search.placeholder="Найти книгу Библии";search.setAttribute("aria-label",search.placeholder);
      search.addEventListener("input",drawSecs);
      details.append(summary,search,secs);
      cnt.setAttribute("aria-live","polite");
      const normalize=text=>text.toLowerCase().replaceAll("ё","е").trim();
      function drawSecs(){
        secs.textContent="";
        const query=normalize(search.value);
        SECTIONS.forEach(([id,name,t])=>{
          const list=BOOKS.filter(b=>b.s===id&&normalize(b.n+" "+b.a+" "+name).includes(query));
          if(!list.length)return;
          const grp=el("div","pbgrp "+t),chips=el("div","pbchips");
          const h=el("button","pbsec");h.type="button";
          const buttons=list.map(b=>{
            const c=el("button","pbook-c",b.n.replace(/^Евангелие (от|по) /,"По "));c.type="button";c.title=b.n;
            c.addEventListener("click",()=>toggle([b]));chips.append(c);return c;
          });
          function refresh(){
            const n=list.filter(b=>f.books.has(b.a)).length;
            h.textContent=name+" · "+(n===list.length?"Снять выбор":"Выбрать все")+" ("+list.length+")";
            h.setAttribute("aria-pressed",n===list.length?"true":n?"mixed":"false");
            buttons.forEach((c,i)=>{
              const on=f.books.has(list[i].a);
              c.classList.toggle("on",on);c.setAttribute("aria-pressed",String(on));
            });
          }
          function toggle(books){
            const remove=books.every(b=>f.books.has(b.a));
            books.forEach(b=>remove?f.books.delete(b.a):f.books.add(b.a));
            refresh();updateCount();upd();
          }
          h.addEventListener("click",()=>toggle(list));refresh();
          grp.append(h,chips);secs.append(grp);
        });
        if(!secs.childElementCount)secs.append(el("span","hint","Книги не найдены. Проверьте название."));
        updateCount();
      }
      function updateCount(){
        presets.forEach(([b,list])=>{const on=selectedExactly(list);b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))});
        cnt.textContent="Выбрано "+f.books.size+" из "+BOOKS.length;
      }
      drawSecs();secBox.append(quick,details);sheet.append(secBox);
    }
    // как читать
    const modeBox=el("div","psecs");modeBox.append(el("span","plab","Как читать"));
    const radio=(name,opts,get,set)=>{const w=el("div","pradios");opts.forEach(([v,t])=>{const l=el("label","pradio");const r=el("input");r.type="radio";r.name=name;r.value=v;r.checked=get()===v;r.addEventListener("change",()=>{set(v);upd()});l.append(r,el("span",null,t));w.append(l)});return w};
    modeBox.append(radio("pmode",[["par","Каждый день отрывок из Ветхого и из Нового Завета"],["seq","Подряд, по порядку книг"]],()=>f.mode,v=>f.mode=v));
    if(!simple&&!locked)sheet.append(modeBox);
    // темп
    const paceBox=el("div","psecs");paceBox.append(el("span","plab","Темп"));
    const endI=el("input");endI.type="date";endI.value=f.end;endI.addEventListener("change",()=>{f.end=endI.value;upd()});
    const amt=el("input");amt.type="number";amt.min="1";amt.max="500";amt.value=f.amount;amt.inputMode="numeric";amt.addEventListener("input",()=>{f.amount=Math.max(1,+amt.value||1);upd()});
    const paceRow=el("div","prow"),endField=field("Закончить к дате",endI);
    const drawPace=()=>{
      paceRow.replaceChildren(stF0);
      if(f.by==="end")paceRow.append(endField);
      else{amt.value=f.amount;paceRow.append(field(f.by==="verses"?"Стихов в день":"Глав в день",amt))}
    };
    const amounts={chapters:simple?1:3,verses:40};
    const pace=radio("plan-pace",[["chapters","По главам"],["verses","По стихам"],["end","К дате"]],()=>f.by,by=>{
      if(f.by!=="end")amounts[f.by]=f.amount;
      f.by=by;
      if(by!=="end")f.amount=amounts[by];
      drawPace();
    });
    pace.classList.add("plan-pace");
    pace.setAttribute("role","radiogroup");
    pace.setAttribute("aria-label","Темп чтения");
    paceBox.append(pace,paceRow);
    drawPace();sheet.append(paceBox);
    const {section:preview,body:prev}=schedulePreview();
    const go=el("button","btn-main",E?"Сохранить изменения":"Создать и начать читать");go.type="button";if(window.__planPick)go.textContent="Готово — читаем это в группе";sheet.append(go);
    if(E)sheet.append(el("p","hint","Если поменять дату или темп, расписание начнётся заново с первого дня. Серия дней сохранится."));
    sheet.append(el("p","hint","Читаем каждый день. Главы распределяются равномерно, в конце книги чтение продолжается со следующей выбранной книги. При темпе по стихам отрывки делятся по числу стихов."));
    const newId=E?.id||"my-"+Date.now().toString(36);
    function autoIdentity(){
      if(E||!simple||!f.books.size)return;
      f.name=auto.title(BOOKS,SECTIONS,[...f.books]);
      f.mode=BOOKS.some(b=>f.books.has(b.a)&&b.t==="ot")&&BOOKS.some(b=>f.books.has(b.a)&&b.t==="nt")?"par":"seq";
    }
    const timing=()=>({start:f.start,by:f.by,end:f.end,amount:f.amount});
    const timingKey=()=>JSON.stringify([f.start,f.by,f.by==="end"?f.end:f.amount]);
    const initialTiming=timingKey();
    const changed=()=>timingKey()!==initialTiming;
    const def=()=>{
      if(locked)return changed()?{...E,...timing(),layout:"balanced-v2",mode:f.mode==="t31"?"par":f.mode}:E;
      return {id:newId,custom:true,layout:"balanced-v2",name:f.name,emb:f.emb,books:BOOKS.filter(b=>f.books.has(b.a)).map(b=>b.a),mode:f.mode,...timing()};
    };
    function upd(){endI.min=add(f.start,1);preview.classList.toggle("needs-books",!f.books.size);prev.textContent="";if(go.dataset.arm){delete go.dataset.arm;go.classList.remove("warn");go.textContent=E?"Сохранить изменения":"Создать и начать читать"}
      if(!st.value){prev.append(el("b",null,"Укажите дату начала"));go.disabled=true;return}
      if(f.by!=="end"&&(!amt.validity.valid||!amt.value)){prev.append(el("b",null,"Введите целое число от 1 до 500"));go.disabled=true;return}
      if(!f.books.size){prev.append(el("b",null,"Выберите хотя бы одну книгу"));go.disabled=true;return}
      if(f.by==="end"&&(!f.end||f.end<=f.start)){prev.append(el("b",null,"Дата окончания должна быть позже начала"));go.disabled=true;return}
      try{autoIdentity();const S=buildSched(def());if(simple&&!E){const label=el("div","classic-plan-preview");label.append(icoEl(f.emb),el("b",null,f.name));prev.append(label)}prev.append(el("b",null,schedSummary(S)),el("span",null,"В среднем ~"+versesPerDay(S)+" стихов в день · первый день: "+S.keys.map(k=>refStr(part2(S,k,0))).join(" и ")));go.disabled=false}catch(e){console.warn(e);prev.append(el("b",null,"Не получилось составить расписание"));go.disabled=true}}
    upd();
    go.addEventListener("click",()=>{const d=def();if(window.__planPick){const cb=window.__planPick;window.__planPick=null;close();cb(d);return}
      if(!E&&!f.name){nmf.classList.remove("need");void nmf.offsetWidth;nmf.classList.add("need");nmf.scrollIntoView({behavior:reduceMotion()?"instant":"smooth",block:"center"});setTimeout(()=>nm.focus({preventScroll:true}),350);vibrate(20);return}
      if(E){
        if(!changed()){close();return}
        // Если меняется календарь, прежние отметки по номерам дней больше не подходят.
        if(!go.dataset.arm&&planProgress(E.id)){go.dataset.arm="1";go.classList.add("warn");go.textContent="Начать заново с 1-го дня? Прочитано отрывков: "+planProgress(E.id)+" — нажмите ещё раз";return}
        if(E.id!==SCHED.id){undoSnap=null;state.myScheds=state.myScheds||{};state.myScheds[E.id]=d;state.plans=state.plans||{};state.plans[E.id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:d};
          save();close();render();toast("Сохранено. Расписание начнётся заново");return}
        d.fresh=true}
      else if(tracks().spb&&!noPlan()&&!noActive()){
        state.myScheds=state.myScheds||{};state.myScheds[d.id]=d;state.plans=state.plans||{};state.plans[d.id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:d};
        state.extra=state.extra||{};state.extra[d.id]=true;state.planChosen=true;save();close();setSchedView("");render();
        toast("«"+d.name+"» создано и включено — оно на главной в «Чтении на сегодня»");return}
      else{try{sessionStorage.setItem("ogonek-made","1")}catch(e){}}
      switchPlan(d)});
  }
  // книга служения: Жизнеизучение или другая книга, темп — сообщений (глав) в неделю
  function ms(E,initialTab){
    if(!state.msSeen){state.msSeen=true;save();try{applyPtr();renderSchedList()}catch(e){}}
    const fixedTab=initialTab==="ls"||initialTab==="other"?initialTab:"";
    const heading=E?"Изменить расписание":fixedTab==="ls"?"Жизнеизучение":fixedTab==="other"?"Книги служения":"Книга служения";
    sheet.textContent="";sheet.classList.add("msform");sheet.classList.toggle("pickmode",!!window.__planPick);sheet.append(head(heading));sheet.scrollTop=0;
    const locked=!!E&&!window.__planPick;
    const f={ms:E?E.ms:160,from:E&&E.from||1,pw:E&&E.pw||2,start:E&&E.start||today(),tab:fixedTab||"ls",wd:E&&Array.isArray(E.wd)&&E.wd.some(Boolean)?E.wd.map(Boolean):[true,true,true,true,true,true,true],paper:E?!!E.paper:true,by:E&&E.by||"week",ppd:E&&E.ppd||5,end:E&&E.end||""};
    if(msBook(f.ms)&&msBook(f.ms).k!=="ls")f.tab="other";
    if(fixedTab==="other"){f.tab="other";f.oopen=true}
    function updateMsIdentity(){
      const B=msBook(f.ms);if(!B)return;
      f.name=(locked&&E.name)||B.t;
      f.emb=(locked&&E.emb)||scheduleBookKind(f);
    }
    updateMsIdentity();
    // выбор книги
    const bookBox=el("div","psecs");bookBox.append(el("span","plab msh","Что читать"));
    const tabs=el("div","pradios mstabs");
    const tabBtn=(v,t)=>{
      const b=el("button","pbook-c mstab",t);b.type="button";
      b.addEventListener("click",()=>{
        f.tab=v;
        if(v==="other")f.oopen=true;
        else if(msBook(f.ms).k!=="ls"){pickBook(lastStudy);return}
        drawBooks();
        if(v==="ls")upd();
      });
      tabs.append(b);return b;
    };
    const tLs=tabBtn("ls","Жизнеизучение Библии"),tOt=tabBtn("other","Другие книги");
    const grid=el("div","pbchips msgrid"),info=el("div","msinfo");
    const study=el("button","msfrom");
    let lastStudy=f.tab==="ls"?f.ms:160;
    const books=MSB.ls.map(([id,title,ok],i)=>({
      value:id,title,disabled:!ok,group:i<18?"Ветхий Завет":"Новый Завет"
    }));
    schedulePicker(study,"Книга Жизнеизучения",books,lastStudy,id=>{lastStudy=id;pickBook(id)});
    const PAGE_SIZE=30;
    let bookMatches=[],bookShown=0,lastBookCat=-1,bookSentinel=null;
    function appendBookPage(){
      if(bookShown>=bookMatches.length)return false;
      const w=(f.oq||"").trim(),flat=!!w||f.oc!=null;
      const batch=bookMatches.slice(bookShown,bookShown+PAGE_SIZE);
      batch.forEach(([id,n,a,c])=>{
        if(!flat&&c!==lastBookCat){grid.append(el("span","msdiv",MSB.cats[c]));lastBookCat=c}
        const r=el("button","msrowb"+(f.ms===id?" on":""));r.type="button";r.append(el("b",null,n));
        r.addEventListener("click",()=>pickBook(id));grid.append(r);
      });
      bookShown+=batch.length;
      if(bookSentinel)bookSentinel.remove();
      bookSentinel=null;
      if(bookShown<bookMatches.length){bookSentinel=el("div","ms-sentinel");bookSentinel.setAttribute("aria-hidden","true");grid.append(bookSentinel)}
      return true;
    }
    function pickBook(id){const fromList=f.tab==="other"&&f.oopen;f.ms=id;f.from=1;updateMsIdentity();f.oopen=false;drawBooks();drawFrom();upd();
      if(fromList)setTimeout(()=>{info.scrollIntoView({behavior:reduceMotion()?"instant":"smooth",block:"start"})},60)}
    function drawBooks(){grid.textContent="";grid.scrollTop=0;bookSentinel=null;tLs.classList.toggle("on",f.tab==="ls");tOt.classList.toggle("on",f.tab==="other");
      tLs.setAttribute("aria-pressed",String(f.tab==="ls"));tOt.setAttribute("aria-pressed",String(f.tab==="other"));
      if(f.tab==="ls"){grid.append(study);bookMatches=[];bookShown=0}
      else{
        // поиск по ~430 книгам: название, автор, раздел и размер книги
        const w=(f.oq||"").trim().toLowerCase(),size=f.osize||"";
        bookMatches=MSB.other.filter(([id,n,a,c])=>{
          if(f.oa!=null&&!(a||"").includes(f.oa))return false;
          if(f.oc!=null&&c!==f.oc)return false;
          if(size){
            const chapters=MSB.toc[String(id)]?.m.length||0;
            if(size==="short"&&chapters>5)return false;
            if(size==="medium"&&(chapters<6||chapters>15))return false;
            if(size==="large"&&(chapters<16||chapters>30))return false;
            if(size==="xlarge"&&chapters<=30)return false;
          }
          return !w||(n+" "+(a||"")).toLowerCase().includes(w);
        });
        bookShown=0;lastBookCat=-1;
        appendBookPage();
        if(!bookMatches.length)grid.append(el("p","hint","Ничего не нашлось. Попробуйте другое слово."));
      }
      const listOpen=f.tab!=="other"||f.oopen;oCtl.hidden=f.tab!=="other"||!f.oopen;grid.hidden=!listOpen;grid.classList.toggle("msolist",f.tab==="other");
      // пока книга не выбрана, остальные шаги не показываем
      const choosing=f.tab==="other"&&f.oopen;
      [paceBox,stF,preview,go].forEach(x=>x.hidden=choosing);
      if(choosing)fromF.hidden=papL.hidden=weekNote.hidden=true;
      const B=msBook(f.ms);info.textContent="";info.classList.toggle("pick",f.tab==="other"&&!f.oopen);
      info.hidden=choosing;
      if(!B||choosing)return;
      const units=msUnits(B),pages=units.reduce((sum,u)=>sum+u.pages,0);
      const meta=[B.a||"автор не указан"];
      if(units.length>1){
        const word=B.k==="ls"?plural(units.length,"сообщение","сообщения","сообщений"):plural(units.length,"глава","главы","глав");
        meta.push(units.length+" "+word);
      }
      meta.push(pages+" стр.");
      const bookTitle=el("div","classic-plan-preview");
      bookTitle.append(icoEl(f.emb),el("b",null,B.t));
      info.append(bookTitle,el("span",null,meta.join(" · ")));
      if(f.tab==="other"){
        const ch=el("button","btn mschange","Сменить книгу");ch.type="button";
        const icon=el("span");
        icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16l-4-4m4 14H4l4 4"/></svg>';
        ch.prepend(icon);
        ch.addEventListener("click",()=>{
          f.oopen=true;drawBooks();
          oCtl.scrollIntoView({behavior:reduceMotion()?"instant":"smooth",block:"start"});
        });
        info.append(ch);
      }
    }
    // поиск и фильтры для «Других книг» — создаются один раз, чтобы не терять фокус
    const oCtl=el("div","msoctl");
    const oHead=el("div","msf-head");oHead.append(uiIco("filter"),el("b",null,"Выберите книгу"));oCtl.append(oHead);
    const oSearch=el("label","msf-field");
    oSearch.append(el("span","msf-label","Поиск"));
    const oSearchBox=el("span","msf-search");oSearchBox.append(uiIco("search"));
    const oS=el("input","nsearch msq");oS.type="search";oS.placeholder="Название или автор";oS.setAttribute("aria-label","Поиск: название или автор");
    oSearchBox.append(oS);oSearch.append(oSearchBox);oCtl.append(oSearch);
    oS.addEventListener("input",()=>{f.oq=oS.value;drawBooks()});
    const oAuthor=el("div","msf-field");
    oAuthor.append(el("span","msf-label","Автор"));
    const oA=el("div","msf-chips msau");[["Все",null],["Уитнесс Ли","Уитнесс Ли"],["Вочман Ни","Вочман Ни"]].forEach(([t,v])=>{const b=el("button","pbook-c",t);b.type="button";b.style.setProperty("--c","#7a5cc4");
      b.addEventListener("click",()=>{f.oa=v;oA.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));drawBooks()});if(v===null)b.classList.add("on");oA.append(b)});
    oAuthor.append(oA);oCtl.append(oAuthor);
    const oFilters=el("div","msf-row");
    const oSection=el("label","msf-field");
    oSection.append(el("span","msf-label","Раздел"));
    const oC=el("button","msfrom");
    const sections=MSB.cats.map((c,i)=>({value:i,title:c+" ("+MSB.other.filter(r=>r[3]===i).length+")"}));
    sections.unshift({value:null,title:"Все разделы"});
    schedulePicker(oC,"Раздел",sections,null,v=>{f.oc=v;drawBooks()});
    oSection.append(oC);oFilters.append(oSection);
    const oSize=el("label","msf-field");
    oSize.append(el("span","msf-label","Размер"));
    const oZ=el("button","msfrom mssize");
    const sizes=[["Все размеры",""],["До 5 глав","short"],["6–15 глав","medium"],["16–30 глав","large"],["Больше 30 глав","xlarge"]];
    schedulePicker(oZ,"Размер книги",sizes.map(([title,value])=>({title,value})),"",v=>{f.osize=v;drawBooks()});
    oSize.append(oZ);oFilters.append(oSize);oCtl.append(oFilters);
    oCtl.hidden=true;
    grid.addEventListener("scroll",()=>{
      if(f.tab!=="other"||!f.oopen)return;
      if(grid.scrollHeight-grid.scrollTop-grid.clientHeight<140)appendBookPage();
    });
    bookBox.append(...(fixedTab?[]:[tabs]),oCtl,grid,info);
    // с какого сообщения
    const fromControl=el("button","ms-chapter");
    // уже прочитанное до знакомства с «В Слове» (например, в бумажной книге) — сразу на книжную полку
    const papL=el("label","pradio mspaper"),papI=el("input"),papT=el("span");papI.type="checkbox";papI.checked=f.paper;papI.addEventListener("change",()=>{f.paper=papI.checked});papL.append(papI,papT);
    const fromF=el("label","pfield"),fromL=el("span","msh");
    fromF.append(fromL,fromControl);
    function drawFrom(){
      const B=msBook(f.ms);
      fromL.textContent=B.k==="ls"?"Начать с сообщения":"Начать с главы";
      const units=msUnits(B).map(u=>({value:u.n,title:u.n+". "+u.title}));
      schedulePicker(fromControl,fromL.textContent,units,f.from,v=>{f.from=v;upd()});
    }
    // темп
    const paceBox=el("div","psecs"),paceL=el("span","plab msh","Сообщений в неделю"),pw=el("div","mspw");
    // дни недели, в которые читаем
    const wdL=el("span","plab msh","Дни чтения"),wdRow=el("div","mspw mswd");
    const wdBtns=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((t,i)=>{const b=el("button","pbook-c",t);b.type="button";b.style.setProperty("--c","var(--link)");
      b.addEventListener("click",()=>{if(f.wd[i]&&f.wd.filter(Boolean).length===1){toast("Нужен хотя бы один день чтения");return}f.wd[i]=!f.wd[i];upd()});wdRow.append(b);return b});
    const wdHint=el("span","mswdh");
    const byL=el("span","plab msh","Темп"),byRow=el("div","mspw msby");
    const byBtns=[["week","В неделю"],["pages","Страниц в день"],["end","К дате"],...(!window.__planPick?[["free","Свободно"]]:[])].map(([v,t])=>{const b=el("button","pbook-c",t);b.type="button";b.style.setProperty("--c","var(--xp)");b.addEventListener("click",()=>{f.by=v;if(v==="end"&&!f.end){const t=new Date(f.start+"T12:00:00");t.setDate(t.getDate()+60);f.end=t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0")}upd()});byRow.append(b);return [v,b]});
    const ppdL=el("span","plab msh","Страниц в день"),ppdRow=el("div","mspw");
    const ppdBtns=[1,2,3,4,5,7,10].map(n=>{const b=el("button","pbook-c",String(n));b.type="button";b.style.setProperty("--c","var(--link)");b.addEventListener("click",()=>{f.ppd=n;upd()});ppdRow.append(b);return [n,b]});
    const endI=el("input");endI.type="date";endI.addEventListener("change",()=>{f.end=endI.value;upd()});const endF=field("Закончить к дате",endI);endF.firstChild.className="msh";
    const msDates=el("div","prow msdates");paceBox.append(byL,byRow,wdL,wdRow,wdHint,paceL,pw,ppdL,ppdRow,msDates);
    const pwBtns=[1,2,3,4,5,6,7].map(n=>{const b=el("button","pbook-c",String(n));b.type="button";b.style.setProperty("--c","var(--link)");b.addEventListener("click",()=>{f.pw=n;upd()});pw.append(b);return b});
    const st=el("input");st.type="date";st.value=f.start;st.addEventListener("change",()=>{f.start=st.value||today();upd()});
    const stF=field("Дата начала",st);stF.firstChild.className="msh";msDates.append(stF,endF);
    if(locked){
      const B=msBook(E.ms),material=showReadingMaterial(E,B.t);
      if(f.from>1)material.append(el("span","hint",(B.k==="ls"?"С сообщения ":"С главы ")+f.from));
    }else sheet.append(bookBox,fromF,papL);
    sheet.append(paceBox);
    const {section:preview,body:prev}=schedulePreview();
    preview.classList.add("msprev");
    const go=el("button","btn-main",E?"Сохранить изменения":"Создать и начать читать");go.type="button";if(window.__planPick)go.textContent="Готово — читаем это в группе";sheet.append(go);
    const weekNote=el("p","hint","Неделя — с понедельника по воскресенье. Дни чтения делятся между сообщениями по числу страниц; один день не захватывает два сообщения. В дни без чтения расписание отдыхает — серия от этого не прерывается, если в этот день читаете Библию.");sheet.append(weekNote);
    const def=()=>({
      id:E?.id||"ms-"+Date.now().toString(36),custom:true,ms:f.ms,from:!locked&&f.by==="free"?1:f.from,
      ...(f.by==="free"?{by:"free"}:{pw:f.pw}),
      ...(f.by==="pages"?{by:"pages",ppd:f.ppd}:f.by==="end"&&f.end?{by:"end",end:f.end}:{}),
      ...(f.by==="free"||f.wd.every(Boolean)?{}:{wd:f.wd.map(x=>x?1:0)}),
      ...((locked&&E.paper||f.by!=="free"&&f.from>1&&f.paper)?{paper:true}:{}),
      ...(locked&&Object.hasOwn(E,"rev")?{rev:E.rev}:{}),
      name:f.name,emb:f.emb,start:f.start
    });
    function upd(){
      if(f.tab==="other"&&f.oopen){fromF.hidden=papL.hidden=true;return}
      if(go.dataset.arm){delete go.dataset.arm;go.classList.remove("warn");go.textContent=E?"Сохранить изменения":"Создать и начать читать"}
      const B=msBook(f.ms),isLs=B.k==="ls";paceL.textContent=isLs?"Сообщений в неделю":"Глав в неделю";const one=B.m.length<2;fromF.hidden=one;paceL.hidden=one||f.by!=="week";pw.hidden=one||f.by!=="week";ppdL.hidden=ppdRow.hidden=f.by!=="pages";endF.hidden=f.by!=="end";endI.value=f.end||"";syncDate(endI);endI.min=add(f.start,1);byBtns.forEach(([v,b])=>b.classList.toggle("on",f.by===v));ppdBtns.forEach(([n,b])=>b.classList.toggle("on",f.ppd===n));
      const free=f.by==="free";
      wdL.hidden=wdRow.hidden=wdHint.hidden=msDates.hidden=weekNote.hidden=free;
      byBtns.forEach(([v,b])=>b.setAttribute("aria-pressed",String(f.by===v)));
      if(!free&&!st.value){prev.textContent="Укажите дату начала";go.disabled=true;return}
      if(f.by==="end"&&(!f.end||f.end<=f.start)){prev.textContent="Дата окончания должна быть позже начала";go.disabled=true;return}
      if(free){
        fromF.hidden=papL.hidden=true;go.disabled=false;
        prev.textContent="";prev.append(el("b",null,"Свободное чтение"),el("span",null,"Читайте и отмечайте в любом порядке, без сроков."));
        return;
      }
      const K=f.wd.filter(Boolean).length;if(f.pw>K)f.pw=K;
      wdBtns.forEach((b,i)=>{b.classList.toggle("on",f.wd[i]);b.setAttribute("aria-pressed",String(f.wd[i]))});
      wdHint.textContent=K===7?"Каждый день":K+" "+plural(K,"день","дня","дней")+" в неделю · в остальные — отдых";
      pwBtns.forEach((b,i)=>{b.classList.toggle("on",i+1===f.pw);b.setAttribute("aria-pressed",String(i+1===f.pw));b.disabled=i+1>K;b.classList.toggle("off",i+1>K)});

      papL.hidden=f.from<=1;papT.textContent=(isLs?"Сообщения":"Главы")+" "+(f.from===2?"1":"1–"+(f.from-1))+" уже прочитаны (например, в бумажной книге) — поставить их на книжную полку";
      prev.textContent="";let S;try{S=buildMs(def())}catch(e){console.warn(e);prev.append(el("b",null,"Не получилось составить расписание"));go.disabled=true;return}go.disabled=false;
      const reads=S.plan.filter(r=>r[0]&&r[0]!=="Повторение:"),nRev=S.plan.filter(r=>r[0]==="Повторение:").length,pages=msUnits(B).slice(f.from-1).reduce((s,u)=>s+u.pages,0),weeks=Math.ceil((S.plan.length+msDow(S.start))/7);
      const mins=Math.round(pages/Math.max(1,reads.length)*MS_MIN);
      prev.append(el("b",null,weeks+" "+plural(weeks,"неделя","недели","недель")+" · до "+fmtLong(add(S.start,S.plan.length-1))),
        el("span",null,"В день ~"+(pages/Math.max(1,reads.length)).toFixed(1).replace(".",",")+" стр. — около "+mins+" мин"+(nRev?" · дней повторения: "+nRev:"")+(mins>30?" · много за раз — можно добавить дни чтения":"")));
      // как выглядят первые две недели
      const tb=el("div","msweek");const W=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
      for(let p=0;p<Math.min(S.plan.length,14-msDow(S.start));p++){const r=S.plan[p],dt=add(S.start,p),dw=msDow(dt);
        if(p===0||dw===0)tb.append(el("span","mswh",p===0?"Первая неделя":"Вторая неделя"));
        const ln=el("div","msday"+(!r[0]?" rest":r[0]==="Повторение:"?" rev":"")+(dw===6?" sun":""));ln.append(el("span","msdw",W[dw]+" "+parse(dt).getDate()),el("b",null,r[0]?r[0]+" "+r[1]:"отдых"));if(r[0])ln.append(el("span","mst",r[5]));tb.append(ln)}
      prev.append(tb);
    }
    if(!locked){drawBooks();drawFrom()}
    upd();
    const timingKey=()=>JSON.stringify([f.by,...(f.by==="free"?[]:[f.start,f.wd,f.by==="pages"?f.ppd:f.by==="end"?f.end:f.pw])]);
    const initialTiming=timingKey();
    go.addEventListener("click",()=>{const d=def();if(window.__planPick){const cb=window.__planPick;window.__planPick=null;close();cb(d);return}
      if(E){
        if(timingKey()===initialTiming){close();return}
        const primary=E.id===SCHED.id;
        if(d.by==="free"){
          const record=primary?state:xSt(E.id);
          record.nt=freeBookProgress(E,d,record.nt);
          if(primary)state.schedDef=d;else record.def=d;
          state.myScheds=state.myScheds||{};state.myScheds[d.id]=d;
          undoSnap=null;close();
          if(primary)saveAndReloadPlan();else{save();render()}
          toast("Свободное чтение. Отметки сохранены");return;
        }
        if(!go.dataset.arm&&planProgress(E.id)){go.dataset.arm="1";go.classList.add("warn");go.textContent="Начать заново с 1-го дня? Прочитано отрывков: "+planProgress(E.id)+" — нажмите ещё раз";return}
        if(primary){close();switchPlan({...d,fresh:true});return}
        undoSnap=null;
        state.myScheds=state.myScheds||{};state.myScheds[E.id]=d;state.plans=state.plans||{};state.plans[E.id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:d};
        save();close();render();toast("Сохранено. Расписание начнётся заново");return}
      // книга служения читается рядом с основным расписанием Библии
      if(!(tracks().spb&&!noPlan()&&!noActive())){toast("Сначала включите основное расписание Библии — книга служения читается рядом с ним");return}
      state.myScheds=state.myScheds||{};state.myScheds[d.id]=d;state.plans=state.plans||{};state.plans[d.id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:d};
      state.extra=state.extra||{};state.extra[d.id]=true;state.planChosen=true;save();close();setSchedView("");render();
      toast("«"+d.name+"» добавлено — оно на главной");});
  }
  if(start==="custom")custom(E);else if(start==="ms")ms(E);else list();modal.append(sheet);document.body.append(modal);
}
function autoName(set){const a=BOOKS.filter(b=>set.has(b.a)),sh=b=>b.n.replace(/^Евангелие (от|по) /,"По ");if(!a.length)return "Моё расписание";
  if(a.length===66)return "Вся Библия";if(a.length===39&&a.every(b=>b.t==="ot"))return "Ветхий Завет";if(a.length===27&&a.every(b=>b.t==="nt"))return "Новый Завет";
  if(a.length===1)return a[0].n;
  const secs=SECTIONS.filter(([id])=>BOOKS.filter(b=>b.s===id).every(b=>set.has(b.a))),cov=new Set(secs.flatMap(([id])=>BOOKS.filter(b=>b.s===id).map(b=>b.a)));
  let n;if(secs.length&&secs.length<=3&&a.every(b=>cov.has(b.a)))n=secs.map(x=>x[1]).join(", ");
  else if(a.length<=3)n=a.map(sh).join(", ");else n=sh(a[0])+" — "+sh(a[a.length-1]);
  return n.length>40?n.slice(0,39)+"…":n}
function part2(S,k,p){return rowPassage(S.plan[Math.min(p,S.plan.length-1)],k)}
function SCHED_SPB(){return buildSched({id:"spb"})}
$("planOpen").addEventListener("click",openPlans);
$("booksOpen").addEventListener("click",()=>setPage("awards"));
$("libCard").addEventListener("click",()=>setPage("awards"));
/* ссылка с #library сразу открывает библиотеку */
if(location.hash==="#library")setTimeout(()=>{if(curPage!=="awards")setPage("awards")},400);
/* ---------- книжная полка: прочитанные книги и когда они дочитаны ---------- */
// книга прочитана, когда отмечены все её дни подряд в расписании; дата — день, когда отмечен последний из них
function booksFinished(){
  const res=[];
  const scan=(plan,keys,st,name)=>keys.forEach(k=>{
    const bi=T[k].bi, when=new Map();((st[k]&&st[k].log)||[]).forEach(x=>{if(!when.has(x.p)||x.d>when.get(x.p))when.set(x.p,x.d)});
    if(plan.some(d=>d[7])){
      const byBook=new Map();plan.forEach((row,p)=>dayParts(row,k).forEach(([book,ref])=>{const span=gemSpan(book,ref);if(!span)return;if(!byBook.has(book))byBook.set(book,[]);byBook.get(book).push({span,p})}));
      for(const [book,parts] of byBook){const total=BOOK[book].v.reduce((a,b)=>a+b,0);let covered=0,last="";for(const {span,p} of parts){if(!when.has(p)||span[0]>covered)break;covered=Math.max(covered,span[1]);if(when.get(p)>last)last=when.get(p)}if(covered===total&&last)res.push({a:book,d:last,plan:name})}
      return;
    }
    let i=0;while(i<plan.length){const b=plan[i][bi];if(!b||!BOOK[b]){i++;continue}let j=i;while(j+1<plan.length&&plan[j+1][bi]===b)j++;
      // книга должна начинаться с 1-й главы (в церковном плане последняя книга года обрывается)
      let ok=parseInt(plan[i][bi+1],10)===1, last="";
      if(ok){const lastRef=plan[j][bi+1], [,z]=chapRange(lastRef), m=/^\d+:\d+[–—-](?:\d+:)?(\d+)$/.exec(lastRef)||/^\d+:(\d+)$/.exec(lastRef);ok=z===BOOK[b].v.length&&(!m||+m[1]===BOOK[b].v[z-1])}
      for(let p=i;ok&&p<=j;p++){const d=when.get(p);if(!d)ok=false;else if(d>last)last=d}
      if(ok)res.push({a:b,d:last,plan:name});i=j+1}
  });
  scan(PLAN,KEYS,state,SCHED.name);
  Object.entries(state.plans||{}).forEach(([id,x])=>{try{const S=buildSched(x.def||{id});scan(S.plan,S.keys,x,S.name)}catch(e){}});
  return res.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
}
// для друзей: [[книга, дата первого прочтения, сколько раз], ...]
function booksSummary(){const m=new Map();booksFinished().forEach(x=>{const o=m.get(x.a);if(o)o[2]++;else m.set(x.a,[x.a,x.d,1])});return [...m.values()]}
function nextBookHint(){let best=null;KEYS.forEach(k=>{const np=nextP(k);if(np>=DAYS)return;const b=PLAN[np][T[k].bi];let j=np;while(j+1<DAYS&&PLAN[j+1][T[k].bi]===b)j++;const left=j-np+1;if(!best||left<best.left)best={b,left}});return best}
/* книжная полка: что прочитано в книгах служения — по всем расписаниям (включённым, на паузе, дочитанным) */
function msShelf(){
  const out={};
  Object.entries(state.plans||{}).forEach(([id,x])=>{const d=x.def||(state.myScheds||{})[id];if(!d||!d.ms||!msBook(d.ms))return;
    let S;try{S=buildMs(d)}catch(e){return}
    const st=x.nt||{read:[],log:[]},rd=new Set(st.read||[]),when=new Map();(st.log||[]).forEach(l=>{if(!when.has(l.p)||l.d>when.get(l.p))when.set(l.p,l.d)});
    const B=msBook(d.ms),o=out[d.ms]||(out[d.ms]={id:d.ms,B,total:B.m.length,done:new Set(),started:new Set(),finishedDates:new Map(),last:"",first:"",on:false});
    if((state.extra||{})[id])o.on=true;
    if(d.paper)for(let n=1;n<(+d.from||1);n++){o.done.add(n);o.started.add(n)} // прочитано раньше, например в бумажной книге
    const rows=new Map();S.plan.forEach((r,p)=>{if(r[6])(rows.get(r[6])||rows.set(r[6],[]).get(r[6])).push(p)});
    rows.forEach((ps,n)=>{
      const got=ps.filter(p=>rd.has(p));
      if(got.length)o.started.add(n);
      if(got.length!==ps.length)return;
      o.done.add(n);
      const date=ps.reduce((latest,p)=>when.get(p)>latest?when.get(p):latest,"");
      if(date&&(!o.finishedDates.has(n)||date<o.finishedDates.get(n)))o.finishedDates.set(n,date);
    });
    when.forEach(dt=>{if(dt>o.last)o.last=dt;if(!o.first||dt<o.first)o.first=dt});
  });
  return Object.values(out).filter(o=>o.started.size||o.on).map(o=>Object.assign(o,{n:o.done.size,pct:Math.round(o.done.size/o.total*100),full:o.done.size===o.total}))
    .sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:0);
}
function bibleReadingHistory(validDate){
  const events=new Map();
  const scan=(plan,keys,progress)=>keys.forEach(k=>{
    const bi=T[k].bi;
    for(const entry of progress[k]?.log||[]){
      for(const [id] of dayParts(plan[entry.p],k))if(BOOK[id]&&validDate(entry.d))events.set(entry.d+"|"+id,{id,date:entry.d});
    }
  });
  scan(PLAN,KEYS,state);
  for(const [id,progress] of Object.entries(state.plans||{})){
    const def=progress.def||state.myScheds?.[id]||{id};
    if(def.ms)continue;
    let schedule;
    try{schedule=buildSched(def)}catch(e){continue}
    scan(schedule.plan,schedule.keys,progress);
  }
  return [...events.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
// Reading cycles are reconstructed from dated reading marks, never from a
// schedule title or an assumed historical completion date.
function shelfCycles(total,events){
  const done=[],counts=new Uint32Array(total),firsts=[],covered=[],days=new Map();
  for(const e of events){if(!e.d||!Number.isInteger(e.a)||!Number.isInteger(e.z)||e.a<0||e.z>total||e.a>=e.z)continue;
    const key=e.d+"|"+(e.cycle||"");if(!days.has(key))days.set(key,[]);days.get(key).push(e)}
  for(const [key,parts] of [...days].sort((a,b)=>a[0].localeCompare(b[0]))){
    const d=key.split("|")[0],touched=new Set();
    for(const {a,z} of parts)for(let i=a;i<z;i++)touched.add(i);
    for(const i of touched){const n=++counts[i];if(!firsts[n])firsts[n]=d;covered[n]=(covered[n]||0)+1;
      if(covered[n]===total)done[n-1]={start:firsts[n],end:d}}
  }
  return {done,n:covered[done.length+1]||0,first:firsts[done.length+1]||""};
}
// Combine ordinal readings rather than throwing away extra completed books
// while waiting for the last book of the previous testament cycle.
function shelfTestament(ids,books){
  const histories=ids.map(id=>books.get(id)?.done||[]),n=ids.length?Math.min(...histories.map(h=>h.length)):0,done=[],seen=new Map();
  for(let i=0;i<n;i++){const pass=histories.map(h=>h[i]);done.push({start:pass.map(x=>x.start).sort()[0],end:pass.map(x=>x.end).sort().at(-1)})}
  ids.forEach((id,i)=>{if(histories[i].length>n)seen.set(id,histories[i][n])});
  return {done,seen};
}
function shelfMergeHistories(global,individual){
  const independent=individual.flat().sort((a,b)=>a.end.localeCompare(b.end)||a.start.localeCompare(b.start));
  // Separate completed schedules are distinct readings, even if marked on
  // the same date. Cross-schedule fragments still count via global coverage.
  return independent.length>global.done.length?{...global,done:independent}:global;
}
function shelfReading(){
  const sources=[{S:SCHED,st:state,active:!noActive()&&!noPlan()}],books=new Map(),ministry=new Map(),events=new Map(),activeBooks=new Map(),activeTestaments=new Map(),activeMs=new Map(),bookRuns=new Map(),sourceBooks=new Map();
  for(const [id,st] of Object.entries(state.plans||{})){if(id===SCHED.id)continue;try{sources.push({S:buildSched(st.def||state.myScheds?.[id]||{id}),st,active:!noActive()&&!noPlan()&&!!state.extra?.[id]})}catch(e){}}
  let activeBibleReading=false;
  const push=(map,id,e)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(e)};
  const newest=(m,id,x)=>{if(!m.has(id)||m.get(id).S.start<=x.S.start)m.set(id,x)};
  for(const {S,st,active} of sources){
    const local=new Map(),scope=new Set(),planned=new Map(),marked=new Map();
    if(S.ms){
      const id=String(S.def.ms),B=msBook(id);if(!B)continue;const base=B.m[0][0],total=B.last-base+1;
      for(const row of st.nt?.log||[]){const r=S.plan[row.p],m=/стр\.\s*(\d+)(?:[–—-](\d+))?/.exec(r?.[1]||"");if(!r?.[6]||!m)continue;
        const e={d:row.d,a:+m[1]-base,z:+(m[2]||m[1])-base+1,cycle:S.def.shelfRepeat?S.id:""};push(local,id,e);push(ministry,id,e)}
      if(S.def.paper&&S.def.from>1&&local.has(id)){const e={d:S.start,a:0,z:B.m[S.def.from-1]?.[0]-base};push(local,id,e);push(ministry,id,e)}
      if(active)newest(activeMs,String(id),{S,progress:shelfCycles(total,local.get(id)||[])});continue;
    }
    for(const k of S.keys){
      const confirmed=new Set(st[k]?.read||[]);
      S.plan.forEach((row,p)=>{for(const [id] of dayParts(row,k))if(BOOK[id]){if(active&&!confirmed.has(p))activeBibleReading=true;scope.add(id);if(!planned.has(id))planned.set(id,new Set());planned.get(id).add(k+"|"+p)}});
      const logs=new Map();for(const l of st[k]?.log||[])if(l.d&&(!logs.has(l.p)||logs.get(l.p).d>l.d))logs.set(l.p,l);
      for(const l of logs.values())for(const [id,ref] of dayParts(S.plan[l.p],k)){if(!BOOK[id])continue;
        if(!marked.has(id))marked.set(id,new Set());marked.get(id).add(k+"|"+l.p);const span=gemSpan(id,ref);if(!span)continue;
        const e={d:l.d,a:span[0],z:span[1],cycle:S.def.shelfRepeat?S.id:""};push(events,id,e);
        push(local,id,{...e,cycle:String(l.p).padStart(6,"0")+"|"+k})}
    }
    const runs=new Map();
    for(const id of scope){const total=GEM_OFFSETS[id].at(-1),entries=local.get(id)||[],progress=shelfCycles(total,entries);
      // The fixed church schedule is an authoritative assigned reading. A
      // historical passage typo must not erase a book when every assigned
      // portion of that book was confirmed.
      if(S.spb&&!progress.done.length&&entries.length&&[...planned.get(id)].every(p=>marked.get(id)?.has(p))){
        const dates=entries.map(e=>e.d).sort();progress.done.push({start:dates[0],end:dates.at(-1)});
      }
      runs.set(id,progress);if(progress.done.length)push(bookRuns,id,progress.done);
    }
    sourceBooks.set(S.id,runs);
    if(active){
      for(const id of scope){const total=GEM_OFFSETS[id].at(-1);newest(activeBooks,id,{S,progress:runs.get(id)})}
      for(const t of ["ot","nt"]){const ids=BOOKS.filter(b=>b.t===t).map(b=>b.a);if(ids.every(id=>scope.has(id)))newest(activeTestaments,t,{S,local,runs})}
    }
  }
  // Completed schedule summaries survive removal of their detailed log.
  // Only restore books whose complete span is actually in that schedule.
  for(const f of state.finished||[]){if(!f.def||!f.start||!f.end)continue;
    try{const S=buildSched(f.def);if(S.ms)continue;const prior=sourceBooks.get(S.id),parts=new Map(),current=sources.find(x=>x.S.id===S.id)?.S;
      const replaced=current&&current.start!==S.start&&current.start>=f.end;
      for(const k of S.keys)for(const row of S.plan)for(const [id,ref] of dayParts(row,k)){const span=gemSpan(id,ref);if(span)push(parts,id,{d:f.end,a:span[0],z:span[1]})}
      for(const [id,entries] of parts)if((!prior?.get(id)?.done.length||replaced)&&shelfCycles(GEM_OFFSETS[id].at(-1),entries).done.length)push(bookRuns,id,[{start:f.start,end:f.end,archived:true}])
    }catch(e){}
  }
  for(const b of BOOKS){const global=shelfCycles(GEM_OFFSETS[b.a].at(-1),events.get(b.a)||[]);books.set(b.a,shelfMergeHistories(global,bookRuns.get(b.a)||[]))}

  const testaments=new Map(["ot","nt"].map(t=>[t,shelfTestament(BOOKS.filter(b=>b.t===t).map(b=>b.a),books)]));
  const ministries=new Map();for(const id of new Set([...ministry.keys(),...activeMs.keys()])){const B=msBook(id);ministries.set(String(id),shelfCycles(B.last-B.m[0][0]+1,ministry.get(id)||[]))}
  return {books,testaments,ministries,activeBooks,activeTestaments,activeMs,activeBibleReading};
}
// The profile progress and the actual spines use exactly the same current cycle.
function shelfLitBooks(cycles){
  const lit=new Set();
  for(const t of ["ot","nt"]){
    const L=BOOKS.filter(b=>b.t===t),hist=cycles.testaments.get(t),active=cycles.activeTestaments.get(t),last=hist?.done.at(-1)?.end;
    const activeNew=active&&last&&(active.S.start>last||active.S.def.custom&&active.S.start>=last)&&L.some(b=>!active.runs.get(b.a)?.done.length);
    for(const b of L){
      const h=cycles.books.get(b.a),ab=cycles.activeBooks.get(b.a);
      let on=hist?.done.length?hist.seen.has(b.a):!!h?.done.length;
      if(activeNew)on=!!active.runs.get(b.a)?.done.length;
      else if(ab&&h?.done.length&&(ab.S.start>h.done.at(-1).end||ab.S.def.shelfRepeat&&ab.S.start>=h.done.at(-1).end)&&!ab.progress.done.length)on=false;
      if(on)lit.add(b.a);
    }
  }
  return lit;
}
function shelfVisibleCount(){return shelfLitBooks(shelfReading()).size}
function shelfCelebrationKey(t){let owner="local";try{owner=localStorage.getItem("ogonek-owner")||"local"}catch(e){}return "vslove-shelf-cycle-"+owner+"-"+t}
function shelfCelebrationSeen(t,n){
  try{const v=localStorage.getItem(shelfCelebrationKey(t));return v===null?Math.max(0,n-1):Math.min(n,Math.max(0,+v||0))}catch(e){return n}
}
function shelfRememberCelebration(t,n){try{localStorage.setItem(shelfCelebrationKey(t),String(n))}catch(e){}}
function shelfCounts(){try{const m=shelfReading().testaments;return {ot:m.get("ot").done.length,nt:m.get("nt").done.length}}catch(e){return null}}
function shelfAfterReading(before){
  if(!before)return;const after=shelfCounts();if(!after)return;
  const changed=["ot","nt"].filter(t=>after[t]>before[t]);if(!changed.length)return;
  for(const t of changed)shelfRememberCelebration(t,before[t]);
  // Do not open the library over existing book, award or plan celebrations.
  let attempts=0;const show=()=>{if(++attempts>100)return;
    if(document.hidden||bkActive||bkQueue.length||document.querySelector(".fmodal,.celov,.bkcel")||!$("chest").hidden||!$("celebrate").hidden){setTimeout(show,600);return}
    const now=shelfCounts();if(!now||!changed.some(t=>now[t]>before[t]&&shelfCelebrationSeen(t,now[t])<now[t]))return;
    if(curPage==="home"||curPage==="awards")setPage("awards");
  };setTimeout(show,1300)
}
function shelfAnimateCompletion(board,t,n,visible,showHint){
  const counter=board.querySelector(".shelf-cycle"),number=counter?.querySelector("em"),sub=board.querySelector(".bplank>span"),spines=[...board.querySelectorAll(".bible-shelfrow .spine")];
  const seen=shelfCelebrationSeen(t,n);if(!number||seen>=n){showHint();return}
  if(reduceMotion()){shelfRememberCelebration(t,n);showHint();return}
  number.textContent=String(seen);if(!seen)counter.style.visibility="hidden";sub.textContent=spines.length+" из "+spines.length;
  spines.forEach((sp,i)=>{sp.classList.remove("unread");sp.style.backgroundColor=SECCOL[BOOKS.filter(b=>b.t===t)[i].s];sp.style.setProperty("--shelf-delay",(i*18)+"ms")});
  board.classList.add("shelf-cycle-completing");
  setTimeout(()=>{if(!board.isConnected)return;board.classList.add("shelf-cycle-fading");
    spines.forEach((sp,i)=>{if(!visible[i]){sp.classList.add("unread");sp.style.backgroundColor=""}});
    setTimeout(()=>{if(!board.isConnected)return;board.classList.remove("shelf-cycle-completing","shelf-cycle-fading");sub.textContent=visible.filter(Boolean).length+" из "+spines.length;
      number.textContent=String(n);counter.style.visibility="";counter.classList.add("shelf-cycle-increment");shelfRememberCelebration(t,n);showHint();
    },900)
  },1900)
}
function openBooks(list,who,ministryBooks,embedded=false){
  const mine=!list; list=list||booksSummary();
  if(mine&&!state.libSeen){state.libSeen=true;save();try{applyPtr()}catch(e){}}
  // Shared profiles use Firestore-safe objects; tolerate legacy tuples.
  // The bookshelf below still works with its original tuple representation.
  list=list.map(x=>Array.isArray(x)?x:[x&&x.a,x&&x.d,x&&x.n])
    .filter(x=>typeof x[0]==="string"&&x[0]);
  const read=new Map(list.map(x=>[x[0],x]));
  const modal=embedded?null:el("div","fmodal"),sheet=el("section","fsheet bshelf lib"+(embedded?" lib-embedded":"")+(!mine&&!embedded?" lib-compact":""));if(!embedded){sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true")}sheet.setAttribute("aria-label",mine?"Моя библиотека":"Библиотека");
  const close=()=>{if(!modal)return;modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
  if(modal){modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc)}
  const head=el("div","fhead"),h=el("h2",null,mine?"Моя библиотека":"Библиотека · "+(who||"друг"));const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);head.append(h);if(!embedded)head.append(x);
  if(!embedded)sheet.append(head);
  // В библиотеке друга берём только опубликованный краткий прогресс.
  // Отсутствие поля у старой версии — не ноль прочитанных книг.
  const ministryKnown=mine||Array.isArray(ministryBooks);
  const ms=mine?msShelf():(Array.isArray(ministryBooks)?ministryBooks:[]).map(x=>{
    const B=x&&msBook(x.id);if(!B)return null;
    const total=B.m.length,n=Math.max(0,Math.min(total,Math.floor(Number(x.n)||0)));
    return {id:x.id,B,total,n,last:typeof x.last==="string"?x.last:"",full:n===total,pct:total?Math.round(n/total*100):0};
  }).filter(Boolean).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:0);
  const byId=new Map(ms.map(o=>[o.id,o])),lsAll=ms.filter(o=>o.B.k==="ls"),oth=ms.filter(o=>o.B.k!=="ls");
  // шкаф: сверху Библия, ниже Жизнеизучение, ниже остальные книги служения
  const cab=el("div","bcase"),cycles=mine?shelfReading():null,litBooks=mine?shelfLitBooks(cycles):null;
  let selected=null,popup=null;
  const dismiss=()=>{popup?.remove();popup=null;selected?.classList.remove("shelf-selected");selected?.setAttribute("aria-expanded","false");selected=null};
  const pick=(sp,title,detail,history=[])=>{
    if(selected===sp){dismiss();return}dismiss();selected=sp;sp.classList.add("shelf-selected");sp.setAttribute("aria-expanded","true");
    const box=el("div","shelf-popover"),close=el("button","shelf-popover-close","×");close.type="button";close.setAttribute("aria-label","Закрыть");close.onclick=dismiss;
    box.append(close,el("strong",null,title));if(detail)box.append(el("p",null,detail));
    if(history.length){const h=el("details","shelf-history");h.append(el("summary",null,sp.classList.contains("shelf-cycle")?"История прочтений":"История прочтений · "+history.length));history.slice().reverse().forEach((v,i)=>h.append(el("div",null,(history.length-i)+"-е · "+fmtLong(v.start)+" — "+fmtLong(v.end)+(v.archived?" (по расписанию)":""))));box.append(h);if(sp.classList.contains("shelf-cycle"))h.open=true}
    cab.append(box);popup=box;const cr=cab.getBoundingClientRect(),ar=sp.getBoundingClientRect();const width=box.offsetWidth;
    const left=Math.max(2,Math.min(ar.left+ar.width/2-cr.left-width/2,cab.clientWidth-width-2));
    box.style.left=left+"px";box.style.setProperty("--arrow",Math.max(10,Math.min(width-10,ar.left+ar.width/2-cr.left-left))+"px");
    if(ar.top-box.offsetHeight-9<8){box.style.top=(ar.bottom-cr.top+8)+"px";box.classList.add("below")}else box.style.top=(ar.top-cr.top-box.offsetHeight-8)+"px";
  };
  sheet.addEventListener("click",e=>{if(!e.target.closest(".spine,.shelf-popover,.shelf-cycle"))dismiss()});
  sheet.addEventListener("keydown",e=>{if(e.key==="Escape"&&popup){e.stopPropagation();dismiss()}});
  const bind=(sp,show)=>{sp.tabIndex=0;sp.setAttribute("role","button");sp.setAttribute("aria-expanded","false");sp.addEventListener("click",show);sp.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();show()}})};
  const counter=(n,show)=>{const c=el("button","shelf-cycle");c.type="button";c.setAttribute("aria-label","История прочтений: "+n);c.append(el("i","shelf-ornament"),el("em",null,String(n)),el("i","shelf-ornament"));c.onclick=show;return c};
  const board=(plate,sub,row,cls,history=null)=>{const w=el("div","bboard"+(cls?" "+cls:""));const pl=el("div","bplank");pl.append(el("b",null,plate));
    if(history?.done.length){let c; c=counter(history.done.length,()=>pick(c,plate.replace(/^Библия · /,""),"",history.done));pl.append(c);pl.classList.add("has-cycle")}
    if(sub)pl.append(el("span",null,sub));w.append(row,pl);cab.append(w);return w};
  [["ot","Ветхий Завет"],["nt","Новый Завет"]].forEach(([t,title])=>{
    const L=BOOKS.filter(b=>b.t===t),row=el("div","shelfrow bible-shelfrow"),hist=cycles?.testaments.get(t);
    let lit=0;const visible=[];
    L.forEach(b=>{const r=read.get(b.a),h=cycles?.books.get(b.a);
      const on=mine?litBooks.has(b.a):!!r;
      if(on)lit++;visible.push(on);
      const sp=el("span","spine"+(on?"":" unread"));sp.style.height=Math.round((26+Math.sqrt(b.v.length)*4.2)*(mine||embedded?1:.80))+"px";if(on)sp.style.backgroundColor=SECCOL[b.s];
      sp.title=b.n;
      const n=h?.done.length||0;
      bind(sp,()=>pick(sp,b.n,mine?(n?"Полных прочтений: "+n:"Ещё не прочитана полностью"):(r?"Прочитана "+fmtLong(r[1])+" · "+r[2]+" "+plural(r[2],"раз","раза","раз"):"Ещё не прочитана"),h?.done||[]));row.append(sp)});
    const w=board("Библия · "+title,lit+" из "+L.length,row,"",hist);
    if(mine&&embedded&&hist?.done.length){const hint=()=>{if(cycles.activeBibleReading||w.querySelector(".shelf-next-hint"))return;const b=el("button","shelf-next-hint","Выберите новое расписание во вкладке «Расписания» →");b.type="button";b.onclick=()=>setPage("plan");w.append(b)};
      shelfAnimateCompletion(w,t,hist.done.length,visible,hint)}
  });
  const spineMs=(o,B,label,col,name,id)=>{const h=cycles?.ministries.get(String(id)),a=cycles?.activeMs.get(id)||cycles?.activeMs.get(String(id)),last=h?.done.at(-1)?.end;
    const restarting=a&&last&&(a.S.start>last||a.S.def.shelfRepeat&&a.S.start>=last)&&!a.progress.done.length,full=mine?(!!h?.done.length&&!restarting||!!o?.full&&!restarting):!!o?.full;
    const sp=el("span","spine lspine"+(o?(full?" full":""):" unread"));const pages=B?B.last:400;sp.style.height=(B&&B.k!=="ls"?96:Math.round(Math.min(100,46+Math.sqrt(pages)*2.2)))+"px";
    sp.style.setProperty("--c",col);sp.style.setProperty("--f",(restarting?Math.round(a.progress.n/(B.last-B.m[0][0]+1)*100):o?(full?100:Math.max(7,o.pct)):0)+"%");
    sp.append(el("i",null,label));sp.title=name;
    const what=B&&B.k!=="ls"?"глав":"сообщений",n=h?.done.length||0;
    if(n){const badge=el("small","shelf-book-cycle",String(n));sp.append(badge)}
    bind(sp,()=>pick(sp,name,n?"Полных прочтений: "+n:o?"Прочитано "+o.n+" из "+o.total+" "+what:"Ещё не начата",h?.done||[]));return sp};
  if(mine){
    const LSS=["Быт","Исх","Лев","Чис","Втор","Нав–Руфь","1–2 Цар","3–4 Цар","Пар–Есф","Иов","Пс","Притч–Еккл","Песн","Ис","Иер","Иез","Дан","Мал. пр","Мф","Мк","Лк","Ин","Деян","Рим","1 Кор","2 Кор","Гал","Еф","Флп","Кол","1–2 Фес","Тим–Флм","Евр","Иак","1 Пет","2 Пет","Ин–Иуд","Откр"];
    [[0,18,"Ветхий Завет","#b8722c"],[18,38,"Новый Завет","#3b6fb0"]].forEach(([a,z,t,col])=>{
      const row=el("div","shelfrow lsrow");const part=MSB.ls.slice(a,z);
      part.forEach(([id,n],j)=>{const o=byId.get(id);row.append(spineMs(o,msBook(id),LSS[a+j]||n,col,"Жизнеизучение: "+n,id))});
      const got=part.filter(([id])=>byId.has(id)),done=got.filter(([id])=>byId.get(id).full).length;
      board("Жизнеизучение · "+t,done+" из "+part.length,row,"lsboard")});
    const row=el("div","shelfrow lsrow orow");const pal=["#7a5cc4","#2f8f6b","#a8443f","#3b6fb0","#b07a2c","#5a6b8c"];
    oth.forEach((o,i)=>row.append(spineMs(o,o.B,o.B.t.length>16?o.B.t.slice(0,15)+"…":o.B.t,pal[i%pal.length],o.B.t+" · "+o.B.a,o.id)));
    if(!embedded)row.append(el("span","bslot","Здесь встанут книги, которые вы читаете"));
    board("Книги служения",oth.filter(o=>o.full).length+" прочитано",row,"lsboard")}
  sheet.append(cab);
  if(embedded){
    if(typeof window.__readingGlobeDestroy==="function")window.__readingGlobeDestroy();
    window.__readingGlobeDestroy=null;
    const holder=$("libraryInline");if(holder){
      const wasOpen=!!$("libraryVerses")?.open;
      if(mine)sheet.append(libraryVersesSection(wasOpen));
      holder.replaceChildren(sheet);renderLibraryVerses();
    }
  }else{modal.append(sheet);document.body.append(modal)}
}
/* ---------- пройденные расписания и управление своими расписаниями ---------- */
// расписание пройдено, когда прочитаны все его дни; запоминаем это навсегда (даже если расписание потом удалить)
function planDoneInfo(id,def,st){let S=null;try{S=id===SCHED.id?SCHED:buildSched(def||{id})}catch(e){return null}
  // прочитано всё, где есть чтение (в книгах служения бывают дни без чтения)
  if(!S.keys.every(k=>{const r=new Set((st[k]&&st[k].read)||[]);for(let p=0;p<S.plan.length;p++){if(r.has(p))continue;let b=true;try{b=!!part2(S,k,p).book}catch(e){}if(b)return false}return true}))return null;
  const end=S.keys.flatMap(k=>((st[k]&&st[k].log)||[]).map(x=>x.d)).sort().pop()||today();
  const first=S.keys.flatMap(k=>((st[k]&&st[k].log)||[]).map(x=>x.d)).sort()[0]||S.start;
  const d=id===SCHED.id?SCHED.def:def,n=S.keys.reduce((a,k)=>a+(((st[k]&&st[k].read)||[]).length),0);
  const f={id,name:S.name,days:S.plan.length,start:first,end,n};if(d&&d.custom){f.emb=scheduleEmblem(id,d);f.def=JSON.parse(JSON.stringify(d))}return f}
/* прочитанное расписание висит на главной до конца дня (можно нажать «Отменить»), а назавтра уходит само */
function finRetire(){
  if(finRetire.busy)return;finRetire.busy=true;
  try{const t=today();let ch=false;
    state.finished=(state.finished||[]).filter(f=>{if(f.gone||f.end<t)return true;
      const st=f.id===SCHED.id?state:(state.plans||{})[f.id],def=f.id===SCHED.id?SCHED.def:(st&&st.def);
      let ok=true;try{ok=!!(st&&planDoneInfo(f.id,def,st))}catch(e){}
      if(!ok){ch=true;if(f.cel){state.finCel=state.finCel||{};state.finCel[f.id]=t}}return ok}); // отметку отменили в тот же день — расписание снова в работе
    state.finished.forEach(f=>{if(f.gone||f.end>=t)return;f.gone=true;ch=true;try{retirePlan(f.id)}catch(e){console.warn(e)}});
    if(ch)save();
  }finally{finRetire.busy=false}}
function noteFinished(){
  try{finRetire()}catch(e){console.warn(e)}
  state.finished=state.finished||[];const have=new Set(state.finished.map(x=>x.id));let added=false;
  const check=(id,def,st)=>{if(have.has(id))return;const f=planDoneInfo(id,def,st);if(f){if((state.finCel||{})[id]===today())f.cel=true;state.finished.push(f);have.add(id);added=true}};
  check(SCHED.id,SCHED.def,state);
  Object.entries(state.plans||{}).forEach(([id,x])=>check(id,x.def,x));
  if(added)save();
  if(state.finished.some(f=>f.def&&!f.cel))setTimeout(celebrateNext,450);
  return added;
}
/* Своё расписание прочитано: праздник, и оно уходит с главной в профиль — «Прочитанные расписания» */
var celOpen=false;
function celebrateNext(){
  if(window.VSloveReaderMode?.isClassic()){let changed=false;(state.finished||[]).forEach(f=>{if(f.def&&!f.cel){f.cel=true;changed=true}});if(changed)save();return;}
  if(celOpen||bkQueue.length||bkActive||document.querySelector(".bkcel")||!$("chest").hidden||!$("celebrate").hidden)return;const f=(state.finished||[]).find(x=>x.def&&!x.cel);if(!f)return;celOpen=true;
  const nth=(state.finished||[]).filter(x=>x.name===f.name&&x.end<=f.end).length;
  const ov=el("div","celov"),box=el("div","celbox");box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");
  const em=el("div","celemb");em.append(icoEl(finishedEmblem(f)));
  box.append(em,el("div","celk","Расписание прочитано!"),el("h2",null,"«"+f.name+"»"+(nth>1?" · "+nth+"-й раз":"")));
  const stt=el("div","celst");[[f.days,plural(f.days,"день","дня","дней")],[f.n||0,plural(f.n||0,"отрывок","отрывка","отрывков")]].forEach(([v,l])=>{const c=el("div");c.append(el("b",null,String(v)),el("span",null,l));stt.append(c)});
  box.append(stt,el("p","celp",fmtLong(f.start)+" — "+fmtLong(f.end)),el("p","celp2","Сегодня оно ещё на главной — можно отменить отметку. Завтра оно само уйдёт в завершённые расписания в «Статистике»."));
  const ok=el("button","btn-main","Отлично! 🎉");ok.type="button";
  const done=()=>{f.cel=true;ov.classList.add("out");setTimeout(()=>{ov.remove();celOpen=false;save();render();setTimeout(celebrateNext,300)},250)}; // уйдёт с главной завтра (finRetire)
  ok.addEventListener("click",done);box.append(ok);ov.append(box);document.body.append(ov);
  vibrate([20,40,20]);
  const r=em.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  [0,350,800].forEach((t,i)=>setTimeout(()=>{try{burst(cx,cy,i?50:90,["#ffc53d","#ff7a1a","#3fbf82","#6aa8ff","#ff5b6b","#fff"])}catch(e){}},t));
}
// прочитанное своё расписание уходит с главной и из «Моих расписаний» (прогресс и история остаются)
function retirePlan(id){
  if(id==="spb")return false;
  if(state.extra&&state.extra[id]){delete state.extra[id];save();return false}
  if(id===SCHED.id&&!SCHED.spb){state.myScheds=state.myScheds||{};state.myScheds[id]=SCHED.def;
    const ex=xOnMain();if(ex.length){const n=ex[0];delete state.extra[n];save();switchPlan(xDef(n));return true}
    state.tracks=Object.assign(tracks(),{spb:false});save();try{applyAppMode()}catch(e){}return false}
  return false}
// «Прочитать ещё раз»: та же программа с сегодняшнего дня
function rereadPlan(f){const o=f.def;if(!o)return;
  if(o.ms&&!(tracks().spb&&!noPlan()&&!noActive())){toast("Сначала включите основное расписание Библии — книга служения читается рядом с ним");return}
  const d=Object.assign({},o,{id:"my-"+Date.now().toString(36),start:today(),shelfRepeat:true});
  if(o.by==="end"&&o.end&&o.start)d.end=add(today(),Math.max(1,dayNo(o.end)-dayNo(o.start)));
  state.planChosen=true;state.myScheds=state.myScheds||{};state.myScheds[d.id]=d;
  if(tracks().spb&&!noPlan()&&!noActive()){state.plans=state.plans||{};state.plans[d.id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:d};
    state.extra=state.extra||{};state.extra[d.id]=true;save();render();toast("«"+d.name+"» — снова читаем, с сегодняшнего дня. Оно на главной");return}
  state.tracks=Object.assign(tracks(),{spb:true});switchPlan(d)}
function finishedPlans(){return (state.finished||[]).slice().sort((a,b)=>a.end<b.end?1:-1)}
function openFinished(list,who){
  const mine=!list;list=list||finishedPlans();
  const modal=el("div","fmodal"),sheet=el("div","fsheet pdone-sheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  const head=el("div","fhead"),h=el("h2",null,mine?"Прочитанные расписания":"Прочитанные расписания · "+(who||"друг"));const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);head.append(h,x);
  const big=el("div","bsbig");big.innerHTML="<b>"+list.length+"</b><span>"+plural(list.length,"расписание прочитано","расписания прочитано","расписаний прочитано")+" до конца</span>";
  sheet.append(head,big);
  if(!list.length)sheet.append(el("p","hint",mine?"Когда вы дочитаете своё расписание, оно переедет сюда с главной — как книга на полку.":"Пока ни одного расписания до конца."));
  const ul=el("ol","fdlist");
  list.forEach(f=>{const nm=f.name||(typeof f.n==="string"?f.n:"")||"Расписание",days=f.days||f.d||0,end=f.end||f.f;
    const nth=list.filter(x=>(x.name||x.n)===nm&&(x.end||x.f)<=end).length;
    const li=el("li");const ic=el("span","fdemb");ic.append(icoEl(finishedEmblem(f)));const tx=el("div");
    const tl=el("b",null,nm);if(nth>1)tl.append(el("span","fdnth",nth+"-й раз"));
    tx.append(tl,el("span",null,days+" "+plural(days,"день","дня","дней")+(f.start?" · "+fmtLong(f.start)+" — ":" · завершено ")+fmtLong(end)));li.append(ic,tx);
    if(mine&&f.def){const rb=el("button","fdre","Ещё раз");rb.type="button";rb.title="Прочитать ещё раз — с сегодняшнего дня";confirmTap(rb,"Начать?",()=>{close();rereadPlan(f)});li.append(rb)}
    ul.append(li)});
  if(list.length)sheet.append(ul);
  modal.append(sheet);document.body.append(modal);
}
// удаление своих расписаний (только из профиля); дни чтения остаются в серии
function isGroupSchedule(id){return String(id||"").startsWith("fire-")}
function myPlanList(){return myPlanList0().filter(d=>d&&!isGroupSchedule(d.id))}
function myPlanList0(){const out=new Map();
  Object.values(state.myScheds||{}).forEach(d=>out.set(d.id,d));
  if(!SCHED.spb)out.set(SCHED.id,SCHED.def);
  Object.entries(state.plans||{}).forEach(([id,x])=>{if(id!=="spb"&&x.def)out.set(id,x.def)});
  return [...out.values()]}
// Paused personal schedules retain their progress; never include groups or the shared church plan.
function scheduleDrafts(){
  const active=new Set(schedRows().map(r=>r.id)),finished=new Set((state.finished||[]).map(r=>r.id));
  return myPlanList().filter(d=>d&&d.id&&d.id!=="spb"&&!active.has(d.id)&&!finished.has(d.id));
}
function scheduleDraftsPanel({open=false,onToggle,beforeRestore,refresh}={}){
  const plans=scheduleDrafts(),panel=el("details","sldrafts"),header=el("summary","sldrafts-summary");
  const title=el("span","sldrafts-title","Черновики расписаний"),count=el("span","sldrafts-count",String(plans.length)),arrow=el("span","sgo");
  arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  header.append(title,count,arrow);panel.append(header);
  const body=el("div","sldrafts-body");
  if(!plans.length)body.append(el("p","sempty","Черновиков пока нет."));
  for(const d of plans){
    const row=el("div","sldraft-row"),name=el("div","sldraft-name"),tx=el("span","sldraft-text");
    tx.append(el("b",null,d.name||"Моё расписание"),el("small",null,"Прочитано отрывков: "+planProgress(d.id)));
    name.append(icoEl(scheduleBookKind(d)),tx);row.append(name);
    const controls=el("div","sldraft-controls"),restore=el("button","btn","Восстановить"),del=el("button","btn sldraft-delete","Удалить");
    restore.type=del.type="button";restore.addEventListener("click",()=>{beforeRestore?.();schedSetOn({id:d.id,kind:"my",primary:d.id===SCHED.id,def:d},true)});
    confirmTap(del,"Удалить насовсем?",()=>{if(!deletePlan(d.id))refresh?.()});
    controls.append(restore,del);row.append(controls);body.append(row);
  }
  panel.append(body);panel.open=!!open;header.addEventListener("click",()=>onToggle?.(!panel.open));return panel;
}
// Standalone drafts card shares the same controls as the add-schedule dialog.
function renderScheduleDraftCard(){
  const body=$("scheduleDraftBody"),count=$("scheduleDraftCount");if(!body||!count)return;
  const panel=scheduleDraftsPanel({refresh:()=>renderSchedList()});
  count.textContent=String(scheduleDrafts().length);
  body.replaceChildren(...panel.querySelector(".sldrafts-body").childNodes);
}
function deletePlan(id){
  if(id==="spb"||isGroupSchedule(id))return;
  undoSnap=null;
  if(state.extra)delete state.extra[id];
  if(state.globeSchedule===id)delete state.globeSchedule;
  if(state.finished)state.finished=state.finished.filter(f=>f.id!==id);
  forgetPlanDisplay(id);
  const keepDates=st=>((st&&st.nt&&st.nt.log)||[]).concat((st&&st.ot&&st.ot.log)||[]).map(x=>x.d).concat((st&&st.frzDays)||[]);
  if(id===SCHED.id){
    if(state.extra)delete state.extra.spb;
    if(!SCHED.ms)state.hist=[...new Set([...(state.hist||[]),...keepDates(state)])].sort().slice(-800);
    const back=(state.plans||{}).spb;
    state.nt=back?back.nt:{log:[],read:[]};state.ot=back?back.ot:{log:[],read:[]};state.frzDays=back?back.frzDays||[]:[];
    if(state.plans)delete state.plans.spb;
    if(state.myScheds)delete state.myScheds[id];
    state.schedDef={id:"spb"};state.sched="spb";
    const done=()=>location.reload();let p=null;try{p=save()}catch(e){}
    Promise.race([Promise.resolve(p),new Promise(r=>setTimeout(r,2500))]).then(done,done);toast("Расписание удалено");return true;
  }
  const x=(state.plans||{})[id];if(x&&!xDef(id)?.ms&&!x.def?.ms)state.hist=[...new Set([...(state.hist||[]),...keepDates(x)])].sort().slice(-800);
  if(state.plans)delete state.plans[id];if(state.myScheds)delete state.myScheds[id];save();toast("Расписание удалено");return false;
}
function openPlanEditor(){
  const modal=el("div","fmodal","");const sheet=el("div","fsheet psheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  function draw(){
    sheet.textContent="";
    const head=el("div","fhead"),h=el("h2",null,"Мои расписания");const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);head.append(h,x);sheet.append(head);
    const tt=tracks(),hl=state.ptrEdit==="on";let rows=0;
    const btn=(cls,txt,fn)=>{const b=el("button","pact "+cls,txt);b.type="button";b.addEventListener("click",fn);return b};
    // «Изменить»: пока человек его не нажал, кнопка подсвечена (указатель с имени ведёт сюда)
    const edit=fn=>btn("edit"+(hl?" ptr":""),"Изменить",()=>{if(state.ptrEdit==="on"){state.ptrEdit="done";save();try{applyPtr()}catch(e){}}close();fn()});
    const row=(on,name,sum,extra,btns)=>{const r=el("div","pedit"+(on?" on":""));const t=el("div","ptxt");t.append(el("b",null,name),el("span",null,sum));if(extra)t.append(el("span","pdone",extra));const bx=el("div","pbtns");bx.append(...btns);r.append(t,bx);sheet.append(r);rows++};
    if(noPlan())sheet.append(el("p","hint","Вы ещё не выбрали расписание."));
    else{
      const again=()=>canUndo()?[btn("read","Выбрать заново",()=>{close();reChoose()})]:[];
      if(tt.spb&&SCHED.spb)row(true,SCHED.name,schedSummary(SCHED),"Читаете сейчас · прочитано отрывков: "+planProgress("spb"),[edit(()=>openPlans()),...again()]);
      if(tt.conf&&confSt().joined&&today()<="2026-10-28")row(true,"Челлендж «Божья гора»","Исход 19–20 и Псалом 119 · до 28 октября",confSt().log.length?"Прочитано частей: "+confSt().log.length:"Участвуете",[edit(()=>openPlans()),...(tt.spb?[]:again())]);
    }
    myPlanList().forEach(d=>{let S=null;try{S=buildSched(d)}catch(e){}if(!S)return;const cur=d.id===SCHED.id&&tt.spb;
      const del=el("button","pdel","Удалить");del.type="button";
      del.addEventListener("click",()=>{if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Точно удалить?";del.classList.add("armed");setTimeout(()=>{delete del.dataset.armed;del.textContent="Удалить";del.classList.remove("armed")},3500);return}
        if(!deletePlan(d.id))draw()});
      row(cur,S.name,schedSummary(S),(cur?"Читаете сейчас · ":"")+"прочитано отрывков: "+planProgress(d.id),[cur?edit(()=>openPlans("custom",d)):btn("read","Читать",()=>{close();switchPlan(d)}),del])});
    if(!rows&&!noPlan())sheet.append(el("p","hint","У вас пока нет своих расписаний."));
    if(hl&&rows)sheet.append(el("p","hint ptrhint","Нажмите «Изменить», чтобы поменять расписание, — и подсказка исчезнет."));
    if(hl&&!rows){state.ptrEdit="done";save();try{applyPtr()}catch(e){}}
    const add=el("button","pnew pbig");add.type="button";add.append(el("b",null,"＋ Создать своё расписание"),el("span",null,"Выберите книги и темп"));add.addEventListener("click",()=>{close();openPlans("custom")});sheet.append(add);
    sheet.append(el("p","hint","Удалённое расписание пропадёт вместе с прогрессом по нему. Дни, когда вы читали, останутся в серии, а дочитанные — в «Прочитанных расписаниях» в профиле. Расписание церкви удалить нельзя — можно перейти на другое."));
  }
  draw();modal.append(sheet);document.body.append(modal);
}
function renamePlan(id,name){
  for(const snapshot of [state,undoSnap?.state]){
    if(!snapshot)continue;
    for(const def of [snapshot.schedDef,snapshot.myScheds?.[id],snapshot.plans?.[id]?.def]){
      if(def?.id===id)def.name=name;
    }
  }
  if(id===SCHED.id){
    SCHED.name=SCHED.def.name=name;
    window.Ogonek.planName=name;
  }
  save();render();toast("Название сохранено");
}
/* ---------- «Без расписания»: новый человек ещё ничего не выбрал ----------
   Без расписания — тот, кто не прочитал ни одного отрывка ни в одном расписании и в челлендже
   (даже если раньше по умолчанию стоял на расписании церкви или нажал «участвовать»).
   Считается каждый раз заново, ничего не стирается: стоит прочитать или выбрать — и всё как обычно. */
function noPlan(){return !state.planChosen&&noReads()}
// ничего не прочитано ни в одном расписании и в челлендже (своих расписаний тоже нет)
function noReads(){
  if(!SCHED.spb||Object.keys(state.myScheds||{}).length)return false;
  if(state.nt.read.length||state.ot.read.length||(state.frzDays||[]).length)return false;
  if(Object.values(state.plans||{}).some(x=>x&&((x.nt&&x.nt.read&&x.nt.read.length)||(x.ot&&x.ot.read&&x.ot.read.length))))return false;
  const c=state.conf;if(c&&c.log&&c.log.length)return false;
  if((state.hist||[]).length||(state.finished||[]).length)return false;
  return true;
}

/* ---------- Несколько расписаний сразу ----------
   Основное (SCHED) — как раньше: серия, путь и вопросы. Остальные включённые (state.extra) читаются рядом:
   их прогресс — в state.plans[id], на главной у каждого свой блок. Челлендж включается переключателем (tracks.conf).
   Серия сохраняет существующий учёт чтения Библии; состояние огонька определяется только выбранным главным расписанием. */
function xDef(id){if(id==="spb")return {id:"spb"};const saved=(state.myScheds||{})[id],def=((state.plans||{})[id]||{}).def;return isGroupSchedule(id)?def||saved||null:saved||def||null}
function xOnMain(){return xOn().filter(id=>{const d=xDef(id);return d&&!d.ms&&String(id).indexOf("fire-")!==0})}
/* основным стала книга служения или расписание группы, а церковь — дополнительным: вернуть церковь основной с её прогрессом */
function churchRepair(){try{if(SCHED.spb||!(SCHED.ms||String(SCHED.id).indexOf("fire-")===0))return false;if(!tracks().spb||noPlan())return false;const ex=state.extra||{},sv=(state.plans||{}).spb;if(!ex.spb&&!sv)return false;let n=0;try{n=+sessionStorage.getItem("ogonek-church-fix2")||0;sessionStorage.setItem("ogonek-church-fix2",String(n+1))}catch(e){}if(n>=2)return false;state.extra=Object.assign({},ex);state.extra[SCHED.id]=true;delete state.extra.spb;switchPlan({id:"spb"});return true}catch(e){console.warn(e);return false}}
function xOn(){if(!tracks().spb||noPlan())return [];return Object.keys(state.extra||{}).filter(id=>state.extra[id]&&id!==SCHED.id&&xDef(id))}
function xSt(id){state.plans=state.plans||{};let p=state.plans[id];if(!p)p=state.plans[id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:xDef(id)};p.nt=p.nt||{log:[],read:[]};p.ot=p.ot||{log:[],read:[]};return p}
function xS(id){const C=window.__xc||(window.__xc={}),d=xDef(id);if(!d)return null;const key=JSON.stringify(d);if(!C[id]||C[id].k!==key){try{C[id]={k:key,S:buildSched(d)}}catch(e){return null}}return C[id].S}
function xNext(id,k){const S=xS(id),st=xSt(id)[k],r=new Set(st.read),sk=new Set(st.skip||[]);let p=0;while(p<S.plan.length&&(r.has(p)||sk.has(p)||!part2(S,k,p).book))p++;return p}
// отстал — пропускаю долг и читаю вместе с церковью; пропущенное остаётся «отложенным», его можно дочитать позже
// 13.11: книги служения «В неделю» — отставание считается только за прошедшие недели (с понедельника), а не по дням внутри недели
function xCut(id,S){if(S.def?.by==="free")return 0;const ti=dayNo(today())-dayNo(S.start),d=xDef(id)||{};if(!S.ms||(d.by&&d.by!=="week"))return ti;const t=parse(today()),mon=dayNo(today())-((t.getDay()+6)%7);return Math.min(ti,mon-dayNo(S.start))}
function xLateParts(id,k){const S=xS(id),st=xSt(id)[k],r=new Set(st.read),sk=new Set(st.skip||[]),ti=xCut(id,S),out=[];for(let p=0;p<Math.min(ti,S.plan.length);p++){let x;try{x=part2(S,k,p)}catch(e){continue}if(x.book&&!r.has(p)&&!sk.has(p))out.push(p)}return out}
function xJump(id,k){const st=xSt(id)[k];st.skip=[...new Set([...(st.skip||[]),...xLateParts(id,k)])];save();render();try{toast("Пропущенное отложено — читайте по расписанию")}catch(e){}}
function xUnjump(id,k){const st=xSt(id)[k];st.skip=[];save();render()}
function xToday(id,k){return xSt(id)[k].log.filter(x=>x.d===today())}
// что ещё не прочитано сегодня в дополнительных расписаниях и челлендже (для огонька «полностью»)
function xCount(bible){let d=0,t=0;const left=[];xOn().forEach(id=>{const S=xS(id);if(!S||S.def?.by==="free"||S.start>today()||(bible&&S.ms))return;S.keys.forEach(k=>{const r=xToday(id,k).length>0;if(!r&&xNext(id,k)>=S.plan.length)return;
    if(!r&&S.ms){const ti=dayNo(today())-dayNo(S.start);if(ti<S.plan.length&&!S.plan[ti][0]&&xNext(id,k)>=ti)return}
    t++;if(r)d++;else if(!left.includes(xName(id)))left.push(xName(id))})});
  const tt=tracks();if(!bible&&tt.spb&&tt.conf&&confSt().joined&&today()<="2026-10-28"){let all=false;try{const r=confRead();all=CONF_UNITS.every(u=>r.has(u.i))}catch(e){}
    const rd=confSt().log.some(x=>x.d===today());if(!all||rd){t++;if(rd)d++;else left.push("челлендж «Божья гора»")}}
  xCount.left=left;return [d,t]}
function xMark(id,k,p,sourceButton){const mainReading=isMainFlamePlan(id),sparkSource=mainReading?readingSparkSource(sourceButton,$("heroFlame")):null;const oldPage=xNext(id,k),bkB=bkSnap(),shelfBefore=xS(id)?.ms?null:shelfCounts();try{const S=xS(id);askVerseSoon(k,p,1400,part2(S,k,p),id)}catch(e){}const st=xSt(id);st[k].log.push({d:today(),p});if(!st[k].read.includes(p))st[k].read.push(p);state.xp=(state.xp||0)+5;markReadingPageTurn(id,k,oldPage);save();render();readingPageTurns.delete(id+"|"+k);
  dismissReadingToast();
  if(mainReading)flyReadingSparks(sparkSource,$("heroFlame"),mainFlameLevel());
  try{bkCheck(bkB);bkRecoverToday()}catch(e){console.warn(e)}shelfAfterReading(shelfBefore)}
function xUndoLocal(id,k,animate=true){const st=xSt(id),l=st[k].log;for(let i=l.length-1;i>=0;i--)if(l[i].d===today()){if(animate)markReadingPageReverse(id,k);const p=l.splice(i,1)[0].p;if(!l.some(y=>y.p===p))st[k].read=st[k].read.filter(x=>x!==p);return true}return false}
function xUndo(id,k){cancelReadingSparks();xUndoLocal(id,k);save();render()}
// A group card is updated from local progress before the expensive profile,
// library and path refresh. Persist immediately, even if the device goes offline.
let groupUndoRefresh=null;
function refreshAfterGroupUndo(){
  saveLocalState(true);
  if(groupUndoRefresh&&groupUndoRefresh.state===state)return;
  const job={state};groupUndoRefresh=job;
  const finish=()=>{if(groupUndoRefresh!==job)return;groupUndoRefresh=null;if(state!==job.state)return;save();render()};
  // The timer is a fallback for background tabs where animation frames stop.
  setTimeout(finish,120);
  requestAnimationFrame(()=>requestAnimationFrame(finish));
}
function xDate(S,p){return parse(add(S.start,p)).toLocaleDateString("ru-RU",{weekday:"short",day:"numeric",month:"long"})}
// Each calendar assignment has its own page range, even when a chapter spans several days.
function ministryPages(ref){
  const m=/стр\.?\s*(\d+)(?:\s*[–-]\s*(\d+))?/.exec(ref||"");
  if(!m)return [];
  const first=+m[1],last=+(m[2]||m[1]);
  return Array.from({length:last-first+1},(_,i)=>first+i);
}
function markedPages(st,p,pages){
  return st.read.includes(p)?pages:pages.filter(n=>st.pg?.[p]?.includes(n));
}
// Scheduled rows can split or combine chapters. Match actual page numbers when removing deadlines.
function freeBookProgress(oldDef,newDef,track){
  const pages=new Map(),dates=new Map(track.log.map(e=>[e.p,e.d]));
  buildMs(oldDef).plan.forEach((row,p)=>{
    for(const n of markedPages(track,p,ministryPages(row[1])))pages.set(n,dates.get(p));
  });
  const result={read:[],log:[],pg:{}};
  buildMs(newDef).plan.forEach((row,p)=>{
    const range=ministryPages(row[1]),done=range.filter(n=>pages.has(n));
    if(!done.length)return;
    if(done.length<range.length){result.pg[p]=done;return}
    result.read.push(p);
    const d=done.map(n=>pages.get(n)).filter(Boolean).sort().pop();
    if(d)result.log.push({p,d});
  });
  result.log.sort((a,b)=>a.d.localeCompare(b.d));
  return result;
}
function ministryCard(S,k,p,item,date,pages,st,primary){
  const card=el("div","ministry-entry");
  const section=item.book.replace(/,\s*$/,"").replace(/^Сообщ\./,"Сообщение").replace(/^Гл\./,"Глава");
  const marked=markedPages(st,p,pages);
  const next=pages.find(n=>!marked.includes(n))??pages[0];
  const link=el("a","ministry-link");
  link.href=chapterUrl(item).replace(/part=\d+/,"part="+next);
  link.target="_blank";link.rel="noopener";
  link.setAttribute("aria-label","Читать с "+next+"-й страницы. "+section);
  const range=el("span","name passage-book",item.ref.replace(/\s*\(целиком\)/,""));
  if(!st.read.includes(p))range.append(passageArrow());
  link.append(range);
  const picker=el("button","page-picker");
  picker.append(el("span",null,section));
  if(section.startsWith("Сообщение ")){
    picker.dataset.short=section.replace(/^Сообщение/,"Сообщ.");
    picker.classList.toggle("long-section",/\d{3}|–/.test(section));
  }
  picker.type="button";picker.dataset.part=String(p);
  picker.setAttribute("aria-haspopup","dialog");
  const fullyRead=marked.length===pages.length;
  const progress=fullyRead?"Прочитано":marked.length?marked.length+" из "+pages.length:"";
  picker.setAttribute("aria-label",section+". Отметить страницы"+(progress?". "+progress:""));
  picker.append(el("i"));
  picker.addEventListener("click",()=>openPagePicker(S,k,p,section,item,pages,primary));
  const footer=el("span","passage-date",date);
  if(marked.length&&!fullyRead)footer.append(el("b","page-count",progress));
  card.append(link,picker,footer);
  return card;
}
function openPagePicker(S,k,p,section,item,pages,primary){
  const track=()=>primary?state[k]:xSt(S.id)[k];
  const original=markedPages(track(),p,pages);
  const selected=new Set(original);
  const dialog=el("dialog","page-dialog");
  dialog.setAttribute("aria-label","Отметить страницы");
  const close=el("button","page-close","×");close.type="button";close.setAttribute("aria-label","Отмена");
  close.onclick=()=>dialog.close();
  const heading=el("div","page-heading"),count=el("b","page-count");
  count.setAttribute("aria-live","polite");
  const updateCount=()=>{
    count.textContent=selected.size===pages.length?"Прочитано":selected.size?selected.size+" из "+pages.length:"";
    if(selected.size===pages.length)count.prepend(readingCheck()," ");
  };
  heading.append("Страницы",count);updateCount();
  const grid=el("div","page-grid");
  for(const n of pages){
    const button=el("button",null,String(n));button.type="button";
    button.setAttribute("aria-label","Страница "+n);
    button.setAttribute("aria-pressed",String(selected.has(n)));
    button.append(readingCheck());
    button.onclick=()=>{
      if(selected.has(n))selected.delete(n);else selected.add(n);
      button.setAttribute("aria-pressed",String(selected.has(n)));updateCount();
    };
    grid.append(button);
  }
  const apply=el("button","page-apply","Готово");apply.type="button";
  apply.onclick=()=>{
    dialog.close();
    const st=track(),current=markedPages(st,p,pages);
    // Keep progress received while the dialog was open, except for pages edited here.
    const result=pages.filter(n=>selected.has(n)===original.includes(n)?current.includes(n):selected.has(n));
    if(result.length===current.length&&result.every(n=>current.includes(n)))return;
    st.pg=st.pg||{};
    if(result.length===pages.length){
      delete st.pg[p];
      if(primary)complete(k,p);else xMark(S.id,k,p);
    }else{
      if(st.read.includes(p)){
        st.read=st.read.filter(v=>v!==p);
        st.log=st.log.filter(v=>v.p!==p);
      }
      if(result.length)st.pg[p]=result;else delete st.pg[p];
      save();render();
    }
    const page=[...document.querySelectorAll(".reading-book-page")].find(node=>node.dataset.readingKey===readingMapKey(S.id,k));
    page?.querySelector('.page-picker[data-part="'+p+'"]')?.focus({preventScroll:true});
  };
  dialog.append(close,el("small",null,S.name),el("h3",null,section));
  if(item.title)dialog.append(el("small",null,item.title));
  dialog.append(heading,grid,apply);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();
}

function xName(id){
  if(id==="spb")return SPB_NAME;
  const def=xDef(id);
  return def?.name||(def?.ms&&msBook(def.ms)?.t)||"Моё расписание";
}
function churchOn(){return (SCHED.spb&&tracks().spb&&!noPlan())||!!(state.extra||{}).spb&&tracks().spb}
function enableChurch(){state.planChosen=true;
  if(SCHED.spb){state.tracks=Object.assign(tracks(),{spb:true});save();applyAppMode();render();toast("Расписание церкви включено");return}
  if(tracks().spb&&!noActive()){state.extra=state.extra||{};state.extra.spb=true;xSt("spb");save();if(churchRepair())return;render();toast("Расписание церкви включено — оно на главной");return}
  switchPlan({id:"spb"})}
function noActive(){const t=state.tracks;return !noPlan()&&!!t&&t.spb===false&&!(t.conf&&confSt().joined&&today()<="2026-10-28")}
// Remember which Testament opened each map, including across progress refreshes.
var xmapOpen=new Map(),xmapSel={};
const readingMapScrollPositions=new Map();
function xmapToggle(id,index){
  if(xmapOpen.has(id)){xmapOpen.delete(id);readingMapScrollPositions.delete(id)}
  else xmapOpen.set(id,index);
  render();
}
function prepareReadingMapScroll(node,key,label){
  node.classList.add("reading-map-scroll");node.dataset.readingMapScroll=key;
  node.tabIndex=0;node.setAttribute("role","region");node.setAttribute("aria-label",label);
}
function rememberReadingMapScroll(root){
  for(const node of root.querySelectorAll("[data-reading-map-scroll]")){
    const key=node.dataset.readingMapScroll;
    if(xmapOpen.has(key)&&node.dataset.mapPositioned&&node.getClientRects().length)
      readingMapScrollPositions.set(key,node.scrollTop);
  }
}
function positionReadingMaps(root){
  for(const node of root.querySelectorAll("[data-reading-map-scroll]")){
    if(node.dataset.mapPositioned||!node.getClientRects().length||!node.clientHeight)continue;
    const saved=readingMapScrollPositions.get(node.dataset.readingMapScroll);
    if(saved!==undefined)node.scrollTop=saved;
    else{
      const target=node.querySelector("[data-map-focus]"),head=node.querySelector(".cmhead");
      if(target)node.scrollTop=Math.max(0,target.getBoundingClientRect().top-node.getBoundingClientRect().top-(head?.offsetHeight||0)-node.clientHeight/3);
    }
    node.dataset.mapPositioned="1";
  }
}
function xmapBtn(id,text,label){
  const open=xmapOpen.has(id),b=el("button","xmapbtn"+(open?" on":""));
  b.type="button";b.setAttribute("aria-expanded",String(open));
  b.setAttribute("aria-label",text+" — "+label+(open?"":". Открыть расписание"));
  b.append(el("span",null,open?"К чтению":text),el("i"));
  // Touch handlers can dispatch a synthetic click with detail=0, just like Enter.
  let pointer=false;
  b.addEventListener("pointerdown",()=>{pointer=true});
  b.addEventListener("keydown",()=>{pointer=false});
  b.addEventListener("click",event=>{
    const grid=b.closest(".home-plan");
    const previous=xmapOpen.get(id)??0;
    xmapToggle(id,[...grid.querySelectorAll(".xmapbtn")].indexOf(b));
    const updated=[...document.querySelectorAll(".home-plan")].find(g=>g.dataset.mapKey===id);
    const target=updated?.querySelectorAll(".xmapbtn")[previous];
    // Only keyboard and assistive activation need focus on the replacement button.
    if(!pointer&&event.detail===0)target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"nearest"});
  });
  return b;
}
// Книги служения: в сетке одно сообщение или глава объединяет несколько дней чтения.
function xmapEl(id,onlyKey){
  const S=xS(id),st=xSt(id);if(!S)return null;const ti=dayNo(today())-dayNo(S.start);
  const box=el("div","xmap");
  S.keys.filter(k=>!onlyKey||k===onlyKey).forEach(k=>{
    const r=new Set(st[k].read),skp=new Set(st[k].skip||[]),PG=st[k].pg||{},U=[],byKey=new Map();
    S.plan.forEach((d,p)=>{let x;try{x=part2(S,k,p)}catch(e){return}if(!x.book)return;
      const key="m"+(d[6]||p);let u=byKey.get(key);
      if(!u){u={key,n:d[6]||U.length+1,title:x.title||"",parts:[]};byKey.set(key,u);U.push(u)}
      u.parts.push({p,x,done:r.has(p)})});
    if(!U.length)return;
    const free=S.def.by==="free";
    const nowP=free?xNext(id,k):Math.min(Math.max(0,ti),S.plan.length-1);
    const nowUnit=U.find(u=>u.parts.some(q=>q.p===nowP))||U.find(u=>u.parts[0].p>nowP)||U[U.length-1];
    const lc=xCut(id,S),lifeStudy=msBook(S.def.ms)?.k==="ls";
    const unit=lifeStudy?"Сообщение":"Глава",units=lifeStudy?"Сообщения":"Главы";
    const unitCount=n=>n+" "+(lifeStudy?plural(n,"сообщение","сообщения","сообщений"):plural(n,"глава","главы","глав"));
    for(const u of U){
      u.all=u.parts.every(q=>q.done);
      u.some=u.parts.some(q=>q.done||(PG[q.p]||[]).length);
      u.held=u.parts.some(q=>!q.done&&skp.has(q.p));
      u.late=u.parts.some(q=>!q.done&&q.p<lc&&!skp.has(q.p));
      u.now=u===nowUnit&&(!free||!u.all);
    }
    const late=U.filter(u=>u.late).length,held=U.filter(u=>u.held).length;
    const sum=el("div","xmsum");
    sum.append(el("b",null,units));
    if(late)sum.append(el("span","xmlate","Догнать · "+unitCount(late)));
    else if(held)sum.append(el("span","xmheld","Отложено · "+unitCount(held)));
    else if(free)sum.append(el("span","xmok","Свободно"));
    else if(ti>=0)sum.append(el("span","xmok","По плану"));
    box.append(sum);
    if(late){
      const jb=el("button","xmjump","Отложить и читать по плану");jb.type="button";
      confirmTap(jb,"Нажмите ещё раз, чтобы отложить",()=>xJump(id,k));
      box.append(jb,el("div","xmhint","К пропущенному можно вернуться позже."));
    }else if(held){
      const ub=el("button","xmjump xmall","Вернуть отложенное в очередь");ub.type="button";
      ub.addEventListener("click",()=>xUnjump(id,k));box.append(ub);
    }
    const grid=el("div","xmgrid");const sk=id+"|"+k;
    U.forEach(u=>{const c=el("button","xmc"+(u.all?" done":u.some?" part":u.late?" late":u.held?" held":"")+(u.now?" now":"")+(xmapSel[sk]===u.key?" sel":""),String(u.n));c.type="button";
      c.title=unit+" "+u.n+(u.title?" «"+u.title+"»":"")+(u.all?" — прочитано":u.some?" — частично":" — не прочитано");
      c.setAttribute("aria-label",c.title+(u.late?". Пропущено":u.held?". Отложено":""));
      c.setAttribute("aria-expanded",String(xmapSel[sk]===u.key));
      if(u.now){c.dataset.mapFocus="1";c.setAttribute("aria-current",free?"step":"date")}
      c.addEventListener("click",e=>{e.stopPropagation();xmapSel[sk]=xmapSel[sk]===u.key?null:u.key;render()});grid.append(c)});
    const scroll=el("div","xm-scroll");prepareReadingMapScroll(scroll,readingMapKey(id,k),lifeStudy?"Всё расписание по сообщениям":"Всё расписание по главам");scroll.append(grid);box.append(scroll);
    const su=U.find(u=>u.key===xmapSel[sk]);
    if(su){const dt=el("div","xmdet");
      // сколько страниц главы прочитано; страницы из «стр. 18–20»; можно отмечать по одной странице
      const rng=q=>ministryPages(q.x.ref||refStr(q.x));
      let tot=0,rd=0;su.parts.forEach(q=>{const g=rng(q);tot+=g.length;rd+=q.done?g.length:g.filter(n=>(PG[q.p]||[]).includes(n)).length});
      const nx=su.parts.find(q=>!q.done);
      const heading=el("div","xmsum");
      heading.append(el("b",null,unit+" "+su.n));
      if(!nx){const done=el("span","xmok","Прочитано");done.prepend(readingCheck()," ");heading.append(done)}
      else if(rd&&rd<tot)heading.append(el("span","page-count",rd+" из "+tot));
      dt.append(heading);
      if(su.title)dt.append(el("div","xmtitle",su.title));
      if(nx){
        const pages=rng(nx),first=pages.find(n=>!(PG[nx.p]||[]).includes(n))??pages[0];
        const a=el("a","xmread",first?"Читать со стр. "+first:"Читать "+refStr(nx.x));
        a.href=chapterUrl(nx.x);if(first)a.href=a.href.replace(/part=\d+/,"part="+first);
        a.target="_blank";a.rel="noopener";a.append(passageArrow());dt.append(a);
      }
      const pw=el("div","xmpages");
      su.parts.forEach(q=>{const g=rng(q),have=PG[q.p]||[];
        const pages=g.length?g:[null];
        pages.forEach(n=>{const on=q.done||(n!=null&&have.includes(n)),c=el("button","xmpgc"+(on?" on":q.p<lc&&!skp.has(q.p)?" late":""),n!=null?String(n):(q.x.ref||"ч."));c.type="button";
          c.setAttribute("aria-pressed",String(on));
          if(n!=null)c.setAttribute("aria-label","Страница "+n);
          c.addEventListener("click",e=>{e.stopPropagation();
            // снять отметку со страницы прочитанной части: часть снова «не прочитана», остальные её страницы остаются отмеченными
            if(q.done){const s2=xSt(id)[k];s2.read=s2.read.filter(v=>v!==q.p);s2.log=s2.log.filter(x=>!(x.p===q.p&&x.d===today()));
              s2.pg=s2.pg||{};const rest=g.filter(v=>v!==n);if(rest.length)s2.pg[q.p]=rest;else delete s2.pg[q.p];save();render();return}
            if(n==null){xMark(id,k,q.p);return}
            const s2=xSt(id)[k];s2.pg=s2.pg||{};let cur=s2.pg[q.p]||[];cur=cur.includes(n)?cur.filter(v=>v!==n):[...cur,n];
            if(g.every(v=>cur.includes(v))){delete s2.pg[q.p];xMark(id,k,q.p)}else{if(cur.length)s2.pg[q.p]=cur;else delete s2.pg[q.p];save();render()}});pw.append(c)})});
      dt.append(pw);
      if(nx&&su.held)dt.append(el("div","xmhint","Можно дочитать в любое время."));
      box.append(dt)}
    else box.append(el("div","xmhint","Выберите "+(lifeStudy?"сообщение":"главу")+", чтобы отметить страницы."));
    const legend=el("div","xmleg");
    for(const [cls,label] of [["done","Прочитано"],["part","Частично"],["late","Пропущено"],["held","Отложено"],["now",free?"Следующее":"Сегодня"]]){
      if(!grid.querySelector("."+cls))continue;
      const item=el("span",null,label);item.prepend(el("i",cls));legend.append(item);
    }
    box.append(legend);
  });
  return box;
}
function churchMapEl(keys,id){
  const primary=id===undefined,S=primary?SCHED:xS(id),paired=keys.length===2;
  const key=readingMapKey(S.id,paired?"both":keys[0]),total=S.plan.length,dateOf=primary?planDate:p=>add(S.start,p);
  const t=today(),raw=primary?todayP():dayNo(t)-dayNo(S.start),tp=Math.min(Math.max(0,raw),total-1);
  const box=el("div","xmap cmap "+(paired?"paired-track-map":"single-track-map"));
  const tracks=keys.map(k=>({k,passage:p=>primary?part(k,p):part2(S,k,p),st:primary?state[k]:xSt(id)[k]}));
  const weekday=new Intl.DateTimeFormat("ru-RU",{weekday:"short"}),month=new Intl.DateTimeFormat("ru-RU",{month:"short"});
  for(const track of tracks)track.rs=new Set(track.st.read);
  const list=el("div","cmlist");
  prepareReadingMapScroll(list,key,"Всё расписание по дням");
  if(paired){
    const titles=el("div","cmrow cmhead");titles.append(el("span",null,"Дата"));
    for(const k of keys)titles.append(el("b",null,primary?T[k].label:S.labels[k]));
    list.append(titles);
  }
  let focus=null,lastRow=null;
  for(let p=0;p<total;p++){
    if(!tracks.some(track=>track.passage(p).book))continue;
    const date=dateOf(p),d=parse(date),row=el("div","cmrow"+(date===t?" now":""));
    row.dataset.readingDay=String(p);row.dataset.date=date;
    if(!focus&&p>=tp)focus=row;lastRow=row;
    const dd=el("div","cmday");dd.title=date;dd.append(el("span",null,date===t?"сегодня":weekday.format(d)),el("b",null,String(d.getDate())),el("span","cmmonth",month.format(d)));row.append(dd);
    for(const {k,st,rs,passage} of tracks){
      const x=passage(p);
      if(!x.book){row.append(el("span"));continue}
      const done=rs.has(p),it=el("div","sitem"+(done?" sdone":"")+(!done&&p<raw?" cmlate":""));
      const a=readingLeaf(x,"sref");a.title=FULL[x.book]||x.book;
      const sp=el("span","cmref");if(x.segments)sp.append(...passageRefs(x));else refStr(x).split("—").forEach((v,i)=>{if(i)sp.append("—",document.createElement("wbr"));sp.append(el("i",null,v))});a.append(sp);
      const c=el("button","scheck");c.type="button";c.setAttribute("aria-pressed",String(done));c.setAttribute("aria-label",refStr(x)+(done?" — прочитано":" — не прочитано"));
      c.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      if(primary)schedCheck(c,k,p,done);
      else if(done){
        const lg=st.log.find(v=>v.p===p);
        if(lg&&lg.d===t&&p>=raw)c.addEventListener("click",()=>{const s=xSt(id)[k];s.read=s.read.filter(v=>v!==p);s.log=s.log.filter(v=>v.p!==p);save();render()});
        else{c.classList.add("locked");c.addEventListener("click",()=>toast("Эта отметка уже сохранена — снять её нельзя"))}
      }else if(p<raw){c.classList.add("past");c.addEventListener("click",()=>toast("Прочитайте отрывок и отметьте его на главной"))}
      else markOnTap(c,null,()=>{if(!xSt(id)[k].read.includes(p))xMark(id,k,p)});
      it.append(a,c);row.append(it);
    }
    list.append(row);
  }
  if(focus||lastRow)(focus||lastRow).dataset.mapFocus="1";
  box.append(list);return box;
}
function hideFinishedReading(id){
  const done=(state.finished||[]).find(f=>f.id===id);if(!done)return;
  done.gone=true;const switched=retirePlan(id);
  if(!switched){save();render();toast("Расписание убрано с главной. История сохранена")}
}
function finishedReadingNotice(node,id,message){
  node.textContent=message;
  const b=el("button","xfin-dismiss","Убрать с главной");b.type="button";b.onclick=()=>hideFinishedReading(id);node.append(b);
}
function renderExtras(){
  const tc=$("testaments")&&$("testaments").closest(".card");if(!tc)return;
  let box=$("xCards");if(!box){box=el("div","xcards");box.id="xCards";box.dataset.page="home";box.dataset.spb="1";tc.after(box)}
  box.classList.toggle("pg-off",(document.body.dataset.page||"home")!=="home");
  const personal=schedRows().filter(r=>r.kind!=="group"&&!isGroupSchedule(r.id));
  const mainId=mainSchedule(personal)?.id;
  const order=personalOrder(personal).map(r=>r.id);
  const ids=order.filter(id=>id!==SCHED.id&&id!=="conf"&&!planHidden(id));
  rememberReadingMapScroll(box);
  if(tc.parentNode===box){box.before(tc);tc.classList.toggle("pg-off",box.classList.contains("pg-off"))}
  box.textContent="";
  tc.classList.toggle("plan-hidden",planHidden(SCHED.id));
  tc.dataset.scheduleId=SCHED.id;
  const extraFirst=ids.length&&order.indexOf(ids[0])<order.indexOf(SCHED.id);
  if(extraFirst){if(box.nextElementSibling!==tc)tc.before(box)}
  else if(tc.nextElementSibling!==box)tc.after(box);
  const conf=$("confCard"),group=$("groupCard");
  if(conf&&group){
    if(mainId==="conf"){const first=extraFirst?box:tc;if(conf.nextElementSibling!==first)first.before(conf)}
    else if(group.nextElementSibling!==conf)group.after(conf);
  }
  const hd=tc.querySelector(".reading-head");if(hd){hd.textContent="";hd.hidden=true}
  let ph=$("primFin");const pf=!SCHED.spb&&(state.finished||[]).some(f=>f.id===SCHED.id&&!f.gone);
  if(pf&&!ph&&hd){ph=el("div","xfinhint");ph.id="primFin";hd.after(ph)}
  if(ph){ph.hidden=!pf;if(pf)finishedReadingNotice(ph,SCHED.id,"🎉 «"+SCHED.name+"» прочитано до конца! Сегодня ещё можно отменить отметку.")}
  $("testaments").hidden=false;
  // 13.11: «Основное расписание» / «Расписание 2» на главной не пишем — только во вкладке «Мои расписания»
  const groupOnly=window.VSloveReaderMode?.isClassic()&&isGroupSchedule(SCHED.id)&&!ids.length;
  if(groupOnly||!ids.length&&planHidden(SCHED.id)&&order.includes(SCHED.id)){
    const manage=el("button","btn","Показать расписания");
    manage.type="button";manage.onclick=()=>setPage("plan");box.append(manage);
  }
  const split=ids.findIndex(id=>order.indexOf(id)>order.indexOf(SCHED.id));
  ids.forEach((id,index)=>{
    if(split>0&&index===split){tc.classList.remove("pg-off");box.append(tc)}
    const S=xS(id);if(!S)return;if(String(id).indexOf("fire-")===0)return;const card=el("section","card xcard");
    const single=S.keys.length===1,singleBible=!S.ms&&single;
    card.classList.add("reading-extra-shell");if(singleBible)card.classList.add("single-bible-card");
    card.dataset.scheduleId=id;
     if(id!=="spb"&&(state.finished||[]).some(f=>f.id===id&&!f.gone)){card.classList.add("xfin");const notice=el("div","xfinhint");finishedReadingNotice(notice,id,"🎉 Прочитано до конца! Сегодня ещё можно отменить отметку. Завтра расписание само уйдёт в завершённые расписания в «Статистике».");card.append(notice)}
    const tg=el("div","tgrid reading-schedule-grid");
    renderReadingSchedule(tg,S,false);
    card.append(tg);box.append(card);positionReadingMaps(card)});
}
/* ---------- Личные расписания и группы ---------- */
var schedView="",schedGroupView="",swipeOpenWrap=null; // при каждом открытии вкладки — сначала список
function closeSwipe(except=null){
  if(!swipeOpenWrap||swipeOpenWrap===except)return;
  const w=swipeOpenWrap;swipeOpenWrap=null;
  w.classList.remove("swipe-open","swipe-peek","swiping");
  w.style.setProperty("--swipe-x","0px");
}
window.addEventListener("scroll",()=>closeSwipe(),{passive:true});
document.addEventListener("pointerdown",e=>{if(swipeOpenWrap&&!swipeOpenWrap.contains(e.target))closeSwipe()},{passive:true});
function setSchedView(v){schedView=v||"";renderSchedList();
  // раскрытая карточка — на экране (стрелка остаётся на месте, закрыть можно тем же пальцем)
  const w=document.querySelector(".slwrap.open");if(w){const b=w.getBoundingClientRect();if(b.top<70||b.top>innerHeight-160)window.scrollTo({top:b.top+window.scrollY-80,behavior:reduceMotion()?"instant":"smooth"})}}
function schedRows(){
  const tt=tracks(),np=noPlan(),rows=[],seen=new Set(),ex=state.extra||{};
  const add=x=>{if(seen.has(x.id))return;seen.add(x.id);rows.push(x)};
  const groupPlan=isGroupSchedule;
  add({id:SCHED.id,kind:SCHED.spb?"spb":groupPlan(SCHED.id)?"group":"my",primary:true,on:tt.spb&&!np,def:SCHED.def});
  add({id:"spb",kind:"spb",on:!!ex.spb&&tt.spb&&!np,def:{id:"spb"}});
  myPlanList().forEach(d=>add({id:d.id,kind:"my",on:!!ex[d.id]&&tt.spb&&!np,def:d}));
  xOn().forEach(id=>add({id,kind:groupPlan(id)?"group":"my",on:true,def:xDef(id)}));
  if(today()<="2026-10-28"){const j=!!(tt.conf&&confSt().joined)&&!np;rows.splice(rows.findIndex(r=>!r.primary&&!r.on)>=0?Math.max(1,rows.findIndex(r=>!r.primary&&!r.on)):rows.length,0,{id:"conf",kind:"conf",on:j,joined:j})}
  // в «Моих расписаниях» — только добавленные (включённые)
  return rows.filter(x=>x.on);
}
function schedTotal(x){try{if(x.primary)return KEYS.length*DAYS;const S=x.kind==="spb"&&!x.primary?buildSched({id:"spb"}):buildSched(x.def);return S.keys.filter(k=>k).length*S.plan.length}catch(e){return 0}}
/* убрать расписание из «Моих расписаний» (подержать тумблер):
   церковь и челлендж — выключаются (прочитанное сохраняется, вернуть — «＋ Добавить»); своё — удаляется (дни в серии остаются) */
function schedRemove(r){schedView="";
  if(r.id!=="spb"&&(state.finished||[]).some(f=>f.id===r.id)){hideFinishedReading(r.id);return}
  if(r.kind==="conf"){state.tracks=Object.assign(tracks(),{conf:false});save();applyAppMode();render();toast("Челлендж убран. Прочитанное сохранено — вернуть можно в «＋ Добавить расписание»");return}
  const msg=r.kind==="my"?"«"+(r.primary?SCHED.name:xName(r.id))+"» убрано. Прочитанное сохранено — вернуть: «Черновики расписаний»":"Расписание церкви убрано. Вернуть — «＋ Добавить расписание»";
  if(!r.primary){if(state.extra)delete state.extra[r.id];save();toast(msg);render();return}
  // основное: если есть другие — первое из них станет основным (прогресс убранного сохраняется в state.plans)
  const ex=xOnMain();
  if(r.kind==="my"){state.myScheds=state.myScheds||{};state.myScheds[SCHED.id]=SCHED.def}
  if(ex.length){const id=ex[0];delete state.extra[id];save();switchPlan(xDef(id));return}
  state.tracks=Object.assign(tracks(),{spb:false});
  save();applyAppMode();render();toast(msg);
}
function mainSchedule(rows){
  return rows.find(r=>r.id===state.globeSchedule)||rows[0];
}
// The selected main plan is the only source of today's hero flame.
function flameSchedule(){return mainSchedule(schedRows().filter(r=>r.kind!=="group"&&!isGroupSchedule(r.id)))}
function mainRecoveryPlan(){
  const row=flameSchedule();if(!row||row.kind==="conf")return null;
  const S=row.primary?SCHED:xS(row.id);if(!S||S.ms)return null;
  return {id:row.id+"@"+S.start,primary:row.primary,start:S.start,dates:S.dates,length:S.plan.length,keys:S.keys,hasPart:(k,p)=>dayParts(S.plan[p],k).length>0,progress:row.primary?state:(state.plans||{})[row.id]||{}};
}
// Keep the hero on the selected Bible schedule. A ministry book is not a
// Bible plan; if it is selected, use the active Bible schedule instead.
function heroBibleSchedule(rows){
  // Group schedules are never the personal main schedule, even if an old
  // account still has a group id stored as its selected globe schedule.
  rows=rows.filter(r=>r.kind!=="group"&&!isGroupSchedule(r.id));
  const selected=mainSchedule(rows);
  const bible=r=>{
    if(!r||r.kind==="conf")return false;
    const S=r.primary?SCHED:xS(r.id);
    return !!S&&!S.ms;
  };
  if(selected?.kind==="conf"||bible(selected))return selected;
  return rows.find(bible)||selected;
}
function mainFlameProgress(){
  const row=heroBibleSchedule(schedRows()),empty={id:null,level:0,done:0,total:0,missing:[],name:""};
  if(!row)return empty;
  const t=today();
  if(row.kind==="conf"){
    try{const units=confToday(),when=confReadWhen(),done=units.filter(u=>when[u.i]===t).length;
      return {id:row.id,level:done?(done===units.length?2:1):0,done,total:units.length,missing:done<units.length?["оставшаяся часть челленджа"]:[],name:"Божья гора"};
    }catch(e){return empty}
  }
  const S=row.primary?SCHED:xS(row.id);
  if(!S||S.ms)return empty;
  const progress=row.primary?state:(state.plans||{})[row.id]||{};
  // A passage scheduled for today can be fulfilled in advance; today's actual
  // reading also counts, even when catching up or reading ahead.
  const scheduledP=Array.isArray(S.dates)?S.dates.indexOf(t):dayNo(t)-dayNo(S.start);
  let done=0,total=0;const missing=[];
  for(const k of S.keys){
    const track=progress[k]||{},read=new Set(track.read||[]);
    const todayRead=(track.log||[]).some(l=>l.d===t&&l.p!=null);
    const coveredToday=scheduledP>=0&&scheduledP<S.plan.length&&dayParts(S.plan[scheduledP],k).length>0&&
      (read.has(scheduledP)||(track.log||[]).some(l=>l.p===scheduledP&&l.d<=t));
    const fulfilled=todayRead||coveredToday;
    if(!fulfilled&&!S.plan.some((day,i)=>!read.has(i)&&dayParts(day,k).length))continue;
    total++;
    if(fulfilled)done++;
    else missing.push(S.labels[k]||S.short[k]||"Отрывок");
  }
  const level=done===0?0:done===total?2:1;
  return {id:row.id,level,done,total,missing,name:S.name};
}
function renderMainFlame(){
  const p=mainFlameProgress(),flame=$("heroFlame"),sub=$("heroSub");
  flame.classList.toggle("off",p.level===0);
  flame.classList.toggle("half",p.level===1);
  flame.classList.toggle("full",p.level===2);
  if(p.level>0)flame.classList.remove("smolder");
  let message="";
  if(p.level===1&&p.missing.length){
    const missing=p.missing.join(", ");
    message=window.VSloveReaderMode?.isClassic()
      ?"Осталось прочитать "+missing+"."
      :"Чтобы пламя разгорелось, прочитайте сегодня ещё один отрывок. Остался "+missing+".";
  }
  sub.textContent=message;
}
// Re-evaluate the calendar date when a suspended mobile app is resumed.
document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderMainFlame()});
window.addEventListener("pageshow",()=>renderMainFlame());
function isMainFlamePlan(id){return mainFlameProgress().id===id}
function mainFlameLevel(){return mainFlameProgress().level===2?2:0}
function chooseMainSchedule(id){
  if(isGroupSchedule(id))return;
  cancelReadingSparks();
  state.globeSchedule=id;
  if(undoSnap)undoSnap.state.globeSchedule=id;
  save();
  renderMainFlame();
  renderRepair();
  renderExtras();
  renderSchedList();
}
function globeSchedule(){
  const rows=schedRows(), selected=mainSchedule(rows);
  if(!selected)return null;
  const row=selected.def?.ms ? rows.find(r=>{
    if(r.kind==="conf"||r.def?.ms)return false;
    const S=r.primary?SCHED:xS(r.id);
    return S&&!S.ms&&S.keys.some(k=>(r.primary?nextP(k):xNext(r.id,k))<S.plan.length);
  })||selected : selected;
  if(row.kind==="conf"){
    const units=confToday(),read=confReadWhen(),t=today();
    const passages=[...new Set(units.map(u=>u.b))].map(book=>{
      const group=units.filter(u=>u.b===book);
      return {ref:confRefs(group)[0].text,url:confRefs(group)[0].url,label:"",last:group.every(u=>read[u.i]===t)?t:""};
    });
    return {name:"Божья гора",passages};
  }
  const S=row.primary?SCHED:xS(row.id);
  if(!S)return null;
  const progress=row.primary?state:(state.plans||{})[row.id]||{};
  const passages=S.keys.map(k=>{
    const track=progress[k]||{}, read=new Set(track.read||[]), skip=new Set(track.skip||[]);
    const log=track.log||[];
    const next=S.plan.findIndex((_,p)=>{
      if(read.has(p)||skip.has(p))return false;
      const x=part2(S,k,p);
      return !!(x.book&&x.ref);
    });
    return {
      ref:next<0?"":refStr(part2(S,k,next)),
      url:next<0?"":chapterUrl(part2(S,k,next)),
      key:k,
      label:S.labels[k]||S.short[k]||"Отрывок",
      ahead:row.primary?paceSeries()[k].slice(-1)[0]:(()=>{
        const elapsed=Math.max(0,dayNo(today())-dayNo(S.start));
        const due=n=>S.plan.slice(0,n).filter((_,i)=>!!part2(S,k,i).book).length;
        const count=[...read].filter(i=>Number.isInteger(i)&&i>=0&&i<S.plan.length&&part2(S,k,i).book).length;
        const delta=count-due(elapsed+1);
        return delta<0?Math.min(0,count-due(elapsed)):delta;
      })(),
      last:log.reduce((last,x)=>x.d>last?x.d:last,""),
    };
  });
  // Публикуем компактные исходные данные для текущего темпа: даты и
  // количество прочитанного, а не только цифру на момент последнего входа.
  // Только обычные библейские планы ежедневные; для книг служения
  // расписание может содержать свободные дни.
  const read=Object.fromEntries(S.keys.map(k=>{
    const track=progress[k]||{},ids=new Set(track.read||[]);
    const count=[...ids].filter(i=>Number.isInteger(i)&&i>=0&&i<S.plan.length
      &&!!part2(S,k,i).book).length;
    return [k,count];
  }));
  return {name:S.name,passages,pace:{asOf:today(),start:S.start,
    total:S.plan.length,daily:!S.ms,read}};
}
function schedSetOn(r,on){
  if(r.kind==="conf"){if(on){state.planChosen=true;confJoin();toast("Вы в челлендже! Он на главной")}else{state.tracks=Object.assign(tracks(),{conf:false});save();applyAppMode();toast("Челлендж на паузе. Прочитанное сохранено")}render();return}
  if(r.primary){
    if(on){state.planChosen=true;state.tracks=Object.assign(tracks(),{spb:true});save();applyAppMode();render();toast("«"+SCHED.name+"» — на главной");return}
    const ex=xOnMain();if(ex.length){const id=ex[0];delete state.extra[id];save();switchPlan(xDef(id));return}
    state.tracks=Object.assign(tracks(),{spb:false});save();applyAppMode();render();
    toast(noActive()?"Расписание выключено. Выберите, что читать: «＋ Добавить расписание»":"Расписание на паузе. Прогресс сохранён");return}
  if(on){state.planChosen=true;
    if(!tracks().spb||noActive()){state.tracks=Object.assign(tracks(),{spb:true});if(state.extra)delete state.extra[r.id];save();switchPlan(xDef(r.id));return}
    state.extra=state.extra||{};state.extra[r.id]=true;xSt(r.id);save();render();toast("«"+xName(r.id)+"» — на главной в «Чтении на сегодня»");return}
  if(state.extra)delete state.extra[r.id];save();render();toast("«"+xName(r.id)+"» на паузе. Прогресс сохранён");
}
// Presentation order is independent of the selected flame and of progress keys.
function personalOrder(rows){
  const first=mainSchedule(rows),rank=new Map((state.scheduleOrder||[]).map((id,i)=>[id,i]));
  const pos=r=>rank.get(r.id)??(rank.size+(r===first?0:r.primary&&first?.kind!=="conf"?2:1));
  return rows.slice().sort((a,b)=>pos(a)-pos(b));
}
function planHidden(id){return !!state.hiddenSchedules?.includes(id)}
function forgetPlanDisplay(id){
  for(const key of ["hiddenSchedules","scheduleOrder"])if(state[key])state[key]=state[key].filter(x=>x!==id);
}
function displayPreference(key,value){
  state[key]=value;
  if(undoSnap)undoSnap.state[key]=value;
  save();renderExtras();renderSchedList();
}
function togglePlanVisibility(id){
  const hidden=new Set(state.hiddenSchedules||[]);
  if(hidden.has(id))hidden.delete(id);else hidden.add(id);
  displayPreference("hiddenSchedules",[...hidden]);
  toast(hidden.has(id)?"Скрыто с главной. Прогресс сохранён":"Расписание на главной");
}
function scheduleDialog(title,action,accept){
  const dialog=el("dialog","schedule-dialog"),heading=el("h2","schedule-dialog-heading",title);
  dialog.setAttribute("aria-label",title);
  heading.tabIndex=-1;heading.autofocus=true;
  const controls=el("div","schedule-actions"),cancel=el("button","btn","Отмена"),ok=el("button","btn-main",action);
  cancel.type=ok.type="button";
  cancel.onclick=()=>dialog.close();ok.onclick=()=>{dialog.close();accept()};
  controls.append(cancel,ok);dialog.append(heading,controls);
  dialog.openWithHeading=()=>{dialog.showModal();heading.focus({preventScroll:true})};
  dialog.addEventListener("toggle",()=>{if(dialog.open)heading.focus({preventScroll:true})});
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);
  return dialog;
}
function openPlanRename(id,name){
  const input=el("input");
  input.value=name;
  input.maxLength=40;
  input.setAttribute("aria-label","Название расписания");
  const dialog=scheduleDialog("Переименовать расписание","Сохранить",()=>{
    renamePlan(id,input.value.trim());
    document.querySelector("#schedList .slcompact.open .plan-more")?.focus({preventScroll:true});
  });
  dialog.classList.add("schedule-rename");
  const actions=dialog.lastElementChild,saveButton=actions.querySelector(".btn-main");
  actions.before(input);
  const update=()=>{saveButton.disabled=!input.value.trim()||input.value.trim()===name};
  input.addEventListener("input",update);
  input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing)saveButton.click()});
  update();
  dialog.openWithHeading();
}
function confirmPlanRemoval(r,name){
  const permanent=r.kind==="my";
  const dialog=scheduleDialog(permanent?"Удалить расписание?":"Убрать расписание?",permanent?"Удалить":"Убрать",()=>{
    if(!schedRows().some(x=>x.id===r.id))return;
    if(permanent){schedView="";if(!deletePlan(r.id))render()}
    else{forgetPlanDisplay(r.id);schedRemove(r)}
  });
  const note=permanent?"Прогресс этого расписания будет удалён. Отменить удаление нельзя.":"Прочитанное сохранится. Расписание можно добавить снова.";
  dialog.classList.add("schedule-delete");
  dialog.lastElementChild.before(el("p",null,"«"+name+"». "+note));
  dialog.openWithHeading();
}
function openPlanOrder(rows){
  const list=el("div","order-list");
  const dialog=scheduleDialog("Порядок на главной","Готово",()=>{
    displayPreference("scheduleOrder",[...list.children].map(node=>node.dataset.id));
  });
  dialog.lastElementChild.before(list);
  for(const r of rows){
    const row=el("div","order-item"),name=r.primary?SCHED.name:r.kind==="conf"?"Божья гора":xName(r.id);
    row.dataset.id=r.id;
    const grip=el("button","order-grip");
    grip.type="button";grip.title="Перетащите, чтобы изменить порядок";
    grip.setAttribute("aria-label","Переставить: "+name);
    grip.append(uiIco("grip"));
    const title=el("span","order-name",name);
    if(planHidden(r.id)){
      const note=el("small","plan-hidden-label");
      note.append(uiIco("eyeOff"),el("span",null,"Скрыто с главной"));
      title.append(note);
    }
    row.append(title,grip);
    grip.onkeydown=e=>{
      if(e.key==="ArrowUp"&&row.previousElementSibling){e.preventDefault();row.previousElementSibling.before(row);grip.focus();row.scrollIntoView({block:"nearest"})}
      if(e.key==="ArrowDown"&&row.nextElementSibling){e.preventDefault();row.nextElementSibling.after(row);grip.focus();row.scrollIntoView({block:"nearest"})}
    };
    grip.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      e.preventDefault();grip.setPointerCapture(e.pointerId);row.classList.add("moving");
    };
    grip.onpointermove=e=>{
      if(!grip.hasPointerCapture(e.pointerId))return;
      const bounds=list.getBoundingClientRect();
      if(e.clientY<bounds.top+28)list.scrollTop-=12;
      if(e.clientY>bounds.bottom-28)list.scrollTop+=12;
      const target=[...list.children].find(n=>{const b=n.getBoundingClientRect();return e.clientY>=b.top&&e.clientY<b.bottom});
      if(!target||target===row)return;
      // Move siblings so the handle retains pointer capture.
      const nodes=[...list.children],from=nodes.indexOf(row),to=nodes.indexOf(target);
      if(to<from)for(let i=from-1;i>=to;i--)row.after(nodes[i]);
      else for(let i=from+1;i<=to;i++)row.before(nodes[i]);
    };
    const stop=()=>row.classList.remove("moving");
    grip.onpointerup=stop;grip.onpointercancel=stop;grip.onlostpointercapture=stop;
    list.append(row);
  }
  dialog.openWithHeading();
}
function openPlanActions(r,name){
  const main=mainSchedule(schedRows()),isMy=r.kind==="my",hidden=planHidden(r.id),isGroup=r.kind==="group"||isGroupSchedule(r.id);
  const dialog=el("dialog","schedule-dialog plan-actions-dialog");
  dialog.setAttribute("aria-label","Действия с расписанием: "+name);
  const sheet=el("div","plan-actions-sheet"),head=el("div","plan-actions-head");
  const title=el("div","plan-actions-title"),heading=el("h2",null,name);
  heading.tabIndex=-1;heading.autofocus=true;
  title.append(heading,el("small",null,"Действия с расписанием"));
  head.append(icoEl(scheduleEmblem(r.id,r.primary?SCHED.def:r.def)),title);
  const close=()=>{try{dialog.close()}catch(e){}dialog.remove()};
  const act=(label,icon,fn,cls="",aria)=>{
    const b=el("button","plan-action"+(cls?" "+cls:""));
    b.type="button";if(aria)b.setAttribute("aria-label",aria);
    b.append(uiIco(icon),el("span","plan-action-label",label));
    b.addEventListener("click",()=>{close();fn()});
    return b;
  };
  const group=items=>{if(!items.length)return null;const g=el("div","plan-actions-group");g.append(...items);return g};
  const edit=[],manage=[],danger=[];
  if(isMy){
    edit.push(act("Изменить","sliders",()=>{
      if(state.ptrEdit==="on"){state.ptrEdit="done";save();try{applyPtr()}catch(e){}}
      openPlans("custom",r.primary?SCHED.def:r.def);
    },"plan-edit"));
    edit.push(act("Переименовать","pencil",()=>openPlanRename(r.id,name),"plan-rename"));
  }
  if(!isGroup){
    if(r!==main)manage.push(act("Сделать основным","star",()=>chooseMainSchedule(r.id),"plan-main","Сделать основным: "+name));
    manage.push(act(hidden?"Показать на главной":"Скрыть с главной",hidden?"eye":"eyeOff",()=>togglePlanVisibility(r.id),"plan-visibility"+(hidden?" is-off":""),(hidden?"Показать на главной: ":"Скрыть с главной: ")+name));
    // Turning off the only base plan would also disable all its companion books.
    if(!(r.primary&&r.kind==="spb"&&!xOnMain().length&&xOn().length)){
      const label=isMy?"Удалить расписание":"Убрать расписание";
      danger.push(act(label,"trash",()=>confirmPlanRemoval(r,name),"plan-remove danger",label+": "+name));
    }
  }
  const list=el("div","plan-actions-list");
  [group(edit),group(manage),group(danger)].forEach(g=>{if(g)list.append(g)});
  const shared=r.kind==="spb"?el("div","plan-actions-note"):null;
  if(shared){shared.append(uiIco("users"),el("span",null,"Это общее расписание церкви в Санкт-Петербурге. Даты и книги установлены для всех — изменить или переименовать его нельзя. Подключите его и продолжайте читать с того же места, где сейчас читает церковь."))}
  const cancel=el("button","plan-actions-cancel","Отмена");cancel.type="button";cancel.addEventListener("click",close);
  sheet.append(head,...(shared?[shared]:[]),list,cancel);dialog.append(sheet);
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onclick=e=>{if(e.target===dialog)close()};
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();
  heading.focus({preventScroll:true});
}
function renderSchedList(){
  swipeOpenWrap=null;
  const L=$("schedList"),D=$("schedDet");if(!L||!D)return;
  if(D.parentNode!==L.parentNode)L.after(D); // детали раскрываются прямо в карточке (аккордеон)
  const rows=schedRows().filter(r=>!window.VSloveReaderMode?.isClassic()||(r.kind!=="group"&&r.kind!=="conf")),x=schedView&&rows.find(r=>r.id===schedView);
  if(schedView&&!x)schedView="";
  let openWrap=null;
  const classic=!!window.VSloveReaderMode?.isClassic();
  const isGroupRow=r=>r.kind==="group"||isGroupSchedule(r.id);
  const personalRows=rows.filter(r=>!isGroupRow(r));
  const main=mainSchedule(personalRows);
  const groupRows=classic?[]:rows.filter(isGroupRow);
  const groups=classic?[]:(window.ogFireList?window.ogFireList():[]);
  L.hidden=false;D.hidden=!x;L.textContent="";
  {
    const NS="http://www.w3.org/2000/svg",ring=(pct,col,label)=>{const w=el("span","sring"),sv=document.createElementNS(NS,"svg");sv.setAttribute("viewBox","0 0 48 48");sv.setAttribute("aria-hidden","true");
      const c=(r,st,extra)=>{const q=document.createElementNS(NS,"circle");q.setAttribute("cx","24");q.setAttribute("cy","24");q.setAttribute("r","21");q.setAttribute("fill","none");q.setAttribute("stroke-width","3.5");q.setAttribute("stroke",st);Object.entries(extra||{}).forEach(([k,v])=>q.setAttribute(k,v));return q};
      const L2=2*Math.PI*21;sv.append(c(21,"var(--ringbg)"),c(21,col,{"stroke-linecap":"round","stroke-dasharray":(L2*Math.max(pct?.03:0,pct/100)).toFixed(1)+" "+L2.toFixed(1),transform:"rotate(-90 24 24)"}));w.append(sv);if(label)w.append(el("b","sring-num",label));return w};
    const groupActions=(f)=>{
      const info=el("div","slgroup-detail");info.append(el("span",null,f.n+" из "+f.size+" · "+f.what));
      const controls=el("div","slgroup-actions");
      const go=el("button","btn","Открыть группу");go.type="button";go.addEventListener("click",()=>window.ogFireMenu?.(f.code));controls.append(go);
      if(f.own){const edit=el("button","btn","Редактировать");edit.type="button";edit.addEventListener("click",()=>window.ogFireEdit?.(f.code));controls.append(edit)}
      info.append(controls);return info;
    };
    const progressLine=(text,value)=>{const p=el("span","ssub plan-progress");p.append(text,el("b","plan-accent",value));return p};
    const card=(r,groupInfo=null)=>{
      const kind=r.kind==="conf"?"k-conf":r.kind==="spb"?"k-spb":"k-my";
      const wrap=el("div","slwrap slcompact "+kind+(r.on?" on":"")+(r===main?" slmain":"")),b=el("button","slrow");b.type="button";
      const t=el("div","slcompact-detail"),ln=el("div","stl");
      let name="",pct=0,col="var(--bronze)",chip=null,overviewTitle="",overviewMeta="",overviewProgress=null;
      if(r.kind==="conf"){let n=Math.max(1,dayNo("2026-10-28")-dayNo(today())+1);try{pct=r.on?myPct():0;n=confDaysLeft();if(r.joined)overviewProgress=progressLine("Прочитано частей: ",String(confSt().log.length))}catch(e){}
        name="«Божья гора»";chip=el("span","schip ch","ещё "+n+" "+plural(n,"день","дня","дней"));
        overviewTitle="Исход 19–20 и Псалом 119";overviewMeta="Челлендж к конференции школьников: до 28 октября, вопросы, игры, восхождение с друзьями"}
      else{const n=planProgress(r.id),tot=schedTotal(r);pct=tot?Math.min(100,Math.round(n/tot*100)):0;
        if(r.kind==="spb"){name=SPB_NAME;
          if(r.on&&r.primary){overviewTitle="День "+Math.min(DAYS,todayP()+1)+" из "+DAYS;overviewMeta=schedSummary(SCHED)}
          else{overviewTitle="Вся Библия за 2 года";overviewMeta="Санкт-Петербург"}
          overviewProgress=progressLine("Прочитано: ",n+" из "+tot)}
        else{let S=null;try{S=r.primary?SCHED:buildSched(r.def)}catch(e){}name=r.primary?SCHED.name:xName(r.id);
          if(r.def?.by==="free"){overviewTitle="Свободное чтение";overviewProgress=progressLine("Прочитано: ",n+" из "+tot)}
          else if(S){const di=Math.max(1,Math.min(S.plan.length,dayNo(today())-dayNo(S.start)+1));
            overviewTitle=r.on?"День "+di+" из "+S.plan.length:S.plan.length+" "+plural(S.plan.length,"день","дня","дней");
            overviewProgress=progressLine("Прочитано: ",n+" из "+tot);overviewMeta=schedSummary(S)}
          else{overviewTitle="Прочитано: "+n}}
      }
      ln.append(el("b","slcompact-main-title",overviewTitle));if(chip)ln.append(chip);t.append(ln);
      if(overviewProgress)t.append(overviewProgress);
      if(overviewMeta)t.append(el("span","slcompact-meta",overviewMeta));
      // сегодняшние отрывки — компактными «чипами»
      if(r.on&&r.kind!=="conf"&&r.def?.by!=="free"){const td=el("div","stoday");
        if(r.primary){const tp=Math.max(0,Math.min(todayP(),DAYS-1));KEYS.forEach(k=>{const pp=part(k,tp);if(!pp||!pp.book)return;const ok=readSet(k).has(tp);td.append(el("span","tchip"+(ok?" ok":""),refStr(pp)+(ok?" ✓":"")))})}
        else{const XS=xS(r.id);if(XS)XS.keys.forEach(k=>{const tod=xToday(r.id,k),ok=tod.length>0,p=ok?tod[tod.length-1].p:xNext(r.id,k);if(p>=XS.plan.length)return;const y=part2(XS,k,p);if(y.book)td.append(el("span","tchip"+(ok?" ok":""),refStr(y)+(ok?" ✓":"")))})}
        if(td.childNodes.length){td.prepend(el("span","stoday-label","Сегодня"));t.append(td)}}
      const emblem=scheduleEmblem(r.id,r.primary?SCHED.def:r.def);
      if(!isGroupRow(r)&&planHidden(r.id))wrap.classList.add("is-hidden-home");
      const isOpen=!!x&&x.id===r.id;if(isOpen){wrap.classList.add("open");openWrap=wrap}
      b.setAttribute("aria-expanded",String(isOpen));
      const go=el("span","sgo");go.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const title=el("span","slcompact-title",groupInfo?groupInfo.name:name);
      const copy=el("span","slcompact-copy");
      copy.append(title);
      if(planHidden(r.id)){
        const note=el("small","plan-hidden-label");
        note.append(uiIco("eyeOff"),el("span",null,"Скрыто с главной"));
        copy.append(note);
      }
      b.append(icoEl(emblem),copy);if(r===main){const mark=el("span","slcompact-mainmark");mark.append(classic?icoEl("star"):"★");mark.title="Основное расписание";mark.setAttribute("aria-label","Основное расписание");b.append(mark)}else b.append(el("span","slcompact-mainmark empty"));
      b.append(go);
      b.addEventListener("click",e=>{
        if(wrap.dataset.swipeMoved||wrap.classList.contains("swipe-open")){
          e.preventDefault();e.stopPropagation();
          if(wrap.classList.contains("swipe-open"))closeSwipe();
          return;
        }
        closeSwipe(wrap);
        setSchedView(schedView===r.id?"":r.id);
      });
      wrap.append(b);
      const canDelete=!isOpen&&!isGroupRow(r)&&!(r.primary&&r.kind==="spb"&&!xOnMain().length&&xOn().length);
      if(canDelete){
        const SWIPE=68;
        const delLabel=r.kind==="my"?"Удалить":"Убрать";
        const delBtn=el("button","sl-delete-btn");
        delBtn.type="button";
        delBtn.setAttribute("aria-label",(r.kind==="my"?"Удалить расписание: ":"Убрать расписание: ")+name);
        delBtn.append(uiIco("trash"),el("span",null,delLabel));
        delBtn.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();closeSwipe();confirmPlanRemoval(r,name)});
        wrap.append(delBtn);
        let swipe=null;
        b.addEventListener("pointerdown",e=>{
          if(e.pointerType==="mouse"&&e.button!==0)return;
          if(swipeOpenWrap&&swipeOpenWrap!==wrap)closeSwipe();
          swipe={id:e.pointerId,x:e.clientX,y:e.clientY,base:wrap.classList.contains("swipe-open")?-SWIPE:0,dx:0,active:false};
        });
        b.addEventListener("pointermove",e=>{
          if(!swipe||e.pointerId!==swipe.id)return;
          const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
          if(!swipe.active){
            if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>6){swipe=null;return}
            if(Math.abs(dx)<8)return;
            swipe.active=true;wrap.classList.add("swiping");
            try{b.setPointerCapture(e.pointerId)}catch(_){}
          }
          const x=Math.max(-SWIPE,Math.min(0,swipe.base+dx));
          swipe.dx=x;wrap.style.setProperty("--swipe-x",x+"px");
          wrap.classList.toggle("swipe-peek",x<0);
        });
        const finish=e=>{
          if(!swipe||e.pointerId!==swipe.id)return;
          const s=swipe;swipe=null;
          if(!s.active)return;
          wrap.classList.remove("swiping");
          if(s.dx<=-SWIPE/2){
            wrap.style.setProperty("--swipe-x",-SWIPE+"px");
            wrap.classList.remove("swipe-peek");
            wrap.classList.add("swipe-open");swipeOpenWrap=wrap;
          }else{
            wrap.classList.remove("swipe-open","swipe-peek");
            wrap.style.setProperty("--swipe-x","0px");
          }
          wrap.dataset.swipeMoved="1";
          setTimeout(()=>{if(wrap.dataset.swipeMoved)delete wrap.dataset.swipeMoved},350);
        };
        b.addEventListener("pointerup",finish);
        b.addEventListener("pointercancel",finish);
      }
      if(isOpen){
        const ov=el("section","plan-overview"),ovHead=el("div","plan-overview-head");
        ovHead.append(el("span","plan-overview-title","Обзор"));
        if(!isGroupRow(r)){
          const more=el("button","plan-more");
          more.type="button";
          more.setAttribute("aria-haspopup","dialog");
          more.setAttribute("aria-label","Действия с расписанием: "+name);
          more.title="Действия с расписанием";
          more.append(uiIco("more"));
          more.onclick=()=>{closeSwipe();openPlanActions(r,name)};
          ovHead.append(more);
        }
        const overview=el("div","slcompact-overview");overview.append(ring(pct,col,Math.round(pct)+"%"),t);
        ov.append(ovHead,overview);wrap.append(ov);
        if(groupInfo)wrap.append(groupActions(groupInfo));
      }
      return wrap};
    // Quick actions stay above every personal schedule and group.
    const addRow=el("div","slcompact-add");
    const addAction=(label,fn)=>{const b=el("button","sladd-action");b.type="button";b.append(classic?icoEl("plus"):el("span","sladd-plus","+"),el("span",null,label));b.addEventListener("click",fn);return b};
    addRow.append(addAction("Добавить расписание",()=>openPlans()));
    if(!classic){const nb=addAction("Добавить группу",()=>{try{window.ogFireNew()}catch(e){}});nb.classList.add("rgfirenew2");addRow.append(nb)}
    L.append(addRow);
    const section=(title,count,cls)=>{const h=el("h3","slsection-title "+cls);h.append(el("span",null,title),el("span","slsection-count",String(count)));L.append(h)};
    section("Читаю",personalRows.length,"slsection-personal");
    if(personalRows.length){
      if(personalRows.length>1){
        const sort=el("button","plan-sort","Изменить порядок");
        sort.type="button";sort.onclick=()=>openPlanOrder(personalOrder(personalRows));
        L.lastElementChild.append(sort);
      }
      personalOrder(personalRows).forEach(r=>L.append(card(r)));
    }else L.append(el("p","sempty","У вас пока нет расписаний."));
    if(!classic){
      const known=new Set(groups.map(f=>"fire-"+f.code));
      const extraGroups=groupRows.filter(r=>!known.has(r.id));
      section("Группы чтения",groups.length+extraGroups.length,"slsection-groups");
      if(!groups.length&&!extraGroups.length)L.append(el("p","sempty","У вас пока нет групп чтения."));
      groups.forEach(f=>{
        const plan=groupRows.find(r=>r.id==="fire-"+f.code);
        if(plan){L.append(card(plan,f));return}
        const item=el("details","slgroup-compact"),header=el("summary","slgroup-summary"),ic=el("span","ico");ic.innerHTML='<svg class="rgfi" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(22 0) scale(.88)"><path d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z" fill="#ff7a1a"/><path d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z" fill="#ffc94a"/></g><g stroke-linecap="round"><path d="M14 90 L86 74" stroke="#8a5a32" stroke-width="10"/><path d="M14 74 L86 90" stroke="#6e4426" stroke-width="10"/></g></svg>';
        const title=el("span","slcompact-title",f.name),arrow=el("span","sgo");arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        header.append(ic,title,arrow);
        item.append(header,groupActions(f));
        item.open=schedGroupView===f.code;header.addEventListener("click",()=>{schedGroupView=item.open?"":f.code});
        L.append(item);
      });
      extraGroups.forEach(r=>L.append(card(r)));
    }
    renderScheduleDraftCard();
    if(!x)return}
  // детали
  const H=$("schedDetHead"),W=$("schedWeek");H.textContent="";H.hidden=true;
  const acts=el("div","sacts");
  const btn=(cls,txt,fn)=>{const b=el("button",cls,txt);b.type="button";b.addEventListener("click",fn);return b};
  W.hidden=!(x.primary&&x.on);
  let extraList=null;
  if(x.kind==="conf"&&!x.joined){
    acts.append(btn("btn-main","Присоединиться",()=>{schedSetOn(x,true);setPage("home")}),btn("btn","Подробнее",()=>openConf("read")))}
  else if(x.kind==="conf"){
    acts.append(btn("btn-main","Открыть челлендж",()=>openConf()));
  }
  else if(!x.primary&&x.on&&x.def?.by!=="free"){
    // включённое дополнительное — ближайшие отрывки
    const XS=xS(x.id);if(XS){extraList=el("div","xnext");extraList.append(el("div","pgroup","Ближайшие отрывки"));
      XS.keys.forEach(k=>{let p=xNext(x.id,k);for(let i=0;i<5&&p<XS.plan.length;i++,p++){const y=part2(XS,k,p);if(!y.book)continue;const a=el("a","xnl");a.href=chapterUrl(y);a.target="_blank";a.rel="noopener";a.append(el("b",null,refStr(y)),el("span",null,xDate(XS,p)));extraList.append(a)}})}
  }
  if(acts.childNodes.length)H.append(acts);
  if(extraList)H.append(extraList);
  H.hidden=!H.childNodes.length;
  if(openWrap)openWrap.append(D);
}
function canUndo(){return !!state.planChosen&&noReads()}
function reChoose(){
  delete state.planChosen;delete state.ptrEdit;delete state.tracks;
  const c=confSt();if(!c.log.length)delete c.joined;
  try{localStorage.setItem("ogonek-app-mode","spb");localStorage.removeItem("ogonek-ptr-tip")}catch(e){}
  save();render();try{applyAppMode()}catch(e){}window.scrollTo({top:0,behavior:reduceMotion()?"instant":"smooth"});openWelcome();
}
function isLogged(){const t=$("loginTop");return !!(t&&t.classList.contains("user")&&!t.hidden)}
function applyNoPlan(){
  const np=noPlan()||noActive();document.body.classList.toggle("noplan",np);
  const pg=document.body.dataset.page||"home";
  [["noPlanCard","home"],["noPlanCard2","plan"]].forEach(([id,page])=>{let c=$(id);
    if(np&&!c){c=el("section","card npcard");c.id=id;c.dataset.page=page;
      c.append(el("h2",null,"Выберите расписание, чтобы начать"),el("p",null,"Своё, челлендж «Божья гора» или расписание церкви в Санкт-Петербурге"));
      const b=el("button","btn-main","Выбрать расписание");b.type="button";b.addEventListener("click",()=>openWelcome());c.append(b);
      const anchor=$("pageHead")||$("appTabs");if(anchor)anchor.after(c)}
    if(c){c.hidden=!np;c.classList.toggle("pg-off",pg!==page);
      if(np){const fin=noActive()&&(state.finished||[]).some(f=>f.gone);c.querySelector("h2").textContent=fin?"Расписание прочитано — выберите новое":"Выберите расписание, чтобы начать";
        c.querySelector("p").textContent=fin?"Прочитанное сохранено в разделе «Статистика». Выберите, что читать дальше.":"Своё расписание или общее расписание церкви в Санкт-Петербурге"}}});
  try{renderSchedList()}catch(e){console.warn(e)}
  {let u=$("undoCard");const can=!np&&canUndo();
    if(can&&!u){u=el("section","undocard");u.id="undoCard";u.dataset.page="home";const t=el("div","ptxt");t.append(el("b"),el("span",null,"Выбрали случайно? Пока ничего не прочитано, можно выбрать другое."));
      const b=el("button","undogo","Выбрать другое");b.type="button";b.addEventListener("click",reChoose);u.append(t,b);const anchor=$("pageHead")||$("appTabs");if(anchor)anchor.after(u)}
    if(u){u.hidden=!can;u.classList.toggle("pg-off",pg!=="home");if(can){const tt=tracks();u.querySelector("b").textContent="Вы выбрали: "+(tt.conf&&!tt.spb?"челлендж «Божья гора»":SPB_NAME)}}}
  if(np){
    document.querySelectorAll("#testaments .name").forEach(n=>n.textContent="— · —");
    document.querySelectorAll("#testaments .sub").forEach(n=>n.textContent="");
  }else{const w=document.querySelector(".fmodal.welcome");if(w&&w.dataset.auto)w.remove()}
  applyPtr();
}
function openWelcome(auto){
  if(document.querySelector(".fmodal.welcome"))return;
  try{localStorage.setItem("ogonek-welcome","1")}catch(e){}
  const modal=el("div","fmodal welcome"),sheet=el("div","fsheet psheet wsheet");if(auto)modal.dataset.auto="1";
  sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Выбор расписания");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  const hd=el("div","fhead");hd.append(el("h2",null,"Добро пожаловать в «В Слове»"));const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);hd.append(x);
  sheet.append(hd,el("p","wsub","Читайте Библию каждый день — понемногу и вместе с друзьями. С чего начнём?"));
  const opt=(cls,ic,tag,tagc,title,desc,fn)=>{const b=el("button","wopt "+cls);b.type="button";b.append(icoEl(ic));const t=el("span","ptxt");if(tag)t.append(el("span","wtag "+tagc,tag));t.append(el("b",null,title),el("span",null,desc));b.append(t);b.addEventListener("click",()=>{if(fn.confirm){fn.confirm();return}close();fn()});return b};
  // челлендж и церковь — сначала короткое описание и «Начать читать», чтобы не выбрать случайно
  const confirm=(ic,title,lines,list,go)=>{sheet.textContent="";
    const h2=el("div","fhead");
    const x2=el("button","fclose","×");x2.type="button";x2.setAttribute("aria-label","Закрыть");x2.addEventListener("click",close);h2.append(el("h2",null,title),x2);
    const big=el("div","wconf");big.append(icoEl(ic));const tx=el("div","ptxt");tx.append(el("b",null,lines[0]),el("span",null,lines[1]));big.append(tx);
    const ul=el("ul","wlist");list.forEach(s=>{const li=el("li");li.innerHTML=s;ul.append(li)});
    const g=el("button","btn-main","Начать читать");g.type="button";g.addEventListener("click",()=>{close();go()});
    const back=el("button","wback","‹ Назад к выбору");back.type="button";back.addEventListener("click",()=>{close();openWelcome()});
    sheet.append(h2,big,ul,g,back,el("p","hint","Передумаете — пока не прочитан первый отрывок, на главной будет кнопка «Выбрать другое»."));sheet.scrollTop=0};
  const esc2=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[c]);
  const firstRefs=()=>{try{return KEYS.map(k=>"<b>"+esc2(refStr(part(k,Math.min(nextP(k),DAYS-1))))+"</b>").join(" и ")}catch(e){return ""}};
  const goChurch=()=>chooseChurch();goChurch.confirm=()=>confirm("bible",SPB_NAME,["Санкт-Петербург · вся Библия за 2 года","Все читают одно и то же, с 28 сентября 2026"],["Каждый день ~15 минут: отрывок из Ветхого и из Нового Завета","Первый отрывок: "+firstRefs(),"На пути видно, кто из друзей читает рядом"],chooseChurch);
  const goCh=()=>chooseChallenge();goCh.confirm=()=>confirm("peak","Челлендж «Божья гора»",["Исход 19–20 и Псалом 119","До 28 октября — к конференции школьников"],["Объём делится поровну на оставшиеся дни","Вопросы, игры и восхождение с друзьями","После 28 октября можно выбрать другое расписание"],chooseChallenge);
  sheet.append(opt("own","bible","для всех","or","Своё расписание","Выберите, что читать и в каком темпе: Новый Завет за год, вся Библия или отдельные книги.",()=>openPlans("custom")));
  if(!window.VSloveReaderMode?.isClassic()&&today()<="2026-10-28"){const n=Math.max(1,dayNo("2026-10-28")-dayNo(today())+1);
    sheet.append(opt("ch","peak","скоро заканчивается · "+n+" "+plural(n,"день","дня","дней"),"","Челлендж «Божья гора»","Исход 19–20 и Псалом 119 до 28 октября — к конференции школьников. Вопросы, игры, восхождение с друзьями.",goCh))}
  sheet.append(opt("spb","bible","","",SPB_NAME,"Если вы из церкви в Санкт-Петербурге: вся Библия за 2 года, все читают одно и то же с 28 сентября 2026.",goChurch));
  sheet.append(el("p","hint","Расписания можно добавить или поставить на паузу в любой момент — во вкладке «Расписания»."));
  modal.append(sheet);document.body.append(modal);
}
function chooseChurch(){
  state.planChosen=true;if(state.ptrEdit===undefined)state.ptrEdit="on";
  state.tracks={spb:true,conf:false};const c=confSt();if(!c.log.length)delete c.joined;
  try{localStorage.setItem("ogonek-app-mode","spb")}catch(e){}
  if(!SCHED.spb){switchPlan({id:"spb"});return}
  save();render();try{applyAppMode()}catch(e){}window.scrollTo({top:0,behavior:reduceMotion()?"instant":"smooth"});
  toast("Готово! Вы читаете по расписанию церкви в Санкт-Петербурге");
}
function chooseChallenge(){
  state.planChosen=true;if(state.ptrEdit===undefined)state.ptrEdit="on";
  state.tracks={spb:false,conf:true};try{localStorage.setItem("ogonek-app-mode","conf")}catch(e){}
  confJoin();render();window.scrollTo({top:0,behavior:reduceMotion()?"instant":"smooth"});toast("Вы в челлендже «Божья гора»!");
}
/* Подсказка на вкладке «Расписания» для гостей и читателей без плана. */
function ptrStage(){if(noPlan()||noActive())return "noplan";return state.ptrEdit==="on"?"on":""}
window.ogonekPtr=ptrStage;
/* Новинка «Жизнеизучение и книги служения»: жёлтые подсказки, пока человек не открыл этот раздел (state.msSeen) */
function msNew(){return false} /* новинка уже знакома всем — подсказки «Новое» больше не показываем */
function libNew(){return false}
function applyNew(){const nav=$("botNav");if(!nav)return;const pg=document.body.dataset.page||"home",on=msNew();
  const pb=[...nav.querySelectorAll(".bn")].find(b=>b.getAttribute("aria-label")==="Расписания");
  const ab=[...nav.querySelectorAll(".bn")].find(b=>b.getAttribute("aria-label")==="Моя библиотека");
  nav.querySelectorAll(".bnnew,.bnnewtip").forEach(n=>n.remove());nav.querySelectorAll(".bn.newglow").forEach(b=>b.classList.remove("newglow"));
  if(pb&&on&&!pb.classList.contains("need")){pb.classList.add("newglow");pb.append(el("span","bnnew","NEW"));
    if(pg!=="plan"){const t=el("span","bnnewtip","Новое: Жизнеизучение и книги служения ›");t.addEventListener("click",e=>{e.stopPropagation();setPage("plan");setTimeout(()=>openPlans(),250)});pb.append(t)}}
  if(ab&&libNew()&&!(pb&&on)){ab.classList.add("newglow");ab.append(el("span","bnnew","NEW"))}
  const lc=$("libCard");if(lc){lc.classList.toggle("newglow",libNew());let bd=lc.querySelector(".newbadge");if(libNew()&&!bd){bd=el("span","newbadge","Новое");lc.querySelector(".libtx b").after(bd)}else if(!libNew()&&bd)bd.remove()}}
/* указатель «Новое: уведомления» — сегодня и завтра (26–27.10), пока человек не открыл настройки */
function ntNew(){let seen=false;try{seen=!!localStorage.getItem("ogonek-nt-seen")}catch(e){}return !seen&&today()<="2026-10-27"&&isLogged()}
function ntSeen(){try{localStorage.setItem("ogonek-nt-seen","1")}catch(e){}}
function applyPtr(){
  try{applyNew()}catch(e){}
  const st=ptrStage(),logged=isLogged(),pg=document.body.dataset.page||"home";
  const nav=$("botNav");if(!nav)return;
  const pb=[...nav.querySelectorAll(".bn")].find(b=>b.getAttribute("aria-label")==="Расписания");
  const need=st==="noplan"||(st==="on"&&!logged);
  nav.querySelectorAll(".bnptr,.bntip").forEach(n=>{if(!need||n.parentNode!==pb)n.remove()});
  nav.querySelectorAll(".bn.need").forEach(b=>{if(b!==pb||!need)b.classList.remove("need")});
  if(!pb||!need||onbFirstDay())return; // в первый день — без подсказок, кроме карточки чтения
  pb.classList.add("need");
  if(!pb.querySelector(".bnptr"))pb.append(el("span","bnptr","!"));
  const tp=pb.querySelector(".bntip");
  if(pg==="plan"){if(tp)tp.remove()}
  else if(!tp){const t=el("span","bntip",st==="noplan"?"Выберите расписание ›":"Ваши расписания ›");
    t.addEventListener("click",e=>{e.stopPropagation();if(noPlan())openWelcome();else openPlans()});pb.append(t)}
}
// окно выбора показываем само один раз — когда прогресс уже загружен и других окон нет
(function welcomeAuto(){const t0=Date.now();let done=false;
  setInterval(()=>{try{applyPtr()}catch(e){}
    if(done||document.documentElement.classList.contains("auth-starting"))return;
    let seen=false,owner=null;try{seen=!!localStorage.getItem("ogonek-welcome");owner=localStorage.getItem("ogonek-owner")}catch(e){}
    if(seen){done=true;return}
    if(document.body.classList.contains("onbon"))return; // идёт «первый вход по шагам»
    const user=isLogged();
    if((user||owner)&&!window.__ogLoaded)return;
    if(!noPlan()){if(window.__ogLoaded||(!user&&!owner&&Date.now()-t0>6000))done=true;return}
    const au=$("auth");if(au&&!au.hidden)return;
    if(Date.now()-t0<2500||document.querySelector(".fmodal,.usermenu")||(window.OgonekGlobe&&OgonekGlobe.isOpen&&OgonekGlobe.isOpen()))return;
    done=true;openWelcome(true)},1500)})();
/* ---------- Первый вход по шагам (08.11): Приветствие → Что читать → Вход и имя → Напоминание → Первое чтение ----------
   Заменяет для новых людей экран входа, обязательное окно имени и окно выбора расписания. Шаг хранится в localStorage
   («ogonek-onb-step»), потому что смена расписания и вход через Google на телефоне перезагружают страницу. */
const ONB_FL='<svg viewBox="0 0 64 80"><defs><linearGradient id="onbg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a00"/><stop offset=".6" stop-color="#ff9a1f"/><stop offset="1" stop-color="#ffd25a"/></linearGradient></defs><path d="M32 4c4 14 22 22 22 44a22 22 0 0 1-44 0c0-10 5-17 10-22 0 8 4 12 8 12-2-14 2-26 4-34z" fill="url(#onbg)"/><path d="M32 40c3 6 10 9 10 18a10 10 0 0 1-20 0c0-5 3-9 6-11 0 4 2 5 3 5-1-5 0-9 1-12z" fill="#fff3c4"/></svg>';
const onbLS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,String(v))}catch(e){}}};
function onbFirstDay(){return onbLS.get("ogonek-onb-day")===today()||!!document.querySelector(".onb")}
function onbStatus(){return window.ogAuthInfo?.().onboardingStatus||"pending"}
function onbRememberReturning(){
  onbLS.set("ogonek-onb","1");onbLS.set("ogonek-welcome","1");
  onbLS.set("ogonek-onb-step",null);onbLS.set("ogonek-onb-plan",null);
}
function openOnb(startStep){
  if(document.querySelector(".onb"))return;
  window.__onbActive=true;document.body.classList.add("onbon");onbLS.set("ogonek-welcome","1");
  const savedPlan=onbLS.get("ogonek-onb-plan");
  const S={step:0,plan:["spb","nt","own"].includes(savedPlan)?savedPlan:"",time:+(onbLS.get("ogonek-onb-time")||22),name:""};
  const root=el("div","onb");root.setAttribute("role","dialog");root.setAttribute("aria-modal","true");root.setAttribute("aria-label","Первый вход в «В Слове»");
  const bar=el("div","obar"),back=el("button","oback","‹"),dots=el("div","odots");back.type="button";back.setAttribute("aria-label","Назад");
  bar.append(back,dots,el("span","oskip"));const stage=el("div","ostage");root.append(bar,stage);
  const steps=[0,1,2,3,4].map(()=>el("div","ostep"));steps.forEach(s=>stage.append(s));for(let i=0;i<5;i++)dots.append(el("i"));
  const logged=()=>isLogged(),info=()=>{try{return window.ogAuthInfo?window.ogAuthInfo():{}}catch(e){return {}}};
  const foot=(...b)=>{const f=el("div","ofoot");f.append(...b);return f};
  const btn=(cls,t,fn)=>{const b=el("button",cls,t);b.type="button";b.addEventListener("click",fn);return b};
  const hero=()=>{const h=el("div","ohero");h.innerHTML=ONB_FL;return h};
  // 0 — приветствие
  function d0(s){s.append(hero(),el("h1",null,"В Слове"),el("p",null,"Немного Библии каждый день — и пламя разгорается. Читайте вместе с друзьями и церковью."),
    foot(btn("ogo","Начать",()=>to(1)),btn("olink","Я уже читаю в приложении «В Слове» — войти",()=>{onbLS.set("ogonek-onb-step","login");signIn()})))}
  // 1 — что читать
  function d1(s){s.append(el("h2",null,"Что будем читать?"),el("p",null,"Выберите одно — потом можно добавить ещё или поменять."));
    const cs=el("div","ocards"),next=btn("ogo","Дальше",applyPlan);
    next.disabled=!S.plan;
    [["spb","bible",SPB_NAME,"Вся Библия за 2 года · Новый и Ветхий Завет каждый день · ~15 минут",""],
     ["nt","bible","Новый Завет — по главе в день","~5 минут в день · хорошо для начала",""],
     ["own","life-study","Своё расписание","Любые книги и свой темп — Жизнеизучение, книги служения",""]].forEach(([id,ic,t,d,tag])=>{
      const b=el("button","ocard"+(S.plan===id?" on":""));b.type="button";b.setAttribute("aria-pressed",String(S.plan===id));const tx=el("span");if(tag)tx.append(el("span","otag",tag));tx.append(el("b",null,t),el("small",null,d));b.append(icoEl(ic),tx);
      b.addEventListener("click",()=>{S.plan=id;onbLS.set("ogonek-onb-plan",id);next.disabled=false;cs.querySelectorAll(".ocard").forEach(c=>{c.classList.toggle("on",c===b);c.setAttribute("aria-pressed",String(c===b))})});cs.append(b)});
    s.append(cs,foot(next))}
  function applyPlan(){
    if(!["spb","nt","own"].includes(S.plan))return;
    onbLS.set("ogonek-onb-step",2);
    if(S.plan==="spb"){
      if(!SCHED.spb){switchPlan({id:"spb"});return} // перезагрузка → шаг 2
      state.planChosen=true;if(state.ptrEdit===undefined)state.ptrEdit="on";state.tracks={spb:true,conf:false};
      try{localStorage.setItem("ogonek-app-mode","spb")}catch(e){}save();render();to(2);return}
    if(S.plan==="nt"){const d={id:"my-"+Date.now().toString(36),custom:true,name:"Новый Завет",emb:"bible",start:today(),sec:NTSEC.slice(),mode:"seq",by:"chapters",amount:1};switchPlan(d);return}
    to(2)} // своё — книги выберет в конце
  // 2 — вход и имя
  function d2(s){s.textContent="";
    if(!logged()){s.append(el("h2",null,"Сохраним ваш прогресс"),el("p",null,"Войдите — прогресс не потеряется, и друзья увидят, где вы читаете."),hero());
      const g=btn("ogoogle","",()=>{g.disabled=true;g.lastChild.textContent="Вхожу…";signIn();setTimeout(()=>{g.disabled=false;g.lastChild.textContent="Войти через Google"},9000)});g.append(el("span","g"),el("span",null,"Войти через Google"));
      s.append(foot(g,btn("olink","Пока без входа — только на этом телефоне",()=>{try{window.ogSkipLogin&&window.ogSkipLogin()}catch(e){}to(4)})));return}
    if(onbStatus()==="pending"){s.append(el("h2",null,"Загружаем ваш аккаунт"),el("p",null,"Проверяем сохранённое имя и расписание."),hero(),foot(btn("olink","Повторить подключение",()=>location.reload())));return}
    const nm=(info().name||"").trim();s.append(el("h2",null,"Как вас зовут?"),el("p",null,"Так вас увидят друзья. Можно поправить."));
    const av=el("div","oav",(nm||"?").charAt(0).toUpperCase()),inp=document.createElement("input");inp.className="onamein";inp.value=nm;inp.maxLength=40;inp.autocomplete="given-name";inp.setAttribute("aria-label","Имя");
    const go=btn("ogo","Дальше",async()=>{go.disabled=true;try{await window.ogSaveNick(S.name);setGender(S.g)}catch(e){console.warn(e);toast("Не удалось сохранить профиль. Проверьте интернет.");go.disabled=false;return}go.disabled=false;to(3)});
    S.g=S.g||myGender();const gs=el("div","ogender");
    [["m","Мужской"],["f","Женский"]].forEach(([g,t])=>{const b=btn("ogsex"+(S.g===g?" on":""),S.g===g?"✓ "+t:t,()=>{
        if(S.g===g)return;
        if(b.dataset.arm!=="1"){gs.querySelectorAll(".ogsex").forEach(c=>{c.dataset.arm="";c.classList.remove("arm");c.textContent=(c.classList.contains("on")?"✓ ":"")+c.dataset.t});b.dataset.arm="1";b.classList.add("arm");b.textContent=t;b.append(el("small",null,"нажмите ещё раз"));return}
        S.g=g;gs.querySelectorAll(".ogsex").forEach(c=>{c.dataset.arm="";c.classList.remove("arm");c.classList.toggle("on",c===b);c.textContent=(c===b?"✓ ":"")+c.dataset.t});ok()});b.dataset.t=t;gs.append(b)});
    const ok=()=>{S.name=inp.value.replace(/\s+/g," ").trim();go.disabled=S.name.length<2||!S.g;av.textContent=(S.name||"?").charAt(0).toUpperCase()};
    inp.addEventListener("input",ok);inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&!go.disabled)go.click()});ok();s.append(av,inp,el("div","oglab","Пол"),gs,foot(go))}
  // 3 — напоминание: разрешение спрашиваем только здесь и только по нажатию
  function d3(s){const b=el("div","obell");b.append(icoEl("bell"));s.append(b,el("h2",null,"Напомнить вечером?"),el("p",null,"Если день ещё не прочитан — короткое уведомление днём в 14:00 и вечером. Без спама."));
    const ts=el("div","otimes");[20,21,22].forEach(h=>{const t=btn("otime"+(h===S.time?" on":""),h+":00",()=>{S.time=h;onbLS.set("ogonek-onb-time",h);ts.querySelectorAll(".otime").forEach(c=>c.classList.toggle("on",c===t))});ts.append(t)});
    const go=btn("ogo","Включить напоминание",async()=>{go.disabled=true;
      try{localStorage.setItem("ogonek-notify",JSON.stringify({on:true,times:[{h:14,on:true},{h:S.time,on:true}],friends:true}))}catch(e){}
      S.remind=true;try{await (window.ogEnableReminder&&window.ogEnableReminder())}catch(e){console.warn(e)}go.disabled=false;to(4)});
    s.append(ts,foot(go,btn("olink","Не сейчас",()=>{S.remind=false;to(4)})))}
  // 4 — первое чтение
  function d4(s){s.textContent="";const nm=logged()?(info().name||"").split(" ")[0]:"";
    s.append(el("h2",null,(nm?nm+", в":"В")+"сё готово!"),el("p",null,S.remind?"Напомним в 14:00 и "+S.time+":00, если день не прочитан.":"Напоминания можно включить потом — в меню под вашим именем."));
    const c=el("div","ofirst");c.append(el("small",null,"Ваше первое чтение · сегодня"));
    if(S.plan==="own"&&noPlan())c.append(el("b",null,"Сейчас выберете книги и темп"));
    else{try{KEYS.forEach(k=>{const x=part(k,Math.min(Math.max(0,nextP(k)),DAYS-1));if(x&&x.book)c.append(el("b",null,refStr(x)))})}catch(e){}}
    c.append(el("p",null,"Прочитали — нажмите «"+readLabel()+"», и пламя загорится."));
    const later=el("div","olater");later.append(el("b",null,"Остальное покажем потом, по одному:"));[["❞","Отметить стих, который затронул"],["👥","Позвать друзей"],["🌍","Глобус читателей"]].forEach(([i,t])=>{const sp=el("span");sp.append(el("span",null,i),el("span",null,t));later.append(sp)});
    s.append(c,later,foot(btn("ogo",S.plan==="own"&&noPlan()?"Выбрать книги":"Начать читать",()=>finish(false))))}
  const draw=[d0,d1,d2,d3,d4];
  function to(n){if(n===3&&!logged())n=4;onbLS.set("ogonek-onb-step",n);const prev=S.step;S.step=n;steps[n].textContent="";draw[n](steps[n]);
    steps.forEach((s,i)=>{s.classList.toggle("on",i===n);s.classList.toggle("left",i<n)});dots.querySelectorAll("i").forEach((d,i)=>d.classList.toggle("on",i===n));back.hidden=n===0;
    const f=steps[n].querySelector("input");if(f&&prev!==n)setTimeout(()=>f.focus(),380)}
  back.addEventListener("click",()=>{if(S.step>0)to(S.step===4&&!logged()?2:S.step-1)});
  function signIn(){try{if(window.ogSignIn)window.ogSignIn();else toast("Вход пока недоступен — проверьте интернет")}catch(e){console.warn(e)}}
  // вход прошёл (всплывающее окно — без перезагрузки)
  const onAuth=()=>{if(!document.body.contains(root)||!logged())return;
    const status=onbStatus();
    if(status==="pending"){if(S.step===2)to(2);return}
    if(status==="returning"){finish(true);return}
    if(status==="needs-name"){if(S.step<3)to(2);return}
    if(S.step===0)to(1);else if(S.step===2)to(2)};
  window.addEventListener("og-auth",onAuth);
  function finish(returning){window.removeEventListener("og-auth",onAuth);onbRememberReturning();
    if(!returning)onbLS.set("ogonek-onb-day",today());
    root.style.transition="opacity .35s";root.style.opacity="0";setTimeout(()=>{root.remove();window.__onbActive=false;document.body.classList.remove("onbon");try{applyPtr()}catch(e){}},360);
    try{setPage("home")}catch(e){}
    if(returning){toast("С возвращением! Прогресс загружен");return}
    if(S.plan==="own"&&noPlan()){setTimeout(()=>openPlans("custom"),380);return}
    setTimeout(onbCoach,500)}
  document.body.append(root);requestAnimationFrame(()=>to(startStep||0));
}
/* ---------- пол: «Мужской» / «Женский» ---------- */
function myGender(){return state.gender==="m"||state.gender==="f"?state.gender:""}
function genderText(g,male,female,neutral){return g==="m"?male:g==="f"?female:neutral}
function profileGender(){return window.ogAuthInfo?.().logged?myGender():""}
function myText(male,female,neutral){return genderText(profileGender(),male,female,neutral)}
function readLabel(){return "Отметить"}
function refreshGender(){
  window.ogRefresh();
  window.dispatchEvent(new Event("og-gender"));
}
function setGender(g){if(g!=="m"&&g!=="f")return;state.gender=g;save();try{window.ogSetGender&&window.ogSetGender(g)}catch(e){}refreshGender()}
window.ogGender=myGender;
// вошёл до обновления и пол не указан — одно короткое окно, без подробностей
function askGender(){if(myGender()||document.querySelector(".gmodal2,.onb"))return;
  const m=el("div","fmodal gmodal2"),sh=el("div","fsheet gsheet");sh.setAttribute("role","dialog");sh.setAttribute("aria-modal","true");sh.setAttribute("aria-label","Ваш пол");
  sh.append(el("h2",null,"Ваш пол"));const row=el("div","ogender");
  [["m","Мужской"],["f","Женский"]].forEach(([g,t])=>{const b=el("button","ogsex",t);b.type="button";b.dataset.t=t;b.addEventListener("click",()=>{
      if(b.dataset.arm!=="1"){row.querySelectorAll(".ogsex").forEach(c=>{c.dataset.arm="";c.classList.remove("arm");c.textContent=c.dataset.t});b.dataset.arm="1";b.classList.add("arm");b.textContent=t;b.append(el("small",null,"нажмите ещё раз"));return}
      setGender(g);m.remove()});row.append(b)});
  sh.append(row);m.append(sh);document.body.append(m)}
window.ogAskGender=askGender;window.ogGenderLocal=g=>{if((g==="m"||g==="f")&&state.gender!==g){state.gender=g;save();refreshGender()}};window.__ogOpenOnb=n=>openOnb(n);window.__ogResetGender=()=>{delete state.gender;save();refreshGender()};
// после первого входа — одна подсказка на карточке чтения
function onbCoach(){if(window.VSloveReaderMode?.isClassic())return;const card=$("testaments");if(!card)return;const box=card.closest(".card")||card;
  document.querySelectorAll(".coachtip").forEach(x=>x.remove());box.classList.add("coach");
  const tip=el("div","coachtip","Это ваше чтение на сегодня. Откройте отрывок, прочитайте и нажмите «"+readLabel()+"» 🔥");
  const x=el("button",null,"✕");x.type="button";x.setAttribute("aria-label","Понятно");tip.append(x);
  const off=()=>{box.classList.remove("coach");tip.remove()};x.addEventListener("click",off);box.addEventListener("click",e=>{if(e.target.closest(".nextmark,.tbtn"))off()});
  card.before(tip);setTimeout(()=>tip.scrollIntoView({block:"center",behavior:reduceMotion()?"instant":"smooth"}),100)}
// кому показывать: новый человек (ещё не выбирал расписание и не видел старое окно) или незаконченный путь
(function onbAuto(){
  const pend=onbLS.get("ogonek-onb-step"),fresh=!onbLS.get("ogonek-onb")&&!onbLS.get("ogonek-welcome");
  if(!pend&&!fresh)return;
  document.body.classList.add("onbon"); // пока решаем — экран входа не мигает
  const t0=Date.now();let done=false;
  const iv=setInterval(()=>{if(done||document.documentElement.classList.contains("auth-starting"))return;
    const user=isLogged(),owner=onbLS.get("ogonek-owner"),wait=Date.now()-t0,status=onbStatus();
    // Never interpret a slow or failed Firestore read as a new account.
    if(user&&status==="pending"){
      if(wait>=8000)document.body.classList.remove("onbon");
      return;
    }
    if(!user&&owner&&!window.__ogLoaded&&wait<8000)return;
    if(!user&&wait<2200)return;
    done=true;clearInterval(iv);
    if(user&&status==="returning"){
      onbRememberReturning();document.body.classList.remove("onbon");return;
    }
    if(!user&&onbLS.get("ogonek-onb")){
      onbRememberReturning();document.body.classList.remove("onbon");return;
    }
    if(user&&status==="needs-name"){openOnb(2);return}
    if(pend){openOnb(pend==="login"?(user?1:0):(+pend||0));return}
    if(!noPlan()){onbRememberReturning();document.body.classList.remove("onbon");return}
    openOnb(user?1:0)},300)})();

/* ---------- start ---------- */
if(state.dropAfter){const id=state.dropAfter;delete state.dropAfter;if(id!==SCHED.id){if(state.plans)delete state.plans[id];if(state.myScheds)delete state.myScheds[id];if(state.extra)delete state.extra[id]}try{save()}catch(e){}}
function initSeen(){if(!Array.isArray(state.seenAwards))state.seenAwards=AWARDS.filter(a=>a.ok()).map(a=>a.id)}
initSeen();
const used=applyFreezes();
render();
localReadingReady=true;
if(used)toast("Серия сохранена благодаря чтению заранее ("+used+" "+daysWord(used)+")");
try{if(sessionStorage.getItem("ogonek-made")){sessionStorage.removeItem("ogonek-made");setTimeout(()=>toast("Расписание создано! Изменить его можно в «Мои расписания» — в профиле"),1200)}}catch(e){}
// re-render when the day changes while the page stays open
document.addEventListener("visibilitychange",()=>{if(!document.hidden){applyFreezes();render()}});

function summary(){
  const S=paceSeries(), last=S.dates.length-1, out={};
  out.streak=streak(); out.best=state.best; out.xp=state.xp; out.level=level(state.xp).k;
  KEYS.forEach(k=>{
    const np=nextP(k), dates=[...datesOf(k)].sort();
    out[k+"Streak"]=streak(k); out[k+"Next"]=np; out[k+"Read"]=state[k].read.length;
    out[k+"Last"]=dates.length?dates[dates.length-1]:""; out[k+"Ahead"]=S[k][last];
  });
  out.awards=awards().filter(a=>a.ok).map(a=>a.id);
  out.gems=state.gems.n;
  out.rubies=knowledgeCount();
  // расписание: друзья видят, по какому плану вы читаете и какие у вас отрывки
  out.plan=SCHED.id; out.planName=SCHED.name; out.keys=KEYS.slice();
  out.paceMeta={asOf:today(),start:PLAN_START,total:DAYS,daily:!SCHED.ms};
  out.plansDone=(state.finished||[]).map(f=>({n:f.name,d:f.days,f:f.end,e:finishedEmblem(f)}));
  // Firestore (Standard) rejects nested arrays. Keep the bookshelf's
  // internal [book, date, times] tuples, but publish maps to friends.
  // After completing Genesis this used to make the whole reading batch fail.
  try{out.books=booksSummary().map(([a,d,n])=>({a,d,n}))}catch(e){out.books=[]}
  // Краткая публичная библиотека книг служения для профилей друзей.
  // Без журналов/страниц: только название из каталога, объём и дата чтения.
  try{out.ministryBooks=msShelf().map(o=>({id:o.id,n:o.n,last:o.last}))}catch(e){out.ministryBooks=[]}
  KEYS.forEach(k=>{const p=Math.min(out[k+"Next"],DAYS-1);out[k+"Ref"]=out[k+"Next"]>=DAYS?"":refStr(part(k,p));out[k+"Url"]=chapterUrl(part(k,p));out[k+"Label"]=T[k].label;out[k+"Days"]=DAYS});
  ["nt","ot"].forEach(k=>{if(!KEYS.includes(k)){const o=KEYS[0];["Streak","Next","Read","Last","Ahead"].forEach(f=>out[k+f]=out[o+f])}}); // для старых версий у друзей
  try{out.conf=confSummary()}catch(e){}
  // стихи, которые затронули: друзья видят их в профиле и на пути
  out.notes=(Array.isArray(state.notes)?state.notes:[]).slice(0,10).map(n=>({d:n.d,v:String(n.v||"").slice(0,40),r:String(n.r||"").slice(0,80),w:String(n.w||"").slice(0,1000)}));
  out.globeSchedule=globeSchedule();
  // Keep actual reading in any Bible plan eligible, plus today's lit main flame.
  // An advance counts on its scheduled day without adding a new reading log.
  out.heroFlameDay=(bibleReadDates().has(today())||mainFlameProgress().level>0)?today():"";
  {const np=noPlan();out.noPlan=np;out.chosen=!np} // оба флага явно: профиль сохраняется с merge, старый флаг иначе остаётся
  return out;
}
window.__gemDebug={chaptersDone:()=>chaptersDone(),pool:()=>gemPool().length,cur:()=>gemRun&&gemRun.qs[gemRun.res.length]&&gemRun.qs[gemRun.res.length].q&&gemRun.qs[gemRun.res.length].q[1],gems:()=>state.gems};
/* ---------- Конференция школьников (онлайн, 29 октября – 1 ноября 2026) ----------
   Отдельное расписание: Исход 19–20 и Псалом 119. Его нужно прочитать до 28 октября включительно.
   Объём делится поровну на дни от сегодняшнего до 28 октября; если день пропущен, остаток снова
   раскладывается поровну на оставшиеся дни. После 28 октября расписание закрыто и лежит в архиве.
   Данные — в state.conf: {joined, log:[{u,d}], q:{id:0|1}, g:{tab:{w,best,days},mem:{w,best,days}}, hide} */
const CONF={name:"Конференция школьников",short:"Конференция",dates:"онлайн · 29 октября – 1 ноября",end:"2026-10-28",open:"2026-10-01"};
const CONF_UNITS=(()=>{const u=[];
  [[19,1,6],[19,7,13],[19,14,19],[19,20,25],[20,1,7],[20,8,11],[20,12,17],[20,18,21],[20,22,26]].forEach(([c,a,z])=>u.push({b:"Исх.",c,a,z,st:-1}));
  for(let s=0;s<22;s++){u.push({b:"Пс.",c:119,a:s*8+1,z:s*8+4,st:s});u.push({b:"Пс.",c:119,a:s*8+5,z:s*8+8,st:s})}
  u.forEach((x,i)=>{x.i=i;x.w=x.z-x.a+1});return u})();
const CONF_VERSES=CONF_UNITS.reduce((s,x)=>s+x.w,0);
const HEB=["Алеф","Бет","Гимел","Далет","Хе","Вав","Заин","Хет","Тет","Йод","Каф","Ламед","Мем","Нун","Самех","Аин","Пе","Цади","Коф","Реш","Шин","Тав"];
// вопрос: [где (глава:стих), вопрос, верный, неверный, неверный]
const CONF_Q=[
 ["19:1","В каком месяце после выхода из Египта израильтяне пришли в пустыню Синай?","В третьем","В первом","В седьмом"],
 ["19:4","Как, по словам Бога, Он носил Израиль из Египта к Себе?","На орлиных крыльях","Как пастух на плечах","Как на колеснице"],
 ["19:6","Кем Бог хотел сделать Израиль?","Царством священников и святым племенем","Самым большим народом на земле","Народом непобедимых воинов"],
 ["19:8","Что ответил весь народ, услышав слова Бога?","«Всё, что сказал Иегова, исполним»","«Дай нам подумать»","«Пусть Моисей решает за нас»"],
 ["19:9","В чём Иегова пришёл к Моисею, чтобы народ слышал Его голос?","В густом облаке","В огненном столпе","В тихом ветре"],
 ["19:10","Что народ должен был сделать, чтобы приготовиться к третьему дню?","Освятиться и омыть свои одежды","Построить жертвенник","Собрать манну на три дня"],
 ["19:12","Что Моисей должен был сделать вокруг горы?","Установить границу, за которую нельзя заходить","Посадить деревья","Выкопать ров с водой"],
 ["19:13","Когда народ мог взойти на гору?","Когда труба издаст протяжный звук","Когда загорится огонь","Когда утихнет ветер"],
 ["19:16","Что было утром на третий день?","Громы, молнии, густое облако и очень сильный трубный звук","Землетрясение и полная тишина","Тёплый дождь и радуга"],
 ["19:18","Почему вся гора Синай дымилась?","Иегова сошёл на неё в огне","Моисей разжёг на ней жертвенник","На ней загорелся лес"],
 ["19:19","Что происходило со звуком трубы?","Он становился всё сильнее","Он постепенно затихал","Его слышал только Моисей"],
 ["19:20","Куда Иегова позвал Моисея?","На вершину горы","К подножию горы","В стан народа"],
 ["19:24","Кому Бог велел взойти вместе с Моисеем?","Аарону","Иисусу, сыну Навину","Мариам"],
 ["20:2","Как Бог называет Себя в начале заповедей?","Иегова, твой Бог, который вывел тебя из Египетской земли, из дома рабства","Бог, который даст тебе богатство","Бог только для священников"],
 ["20:3","О чём первая заповедь?","Пусть не будет у тебя других богов передо Мной","Почитай отца и мать","Не кради"],
 ["20:4","Что запрещает вторая заповедь?","Делать себе идола и поклоняться ему","Работать в субботу","Говорить неправду"],
 ["20:8","Какой день нужно помнить, чтобы освящать его?","Субботний день","Первый день месяца","День выхода из Египта"],
 ["20:9","Сколько дней в неделю можно трудиться и делать свои дела?","Шесть","Пять","Семь"],
 ["20:11","Почему Иегова благословил субботний день?","В шесть дней Он создал небо и землю, а в седьмой покоился","В этот день Израиль вышел из Египта","В этот день Моисей поднялся на гору"],
 ["20:12","Какая по счёту заповедь — «Почитай отца и мать»?","Пятая","Первая","Десятая"],
 ["20:12","Какое обещание дано тем, кто почитает отца и мать?","Продлятся дни на земле, которую Иегова даёт","Будет много друзей","Станешь самым богатым"],
 ["20:17","Что нельзя желать по десятой заповеди?","Ничего, что принадлежит ближнему","Хорошей погоды","Мудрости"],
 ["20:18","Что сделал народ, увидев громы, молнии и дымящуюся гору?","Затрепетал и встал поодаль","Побежал к горе","Начал петь и танцевать"],
 ["20:19","О чём народ попросил Моисея?","Ты говори с нами, а Бог пусть не говорит, чтобы нам не умереть","Уведи нас обратно в Египет","Построй нам город у горы"],
 ["20:20","Зачем, по словам Моисея, пришёл Бог?","Чтобы испытать народ — и чтобы они не грешили","Чтобы наказать народ","Чтобы забрать Моисея на небо"],
 ["20:21","К чему приблизился Моисей?","К мраку, где был Бог","К стану народа","К морю"],
 ["20:24","Из чего Бог велел сделать жертвенник?","Из земли","Из золота","Из кедрового дерева"],
 ["20:25","Из каких камней нельзя было строить жертвенник?","Из тёсаных, на которые поднимали орудие","Из неотёсанных","Из речных"],
 ["119:1","Кто блажен, по первому стиху псалма?","Те, чей путь совершенен, ходящие в законе Иеговы","Богатые и сильные","Те, у кого нет забот"],
 ["119:1","Что особенного в каждой строфе Псалма 119 из 8 стихов?","Все стихи строфы начинаются с одной буквы еврейского алфавита","Каждая строфа написана другим автором","Каждую строфу пели в другой день недели"],
 ["119:9","Чем юноше содержать в чистоте свой путь?","Оберегая его по слову Божьему","Никогда не ошибаясь","Слушая только себя"],
 ["119:11","Где псалмопевец скопил слово Божье, чтобы не грешить?","В сердце","В книге","В сундуке"],
 ["119:18","О чём псалмопевец просит в стихе 18?","Открыть ему глаза, чтобы созерцать чудесное из закона Божьего","Дать ему много золота","Победить всех его врагов"],
 ["119:19","Кем называет себя псалмопевец на земле?","Пришельцем","Царём","Пастухом"],
 ["119:25","К чему льнёт душа псалмопевца?","К праху","К золоту","К морю"],
 ["119:32","Что Бог делает с сердцем, чтобы псалмопевец бежал путём заповедей?","Расширяет его","Делает каменным","Прячет его"],
 ["119:37","От чего псалмопевец просит отвратить его глаза?","От созерцания суеты","От яркого солнца","От книг"],
 ["119:46","Перед кем псалмопевец будет говорить о свидетельствах Божьих и не будет посрамлён?","Перед царями","Перед детьми","Перед зверями"],
 ["119:45","Как будет ходить псалмопевец, потому что искал уставов Божьих?","Свободно","Оглядываясь от страха","Только днём"],
 ["119:54","Чем стали постановления Божьи для псалмопевца в доме его странствования?","Его песнями хвалы","Тяжёлым грузом","Крепкими стенами"],
 ["119:55","Когда псалмопевец вспоминал имя Иеговы?","Ночью","Только в праздник","Утром на рынке"],
 ["119:57","Что псалмопевец называет своей долей?","Иегову","Землю отцов","Золото"],
 ["119:62","В какое время он встаёт благодарить Бога?","В полночь","На рассвете","В полдень"],
 ["119:67","Что было с псалмопевцем, прежде чем он подвергся скорби?","Он заблуждался","Он был царём","Он жил в Египте"],
 ["119:72","Что для псалмопевца лучше тысяч слитков золота и серебра?","Закон уст Божьих","Дом и сад","Слава у людей"],
 ["119:73","Что сделали руки Божьи, по стиху 73?","Создали и образовали псалмопевца","Построили храм","Посадили сад"],
 ["119:83","С чем сравнивает себя псалмопевец в стихе 83?","С винным мехом в дыму","С деревом у воды","С орлом в небе"],
 ["119:89","Где навеки утверждено слово Иеговы?","На небе","На каменной скале","В Иерусалиме"],
 ["119:96","Что, по стиху 96, всеобширно?","Заповедь Божья","Море","Пустыня"],
 ["119:97","Сколько времени псалмопевец размышляет о законе Божьем?","Весь день","Час в неделю","Только в субботу"],
 ["119:99","Кого псалмопевец проницательнее, потому что свидетельства Божьи — его размышление?","Всех своих учителей","Только младших братьев","Никого"],
 ["119:103","Какими кажутся псалмопевцу слова Божьи?","Слаще мёда","Твёрже камня","Горче полыни"],
 ["119:105","Чем слово Божье является для ноги и для тропы?","Светильником и светом","Обувью и посохом","Картой и компасом"],
 ["119:111","Что для псалмопевца — наследие навеки?","Свидетельства Божьи","Земля","Дом отца"],
 ["119:114","Как псалмопевец называет Бога в стихе 114?","Потайным местом и щитом","Царём и судьёй","Светом и огнём"],
 ["119:119","Как Бог устраняет всех порочных земли?","Как окалину","Как солому ветром","Как воду в песок"],
 ["119:127","Что псалмопевец любит больше золота, даже лучшего?","Заповеди Божьи","Серебро","Драгоценные камни"],
 ["119:130","Что даёт свет и наделяет разумением простых?","Открытие слов Божьих","Солнце","Долгая учёба"],
 ["119:136","Почему глаза псалмопевца проливают потоки воды?","Потому что люди не соблюдают закон Божий","От дыма","От ветра"],
 ["119:140","Каким названо слово Божье в стихе 140?","Очень чистым","Трудным","Древним"],
 ["119:141","Каким называет себя псалмопевец в стихе 141?","Малым и презираемым","Сильным и смелым","Мудрым и знаменитым"],
 ["119:145","Как псалмопевец взывал к Иегове?","Всем сердцем","Шёпотом","Только в храме"],
 ["119:147","Что делал псалмопевец в стихе 147?","Опережал рассвет и восклицал","Взывал в полдень","Молился только вечером"],
 ["119:160","Что есть итог слова Божьего, по стиху 160?","Истина","Загадка","Предание"],
 ["119:162","Чему псалмопевец радуется, как нашедший большую добычу?","Слову Божьему","Победе над врагами","Богатому урожаю"],
 ["119:164","Сколько раз в день псалмопевец хвалит Бога?","Семь раз","Три раза","Один раз"],
 ["119:165","Что есть у любящих закон Божий?","Великий мир","Много денег","Слава у людей"],
 ["119:176","С кем сравнивает себя псалмопевец в последнем стихе?","С потерянной овцой","С сильным львом","С птицей в клетке"],
 ["119:176","Сколько стихов в Псалме 119 — самой длинной главе Библии?","176","150","119"],
 ["119:1","Какое из этих слов НЕ встречается в Псалме 119 как название слова Божьего?","Пророчество","Свидетельства","Уставы"],
 ["119:16","Что псалмопевец обещает не делать со словом Божьим?","Не забывать его","Не читать его по ночам","Не рассказывать о нём другим"],
 ["119:24","Чем стали для псалмопевца свидетельства Божьи?","Отрадой и советниками","Тяжёлым грузом","Тайной для мудрецов"],
 ["119:25","Что слово Божье делает с душой, которая льнёт к праху?","Оживляет её","Усыпляет её","Наказывает её"],
 ["119:28","О чём просит псалмопевец, когда его душа тает от огорчения?","Укрепить его по слову Божьему","Дать ему отдохнуть от всего","Забрать его скорбь без слова"],
 ["119:43","Каким псалмопевец называет слово Божье в стихе 43?","Словом истины","Словом тайны","Словом закона для царей"],
 ["119:50","Что стало утешением псалмопевца в его скорби?","Слово Божье, которое оживило его","Помощь друзей","Богатство"],
 ["119:86","Какие все заповеди Божьи, по стиху 86?","Верны (истинны)","Трудны","Временны"],
 ["119:92","Что было бы с псалмопевцем, если бы закон Божий не был его отрадой?","Он погиб бы в своей скорби","Он стал бы царём","Ничего не изменилось бы"],
 ["119:93","Почему псалмопевец никогда не забудет уставы Божьи?","Ими Бог оживил его","Их легко выучить","Их написал Моисей"],
 ["119:98","Кого заповеди Божьи делают псалмопевца мудрее?","Его врагов","Только детей","Животных"],
 ["119:100","Больше кого понимает псалмопевец, потому что соблюдал уставы Божьи?","Больше старцев","Больше пророков","Больше ангелов"],
 ["119:104","Чем псалмопевец приобретает разумение?","Уставами Божьими","Долгой жизнью","Путешествиями"],
 ["119:114","На что уповает (надеется) псалмопевец?","На слово Божье","На своё оружие","На своих друзей"],
 ["119:129","Какими псалмопевец называет свидетельства Божьи в стихе 129?","Чудесными","Скучными","Тайными"],
 ["119:133","О чём просит псалмопевец, чтобы над ним не владычествовало беззаконие?","Утвердить его стопы в слове Божьем","Дать ему сильную армию","Спрятать его в пещере"],
 ["119:137","Каковы суды Божьи, по стиху 137?","Правы","Жестоки","Непонятны"],
 ["119:142","Что такое закон Божий, по стиху 142?","Истина","Совет мудрецов","Древняя традиция"],
 ["119:144","Что даёт праведность свидетельств Божьих тому, кто их понимает?","Он будет жить","Он станет богатым","Он станет знаменитым"],
 ["119:152","На сколько времени основаны свидетельства Божьи?","Навеки","На сто лет","До конца жизни Моисея"],
 ["119:165","Что ещё сказано о любящих закон Божий, кроме великого мира?","Нет им повода для преткновения","Они никогда не будут плакать","Они не будут работать"],
 ["119:172","О чём будет петь язык псалмопевца?","О слове Божьем","О своих победах","О красоте природы"]
].map((q,i)=>{const [c,v]=q[0].split(":").map(Number),u=CONF_UNITS.find(x=>x.c===c&&v>=x.a&&v<=x.z);return {id:"q"+i,u:u.i,at:(c===119?"Пс. ":"Исх. ")+c+":"+v,c,v,q:q[1],opts:q.slice(2)}});
const CONF_PAIRS=[["🦅","Носил на орлиных крыльях","Исх. 19:4"],["⛰️","Дым поднимался, как дым печи","Исх. 19:18"],["📯","Звук трубы всё сильнее","Исх. 19:19"],["🪨","Жертвенник не из тёсаных камней","Исх. 20:25"],
 ["❤️","Скопил слово в сердце","Пс. 119:11"],["👀","Открой мои глаза","Пс. 119:18"],["👑","Не посрамлён перед царями","Пс. 119:46"],["🎵","Постановления — мои песни хвалы","Пс. 119:54"],["🌙","Встаю в полночь благодарить","Пс. 119:62"],
 ["💰","Лучше тысяч золота и серебра","Пс. 119:72"],["💨","Как винный мех в дыму","Пс. 119:83"],["🧑‍🏫","Проницательнее всех учителей","Пс. 119:99"],["🍯","Слаще мёда","Пс. 119:103"],["🪔","Светильник моей ноге","Пс. 119:105"],
 ["🛡️","Потайное место и щит","Пс. 119:114"],["🌱","Слово оживило меня","Пс. 119:50"],["🧭","Свидетельства — мои советники","Пс. 119:24"],["💪","Укрепи меня по слову","Пс. 119:28"],["🕊️","Великий мир любящим закон","Пс. 119:165"],["☁️","Слово утверждено на небе","Пс. 119:89"],["💎","Слово истины","Пс. 119:43"],["7️⃣","Хвалю Тебя семь раз в день","Пс. 119:164"],["🐑","Как потерянная овца","Пс. 119:176"]]
 .map(([e,t,r])=>{const m=/(\d+):(\d+)$/.exec(r),c=+m[1],v=+m[2];return {e,t,r,u:CONF_UNITS.find(x=>x.c===c&&v>=x.a&&v<=x.z).i}});
// «Найди пару»: наборы по строфам Псалма 119 (по 8 стихов) и по главам Исхода — стих ↔ о чём он
const MEM_PS=[
 [1,"Блаженны те, чей путь совершенен"],[2,"Блаженны всем сердцем ищущие Его"],[5,"О, если бы были утверждены мои пути!"],[8,"Я буду соблюдать Твои постановления"],
 [9,"Чем юноше содержать в чистоте свой путь?"],[10,"Всем моим сердцем я искал Тебя"],[11,"В моём сердце я скопил Твоё слово"],[14,"Я радовался пути Твоих свидетельств"],
 [17,"Поступи щедро с Твоим слугой"],[18,"Открой мои глаза, чтобы я созерцал"],[19,"Я пришелец на земле"],[24,"Твои свидетельства — моя отрада, мои советники"],
 [25,"Моя душа льнёт к праху; оживи меня"],[28,"Моя душа тает от огорчения; укрепи меня"],[30,"Я избрал путь верности"],[32,"Я бегу путём Твоих заповедей"],
 [33,"Научи меня, Иегова, пути Твоих постановлений"],[34,"Хранить его буду всем сердцем"],[35,"Дай мне идти тропой Твоих заповедей"],[37,"Отврати мои глаза от созерцания суеты"],
 [45,"И буду я ходить свободно"],[46,"Буду говорить о Твоих свидетельствах перед царями"],[47,"Буду находить отраду в Твоих заповедях"],[48,"Подниму я мои руки к Твоим заповедям"],
 [49,"Вспомни слово к Твоему слуге"],[50,"Твоё слово оживило меня"],[54,"Твои постановления — мои песни хвалы"],[55,"Я вспоминал ночью Твоё имя, Иегова"],
 [57,"Иегова — моя доля"],[62,"В полночь я встаю, чтобы благодарить Тебя"],[63,"Я товарищ всем, которые боятся Тебя"],[64,"Твоя любовная забота наполняет землю"],
 [67,"Прежде чем я подвергся скорби, я заблуждался"],[68,"Ты — благой и Делающий благое"],[71,"Хорошо мне, что я подвергся скорби"],[72,"Закон Твоих уст лучше тысяч слитков золота"],
 [73,"Твои руки создали меня и образовали меня"],[74,"Боящиеся Тебя увидят меня и возрадуются"],[76,"Пусть Твоя любовная забота будет моим утешением"],[80,"Пусть будет моё сердце совершенно"],
 [81,"Моя душа изнемогает, жаждая Твоего спасения"],[82,"Когда Ты утешишь меня?"],[83,"Я стал как винный мех в дыму"],[88,"Оживи меня по Твоей любовной заботе"],
 [89,"Навеки утверждено Твоё слово на небе"],[90,"Твоя верность — из поколения в поколение"],[92,"Если бы Твой закон не был моей отрадой"],[96,"Твоя заповедь всеобширна"],
 [97,"Как я люблю Твой закон!"],[98,"Твои заповеди делают меня мудрее моих врагов"],[99,"Я проницательнее всех моих учителей"],[103,"Слаще мёда моим устам!"],
 [105,"Твоё слово — светильник моей ноге"],[106,"Буду соблюдать Твои праведные предписания"],[111,"Твои свидетельства — моё наследие навеки"],[112,"Я приклонил моё сердце исполнять Твои постановления"],
 [113,"Твой закон люблю"],[114,"Ты моё потайное место и мой щит"],[116,"Подкрепи меня по Твоему слову"],[119,"Ты устраняешь, как окалину, всех порочных"],
 [125,"Я Твой слуга; дай мне разумение"],[126,"Пора Иегове действовать"],[127,"Люблю Твои заповеди больше золота"],[128,"Ненавижу всякий лживый путь"],
 [129,"Чудесны Твои свидетельства"],[130,"Открытие Твоих слов даёт свет"],[131,"Я жаждал Твоих заповедей"],[136,"Мои глаза проливают потоки воды"],
 [137,"Ты праведен, Иегова, и Твои суды правы"],[140,"Твоё слово очень чисто"],[141,"Я мал и презираем"],[142,"Твой закон — истина"],
 [145,"Я воззвал всем сердцем; ответь мне, Иегова"],[147,"Я опережал рассвет и восклицал"],[148,"Мои глаза опережали ночные стражи"],[151,"Ты близко, Иегова"],
 [153,"Посмотри на мою скорбь и избавь меня"],[156,"Велики Твои сострадания, Иегова"],[159,"Посмотри, как я возлюбил Твои уставы"],[160,"Итог Твоего слова — истина"],
 [161,"Моё сердце благоговеет перед Твоими словами"],[162,"Как нашедший большую добычу"],[164,"Семь раз в день я хвалю Тебя"],[165,"Великий мир любящим Твой закон"],
 [171,"Пусть мои губы изливают хвалу"],[172,"Пусть мой язык воспевает Твоё слово"],[175,"Пусть живёт моя душа"],[176,"Я заблудился, как потерянная овца"]];
const MEM_SETS=[
 {id:"x19",title:"Исход 19",sub:"у горы Синай",units:[0,1,2,3],pairs:[[19,4,"Носил вас на орлиных крыльях"],[19,6,"Царство священников и святое племя"],[19,9,"Я приду к тебе в густом облаке"],[19,16,"Громы, и молнии, и очень сильный трубный звук"],[19,18,"Дым поднимался, как дым печи"]]},
 {id:"x20",title:"Исход 20",sub:"Десять заповедей",units:[4,5,6,7,8],pairs:[[20,2,"Вывел тебя из Египетской земли, из дома рабства"],[20,3,"Пусть не будет у тебя других богов передо Мной"],[20,12,"Почитай твоего отца и твою мать"],[20,21,"Моисей приблизился к мраку, где был Бог"],[20,24,"Жертвенник из земли сделай Мне"]]}
].concat(HEB.map((h,s)=>({id:"p"+s,title:h,sub:"Пс. 119:"+(s*8+1)+"–"+(s*8+8),st:s,pairs:MEM_PS.filter(([v])=>Math.floor((v-1)/8)===s).map(([v,t])=>[119,v,t])})));
function memSetOpen(m,r){return m.st!=null?CONF_UNITS.filter(u=>u.st===m.st).every(u=>r.has(u.i)):m.units.every(i=>r.has(i))}
const TEN=["Пусть не будет у тебя других богов","Не делай себе идола","Не бери имя Иеговы напрасно","Помни субботний день","Почитай твоего отца и твою мать","Не убивай","Не прелюбодействуй","Не кради","Не свидетельствуй ложным свидетельством","Не желай того, что принадлежит ближнему"];
const TEN_UNITS=[4,5,6];

function confSt(){if(!state.conf||typeof state.conf!=="object")state.conf={};const c=state.conf;c.log=c.log||[];c.q=c.q||{};c.g=c.g||{};return c}
function confScore(s){const c=s&&s.conf;return c?((c.log||[]).length+Object.keys(c.q||{}).length+(c.joined?1:0)):0}
function confClosed(){try{return today()>CONF.end}catch(e){return true}} // function: вызывается из первого render() раньше, чем объявлен CONF
const confDaysLeft=()=>Math.max(0,dayNo(CONF.end)-dayNo(today())+1);
const confRead=()=>new Set(confSt().log.map(x=>x.u));
const confReadWhen=()=>{const m={};confSt().log.forEach(x=>{m[x.u]=x.d});return m};
const TAB_LIMIT=2,TAB_STARS=3;
const tabToday=()=>{const g=confSt().g.tab||{};return ((g.cnt||{})[today()])||0};
function confStars(){const c=confSt();return Object.values(c.q).filter(x=>x===1).length+Object.entries(c.g).reduce((s,[k,g])=>{if(!g)return s;
  if(k==="tab"){const cnt=g.cnt||{};return s+Object.values(cnt).reduce((a,n)=>a+Math.min(n,TAB_LIMIT)*TAB_STARS,0)+(g.days||[]).filter(d=>!(d in cnt)).length*2}
  return s+(g.days||[]).length*2},0)}
// делим части на n дней как можно ровнее по стихам; разрез внутри строфы псалма — лишь когда без этого никак
function confSplit(units,n){
  const L=units.length;n=Math.max(1,Math.min(n,L));if(!L)return [];
  const pre=[0];units.forEach(u=>pre.push(pre[pre.length-1]+u.w));const ideal=pre[L]/n;
  const cost=(i,j)=>{const s=pre[j]-pre[i],d=s-ideal;return d*d+(j<L&&units[j-1].st>=0&&units[j-1].st===units[j].st?6:0)};
  const D=[],P=[];for(let k=0;k<=n;k++){D.push(new Array(L+1).fill(Infinity));P.push(new Array(L+1).fill(0))}
  D[0][0]=0;
  for(let k=1;k<=n;k++)for(let j=k;j<=L-(n-k);j++)for(let i=k-1;i<j;i++){const v=D[k-1][i]+cost(i,j);if(v<D[k][j]){D[k][j]=v;P[k][j]=i}}
  const out=[];let j=L;for(let k=n;k>0;k--){const i=P[k][j];out.unshift(units.slice(i,j));j=i}return out;
}
// подписи отрывков: соседние части сливаются («Исх. 19:20–20:7», «Пс. 119:9–20»)
function confRefs(units){
  const runs=[];units.forEach(u=>{const r=runs[runs.length-1];
    if(r&&r.b===u.b&&r.lastI===u.i-1){r.zc=u.c;r.zv=u.z;r.lastI=u.i}else runs.push({b:u.b,ac:u.c,av:u.a,zc:u.c,zv:u.z,lastI:u.i})});
  return runs.map(r=>{const bk=BOOK[r.b],full=c=>bk.v[c-1];let ref;
    if(r.ac===r.zc)ref=r.av===1&&r.zv===full(r.ac)?String(r.ac):r.ac+":"+r.av+"–"+r.zv;
    else ref=r.av===1&&r.zv===full(r.zc)?r.ac+"–"+r.zc:r.ac+":"+r.av+"–"+r.zc+":"+r.zv;
    const x={book:r.b,ref};let note="";
    if(r.b==="Пс."){const s1=Math.floor((r.av-1)/8),s2=Math.floor((r.zv-1)/8);note=s1===s2?"строфа «"+HEB[s1]+"»":"строфы «"+HEB[s1]+"» – «"+HEB[s2]+"»"}
    else if(r.zc===19)note="у горы Синай";else if(r.ac===19)note="у горы Синай · заповеди";else if(r.av>=18)note="народ у горы · жертвенник";else note=r.zv>17?"Десять заповедей · жертвенник":"Десять заповедей";
    return {text:refStr(x),url:chapterUrl(x),note,verses:units.filter(u=>u.b===r.b).reduce((s,u)=>s+u.w,0)}});
}
// план: прошедшие дни — что прочитано в тот день; с сегодняшнего — остаток поровну на оставшиеся дни
function confPlan(){
  const c=confSt(),t=today(),when=confReadWhen(),days=[];
  if(c.joined){let d=c.joined<t?c.joined:t;while(d<t){const us=CONF_UNITS.filter(u=>when[u.i]===d);days.push({d,past:true,units:us});d=add(d,1)}}
  const left=CONF_UNITS.filter(u=>!(u.i in when)||when[u.i]>=t);
  const n=confDaysLeft();
  if(n&&left.length){const parts=confSplit(left,n);parts.forEach((us,k)=>days.push({d:add(t,k),now:k===0,units:us}))}
  return days;
}
function confToday(){const p=confPlan().find(x=>x.now);return p?p.units:[]}
function confMark(units,on){const c=confSt(),t=today();const ids=new Set(units.map(u=>u.i));
  c.log=c.log.filter(x=>!ids.has(x.u));if(on)units.forEach(u=>c.log.push({u:u.i,d:t}));save();renderMainFlame();try{confPublishRead()}catch(e){}}
function confUnlocked(){const r=confRead();return CONF_Q.filter(q=>r.has(q.u))}
function confNewQ(){const c=confSt();return confUnlocked().filter(q=>!(q.id in c.q)).length}
function confConfetti(){const box=el("div","confetti");const cols=["#2f8f6b","#ffc53d","#ff7a1a","#6b4fd8","#3fa7e0"];
  for(let i=0;i<60;i++){const p=el("i");p.style.left=Math.random()*100+"%";p.style.background=cols[i%cols.length];p.style.animationDelay=Math.random()*.6+"s";p.style.animationDuration=1.4+Math.random()*1.2+"s";box.append(p)}
  document.body.append(box);setTimeout(()=>box.remove(),3200)}
const mountSvg='<svg class="cmount" viewBox="0 0 58 50" aria-hidden="true"><path d="M2 48 L22 14 L30 26 L36 18 L56 48Z" fill="#2f8f6b"/><path d="M22 14 L27 22 L24 21 L20 24 L17 22Z" fill="#fff" opacity=".85"/><path d="M8 12c4-6 12-6 15-2 3-3 9-2 10 2" fill="none" stroke="#9aa3b5" stroke-width="3" stroke-linecap="round"/><path d="M29 30l2-6 2 6" stroke="#ffc53d" stroke-width="2" fill="none"/></svg>';

/* карточка на главной */
function confRenderCard(){
  const card=$("confCard");if(!card)return;const c=confSt();try{confTabDot()}catch(e){}
  if(confClosed()||!tracks().conf){card.hidden=true;return}
  card.hidden=false;card.textContent="";
  const hero=el("div","chero");hero.insertAdjacentHTML("afterbegin",mountSvg);
  const tt=el("div");tt.append(el("h2",null,CONF.name),el("div","csub",CONF.dates+" · прочитать до 28 октября"));hero.append(tt);
  const n=confDaysLeft(),cnt=el("div","ccount");cnt.append(el("b",null,String(n)),el("span",null,plural(n,"день","дня","дней")+" осталось"));hero.append(cnt);
  card.prepend(el("div","chtag","Челлендж «Божья гора» · временный"));card.append(hero);const ts=confTeamStrip();if(ts)card.append(ts);
  if(!c.joined){
    const per=Math.round(CONF_VERSES/Math.max(1,Math.min(n,CONF_UNITS.length)));
    card.append(el("p","cnote","Исход 19–20 и Псалом 119. Начните сегодня — это "+n+" "+plural(n,"день","дня","дней")+" примерно по "+per+" "+plural(per,"стиху","стиха","стихов")+". Чем позже присоединитесь, тем больше чтения в день: расписание подстраивается под вас."));
    const j=el("button","cbtn","Присоединиться");j.type="button";j.addEventListener("click",()=>{confJoin();openConf("read")});
    const row=el("div","crow");const more=el("button","btn","Подробнее");more.type="button";more.addEventListener("click",()=>openConf("read"));
    row.append(more);card.append(j,row);if(!tracks().spb){const lk=el("button","linkbtn chide","＋ Подключить основное расписание церкви");lk.type="button";lk.addEventListener("click",()=>{setTrack("spb",true);toast("Основное расписание подключено — переключайтесь вверху")});card.append(lk)}return;
  }
  const r=confRead(),pct=Math.round(CONF_UNITS.filter(u=>r.has(u.i)).reduce((s,u)=>s+u.w,0)/CONF_VERSES*100);
  const pr=el("div","cprog");pr.innerHTML="<span>Прочитано <b>"+pct+"%</b></span><span class='cstars'>⭐ "+confStars()+"</span>";
  const bar=el("div","cbar");const bi=el("i");bi.style.width=pct+"%";bar.append(bi);card.append(pr,bar);
  card.append(confTodayBlock());
  const row=el("div","crow");const nq=confNewQ();
  const qb=el("button","btn");qb.type="button";qb.append("Вопросы ");if(nq)qb.append(el("span","cnew",String(nq)));qb.addEventListener("click",()=>openConf("quiz"));
  const gb=el("button","btn","🎮 Игры");gb.type="button";gb.addEventListener("click",()=>openConf("games"));
  const sb=el("button","btn","Расписание");sb.type="button";sb.addEventListener("click",()=>openConf("read"));
  row.append(sb,qb,gb);card.append(row);
  if(!tracks().spb){const lk=el("button","linkbtn chide","＋ Подключить основное расписание церкви");lk.type="button";lk.addEventListener("click",()=>{setTrack("spb",true);toast("Основное расписание подключено — переключайтесь вверху")});card.append(lk)}
}
// серия конференции: дни подряд, когда что-то прочитано (сегодня ещё можно успеть)
function confStreak(){const ds=new Set(confSt().log.map(x=>x.d));let d=today();if(!ds.has(d))d=add(d,-1);let n=0;while(ds.has(d)){n++;d=add(d,-1)}return n}
function confFlame(cls){const f=document.createElementNS("http://www.w3.org/2000/svg","svg");f.setAttribute("viewBox","0 0 64 80");f.setAttribute("class",cls);f.innerHTML=FLAME;return f}
// «Чтение на сегодня» — как в основном Огоньке: сегодня | следующий, «Отменить», загорается огонёк
function confTodayBlock(){
  const r=confRead(),t=today(),groups=confPlan().filter(d=>!d.past).map(d=>d.units).filter(g=>g.length);
  const doneG=g=>g.every(u=>r.has(u.i));
  const todayLog=confSt().log.filter(x=>x.d===t);
  const g0=groups[0]||[],lit=g0.length?doneG(g0):todayLog.length>0;
  const nextG=groups.slice(1).find(g=>!doneG(g));
  const readTodayGroups=groups.filter((g,i)=>i>0&&doneG(g)&&g.every(u=>todayLog.some(x=>x.u===u.i))).length+(lit&&g0.length?1:0);
  const card=el("div","tcard confread"),head=el("div","thead");
  const fl=confFlame("flame"+(lit?"":" off"));fl.id="confFlame";
  const hb=el("div","tht");const sk=confStreak();hb.append(el("b",null,"Чтение на сегодня"),el("span",null,"· "+sk+" "+plural(sk,"день подряд","дня подряд","дней подряд")));
  if(readTodayGroups>0){const mm=el("div","minis");mm.id="confMinis";for(let i=0;i<Math.min(8,readTodayGroups);i++)mm.append(confFlame("flame mini"));hb.append(mm)}
  head.append(fl,hb);card.append(head);
  const link=(cls,label,g,sub)=>{const refs=confRefs(g),a=el("a",cls);a.href=refs[0].url;a.target="_blank";a.rel="noopener";a.append(el("span","label",label));
    refs.forEach(x=>a.append(el("span","name",x.text)));a.append(el("span","sub",sub||refs.map(x=>x.note).join(" · ")));return a};
  const cols=el("div","tcols"),left=el("div","tcol"),right=el("div","tcol");
  const qMsg=g=>{const k=CONF_Q.filter(q=>g.some(u=>u.i===q.u)).length;return k?"Открыто вопросов: "+k:"Отрывок отмечен"};
  const mark=(g,flameEl,lvl)=>{confMark(g,true);if(flameEl)flameEl.classList.remove("off");ignite(flameEl,lvl);toast(qMsg(g));if(confRead().size===CONF_UNITS.length){confConfetti();toast("Всё прочитано — вы готовы к конференции!")}setTimeout(confRenderCard,850)};
  if(g0.length){
    left.append(link("tlink",lit?"Прочитано сегодня":"Сегодня",g0));
    const btn=el("button","tbtn");btn.type="button";
    if(lit){btn.textContent="Прочитано ✓";btn.classList.add("done");btn.disabled=true}
    else{btn.textContent=readLabel();btn.classList.add("nudge");confirmTap(btn,"Нажмите ещё раз",()=>mark(g0,fl,1))}
    left.append(btn);
  }else{const d=el("div","tlink");d.append(el("span","label","Сегодня"),el("span","name","Всё прочитано"),el("span","sub","Загляните в вопросы и игры"));left.append(d)}
  if(lit&&todayLog.length){const u=el("button","linkbtn undolink","Отменить");u.type="button";u.addEventListener("click",()=>{
      const c=confSt(),last=c.log.filter(x=>x.d===t).pop(),g=groups.find(g=>g.some(x=>x.i===last.u))||[CONF_UNITS[last.u]];
      confMark(g,false);toast("Отметка отменена");confRenderCard()});left.append(u)}
  if(lit&&nextG){
    const box=el("div","nextbox");box.append(link("nextlink","Следующий",nextG));
    const b2=el("button","tbtn nextmark");b2.type="button";b2.innerHTML='<svg viewBox="0 0 64 80" aria-hidden="true">'+FLAME+'</svg>';b2.append(document.createTextNode(readLabel()));
    confirmTap(b2,"Нажмите ещё раз",()=>{const ms=document.querySelectorAll("#confMinis .mini");mark(nextG,ms[ms.length-1]||fl,1)});
    box.append(b2,el("span","frzhint","можно заранее"));right.append(box);
  }else if(!lit&&groups[1])right.append(link("nextlink later","Потом",groups[1]));
  else if(!nextG){const d=el("div","cdone");d.append(el("span",null,"🎉"),el("div",null,"Всё прочитано! Вы готовы к конференции."));right.append(d)}
  cols.append(left,right);card.append(cols);return card;
}
function confTabDot(){const nav=$("appTabs");if(!nav||appMode()==="conf")return;const b=nav.querySelectorAll(".apptab")[1];if(!b)return;const c=confSt(),t=today();
  const need=!c.joined||!c.log.some(x=>x.d===t)||(NET&&myTeams().some(x=>{const d=TEAMS[x.code];return d&&d.g&&d.g.status==="play"&&tCur(d.g)===NET.uid}))||TINV.length>0;
  const dot=b.querySelector(".atdot");if(need&&!dot)b.append(el("em","atdot"));if(!need&&dot)dot.remove()}
function confJoin(){state.planChosen=true;const c=confSt();const tt=tracks();if(!tt.conf){state.tracks=Object.assign(tt,{conf:true});try{localStorage.setItem("ogonek-app-mode","conf")}catch(e){}}if(!c.joined){c.joined=today();c.hide=false}save();try{applyAppMode()}catch(e){confRenderCard()}}

/* лист конференции: Чтение · Вопросы · Игры */
function openConf(tab,teamCode){if(window.VSloveReaderMode?.isClassic())return;
  const arch=confClosed();
  const modal=el("div","fmodal"),sheet=el("div","fsheet csheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label",CONF.name);
  const close=()=>{teamView=null;modal.remove();document.removeEventListener("keydown",esc);confRenderCard()};const esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  modal.append(sheet);document.body.append(modal);
  let cur=tab||"read";
  function draw(){
    sheet.textContent="";
    const h=el("div","fhead");h.insertAdjacentHTML("afterbegin",mountSvg);const ht=el("div");ht.style.minWidth="0";
    ht.append(el("h2",null,CONF.name),el("div","csub",CONF.dates));h.append(ht);
    const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);h.append(x);sheet.append(h);
    const info=el("div","cinfo");
    if(arch)info.append(el("span",null,"🗄 В архиве · закрыто 28 октября"));
    else{const n=confDaysLeft();info.append(el("span",null,"⏳ "+n+" "+plural(n,"день","дня","дней")+" до 28 октября"))}
    info.append(el("span",null,"📖 Исход 19–20 · Псалом 119"));const st=el("span","cstars","⭐ "+confStars());info.append(st);sheet.append(info);
    const tabs=el("div","ctabs");[["read","Чтение"],["quiz","Вопросы"],["games","Игры"]].forEach(([k,l])=>{const b=el("button","ctab"+(k===cur?" on":""),l);b.type="button";
      if(k==="quiz"&&!arch){const nq=confNewQ();if(nq){b.append(" ");b.append(el("span","cnew",String(nq)))}}
      b.addEventListener("click",()=>{cur=k;draw();sheet.scrollTop=0});tabs.append(b)});sheet.append(tabs);
    const body=el("div","gstage");sheet.append(body);
    if(cur==="read")drawRead(body);else if(cur==="quiz")drawQuiz(body);else drawGames(body);
  }
  function drawRead(body){
    const c=confSt(),r=confRead();
    if(arch){
      const k=CONF_UNITS.filter(u=>r.has(u.i)).reduce((s,u)=>s+u.w,0);
      const a=el("div","carch");a.innerHTML="Это расписание было открыто до <b>28 октября</b> — накануне конференции. "+(c.joined?"Вы прочитали <b>"+Math.round(k/CONF_VERSES*100)+"%</b> ("+k+" из "+CONF_VERSES+" стихов) и собрали <b>"+confStars()+" ⭐</b>.":"Вы к нему не присоединялись.");body.append(a);
      const days=el("div","cdays");CONF_UNITS.forEach(u=>{});
      confRefs(CONF_UNITS).forEach(x=>{});
      // в архиве — все части с отметками, без кнопок
      CONF_UNITS.reduce((g,u)=>{const key=u.b==="Пс."?"s"+u.st:"x"+u.i;const last=g[g.length-1];if(last&&last.key===key)last.us.push(u);else g.push({key,us:[u]});return g},[]).forEach(g=>{
        const row=el("div","cday"+(g.us.every(u=>r.has(u.i))?"":" past"));const ref=confRefs(g.us)[0];
        row.append(el("span","cd",g.us.every(u=>r.has(u.i))?"прочитано":"—"));const rs=el("div","crefs");const a2=el("a",null,ref.text);a2.href=ref.url;a2.target="_blank";a2.rel="noopener";rs.append(a2,el("em",null,ref.note));row.append(rs);
        const ck=el("button","cchk"+(g.us.every(u=>r.has(u.i))?" on":""),"✓");ck.disabled=true;row.append(ck);days.append(row)});
      body.append(days);return;
    }
    if(!c.joined){
      const n=confDaysLeft(),per=Math.round(CONF_VERSES/Math.max(1,Math.min(n,CONF_UNITS.length)));
      const j=el("div","cjoin");j.append(el("b",null,"Прочитаем вместе к конференции"),
        el("p","cnote","Исход 19 и 20 — Бог встречается с народом у горы Синай и даёт Десять заповедей. Псалом 119 — самая длинная глава Библии: 176 стихов о любви к слову Божьему, 22 строфы по буквам еврейского алфавита."),
        el("p","cnote","Если начать сегодня: "+n+" "+plural(n,"день","дня","дней")+" примерно по "+per+" "+plural(per,"стиху","стиха","стихов")+" в день. Расписание считается от дня, когда вы присоединились, и всегда заканчивается 28 октября."));
      const b=el("button","cbtn","Присоединиться");b.type="button";b.addEventListener("click",()=>{confJoin();draw()});j.append(b);body.append(j);return;
    }
    const days=confPlan(),t=today();
    body.append(el("p","cnote","Нажмите на отрывок, чтобы открыть его, и на кружок, чтобы отметить. Пропустили день — оставшееся снова поровну разложится на оставшиеся дни до 28 октября."));
    const list=el("div","cdays");
    days.forEach(day=>{
      if(day.past&&!day.units.length)return;
      const row=el("div","cday"+(day.now?" now":"")+(day.past?" past":""));
      const dl=parse(day.d).toLocaleDateString("ru-RU",{weekday:"short",day:"numeric",month:"short"});
      row.append(el("span","cd",day.now?"Сегодня\n"+dl:dl));row.lastChild.style.whiteSpace="pre-line";
      const rs=el("div","crefs");confRefs(day.units).forEach(x=>{const a=el("a",null,x.text);a.href=x.url;a.target="_blank";a.rel="noopener";rs.append(a,el("em",null,x.note+" · "+x.verses+" ст."))});row.append(rs);
      const on=day.units.every(u=>r.has(u.i));const ck=el("button","cchk"+(on?" on":""),"✓");ck.type="button";ck.setAttribute("aria-label",on?"Снять отметку":"Отметить прочитанным");
      if(day.past)ck.disabled=true;
      else ck.addEventListener("click",()=>{confMark(day.units,!on);if(!on){const k=CONF_Q.filter(q=>day.units.some(u=>u.i===q.u)).length;if(k)toast("Открыто вопросов: "+k);if(confRead().size===CONF_UNITS.length){confConfetti();toast("Всё прочитано — вы готовы к конференции!")}}draw()});
      row.append(ck);list.append(row);
    });
    body.append(list);
  }
  function drawQuiz(body){
    const c=confSt(),r=confRead(),open=confUnlocked(),todo=open.filter(q=>!(q.id in c.q));
    const right=Object.values(c.q).filter(x=>x===1).length,ans=Object.keys(c.q).length;
    body.append(el("p","cnote","Вопросы открываются, когда вы отмечаете отрывок прочитанным. За каждый верный ответ — ⭐. Отвечено: "+ans+" из "+CONF_Q.length+", верно: "+right+"."));
    if(!arch&&todo.length){
      const q=todo[0],box=el("div","cq qin");box.append(el("span","qref",q.at),el("div","qtext",q.q));
      const opts=el("div","qopts");const order=q.opts.map((t,i)=>({t,i})).sort(()=>Math.random()-.5);
      order.forEach(o=>{const b=el("button","qopt");b.type="button";b.append(el("span",null,o.t),el("span","qmark"));b.addEventListener("click",()=>{
        if(q.id in c.q)return;const ok=o.i===0;c.q[q.id]=ok?1:0;save();
        opts.querySelectorAll("button").forEach((x,k)=>{x.disabled=true;if(order[k].i===0)x.classList.add("right")});if(!ok)b.classList.add("wrong");
        box.classList.add(ok?"flash-ok":"shake");sheet.querySelectorAll(".cinfo .cstars").forEach(x=>x.textContent="⭐ "+confStars());const v=el("div","qverdict "+(ok?"ok":"no"),ok?"Верно! +1 ⭐":"Не совсем");box.append(v);
        const why=el("div","cwhy");const u=CONF_UNITS[q.u],a=el("a",null,"Посмотреть "+q.at);a.href=BIBLE+SLUG[u.b]+"/"+q.c+"/"+q.v;a.target="_blank";a.rel="noopener";why.append(a);box.append(why);
        const nx=el("button","cbtn",todo.length>1?"Следующий вопрос":"Готово");nx.type="button";nx.addEventListener("click",()=>{draw()});box.append(nx);
        if(ok&&todo.length===1&&ans+1===CONF_Q.length)confConfetti();
      });opts.append(b)});
      box.append(opts);body.append(box,el("div","cqmore","Ещё открыто: "+(todo.length-1)));
    }else if(!arch){
      const lk=el("div","cqlock");lk.append(el("span",null,"🔒"),el("span",null,r.size===CONF_UNITS.length?"Вы ответили на все вопросы! Попробуйте игры.":"Новые вопросы откроются, когда вы прочитаете следующий отрывок."));body.append(lk);
    }
    const done=CONF_Q.filter(q=>q.id in c.q);
    if(done.length){const l=el("div","cqlist");done.forEach(q=>{const d=el("div");d.append(el("i",c.q[q.id]?"ok":"no",c.q[q.id]?"✓":"✗"),el("span",null,q.at+" — "+q.q+" "),el("b",null,q.opts[0]));l.append(d)});
      const det=el("details","pacetable");det.append(el("summary",null,"Мои ответы ("+done.length+")"),l);body.append(det)}
    if(arch&&!done.length)body.append(el("div","carch","Расписание закрыто. Вопросы были доступны до 28 октября."));
  }
  function drawGames(body){
    const r=confRead(),c=confSt();
    if(arch){body.append(el("div","carch","Игры были доступны до 28 октября. "+(Object.keys(c.g).length?"Ваши результаты: "+Object.entries(c.g).map(([k,g])=>({tab:"«Скрижали»",mem:"«Найди пару»",team:"«Восхождение на Синай»"}[k]||k)+" — побед: "+(g.w||0)).join(", ")+".":"")));return}
    const tabOpen=TEN_UNITS.every(i=>r.has(i)),memOpen=MEM_SETS.some(m=>memSetOpen(m,r));
    body.append(el("p","cnote","За первую победу в каждой игре за день — +2 ⭐. «Скрижали» и «Найди пару» открываются по мере чтения."));
    onlineSection(body);
    const g=el("div","cgames");
    const mk=(icon,name,desc,on,go)=>{const b=el("button","cgame");b.type="button";b.disabled=!on;b.append(el("span","gi",icon),el("b",null,name),el("span",null,desc));if(on)b.addEventListener("click",go);return b};
    const tg=c.g.tab||{},mg=c.g.mem||{};
    const tl=TAB_LIMIT-tabToday();
    g.append(mk("🪨","Скрижали",!tabOpen?"Откроется после Исх. 20:1–17":tl>0?"Соберите Десять заповедей по порядку · +"+TAB_STARS+" ⭐ за сборку, сегодня осталось "+tl+(tg.best?" · рекорд "+tg.best+" с":""):"Сегодня скрижали собраны дважды — завтра снова можно",tabOpen&&tl>0,()=>gameTablets(body)),
      mk("🕊️","Найди пару",memOpen?"Стих ↔ о чём он: по строфам Псалма 119 и по Исходу"+(mg.best?" · рекорд "+mg.best+" ходов":""):"Откроется, когда прочитаете первую строфу или главу",memOpen,()=>gameMemory(body)));
    body.append(g);
  }
  function award(key,val,better){const c=confSt(),g=c.g[key]=c.g[key]||{w:0,days:[]};g.w++;const first=!g.days.includes(today());if(first)g.days.push(today());
    const rec=!g.best||better(val,g.best);if(rec)g.best=val;save();return {first,rec}}
  function winBox(body,emoji,title,sub,again){const w=el("div","gwin");w.append(el("span","gw",emoji),el("b",null,title),el("span","cnote",sub));
    const row=el("div","crow");const a=el("button","btn",again?"Ещё раз":"Завтра снова");a.type="button";if(again)a.addEventListener("click",again);else a.disabled=true;const bk=el("button","btn","К играм");bk.type="button";bk.addEventListener("click",()=>{cur="games";draw()});row.append(a,bk);w.append(row);body.append(w);confConfetti()}
  /* онлайн-раздел во вкладке «Игры»: приглашения, мои команды, создать / войти по коду */
  function onlineSection(body){
    const sec=el("div","tonline");sec.append(el("div","tsech"));sec.lastChild.innerHTML="<span>⛰️</span><div><b>Восхождение на Синай</b><i>Вместе с 1–2 друзьями, каждый со своего телефона. Общая цель — 12 ступеней к вершине, итог общий.</i></div>";
    if(!NET){
      const login=$("loginTop"),can=login&&!login.hidden;
      sec.append(el("p","cnote",can?"Войдите, чтобы пригласить друга и восходить вместе.":"Восхождение с друзьями работает в приложении «В Слове» после входа через Google."));
      if(can){const b=el("button","cbtn","Войти и пригласить друга");b.type="button";b.addEventListener("click",()=>{close();login.click()});sec.append(b)}
      body.append(sec);return;
    }
    TINV.forEach(i=>{const row=el("div","tinv");row.append(el("span",null,"✉️ "+i.name.split(" ")[0]+" зовёт вас в команду «"+i.tname+"»"));
      const y=el("button","btn","Принять");y.type="button";y.addEventListener("click",async()=>{y.disabled=true;if(await confJoinTeam(i.team))openTeam(i.team);else y.disabled=false});
      const n=el("button","linkbtn","Отклонить");n.type="button";n.addEventListener("click",()=>{NET.dropInvite(i.team);TINV=TINV.filter(x=>x!==i);draw()});
      const r2=el("div","crow");r2.append(y,n);row.append(r2);sec.append(row)});
    const L=myTeams();
    L.forEach(t=>{const d=TEAMS[t.code];const b=el("button","tcard2");b.type="button";
      const av=el("span","tavs");((d&&d.members)||[]).forEach(u=>{const a=el("i",null,tName(d,u).charAt(0).toUpperCase());a.style.background=tColor(d,u);if(((d.read||{})[u]||{}).d===today())a.classList.add("lit");av.append(a)});
      const tx=el("span","ttx");tx.append(el("b",null,(d&&d.name)||t.name));
      const g=(d&&d.g)||{};let st="загрузка…";if(d){st=g.status==="play"?(tCur(g)===NET.uid?"ваш ход!":"ходит "+tName(d,tCur(g))+" · ступень "+g.steps+"/"+T_GOAL):(d.members||[]).length<2?"ждём друзей · код "+t.code:"можно начинать восхождение"}
      tx.append(el("span",null,st));b.append(av,tx);if(g.status==="play"&&tCur(g)===NET.uid)b.append(el("span","cnew","!"));
      b.addEventListener("click",()=>openTeam(t.code));sec.append(b)});
    const nb=el("button","cbtn",L.length?"＋ Новое восхождение с другом":"Пригласить друга");nb.type="button";
    nb.addEventListener("click",async()=>{nb.disabled=true;const code=await confCreateTeam("");nb.disabled=false;if(code)openTeam(code)});
    const row=el("details","tjoin");row.append(el("summary",null,"Есть код от друга?"));
    const ci=el("input");ci.placeholder="Например, K7M2QX";ci.maxLength=8;ci.autocapitalize="characters";ci.spellcheck=false;
    const jb=el("button","btn","Присоединиться");jb.type="button";jb.addEventListener("click",async()=>{jb.disabled=true;if(await confJoinTeam(ci.value))openTeam(ci.value.toUpperCase().replace(/[^A-Z0-9]/g,""));jb.disabled=false});
    const r2=el("div","tjrow");r2.append(ci,jb);row.append(r2);
    if(L.length<3)sec.append(nb);
    sec.append(row);body.append(sec);
  }
  function stopTeamView(){teamView=null}
  function openTeam(code){
    cur="games";const box=el("div","gstage");
    teamView={code,redraw:()=>{if(teamView&&teamView.code===code&&box.isConnected){const y=sheet.scrollTop;box.textContent="";teamScreen(box,code);sheet.scrollTop=y}}};
    sheet.querySelectorAll(".ctab").forEach(t=>t.classList.toggle("on",t.textContent.startsWith("Игры")));
    const old=sheet.querySelector(".gstage");old.replaceWith(box);teamSub(code);teamScreen(box,code);
  }
  function teamScreen(body,code){
    const d=TEAMS[code],me=NET&&NET.uid;
    const back=el("button","linkbtn chide","← К играм");back.type="button";back.addEventListener("click",()=>{stopTeamView();cur="games";draw()});
    if(!NET){body.append(el("p","cnote","Войдите, чтобы играть онлайн."),back);return}
    if(!d){body.append(el("p","cnote",TEAMS[code]===null?"Команда не найдена или вы из неё вышли.":"Загружаем команду…"),back);return}
    const g=d.g||{},mem=d.members||[];
    // шапка команды
    const hd=el("div","thead2");hd.append(el("b",null,"«"+d.name+"»"));const cd=el("button","tcode","Код "+code+" · скопировать приглашение");cd.type="button";
    cd.addEventListener("click",()=>{const url=location.origin+location.pathname.replace(/[^/]*$/,"")+"sinai.html?team="+code,txt="Играем вместе в «Восхождение на Синай» к конференции! Команда «"+d.name+"», код "+code+": "+url;
      if(navigator.share){navigator.share({text:txt}).catch(()=>{})}else{try{navigator.clipboard.writeText(txt);toast("Приглашение скопировано")}catch(e){toast("Код команды: "+code)}}});
    hd.append(cd);body.append(hd);
    // участники и их чтение сегодня — общий огонёк команды
    const ms=el("div","tmembers");let lit=0;
    mem.forEach(u=>{const r=(d.read||{})[u]||{},on=r.d===today();if(on)lit++;const m=el("div","tmem"+(on?" lit":""));m.style.setProperty("--pc",tColor(d,u));
      const fl=confFlame("flame"+(on?"":" off"));m.append(fl,el("b",null,tName(d,u)+(u===me?" (вы)":"")),el("span",null,(r.pct||0)+"% · "+(r.st||0)+" "+plural(r.st||0,"день","дня","дней")));ms.append(m)});
    body.append(ms);
    const fire=el("div","tfire"+(lit===mem.length&&mem.length>1?" on":""));fire.textContent=lit===mem.length&&mem.length>1?"🔥 Сегодня прочитала вся команда — общее пламя горит!":"Общее пламя загорится, когда прочитают все: сегодня "+lit+" из "+mem.length;body.append(fire);
    // позвать друзей
    if(mem.length<3){const fr=NET.friends().filter(f=>!mem.includes(f.uid));const inv=el("details","pacetable tinvite");inv.open=mem.length<2;
      inv.append(el("summary",null,mem.length<2?"Пригласить друга":"Пригласить ещё одного друга"));
      if(!fr.length)inv.append(el("p","cnote","Пока некого позвать из друзей из «В Слове». Отправьте другу приглашение — кнопка «Код … · скопировать приглашение» выше."));
      fr.forEach(f=>{const r=el("div","tfr");r.append(el("span",null,f.name));const b=el("button","btn","Позвать");b.type="button";
        b.addEventListener("click",()=>{b.disabled=true;NET.invite(f.uid,code,d.name).then(()=>{b.textContent="Позвали ✓";teamPost(code,"✉️ "+myText("Позвал в команду","Позвала в команду","Приглашение отправлено")+" · "+f.name.split(" ")[0],1)}).catch(e=>{console.warn(e);b.disabled=false;toast("Не получилось позвать")})});r.append(b);inv.append(r)});
      body.append(inv)}
    // игра
    const game=el("div","tgame");body.append(game);
    if(g.status!=="play")lobby(game,d,code);else playOnline(game,d,code);
    // лента команды: ободрения и события
    const fd=el("div","tfeed");fd.append(el("div","label","Лента команды"));
    const qb=el("div","tquick");T_CHEERS.forEach(t=>{const b=el("button","tile",t);b.type="button";b.addEventListener("click",()=>{b.disabled=true;teamPost(code,t).then(()=>toast("Отправлено команде"))});qb.append(b)});fd.append(qb);
    (d.feed||[]).slice(-12).reverse().forEach(f=>{const r=el("div","tfi"+(f.sys?" sys":""));r.style.setProperty("--pc",tColor(d,f.u));r.append(el("b",null,f.n),el("span",null,f.t),el("i",null,tAgo(f.at)));fd.append(r)});
    body.append(fd);
    const lv=el("button","linkbtn chide","Выйти из команды");lv.type="button";lv.addEventListener("click",()=>{if(lv.dataset.armed){NET.act(code,x=>({members:(x.members||[]).filter(u=>u!==me),
      feed:(x.feed||[]).concat([{u:me,n:NET.name().split(" ")[0],t:"👋 "+myText("Вышел из команды","Вышла из команды","Выход из команды"),at:Date.now(),sys:1}]).slice(-30)})).then(()=>{confTeamDrop(code);stopTeamView();cur="games";draw()}).catch(e=>{console.warn(e);toast("Не получилось выйти")});return}
      lv.dataset.armed="1";lv.textContent="Точно выйти? Нажмите ещё раз"});
    body.append(back,lv);
  }
  function tAgo(at){if(!at)return "";const m=Math.round((Date.now()-at)/60000);if(m<1)return "сейчас";if(m<60)return m+" мин";const h=Math.round(m/60);if(h<24)return h+" ч";const dd=Math.round(h/24);return dd+" "+plural(dd,"день","дня","дней")}
  function tHud(d,g){
    const h=el("div","thud");const ord=g.order||[];
    h.innerHTML='<svg viewBox="0 0 320 120" class="tmount" aria-hidden="true"><path d="M8 116 L160 10 L312 116Z" fill="color-mix(in srgb,#2f8f6b 75%,var(--surface))"/><path d="M160 10 L182 26 L170 24 L160 32 L150 24 L138 26Z" fill="#fff" opacity=".85"/>'+
      Array.from({length:T_GOAL+1},(_,i)=>{const x=20+i*(140/T_GOAL),y=112-i*(98/T_GOAL);return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(i===T_GOAL?6:3.5)+'" fill="'+(i<=g.steps?"#ffc53d":"rgba(255,255,255,.55)")+'"/>'}).join("")+
      ord.map((u,i)=>{const s=Math.min(g.steps||0,T_GOAL),x=20+s*(140/T_GOAL)-8+i*8,y=112-s*(98/T_GOAL)-12;return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="6.5" fill="'+tColor(d,u)+'" stroke="#fff" stroke-width="2"/><text x="'+x.toFixed(1)+'" y="'+(y+3.5).toFixed(1)+'" text-anchor="middle" font-size="8" font-weight="800" fill="#fff">'+tName(d,u).charAt(0).toUpperCase().replace(/[<&]/g,"")+'</text>'}).join("")+'</svg>';
    const st=el("div","tstat");st.innerHTML="<span>Ступени <b>"+Math.min(g.steps||0,T_GOAL)+"/"+T_GOAL+"</b></span><span>"+("🪔".repeat(Math.max(0,g.lamps))||"—")+"<i>"+"·".repeat(3-Math.max(0,g.lamps))+"</i></span><span>Подсказки <b>"+g.hints+"</b></span>";h.append(st);return h}
  function lobby(game,d,code){
    const mem=d.members||[],g=d.g||{};
    if(g.status==="done"){const top=g.steps>=T_GOAL;game.append(tHud(d,g));const w=el("div","gwin");w.append(el("span","gw",top?"⛰️":"☁️"),el("b",null,top?"Команда на вершине!":"Облако закрыло путь"),
      el("span","cnote","Общий итог: "+Math.min(g.steps,T_GOAL)+" из "+T_GOAL+" ступеней · 🪔 "+Math.max(0,g.lamps)+" из 3"),el("span","tteam",(g.order||[]).map(u=>tName(d,u)).join(" · ")));game.append(w)}
    else game.append(el("div","tintro2","⛰️ Восхождение на Синай: вместе поднимитесь на 12 ступеней. Ход переходит по кругу — каждый отвечает со своего телефона. Общие 3 светильника и 2 подсказки. В свой ход можно попросить совета у команды."));
    if(mem.length<2){game.append(el("p","cnote","Пригласите друга — как только он примет приглашение, можно начинать восхождение."));return}
    const b=el("button","cbtn",g.status==="done"?"Новое восхождение":"Начать восхождение");b.type="button";
    b.addEventListener("click",()=>{b.disabled=true;NET.act(code,x=>{if((x.g||{}).status==="play")return null;const ord=sshuf(x.members,Math.random);
      return {g:{status:"play",seed:Math.floor(Math.random()*1e9),order:ord,turn:0,round:0,steps:0,lamps:3,hints:2,k:0,picked:[],removed:[],asked:{},sug:{},ans:null,done:false,t0:Date.now()},
        feed:(x.feed||[]).concat([{u:NET.uid,n:NET.name().split(" ")[0],t:"⛰️ Начинаем восхождение! Первый ход — "+tName(x,ord[0]),at:Date.now(),sys:1}]).slice(-30)}}).catch(e=>{console.warn(e);toast("Не получилось начать");b.disabled=false})});
    game.append(b);
    if(d.hist&&d.hist.length){const h=el("details","pacetable");h.append(el("summary",null,"Прошлые восхождения ("+d.hist.length+")"));const l=el("div","cqlist");
      d.hist.slice().reverse().forEach(x=>{const r=el("div");r.append(el("i",x.top?"ok":"no",x.top?"⛰":"☁"),el("span",null,x.names+" — "+x.steps+" из "+T_GOAL+", 🪔 "+x.lamps));l.append(r)});h.append(l);game.append(h)}
  }
  // действие в свой ход: транзакция проверяет, что раунд и ход не изменились
  function tAct(code,g0,fn,turnOnly){return NET.act(code,x=>{const g=JSON.parse(JSON.stringify(x.g||{}));if(g.status!=="play"||g.round!==g0.round)return null;if(turnOnly!==false&&tCur(g)!==NET.uid)return null;const ev=fn(g,x);if(ev===false)return null;
      const patch={g};const feed=(x.feed||[]).slice();if(ev)feed.push({u:NET.uid,n:NET.name().split(" ")[0],t:ev,at:Date.now(),sys:1});
      if(g.done&&(g.steps>=T_GOAL||g.lamps<=0)){g.status="done";const top=g.steps>=T_GOAL;feed.push({u:NET.uid,n:"Команда",t:top?"🎉 Мы на вершине! "+T_GOAL+" ступеней, 🪔 "+g.lamps:"☁️ Облако закрыло путь на ступени "+g.steps+". Попробуем ещё!",at:Date.now()+1,sys:1});
        patch.hist=(x.hist||[]).concat([{names:g.order.map(u=>tName(x,u)).join(", "),steps:Math.min(g.steps,T_GOAL),lamps:Math.max(0,g.lamps),top,d:today()}]).slice(-10)}
      patch.feed=feed.slice(-30);return patch}).catch(e=>{console.warn(e);toast("Не удалось сохранить ход. Проверьте интернет.")})}
  function nextRound(code,g0){return tAct(code,g0,g=>{if(!g.done)return false;g.round++;g.k=0;g.picked=[];g.removed=[];g.sug={};g.ans=null;g.done=false;return ""},false)}
  function playOnline(game,d,code){
    const g=d.g,R=teamRound(g,g.round),cu=tCur(g),mine=cu===NET.uid,me=NET.uid;
    game.append(tHud(d,g));
    const tw=el("div","tturn");tw.style.setProperty("--pc",tColor(d,cu));tw.innerHTML="<b>"+(mine?"Ваш ход!":tName(d,cu).replace(/[<&]/g,""))+"</b><span>"+(mine?"":"ходит сейчас")+"</span>";game.append(tw);
    if(!mine&&!g.done){const nb=el("button","btn tnudge","💪 Подбодрить "+tName(d,cu));nb.type="button";nb.addEventListener("click",()=>{nb.disabled=true;teamPost(code,"💪 "+tName(d,cu)+", твой ход — мы ждём!").then(()=>toast("Отправлено"))});tw.append(nb)}
    const nextBtn=()=>{const nx=el("button","cbtn",(g.steps>=T_GOAL||g.lamps<=0)?"Итог":"Дальше");nx.type="button";nx.addEventListener("click",()=>{nx.disabled=true;nextRound(code,g)});return nx};
    if(R.kind==="q"){
      const q=R.q,box=el("div","cq");box.append(el("span","qref",q.at),el("div","qtext",q.q));const opts=el("div","qopts");
      R.order.forEach(i=>{const b=el("button","qopt");b.type="button";const lab=el("span",null,q.opts[i]);b.append(lab,el("span","qmark"));
        const sugs=Object.entries(g.sug||{}).filter(([u,v])=>v===i&&u!==cu).map(([u])=>tName(d,u));if(sugs.length&&!g.ans)lab.append(el("small","tsug"," · советует "+sugs.join(", ")));
        if((g.removed||[]).includes(i)){b.disabled=true;b.style.opacity=".35"}
        if(g.ans){b.disabled=true;if(i===0)b.classList.add("right");if(g.ans.i===i&&!g.ans.ok)b.classList.add("wrong")}
        else if(mine)b.addEventListener("click",()=>{opts.querySelectorAll("button").forEach(x=>x.disabled=true);tAct(code,g,gg=>{const ok=i===0;gg.ans={i,ok};gg.done=true;if(ok)gg.steps++;else gg.lamps--;gg.turn++;
          return (ok?"✅ "+myText("Ответил верно","Ответила верно","Верный ответ")+": +1 ступень":"❌ "+myText("Ошибся","Ошиблась","Ошибка")+": светильник погас")+" — «"+q.q.slice(0,50)+(q.q.length>50?"…":"")+"»"})});
        else if(g.asked&&g.asked[cu]){b.addEventListener("click",()=>{tAct(code,g,gg=>{gg.sug=gg.sug||{};gg.sug[me]=i;return ""},false).then(()=>toast("Совет отправлен"))})}
        else b.disabled=true;
        opts.append(b)});
      box.append(opts);game.append(box);
      if(g.ans){box.append(el("div","qverdict "+(g.ans.ok?"ok":"no"),g.ans.ok?"Верно! +1 ступень":"Светильник погас"));game.append(nextBtn())}
      else if(mine){const tools=el("div","ttools");
        const hb=el("button","btn","🪔 Подсказка ("+g.hints+")");hb.type="button";hb.disabled=!g.hints;hb.addEventListener("click",()=>{hb.disabled=true;tAct(code,g,gg=>{if(!gg.hints)return false;const w=R.order.find(i=>i!==0&&!(gg.removed||[]).includes(i));if(w==null)return false;gg.removed=(gg.removed||[]).concat([w]);gg.hints--;return "🪔 "+myText("Взял подсказку","Взяла подсказку","Использована подсказка")})});
        const ab=el("button","btn",g.asked&&g.asked[me]?"🙋 Ждём советов команды":"🙋 Спросить команду");ab.type="button";ab.disabled=!!(g.asked&&g.asked[me]);
        ab.addEventListener("click",()=>{ab.disabled=true;tAct(code,g,gg=>{gg.asked=gg.asked||{};if(gg.asked[me])return false;gg.asked[me]=true;return "🙋 просит совета: нажмите ответ, который считаете верным"})});
        tools.append(hb,ab);game.append(tools)}
      else if(g.asked&&g.asked[cu])game.append(el("p","cnote","🙋 "+tName(d,cu)+" просит совета — нажмите ответ, который считаете верным."));
      else game.append(el("p","cnote","Вопрос видят все. Отвечает "+tName(d,cu)+"."));
    }else if(R.kind==="order"){
      game.append(el("div","ttask","🤝 Командное задание · +2 ступени"),el("div","qtext",R.t),el("p","cnote","Каждый в свой ход ставит следующий пункт. Ошибка гасит светильник."));
      const ol=el("ol","tplaced");R.items.slice(0,g.k).forEach(t=>ol.append(el("li",null,t)));game.append(ol);
      if(g.done){game.append(el("div","gwin"));game.lastChild.append(el("span","gw","🤝"),el("b",null,g.k>=R.items.length?"Вместе справились! +2 ступени":"Светильники погасли"));game.append(nextBtn())}
      else{const pool=el("div","tiles");R.show.filter(x=>x.i>=g.k).forEach(x=>{const b=el("button","tile",x.t);b.type="button";b.disabled=!mine;
          if(mine)b.addEventListener("click",()=>{pool.querySelectorAll("button").forEach(z=>z.disabled=true);tAct(code,g,gg=>{if(x.i===gg.k){gg.k++;gg.turn++;if(gg.k>=R.items.length){gg.steps+=2;gg.done=true;return "🤝 "+myText("Поставил последний пункт","Поставила последний пункт","Последний пункт на месте")+": +2 ступени"}return "✔️ "+myText("Поставил пункт № ","Поставила пункт № ","На месте пункт № ")+gg.k}
            gg.lamps--;if(gg.lamps<=0)gg.done=true;return "❌ "+myText("Ошибся в порядке","Ошиблась в порядке","Ошибка в порядке")+": светильник погас"})});pool.append(b)});game.append(pool);
        game.append(el("p","cnote",mine?"Выберите пункт № "+(g.k+1):"Сейчас выбирает "+tName(d,cu)+" — пункт № "+(g.k+1)))}
    }else{
      const found=(g.picked||[]).filter(i=>R.cells[i].ok).length;
      game.append(el("div","ttask","🤝 Командное задание · +2 ступени"),el("div","qtext","Каким Псалом 119 называет слово Божье и что оно делает?"),el("p","cnote","Найдите все "+R.need+" верных ответов, по одному в свой ход. Неверный гасит светильник. Найдено: "+found+" из "+R.need));
      const grid=el("div","twords");R.cells.forEach((c,i)=>{const b=el("button","tile",c.t);b.type="button";const was=(g.picked||[]).includes(i);if(was)b.classList.add(c.ok?"tok":"tno");b.disabled=!mine||was||g.done;
        if(mine&&!was&&!g.done)b.addEventListener("click",()=>{grid.querySelectorAll("button").forEach(z=>z.disabled=true);tAct(code,g,gg=>{if((gg.picked||[]).includes(i))return false;gg.picked=(gg.picked||[]).concat([i]);gg.turn++;
          if(c.ok){const f=gg.picked.filter(j=>R.cells[j].ok).length;if(f>=R.need){gg.steps+=2;gg.done=true;return "🪔 "+myText("Нашёл последний ответ","Нашла последний ответ","Последний ответ найден")+": +2 ступени"}return "✔️ «"+c.t+"» — верно"}
          gg.lamps--;if(gg.lamps<=0)gg.done=true;return "❌ «"+c.t+"» — так Псалом не говорит"})});grid.append(b)});
      game.append(grid);if(g.done)game.append(nextBtn());else if(!mine)game.append(el("p","cnote","Сейчас выбирает "+tName(d,cu)+"."));
    }
  }
  function gameTablets(body){
    if(tabToday()>=TAB_LIMIT){cur="games";draw();toast("Сегодня скрижали уже собраны дважды — приходите завтра");return}
    body.textContent="";const t0=Date.now();let next=0,miss=0;
    const head=el("div","ghead");const hl=el("span",null,"Найдите заповедь № 1");const hm=el("span");hm.innerHTML="Ошибок: <b>0</b>";head.append(hl,hm);
    const tabs=el("div","tablets"),slots=[];[0,1].forEach(s=>{const tb=el("div","tablet");for(let i=s*5;i<s*5+5;i++){const sl=el("div","tslot");sl.append(el("i",null,String(i+1)));slots.push(sl);tb.append(sl)}tabs.append(tb)});
    const tiles=el("div","tiles");TEN.map((t,i)=>({t,i})).sort(()=>Math.random()-.5).forEach(o=>{const b=el("button","tile",o.t);b.type="button";b.addEventListener("click",()=>{
      if(b.dataset.busy)return;
      if(o.i===next){const sl=slots[next];next++;b.dataset.busy="1";b.classList.add("good");setTimeout(()=>{sl.append(o.t);sl.classList.add("fill");b.remove()},420);
        if(next===10)setTimeout(()=>{const sec=Math.round((Date.now()-t0)/1000);const a=award("tab",sec,(v,b2)=>v<b2);const cc=confSt().g.tab;cc.cnt=cc.cnt||{};Object.keys(cc.cnt).forEach(k=>{if(k<add(today(),-60))delete cc.cnt[k]});
          const n=(cc.cnt[today()]||0)+1;cc.cnt[today()]=n;save();tiles.remove();head.remove();const left=TAB_LIMIT-n;
          winBox(body,miss?"🪨":"🏆",miss?"Скрижали готовы!":"Без единой ошибки!",sec+" с, ошибок: "+miss+(a.rec?" · новый рекорд!":"")+(n<=TAB_LIMIT?" · +"+TAB_STARS+" ⭐":"")+(left>0?" · сегодня можно ещё "+left+" раз":" · следующая сборка — завтра"),left>0?()=>gameTablets(body):null);
          sheet.querySelectorAll(".cinfo .cstars").forEach(x=>x.textContent="⭐ "+confStars())},480);
        else hl.textContent="Найдите заповедь № "+(next+1);
      }else{miss++;hm.innerHTML="Ошибок: <b>"+miss+"</b>";b.classList.remove("bad");void b.offsetWidth;b.classList.add("bad");clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove("bad"),800)}
    });tiles.append(b)});
    const back=el("button","linkbtn chide","← К играм");back.type="button";back.addEventListener("click",()=>{cur="games";draw()});
    body.append(head,tabs,tiles,back);
  }
  function gameMemory(body){
    body.textContent="";const r=confRead(),c=confSt(),done=new Set(((c.g.mem||{}).sets)||[]);
    body.append(el("div","ghead"));body.lastChild.append(el("span",null,"Выберите отрывок: в каждом — пары «стих ↔ о чём он»"));
    const grid=el("div","msets");
    MEM_SETS.forEach(m=>{const on=memSetOpen(m,r),b=el("button","mset"+(done.has(m.id)?" done":""));b.type="button";b.disabled=!on;
      b.append(el("b",null,(done.has(m.id)?"✓ ":on?"":"🔒 ")+m.title),el("span",null,m.sub));if(on)b.addEventListener("click",()=>memRound(body,m));grid.append(b)});
    body.append(grid,el("p","cnote","Строфа откроется, когда вы прочитаете её. В Псалме 119 — 22 строфы по 8 стихов, каждая названа буквой еврейского алфавита."));
    const back=el("button","linkbtn chide","← К играм");back.type="button";back.addEventListener("click",()=>{cur="games";draw()});body.append(back);
  }
  function memRound(body,m){
    body.textContent="";const set=m.pairs.slice().sort(()=>Math.random()-.5).slice(0,4);let moves=0,got=0,openC=[],lock=false;
    const refOf=p=>(p[0]===119?"Пс. 119:":"Исх. "+p[0]+":")+p[1],urlOf=p=>BIBLE+(p[0]===119?"psa/119/":"exo/"+p[0]+"/")+p[1];
    const back=el("button","linkbtn chide","← Другой отрывок");back.type="button";back.addEventListener("click",()=>gameMemory(body));
    const head=el("div","ghead");const hl=el("span",null,m.title+" · "+m.sub);const hm=el("span");hm.innerHTML="Ходов: <b>0</b>";head.append(hl,hm);
    const grid=el("div","mem two"),found=el("div","mfound");
    set.flatMap((p,k)=>[{k,ref:true,p},{k,ref:false,p}]).sort(()=>Math.random()-.5).forEach(o=>{
      const b=el("button","mcard");b.type="button";b.setAttribute("aria-label","Карточка");const mi=el("span","mi");const f=el("span","mf","📜");
      const bk=el("span","mb"+(o.ref?" mref":""));if(o.ref){bk.append(el("b",null,refOf(o.p)))}else bk.textContent=o.p[2];
      mi.append(f,bk);b.append(mi);
      b.addEventListener("click",()=>{if(lock||b.classList.contains("open")||b.classList.contains("got"))return;b.classList.add("open");openC.push({b,o});
        if(openC.length===2){moves++;hm.innerHTML="Ходов: <b>"+moves+"</b>";const [x,y]=openC;openC=[];
          if(x.o.k===y.o.k&&x.o.ref!==y.o.ref){x.b.classList.add("got");y.b.classList.add("got");got++;
            const a=el("a","mfi");a.href=urlOf(x.o.p);a.target="_blank";a.rel="noopener";a.append(el("b",null,refOf(x.o.p)),el("span",null,x.o.p[2]),el("i",null,"Читать ›"));found.append(a);
            if(got===set.length){const cc=confSt(),g=cc.g.mem=cc.g.mem||{w:0,days:[]};g.sets=[...new Set((g.sets||[]).concat([m.id]))];
              const aw=award("mem",moves,(v,b2)=>v<b2);setTimeout(()=>{grid.remove();lab.remove();back.remove();winBox(body,"🕊️","Все пары найдены!","Ходов: "+moves+(aw.rec?" · новый рекорд!":"")+(aw.first?" · +2 ⭐":""),()=>memRound(body,m));body.append(found);
                const more=el("button","linkbtn chide","Выбрать другой отрывок");more.type="button";more.addEventListener("click",()=>gameMemory(body));body.append(more)},500)}}
          else{lock=true;setTimeout(()=>{x.b.classList.remove("open");y.b.classList.remove("open");lock=false},1100)}}});
      grid.append(b)});
    const lab=el("div","label","Найденные пары");body.append(head,grid,lab,found,back);
  }
  draw();
  if(teamCode&&NET)openTeam(teamCode);
}
// пункт в списке расписаний: до 28 октября — «Конференция», потом — «Архив»
function confPlanItems(closePlans){return [];
  const c=confSt(),arch=confClosed(),b=el("button","pitem confitem");b.type="button";
  const ic=el("span","cicon",arch?"🗄":"⛰️");const t=el("div","ptxt");
  const r=confRead(),pct=Math.round(CONF_UNITS.filter(u=>r.has(u.i)).reduce((s,u)=>s+u.w,0)/CONF_VERSES*100);
  t.append(el("b",null,CONF.name+" 2026"),el("span",null,arch?"Закрыто 28 октября · "+(c.joined?"прочитано "+pct+"%":"вы не участвовали"):"Исход 19–20 и Псалом 119 · до 28 октября · "+confDaysLeft()+" "+plural(confDaysLeft(),"день","дня","дней")));
  if(c.joined&&!arch)t.append(el("span","pdone","Прочитано "+pct+"% · ⭐ "+confStars()));
  b.append(ic,t);b.addEventListener("click",()=>{closePlans();openConf("read")});
  return [el("div","pgroup",arch?"Архив":"Особое расписание"),b];
}
/* ---------- Онлайн-команды «Восхождение на Синай»: 2–3 друга, каждый со своего телефона ----------
   Работает на сайте после входа: auth.js передаёт сюда NET (Firestore). Команда — документ teams/<КОД>.
   Игра пошаговая: ход переходит по кругу, общий итог на всю команду. В ленте команды — ободрения
   и события игры, у каждого участника видно, прочитал ли он сегодня (общий огонёк команды). */
let NET=null,TEAMS={},TSUB={},TINV=[],teamView=null,teamSeen={};
const T_GOAL=12,T_COLS=["#e8650a","#6b4fd8","#0e9aa7"];
const T_SEQ=["q","q","order","q","q","word","q","q","order","q","word","q","q","order","q","q"];
const T_TRUE=["Светильник моей ноге","Свет моей тропе","Слаще мёда","Лучше тысяч слитков золота и серебра","Истина","Утверждено на небе навеки","Оживляет","Очень чистое","Великий мир любящим его","Мои советники","Наделяет разумением простых","Праведно","Мои песни","Укрепляет"];
const T_FALSE=["Тяжёлое бремя","Устарело","Только для взрослых","Скучное","Горче полыни","Нужно лишь священникам","Забывается со временем","Тайна, которую нельзя понять"];
const T_ORDERS=[
  {t:"Расставьте события Исхода 19 по порядку",it:["Израиль приходит в пустыню Синай","Народ: «Всё, что сказал Иегова, исполним»","Народ освящается и омывает свои одежды","Громы, молнии и трубный звук на третий день","Моисей поднимается на вершину горы"]},
  {t:"Расставьте события Исхода 20:18–26 по порядку",it:["Народ видит громы и дымящуюся гору","Народ просит: «Ты говори с нами»","Моисей: «Не бойтесь»","Моисей приближается к мраку","Бог говорит о жертвеннике из земли"]},
  {t:"Расставьте заповеди по их номерам",it:null},
  {t:"Что было на третий день у горы Синай? Расставьте по порядку (Исх. 19:16–20)",it:["Громы, молнии и густое облако на горе","Моисей выводит народ из стана для встречи с Богом","Гора дымится: Иегова сошёл на неё в огне","Звук трубы становится всё сильнее","Иегова зовёт Моисея на вершину"]}];
const T_CHEERS=["💪 Твой ход — мы ждём!","📖 Прочитай сегодняшний отрывок!","🔥 Молодец, так держать!","🙏 Молюсь за тебя","⛰️ Вперёд, к вершине!","🎉 Ура, команда!"];
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function sshuf(arr,rnd){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// содержимое раунда одинаково у всех участников: зависит только от seed и номера раунда
function teamRound(g,r){
  const kind=T_SEQ[r%T_SEQ.length],rnd=mulberry(g.seed*31+r*977+1);
  let c=0;for(let i=0;i<r;i++)if(T_SEQ[i%T_SEQ.length]===kind)c++;
  if(kind==="q"){const perm=sshuf(CONF_Q.map((_,i)=>i),mulberry(g.seed));const q=CONF_Q[perm[c%perm.length]];return {kind,q,order:sshuf([0,1,2],rnd)}}
  if(kind==="order"){const o=sshuf(T_ORDERS,mulberry(g.seed+5))[c%T_ORDERS.length];let items=o.it;
    if(!items){const ids=sshuf([...TEN.keys()],rnd).slice(0,5).sort((a,b)=>a-b);items=ids.map(i=>TEN[i])}
    return {kind,t:o.t,items,show:sshuf(items.map((t,i)=>({t,i})),rnd)}}
  const need=Math.max(4,g.order.length*2),tr=sshuf(T_TRUE,rnd).slice(0,need),fa=sshuf(T_FALSE,rnd).slice(0,3);
  return {kind,need,cells:sshuf(tr.map(t=>({t,ok:true})).concat(fa.map(t=>({t,ok:false}))),rnd)};
}
const tCur=g=>g&&g.order&&g.order.length?g.order[g.turn%g.order.length]:null;
const tName=(d,u)=>((d.names||{})[u]||"Игрок").split(" ")[0];
const tColor=(d,u)=>T_COLS[Math.max(0,(d.members||[]).indexOf(u))%3];
function myTeams(){const c=confSt();c.teams=c.teams||[];return c.teams}
function confTeamSave(code,name){const L=myTeams();const x=L.find(t=>t.code===code);if(x){if(name&&x.name!==name){x.name=name;save()}}else{L.push({code,name:name||code});save()}}
function confTeamDrop(code){const c=confSt();c.teams=myTeams().filter(t=>t.code!==code);save();if(TSUB[code]){TSUB[code]();delete TSUB[code]}delete TEAMS[code]}
function myPct(){const r=confRead();return Math.round(CONF_UNITS.filter(u=>r.has(u.i)).reduce((s,u)=>s+u.w,0)/CONF_VERSES*100)}
// моё чтение конференции — в каждую мою команду (видно друзьям)
function confPublishRead(){if(!NET)return;const t=today(),done=confSt().log.some(x=>x.d===t),mine={d:done?t:"",pct:myPct(),st:confStreak()};
  Object.entries(TEAMS).forEach(([code,d])=>{if(!d||!(d.members||[]).includes(NET.uid))return;const o=(d.read||{})[NET.uid]||{};
    if(o.d!==mine.d||o.pct!==mine.pct||o.st!==mine.st)NET.update(code,{["read."+NET.uid]:mine}).catch(e=>console.warn(e))})}
function teamSub(code){
  if(!NET||TSUB[code])return;
  TSUB[code]=NET.watch(code,d=>{
    const prev=TEAMS[code];TEAMS[code]=d;
    if(!d||!(d.members||[]).includes(NET.uid)){if(d===null||prev)confTeamDrop(code);confRenderCard();if(teamView&&teamView.code===code)teamView.redraw();return}
    confTeamSave(code,d.name);
    // ободрения и события от друзей — коротким сообщением
    const seen=teamSeen[code]||0,fresh=(d.feed||[]).filter(f=>f.at>seen&&f.u!==NET.uid);
    if(prev||!seen){const last=fresh[fresh.length-1];if(last&&(!teamView||teamView.code!==code))toast("«"+d.name+"» · "+last.n+": "+last.t)}
    teamSeen[code]=Math.max(seen,...(d.feed||[]).map(f=>f.at||0),0);try{localStorage.setItem("ogonek-team-seen",JSON.stringify(teamSeen))}catch(e){}
    const g=d.g||{};if(prev&&g.status==="play"&&tCur(g)===NET.uid&&tCur(prev.g||{})!==NET.uid&&(!teamView||teamView.code!==code))toast("⛰️ «"+d.name+"»: ваш ход!");
    if(!prev)confPublishRead();
    confRenderCard();if(teamView&&teamView.code===code)teamView.redraw();
  },()=>{});
}
window.confNet=function(net,joinCode){
  Object.values(TSUB).forEach(u=>u());TSUB={};TEAMS={};NET=net||null;TINV=[];
  try{teamSeen=JSON.parse(localStorage.getItem("ogonek-team-seen")||"{}")}catch(e){teamSeen={}}
  if(NET){myTeams().forEach(t=>teamSub(t.code));if(joinCode)confJoinTeam(joinCode,true)}
  confRenderCard();
};
window.confNet.invites=function(list){TINV=(list||[]).filter(i=>!myTeams().some(t=>t.code===i.team));confRenderCard();if(teamView&&teamView.code==="")teamView.redraw()};
async function confJoinTeam(code,open){
  code=String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");if(code.length!==6){toast("Код команды — 6 букв и цифр");return false}
  if(!NET){toast("Войдите, чтобы играть онлайн");return false}
  try{
    const d=await NET.get(code);if(!d){toast("Команда с таким кодом не найдена");return false}
    if(!(d.members||[]).includes(NET.uid)){
      if((d.members||[]).length>=3){toast("В команде уже трое");return false}
      await NET.act(code,x=>{if((x.members||[]).includes(NET.uid)||(x.members||[]).length>=3)return null;
        return {members:(x.members||[]).concat([NET.uid]),names:Object.assign({},x.names,{[NET.uid]:NET.name()}),photos:Object.assign({},x.photos,{[NET.uid]:NET.photo}),
          feed:(x.feed||[]).concat([{u:NET.uid,n:NET.name().split(" ")[0],t:"👋 Я в команде!",at:Date.now(),sys:1}]).slice(-30)}});
    }
    NET.dropInvite(code);confTeamSave(code,d.name);if(!tracks().conf)confJoin();teamSub(code);toast("Вы в команде «"+d.name+"»");
    if(open)openConf("games",code);return true;
  }catch(e){console.warn(e);toast("Не получилось войти в команду. Проверьте интернет.");return false}
}
async function confCreateTeam(name){
  name=(name||"").trim().slice(0,30)||"Восхождение "+NET.name().split(" ")[0];
  try{const code=await NET.create({name,names:{[NET.uid]:NET.name()},photos:{[NET.uid]:NET.photo},created:Date.now(),
      feed:[{u:NET.uid,n:NET.name().split(" ")[0],t:"⛰️ "+myText("Создал команду","Создала команду","Команда создана"),at:Date.now(),sys:1}],read:{},hist:[],g:{status:"lobby"}});
    confTeamSave(code,name);teamSub(code);return code}
  catch(e){console.warn(e);toast("Не получилось создать команду. Проверьте интернет.");return null}
}
function teamPost(code,t,sys){if(!NET)return Promise.resolve();return NET.act(code,d=>({feed:(d.feed||[]).concat([{u:NET.uid,n:NET.name().split(" ")[0],t,at:Date.now(),sys:sys?1:0}]).slice(-30)})).catch(e=>{console.warn(e);toast("Не удалось отправить")})}
// полоска на главной: ваш ход / приглашения
function confTeamStrip(){
  if(!NET)return null;const box=el("div","tstrip");
  TINV.forEach(i=>{const b=el("button","tsitem inv");b.type="button";b.innerHTML="<span>✉️</span>";b.append(el("b",null,i.name.split(" ")[0]+" зовёт в команду «"+i.tname+"»"),el("i",null,"Открыть"));b.addEventListener("click",()=>openConf("games"));box.append(b)});
  myTeams().forEach(t=>{const d=TEAMS[t.code];if(!d)return;const g=d.g||{};const my=g.status==="play"&&tCur(g)===NET.uid;
    const all=(d.members||[]).length,rd=(d.members||[]).filter(u=>((d.read||{})[u]||{}).d===today()).length;
    if(!my&&rd===all)return;
    const b=el("button","tsitem"+(my?" turn":""));b.type="button";b.innerHTML="<span>"+(my?"⛰️":"📖")+"</span>";
    b.append(el("b",null,"«"+d.name+"»: "+(my?"ваш ход!":"сегодня прочитали "+rd+" из "+all)),el("i",null,"Открыть"));b.addEventListener("click",()=>openConf("games",t.code));box.append(b)});
  return box.childNodes.length?box:null;
}

/* ---------- Путь конференции: переключатель «Церковь | Конференция» ----------
   Узлы — Исход 19, Исход 20 и 22 строфы Псалма 119; на пути вы и друзья, которые читают к конференции.
   Позиция — по числу прочитанных частей (друзья публикуют её в профиле: summary().conf). */
function confSummary(){const c=confSt();if(!c.joined||noPlan())return null;const t=today();return {j:1,u:c.log.length,pct:myPct(),st:confStreak(),d:c.log.some(x=>x.d===t)?t:(c.log.length?c.log.map(x=>x.d).sort().pop():"")}}
const CP_ENDS=(()=>{let n=0;return MEM_SETS.map(m=>{n+=m.st!=null?2:m.units.length;return n})})(); // сколько частей прочитано к концу каждого узла
const cpNode=u=>{let k=0;while(k<CP_ENDS.length&&u>=CP_ENDS[k])k++;return k}; // 0..24 (24 — всё прочитано)
// вкладки наверху: «Церковь в Санкт-Петербурге» | «Конференция»
function appMode(){if(confClosed())return "spb";const t=tracks();if(!t.conf)return "spb";if(!t.spb)return "conf";return "spb"}
const pathModeConf=()=>appMode()==="conf";
function setAppMode(m){try{localStorage.setItem("ogonek-app-mode",m)}catch(e){}applyAppMode();pathFocusSoon();window.scrollTo({top:0,behavior:reduceMotion()?"instant":"smooth"})}
function applyAppMode(){
  const conf=appMode()==="conf",nav=$("appTabs");document.body.classList.toggle("mode-conf",conf);document.body.classList.toggle("no-spb",!tracks().spb);
  document.body.classList.toggle("with-conf",!conf&&tracks().conf&&!confClosed());
  if(nav){const tt=tracks();nav.hidden=true;nav.textContent="";
    const mk=(m,icon,t,sub)=>{const b=el("button","apptab"+((m==="conf")===conf?" on":""));b.type="button";b.setAttribute("role","tab");b.setAttribute("aria-selected",String((m==="conf")===conf));
      b.append(icoEl(icon));const tx=el("span","att");tx.append(el("b",null,t),el("i",null,sub));b.append(tx);b.addEventListener("click",()=>{if(appMode()!==m)setAppMode(m)});return b};
    const c=confSt(),t=today(),need=!c.joined||!c.log.some(x=>x.d===t)||(NET&&myTeams().some(x=>{const d=TEAMS[x.code];return d&&d.g&&d.g.status==="play"&&tCur(d.g)===NET.uid}))||TINV.length>0;
    const cb=mk("conf","peak","Челлендж","«Божья гора»");if(need&&!conf)cb.append(el("em","atdot"));
    nav.append(mk("spb",scheduleEmblem(SCHED.id,SCHED.def),"Основное расписание",SCHED.name),cb)}
  try{renderPath()}catch(e){}confRenderCard();try{renderChallenges()}catch(e){console.warn(e)}try{renderChPromo()}catch(e){console.warn(e)}try{applyPage()}catch(e){console.warn(e)}
}
function confPathSetup(){
  const card=$("pathCard");if(!card||$("pathMode"))return;
  const pm=el("div","pmode");pm.id="pathMode";pm.setAttribute("role","tablist");
  [["spb","Церковь"],["conf","⛰️ Конференция"]].forEach(([m,l])=>{const b=el("button",null,l);b.type="button";b.dataset.m=m;b.addEventListener("click",()=>{try{localStorage.setItem("ogonek-path-mode",m)}catch(e){}renderPath()});pm.append(b)});
  card.querySelector(".pzoom").after(pm);
  const list=el("div","cpeople");list.id="confPeople";$("pathBox").after(list);
}
function confPathChrome(conf){
  confPathSetup();const pm=$("pathMode");pm.hidden=true;
  pm.querySelectorAll("button").forEach(b=>b.classList.toggle("on",(b.dataset.m==="conf")===conf));
  
  $("confPeople").hidden=!conf;$("pathBox").classList.toggle("cpbox",conf);{const lg=$("pathLegend");if(lg)lg.hidden=conf}
}
function renderConfPath(){
  confPathChrome(true);
  const host=$("path");host.textContent="";const NS="http://www.w3.org/2000/svg",sv=(t,a,tx)=>{const e=document.createElementNS(NS,t);Object.entries(a||{}).forEach(([k,v])=>e.setAttribute(k,v));if(tx!=null)e.textContent=tx;return e};
  const W=Math.max(300,Math.min(480,$("pathBox").clientWidth||340)),N=MEM_SETS.length,GAP=70,TOP=130,H=TOP+N*GAP+50,cx=W/2,A=Math.min(105,W*.27);
  // плавная волна снизу вверх, как на основном пути
  const X=t=>cx+A*Math.sin(t*Math.PI/3.5),Y=t=>H-50-t*GAP,pos=i=>({x:X(i),y:Y(i)});
  const svg=sv("svg",{viewBox:"0 0 "+W+" "+H,width:Math.round(W*pathZoom),height:Math.round(H*pathZoom),class:"pathsvg cpath",role:"img","aria-label":"Путь челленджа «Божья гора»"});
  const curve=(t0,t1)=>{let d="";for(let t=t0;t<=t1+1e-6;t+=.1)d+=(d?"L":"M")+X(t).toFixed(1)+" "+Y(t).toFixed(1);return d};
  const fp={x:X(N),y:Y(N)-34};
  svg.append(sv("path",{d:curve(-0.6,N-1)+"L"+fp.x.toFixed(1)+" "+(fp.y+30).toFixed(1),fill:"none",stroke:"var(--trail)","stroke-width":8,"stroke-linecap":"round","stroke-linejoin":"round"}));
  const c=confSt(),myNode=c.joined?cpNode(c.log.length):-1,r=confRead();
  if(myNode>0)svg.append(sv("path",{d:curve(-0.6,Math.min(myNode,N-1)),fill:"none",stroke:"var(--flame)","stroke-width":4,"stroke-linecap":"round","stroke-dasharray":"2 8"}));
  // вершина и флаг конференции
  const g0=sv("g",{class:"cpflag"});g0.append(sv("path",{d:"M"+(fp.x-70)+" "+(fp.y+30)+" L"+fp.x+" "+(fp.y-26)+" L"+(fp.x+70)+" "+(fp.y+30)+"Z",fill:"color-mix(in srgb,#2f8f6b 70%,var(--surface))"}),
    sv("path",{d:"M"+fp.x+" "+(fp.y-26)+" l12 9 -6 -1 -6 6 -6 -6 -6 1z",fill:"#fff",opacity:".85"}),sv("line",{x1:fp.x,y1:fp.y-26,x2:fp.x,y2:fp.y-48,stroke:"#2f8f6b","stroke-width":2.5}),sv("path",{d:"M"+fp.x+" "+(fp.y-48)+" l18 5 -18 6z",fill:"#ffc53d"}),
    sv("text",{x:fp.x,y:fp.y+46,"text-anchor":"middle",class:"cpft"},"Конференция · 29 октября"));svg.append(g0);
  svg.append(sv("text",{x:X(-0.6),y:H-8,"text-anchor":"middle",class:"cpst"},"Старт · все начинают отсюда"));
  // люди: стоят прямо в кружке своей строфы
  const people=[];if(c.joined)people.push({id:"me",name:"Вы",me:true,photo:myPathPhoto,gender:profileGender(),node:myNode,lit:c.log.some(x=>x.d===today()),pct:myPct()});
  (pathPeople||[]).forEach(f=>{const q=f.conf;if(q&&q.j)people.push({id:f.id,name:(f.name||"Друг").split(" ")[0],photo:f.photo||"",gender:f.gender,node:cpNode(q.u||0),lit:q.d===today(),pct:q.pct||0})});
  const at={};people.forEach(pp=>{const k=Math.min(pp.node,N);(at[k]=at[k]||[]).push(pp)});
  // узлы (без цифр): пройденные — зелёные; подпись — сбоку
  MEM_SETS.forEach((m,i)=>{const p=pos(i),done=m.st!=null?CONF_UNITS.filter(u=>u.st===m.st).every(u=>r.has(u.i)):m.units.every(x=>r.has(x)),busy=at[i]&&at[i].length;
    const g=sv("g",{class:"cpnode"+(done?" done":"")});g.append(sv("circle",{cx:p.x,cy:p.y,r:busy?20:15}));
    if(done&&!busy)g.append(sv("path",{d:"M"+(p.x-5.5)+" "+p.y+" l4 4 7.5-8",fill:"none",stroke:"#fff","stroke-width":3,"stroke-linecap":"round","stroke-linejoin":"round"}));
    const left=p.x>cx,off=busy?Math.max(30,(Math.min(at[i].length,4)-1)*17+30):26;
    g.append(sv("text",{x:p.x+(left?-off:off),y:p.y+4,"text-anchor":left?"end":"start",class:"cpl"},m.st!=null?m.title+" · "+m.sub.replace("Пс. ",""):m.title));svg.append(g)});
  const COLR=["#e8650a","#6b4fd8","#0e9aa7","#c7559c","#1d6fd6","#9a6b3f"];let meXY=null;
  Object.entries(at).forEach(([k,list])=>{k=+k;const base=k>=N?{x:fp.x,y:fp.y+6}:pos(k),n=Math.min(list.length,4),crowd=list.length>1;
    list.slice(0,4).forEach((pp,j)=>{const x=base.x+(j-(n-1)/2)*30,y=base.y,ci=people.indexOf(pp),col=pp.me?"var(--flame)":COLR[ci%COLR.length];
      const g=sv("g",{class:"pperson cpp"+(pp.me?" me":"")});
      g.append(sv("circle",{cx:x,cy:y,r:15,fill:col,stroke:pp.lit?"#ffc53d":"var(--surface)","stroke-width":3}));
      if(pp.photo){const cid="cpc"+String(pp.id).replace(/[^a-zA-Z0-9]/g,"")+j,cp=sv("clipPath",{id:cid});cp.append(sv("circle",{cx:x,cy:y,r:12}));g.append(cp);
        g.append(sv("image",{href:pp.photo,x:x-12,y:y-12,width:24,height:24,"clip-path":"url(#"+cid+")",preserveAspectRatio:"xMidYMid slice",referrerpolicy:"no-referrer"}))}
      else g.append(sv("text",{x,y:y+5,"text-anchor":"middle",class:"cpi"},pp.name.charAt(0).toUpperCase()));
      if(!crowd||pathZoom>=1.25)g.append(sv("text",{x,y:y+30,"text-anchor":"middle",class:"pname"+(crowd?" small":"")},pp.name));
      g.append(sv("title",null,pp.name+" · "+pp.pct+"%"+(pp.lit?" · "+genderText(pp.gender,"сегодня читал","сегодня читала","прочитано сегодня"):"")));g.style.cursor="pointer";
      g.addEventListener("click",()=>pp.me?openConf("read"):window.Ogonek&&window.Ogonek.onPersonClick&&window.Ogonek.onPersonClick(pp.id));svg.append(g);if(pp.me)meXY={x,y}});
    if(list.length>4)svg.append(sv("text",{x:base.x+n*15+18,y:base.y+4,class:"cpl"},"+"+(list.length-4)))});
  host.append(svg);
  const pb=$("pathBox");
  if(pb&&!pb.dataset.ctouched)requestAnimationFrame(()=>pathCenterMe(false));
  if(pb&&!pb.dataset.cbound){pb.dataset.cbound="1";["wheel","touchstart","pointerdown"].forEach(ev=>pb.addEventListener(ev,()=>{if(pathModeConf())pb.dataset.ctouched="1"},{passive:true}))}
  // друзья в челлендже — с кнопками «Воодушевить»
  const L=$("confPeople");L.textContent="";
  if(!c.joined){const j=el("div","cpjoin");j.append(el("span",null,"Вы ещё не присоединились к челленджу."));const b=el("button","btn","Присоединиться");b.type="button";b.addEventListener("click",()=>{confJoin();openConf("read")});j.append(b);L.append(j)}
  confFriendsList(L,false);
}

/* ---------- Воодушевление друзей в челлендже: до 5 друзей в день, можно всех сразу ---------- */
const CONF_CHEERS=["⛰️ Давай поднимемся на Синай — сегодня вместе!","📖 Твой отрывок ждёт тебя!","🔥 Моё чтение на сегодня завершено. Теперь твоя очередь!","🪔 «Слово Твоё — светильник ноге моей». Почитаем?","🍯 Слаще мёда! Загляни в сегодняшний отрывок","🙏 Молюсь за тебя — до конференции совсем немного!"];
const CONF_JOIN_MSG=6; // «Присоединяйся к челленджу «Божья гора»!»
const CHEER_LIMIT=5;
const cheerLeft=()=>NET&&NET.cheerLeft?NET.cheerLeft():0;
const cheerSent=u=>!!(NET&&NET.cheerSent&&NET.cheerSent(u));
function confFriendsAll(){return (pathPeople||[]).map(f=>({id:f.id,name:(f.name||"Друг").split(" ")[0],full:f.name||"Друг",photo:f.photo||"",gender:f.gender,c:f.conf&&f.conf.j?f.conf:null}))}
function cheerPicker(targets,onDone){
  const modal=el("div","fmodal"),sheet=el("div","fsheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)},esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  const h=el("div","fhead"),ht=el("div");ht.append(el("h2",null,targets.length>1?"Воодушевить "+targets.length+" "+plural(targets.length,"друга","друзей","друзей"):"Воодушевить"),el("div","hint",targets.map(t=>t.name).join(", ")+" "+(targets.length>1?"получат":"получит")+" уведомление"));
  const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);h.append(ht,x);
  const list=el("div","cheerlist");
  CONF_CHEERS.forEach((t,i)=>{const o=el("button","cheeropt",t);o.type="button";o.addEventListener("click",async()=>{
    list.querySelectorAll("button").forEach(b=>b.disabled=true);let ok=0;
    for(const tg of targets){try{if(await NET.cheer(tg.id,i))ok++}catch(e){console.warn(e)}}
    close();if(ok){toast(ok>1?"Отправлено "+ok+" друзьям! Пусть все поднимутся на Синай":"Отправлено! Пусть пламя разгорится");vibrate&&vibrate([30,40,30])}onDone&&onDone()});list.append(o)});
  sheet.append(h,el("p","hint","Воодушевить можно до "+CHEER_LIMIT+" друзей в день. Сегодня осталось: "+cheerLeft()+"."),el("span","label","Выберите слова"),list);
  modal.append(sheet);document.body.append(modal);
}
// список друзей челленджа; full=true — во вкладке «Друзья» (ещё и кто не участвует + приглашение)
function confFriendsList(L,full){
  const all=confFriendsAll(),inC=all.filter(f=>f.c).sort((a,b)=>(b.c.pct||0)-(a.c.pct||0)),outC=all.filter(f=>!f.c),t=today();
  const redraw=()=>{try{renderConfFriendsCard()}catch(e){}try{if(pathModeConf())renderConfPath()}catch(e){}};
  const head=el("div","cfhead");head.append(el("div","label",inC.length?"Друзья в челлендже · "+inC.length:"Друзья в челлендже"));
  const need=inC.filter(f=>f.c.d!==t&&!cheerSent(f.id));
  if(NET&&need.length){const n=Math.min(need.length,cheerLeft());const ab=el("button","cbtn cheerall",n?"💪 Воодушевить всех, кто ещё не читал ("+n+")":"Лимит на сегодня исчерпан");ab.type="button";ab.disabled=!n;
    ab.addEventListener("click",()=>cheerPicker(need.slice(0,n),redraw));head.append(ab)}
  L.append(head);
  if(!inC.length)L.append(el("p","hint",NET?"Пока никто из друзей не в челлендже. Позовите их!":"Друзей видно в приложении «В Слове» после входа через Google."));
  inC.forEach(f=>{const row=el("div","cprow");const read=f.c.d===t,sent=cheerSent(f.id);
    row.append(confFlame("flame"+(read?"":" off")),el("b",null,f.name),el("span",null,(f.c.pct||0)+"% · "+(cpNode(f.c.u||0)>=MEM_SETS.length?"всё прочитано":MEM_SETS[cpNode(f.c.u||0)].title)+" · "+(read?genderText(f.gender,"сегодня читал","сегодня читала","прочитано сегодня"):"сегодня ещё нет")));
    const b=el("button","cheerb"+(sent?" sent":""),read?"🔥":sent?"Воодушевили ✓":"💪 Воодушевить");b.type="button";b.disabled=read||sent||!NET||(!sent&&cheerLeft()===0);
    if(!read&&!sent&&NET)b.addEventListener("click",e=>{e.stopPropagation();if(!cheerLeft()){toast("Сегодня вы уже воодушевили "+CHEER_LIMIT+" друзей");return}cheerPicker([f],redraw)});
    row.append(b);row.addEventListener("click",()=>window.Ogonek&&window.Ogonek.onPersonClick&&window.Ogonek.onPersonClick(f.id));L.append(row)});
  if(!full){if(NET){const inv=el("button","linkbtn chide","＋ Пригласить в челлендж");inv.type="button";inv.addEventListener("click",()=>{confSegSet("conf");setPage("friends")});L.append(inv)}return}
  if(outC.length&&NET){L.append(el("div","label cflab","Ещё не в челлендже · "+outC.length));
    outC.forEach(f=>{const row=el("div","cprow out");const sent=NET.cheerSent(f.id,true);row.append(icoEl("peak"),el("b",null,f.name),el("span",null,"не участвует"));
      const b=el("button","cheerb"+(sent?" sent":""),sent?"Позвали ✓":"⛰️ Позвать");b.type="button";b.disabled=sent;
      if(!sent)b.addEventListener("click",async e=>{e.stopPropagation();b.disabled=true;if(await NET.cheer(f.id,CONF_JOIN_MSG,true)){b.textContent="Позвали ✓";b.classList.add("sent");toast("Приглашение отправлено")}else b.disabled=false});
      row.append(b);row.addEventListener("click",()=>window.Ogonek&&window.Ogonek.onPersonClick&&window.Ogonek.onPersonClick(f.id));L.append(row)})}
  const share=el("div","cshare");share.append(el("b",null,"Пригласить в челлендж по ссылке"),el("span",null,"Друг откроет «В Слове» сразу с челленджем «Божья гора» и станет вашим другом."));
  const sb=el("button","cbtn",NET?"Скопировать приглашение":"Войдите, чтобы пригласить");sb.type="button";sb.disabled=!NET;
  sb.addEventListener("click",async()=>{const txt=confInviteText(NET.code());let ok=false;
    try{if(navigator.share){await navigator.share({text:txt});ok=true}}catch(e){if(e&&e.name==="AbortError")return}
    if(!ok){try{await navigator.clipboard.writeText(txt);ok=true}catch(e){}}
    if(!ok){const ta=el("textarea");ta.value=txt;ta.style.position="fixed";ta.style.opacity="0";document.body.append(ta);ta.select();try{ok=document.execCommand("copy")}catch(e){}ta.remove()}
    toast(ok?"Приглашение скопировано — отправьте его другу":"Не удалось скопировать")});
  share.append(sb);L.append(share);
}
function confInviteUrl(code){return location.origin+location.pathname.replace(/[^/]*$/,"")+"sinai.html"+(code?"?add="+code:"")}
function confInviteText(code){return "Присоединяйся к челленджу «Божья гора» в приложении «В Слове»! ⛰️\nК конференции школьников (29 октября – 1 ноября) читаем Исход 19–20 и Псалом 119 — понемногу каждый день до 28 октября. Вопросы, игры и восхождение на Синай вместе с друзьями."+(code?"\nМой код: "+code:"")+"\n"+confInviteUrl(code)}
window.confInviteText=code=>{const t=tracks();return t.conf&&!t.spb&&!confClosed()?confInviteText(code):null};
window.confGo=join=>{if(join&&!tracks().conf){confJoin();setTrack("conf",true)}if(tracks().conf){try{localStorage.setItem("ogonek-app-mode","conf")}catch(e){}applyAppMode();setPage("home")}};
window.confCheers={list:CONF_CHEERS.concat(["⛰️ Присоединяйся к челленджу «Божья гора»! Читаем вместе к конференции"])};
/* вкладка «Друзья»: «По расписанию» | «В челлендже» */
function confSeg(){const t=tracks();if(!t.conf||confClosed())return "spb";if(!t.spb)return "conf";try{return sessionStorage.getItem("ogonek-fseg")||"spb"}catch(e){return "spb"}}
function confSegSet(v){try{sessionStorage.setItem("ogonek-fseg",v)}catch(e){}renderConfFriendsCard()}
function renderConfFriendsCard(){
  let seg=$("friendsSeg"),card=$("confFriendsCard");
  if(!seg){seg=el("div","pmode fseg");seg.id="friendsSeg";seg.dataset.page="friends";card=el("section","card");card.id="confFriendsCard";card.dataset.page="friends";
    const anchor=$("friendsEmpty")||$("friendsCard");anchor.before(seg);anchor.before(card)}
  const t=tracks(),classic=window.VSloveReaderMode?.isClassic(),both=!classic&&t.spb&&t.conf&&!confClosed(),s=classic?"spb":confSeg();
  seg.hidden=!both;seg.textContent="";
  [["spb","book","По расписанию"],["conf","peak","В челлендже"]].forEach(([v,ic,l])=>{const b=el("button",v===s?"on":"");b.type="button";b.append(icoEl(ic),el("span",null,l));b.addEventListener("click",()=>confSegSet(v));seg.append(b)});
  const conf=s==="conf";document.body.classList.toggle("fseg-conf",conf);card.hidden=!conf;
  if(conf){card.textContent="";card.append(el("h2",null,"Друзья в челлендже «Божья гора»"));confFriendsList(card,true)}
}

/* ---------- Что я читаю: «Церковь в Санкт-Петербурге» и/или «Конференция» ----------
   Вкладки наверху видны, только если включено и то и другое. Кто давно читает по церкви — конференция
   выключена, пока её не включат. Кто пришёл по приглашению конференции (?conf=1 или ?team=КОД) — только
   конференция, а церковь включается в «Расписании». */
function tracks(){if(noPlan())return {spb:true,conf:false};const t=state.tracks;if(t&&typeof t==="object")return {spb:t.spb!==false,conf:!!t.conf};return {spb:true,conf:!!confSt().joined}}
function setTrack(k,on){const t=tracks();t[k]=!!on;if(!t.spb&&!t.conf)t.spb=true;state.tracks=t;save();
  try{localStorage.setItem("ogonek-app-mode",on?k:(k==="conf"?"spb":"conf"))}catch(e){}applyAppMode()}
(function confEntryLink(){
  let q=null;try{q=new URLSearchParams(location.search)}catch(e){}if(!q||!(q.get("team")||q.get("conf")))return;
  if(confClosed())return;
  const fresh=!state.tracks&&!state.nt.read.length&&!state.ot.read.length;
  state.planChosen=true;
  state.tracks=fresh?{spb:false,conf:true}:Object.assign(tracks(),{conf:true});
  try{localStorage.setItem("ogonek-app-mode","conf")}catch(e){}
  if(q.get("conf")){q.delete("conf");try{history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:""))}catch(e){}}
  save();
})();
function confTracksBlock(closePlans){
  // переключатель основного расписания (челлендж включается и выключается в «План» → «Челленджи»)
  const t=tracks(),box=el("div","trk");
  const b=el("button","trkitem"+(t.spb?" on":""));b.type="button";b.setAttribute("role","switch");b.setAttribute("aria-checked",String(t.spb));
  b.append(icoEl(scheduleEmblem(SCHED.id,SCHED.def)));const tx=el("span","ptxt");tx.append(el("b",null,"Основное расписание"),el("span",null,t.spb?"Включено · "+SCHED.name:"Выключено — на главной только челлендж"));b.append(tx,el("span","trksw"));
  b.addEventListener("click",()=>{const now=tracks();
    if(now.spb&&!now.conf){toast("Нельзя выключить: тогда нечего будет читать. Сначала присоединитесь к челленджу");return}
    setTrack("spb",!now.spb);closePlans();toast(now.spb?"Основное расписание выключено. Прочитанное сохранено":"Основное расписание включено")});
  box.append(b);
  const closed=confClosed(),c2=el("button","trkitem"+(t.conf&&!closed?" on":""));c2.type="button";c2.disabled=closed;c2.setAttribute("role","switch");c2.setAttribute("aria-checked",String(t.conf&&!closed));
  c2.append(icoEl("peak"));const tx2=el("span","ptxt");tx2.append(el("b",null,"Челлендж «Божья гора»"),el("span",null,closed?"Завершён 28 октября — в архиве":t.conf?"Вы участвуете · до 28 октября":"Исход 19–20 и Псалом 119 · до 28 октября"));c2.append(tx2,el("span","trksw"));
  c2.addEventListener("click",()=>{const now=tracks();
    if(!now.conf){confJoin();setTrack("conf",true);closePlans();toast("Вы в челлендже! Переключайтесь вверху на главной");return}
    if(!now.spb){toast("Нельзя выключить: тогда нечего будет читать. Сначала включите основное расписание");return}
    setTrack("conf",false);closePlans();toast("Челлендж выключен. Прочитанное сохранено — можно вернуться")});
  box.append(c2);
  box.append(el("p","hint",t.spb&&t.conf&&!closed?"Включено оба — переключайтесь вкладками вверху на главной.":"Включите оба, и на главной вверху появятся вкладки «Основное расписание» и «Челлендж»."));
  return box;
}

/* ---------- «Челленджи» — отдельно от расписаний (вкладка «План») ----------
   Челлендж — временное событие: сейчас «Божья гора» к конференции школьников. Присоединился — на главной
   появляется переключатель «Основное расписание | Челлендж». Закончился — уходит в «Завершённые». */
function renderChallenges(){
  let card=$("challengesCard");
  if(!card){card=el("section","card chcard");card.id="challengesCard";card.dataset.page="plan";const sch=$("schedule");if(!sch)return;sch.before(card);
    const off=el("section","card spboff");off.id="spbOff";off.dataset.page="plan";sch.before(off);
    off.append(el("h2",null,"Основное расписание"),el("p","muted","Сейчас у вас только челлендж. Подключите общее расписание церкви в Санкт-Петербурге — вся Библия за 2 года вместе с друзьями."));
    const b=el("button","cbtn","Подключить основное расписание");b.type="button";b.addEventListener("click",()=>{setTrack("spb",true);toast("Основное расписание подключено")});off.append(b)
  }
  card.textContent="";const t=tracks(),c=confSt(),closed=confClosed(),on=t.conf&&!closed;
  card.append(el("div","chh","Челленджи · временные задания"));
  const item=el("div","chitem"+(on?" on":"")+(closed?" past":""));
  const r=confRead(),pct=Math.round(CONF_UNITS.filter(u=>r.has(u.i)).reduce((s,u)=>s+u.w,0)/CONF_VERSES*100),n=confDaysLeft();
  const tx=el("div","chtx");tx.append(el("b",null,"«Божья гора»"),el("span",null,closed?(c.joined?"Завершён · ваш итог "+pct+"%":"Завершён 28 октября"):"Исход 19–20, Псалом 119 · "+(on&&c.joined?pct+"% · ":"")+"ещё "+n+" "+plural(n,"день","дня","дней")));
  const lab=el("span","chlab",closed?"завершён":on?"вы участвуете":"идёт сейчас");
  const btn=el("button",on||closed?"btn":"cbtn chgo",closed?"Архив":on?"Открыть":"Присоединиться");btn.type="button";
  btn.addEventListener("click",()=>{if(closed){openConf("read");return}if(!on){confJoin();setAppMode("conf");setPage("home");toast("Вы в челлендже! Переключайтесь вверху на главной");return}setAppMode("conf");setPage("home")});
  item.append(icoEl("mount"),tx,btn);const top=el("div","chtop2");top.append(lab);
  const fr=(pathPeople||[]).filter(f=>f.conf&&f.conf.j).length;if(fr)top.append(el("span","chfr","👥 "+fr));
  if(!closed&&!on){const m=el("button","linkbtn","Подробнее");m.type="button";m.addEventListener("click",()=>openConf("read"));top.append(m)}
  if(on){const lv=el("button","linkbtn","Выйти");lv.type="button";lv.addEventListener("click",()=>{if(!t.spb){toast("Сначала включите основное расписание");return}if(!lv.dataset.armed){lv.dataset.armed="1";lv.textContent="Точно выйти?";setTimeout(()=>{delete lv.dataset.armed;lv.textContent="Выйти"},4000);return}
    setTrack("conf",false);toast("Вы вышли из челленджа. Прочитанное сохранено")});top.append(lv)}
  card.append(item,top);card.hidden=true; // пока идёт — в «Моих расписаниях»; закончился — в архиве («Библиотека» внизу)
}
// подсказка на главной основного расписания: «Сейчас идёт челлендж»
function renderChPromo(){
  let p=$("chPromo");const hide=(()=>{try{return localStorage.getItem("ogonek-chpromo-x")==="1"}catch(e){return false}})();
  if(!p){const tc=$("testaments")&&$("testaments").closest(".card");if(!tc)return;p=el("section","chpromo");p.id="chPromo";p.dataset.page="home";p.dataset.ch="1";tc.after(p)}
  const show=!confClosed()&&!tracks().conf&&!hide;p.hidden=!show;if(!show)return;p.textContent="";
  const go=el("button","chpgo");go.type="button";go.append(icoEl("mount"));const tx=el("span","chptx");tx.append(el("i",null,"Сейчас идёт челлендж"),el("b",null,"«Божья гора» — к конференции школьников"),el("span",null,"до 28 октября · "+confDaysLeft()+" "+plural(confDaysLeft(),"день","дня","дней")));go.append(tx,el("span","chparr","›"));
  go.addEventListener("click",()=>{setPage("plan");setSchedView("conf")});
  const x=el("button","chpx","×");x.type="button";x.setAttribute("aria-label","Скрыть");x.addEventListener("click",()=>{try{localStorage.setItem("ogonek-chpromo-x","1")}catch(e){}p.hidden=true});
  p.append(go,x);
}
window.confOpenChallenges=()=>{setPage("plan");setSchedView("conf")};



/* ---------- Нижние вкладки, как в Duolingo: главная разгружена, остальное — по разделам ---------- */
const PAGES_SPB=[["home","home","Главная"],["friends","friends","Друзья"],["awards","lib","Моя библиотека","Книги"],["plan","plan","Расписания","График"]];
let curPage=(()=>{try{return sessionStorage.getItem("ogonek-page")||"home"}catch(e){return "home"}})();
function pagesSetup(){
  if(pagesSetup.done)return;pagesSetup.done=true;
  const tag=(node,p)=>{if(node)node.dataset.page=p};
  tag($("testaments")&&$("testaments").closest(".card"),"home");tag($("appTabs"),"home");
  [$("testaments")&&$("testaments").closest(".card"),$("quizCard")].forEach(n=>{if(n)n.dataset.ch="1"});
  [$("testaments")&&$("testaments").closest(".card"),$("quizCard"),$("calendarCard"),$("progCard"),$("awardsCard"),$("guideOpen")].forEach(n=>{if(n)n.dataset.spb="1"});
  ["quizCard","pathCard","confCard","installCard"].forEach(id=>tag($(id),"home"));
  ["friendsCard","inviteCard"].forEach(id=>tag($(id),"friends"));
  tag($("libraryInline"),"awards");
  ["libCard","awardsCard"].forEach(id=>tag($(id),"profile"));
  ["schedule","scheduleDraftCard","calendarCard"].forEach(id=>tag($(id),"plan"));
  // «Прогресс плана» — в «План», «Как это работает» — в «Ещё»
  const prog=$("progCard"),how=$("howCard"),f2=prog&&prog.closest(".fold2");
  if(f2){f2.before(prog);f2.after(how);f2.remove()}tag(prog,"plan");tag(how,"profile"); // раздела «Ещё» больше нет — «Как это работает» и «Впервые читаете Библию?» в «Библиотеке»
  
  tag($("guideOpen"),"profile");
  tag(document.querySelector(".app>.foot"),"home");
  try{libLayout()}catch(e){console.warn(e)}
  // друзья без входа — подсказка
  const fe=el("section","card fempty");fe.id="friendsEmpty";fe.dataset.page="friends";
  fe.append(el("h2",null,"Друзья"),el("p","muted",""));$("friendsCard").before(fe);
  // заголовок раздела
  const ph=el("h2","pagehead");ph.id="pageHead";($("appTabs")||document.querySelector(".app>.top")).after(ph);
}
// путь по умолчанию показывает меня: при открытии главной и смене вкладок
function pathCenterMe(smooth){const pb=$("pathBox");if(!pb||!pb.offsetParent)return;
  const row=pb.querySelector(".my-stop");if(row)return centerRoadDay(row,smooth);
  const me=document.querySelector("#path .pperson.me circle");
  if(!me){if(pathModeConf())pb.scrollTop=pb.scrollHeight;return}
  const y=Number(me.getAttribute("cy"))*pathZoom,x=Number(me.getAttribute("cx"))*pathZoom;
  pb.scrollTo({top:Math.max(0,y-pb.clientHeight/2),left:Math.max(0,x-pb.clientWidth/2),behavior:smooth&&!reduceMotion()?"smooth":"instant"})}
function pathFocusSoon(){const pb=$("pathBox");if(pb){delete pb.dataset.touched;delete pb.dataset.ctouched}
  requestAnimationFrame(()=>requestAnimationFrame(()=>pathCenterMe(false)));setTimeout(()=>pathCenterMe(false),250)}
function setPage(p){const previous=curPage;if(p==="plan"){schedView="";schedGroupView="";const draftCard=$("scheduleDraftCard");if(draftCard)draftCard.open=false;}
  curPage=p;try{sessionStorage.setItem("ogonek-page",p)}catch(e){}applyPage();window.scrollTo({top:0});if(p==="home"){if($("pathCard").open)renderPath();pathFocusSoon();positionReadingMaps(document)}
  if(previous!==curPage)window.dispatchEvent(new CustomEvent("vslove:section-page",{detail:curPage}));
}

/* ---------- настройки уведомлений: напоминания (если огонёк ещё не горит) и уведомления от друзей ----------
   cfg = {on, times:[{h,on}], friends}. Сохранение — через opts.save (auth.js пишет в push/{uid}: hours[], friends, on). */
const NT_DEF={on:true,times:[{h:14,on:true},{h:22,on:true}],friends:true};
function ntLoad(){try{const c=JSON.parse(localStorage.getItem("ogonek-notify")||"null");if(c&&Array.isArray(c.times))return c}catch(e){}return JSON.parse(JSON.stringify(NT_DEF))}
function ntHours(c){return c.on?[...new Set(c.times.filter(t=>t.on).map(t=>t.h))].sort((a,b)=>a-b):[]}
function ntPart(h){return h<5?"ночью":h<12?"утром":h<17?"днём":"вечером"}
function ntText(c){const hs=ntHours(c);if(!hs.length)return "выключены";return hs.map(h=>h+":00").join(", ")}
function openNotify(opts){
  try{ntSeen()}catch(e){}
  opts=opts||{};let c=ntLoad(),adding=false;
  const modal=el("div","fmodal ntmodal"),sh=el("div","fsheet ntsheet menu-page");sh.setAttribute("role","dialog");sh.setAttribute("aria-modal","true");sh.setAttribute("aria-label","Уведомления");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};document.addEventListener("keydown",esc);
  modal.addEventListener("click",e=>{if(e.target===modal)close()});
  const sw=(on,fn,label)=>{const l=el("label","ntsw");const i=document.createElement("input");i.type="checkbox";i.checked=!!on;i.setAttribute("aria-label",label);i.addEventListener("change",()=>fn(i.checked));l.append(i,el("span"));return l};
  let saveT=0;const save=()=>{try{localStorage.setItem("ogonek-notify",JSON.stringify(c))}catch(e){}clearTimeout(saveT);saveT=setTimeout(()=>{Promise.resolve(opts.save&&opts.save(c,ntHours(c))).then(()=>toast(ntHours(c).length?"Сохранено · напомню в "+ntText(c):"Напоминания выключены")).catch(()=>toast("Не удалось сохранить. Проверьте интернет."))},500)};
  function draw(){
    sh.textContent="";
    const hd=el("div","fhead");const tt=el("h2",null,"Уведомления");
    const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);hd.append(tt,x);sh.append(hd);
    // разрешение на телефоне
    const st=opts.status?opts.status():"granted";
    if(st!=="granted"){const b=el("div","ntperm");
      b.append(el("p",null,st==="unsupported"?"Этот браузер не присылает уведомления. На iPhone — добавьте «В Слове» на экран «Домой» и откройте оттуда.":st==="denied"?"Уведомления запрещены в настройках телефона. Разрешите их для приложения «В Слове» — и напоминания заработают.":"Чтобы напоминания приходили, разрешите уведомления на этом телефоне."));
      if(st==="default"){const go=el("button","btn-main","Разрешить уведомления");go.type="button";go.addEventListener("click",async()=>{try{await (opts.ask&&opts.ask())}catch(e){}draw()});b.append(go)}
      sh.append(b)}
    // главный выключатель
    const main=el("div","ntrow ntmain");const mt=el("div","nttx");mt.append(el("b",null,"Напоминать о чтении"),el("small",null,c.on?"Напомню в "+ntText(c):"Сейчас выключено"));
    main.append(mt,sw(c.on,v=>{c.on=v;save();draw()},"Напоминать о чтении"));sh.append(main);
    // времена
    const box=el("div","ntgroup"+(c.on?"":" off"));box.append(el("div","label","Время напоминаний"));
    c.times.slice().sort((a,b)=>a.h-b.h).forEach(t=>{
      const r=el("div","ntrow");const tm=el("div","nttime");tm.append(el("b",null,String(t.h).padStart(2,"0")+":00"),el("small",null,ntPart(t.h)));
      const del=el("button","ntdel","Убрать");del.type="button";del.setAttribute("aria-label","Убрать "+t.h+":00");del.addEventListener("click",()=>{c.times=c.times.filter(z=>z!==t);save();draw()});
      r.append(tm,del,sw(t.on,v=>{t.on=v;save();draw()},"Напоминание в "+t.h+":00"));box.append(r)});
    if(c.times.length<4){
      if(!adding){const add=el("button","ntadd","＋ Добавить время");add.type="button";add.addEventListener("click",()=>{adding=true;draw()});box.append(add)}
      else{const pk=el("div","ntpick");pk.append(el("div","hint","Во сколько напомнить?"));const g=el("div","nthours");
        for(let h=6;h<=23;h++){const b=el("button","nth"+(c.times.some(t=>t.h===h)?" have":""),String(h).padStart(2,"0")+":00");b.type="button";b.disabled=c.times.some(t=>t.h===h);
          b.addEventListener("click",()=>{c.times.push({h,on:true});c.on=true;adding=false;save();draw()});g.append(b)}
        const cn=el("button","linkbtn","Отмена");cn.type="button";cn.addEventListener("click",()=>{adding=false;draw()});pk.append(g,cn);box.append(pk)}}
    sh.append(box);
    // от друзей
    const fr=el("div","ntrow nt-social");const ft=el("div","nttx");ft.append(el("b",null,"От друзей"),el("small",null,"Когда друг воодушевил вас или позвал читать вместе"));
    fr.append(ft,sw(c.friends,v=>{c.friends=v;save()},"Уведомления от друзей"));sh.append(fr);
    // проверка
    if(opts.test){const tb=el("button","btn ntbtn","Прислать пробное уведомление");tb.type="button";tb.addEventListener("click",()=>opts.test(c));sh.append(tb)}
    sh.append(el("p","hint ntfoot","Время указано по часам телефона. Если вы уже читали сегодня, напоминание не придёт."));
  }
  draw();modal.append(sh);document.body.append(modal);
}


/* ---------- фото человека крупно: нажатие на аватар в профиле или в карточке глобуса ---------- */
function bigPhoto(src){return String(src||"").replace(/=s\d+(-c)?$/,"=s640-c").replace(/\/s\d+(-c)?\//,"/s640-c/")}
function photoZoom(src,name,bg,letter,actions=null){
  const old=document.querySelector(".phz");if(old){old.querySelector(".phzx")?.click();old.remove()}
  const prior=document.activeElement;
  const ov=el("div","phz");ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-label",name?"Фото: "+name:"Фото");
  const box=el("div","phzbox");
  let photo=null;
  function setPhoto(src,bg,letter){
    let next;
    if(src){const img=document.createElement("img");img.alt=name||"";img.referrerPolicy="no-referrer";img.src=bigPhoto(src);img.onerror=()=>{if(img.src!==src)img.src=src};next=img}
    else{next=el("div","phzl",(letter||name||"?").trim().charAt(0).toUpperCase());if(bg)next.style.background=bg}
    if(photo)photo.replaceWith(next);else box.prepend(next);
    photo=next;
  }
  setPhoto(src,bg,letter);
  if(name)box.append(el("div","phzn",name));
  if(actions){ov.classList.add("phz-editable");box.append(actions)}
  const x=el("button","phzx","×");x.type="button";x.setAttribute("aria-label","Закрыть");
  const close=()=>{if(ov.classList.contains("out"))return;ov.classList.add("out");setTimeout(()=>ov.remove(),180);document.removeEventListener("keydown",esc,true);if(prior?.isConnected)prior.focus({preventScroll:true})};
  const esc=e=>{if(e.key==="Escape"){e.stopPropagation();close()}};document.addEventListener("keydown",esc,true);
  ov.addEventListener("click",e=>{if(!actions||!actions.contains(e.target))close()});ov.append(box,x);document.body.append(ov);x.focus();
  return (src,bg,letter)=>{if(ov.isConnected&&!ov.classList.contains("out"))setPhoto(src,bg,letter)};
}
document.addEventListener("click",e=>{
  const a=e.target.closest&&e.target.closest(".fhead .favatar,.gmodal .gav");if(!a)return;
  if(a.classList.contains("profile-avatar-action"))return;
  e.stopPropagation();e.preventDefault();
  const img=a.querySelector("img"),host=a.closest(".fhead")||a.parentElement;
  const nm=((host&&host.querySelector("h2,b"))||{}).textContent||"";
  photoZoom(img&&(img.dataset.hq||img.getAttribute("src")),nm.replace(/\s*\(вы\)$/,""),getComputedStyle(a).backgroundColor,a.textContent);
},true);

/* Personal reading statistics: the same private view in both modes. */
function openStatistics(showAwards=false){
  if(document.querySelector(".reading-statistics"))return;
  const engine=window.VSloveReadingStatistics;if(!engine)return;
  const modal=el("div","fmodal"),sheet=el("div","fsheet reading-statistics menu-page");
  sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Статистика чтения");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)},esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  const head=el("div","fhead"),x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.onclick=close;head.append(el("h2",null,"Статистика"),x);sheet.append(head);
  const date=today(),sources=[{schedule:SCHED,progress:state}];
  for(const [id,progress] of Object.entries(state.plans||{})){
    if(id===SCHED.id)continue;
    try{sources.push({schedule:buildSched(progress.def||state.myScheds?.[id]||{id}),progress})}catch(e){}
  }
  const events=engine.collect(sources,date);
  // The library and statistics must use the same completed-reading histories,
  // including repeats on the same day and across different schedules.
  const cycles=shelfReading(),sortByEnd=(a,b)=>(b.history.at(-1)?.end||"").localeCompare(a.history.at(-1)?.end||"");
  const books=[...cycles.books].filter(([,h])=>h.done.length).map(([a,h])=>({a,history:h.done})).sort(sortByEnd);
  // A full Bible pass requires one complete reading of each of the 66 books.
  // Additional readings of individual books count toward the next pass.
  const bibleCycle=shelfTestament(BOOKS.map(b=>b.a),cycles.books),fullPasses=bibleCycle.done.length,currentBooks=bibleCycle.seen.size;
  const biblePercent=Math.round(currentBooks/BOOKS.length*100),cycleTitle=(fullPasses+1)+"-е прочтение Библии";
  const completedMinistry=new Map();
  for(const [id,h] of cycles.ministries)if(h.done.length){const B=msBook(id);if(B)completedMinistry.set(String(id),{B,history:h.done})}
  // Older ministry records may contain completed messages but lack a dated
  // full-book cycle. Keep the completion, without inventing a missing date.
  for(const b of msShelf())if(b.full&&!completedMinistry.has(String(b.id))){
    const dates=[...b.finishedDates.values()].sort();
    completedMinistry.set(String(b.id),{B:b.B,history:[{end:b.finishedDates.size===b.total?(dates.at(-1)||""):""}]});
  }
  const ministry=[...completedMinistry.values()].sort(sortByEnd);
  const metrics=el("div","rs-metrics");
  function tile(icon,value,label){const t=el("div","rs-metric");t.append(icoEl(icon),el("b",null,String(value)),el("span",null,label));return t}
  const bibleTile=tile("book",currentBooks+" / "+BOOKS.length,"Книг Библии");bibleTile.classList.add("rs-bible-metric");
  metrics.append(tile("flame",streak(),"Дней подряд"),tile("star",Math.max(streak(),Number(state.best)||0),"Лучшая серия"),bibleTile,tile("scroll",ministry.length,"Книг служения"));sheet.append(metrics);
  const progress=el("section","rs-section rs-bible-cycle"),pt=el("div","rs-progress-head");pt.append(el("h3",null,cycleTitle),el("b",null,biblePercent+"%"));
  const track=el("div","rs-progress-track"),fill=el("i");fill.style.width=biblePercent+"%";track.append(fill);
  track.setAttribute("role","progressbar");track.setAttribute("aria-label",cycleTitle);track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax",String(BOOKS.length));track.setAttribute("aria-valuenow",String(currentBooks));
  progress.append(pt,track);
  if(fullPasses)progress.append(el("p","rs-completed-passes","Полных прочтений: "+fullPasses));
  sheet.append(progress);
  const chart=el("section","rs-section"),ch=el("div","rs-chart-head"),tabs=el("div","rs-tabs");ch.append(el("h3",null,"Темп чтения"),tabs);chart.append(ch);
  const graph=el("div","rs-graph"),legend=el("div","rs-legend"),totals=el("div","rs-totals"),caption=el("p","rs-caption"),detail=el("p","rs-chart-detail");detail.setAttribute("aria-live","polite");chart.append(totals,graph,legend,detail,caption);sheet.append(chart);
  for(const [type,label] of [["bible","Библия"],["ministry","Книги служения"]]){const item=el("span");item.append(el("i","rs-dot "+type),el("span",null,label));legend.append(item)}
  let period=30;
  const fmt=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:1});
  function draw(){
    const data=engine.period(events,date,period,add);
    [...tabs.children].forEach(b=>{const on=Number(b.dataset.days)===period;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))});
    totals.replaceChildren();
    for(const [value,label] of [[data.bible,"Отрывков Библии"],[data.active+" / "+period,"Дней чтения"],[fmt(data.average),"Отрывков Библии в день"]]){const t=el("div");t.append(el("b",null,String(value)),el("span",null,label));totals.append(t)}
    graph.replaceChildren();const max=Math.max(1,...data.rows.map(r=>r.bible+r.ministry)),ns="http://www.w3.org/2000/svg";
    const mk=(tag,attrs,txt)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!=null)n.textContent=txt;return n};
    const W=320,H=150,l=28,r=8,top=10,bottom=25,w=W-l-r,h=H-top-bottom,dx=w/period;
    const svg=mk("svg",{viewBox:"0 0 "+W+" "+H,role:"img","aria-label":"Количество отмеченных отрывков по дням"});
    const step=Math.max(1,Math.ceil(max/3)),scale=step*3;
    for(let i=0;i<=3;i++){const y=top+h-i*h/3;svg.append(mk("line",{x1:l,y1:y,x2:W-r,y2:y,stroke:"var(--line)","stroke-width":.8}),mk("text",{x:l-5,y:y+3,"text-anchor":"end",fill:"var(--muted)","font-size":9},i*step))}
    data.rows.forEach((v,i)=>{
      const xx=l+i*dx+dx*.17,bw=dx*.66,bb=v.bible/scale*h,mm=v.ministry/scale*h,y=top+h;
      const g=mk("g",{});g.append(mk("title",{},fmtLong(v.date)+": Библия "+v.bible+", служение "+v.ministry));
      if(bb)g.append(mk("rect",{x:xx,y:y-bb,width:bw,height:bb,rx:Math.min(2,bw/3),fill:"var(--flame)"}));
      if(mm)g.append(mk("rect",{x:xx,y:y-bb-mm,width:bw,height:mm,rx:Math.min(2,bw/3),fill:"var(--link)"}));
      const hit=mk("rect",{x:l+i*dx,y:top,width:dx,height:h,fill:"transparent"});hit.addEventListener("click",()=>{detail.textContent=fmtLong(v.date)+" · Библия: "+v.bible+" · Служение: "+v.ministry});g.append(hit);svg.append(g);
    });
    const indexes=period===7?[0,2,4,6]:[0,Math.floor((period-1)/2),period-1];
    indexes.forEach(i=>{const anchor=i===0?"start":i===period-1?"end":"middle";svg.append(mk("text",{x:l+(i+.5)*dx,y:H-7,"text-anchor":anchor,fill:"var(--muted)","font-size":9},parse(data.rows[i].date).toLocaleDateString("ru-RU",{day:"numeric",month:"short"})))});
    graph.append(svg);detail.textContent=data.active?"Нажмите на столбик, чтобы увидеть день.":"За этот период нет отмеченных отрывков.";
    caption.textContent="Среднее за "+period+" календарных дней, включая дни без чтения. Книги служения: "+data.ministry+" отрывков.";
  }
  for(const n of [7,30,90]){const b=el("button",null,n+" д.");b.type="button";b.dataset.days=String(n);b.setAttribute("aria-label","За "+n+" дней");b.onclick=()=>{period=n;draw()};tabs.append(b)}
  draw();
  if(!window.VSloveReaderMode?.isClassic()){
    const section=el("details","rs-section rs-awards"),hd=el("summary","rs-book-head"),total=awards(),won=total.filter(a=>a.ok).length;
    hd.append(icoEl("awards"),el("h3",null,"Награды"),el("span","rs-count",won+" из "+total.length),el("span","chev"));section.append(hd);
    const badges=$("badges");
    if(badges){const copy=badges.cloneNode(true);copy.removeAttribute("id");section.append(copy)}
    else section.append(el("p","rs-caption","Награды появятся здесь после чтения."));
    section.open=showAwards===true;sheet.append(section);
  }
  function bookList(title,items,make){
    const sec=el("details","rs-section rs-books");const hd=el("summary","rs-book-head");hd.append(el("h3",null,title),el("span","rs-count",String(items.length)),el("span","chev"));sec.append(hd);const body=el("div","rs-book-list");
    if(!items.length)body.append(el("p","rs-caption","Пока нет завершённых книг."));
    for(const b of items){
      const entry=el("details","rs-book-entry"),row=el("summary","rs-book-row"),v=make(b),n=b.history.length;
      const count=el("span","rs-count",n+" "+plural(n,"раз","раза","раз"));
      row.append(icoEl(v.icon),el("b",null,v.name),count,el("span","chev"));entry.append(row);
      const dates=el("div","rs-book-dates");
      for(const h of b.history.slice().reverse())dates.append(el("div",null,h.end?fmtLong(h.end)+(h.archived?" (по расписанию)":""):"Дата не сохранена"));
      entry.append(dates);body.append(entry);
    }
    sec.append(body);sheet.append(sec);return sec;
  }
  bookList("Прочитанные книги Библии",books,b=>({name:FULL[b.a]||b.a,icon:"readerClassic"}));
  bookList("Прочитанные книги служения",ministry,b=>({name:b.B.t,icon:"scroll"}));
  const history=el("button","rs-history");history.type="button";history.append(icoEl("plan"),el("span",null,"Завершённые расписания"),el("span","rs-count",String(finishedPlans().length)),el("span","chev"));history.onclick=()=>{close();openArchive()};sheet.append(history);
  sheet.append(el("p","rs-caption","Статистика рассчитана по сохранённым отметкам. Одинаковые отрывки, отмеченные в разных расписаниях в один день, учитываются один раз."));
  modal.append(sheet);document.body.append(modal);
}
/* Completed plans and past challenges remain available through statistics. */
function openArchive(){
  openFinished();
  const sh=[...document.querySelectorAll(".pdone-sheet")].pop();if(!sh)return;
  const h=sh.querySelector(".fhead h2");if(h)h.textContent="Завершённые расписания";
  const big=sh.querySelector(".bsbig");if(big)big.before(el("div","label","Прочитанные расписания"));
  try{if(confClosed()){
    sh.append(el("div","label archlab","Челленджи"));
    const c=confSt(),r=confRead(),pct=Math.round(CONF_UNITS.filter(u=>r.has(u.i)).reduce((s,u)=>s+u.w,0)/CONF_VERSES*100);
    const ul=el("ol","fdlist"),li=el("li"),ic=el("span","fdemb");ic.append(icoEl("mount"));
    const tx=el("div");tx.append(el("b",null,"«Божья гора»"),el("span",null,"Исход 19–20 и Псалом 119 · до 28 октября 2026 · "+(c.joined||(c.log||[]).length?"ваш итог "+pct+"%":"вы не участвовали")));
    const b=el("button","fdre","Открыть");b.type="button";b.addEventListener("click",()=>{const m=sh.closest(".fmodal");if(m)m.remove();openConf("read")});
    li.append(ic,tx,b);ul.append(li);sh.append(ul)}}catch(e){console.warn(e)}
}
/* Legacy entry points also lead to the awards section in statistics. */
function openMyAwards(){if(!window.VSloveReaderMode?.isClassic())openStatistics(true)}
function openAllAwards(){
  if(document.querySelector(".all-awards-modal"))return;
  const modal=el("div","fmodal all-awards-modal"),sheet=el("div","fsheet menu-page all-awards-sheet");
  sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Награды");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};const esc=e=>{if(e.key==="Escape")close()};
  modal.addEventListener("click",e=>{if(e.target===modal)close()});document.addEventListener("keydown",esc);
  const head=el("div","fhead"),h=el("h2",null,"Награды"),x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.onclick=close;head.append(h,x);
  const all=awards(),won=all.filter(a=>a.ok).length;
  const summary=el("p","hint all-awards-summary","Получено "+won+" из "+all.length);
  const source=$("badges"),list=source?source.cloneNode(true):el("div","badges");
  list.removeAttribute("id");list.classList.add("all-awards-list");
  sheet.append(head,summary,list);modal.append(sheet);document.body.append(modal);x.focus();
}
/* «Библиотека»: Мои книги → Достижения → Как читать Библию — одинаковые строки с иконками */
function libLayout(){
  if(libLayout.done)return;libLayout.done=true;
  // Старая кнопка библиотеки и награды сохраняются в DOM для счётчиков
  // и получения наград, но не отображаются на книжной вкладке.
  const oldLib=$("libCard"),awards=$("awardsCard");
  if(oldLib)oldLib.dataset.page="profile";
  if(awards)awards.dataset.page="profile";
  const guide=$("guideOpen"),how=$("howCard");
  if(guide)guide.dataset.page="profile";
  if(how)how.dataset.page="profile";
  // Архив теперь открывается через имя читателя; из библиотеки удаляем.
  const oldArchive=$("archCard");if(oldArchive)oldArchive.remove();
  const oldProgress=document.querySelector(".lprog");if(oldProgress)oldProgress.remove();
}
function showInlineLibrary(){
  if(!$("libraryInline"))return;
  openBooks(null,null,null,true);
}
function navIcon(name){
  const key=window.VSloveReaderMode?.isClassic()?"classic-"+name:name;
  const svg=$("navIcons").content.querySelector('[data-icon="'+key+'"]');
  const icon=el("span","bni ico");
  icon.setAttribute("aria-hidden","true");
  icon.append(svg.cloneNode(true));
  return icon;
}
function applyPage(){
  pagesSetup();
  const list=PAGES_SPB;
  const classic=window.VSloveReaderMode?.isClassic();
  if(!list.some(x=>x[0]===curPage)||curPage==="quiz"||curPage==="games")curPage="home";

  document.querySelectorAll(".app>[data-page]").forEach(n=>n.classList.toggle("pg-off",n.dataset.page!==curPage));
  if(document.body.dataset.page!==curPage){
    document.body.dataset.page=curPage;
    syncTheme();
  }
  if(curPage==="awards")try{showInlineLibrary()}catch(e){console.warn("Could not render inline library",e)}
  const ph=$("pageHead");const it=list.find(x=>x[0]===curPage);ph.hidden=true;const h1=document.querySelector(".app>.top .brand h1");if(h1)h1.textContent=curPage==="home"?"В Слове":it[2];
  // друзья: если вход не выполнен — подсказка вместо пустоты
  const fe=$("friendsEmpty");if(fe){let was=false;try{was=!!localStorage.getItem("ogonek-owner")}catch(e){}const has=!$("friendsCard").hidden||was;fe.hidden=has;const login=$("loginTop"),can=login&&!login.hidden;
    fe.querySelector("p").textContent=classic?"Войдите через Google, чтобы добавлять друзей и видеть их прогресс.":can?"Войдите через Google (кнопка вверху), чтобы добавлять друзей, видеть их на пути и воодушевлять друг друга.":"Друзья доступны в приложении «В Слове» после входа через Google."}
  try{renderConfFriendsCard()}catch(e){console.warn(e)}
  const nav=$("botNav");if(!nav)return;
  // Preserve the buttons across page changes so both highlights can fade together.
  const mode=window.VSloveReaderMode?.get()||"advanced";
  if(nav.dataset.mode!==mode){
    const friends=$("friendsCard"), invite=$("inviteCard");
    if(classic)friends.before(invite);else $("howCard").after(invite);
    $("friendCode").placeholder=classic?"Код, почта или ID":"Код, почта или ID друга";
    $("addFriend").textContent=classic?"Найти":"Добавить";
    buildBottomNav(nav,list);
    nav.dataset.mode=mode;
  }
  globeWatch();
  try{applyNoPlan()}catch(e){}
  // iPhone: принудительная перерисовка иконок панели после смены вкладки
  requestAnimationFrame(()=>{nav.querySelectorAll(".bni svg").forEach(v=>{v.style.opacity=".99";requestAnimationFrame(()=>{v.style.opacity=""})})});
}
function buildBottomNav(nav,list){
  nav.textContent="";
  list.forEach(([p,icon,label,short])=>{const b=el("button","bn");b.type="button";b.dataset.navPage=p;b.setAttribute("aria-label",label);
    b.append(navIcon(icon),el("span","bnl",short||label));
    b.addEventListener("click",()=>{const G=window.OgonekGlobe;if(G&&G.isOpen&&G.isOpen())G.close();closeGem();setPage(p)});nav.append(b);
    // глобус читателей — в центре нижней панели, открывается поверх любой страницы
    if(p==="friends"&&!window.VSloveReaderMode?.isClassic()){const gb=el("button","bn bnglobe");gb.type="button";gb.setAttribute("aria-haspopup","dialog");gb.setAttribute("aria-label","Глобус читателей");gb.append(navIcon("globe"),el("span","bnl","Глобус"));
      gb.addEventListener("click",()=>{const G=window.OgonekGlobe;if(G&&G.isOpen&&G.isOpen())return;closeGem();if(window.ogonekOpenGlobe)window.ogonekOpenGlobe();else toast("Глобус читателей откроется после входа через Google")});nav.append(gb)}
    if(p==="awards"&&!window.VSloveReaderMode?.isClassic()){
      const gb=el("button","bn bntreasures");gb.id="gemNav";gb.type="button";gb.setAttribute("aria-label","Сокровища");
      gb.append(navIcon("gems"),el("span","bnl","Сокровища"));
      // Повторное нажатие на активный раздел не возвращает на предыдущую страницу и не прерывает тест.
      gb.addEventListener("click",()=>{if(document.querySelector(".fmodal.gmodal"))return;openGemMenu(gb)});nav.append(gb);
    }});
}

/* ---------- Защита серии ----------
   1) В «Расписании» прошлые дни нельзя отметить или снять задним числом: снять можно только сегодняшнюю отметку.
      (Раньше нажатие на зелёный кружок прошлого дня удаляло запись вместе с датой, и при повторной отметке
      день засчитывался как сегодняшний — из-за этого пропадали дни серии.)
   2) «Вернуть серию»: если серия прервалась на 1–3 дня, а отрывки этих дней уже прочитаны, можно один раз
      в 30 дней закрыть пропуск — покрытые чтением дни отмечаются в календаре. */
function schedCheck(c,k,p,done){
  const tp=todayP(),t=today(),lg=state[k].log.find(x=>x.p===p);
  if(done){
    if(lg&&lg.d===t&&p>=tp){c.addEventListener("click",()=>unmark(k,p));return}
    c.classList.add("locked");c.title="Прочитано "+(lg?parse(lg.d).toLocaleDateString("ru-RU",{day:"numeric",month:"long"}):"раньше");
    c.addEventListener("click",()=>toast("Эта отметка уже сохранена"+(lg?" за "+parse(lg.d).toLocaleDateString("ru-RU",{day:"numeric",month:"long"}):"")+" — снять её нельзя"));return}
  if(p<tp){c.classList.add("past");c.addEventListener("click",()=>toast("Задним числом отметить нельзя. Прочитайте отрывок и нажмите «"+readLabel()+"» на главной — он засчитается сегодня"));return}
  markOnTap(c,null,()=>complete(k,p));
}
function repairInfo(){
  const s=withFrozen(anySet()),t=today();let cur=s.has(t)?t:add(t,-1);
  while(s.has(cur))cur=add(cur,-1);
  const gap=[];while(!s.has(cur)&&gap.length<4&&cur>=PLAN_START){gap.push(cur);cur=add(cur,-1)}
  if(!gap.length||gap.length>3||!s.has(cur))return null;
  let before=0,c2=cur;while(s.has(c2)){before++;c2=add(c2,-1)}
  const auto=gap.length===1&&gap[0]===add(t,-1); // пропущен только вчерашний день — вернётся сама, без ограничений
  if(!auto){if(before<2)return null;const last=(state.repairs||[]).slice(-1)[0];if(last&&dayNo(t)-dayNo(last)<30)return null}
  const ok=gap.every(d=>{const i=planIdx(d);return i>=0&&KEYS.every(k=>readSet(k).has(Math.min(i,DAYS-1)))});
  return {gap:gap.reverse(),before,ok,auto};
}
/* Дополнительные отрывки закрывают пропуски автоматически. */
function autoRepair(){
  const n=repaidDays().size,was=state.repN||0;if(n===was)return false;
  state.repN=n;if(n>was){const st=streak();state.best=Math.max(state.best||0,st);
    /* The restored streak is visible in the hero without a popup. */}
  save();return false;
}
$("homeStreak").onclick=()=>{
  const dialog=$("seriesHelp");
  dialog.showModal();
  dialog.scrollTop=0;
};
function renderRepair(){
  const box=$("streakRepair"),label=$("seriesLabel");
  $("seriesRules").textContent="Можно восстановить до "+REPAIR_MAX+" пропущенных дней подряд. Срок восстановления каждого дня — "+REPAIR_WIN+" дней с даты пропуска.";
  const g=streakGap(),hf=$("heroFlame");
  const recovering=!!(g&&g.ok),num=$("streak"),word=$("streakWord");
  label.textContent=recovering?"Восстановить серию · "+g.closed+" из "+g.gap.length:"О серии";
  if(hf)hf.classList.toggle("smolder",!!g?.ok&&hf.classList.contains("off"));
  num.closest(".streakline").classList.toggle("streak-recovering",recovering);
  const current=streak();
  num.style.setProperty("--digits",String(current).length);
  num.textContent=current;word.textContent=plural(current,"день подряд","дня подряд","дней подряд");
  const fmt=d=>parse(d).toLocaleDateString("ru-RU",{day:"numeric",month:"long"});
  // наверстать уже нельзя: несколько дней после перерыва — спокойное «начнём снова» с рекордом
  if(g&&!g.ok){const end=g.gap[g.gap.length-1],best=Math.max(state.best||0,streak());
    if(dayNo(today())-dayNo(end)<=3&&best>1){box.hidden=false;box.textContent="";box.classList.add("srnew");
      const tx=el("div","srtx");tx.append(el("b",null,"Начнём снова"),el("span",null,"Ваш рекорд — "+best+" "+plural(best,"день","дня","дней")+" подряд. Читайте каждый день — и огонь снова разгорится."));box.append(tx);return}
    box.hidden=true;return}
  box.classList.remove("srnew");
  box.hidden=!g;if(!g)return;box.textContent="";
  const n=g.gap.length,need=g.remaining;
  const days=n===1?fmt(g.gap[0]):fmt(g.gap[0])+" – "+fmt(g.gap[n-1]);
  const dueTxt=g.due===today()?"сегодня до конца дня":"не позднее "+fmt(g.due);
  const tx=el("div","srtx");
  tx.append(el("b",null,"Пропуск за "+days+" · восстановлено "+g.closed+" из "+n),
    el("span",null,"Прочитайте "+need+" "+plural(need,"дополнительный отрывок","дополнительных отрывка","дополнительных отрывков")+" "+dueTxt+". Серия восстановится автоматически."));
  box.append(tx);
}

// в последний день двухлетнего плана отрывка из Нового Завета нет (Откровение уже дочитано) — засчитываем его сам
function fillBlankDays(){let ch=false;KEYS.forEach(k=>{const r=new Set(state[k].read);PLAN.forEach((d,p)=>{if(!d[T[k].ri]&&!r.has(p)&&(p===0||r.has(p-1))){state[k].read.push(p);r.add(p);ch=true}})});return ch}
render=(f=>function(){try{if(fillBlankDays())save()}catch(e){}if(!render.busy){render.busy=true;try{if(autoRepair()){render.busy=false;return render.apply(this,arguments)}}catch(e){console.warn(e)}render.busy=false}const res=f.apply(this,arguments);try{confRenderCard()}catch(e){console.warn(e)}try{applyPage()}catch(e){}return res})(render);
try{confRenderCard()}catch(e){console.warn(e)}
try{applyAppMode()}catch(e){console.warn(e)}
try{pathFocusSoon();window.addEventListener('load',()=>setTimeout(()=>{const pb=$('pathBox');if(pb&&!pb.dataset.touched&&!pb.dataset.ctouched)pathCenterMe(false)},300))}catch(e){}

/* ---------- «Какой стих затронул?»: после нажатия «Отметить» — короткий вопрос; друзья видят стих в профиле и на пути ----------
   state.notes = [{d:"2026-10-23", k:"nt", p:25, v:"Мф. 10:31", w:"пара слов"}] — новые сверху, не больше 60.
   Спрашиваем один раз в день: если сегодня стих уже записан или нажато «Пропустить» — больше не спрашиваем. */
const NOTE_MAX=60, NOTE_W=1000;
function notesList(){if(!Array.isArray(state.notes))state.notes=[];return state.notes}
function verseAskedToday(m){const t=today();return m?notesList().some(n=>n.d===t&&n.m)||state.msSkip===t:notesList().some(n=>n.d===t&&!n.m)||state.verseSkip===t}
// стихи отрывка для кнопок (число стихов в главах — из BOOKS): «10:26–42», «9:35–10:5», «5:3», «7», «2–4»
function msOf(id){try{const d=id?xDef(id):SCHED.def;return d&&d.ms?msBook(d.ms):null}catch(e){return null}}
function keepText(v){return String(v||"").replace(/\r/g,"").replace(/^\s*\n/,"").replace(/\s+$/,"").slice(0,NOTE_W)}
function askVerse(k,p,x0,xid,man){
  const x=x0||part(k,p);if(!x||!x.book)return;
  if(x.segments){if(noteToday()||(!man&&verseAskedToday())||document.querySelector(".fmodal"))return;const modal=el("div","fmodal vmodal"),sheet=el("div","fsheet vsheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-label","Выберите книгу");const close=()=>{modal.remove();document.removeEventListener("keydown",esc)},esc=e=>{if(e.key==="Escape")close()};const head=el("div","fhead"),b=el("button","fclose","×");b.type="button";b.onclick=close;head.append(el("h2",null,"Из какой книги стих?"),b);sheet.append(head);x.segments.forEach(y=>{const a=el("button","btn-main",refStr(y));a.type="button";a.onclick=()=>{close();askVerse(k,p,y,xid,man)};sheet.append(a)});modal.append(sheet);modal.addEventListener("click",e=>{if(e.target===modal)close()});document.body.append(modal);document.addEventListener("keydown",esc);return}
  if(x.url)return askMinistry(k,p,x,xid,man); // книги служения и Жизнеизучение — «Что затронуло?»
  if(noteToday(k,p,false))return;
  if((!man&&verseAskedToday())||document.querySelector(".fmodal"))return;
  const ref=refStr(x), vc=verseChips(x.book,x.ref), multi=vc.groups.length>1, first=vc.groups[0]&&vc.groups[0].list[0];
  const modal=el("div","fmodal vmodal"),sheet=el("div","fsheet vsheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Какой стих затронул?");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};
  const skip=()=>{if(!man){state.verseSkip=today();save()}close()};
  const esc=e=>{if(e.key==="Escape")skip()};document.addEventListener("keydown",esc);
  modal.addEventListener("click",e=>{if(e.target===modal)skip()});
  const head=el("div","vhead");head.append(el("h2",null,"Какой стих затронул?"),el("div","vref",ref));
  const prev=el("div","vprev");prev.hidden=true; // текст выбранного стиха
  const chips=el("div","vchips");let picked="";
  const inp=document.createElement("input");inp.type="text";inp.id="verseIn";inp.className="vin";inp.inputMode="text";inp.autocomplete="off";
  inp.placeholder="Стих, например "+(first||(vc.ch?vc.ch+":1":"3:16"));inp.setAttribute("aria-label","Стих");
  vc.groups.forEach(g=>{if(multi)chips.append(el("span","vchap","Глава "+g.c));
    g.list.forEach(v=>{const b=el("button","vchip",v.split(":")[1]);b.type="button";b.title=x.book+" "+v;b.dataset.v=v;b.addEventListener("click",()=>pickV(v));chips.append(b)})});
  // выбранный стих подсвечен; стрелками в окошке — к соседним стихам (подсветка идёт следом)
  function pickV(v){picked=v;inp.value=v;chips.querySelectorAll(".vchip").forEach(c=>c.classList.toggle("on",c.dataset.v===v));upd();showVerseIn(prev,x.book,v,pickV)}
  inp.addEventListener("input",()=>{picked="";chips.querySelectorAll(".vchip").forEach(c=>c.classList.remove("on"));upd()});
  const ta=document.createElement("textarea");ta.id="verseWords";ta.className="vwords";ta.maxLength=NOTE_W;ta.rows=3;ta.addEventListener("blur",()=>ta.classList.toggle("big",!!ta.value.trim()));ta.placeholder="Пара слов: чем коснулся этот стих (можно не писать)";ta.setAttribute("aria-label","Пара слов");
  const cnt=el("small","hint vcnt","0 / "+NOTE_W);ta.addEventListener("input",()=>{cnt.textContent=ta.value.length+" / "+NOTE_W;upd()});
  const go=el("button","btn-main","Сохранить стих");go.type="button";
  const no=el("button","linkbtn",man?"Закрыть":"Пропустить");no.type="button";no.addEventListener("click",skip);
  function upd(){go.disabled=!inp.value.trim()}
  go.addEventListener("click",()=>{
    const v=normVerse(inp.value,vc.ch);if(!v){inp.focus();return}
    const n={d:today(),k,p,v:x.book+" "+v,w:keepText(ta.value)};
    notesList().unshift(n);state.notes=state.notes.slice(0,NOTE_MAX);save();close();
    try{render()}catch(e){}try{renderPath()}catch(e){}
    const r=go.getBoundingClientRect();try{burst(innerWidth/2,innerHeight-160,40)}catch(e){}
    toast("Стих сохранён — его увидят на пути, в профиле и на глобусе");
  });
  upd();
  const lab=(t,id)=>{const l=el("label","vlab",t);if(id)l.htmlFor=id;return l};
  sheet.append(head);
  if(vc.groups.length)sheet.append(lab("Нажмите на номер стиха — он откроется ниже"),chips,prev);
  if(!vc.groups.length)sheet.append(lab("Впишите стих","verseIn"),inp);
  sheet.append(lab("Пара слов","verseWords"),ta,cnt,go,el("small","hint vwho","Стих виден до конца дня — друзьям и всем на глобусе. Ваши слова — только друзьям."),no);
  modal.append(sheet);document.body.append(modal);
}
const MS_REACT=[["🔥","Зажгло"],["💡","Открылось новое"],["❤️","Тронуло сердце"],["🙏","Помолился"]];
function askMinistry(k,p,x,xid,man){
  if((!man&&verseAskedToday(true))||noteToday(k,p,true)||document.querySelector(".fmodal"))return;
  const B=msOf(xid),bt=B?B.t:(xid?xName(xid):SCHED.name)||"Книга служения",unit=x.book.replace(/,$/,"");
  const modal=el("div","fmodal vmodal"),sheet=el("div","fsheet vsheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Что затронуло?");
  const close=()=>{modal.remove();document.removeEventListener("keydown",esc)};
  const skip=()=>{if(!man){state.msSkip=today();save()}close()};
  const esc=e=>{if(e.key==="Escape")skip()};document.addEventListener("keydown",esc);
  modal.addEventListener("click",e=>{if(e.target===modal)skip()});
  const head=el("div","vhead");head.append(el("h2",null,"Что затронуло?"),el("div","vref",bt+" · "+unit+(x.title?" «"+x.title+"»":"")));
  const chips=el("div","vchips vreact");let picked=null;
  MS_REACT.forEach(r=>{const b=el("button","vchip vrc",r[0]+" "+r[1]);b.type="button";b.addEventListener("click",()=>{picked=picked===r?null:r;chips.querySelectorAll(".vchip").forEach(c=>c.classList.toggle("on",c===b&&!!picked));upd()});chips.append(b)});
  const ta=document.createElement("textarea");ta.id="msWords";ta.className="vwords";ta.maxLength=NOTE_W;ta.rows=3;ta.addEventListener("blur",()=>ta.classList.toggle("big",!!ta.value.trim()));ta.placeholder="Мысль или фраза из чтения, которая затронула";ta.setAttribute("aria-label","Что затронуло");
  const cnt=el("small","hint vcnt","0 / "+NOTE_W);ta.addEventListener("input",()=>{cnt.textContent=ta.value.length+" / "+NOTE_W;upd()});
  const go=el("button","btn-main","Сохранить");go.type="button";
  const no=el("button","linkbtn",man?"Закрыть":"Пропустить");no.type="button";no.addEventListener("click",skip);
  function upd(){go.disabled=!picked&&!ta.value.trim()}
  go.addEventListener("click",()=>{
    const t=keepText(ta.value),w=((picked?picked[0]+" "+picked[1]:"")+(picked&&t?" · ":"")+t).slice(0,NOTE_W);if(!w)return;
    const n={d:today(),k,p,m:1,v:bt,r:unit+(x.title?" «"+x.title+"»":""),w};
    notesList().unshift(n);state.notes=state.notes.slice(0,NOTE_MAX);save();close();
    try{render()}catch(e){}try{renderPath()}catch(e){}try{burst(innerWidth/2,innerHeight-160,40)}catch(e){}
    toast("Сохранено — друзья увидят, что вас затронуло");
  });
  upd();
  const lab=(t,id)=>{const l=el("label","vlab",t);if(id)l.htmlFor=id;return l};
  sheet.append(head,lab("Ваша реакция"),chips,lab("Пара слов (можно не писать)","msWords"),ta,cnt,go,el("small","hint vwho","Видно до конца дня — друзьям и всем на глобусе. Ваши слова — только друзьям."),no);
  modal.append(sheet);document.body.append(modal);
}
// показать вопрос, когда на экране нет праздника, сундука и других окон
function askVerseSoon(k,p,delay,x0,xid){
  return; // 08.11: окно больше не всплывает после отметки чтения — стих отмечают кнопкой «❞ Стих» у отрывка
  const x=x0||part(k,p);if(!x||!x.book||verseAskedToday(!!x.url))return;let tries=0;
  const tick=()=>{if(++tries>80)return;
    const busy=!$("celebrate").hidden||($("chest")&&!$("chest").hidden)||document.querySelector(".fmodal,.bkcel,.celov");
    if(busy)return setTimeout(tick,400);askVerse(k,p,x0,xid)};
  setTimeout(tick,delay||1400);
}
function noteToday(){return notesList().some(n=>n&&n.d===today())} // 09.11: делимся одним — стих или мысль, один раз за день
const RV={};
function rvBook(book){const sl=SLUG[book];if(!sl)return Promise.reject(new Error("нет книги"));
  if(!RV[sl])RV[sl]=fetch("rv/"+sl+".json",{cache:"force-cache"}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).catch(e=>{delete RV[sl];throw e});return RV[sl]}
function rvText(book,cv){const m=/^(\d+):(\d+)(?:[–-](\d+))?$/.exec(String(cv||"").replace(/\s+/g,""));if(!m)return Promise.reject(new Error("ссылка"));
  return rvBook(book).then(B=>{const ch=B[+m[1]-1]||[],a=+m[2],z=+(m[3]||m[2]),out=[];for(let v=a;v<=z&&v-a<30;v++)if(ch[v-1])out.push([v,ch[v-1]]);if(!out.length)throw new Error("нет стиха");return out})}
// сайт Восстановительного перевода открывается прямо в окошке Огонька, на нужном стихе
function fillVerse(box,book,cv,tall,onClose,onGo){box.hidden=false;box.textContent="";const u=verseUrl(book,cv);
  const go=t=>{if(!t)return;if(onGo)onGo(t);else fillVerse(box,book,t,tall,onClose,onGo)};
  const top=el("div","vptop");const pv=verseNb(book,cv,-1),nx=verseNb(book,cv,1);
  const bp=el("button","vpnav","‹ "+(pv?pv.split(":")[1]:""));bp.type="button";bp.disabled=!pv;bp.setAttribute("aria-label","Предыдущий стих");bp.addEventListener("click",e=>{e.stopPropagation();go(pv)});
  const bn=el("button","vpnav",(nx?nx.split(":")[1]:"")+" ›");bn.type="button";bn.disabled=!nx;bn.setAttribute("aria-label","Следующий стих");bn.addEventListener("click",e=>{e.stopPropagation();go(nx)});
  void bp;void bn; // стрелки и подпись убраны по просьбе — сверху только «Закрыть»
  const a=el("button","vpout","Закрыть ✕");a.type="button";
  a.addEventListener("click",e=>{e.stopPropagation();if(onClose)onClose();else{box.hidden=true;box.textContent=""}});top.append(a);box.append(top);
  // шапку сайта («Мф. 15», стрелки, поиск) прячем — фрейм сдвинут вверх внутри рамки
  const fw=el("div","vpfw"+(tall?" tall":""));const fr=document.createElement("iframe");fr.className="vpframe";fr.src=u;fr.title=book+" "+cv;fr.loading="lazy";fr.referrerPolicy="no-referrer";fw.append(fr);box.append(fw)}
function showVerseIn(box,book,cv,onGo){fillVerse(box,book,cv,false,()=>{box.hidden=true;box.textContent="";const sh=box.closest(".vsheet");if(sh)sh.querySelectorAll(".vchip.on").forEach(c=>c.classList.remove("on"))},onGo)}
// окошко со стихом поверх Огонька (из списка стихов в профиле, на пути, у друзей)
function openVerse(ref){const m=/^(.+?)\s+(\d+:\d+(?:[–-]\d+)?)$/.exec(String(ref||"").trim());if(!m)return;
  const modal=el("div","vpopwrap"),box=el("div","vpop");box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");
  const close=()=>modal.remove();
  modal.addEventListener("click",e=>{if(e.target===modal)close()});const body=el("div","vprev");box.append(body);modal.append(box);document.body.append(modal);fillVerse(body,m[1],m[2],true,close)}
// список стихов — для профиля и для окна с пути
function fmtNoteDay(d){const t=today();if(d===t)return "сегодня";if(d===add(t,-1))return "вчера";return parse(d).toLocaleDateString("ru-RU",{day:"numeric",month:"long"})}
function noteItem(n){const li=el("div","vnote");const top=el("div","vntop");
  const vb=el(n.m?"b":"button",n.m?null:"vlink",n.v);if(!n.m){vb.type="button";vb.addEventListener("click",e=>{e.stopPropagation();openVerse(n.v)})}top.append(vb,el("small",null,fmtNoteDay(n.d)));li.append(top);if(n.r)li.append(el("small","vnr",n.r));if(n.w)li.append(el("p",null,"«"+n.w+"»"));return li}
function notesEl(notes,isMe){
  const td=today();notes=Array.isArray(notes)?notes.filter(n=>n&&n.v&&n.d===td).slice(0,1):[]; // только сегодняшний, один — завтра исчезнет
  if(!notes.length&&!isMe)return null;
  const box=el("div","freading vnotes");box.append(el("span","label","Что затронуло сегодня"));
  if(!notes.length)box.append(el("small","hint","После чтения отметьте, что затронуло, — друзья увидят это до конца дня."));
  notes.forEach(n=>box.append(noteItem(n)));
  return box;
}
function openNotes(name,notes){
  const modal=el("div","fmodal"),sheet=el("div","fsheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
  const close=()=>modal.remove();modal.addEventListener("click",e=>{if(e.target===modal)close()});
  const h=el("div","vhead");const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.addEventListener("click",close);
  const hh=el("div","vheadrow");hh.append(el("h2",null,name),x);h.append(hh,el("div","vref","Что затронуло"));
  sheet.append(h);(notes||[]).slice(0,10).forEach(n=>sheet.append(noteItem(n)));
  modal.append(sheet);document.body.append(modal);x.focus();
}
// стих виден только сегодня (до полуночи) и только последний — как история
function freshNotes(pp){const n=pp.me?notesList():((pathPeople.find(f=>f.id===pp.id)||{}).notes||[]);const t=today();return n.filter(z=>z&&z.v&&z.d===t).slice(0,1)}
function noteBadge(g,pp,x,y){
  const ns=freshNotes(pp);if(!ns.length)return;
  const b=sv("g",{class:"pnote",role:"button","aria-label":"Стих, который затронул"});
  b.append(sv("circle",{cx:x+14,cy:y-14,r:9.5}),sv("text",{x:x+14,y:y-9.5,"text-anchor":"middle"},"❞"));
  b.append(sv("title",{},(pp.me?"Ваш стих: ":(pp.name||"")+": ")+ns[0].v));
  b.addEventListener("click",e=>{e.stopPropagation();openNotes(pp.me?"Ваш стих сегодня":(pp.name||"Друг"),ns)});
  g.append(b);
}

// пока открыт глобус: нижняя панель видна, кнопка-глобус подсвечена, остальные — нет
function syncGlobeNav(){
  const gemsOpen=!!document.querySelector(".fmodal.gmodal");
  const open=!!document.querySelector(".gmodal");
  document.body.classList.toggle("globe-open",open);
  const nav=$("botNav");
  if(!nav)return;
  document.documentElement.style.setProperty("--navh",nav.offsetHeight+"px");
  nav.querySelectorAll(".bn").forEach(button=>{
    const active=open?button.classList.contains(gemsOpen?"bntreasures":"bnglobe"):button.dataset.navPage===curPage;
    if(button.classList.contains("bnglobe"))button.setAttribute("aria-expanded",String(open&&!gemsOpen));
    if(button.classList.contains("bntreasures"))button.setAttribute("aria-expanded",String(gemsOpen));
    button.classList.toggle("on",active);
    if(active)button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
function globeWatch(){
  if(!globeWatch.done){
    globeWatch.done=true;
    new MutationObserver(syncGlobeNav).observe(document.body,{childList:true});
  }
  syncGlobeNav();
}
/* ---------- книга дочитана: праздник с открывающейся книгой и полкой ---------- */
// Use the very same completed reading cycles as the library. Each separate
// completion gets its own celebration, even on the same calendar day.
function bkEvents(cycles=shelfReading()){
  const out=[];
  for(const b of BOOKS){
    const done=cycles.books.get(b.a)?.done||[];
    done.forEach((v,i)=>out.push({bible:b.a,d:v.end,cycle:i+1}));
  }
  const ms=new Map(msShelf().map(o=>[String(o.id),o]));
  for(const [id,h] of cycles.ministries){
    const B=msBook(id);if(!B)continue;
    const o=ms.get(id)||{id,B,total:B.m.length,full:true};
    h.done.forEach((v,i)=>out.push({ms:{...o,first:v.start,last:v.end,full:true},d:v.end,cycle:i+1}));
  }
  // Old paper-book records may have no complete page logs.
  for(const [id,o] of ms)if(o.full&&!cycles.ministries.get(id)?.done.length)out.push({ms:o,d:o.last,cycle:1});
  return out;
}
const bkKey=o=>(o.bible?"b@"+o.bible:"ms@"+o.ms.id)+(o.cycle>1?"@"+o.cycle:"");
function bkSnap(){try{return new Set(bkEvents().map(bkKey))}catch(e){console.warn(e);return new Set()}}
function bkSeen(){
  const d=today();
  // Keep the first-cycle keys compatible with previously acknowledged animations.
  if(!state.bkCel||state.bkCel.d!==d||state.bkCel.v!==2||!Array.isArray(state.bkCel.k))state.bkCel={d,v:2,k:[]};
  return state.bkCel.k;
}
function bkCheck(before,todayOnly=false){
  const done=bkEvents(),seen=new Set(bkSeen());
  for(const o of bkQueue)seen.add(bkKey(o));
  if(bkActive)seen.add(bkKey(bkActive));
  for(const o of done){
    const key=bkKey(o);
    if((!todayOnly||o.d===today())&&!before.has(key)&&!seen.has(key)){seen.add(key);bkQueue.push(o)}
  }
  bkSchedule();
}
function bkRecoverToday(){try{bkCheck(new Set(),true)}catch(e){console.warn(e)}}
function bkSchedule(delay=900){
  if(bkTimer||bkActive||!bkQueue.length)return;
  bkTimer=setTimeout(()=>{bkTimer=0;bkDrain()},delay);
}
function bkDrain(){
  if(bkActive)return;
  // Undo or a state refresh can invalidate a queued celebration.
  const current=bkSnap(),seen=bkSeen();
  bkQueue=bkQueue.filter(o=>!seen.includes(bkKey(o))&&current.has(bkKey(o)));
  if(!bkQueue.length){showChest();celebrateNext();return}
  if(document.hidden||document.documentElement.classList.contains("auth-starting")||!$("celebrate").hidden||!$("chest").hidden||[...document.querySelectorAll(".fmodal,.celov,.bkcel")].some(n=>!n.hidden&&getComputedStyle(n).display!=="none")){bkSchedule(400);return}
  const o=bkActive=bkQueue.shift();
  const after=(ack=true)=>{
    if(ack){const seen=bkSeen();if(!seen.includes(bkKey(o))){seen.push(bkKey(o));try{save()}catch(e){console.warn(e)}}}
    bkActive=null;
    if(bkQueue.length)bkSchedule(350);
    else{showChest();celebrateNext()}
  };
  // A reload before dismissal must not silently consume an unacknowledged book.
  try{bookCelebrate(o,after,bkQueue.length)}
  catch(e){console.warn(e);after(false)}
}
function bookCelebrate(o,after,remaining=0){
  const still=reduceMotion();
  let title,kind,sub,cover,initials,shelf=[],stats=[],word;
  if(o.bible){const b=BOOK[o.bible]||{n:o.bible,v:[],t:"nt"},cycles=shelfReading(),have=shelfLitBooks(cycles),idx=BOOKS.findIndex(x=>x.a===o.bible);
    const testament=cycles.testaments.get(b.t),last=testament?.done.at(-1);
    // Show the completed testament before its separate reset animation.
    if(last?.end===o.d&&o.cycle===testament.done.length)for(const x of BOOKS)if(x.t===b.t)have.add(x.a);
    for(const pending of bkQueue)if(pending.bible)have.delete(pending.bible);
    title=b.n;kind="Книга Библии прочитана!";initials=b.n.replace(/^Евангелие по /,"По ");cover=b.t==="ot"?["#7a3f1f","#b5703a"]:["#1f3a78","#3f67b8"];
    const n=have.size;sub="Книга "+(have.has(o.bible)?n:n+1)+" из 66 на вашей полке";word="";
    const ch=b.v.length,vv=b.v.reduce((a,c)=>a+c,0);const tot=BOOKS.reduce((a,x)=>a+x.v.reduce((q,c)=>q+c,0),0),rdv=BOOKS.filter(x=>have.has(x.a)||x.a===o.bible).reduce((a,x)=>a+x.v.reduce((q,c)=>q+c,0),0),pc=Math.max(1,Math.round(rdv/tot*100));
    stats=[[ch,plural(ch,"глава","главы","глав")],[vv,plural(vv,"стих","стиха","стихов")],[pc,"% Библии"]];
    shelf=BOOKS.map((x,i)=>({on:have.has(x.a)||i===idx,me:i===idx,ot:x.t==="ot"}));
  }else{const m=o.ms,B=m.B;title=B.t;kind=B.k==="ls"?"Жизнеизучение прочитано!":"Книга служения прочитана!";const ls=B.k==="ls";initials=ls?"ЖИ":"";cover=ls?["#173f2b","#2e7a4f"]:["#6d1f2c","#a3343f"];
    const all=msShelf().filter(x=>x.full),n=Math.max(1,all.length+(all.some(x=>x.id===m.id)?0:1));sub=(B.a?B.a+" · ":"")+(n>1?n+"-я прочитанная книга служения":"первая прочитанная книга служения");
    const days=m.first&&m.last?Math.max(1,dayNo(m.last)-dayNo(m.first)+1):0;
    stats=[[m.total,B.k==="ls"?plural(m.total,"сообщение","сообщения","сообщений"):plural(m.total,"глава","главы","глав")],...(days?[[days,plural(days,"день","дня","дней")]]:[]),[n,n===1?"книга":plural(n,"книга","книги","книг")]];
    shelf=Array.from({length:Math.max(8,n+3)},(_,i)=>({on:i<n,me:i===n-1,ms:true}));
  }
  const ov=el("div","bkcel"+(still?" bk-static":""));ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-label",kind);
  ov.style.setProperty("--c1",cover[0]);ov.style.setProperty("--c2",cover[1]);
  const rays=el("div","bkrays"),glow=el("div","bkglow"),cv=document.createElement("canvas");cv.className="bkdust";
  const stage=el("div","bkstage"),book=el("div","bkbook");
  const back=el("div","bkback"),pages=el("div","bkpages"),light=el("div","bklight");
  for(let i=0;i<4;i++){const pg=el("div","bkpg");pg.style.animationDelay=(1.25+i*.16)+"s";pages.append(pg)}
  const cov=el("div","bkcover");const cf=el("div","bkcf"),cb=el("div","bkcb");
  const ib=el("b",(initials||"").length>6?"long":null,initials||"✦");cf.append(el("span","bkcross","✦"),ib,el("i",null,o.bible||title.length>22||initials===title?"":title));cov.append(cf,cb);
  const rp=el("div","bkrp");rp.append(el("b",null,"✦"),el("span",null,o.bible?"Конец книги":"Конец"));book.append(back,pages,rp,light,cov);stage.append(book);
  const txt=el("div","bktxt");
  txt.append(el("div","bkk",kind),el("h2",null,title),el("div","bksub",sub));
  const st=el("div","bkstats");stats.forEach(([v,l],i)=>{const c=el("div");c.style.animationDelay=(2.3+i*.12)+"s";const bnum=el("b",null,"0");bnum.dataset.v=v;if(l[0]==="%"){bnum.dataset.s="%";l=l.slice(2)}c.append(bnum,el("span",null,l));st.append(c)});
  const sh=el("div","bkshelf"+(o.ms?" ms"+(o.ms.B.k==="ls"?" ls":""):""));shelf.forEach(x=>{const s=el("i",(x.on?"on":"")+(x.me?" me":"")+(x.ot?" ot":""));sh.append(s)});
  const go=el("button","btn-main bkgo",remaining?"Следующая книга · ещё "+remaining:"Поставить на полку 📚");go.type="button";
  const nx=el("button","linkbtn bknext",remaining?"Продолжить к следующей книге":"Продолжить чтение");nx.type="button";
  txt.append(st,sh,go,nx);
  ov.append(rays,glow,cv,stage,txt);document.body.append(ov);
  let closed=false;
  if(still){st.querySelectorAll("b").forEach(b=>b.textContent=b.dataset.v+(b.dataset.s||""));const close=()=>{if(closed)return;closed=true;ov.remove();if(!remaining&&document.activeElement===go)setPage("awards");after?.()};go.onclick=close;nx.onclick=close;return}
  vibrate([30,60,30,60,80]);
  // золотая пыль поднимается из открытой книги
  let alive=true;const dpr=Math.min(2,window.devicePixelRatio||1),g=cv.getContext("2d");
  const fit=()=>{cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;if(g)g.setTransform(dpr,0,0,dpr,0,0)};fit();
  const P=[];const t0=performance.now();
  (function frame(now){if(!alive||!g||!ov.isConnected)return;const t=(now-t0)/1000;g.clearRect(0,0,innerWidth,innerHeight);
    const r=book.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height*.45;
    if(t>1.1&&!reduceMotion()){const k=t<2?7:2;for(let i=0;i<k;i++)P.push({x:cx+(Math.random()-.5)*r.width*.9,y:cy+(Math.random()-.5)*20,vx:(Math.random()-.5)*.8,vy:-(1+Math.random()*2.6),r:.8+Math.random()*2.4,l:1,h:Math.random()<.25?"255,255,255":Math.random()<.5?"255,214,120":"255,170,60"})}
    for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx+Math.sin((now/400)+i)*.25;p.y+=p.vy;p.vy*=.995;p.l-=.009;if(p.l<=0){P.splice(i,1);continue}
      g.globalAlpha=p.l;g.fillStyle="rgba("+p.h+",1)";g.shadowColor="rgba(255,190,90,.9)";g.shadowBlur=8;g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fill()}
    requestAnimationFrame(frame)})(t0);
  // салют, когда книга раскрывается
  setTimeout(()=>{if(!alive)return;try{const r=book.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height*.4,110,["#ffc53d","#ffe08a","#fff","#ff9f43",cover[1]])}catch(e){}},1150);
  setTimeout(()=>{if(!alive)return;try{const m=sh.querySelector(".me");if(m){const r=m.getBoundingClientRect();burst(r.left+r.width/2,r.top,40,["#ffc53d","#fff","#ffe08a"],true)}}catch(e){}},3300);
  // счётчики
  setTimeout(()=>{if(!alive)return;st.querySelectorAll("b").forEach(b=>{const v=+b.dataset.v,s=performance.now();(function f(n){const k=Math.min(1,(n-s)/900),e=1-Math.pow(1-k,3);b.textContent=Math.round(v*e)+(b.dataset.s||"");if(k<1&&alive)requestAnimationFrame(f)})(s)})},2300);
  const close=then=>{if(closed)return;closed=true;alive=false;removeEventListener("resize",fit);ov.classList.add("out");setTimeout(()=>{ov.remove();if(then)then();if(after)after()},350)};
  go.addEventListener("click",()=>close(remaining?null:()=>setPage("awards")));
  nx.addEventListener("click",()=>close());
  addEventListener("resize",fit,{once:true});
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&window.__ogLoaded)bkRecoverToday()});
window.ogSetPage=p=>setPage(p);
window.addEventListener("vslove:reader-mode",()=>{cancelReadingSparks();try{applyPage();render()}catch(e){console.warn(e)}});
window.ogOpenEditor=(kind,E,cb,onClose)=>{window.__planPick=cb;window.__planPickClosed=onClose||null;openPlans(kind==="ms"?"ms":"custom",E||undefined)};
window.ogBooks=()=>({books:BOOKS.map(b=>({a:b.a,n:b.n,t:b.t,s:b.s,c:b.v.length})),sections:SECTIONS});
window.ogPlanAdd=d=>{
  if(!d||!d.id)return;
  // Group definitions belong to their own progress record, never to the user's personal schedule catalog.
  const group=isGroupSchedule(d.id);
  if(!group){
    if(state.myScheds&&JSON.stringify(state.myScheds[d.id])===JSON.stringify(d)&&state.extra&&state.extra[d.id])return;
    state.myScheds=state.myScheds||{};state.myScheds[d.id]=d;
  }
  state.plans=state.plans||{};
  const o=state.plans[d.id],same=o&&JSON.stringify(o.def)===JSON.stringify(d);
  const oldPersonal=group&&(state.myScheds||{})[d.id];
  if(group&&same&&state.extra?.[d.id]&&!oldPersonal)return;
  if(!same){
    // Name/icon-only changes must not restart a group's reading history.
    const readingDef=v=>{if(!v)return null;const {name,emb,...rest}=v;return JSON.stringify(rest)};
    if(group&&o&&readingDef(o.def)===readingDef(d))o.def=d;
    else state.plans[d.id]={nt:{log:[],read:[]},ot:{log:[],read:[]},frzDays:[],def:d};
  }
  if(oldPersonal)delete state.myScheds[d.id];
  state.extra=state.extra||{};state.extra[d.id]=true;state.planChosen=true;save();render()
};
window.ogPlanRemove=id=>{if(state.extra&&state.extra[id]){delete state.extra[id];save();render()}};
window.ogPlanPreview=d=>{try{const S=buildSched(d);return {sum:schedSummary(S),first:S.keys.map(k=>refStr(part2(S,k,0))).filter(Boolean).join(" и ")}}catch(e){return null}};
window.ogPlanToday=id=>{try{const S=xS(id);if(!S)return null;const refs=[],urls=[];let done=0,need=0;S.keys.forEach(k=>{const td=xToday(id,k);const p=td.length?td[0].p:xNext(id,k);if(p>=S.plan.length)return;const x=part2(S,k,p);if(!x.book)return;need++;if(td.length)done++;passageSegments(x).forEach(y=>{refs.push(refStr(y));urls.push(chapterUrl(y))})});return {refs,urls,done:need>0&&done===need,any:done>0,rest:need===0}}catch(e){return null}};
window.ogRefresh=()=>{try{render()}catch(e){}};
window.ogPlanMark=id=>{const S=xS(id);if(!S)return;S.keys.forEach(k=>{if(xToday(id,k).length)return;const p=xNext(id,k);if(p<S.plan.length&&part2(S,k,p).book)xMark(id,k,p)})};
window.ogPlanNext=id=>{try{const S=xS(id);if(!S)return null;const refs=[],urls=[];S.keys.forEach(k=>{const p=xNext(id,k);if(p>=S.plan.length)return;const x=part2(S,k,p);if(!x.book)return;passageSegments(x).forEach(y=>{refs.push(refStr(y));urls.push(chapterUrl(y))})});return refs.length?{refs,urls}:null}catch(e){return null}};
window.ogPlanMarkNext=id=>{const S=xS(id);if(!S)return;S.keys.forEach(k=>{const p=xNext(id,k);if(p<S.plan.length&&part2(S,k,p).book)xMark(id,k,p)})};
window.ogPlanUndo=id=>{const S=xS(id);if(!S)return;
  if(!isGroupSchedule(id)){S.keys.forEach(k=>{if(xToday(id,k).length)xUndo(id,k)});return}
  cancelReadingSparks();let changed=false;S.keys.forEach(k=>{changed=xUndoLocal(id,k,false)||changed});
  if(changed)refreshAfterGroupUndo();
};
window.ogChurchMark=()=>{KEYS.forEach(k=>{if(!(state[k].log||[]).some(l=>l.d===today())&&nextP(k)<DAYS)complete(k)})};
window.ogChurchUndo=()=>{KEYS.forEach(k=>{(state[k].log||[]).filter(l=>l.d===today()).map(l=>l.p).forEach(p=>unmark(k,p))})};
window.ogChurch=()=>{if(!churchOn())enableChurch()};
window.ogChurchToday=()=>{const r=[],u=[];let any=false;KEYS.forEach(k=>{const t=(state[k].log||[]).filter(l=>l.d===today());const p=t.length?t[0].p:nextP(k);if(p>=DAYS)return;if(t.length)any=true;passageSegments(part(k,p)).forEach(x=>{r.push(refStr(x));u.push(chapterUrl(x))})});return {refs:r,urls:u,any}};
window.ogAskVerse=()=>{if(state.verseSkip===today())state.verseSkip="";const k=KEYS.find(k=>(state[k].log||[]).some(l=>l.d===today()))||KEYS[0];const l=(state[k].log||[]).filter(l=>l.d===today()).pop();askVerse(k,l?l.p:nextP(k))};
window.Ogonek={
  notesEl, openNotes, photoZoom, ntNew, openNotify, ico:icoEl, ntLoad, ntHours, ntText,
  summary, today, dayLabel, plural, daysWord, DAYS, KEYS, FLAME, burst, vibrate,
  refOf:(k,p)=>refStr(part(k,p)), urlOf:(k,p)=>chapterUrl(part(k,p)),
  // отрывок друга по его расписанию (если он на общем церковном или на том же, что и вы)
  refOfPlan:(id,k,p)=>{const P=id===SCHED.id?PLAN:id==="spb"?PLAN_SPB:null;if(!P)return "";const d=P[Math.max(0,Math.min(p,P.length-1))];return refStr(rowPassage(d,k))},
  urlOfRef:(ref)=>{const book=Object.keys(SLUG).sort((a,b)=>b.length-a.length).find(b=>ref.startsWith(b+" "));return book?chapterUrl({book,ref:ref.slice(book.length).trim()}):""},
  urlOfPlan:(id,k,p)=>{const P=id===SCHED.id?PLAN:id==="spb"?PLAN_SPB:null;if(!P)return "";const d=P[Math.max(0,Math.min(p,P.length-1))];return d[T[k].bi]?chapterUrl({book:d[T[k].bi],ref:d[T[k].ri]}):""},
  onSave:null,
  setPathPeople(list){pathPeople=list||[];renderPath();try{renderConfFriendsCard();renderChallenges()}catch(e){}},
  onPersonClick:null,
  medal(id,size){const a=AWARDS.find(x=>x.id===id);return a?{svg:medalSvg(a,size||40),name:a.name,desc:a.desc}:null},
  setMyPhoto(url){myPathPhoto=url||"";renderPath()},
  fresh, score,
  getState:()=>JSON.parse(JSON.stringify(state)),
  setState(s){state=migrate(s);initSeen();try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}
    if(((state.schedDef&&state.schedDef.id)||"spb")!==SCHED.id){let n=0;try{n=+sessionStorage.getItem("ogonek-sched-reload")||0;sessionStorage.setItem("ogonek-sched-reload",String(n+1))}catch(e){}if(n<2){location.reload();return false}}
    const u=applyFreezes();render();if(u)toast("Серия сохранена благодаря чтению заранее");},
  setRemote(fn){remoteSave=fn},
  progressLoaded(){window.__ogLoaded=true;try{applyNoPlan()}catch(e){}setTimeout(()=>{try{churchRepair()}catch(e){}bkRecoverToday()},60)},
  openPlans:()=>openPlans(), openFinished:(list,who)=>openFinished(list,who), openArchive:()=>openArchive(), openStatistics:()=>openStatistics(), openMyAwards:()=>openMyAwards(), openAllAwards:()=>openAllAwards(), openLibrary:()=>setPage("awards"), finishedCount:()=>(state.finished||[]).length, openPlanEditor:()=>openPlanEditor(), myPlansCount:()=>myPlanList().length, openBooks:(list,who,ministryBooks)=>openBooks(list,who,ministryBooks), booksCount:shelfVisibleCount, awardsTotal:()=>awards().length, planId:SCHED.id, planName:SCHED.name, keysAll:["nt","ot"],
  genderText, profileGender, myText, readLabel, toast
};

})();
