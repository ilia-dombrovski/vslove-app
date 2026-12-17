/* Each stop is one schedule index. Browsing never changes the reading log. */
window.OgonekRoute = function createRoute({el,openSchedule,passage,mapView}) {
  const {today,add,parse,dayNo,daysWord}=window.OgonekDates;
  const byId=id=>document.getElementById(id);
  const themeSwitch=byId("themeSwitch");
  const scheme=matchMedia("(prefers-color-scheme: dark)");
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const dark=()=>document.documentElement.dataset.theme?document.documentElement.dataset.theme==="dark":scheme.matches;
  function showTheme(){
    const label=dark()?"Включить светлую тему":"Включить тёмную тему";
    themeSwitch.title=label;
    themeSwitch.setAttribute("aria-label",label);
    themeSwitch.classList.toggle("dark",dark());
  }
  function toggleTheme(){
    const theme=dark()?"light":"dark";
    document.documentElement.dataset.theme=theme;
    showTheme();
    const url=new URL(location.href);
    url.searchParams.set("theme",theme);
    history.replaceState(history.state,"",url);
  }
  themeSwitch.addEventListener("click",toggleTheme);
  scheme.addEventListener("change",showTheme);
  showTheme();
  themeSwitch.hidden=false;
  const primary=byId("testaments"), section=primary.closest(".reading-main-shell");
  const head=el("div","reading-head"), heading=el("h2","reading-sr","Маршрут");
  const banner=document.querySelector(".reading-banner");
  const planButton=byId("readingPlan"), dayInfo=byId("readingDate");
  planButton.before(el("div","route-kicker","Главное расписание"));
  planButton.after(dayInfo);
  const extras=el("div","route-extras"), road=el("div","route-road");
  const overview=el("div","route-overview");
  const positions=new Map();
  let main, calendarDate, plans=[], expanded=false;
  const quiz=byId("quizCard"), landscape=el("div","route-landscape");
  const extraTitle=el("h2","extra-title","Другие расписания");
  const scene=byId("routeScene").content;
  landscape.append(scene.cloneNode(true));
  banner.querySelector(".reading-banner-copy").append(scene.cloneNode(true));
  // Local time drives the landscape independently of the light/dark theme.
  // Only the URL overrides the local clock.
  const clock=el("label","theme-switch sky-preview");
  clock.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>';
  const preview=el("select");
  preview.id="skyPreview";
  preview.setAttribute("aria-label","Время суток для пейзажа");
  for(const [value,name] of [["","Авто"],["dawn","Рассвет · 06:00–10:00"],["day","День · 10:00–19:00"],["sunset","Закат · 19:00–22:00"],["night","Ночь · 22:00–06:00"]]){
    preview.add(new Option(name,value));
  }
  preview.value=new URLSearchParams(location.search).get("sky")||"";
  if(preview.selectedIndex<0)preview.selectedIndex=0;
  clock.append(preview);
  if(new URLSearchParams(location.search).has("preview"))themeSwitch.before(clock);
  preview.addEventListener("change",()=>selectSky(preview.value));
  function selectSky(value){
    preview.value=value;
    const url=new URL(location.href);
    if(preview.value)url.searchParams.set("sky",preview.value);
    else url.searchParams.delete("sky");
    history.replaceState(history.state,"",url);
    updateSky();
  }
  function updateSky(){
    const now=new Date(),hour=now.getHours();
    preview.options[0].text="Авто · "+now.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
    clock.title=preview.selectedOptions[0].text;
    clock.classList.toggle("manual",!!preview.value);
    const sky=hour<6||hour>=22?"night":hour<10?"dawn":hour<19?"day":"sunset";
    document.documentElement.dataset.sky=preview.value||sky;
  }
  updateSky();
  setInterval(updateSky,60000);
  document.addEventListener("visibilitychange",updateSky);
  const button=(cls,label,fn)=>{
    const b=el("button",cls,label);
    b.type="button";
    b.addEventListener("click",fn);
    return b;
  };
  function appearanceMenu(){
    const group=el("div","trail-appearance");
    group.setAttribute("role","group");
    group.setAttribute("aria-label","Оформление главной");
    const theme=button("umitem trail-theme","Тёмная тема",()=>{
      toggleTheme();
      theme.setAttribute("aria-checked",String(dark()));
    });
    theme.setAttribute("role","menuitemcheckbox");
    theme.setAttribute("aria-checked",String(dark()));
    theme.prepend(themeSwitch.querySelector("svg").cloneNode(true));
    theme.append(el("span","trail-toggle"));
    const time=el("label","umitem trail-time","Время суток");
    const choice=preview.cloneNode(true);
    choice.removeAttribute("id");
    choice.value=preview.value;
    const caption=el("span");
    const refresh=()=>{caption.textContent=choice.selectedOptions[0].text.split(" · ")[0]};
    choice.addEventListener("change",()=>{
      selectSky(choice.value);
      refresh();
    });
    refresh();
    time.prepend(clock.querySelector("svg").cloneNode(true));
    time.append(caption,choice);
    group.append(theme,time);
    return group;
  }
  function scheduleButtonState(toggle,s,open){
    const action=open?"К отрывку":"Расписание";
    const icon=el("span","ico");
    icon.setAttribute("aria-hidden","true");
    icon.innerHTML=window.OgonekIcons.ICO[open?"reading":"plan"];
    toggle.replaceChildren(icon,el("span","map-label",action));
    toggle.title=!open&&s.spb?title(s):action+" · "+title(s);
    toggle.setAttribute("aria-label",toggle.title);
    toggle.setAttribute("aria-expanded",String(open));
  }
  const dateAt=(s,p)=>s.dates?.[p]||add(s.start,p);
  const indexAt=(s,date)=>s.dates?s.dates.findIndex(d=>d>=date):dayNo(date)-dayNo(s.start);
  const title=s=>s.spb?"Расписание церкви":s.name;
  const dateText=d=>parse(d).toLocaleDateString("ru-RU",{day:"numeric",month:"long"});
  const dayNumber=(s,p)=>"День "+(p+1)+" из "+s.plan.length;
  function dayName(d,weekday="long"){
    if(d===today())return "Сегодня";
    if(d===add(today(),1))return "Завтра";
    if(d===add(today(),-1))return "Вчера";
    const day=parse(d).toLocaleDateString("ru-RU",{weekday});
    return day[0].toUpperCase()+day.slice(1);
  }
  // Only the main road follows the calendar. Extra plans keep their reading cursor.
  function homeIndex(plan){
    if(plan!==main)return plan.anchor;
    const i=indexAt(plan.s,today());
    return i>=0&&i<plan.s.plan.length&&dateAt(plan.s,i)===today()?i:plan.anchor;
  }
  const position=plan=>positions.get(plan.s.id)??homeIndex(plan);
  const route=el("div","route-primary");
  road.tabIndex=0;
  road.setAttribute("role","region");
  road.setAttribute("aria-label","Дни расписания. Листайте вверх и вниз, чтобы выбрать день.");
  const back=button("route-return","Сегодня",()=>jump(main,null));

  route.append(head,overview,road,landscape,quiz);
  const friends=byId("pathCard");
  function placeFriends(){
    const standalone=document.body.matches(".mode-conf,.no-spb");
    const after=standalone?byId("guideOpen"):quiz;
    if(friends.previousElementSibling!==after)after.after(friends);
  }
  planButton.addEventListener("click",()=>openSchedule(main.s.id));
  const originalHead=section.querySelector(".reading-head");
  const originalClass=primary.className;
  function setActive(active){
    originalHead.hidden=active;
    section.classList.toggle("daily-reading",active);
    section.classList.toggle("reading-main-shell",!active);
    if(active){
      primary.classList.remove("reading-schedule-grid");
      section.append(route,extraTitle,extras);
      landscape.after(quiz);
      byId("xCards")?.remove();
    }else{
      section.append(primary);
      primary.className=originalClass;
      byId("guideOpen").after(quiz,friends);
      route.remove();
      extraTitle.remove();
      extras.remove();
    }
  }

  function move(delta){
    const p=position(main)+delta;
    if(p>=0&&p<main.s.plan.length)jump(main,p);
  }
  road.addEventListener("keydown",event=>{
    if(!event.target.matches(".route-stop")||event.altKey||event.metaKey||event.ctrlKey)return;
    if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
      event.preventDefault();
      move(event.key==="ArrowLeft"?-1:1);
    }
  });
  // Wheel sequences can stay latched to the list too. Split just the event
  // crossing the bottom edge; leave zoom, horizontal and ordinary scroll alone.
  road.addEventListener("wheel",event=>{
    if(!event.cancelable||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||
        event.deltaY<=Math.abs(event.deltaX))return;
    const unit=event.deltaMode===1?parseFloat(getComputedStyle(road).lineHeight)||16:
      event.deltaMode===2?road.clientHeight:1;
    const delta=event.deltaY*unit;
    const left=Math.max(0,road.scrollHeight-road.clientHeight-road.scrollTop);
    if(delta<=left)return;
    event.preventDefault();
    if(left)road.scrollTop=road.scrollHeight;
    window.scrollBy({top:delta-left,behavior:"instant"});
  },{passive:false});

  // Some mobile browsers latch the whole drag to the inner scroller even
  // after its last pixel. Hand off only the unconsumed vertical distance.
  let touch,drag;
  function handOffScroll(){
    if(!drag||road.scrollHeight-road.clientHeight-road.scrollTop>1)return;
    const remaining=drag.distance-(window.scrollY-drag.page)-(road.scrollTop-drag.list);
    if(remaining>1)window.scrollBy({top:remaining,behavior:"instant"});
  }
  road.addEventListener("touchstart",event=>{
    touch=event.touches.length===1?event.touches[0]:null;
    drag=touch?{list:road.scrollTop,page:window.scrollY,distance:0}:null;
  },{passive:true});
  road.addEventListener("touchmove",event=>{
    if(!drag||!touch||event.touches.length!==1){drag=null;return}
    const finger=event.touches[0],dy=touch.clientY-finger.clientY;
    if(dy<=16||dy<Math.abs(finger.clientX-touch.clientX))return;
    drag.distance=dy-16;
    if(road.scrollHeight-road.clientHeight-road.scrollTop<=1)requestAnimationFrame(handOffScroll);
  },{passive:true});
  road.addEventListener("touchcancel",()=>{
    touch=drag=null;
  },{passive:true});
  road.addEventListener("touchend",event=>{
    drag=null;
    if(!touch||touch.clientX<28||touch.clientX>innerWidth-28)return;
    const end=event.changedTouches[0];
    const dx=end.clientX-touch.clientX, dy=end.clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>64&&Math.abs(dx)>2*Math.abs(dy))move(dx<0?1:-1);
  },{passive:true});

  function jump(plan,p){
    const before=plan===main&&!expanded&&!reducedMotion.matches&&road.animate
      ? captureRoad(p??homeIndex(plan)) : null;
    if(p===null||p===homeIndex(plan))positions.delete(plan.s.id);
    else positions.set(plan.s.id,Math.min(p,plan.s.plan.length-1));
    if(plan!==main){
      const wrap=Array.from(extras.children).find(item=>item.dataset.plan===plan.s.id);
      if(!wrap)return;
      wrap.querySelector(".extra-location").setAttribute("aria-expanded","false");
      wrap.replaceWith(smallPlan(plan));
      return;
    }
    expanded=false;
    centerRequested=true;
    paint();
    const target=road.querySelector(".route-stop[aria-current]");
    target.focus({preventScroll:true});
    // Anchor to the controls, not the scrollable list or its animated stops.
    const content=target.nextElementSibling;
    if(p===null||head.getBoundingClientRect().top<0||
        content.getBoundingClientRect().bottom>byId("botNav").getBoundingClientRect().top)
      head.scrollIntoView({block:"start",behavior:reducedMotion.matches?"instant":"smooth"});
    if(before)animateRoad(before,target);
  }

  function tasks(plan,p,rows=plan.items(p)){
    const box=plan.primaryPlan?primary:el("div");
    box.classList.add("route-tasks");
    box.dataset.plan=plan.s.id;
    box.dataset.index=p;
    box.replaceChildren();
    const current=rows.find(row=>!row.done);
    for(const row of rows)box.append(passage(plan,row,row===current,()=>jump(plan,plan.next[row.k]),plan!==main));
    if(!rows.length)box.append(el("p","route-rest","В этот день нет чтения"));
    return box;
  }

  // Bible schedules are indexed by day. Their overview is read-only and navigates
  // the existing route, including plans with non-consecutive reading dates.
  function dayMap(plan){
    const {s}=plan, box=el("div","day-map");
    const statuses=s.plan.map((_,i)=>{
      const rows=plan.items(i), count=rows.filter(row=>row.done).length;
      return !count?"empty":count===rows.length?"done":"partial";
    });
    const total=statuses.filter(value=>value==="done").length;
    const caption=el("div","map-caption","Пройдено дней: "+total);
    const progress=el("progress");
    progress.max=s.plan.length;
    progress.value=total;
    progress.setAttribute("aria-label","Пройдено дней");
    const grid=el("div","day-grid"), nav=el("div","map-nav");
    function page(start){
      const end=Math.min(start+14,s.plan.length);
      const prev=button("route-arrow","‹",()=>page(start-14));
      const next=button("route-arrow","›",()=>page(end));
      prev.disabled=!start;
      next.disabled=end===s.plan.length;
      prev.setAttribute("aria-label","Предыдущие дни");
      next.setAttribute("aria-label","Следующие дни");
      const here=button("route-return","Сегодня",()=>jump(plan,null));
      nav.replaceChildren(prev,here,next);
      grid.replaceChildren();
      for(let i=start;i<end;i++){
        const day=button("day-point",String(i+1),()=>jump(plan,i));
        day.dataset.status=statuses[i];
        if(i===position(plan))day.setAttribute("aria-current","step");
        day.title=dateText(dateAt(s,i))+" · "+plan.items(i).map(row=>row.ref).join(" · ");
        const status={done:"прочитано",partial:"частично",empty:"не прочитано"}[statuses[i]];
        day.setAttribute("aria-label","День "+(i+1)+", "+day.title+", "+status);
        grid.append(day);
      }
    }
    page(Math.floor(position(plan)/14)*14);
    box.append(caption,progress,nav,grid);
    return box;
  }

  function smallPlan(plan){
    const {s,finished}=plan, p=position(plan);
    const wrap=el("div","extra-wrap"), details=el("details","route-extra"), summary=el("summary");
    wrap.dataset.plan=details.dataset.plan=s.id;
    wrap.dataset.kind=s.ms?"ministry":"bible";
    const previous=Array.from(extras.children).find(item=>item.dataset.plan===s.id);
    details.open=previous?.querySelector(".route-extra").open??true;
    summary.append(el("b",null,title(s)));
    const rows=plan.items(p);
    if(rows.length){
      const done=rows.every(row=>row.done);
      const mark=el("span","extra-mark"+(done?" done":""));
      mark.setAttribute("role","img");
      mark.setAttribute("aria-label",done?"Прочитано":"Не прочитано");
      summary.append(mark);
    }
    const content=el("div","extra-reading"), nav=el("div","extra-nav");
    const dateKey=dateAt(s,p);
    const arrow=delta=>{
      const b=button("route-arrow",null,()=>{
        jump(plan,p+delta);
        const next=Array.from(extras.children).find(item=>item.dataset.plan===s.id);
        const target=next.querySelector(delta>0?".extra-nav :last-child.route-arrow":".extra-nav :first-child.route-arrow");
        (target.disabled?next.querySelector(".extra-date"):target).focus({preventScroll:true});
      });
      b.disabled=p+delta<0||p+delta>=s.plan.length;
      b.setAttribute("aria-label",delta>0?"Следующий день":"Предыдущий день");
      if(!b.disabled)b.title=dateText(dateAt(s,p+delta));
      return b;
    };
    const date=button("extra-date",null,()=>openSchedule(s.id));
    date.title="Открыть расписание";
    date.setAttribute("aria-live","polite");
    const caption=el("b");
    const time=el("time",null,dateText(dateKey));
    time.dateTime=dateKey;
    if(p===0&&dateKey===today()){
      time.textContent="Сегодня";
      date.setAttribute("aria-label","Сегодня, "+dateText(dateKey)+" — открыть расписание");
    }else caption.append(dayName(dateKey,"short")+", ");
    caption.append(time);
    date.append(caption);
    nav.append(arrow(-1),date,arrow(1));
    content.append(tasks(plan,p,rows),nav);
    if(p!==plan.anchor)content.append(button("route-return","Сегодня",()=>jump(plan,null)));
    if(plan.primaryPlan&&s.spb)details.append(quiz);
    if(finished&&!plan.primaryPlan)content.append(el("p","xfinhint","Расписание прочитано до конца. Завтра оно перейдёт в архив."));
    const overview=el("div","extra-map");
    const toggle=button("extra-location schedule-toggle",null,()=>showMap(!details.open||overview.hidden));
    function showMap(open){
      if(open)details.open=true;
      scheduleButtonState(toggle,s,open);
      content.hidden=open;
      overview.hidden=!open;
      if(open)overview.replaceChildren(
        el("div","extra-position",dayNumber(s,p)),
        s.ms||s.spb?mapView(plan):dayMap(plan)
      );
    }
    details.addEventListener("toggle",()=>{if(!details.open)showMap(false)});
    details.prepend(summary,content,overview);
    wrap.append(details,toggle);
    showMap(details.open&&previous?.querySelector(".extra-location").getAttribute("aria-expanded")==="true");
    return wrap;
  }

  function stop(i,selected){
    const {s}=main, rows=main.items(i), d=dateAt(s,i);
    const count=rows.filter(row=>row.done).length;
    const status=!count?"empty":count===rows.length?"done":"partial";
    const node=button("route-stop",null,()=>jump(main,i));
    node.dataset.index=i;
    if(d===today())node.dataset.today="true";
    node.dataset.status=status;
    node.dataset.side=i%2?"right":"left";
    const coin=el("span","route-coin",status==="done"?"✓":"");
    coin.setAttribute("aria-hidden","true");
    const copy=el("span","route-copy");
    const refs=rows.map(row=>row.ref).join(" · ")||"Без чтения";
    const description=dayName(d)+", "+dateText(d);
    node.setAttribute("aria-label",description+", "+refs+". Прочитано "+count+" из "+rows.length);
    if(selected){
      node.setAttribute("aria-current","step");
      copy.append(el("b",null,dayName(d)),el("span",null,dateText(d)));
      const progress=byId("readingCompletion");
      byId("readingProgress").max=rows.length||1;
      byId("readingProgress").value=count;
      byId("readingCount").textContent=status==="done"?"Готово":count+" из "+rows.length;
      progress.hidden=!rows.length;
      copy.append(progress);
    }else{
      copy.append(el("b",null,description),el("small",null,refs));
    }
    node.append(coin,copy);
    return node;
  }

  // Scrolling alone never extends the road or advances the selected reading.
  const batch=3;
  let first=0, end=0, centerRequested=true;
  // Measure relative to the scroll pane, so the page can scroll independently.
  function captureRoad(index){
    const old=road.querySelector(".route-stop[aria-current]");
    if(!old||!road.clientHeight)return null;
    const top=road.getBoundingClientRect().top;
    const centers=new Map();
    for(const node of road.querySelectorAll(".route-stop")){
      const rect=node.getBoundingClientRect();
      if(rect.top<top+road.clientHeight+150&&rect.bottom>top-150)
        centers.set(node.dataset.index,rect.top-top+rect.height/2);
    }
    const from=Number(old.dataset.index);
    const card=old.nextElementSibling;
    const rect=card.getBoundingClientRect();
    const state={centers,from,direction:Math.sign(index-from),cardTop:rect.top-top};
    // The main task container is reused on every paint. Keep only a temporary,
    // non-interactive copy of the outgoing reading while its space closes.
    if(index!==from&&centers.has(old.dataset.index)&&rect.top<top+road.clientHeight&&!card.getAnimations().length){
      const copy=card.cloneNode(true);
      copy.inert=true;
      copy.removeAttribute("id");
      copy.querySelectorAll("[id]").forEach(node=>node.removeAttribute("id"));
      copy.classList.add("route-leaving");
      copy.dataset.side=old.dataset.side;
      state.copy=copy;
    }
    return state;
  }

  function animateRoad({centers,from,direction,copy,cardTop},target){
    const top=road.getBoundingClientRect().top;
    const timing={duration:390,easing:"cubic-bezier(.22,.75,.22,1)"};
    const previous=centers.get(target.dataset.index);
    const offset=previous==null?(direction||Math.sign(cardTop))*72:previous-(target.offsetTop-road.scrollTop+target.offsetHeight/2);
    if(!direction&&Math.abs(offset)<2)return;
    const full="inset(-12px -8px -8px)", folded="inset(-12px -8px 100%)";
    if(copy){
      const old=road.querySelector('.route-stop[data-index="'+from+'"]');
      const end=old?old.offsetTop+old.offsetHeight+7-road.scrollTop:cardTop-direction*72;
      copy.style.top=(road.scrollTop+cardTop)+"px";
      road.append(copy);
      const exit=copy.animate([
        {transform:"none",opacity:1,clipPath:full},
        {transform:"translateY("+(end-cardTop)+"px)",opacity:0,clipPath:folded}
      ],timing);
      exit.onfinish=exit.oncancel=()=>copy.remove();
    }
    for(const node of road.querySelectorAll(".route-stop")){
      const rect=node.getBoundingClientRect();
      const start=centers.get(node.dataset.index);
      if(start==null&&(rect.bottom<top||rect.top>top+road.clientHeight))continue;
      const dy=start==null?offset:start-(rect.top-top+rect.height/2);
      node.animate([
        {transform:"translateY("+dy+"px)",opacity:start==null?0:1},
        {transform:"none",opacity:1}
      ],timing);
      if(direction&&(node===target||Number(node.dataset.index)===from)){
        node.querySelector(".route-coin").animate([
          {transform:node===target?"scale(.76)":"scale(1.28)"},
          {transform:"none"}
        ],timing);
      }
    }
    target.nextElementSibling.animate([
      {transform:"translateY("+offset+"px)",opacity:0,clipPath:folded,zIndex:1},
      {transform:"none",opacity:1,clipPath:full,zIndex:1}
    ],timing);
  }
  function readingTop(){
    const current=road.querySelector(".route-stop[aria-current]");
    const top=current?.offsetTop||0;
    return Math.min(top,road.scrollHeight-road.clientHeight);
  }
  function updateReturn(){
    if(!main)return;
    const offset=road.scrollTop-readingTop();
    road.classList.toggle("show-past",offset < -8);
    const away=expanded||position(main)!==homeIndex(main)||
      (road.clientHeight>0&&Math.abs(offset)>44);
    back.classList.toggle("away",away);
    back.disabled=!away;
    back.title=away?"Вернуться к текущему чтению":"";
  }
  function alignReading(){
    if(!road.clientHeight||getComputedStyle(road).overflowY!=="auto")return;
    // Shorten the pane at the end of a plan so yesterday stays above the fold.
    const current=road.querySelector(".route-stop[aria-current]");
    const last=road.lastElementChild;
    road.style.maxHeight=end===main.s.plan.length&&current&&last
      ? (last.offsetTop+last.offsetHeight-current.offsetTop+24)+"px" : "";
    road.scrollTop=readingTop();
    centerRequested=false;
  }
  let previousWidth=0;
  new ResizeObserver(()=>{
    if(!road.clientWidth)return;
    if(centerRequested||previousWidth!==road.clientWidth)alignReading();
    previousWidth=road.clientWidth;
    updateReturn();
  }).observe(road);

  function loadButton(earlier){
    const count=Math.min(batch,earlier?first:main.s.plan.length-end);
    const label=(earlier?"↑ Раньше":"Дальше ↓")+" · ещё "+count+" "+daysWord(count);
    return button("route-load "+(earlier?"earlier":"later"),label,()=>{
      const index=earlier?first-1:end;
      if(earlier)first-=count;else end+=count;
      const nodes=[];
      for(let i=earlier?first:index;i<(earlier?index+1:end);i++)nodes.push(stop(i,false));
      const control=road.querySelector(earlier?".earlier":".later");
      if(earlier&&first>0)nodes.unshift(loadButton(true));
      if(!earlier&&end<main.s.plan.length)nodes.push(loadButton(false));
      control.replaceWith(...nodes);
      const target=road.querySelector('[data-index="'+index+'"]');
      target.focus({preventScroll:true});
      road.scrollTop=earlier?target.offsetTop:target.offsetTop+target.offsetHeight-road.clientHeight;
      updateReturn();
    });
  }
  road.addEventListener("scroll",updateReturn,{passive:true});

  function paintRoad(){
    const {s}=main, p=position(main);
    const oldTop=road.scrollTop;
    if(centerRequested){
      first=Math.max(0,p-batch);
      end=Math.min(s.plan.length,p+batch+1);
    }
    const nodes=[];
    if(first>0)nodes.push(loadButton(true));
    for(let i=first;i<end;i++){
      nodes.push(stop(i,i===p));
      if(i===p)nodes.push(tasks(main,p));
    }
    if(end<s.plan.length)nodes.push(loadButton(false));
    road.replaceChildren(...nodes);
    if(centerRequested||end===s.plan.length&&oldTop===road.querySelector(".route-stop[aria-current]").offsetTop)alignReading();
    else road.scrollTop=oldTop;
  }

  function goTo(target){
    const link=button("route-jump",target===quiz?"Вопросы":"Другие планы",()=>{
      target.scrollIntoView({block:"start"});
      target.tabIndex=-1;
      target.focus({preventScroll:true});
    });
    if(target===extraTitle){
      link.replaceChildren(el("span","jump-prefix","Другие "),"планы");
    }
    return link;
  }

  function paint(){
    const {s}=main, p=position(main);
    const previous=road.querySelector(".route-stop[aria-current]");
    const date=dateAt(s,p), now=indexAt(s,today());
    if(section.dataset.routePlan!==s.id||Number(section.dataset.routeIndex)!==p||end>s.plan.length)
      centerRequested=true;
    section.dataset.routePlan=s.id;
    section.dataset.routeIndex=p;
    dayInfo.dateTime=date;
    dayInfo.textContent=dayNumber(s,p);
    planButton.textContent=title(s);
    planButton.setAttribute("aria-label",title(s)+" — перейти в расписание");
    byId("readingTitle").textContent=title(s)+", "+dateText(date);
    extras.replaceChildren(...plans.filter(plan=>plan!==main).map(smallPlan));
    extraTitle.hidden=plans.length<2;
    if(main.primaryPlan&&quiz.parentElement!==route)landscape.after(quiz);
    placeFriends();
    heading.textContent="Маршрут";
    heading.classList.add("reading-sr");
    head.replaceChildren(heading,back);
    if(main.primaryPlan&&s.spb)head.append(goTo(quiz));
    if(plans.length>1)head.append(goTo(extraTitle));
    const map=button("schedule-toggle",null,()=>{
      expanded=!expanded;
      centerRequested=true;
      paint();
      head.querySelector(".schedule-toggle").focus({preventScroll:true});
    });
    if(main.primaryPlan)map.id="primMapBtn";
    scheduleButtonState(map,s,expanded);
    head.append(map);
    overview.replaceChildren();
    overview.hidden=!expanded;
    road.hidden=expanded;
    if(expanded){
      // The reading cursor may be ahead of or behind today's calendar date.
      if(now>=0&&now<s.plan.length&&now!==main.anchor&&dateAt(s,now)===today()){
        overview.append(button("route-today","К текущему чтению · "+dateText(dateAt(s,main.anchor))+" →",()=>jump(main,main.anchor)));
      }
      overview.append(s.ms||s.spb?mapView(main):dayMap(main));
    }
    paintRoad();
    updateReturn();
    const current=road.querySelector(".route-stop[aria-current]");
    if(previous&&previous.dataset.index===current.dataset.index&&previous.dataset.status!==current.dataset.status&&current.dataset.status==="done")
      current.classList.add("flash");
  }
  return {
    appearanceMenu,
    setActive,
    placeFriends,
    celebrate(id,key,index){
      const tasks=Array.from(section.querySelectorAll(".route-tasks")).find(box=>
        box.dataset.plan===id&&Number(box.dataset.index)===index);
      const row=Array.from(tasks?.children||[]).find(item=>item.dataset.testament===key);
      if(row?.dataset.step==="done")row.classList.add("just-read");
    },
    update(list,preferred){
      plans=list;
      const next=plans.find(plan=>plan.s.id===preferred)||plans[0];
      if(next.s.id!==main?.s.id||calendarDate!==today()){
        calendarDate=today();
        positions.delete(next.s.id);
        expanded=false;
        centerRequested=true;
      }
      main=next;
      for(const plan of plans)if(position(plan)>=plan.s.plan.length)positions.delete(plan.s.id);
      paint();
    }
  };
};
