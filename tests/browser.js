(async () => {
  const app = window.Ogonek;
  const results = [];
  let failures = 0;

  function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Ожидалось ${JSON.stringify(expected)}, получено ${JSON.stringify(actual)}`);
    }
  }

  async function run(name, scenario) {
    try {
      window.testDay = 28;
      app.setState({ ...app.fresh(), planChosen: true });
      window.ogSetPage("home");
      await scenario();
      results.push(`PASS ${name}`);
    } catch (error) {
      failures++;
      results.push(`FAIL ${name}: ${error.stack}`);
    }
  }

  function element(selector) {
    const match = document.querySelector(selector);
    if (!match) throw new Error(`Элемент не найден: ${selector}`);
    return match;
  }

  await run("Воодушевить — видимая кнопка в списке и профиле, причины ограничений",async()=>{
    const {cheerAvailability,createCheerButton}=await import("../src/encouragement-service.js");
    const {createEncouragementConfig}=await import("../src/encouragement-config.js");
    const {KIND}=createEncouragementConfig();
    const args={isFriend:true,recipient:{},sender:{},sameSex:true,recipientRead:false,senderRead:true};
    const root=document.createElement("div"); document.body.append(root);
    let picks=0, help="";
    const button=(patch,compact)=>createCheerButton({state:cheerAvailability({...args,...patch}),compact,K:KIND.cheer,
      sent:false,full:false,name:"Друг",flameSvg:()=>document.createElement("span"),onPick:()=>picks++,onBlocked:m=>help=m});
    try{
      for(const compact of [true,false]){
        const b=button({sender:{privacy:{audience:"private"}}},compact);root.append(b);
        equal(b.textContent,"Воодушевить");b.click();equal(help.includes("Личное чтение"),true);equal(picks,0);
        const unread=button({senderRead:false},compact);root.append(unread);
        unread.click();equal(help.includes("Сначала прочитайте"),true);equal(picks,0);
        equal(button({recipientRead:true},compact),null);
        equal(button({recipient:{privacy:{audience:"private"}}},compact),null);
      }
      const ready=button({},true);root.append(ready);ready.click();equal(picks,1);
    }finally{root.remove();}
  });

  await run("Уведомление о заявке видно поверх профиля, переход в настройки доступен",()=>{
    const modal=document.createElement("div");modal.className="fmodal";document.body.append(modal);
    let opened=false;
    try{
      app.toast("В режиме «Личное чтение» заявки отключены",{label:"Настройки",fn:()=>opened=true});
      const toast=element("#toast");
      equal(toast.hidden,false);
      equal(Number(getComputedStyle(toast).zIndex)>Number(getComputedStyle(modal).zIndex),true);
      element("#toast .toastbtn").click();equal(opened,true);
    }finally{modal.remove();element("#toast").hidden=true;}
  });

  await run("Пробное уведомление не перестраивает окно настроек",async()=>{
    let calls=0, finish;
    app.openNotify({status:()=>"granted",test:()=>{calls++;return new Promise(resolve=>{finish=resolve})}});
    const sheet=element(".ntmodal .ntsheet"),button=element(".ntmodal .ntbtn");
    const nodes=[...sheet.children],height=sheet.offsetHeight,label=button.textContent;
    const stable=()=>{
      equal(sheet.children.length,nodes.length);
      equal(nodes.every((node,i)=>node===sheet.children[i]),true);
      equal(button===element(".ntmodal .ntbtn"),true);
      equal(button.textContent,label);equal(sheet.offsetHeight,height);
    };
    try{
      button.click();button.click();equal(calls,1);
      equal(button.getAttribute("aria-busy"),"true");stable();
      finish("");await Promise.resolve();stable();
      equal(button.hasAttribute("aria-busy"),false);
      button.click();equal(calls,2);finish("Проверочная ошибка");await Promise.resolve();stable();
      equal(element("#toast").textContent.includes("Проверочная ошибка"),true);
      equal(button.hasAttribute("aria-busy"),false);
    }finally{sheet.querySelector(".fclose").click();element("#toast").hidden=true;}
  });

  function chooseMain(name) {
    const row=[...document.querySelectorAll("#schedList .slrow")].find(b=>b.querySelector(".slcompact-title")?.textContent===name);
    if(!row)throw new Error("Расписание не найдено: "+name);
    if(row.getAttribute("aria-expanded")!=="true")row.click();
    element(`button[aria-label="Сделать главным: ${name}"]`).click();
  }
  await run("Добавление расписания — быстрый выбор, название, эмблема и сохранение",()=>{
    window.ogSetPage("plan");
    const add=()=>element("#schedList .sladd-action").click();
    add();
    equal(element(".plans .church-option").disabled,true);
    element(".plans .bib").click();
    equal(document.querySelector(".plans .pnrow"),null);
    for(const [cls,name] of [["pt-full","Вся Библия"],["pt-ot","Ветхий Завет"],["pt-nt","Новый Завет"]]){
      element(".plans ."+cls).click();
      equal(document.querySelectorAll(".plans .pbchips .pbook-c.on").length,{"pt-full":66,"pt-ot":39,"pt-nt":27}[cls]);
      equal(document.querySelectorAll(".plans .pbchips .pbook-c").length,66);
      equal(element(".plans .classic-plan-preview b").textContent,name);
      element(".plans .classic-plan-preview .ico svg");
    }
    element(".plans .pt-nt").click();
    element(".plans .pbchips .pbook-c").click();
    equal(element(".plans .classic-plan-preview b").textContent,"Бытие");
    element(".plans .plan-scroll-guide");
    element(".plans .btn-main").click();
    const def=Object.values(app.getState().myScheds).find(d=>d.name==="Бытие");
    equal(def.books,["Быт."]);equal(!!def.emb,true);
    equal(element("#schedList .slsection-personal .slsection-count").textContent,"2");
    add();element(".plans .msb").click();
    equal(!!element(".msform .classic-plan-preview b").textContent,true);
    element(".msform .classic-plan-preview .ico svg");
    element(".plans .fclose").click();
    window.ogPlanRemove(def.id);
    equal(element("#scheduleDraftCount").textContent,"1");
    element("#scheduleDraftBody .sldraft-controls .btn").click();
    equal(element("#scheduleDraftCount").textContent,"0");
  });

  function mark(index) {
    const button = element(`#testaments .tcard:nth-child(${index}) .tbtn`);
    button.click();
    button.click();
  }

  function answer(id, value) {
    const buttons = document.querySelectorAll(`#quiz .qcard[data-id="${id}"] .qopt`);
    const button = [...buttons].find(option => option.textContent === value);
    if (!button) throw new Error(`Вариант ответа не найден: ${id}`);
    button.click();
  }

  await run("Архив открывается из статистики", () => {
    app.openStatistics();
    const history=element(".reading-statistics .rs-history");
    equal(history.querySelector("span:not(.ico)").textContent,"Архив");
    history.click();
    equal(document.querySelector(".reading-statistics"),null);
    equal(element(".pdone-sheet .fhead h2").textContent,"Архив");
    element(".pdone-sheet .fclose").click();
  });
  await run("В профиле свернуты друзья, остальные загружаются при раскрытии", async () => {
    const {mountFoldedFriends}=await import("../src/profile-friends.js");
    const host=document.createElement("div"), loaded=[];
    const row=(id)=>{const r=document.createElement("div");r.textContent=id;return r};
    await mountFoldedFriends(host,["hidden","a","b","c","d","e"],row("me"),async id=>{loaded.push(id);return id==="hidden"?null:row(id)});
    const preview=host.querySelector(".ff-preview"),extra=host.querySelector(".ff-extra"),toggle=host.querySelector(".ff-more");
    equal([...preview.children].map(r=>r.textContent),["me","a","b"]);
    equal(loaded,["hidden","a","b"]);
    equal(extra.hidden,true);equal(toggle.hidden,false);
    toggle.click();
    await new Promise(resolve=>setTimeout(resolve,0));
    equal([...extra.children].map(r=>r.textContent),["c","d","e"]);
    equal(extra.hidden,false);equal(toggle.textContent,"Свернуть");
    toggle.click();
    equal(extra.hidden,true);equal(toggle.textContent,"Показать ещё");
    toggle.click();
    equal(loaded,["hidden","a","b","c","d","e"]);
    const small=document.createElement("div");
    await mountFoldedFriends(small,["a","b"],null,async id=>row(id));
    equal(small.querySelector(".ff-more").hidden,true);
  });

  await run("Модули новой архитектуры загружены", () => {
    for (const name of ["OgonekBibleSchedule","OgonekIcons","OgonekDates","OgonekStateSchema","OgonekSounds","OgonekProgressVisual","OgonekAwardVisual","OgonekBibleVerses","OgonekReadingProgress"]) {
      equal(typeof window[name], "object");
    }
    equal(typeof window.OgonekProgressVisual.ignite, "function");
    equal(window.OgonekStateSchema.create(["nt","ot"]).fresh().v, 3);
    equal(window.OgonekBibleSchedule.buildSched({id:"spb"}).id, "spb");
  });

  await run("Церковный план открывает нужные отрывки", () => {
    equal(app.planId, "spb");
    equal(window.ogChurchToday().refs, ["Мф. 1:1–2", "Быт. 1:1–5"]);
    equal(element("#testaments .tlink").href, "https://bible.recoveryversion.ru/matt/1/1");
  });

  await run("Чтение двух заветов зажигает пламя без модального окна, XP можно отменить", () => {
    const button = element("#testaments .tcard .tbtn");
    button.click();
    equal(app.getState().nt.read, []);
    button.click();
    equal(app.getState().nt.log, [{ d: "2026-09-28", p: 0 }]);
    equal(app.getState().xp, 10);
    equal(element("#celebrate").hidden, true);
    equal(app.summary().streak, 1);

    mark(2);
    equal(app.getState().ot.read, [0]);
    equal(app.getState().xp, 30);
    equal(element("#celebrate").hidden, true);
    equal(element("#toast").textContent.includes("Оба отрывка прочитаны"), true);
    const saved = JSON.parse(localStorage.getItem("ogonek-rv-year1"));
    equal(saved.ot.read, [0]);
    equal(saved.xp, 30);

    element("#toast .toastbtn").click();
    equal(app.getState().nt.read, [0]);
    equal(app.getState().ot.read, []);
    equal(app.getState().xp, 10);
    equal(element("#celebrate").hidden, true);
  });

  await run("Большое пламя зависит только от выбранного главного расписания", async () => {
    const id="test-main-flame";
    const name="Дополнительное чтение";
    window.ogPlanAdd({id,name,books:["Ин."],start:app.today(),by:"chapters",amount:1});
    const flame=()=>{const f=element("#heroFlame");return f.classList.contains("off")?0:f.classList.contains("half")?1:2};
    equal(flame(),0);equal(app.summary().heroFlameDay,"");
    const {createEncouragementService}=await import("../src/encouragement-service.js");
    const {fLit,fProfileReadToday}=await import("../src/friend-progress.js");
    const cheer=createEncouragementService({O:()=>app,fLit,fProfileReadToday});
    const unread={heroFlameDay:""},read={heroFlameDay:app.today()};
    equal(cheer.canCheer(unread),false);
    window.ogPlanMark(id);
    equal(flame(),0);equal(app.summary().heroFlameDay,app.today());
    equal(app.summary().streak,1);equal(cheer.canCheer(unread),true);equal(cheer.canCheer(read),false);
    mark(1);equal(flame(),1);
    mark(2);equal(flame(),2);
    window.ogPlanUndo(id);equal(flame(),2);
    equal(element("#heroSub").textContent,"");
    window.ogSetPage("plan");chooseMain(name);
    equal(flame(),0);equal(app.summary().heroFlameDay,app.today());
    window.ogSetPage("home");
    window.ogPlanMark(id);equal(flame(),2);
    equal(app.summary().heroFlameDay,app.today());
    window.ogPlanUndo(id);equal(flame(),0);
    window.ogSetPage("plan");chooseMain("Церковь");
    equal(flame(),2);
    window.ogSetPage("home");
    window.ogChurchUndo();equal(flame(),0);equal(app.summary().heroFlameDay,"");equal(cheer.canCheer(unread),false);
  });
  await run("Оба варианта добавления расписания имеют видимую рамку",()=>{
    window.ogSetPage("plan");
    element("#schedList .sladd-action").click();
    for(const cls of ["bib","msb"]){
      const style=getComputedStyle(element(".plans .wopt."+cls));
      equal(style.borderTopStyle,"solid");
      equal(parseFloat(style.borderTopWidth)>=1,true);
      equal(style.borderTopColor!=="rgba(0, 0, 0, 0)",true);
    }
    element(".plans .fclose").click();
    window.ogSetPage("home");
  });

  await run("Исправление Исхода 35 возвращает главу на главную даже после Исхода 36",()=>{
    window.testDay=123; // 1 January 2027; yesterday was Exodus 35
    const plan=window.OgonekBibleSchedule.PLAN_SPB;
    const p=plan.findIndex(d=>d[2]==="Исх."&&d[3]==="35:1–35");
    equal(p>=0,true);
    const yesterday="2026-12-31",today=app.today(),previous="2026-12-30";
    const past=Array.from({length:p},(_,i)=>i),pastLog=past.map(p=>({p,d:previous}));
    const ot={read:[...past,p,p+1],log:[...pastLog,{p,d:yesterday},{p:p+1,d:today}]};
    const nt={read:[...past,p],log:[...pastLog,{p,d:yesterday}]};
    app.setState({...app.fresh(),planChosen:true,nt,ot,xp:100});
    try{
      const map=element("#primMapBtn");
      if(map.getAttribute("aria-expanded")!=="true")map.click();
      const sel='#primMap button[aria-label="Исх. 35:1–35 — прочитано"]';
      element(sel).click();
      const dialog=element(".reading-correction");
      equal(dialog.textContent.includes("Исх. 35:1–35"),true);
      equal(dialog.textContent.includes("31 декабря"),true);
      element(".reading-correction button:first-child").click();
      equal(app.getState().ot,ot);
      element(sel).click();element(".reading-correction button:last-child").click();
      equal(app.getState().ot,{read:[...past,p+1],log:[...pastLog,{p:p+1,d:today}]});
      equal(app.getState().nt,nt);
      equal(app.getState().xp,90);
      equal(element("#primMapBtn").getAttribute("aria-expanded"),"false");
      const card=element("#testaments .tcard:nth-child(2)");
      equal(card.querySelector(".tlink").textContent.includes("Исх. 35:1–35"),true);
      equal(card.querySelector(".tlink .label").textContent,"Догнать");
      equal(card.querySelector(".nextlink").textContent.includes("Исх. 37:1–29"),true);
      const btn=card.querySelector(".tbtn");equal(btn.disabled,false);
      btn.click();equal(app.getState().ot.read.includes(p),false);
      btn.click();
      equal(app.getState().ot.read.includes(p),true);
      equal(app.getState().ot.log.filter(l=>l.p===p),[{p,d:today}].map(x=>({d:x.d,p:x.p})));
      equal(app.getState().ot.log.filter(l=>l.p===p+1),[{p:p+1,d:today}]);
    }finally{
      document.querySelector(".reading-correction button:first-child")?.click();
      const map=document.querySelector("#primMapBtn");
      if(map?.getAttribute("aria-expanded")==="true")map.click();
    }
  });

  await run("Пламя учитывает отставание и чтение вперёд по дате отметки",()=>{
    window.testDay=29;
    const t=app.today(),y="2026-09-28",nt={read:[0,1,2],log:[{p:0,d:y},{p:1,d:y},{p:2,d:t}]};
    const initial={...app.fresh(),planChosen:true,nt,ot:{read:[],log:[]}};
    app.setState(initial);
    equal(element("#heroFlame").classList.contains("half"),true);
    equal(element("#heroSub").textContent.includes("Ветхий Завет"),true);
    const streak=app.summary().streak;
    app.setState({...initial,ot:{read:[0],log:[{p:0,d:t}]}});
    for(const c of ["off","half","smolder"])equal(element("#heroFlame").classList.contains(c),false);
    equal(element("#heroSub").textContent,"");
    equal(app.summary().streak,streak);
    // A synced log can reach the reading buttons before the read index.
    app.setState({...initial,ot:{read:[],log:[{p:0,d:t}]}});
    const hero=element("#heroFlame");
    equal(hero.classList.contains("full"),true);
    equal(getComputedStyle(hero).filter.includes("grayscale"),false);
    const probe=document.createElement("span");
    probe.style.color="var(--flame)";document.body.append(probe);
    equal(getComputedStyle(element("#heroFlame .f1")).fill,getComputedStyle(probe).color);
    probe.remove();
    app.setState({...initial,nt:{read:[0,1],log:nt.log.slice(0,2)}});
    equal(element("#heroFlame").classList.contains("half"),true);
  });
  await run("Главное пламя обновляет SVG при переходе от серого к полному",()=>{
    const hero=element("#heroFlame"),old=hero.querySelector(".f1");
    mark(1);equal(hero.dataset.flameLevel,"1");
    equal(hero.querySelector(".f1")===old,false);
    mark(2);equal(hero.dataset.flameLevel,"2");
    const color=document.createElement("span");color.style.color="var(--flame)";document.body.append(color);
    try{equal(getComputedStyle(hero.querySelector(".f1")).fill,getComputedStyle(color).color)}finally{color.remove()}
  });

  await run("Старый выбор группы не гасит личное пламя; обе отметки зажигают его",()=>{
    const id="fire-legacy-flame";
    const day=app.today();
    window.ogPlanAdd({id,name:"Группа проверки",books:["Ин."],start:day,by:"chapters",amount:1});
    const saved=app.getState();saved.globeSchedule=id;app.setState(saved);
    const hero=()=>element("#heroFlame");
    equal(hero().classList.contains("off"),true);
    mark(1);equal(hero().classList.contains("half"),true);
    mark(2);equal(hero().classList.contains("full"),true);
    equal(hero().classList.contains("off"),false);
    equal(hero().classList.contains("half"),false);
    equal(app.getState().globeSchedule,id);
    window.ogChurchUndo();equal(hero().classList.contains("off"),true);
  });

  await run("Пламя 31 декабря: чтение заранее и отметка второго Завета при выбранной книге служения",()=>{
    window.testDay=122; // 31 December 2026
    const t=app.today(),y="2026-12-30",p=94;
    equal(t,"2026-12-31");
    const past=Array.from({length:p},(_,i)=>i);
    const log=past.map(i=>({p:i,d:window.OgonekDates.add("2026-09-28",i)}));
    const nt={read:[...past,p],log:[...log,{p,d:y}]},ot={read:past,log};
    app.setState({...app.fresh(),planChosen:true,nt,ot});
    const flame=()=>{const f=element("#heroFlame");return f.classList.contains("off")?0:f.classList.contains("half")?1:2};
    equal(flame(),1);
    const id="test-ministry-flame-dec31";
    window.ogPlanAdd({id,name:"Книга служения для проверки пламени",ms:559,start:t,by:"pages",amount:1});
    window.ogSetPage("plan");chooseMain("Книга служения для проверки пламени");window.ogSetPage("home");
    equal(app.getState().globeSchedule,id);
    equal(flame(),1);
    mark(2);equal(flame(),2);equal(app.summary().heroFlameDay,t);
    // Reloaded synced state still lights the flame, without inventing today's reading.
    const saved=app.getState();saved.ot={read:[...past,p],log:[...log,{p,d:y}]};
    app.setState(saved);equal(flame(),2);
    // A book of ministry never lights the Bible flame by itself.
    const noBible=app.getState();noBible.nt={read:past,log};noBible.ot={read:past,log};
    app.setState(noBible);window.ogPlanMark(id);equal(flame(),0);
  });

  await run("Пламя учитывает заранее выполненный отрывок сегодняшнего дня",async()=>{
    window.testDay=29;
    const yesterday="2026-09-28";
    const ahead={read:[0,1],log:[{p:0,d:yesterday},{p:1,d:yesterday}]};
    const normal={read:[0],log:[{p:0,d:yesterday}]};
    const initial={...app.fresh(),planChosen:true,nt:ahead,ot:normal};
    const flame=()=>{const f=element("#heroFlame");return f.classList.contains("off")?0:f.classList.contains("half")?1:2};
    const {createEncouragementService}=await import("../src/encouragement-service.js");
    const {fLit,fProfileReadToday}=await import("../src/friend-progress.js");
    const cheer=createEncouragementService({O:()=>app,fLit,fProfileReadToday});
    const unread={heroFlameDay:""};
    app.setState(initial);
    equal(cheer.canCheer(unread),true);
    equal(cheer.canCheer({heroFlameDay:app.today()}),false);
    equal(flame(),1);
    equal(element("#flame-nt").classList.contains("off"),false);
    equal(element("#testaments .tcard .tlink .label").textContent,"Прочитано заранее");
    equal(element("#testaments .tcard .tbtn").disabled,true);
    equal(element("#testaments .tcard .nextmark").disabled,false);
    equal(element("#heroSub").textContent.includes("Ветхий Завет"),true);
    equal(element("#heroSub").textContent.includes("Новый Завет"),false);
    mark(2);
    equal(flame(),2);equal(element("#heroSub").textContent,"");
    equal(app.getState().nt.log,ahead.log);equal(app.getState().nt.read,[0,1]);
    // Both passages were read yesterday: no new reading today.
    app.setState({...initial,nt:ahead,ot:ahead});
    equal(flame(),2);equal(app.summary().heroFlameDay,app.today());
    equal(cheer.canCheer(unread),true);
    equal(app.getState().nt.log,ahead.log);
    window.testDay=30;app.setState({...initial,nt:ahead,ot:ahead});
    equal(flame(),0);equal(cheer.canCheer(unread),false);
    // Reading a later passage is not a substitute for today's missing one.
    window.testDay=29;const wrong={read:[0,2],log:[{p:0,d:yesterday},{p:2,d:yesterday}]};
    app.setState({...initial,nt:wrong,ot:ahead});
    equal(flame(),1);equal(element("#heroSub").textContent.includes("Новый Завет"),true);
  });
  await run("Прочитано заранее: свитки показывают последние прочитанные и следующие непрочитанные отрывки",()=>{
    const yesterday="2026-09-28";
    const advanced={read:[0,1,2],log:[0,1,2].map(p=>({p,d:yesterday}))};
    const initial={...app.fresh(),planChosen:true,nt:advanced,ot:advanced};
    const check=selector=>{
      const left=element(selector+" .tlink"),right=element(selector+" .nextlink");
      equal(left.querySelector(".label").textContent,"Прочитано заранее");
      equal(left.querySelector(".sub").textContent.includes("30 сентября"),true);
      equal(right.querySelector(".sub").textContent.includes("1 октября"),true);
    };
    window.testDay=29;app.setState(initial);
    check("#testaments .tcard:nth-child(1)");
    check("#testaments .tcard:nth-child(2)");
    equal(app.getState().nt.read,[0,1,2]);
    // The card must not skip the first unread passage when later entries are checked.
    const gap={read:[0,2],log:[0,2].map(p=>({p,d:"2026-09-27"}))};
    window.testDay=28;app.setState({...initial,nt:gap});
    equal(element("#testaments .tcard .tlink .sub").textContent.includes("28 сентября"),true);
    equal(element("#testaments .tcard .nextlink .sub").textContent.includes("29 сентября"),true);
    // Personal plans use the same presentation rule.
    const id="advance-card";window.ogPlanAdd({id,name:"Чтение заранее",books:["Ин."],start:app.today(),by:"chapters",amount:1});
    const st=app.getState();st.plans[id].nt=advanced;
    window.testDay=29;app.setState(st);
    check("#xCards .tcard");
    equal(app.getState().plans[id].nt.read,[0,1,2]);
  });

  await run("Вчерашнее чтение в личном расписании остаётся в запасе",()=>{
    const id="advance-main";window.ogPlanAdd({id,name:"Личное чтение",books:["Ин."],start:app.today(),by:"chapters",amount:1});
    window.ogSetPage("plan");chooseMain("Личное чтение");window.ogSetPage("home");
    const st=app.getState();st.plans[id].nt={read:[0,1],log:[{p:0,d:app.today()},{p:1,d:app.today()}]};
    window.testDay=29;app.setState(st);
    equal(element("#heroFlame").classList.contains("off"),false);
    equal(element("#heroFlame").classList.contains("half"),false);
    equal(element("#heroFlame").classList.contains("full"),true);
    equal(element("#xCards .tlink .label").textContent,"Прочитано заранее");
    equal(app.getState().plans[id].nt.log,st.plans[id].nt.log);
    window.testDay=30;app.setState(st);
    equal(element("#heroFlame").classList.contains("off"),true);
  });

  await run("Главное расписание зажигает пламя полностью при непрочитанном дополнительном", () => {
    window.ogPlanAdd({id:"unread-extra",name:"Дополнительное",books:["Ин."],start:app.today(),by:"chapters",amount:1});
    mark(1);equal(element("#heroFlame").classList.contains("half"),true);
    mark(2);equal(element("#heroFlame").classList.contains("half"),false);
    equal(element("#heroFlame").classList.contains("off"),false);equal(element("#heroSub").textContent,"");
  });

  await run("История прочтения раскрывается из корешка книги", async () => {
    const church=window.OgonekBibleSchedule.buildSched({id:"spb"});
    const positions=church.plan.flatMap((row,i)=>row[2]==="Быт."?[i]:[]);
    app.setState({...app.fresh(),planChosen:true,ot:{read:positions,log:positions.map(p=>({p,d:app.today()}))}});
    app.openBooks();
    try {
      const counts=[...document.querySelectorAll(".fmodal .bshelf.lib .bplank .shelf-cycle em")];
      equal(counts.map(n=>n.textContent),["0","0"]);
      counts[0].closest("button").click();
      equal(element(".fmodal .shelf-popover").textContent.includes("Полных прочтений: 0"),true);
      const spine=element('.fmodal .bshelf.lib .spine[title="Бытие"]');
      spine.click();
      const pop=element(".fmodal .bcase .shelf-popover");
      equal(pop.textContent.includes("Полных прочтений: 1"),true);
      equal(pop.querySelector(".shelf-repeat"),null);
      equal(spine.getAttribute("aria-expanded"),"true");
      pop.querySelector("summary").click();
      equal(pop.querySelector("details").open,true);
      pop.querySelector(".shelf-popover-close").click();
      equal(document.querySelector(".fmodal .shelf-popover"),null);
    } finally {document.querySelector(".fmodal .bshelf.lib .fclose").click();}
  });

  await run("Прочитанные Бытие и Матфея остаются подсвеченными после запуска нового расписания", () => {
    const engine=window.OgonekBibleSchedule,church=engine.buildSched({id:"spb"});
    const progress=(k,book)=>{
      const read=church.plan.flatMap((row,p)=>engine.dayParts(row,k).some(([b])=>b===book)?[p]:[]);
      return {read,log:read.map(p=>({p,d:"2026-09-27"}))};
    };
    const ot=progress("ot","Быт."),nt=progress("nt","Мф.");
    app.setState({...app.fresh(),planChosen:true,ot,nt});
    const checkShelf=(n=1)=>{
      app.openBooks();
      try{
        for(const book of ["Быт.","Мф."]){
          const spine=element('.fmodal .bshelf.lib .spine[title="'+engine.BOOK[book].n+'"]');
          equal(spine.classList.contains("unread"),false);
          spine.click();
          equal(element(".fmodal .shelf-popover").textContent.includes("Полных прочтений: "+n),true);
        }
        equal(element('.fmodal .bshelf.lib .spine[title="Исход"]').classList.contains("unread"),true);
      }finally{element(".fmodal .bshelf.lib .fclose").click();}
    };
    checkShelf();
    const id="library-repeat",def={id,name:"Повторение",custom:true,shelfRepeat:true,layout:"balanced-v2",books:["Быт.","Мф."],start:app.today(),by:"chapters",amount:1};
    window.ogPlanAdd(def);
    checkShelf();
    const S=engine.buildSched(def),st=app.getState(),k=S.keys[0];
    st.plans[id][k]={read:[0],log:[{p:0,d:app.today()}]};
    app.setState(st);
    checkShelf();
    window.ogPlanRemove(id);
    checkShelf();
    const read=S.plan.map((_,p)=>p);
    st.plans[id][k]={read,log:read.map(p=>({p,d:app.today()}))};
    app.setState(st);
    checkShelf(2);
    equal(app.summary().books.filter(b=>["Быт.","Мф."].includes(b.a)).map(b=>b.n),[2,2]);
  });

  await run("Архив и полное прочтение Завета сохраняют подсветку и историю", () => {
    const engine=window.OgonekBibleSchedule,books=engine.BOOKS.filter(b=>b.t==="nt").map(b=>b.a);
    const def={id:"archived-nt",name:"Новый Завет",custom:true,layout:"balanced-v2",books,start:"2026-09-01",by:"chapters",amount:26};
    const finished={id:def.id,def,name:def.name,start:def.start,end:"2026-09-27",gone:true,cel:true};
    app.setState({...app.fresh(),planChosen:true,finished:[finished]});
    const checkShelf=()=>{
      app.openBooks();
      try{
        const spines=[...document.querySelectorAll(".fmodal .bible-shelfrow")][1].querySelectorAll(".spine");
        equal(spines.length,27);
        equal([...spines].filter(s=>!s.classList.contains("unread")).length,27);
        equal([...document.querySelectorAll(".fmodal .shelf-cycle em")].map(e=>e.textContent),["0","1"]);
        const spine=element('.fmodal .bshelf.lib .spine[title="'+engine.BOOK["Мф."].n+'"]');
        spine.click();
        equal(element(".fmodal .shelf-popover").textContent.includes("Полных прочтений: 1"),true);
      }finally{element(".fmodal .bshelf.lib .fclose").click();}
    };
    checkShelf();
    window.ogPlanAdd({...def,id:"new-nt",start:app.today(),shelfRepeat:true});
    checkShelf();
    equal(app.summary().books.filter(b=>books.includes(b.a)).length,27);
  });

  await run("После завершения Бытия профиль публикует книжную полку без вложенных массивов", () => {
    const church=window.OgonekBibleSchedule.buildSched({id:"spb"});
    const genesis=church.plan.flatMap((part,i)=>part[2]==="Быт."?[i]:[]);
    equal(genesis.length>0,true);
    const completed={read:genesis,log:genesis.map(p=>({p,d:app.today()}))};
    app.setState({...app.fresh(),planChosen:true,ot:completed});
    const summary=app.summary();
    const book=summary.books.find(x=>x.a==="Быт.");
    equal(!!book,true);
    equal(book.d,app.today());
    equal(book.n,1);
    equal(summary.books.some(Array.isArray),false);
    // Friend-facing data can still be rendered by the old bookshelf UI.
    app.openBooks(summary.books,"Друг");
    try {
      const genesisSpine = element('.bshelf.lib .spine[title="Бытие"]');
      equal(genesisSpine.classList.contains("unread"), false);
      genesisSpine.click();
      equal(element(".bshelf.lib .shelf-popover").textContent.toLowerCase().includes("прочитана"), true);
    } finally {
      document.querySelector(".bshelf.lib .fclose").click();
    }
  });

  await run("Викторина открывается после чтения и даёт XP за первую попытку", async () => {
    equal(document.querySelectorAll("#quiz .qopt").length, 0);
    mark(1);
    mark(2);

    const xp = app.getState().xp;
    const questions = window.QUIZ_D[0];
    answer("nt-0", questions.nt[2]);
    equal(app.getState().quiz["nt-0"].wrong, [questions.nt[2]]);
    equal(app.getState().xp, xp);
    answer("nt-0", questions.nt[1]);
    equal(app.getState().quiz["nt-0"].first, false);
    equal(app.getState().xp, xp);
    await new Promise(resolve => setTimeout(resolve, 2100));
    answer("ot-0", questions.ot[1]);
    equal(app.getState().quiz["ot-0"].first, true);
    equal(app.getState().xp, xp + 5);
    answer("ot-0", questions.ot[1]);
    equal(app.getState().xp, xp + 5);
  });

  await run("Рекорд учитывает текущую серию и сохраняет более длинную прошлую",()=>{
    const log=Array.from({length:9},(_,p)=>({p,d:"2026-09-"+(20+p)}));
    const nt={log,read:log.map(x=>x.p)};
    app.setState({...app.fresh(),planChosen:true,nt,best:1});
    equal(app.summary().streak,9);
    equal(app.summary().best,9);
    equal(app.getState().best,9);
    app.setState({...app.fresh(),planChosen:true,nt,best:24});
    equal(app.summary().best,24);
    window.testDay=30;
    app.setState({...app.fresh(),planChosen:true,nt,best:1});
    equal(app.summary().best,9);
  });

  await run("Прочитанные заранее отрывки сохраняют серию через пропущенный день", () => {
    window.testDay = 30;
    const progress = {
      log: [{ d: "2026-09-28", p: 0 }, { d: "2026-09-28", p: 1 }],
      read: [0, 1],
    };
    app.setState({ ...app.fresh(), planChosen: true, nt: progress, ot: progress });
    equal(app.getState().frzDays, ["2026-09-29"]);
    equal(app.summary().streak, 2);
  });

  await run("Восстановление по одному Завету за пропущенный день",()=>{
    window.testDay=30;
    const t=app.today(),old="2026-09-28",base={read:[0,2],log:[{p:0,d:old},{p:2,d:t}]};
    app.setState({...app.fresh(),planChosen:true,nt:base,ot:base});
    equal(app.summary().streak,1);
    equal(element("#heroFlame").classList.contains("smolder"),false);
    equal(element("#streakRepair").textContent.includes("0 из 1"),true);
    const st=app.getState();st.nt.read.push(1);st.nt.log.push({p:1,d:t});app.setState(st);
    equal(app.summary().streak,3);
    const both=app.getState();both.ot.read.push(1);both.ot.log.push({p:1,d:t});app.setState(both);
    equal(app.summary().streak,3);
    equal(element("#heroFlame").classList.contains("smolder"),false);
    equal(element("#streakRepair").hidden,true);
  });

  await run("Библия за 30 дней: главы равномерно и без разрывов между книгами", () => {
    const engine=window.OgonekBibleSchedule,{BOOKS,dayParts,buildSched}=engine;
    for(const mode of ["seq","par"]){
      const S=buildSched({id:"test-month",layout:"balanced-v2",mode,by:"end",start:"2026-12-01",end:"2026-12-30"});
      equal(S.plan.length,30);
      const flatten=(row,k)=>dayParts(row,k).flatMap(([book,ref])=>{const [a,b]=ref.split("–").map(Number);return Array.from({length:(b||a)-a+1},(_,i)=>book+" "+(a+i))});
      for(const k of S.keys){const expected=BOOKS.filter(b=>mode==="seq"||b.t===k).flatMap(b=>b.v.map((_,i)=>b.a+" "+(i+1)));equal(S.plan.flatMap(row=>flatten(row,k)),expected);
        const sizes=S.plan.map(row=>flatten(row,k).length);equal(Math.max(...sizes)-Math.min(...sizes)<=1,true)}
      equal(S.plan.some(row=>S.keys.some(k=>dayParts(row,k).length>1)),true);
    }
    const old=buildSched({id:"old-month",mode:"seq",by:"end",start:"2026-12-01",end:"2026-12-30"});
    equal(old.plan.length>=66,true);equal(old.plan.every(row=>!row[7]),true);
    const id="test-cross-book";window.ogPlanAdd({id,layout:"balanced-v2",name:"Руфь и 1 Царств",books:["Руфь","1 Цар."],start:app.today(),mode:"seq",by:"chapters",amount:5});
    equal(window.ogPlanToday(id).refs,["Руфь 1–4","1 Цар. 1"]);
    equal(window.ogPlanToday(id).urls.map(u=>u.includes("/ruth/")||u.includes("/1sam/")),[true,true]);
    equal(document.querySelectorAll('#xCards .tlink .reading-segment-link').length,2);
    window.ogPlanMark(id);equal(app.getState().plans[id].ot.read,[0]);
    equal(window.ogPlanNext(id).refs,["1 Цар. 2–6"]);
    window.ogPlanUndo(id);equal(window.ogPlanToday(id).refs,["Руфь 1–4","1 Цар. 1"]);
  });

  await run("Где я: карта есть у любого личного расписания и показывает его собственный прогресс", () => {
    const song="where-song",other="where-other",ms="where-ministry";
    window.ogPlanAdd({id:song,name:"Песнь Песней",books:["Песн."],start:app.today(),by:"chapters",amount:1});
    window.ogPlanAdd({id:other,name:"Руфь и Иоанн",books:["Руфь","Ин."],mode:"par",start:app.today(),by:"chapters",amount:1});
    window.ogPlanAdd({id:ms,name:"Книга служения",ms:559,start:app.today(),by:"pages",amount:1});
    const card=name=>[...document.querySelectorAll("#xCards .xcard")].find(c=>c.querySelector("h2").textContent===name);
    const songCard=()=>card("Песнь Песней"),mapBtn=c=>c.querySelector(".xmapbtn");
    equal(!!element("#primMapBtn"),true);
    for(const c of [songCard(),card("Руфь и Иоанн"),card("Книга служения")]){
      equal(mapBtn(c).textContent,"Где я?");
      equal(mapBtn(c).getAttribute("aria-expanded"),"false");
    }
    mapBtn(songCard()).click();
    try{
      equal(mapBtn(songCard()).getAttribute("aria-expanded"),"true");
      equal(!!songCard().querySelector(".cmap-single"),true);
      equal(songCard().querySelector(".tgrid"),null);
      equal(songCard().querySelector(".cmrow.now .cmref").textContent,"Песн. 1");
      equal(!!card("Руфь и Иоанн").querySelector(".tgrid"),true);
      const mark=()=>songCard().querySelector(".cmrow.now .scheck");
      mark().click();mark().click();
      equal(mark().getAttribute("aria-pressed"),"true");
      equal(app.getState().plans[song].ot.read,[0]);
      equal(app.getState().plans[other].ot.read,[]);
      equal(app.getState().ot.read,[]);
      mark().click();
      equal(app.getState().plans[song].ot.read,[]);
      equal(mark().getAttribute("aria-pressed"),"false");
      const more=[...songCard().querySelectorAll(".xmall")].find(b=>b.textContent==="Показать дальше");
      const count=songCard().querySelectorAll(".cmrow").length;more.click();
      equal(songCard().querySelectorAll(".cmrow").length>count,true);
    }finally{if(mapBtn(songCard()).getAttribute("aria-expanded")==="true")mapBtn(songCard()).click();}
    equal(!!songCard().querySelector(".tgrid"),true);
    mapBtn(card("Руфь и Иоанн")).click();
    equal(card("Руфь и Иоанн").querySelectorAll(".cmrow.now .scheck").length,2);
    mapBtn(card("Руфь и Иоанн")).click();
    mapBtn(card("Книга служения")).click();
    equal(!!card("Книга служения").querySelector(".xmgrid"),true);
    mapBtn(card("Книга служения")).click();
    element("#primMapBtn").click();equal(!!element("#primMap .cmlist"),true);element("#primMapBtn").click();
  });

  await run("Своё расписание разбивает книгу на главы и хранит отдельный прогресс", () => {
    const id = "test-jude";
    window.ogPlanAdd({
      id, name: "Послание Иуды", books: ["Иуд."], start: app.today(),
      by: "chapters", amount: 1,
    });
    equal(window.ogPlanToday(id).refs, ["Иуд. 1"]);
    equal(window.ogPlanToday(id).done, false);
    window.ogPlanMark(id);
    window.ogPlanMark(id);
    equal(app.getState().plans[id].nt.read, [0]);
    equal(app.getState().nt.read, []);
    equal(window.ogPlanToday(id).done, true);
    equal(window.ogPlanNext(id), null);
    window.ogPlanUndo(id);
    equal(window.ogPlanToday(id).done, false);
  });

  await run("Сохранение старого формата восстанавливает отметки и убирает дубликаты", () => {
    app.setState({
      v: 2,
      nt: { log: [{ d: app.today(), p: 0 }, { d: app.today(), p: 0 }] },
      xp: 20,
    });
    equal(app.getState().v, 3);
    equal(app.getState().nt.read, [0]);
    equal(app.getState().xp, 20);
    equal(app.summary().ntNext, 1);
  });

  await run("Расписание не позволяет отмечать дни задним числом", () => {
    window.testDay = 29;
    app.setState({ ...app.fresh(), planChosen: true });
    window.ogSetPage("plan");
    const past = element("#sched .scheck.past");
    past.click();
    past.click();
    equal(app.getState().nt.read, []);
    equal(app.getState().ot.read, []);
  });

  await run("Главное расписание определяет книгу и огонёк на глобусе", () => {
    const id = "test-globe";
    window.ogPlanAdd({
      id, name: "Мой план", books: ["Иуд.", "Откр."], start: app.today(),
      by: "chapters", amount: 1,
    });
    mark(2);
    const globe = window.OgonekGlobe;
    const position = () => globe.schedulePosition(app.summary().globeSchedule, app.today());
    equal(position().spots, [{ b: globe.bookIndex("Мф."), l: false }, { b: globe.bookIndex("Быт."), l: true }]);

    window.ogSetPage("plan");
    chooseMain("Мой план");
    equal(element("#schedList .slwrap.slmain .slcompact-title").textContent, "Мой план");
    equal(position().refs, ["Новый Завет: Иуд. 1"]);
    equal(position().spots, [{ b: globe.bookIndex("Иуд."), l: false }]);
    equal(app.getState().ot.read, [0]);
    equal(JSON.parse(localStorage.getItem("ogonek-rv-year1")).globeSchedule, id);

    window.ogPlanMark(id);
    equal(position().refs, ["Новый Завет: Откр. 1"]);
    equal(position().spots, [{ b: globe.bookIndex("Откр."), l: true }]);
    window.ogPlanRemove(id);
    equal(position().b, globe.bookIndex("Мф."));
  });

  await run("Нижняя панель переключает Глобус, Сокровища и главную",async()=>{
    const G=window.OgonekGlobe,prev=window.ogonekOpenGlobe;
    window.ogonekOpenGlobe=()=>G.open({people:[]});
    try{
      element("#botNav .bnglobe").click();await Promise.resolve();
      equal(G.isOpen(),true);
      element("#gemNav").click();await Promise.resolve();
      equal(G.isOpen(),false);
      equal(document.body.classList.contains("globe-open"),false);
      equal(element("#botNav .on").id,"gemNav");
      element(".gem-menu-modal .gem-diamond-section");
      const menu=element(".gem-menu-modal"),sheet=element(".gem-menu-sheet");
      sheet.scrollTop=100;const scroll=sheet.scrollTop;
      for(let i=0;i<3;i++){
        element("#gemNav").click();await Promise.resolve();
        equal(document.querySelector(".gem-menu-modal")===menu,true);
        equal(sheet.scrollTop,scroll);
        equal(element("#botNav .on").id,"gemNav");
      }
      element("#botNav [data-nav-page=home]").click();await Promise.resolve();
      equal(document.querySelector(".gem-menu-modal"),null);
      equal(element("#botNav .on").dataset.navPage,"home");
    }finally{G.close();window.ogonekOpenGlobe=prev}
  });

  await run("Вчерашний огонёк на глобусе погас, а сегодняшний горит", () => {
    const globe = window.OgonekGlobe;
    const now = new Date(), past = new Date(now); past.setDate(past.getDate() - 1);
    const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    const today = iso(now), yesterday = iso(past), book = globe.bookIndex("4 Цар.");
    const user = {id:"regression",name:"Sergei",b:book,plan:"Моё расписание",refs:["4 Цар. 25"],streak:1,
      lit:yesterday,seen:yesterday,spots:[{b:book,l:true}]};
    globe.open({people:[user]});
    try {
      equal(element(".gstat").textContent.includes("пламенеют: 0"),true);
      globe.setPeople([{...user,lit:today,seen:today}]);
      equal(element(".gstat").textContent.includes("пламенеют: 1"),true);
      globe.setPeople([{...user,lit:"",seen:yesterday}]);
      equal(element(".gstat").textContent.includes("пламенеют: 0"),true);
    } finally {globe.close();}
  });

  await run("Выбирают рядом с заголовком глобуса без кнопки Другие расписания", () => {
    const id = "test-ministry";
    const name = "Читаю служение";
    window.ogPlanAdd({ id, name, ms: 559, start: app.today(), by: "pages", amount: 1 });
    window.ogSetPage("plan");
    chooseMain("Читаю служение");
    const globe = window.OgonekGlobe;
    equal(app.getState().globeSchedule, id);
    equal(app.summary().globeSchedule.name, "Церковь в Санкт-Петербурге");
    const church = window.OgonekBibleSchedule.buildSched({ id: "spb" });
    const completedTrack = () => ({
      read: church.plan.map((_, index) => index),
      log: church.plan.map((_, index) => ({ p: index, d: app.today() })),
    });
    app.setState({ ...app.getState(), nt: completedTrack(), ot: completedTrack() });
    const position = globe.schedulePosition(app.summary().globeSchedule, app.today());
    equal(position.plan, name);
    equal(position.b, -1);
    equal(position.spots, []);

    globe.open({ people: [
      { ...position, id: "test", name: "Руслан", rel: "me" },
      { id: "choosing", name: "Новичок", b: -2, plan: "", rel: "" }
    ] });
    try {
      equal(document.querySelector(".gother"), null);
      equal(element(".gisl").parentElement.classList.contains("gtop"), true);
      equal(element(".gisl").hidden, false);
      equal(element(".gisl").textContent.includes("Выбирают"), true);
      equal(element(".gisl").textContent.includes("1"), true);
      element(".gisl").click();
      equal(element(".gcard .gname").textContent, "🏝 Выбирают");
      const filter = label => [...document.querySelectorAll(".gchips .gchip")]
        .find(button => button.textContent.trim() === label);
      filter("Все").click();
      filter("Пламенеют").click();
      filter("Я").click();
      equal(element(".gcard .gname").textContent, "Руслан (вы)");
      equal(element(".gcard .gline:last-child").textContent, name);
    } finally {
      globe.close();
    }
  });

  await run("Челлендж можно выбрать главным среди трёх расписаний", () => {
    window.testDay = 35;
    app.setState({
      ...app.fresh(), planChosen: true, tracks: { spb: true, conf: true },
      conf: { joined: "2026-10-01" },
    });
    window.ogPlanAdd({
      id: "test-extra", name: "Мой план", books: ["Иуд."], start: app.today(),
      by: "chapters", amount: 1,
    });
    window.ogSetPage("plan");
    chooseMain("«Божья гора»");
    equal(document.querySelectorAll("#schedList .slcompact").length,3);
    equal(element("#schedList .slmain .slcompact-title").textContent,"«Божья гора»");
    const globe = window.OgonekGlobe;
    const position = globe.schedulePosition(app.summary().globeSchedule, app.today());
    equal(position.plan, "Божья гора");
    equal(position.b, globe.bookIndex("Исх."));
    chooseMain("Церковь");
    equal(globe.schedulePosition(app.summary().globeSchedule, app.today()).b, globe.bookIndex("Мф."));
  });

  await run("Расписание группы можно сделать главным", () => {
    window.ogPlanAdd({
      id: "fire-TEST01", name: "Чтение группы", books: ["Иуд."], start: app.today(),
      by: "chapters", amount: 1,
    });
    window.ogSetPage("plan");
    chooseMain("Чтение группы");
    equal(app.summary().globeSchedule.passages[0].ref, "Иуд. 1");
    window.ogPlanRemove("fire-TEST01");
    equal(app.summary().globeSchedule.passages[0].ref, "Мф. 1:1–2");
  });

  await run("При повторном открытии сохраняются главное расписание и позиция на глобусе", async () => {
    const id = "test-restore";
    window.ogPlanAdd({
      id, name: "Мой сохранённый план", books: ["Иуд.", "Откр."], start: app.today(),
      by: "chapters", amount: 1,
    });
    window.ogPlanMark(id);
    mark(2);
    window.ogSetPage("plan");
    chooseMain("Мой сохранённый план");

    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.src = "/?restore=1";
    const loaded = new Promise(resolve => frame.addEventListener("load", resolve, { once: true }));
    document.body.append(frame);
    try {
      await loaded;
      const restored = frame.contentWindow;
      const reopenedApp = restored.Ogonek;
      const globe = restored.OgonekGlobe;
      const position = globe.schedulePosition(reopenedApp.summary().globeSchedule, reopenedApp.today());
      equal(position.plan, "Мой сохранённый план");
      equal(position.refs, ["Новый Завет: Откр. 1"]);
      equal(position.spots, [{ b: globe.bookIndex("Откр."), l: true }]);
      equal(reopenedApp.getState().ot.read, [0]);
      equal(restored.document.querySelector("#schedList .slwrap.slmain .slcompact-title").textContent,
        "Мой сохранённый план");
    } finally {
      frame.remove();
    }
  });

  await run("Отмена чтения не сбрасывает выбор главного расписания для публикации", () => {
    const id = "test-undo-main";
    window.ogPlanAdd({
      id, name: "Мой главный план", books: ["Иуд.", "Откр."], start: app.today(),
      by: "chapters", amount: 1,
    });
    mark(1);
    window.ogSetPage("plan");

    const summaries = [];
    app.onSave = () => summaries.push(app.summary().globeSchedule);
    try {
      chooseMain("Мой главный план");
      window.ogSetPage("home");
      element("#testaments .tcard .undolink").click();
      equal(app.getState().nt.read, []);
      equal(app.getState().globeSchedule, id);
      equal(summaries.map(schedule => schedule.name), ["Мой главный план", "Мой главный план"]);
      equal(summaries[1].passages, [{ ref: "Иуд. 1", url: "https://bible.recoveryversion.ru/jude/1/1", key: "nt", label: "Новый Завет", ahead: 0, last: "" }]);
    } finally {
      app.onSave = null;
    }
  });

  await run("Задание со стихами полностью закрывает книжную полку",()=>{
      const plan=window.OgonekBibleSchedule.buildSched({id:"spb"});
      const progress={read:plan.plan.map((_,i)=>i),log:[]};
      app.setState({...app.fresh(),planChosen:true,nt:progress,ot:progress});
      window.ogSetPage("awards");
      element("#gemNav").click();
      const menu=element(".gem-menu-modal");
      element("#gemNav").click();
      equal(document.querySelector(".gem-menu-modal")===menu,true);
      element(".knowledge-stage-tile").click();
      const sheet=element(".gem-knowledge-sheet");
      element("#gemNav").click();
      equal(document.querySelector(".gem-knowledge-sheet")===sheet,true);
      element(".gem-knowledge-sheet .gem-match-board");
      for(const layer of [sheet,sheet.closest(".gem-knowledge-modal")]){
        equal(getComputedStyle(layer).backgroundColor.startsWith("rgb("),true);
      }
      element("#botNav [data-nav-page=home]").click();
  });

  await run("Рубины: короткий стих требует все слова вместо пяти", () => {
    const vk=window.OgonekVerseKnowledge;
    equal(vk.wordProgress("Я и Отец — одно.","Я и Отец"),{correct:3,required:4,complete:false});
    equal(vk.wordProgress("Я и Отец — одно.","Я и Отец одно"),{correct:4,required:4,complete:true});
    equal(vk.wordProgress("Не убей","НЕ убей!"),{correct:2,required:2,complete:true});
    equal(vk.wordsMatch("Не убей","Не не"),false);
    equal(vk.wordsMatch("",""),false);
    equal(vk.wordProgress("Один два три четыре пять шесть","шесть пять три два один"),{correct:5,required:5,complete:true});
    const v=window.OgonekImportantVerses.find(v=>v.book==="Ин."&&v.cv==="10:30");
    equal(!!v,true);
    const next=app.getState();next.verseKnowledge={mastered:[],levels:{[vk.key(v)]:3}};app.setState(next);
    element("#gemChip").click();element('.knowledge-stage-tile[aria-label^="Этап 3."]').click();
    const input=element(".knowledge-answer-input"),counter=element(".knowledge-word-counter");
    equal(input.placeholder,"Введите стих целиком");equal(counter.textContent,"0/4");
    input.value="Я и Отец";input.dispatchEvent(new Event("input",{bubbles:true}));
    equal(counter.textContent,"3/4");equal(counter.classList.contains("complete"),false);
    element(".knowledge-answer-form").requestSubmit();equal(app.getState().verseKnowledge.mastered.length,0);
    input.value="Я и Отец одно";input.dispatchEvent(new Event("input",{bubbles:true}));
    equal(counter.textContent,"4/4");equal(counter.classList.contains("complete"),true);
    element(".knowledge-answer-form").requestSubmit();
    equal(app.getState().verseKnowledge.mastered.includes(vk.key(v)),true);
    equal(element(".ruby-earned-count").textContent,"+1 рубин");
    element(".ruby-earned-overlay").remove();
    [...document.querySelectorAll(".gmodal .linkbtn")].find(b=>b.textContent==="Все этапы").click();
    element(".gem-menu-modal .fclose").click();
  });

  await run("Рубин: эффект за каждое новое начисление, даже при частичном ответе", () => {
    const vk=window.OgonekVerseKnowledge;
    const verses=vk.bank(window.OgonekImportantVerses).filter(v=>vk.wordsMatch(v.text,v.text)).slice(0,2);
    equal(verses.length,2);
    const next=app.getState();
    next.verseKnowledge={mastered:[],levels:Object.fromEntries(verses.map(v=>[vk.key(v),3]))};
    app.setState(next);
    element("#gemChip").click();
    element('.knowledge-stage-tile[aria-label^="Этап 3."]').click();
    const form=element(".knowledge-answer-form"),inputs=[...form.querySelectorAll("textarea")];
    equal(inputs.length,2);
    inputs.forEach(input=>input.value="ошибочныйответ");
    form.requestSubmit();
    equal(document.querySelector(".ruby-earned-overlay"),null);
    equal(app.getState().verseKnowledge.mastered,[]);
    inputs[0].value=verses[0].text;form.requestSubmit();
    equal(element(".ruby-earned-count").textContent,"+1 рубин");
    equal(element("#rubyChipText").textContent,"1");
    equal(inputs[0].disabled,true);
    const first=element(".ruby-earned-overlay");
    form.requestSubmit();
    equal(element(".ruby-earned-overlay")===first,true);
    equal(element("#rubyChipText").textContent,"1");
    inputs[1].value=verses[1].text;form.requestSubmit();
    equal(element(".ruby-earned-count").textContent,"+1 рубин");
    equal(element("#rubyChipText").textContent,"2");
    equal(document.querySelectorAll(".ruby-earned-overlay").length,1);
    equal(app.getState().verseKnowledge.mastered.length,2);
    element(".ruby-earned-overlay").remove();
    [...document.querySelectorAll(".gmodal .linkbtn")].find(b=>b.textContent==="Все этапы").click();
    equal(element(".gem-ruby-section .gem-section-total").textContent,"2");
    element(".gem-menu-modal .fclose").click();
  });

  await run("Сокровища: личные суммы в строках заголовков без увеличения высоты", () => {
    const vk=window.OgonekVerseKnowledge;
    const totals=()=>[...document.querySelectorAll(".gem-section-total")].map(x=>x.textContent);
    element("#gemNav").click();
    try{
      equal(totals(),["0","0"]);
      const sheet=element(".gem-menu-sheet");
      sheet.style.maxWidth="320px";
      const heights=()=>[...sheet.querySelectorAll(".gem-section-heading")].map(x=>x.getBoundingClientRect().height);
      const before=heights();
      const next=app.getState();next.gems.n=12345;
      next.verseKnowledge={mastered:vk.bank(window.OgonekImportantVerses).slice(0,42).map(v=>vk.key(v)),levels:{}};
      app.setState(next);
      equal(totals(),["12345","42"]);
      equal(totals(),[element("#gemChipText").textContent,element("#rubyChipText").textContent]);
      equal(heights(),before);
      for(const total of sheet.querySelectorAll(".gem-section-total")){
        const r=total.getBoundingClientRect(),h=total.parentElement.getBoundingClientRect();
        equal(r.left>=h.left&&r.right<=h.right+1&&r.top>=h.top-1&&r.bottom<=h.bottom+1,true);
      }
    }finally{element(".gem-menu-modal .fclose").click();}
  });

  await run("Алмазы: отдельная кнопка начала и продолжения теста", () => {
    element("#gemChip").click();
    equal(element(".gem-start-test").textContent,"Начать тест");
    equal(element(".gem-start-test").disabled,true);
    element(".gem-menu-modal .fclose").click();
    const next=app.getState();
    next.nt.read=Array.from({length:70},(_,i)=>i);
    next.ot.read=Array.from({length:70},(_,i)=>i);
    app.setState(next);
    element("#gemChip").click();
    equal(element(".gem-start-test").disabled,false);
    element(".gem-start-test").click();
    element(".gmodal .gtest");
    const questions=app.getState().gems.active.qs.map(q=>q.id);
    equal(questions.length,10);
    element(".gmodal .fclose").click();
    equal(element(".gem-start-test").textContent,"Продолжить тест");
    equal(element(".gem-start-test").disabled,false);
    element(".gem-start-test").click();
    equal(app.getState().gems.active.qs.map(q=>q.id),questions);
    element(".gmodal .gtest");
    element(".gmodal .fclose").click();
    element(".gem-menu-modal .fclose").click();
  });

  await run("Рубины: гибкие ссылки, е/ё и диктовка без изменения алмазов", () => {
    const vk=window.OgonekVerseKnowledge,books=window.OgonekBibleSchedule.BOOKS;
    const target={book:"Мф.",cv:"2:2"};
    for(const input of ["Мф. 2:2","Мф 2 2","mf 2 2","MF. 2.2","Матфея 2 2","Матфей 2:2","Евангелие от Матфея 2:2","Мф2,2"])equal(vk.referenceMatches(input,target,books),true);
    for(const input of ["Мк. 2:2","Мф. 22:2","Мф. 2:22","Мф 22","Мф. 2:3"])equal(vk.referenceMatches(input,target,books),false);
    equal(vk.referenceMatches("Мф 12 3",{book:"Мф.",cv:"1:23"},books),false);
    equal(vk.referenceMatches("1 Ин 2 3",{book:"1 Ин.",cv:"2:3"},books),true);
    equal(vk.referenceMatches("Ин 2 3",{book:"1 Ин.",cv:"2:3"},books),false);
    equal(vk.wordsMatch("Всё ещё идёт вперёд днём","все еще идет вперед днем"),true);
    const verse=vk.bank(window.OgonekImportantVerses).find(v=>v.book==="Мф."&&vk.wordsMatch(v.text,v.text));
    const next=app.getState();next.gems.n=24;next.verseKnowledge={mastered:[],levels:{[vk.key(verse)]:2}};app.setState(next);
    element("#gemChip").click();
    element('.knowledge-stage-tile[aria-label^="Этап 2."]').click();
    function checkAnswerContrast(){
      const field=element(".knowledge-answer-input"),style=getComputedStyle(field);
      equal(style.borderTopWidth,"2px");
      equal(style.color===style.backgroundColor,false);
      equal(style.color,getComputedStyle(element(".knowledge-answer-prompt")).color);
      equal(style.webkitTextFillColor,style.color);
    }
    checkAnswerContrast();
    const ref=element(".knowledge-answer-input");ref.value="mf "+verse.cv.replace(":"," ");
    element(".knowledge-single-check").click();
    equal(ref.disabled,true);equal(app.getState().verseKnowledge.levels[vk.key(verse)],3);
    const descriptor=Object.getOwnPropertyDescriptor(window,"SpeechRecognition");let recognition;
    class FakeRecognition{
      constructor(){recognition=this;this.aborted=false}
      start(){this.started=true}
      stop(){this.onend?.()}
      abort(){this.aborted=true;this.onend?.()}
    }
    Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:FakeRecognition});
    try{
      [...document.querySelectorAll(".gmodal .btn-main")].find(b=>b.textContent==="Перейти к этапу 3").click();
      const mic=element(".knowledge-mic"),input=element(".knowledge-answer-input");
      checkAnswerContrast();
      equal(input.tagName,"TEXTAREA");equal(!!mic.querySelector("svg"),true);
      const initialHeight=input.clientHeight;
      mic.click();equal(recognition.started,true);equal(recognition.lang,"ru-RU");
      recognition.onresult({results:[[{transcript:verse.text.replace(/ё/gi,"е")}]]});
      equal(input.value,verse.text.replace(/ё/gi,"е"));
      equal(element(".knowledge-word-counter").textContent,"5/5");
      const longText=Array(8).fill(verse.text).join(" ");
      recognition.onresult({results:[[{transcript:longText}]]});
      equal(input.value,longText);equal(input.clientHeight>initialHeight,true);
      equal(input.scrollHeight<=input.clientHeight+1,true);
      equal(input.scrollWidth<=input.clientWidth+1,true);
      equal(app.getState().gems.n,24);equal(app.getState().verseKnowledge.mastered.length,0);
      element(".knowledge-answer-form").requestSubmit();
      equal(recognition.aborted,true);equal(app.getState().gems.n,24);
      equal(app.getState().verseKnowledge.mastered,[vk.key(verse)]);
      element(".ruby-earned-overlay").remove();
      [...document.querySelectorAll(".gmodal .linkbtn")].find(b=>b.textContent==="Все этапы").click();
      element(".gem-menu-modal .fclose").click();
    }finally{
      if(descriptor)Object.defineProperty(window,"SpeechRecognition",descriptor);else delete window.SpeechRecognition;
    }
  });

  await run("Рубины: одна голосовая сессия для нескольких стихов, повторный запуск и остановка", () => {
    const vk=window.OgonekVerseKnowledge;
    const verses=vk.bank(window.OgonekImportantVerses).filter(v=>v.book==="Мф."&&vk.wordsMatch(v.text,v.text)).slice(0,2);
    equal(verses.length,2);
    const next=app.getState();next.verseKnowledge={mastered:[],levels:Object.fromEntries(verses.map(v=>[vk.key(v),3]))};app.setState(next);
    const descriptor=Object.getOwnPropertyDescriptor(window,"SpeechRecognition");let recognition,instances=0,starts=0;
    class FakeRecognition{
      constructor(){recognition=this;instances++;this.aborted=false}
      start(){starts++;this.onstart?.()}
      stop(){this.onend?.()}
      abort(){this.aborted=true;this.onend?.()}
    }
    Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:FakeRecognition});
    try{
      element("#gemChip").click();element('.knowledge-stage-tile[aria-label^="Этап 3."]').click();
      const mics=[...document.querySelectorAll(".knowledge-mic")],inputs=[...document.querySelectorAll(".knowledge-answer-input")];
      equal(mics.length,2);
      mics[0].click();equal(starts,1);equal(recognition.continuous,true);
      recognition.onresult({results:[[{transcript:"первые слова"}]]});
      equal(inputs[0].value,"первые слова");
      mics[1].click();equal(starts,1);equal(instances,1);
      equal(mics[0].getAttribute("aria-pressed"),"false");equal(mics[1].getAttribute("aria-pressed"),"true");
      recognition.onresult({results:[[{transcript:"первые слова"}],[{transcript:"следующие слова"}]]});
      equal(inputs[0].value,"первые слова");equal(inputs[1].value,"следующие слова");
      mics[1].click();equal(mics[1].getAttribute("aria-pressed"),"false");
      mics[1].click();equal(starts,2);equal(instances,1);
      recognition.onresult({results:[[{transcript:"ещё слова"}]]});
      equal(inputs[1].value,"следующие слова ещё слова");
      element(".gmodal .fclose").click();equal(recognition.aborted,true);
      element(".gem-menu-modal .fclose").click();
    }finally{
      if(descriptor)Object.defineProperty(window,"SpeechRecognition",descriptor);else delete window.SpeechRecognition;
    }
  });

  await run("Обязательный опрос закрывается только после подтверждения обоих ответов",async()=>{
    const {openSurvey}=await import("../survey/survey.js");
    const calls=[];
    const modal=openSurvey(async answers=>{
      calls.push(answers.map(ids=>[...ids]));
      if(calls.length===1)throw Error("offline");
    });
    try{
      const submit=modal.querySelector("[type=submit]");
      const back=modal.querySelector(".poll-back");
      const choose=id=>modal.querySelector('input[value="'+id+'"]').click();
      const cancel=()=>{
        equal(modal.dispatchEvent(new Event("cancel",{cancelable:true})),false);
        equal(modal.open,true);
      };
      equal(modal.querySelector(".poll-close,.poll-skip"),null);
      equal([back.hidden,submit.disabled],[true,true]);
      cancel();
      choose("read");submit.click();
      equal([back.hidden,submit.disabled],[false,true]);
      cancel();
      choose("none");back.click();
      equal(modal.querySelector("input:checked").value,"read");
      submit.click();
      equal(modal.querySelector("input:checked").value,"none");
      submit.click();await Promise.resolve();
      equal(modal.querySelector(".poll-error").hidden,false);
      cancel();
      submit.click();await Promise.resolve();
      equal(calls,[[["read"],["none"]],[["read"],["none"]]]);
      equal(modal.querySelector(".poll-thanks").hidden,false);
      modal.querySelector(".poll-thanks button").click();
      equal(modal.open,false);
    }finally{modal.remove()}
  });

  await run("Пропуск опроса требует подтверждения и сохраняет выбор при возврате",async()=>{
    const {openSurvey}=await import("../survey/survey.js");
    let skips=0,votes=0;
    const modal=openSurvey(async()=>{votes++},async()=>{
      if(++skips===1)throw Error("offline");
      return "deferred";
    });
    try{
      const click=selector=>modal.querySelector(selector).click();
      click('input[value="read"]');
      click('[type=submit]');
      click('input[value="groups"]');
      click(".poll-close");
      equal(modal.querySelector(".poll-confirm").hidden,false);
      equal(skips,0);
      click(".poll-confirm .poll-primary");
      equal(modal.querySelector("input:checked").value,"groups");
      click("form .poll-back");
      equal(modal.querySelector("input:checked").value,"read");
      click(".poll-close");
      click(".poll-confirm .poll-back");await Promise.resolve();
      equal(modal.open,true);
      equal(modal.querySelector(".poll-confirm .poll-error").hidden,false);
      click(".poll-confirm .poll-back");await Promise.resolve();
      equal([modal.open,skips,votes],[false,2,0]);
    }finally{modal.remove()}
    const other=openSurvey(async()=>{},async()=>"used");
    try{
      other.querySelector(".poll-close").click();
      other.querySelector(".poll-confirm .poll-back").click();
      await Promise.resolve();
      equal(other.open,true);
      equal(other.querySelector(".poll-close"),null);
      equal(other.querySelector("form").hidden,false);
    }finally{other.remove()}
  });

  const report = document.createElement("pre");
  report.id = "browser-test-report";
  report.dataset.result = failures ? "fail" : "pass";
  report.textContent = results.join("\n");
  document.body.append(report);
})();
