(async () => {
  const app = window.Ogonek;
  const results = [];
  let failures = 0;

  function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Ожидалось ${JSON.stringify(expected)}, получено ${JSON.stringify(actual)}`);
    }
  }

  async function run(name, scenario, reset=true) {
    try {
      if(reset){
        window.testDay = 28;
        app.setState({ ...app.fresh(), planChosen: true });
        window.ogSetPage("home");
      }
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

  function chooseMain(name) {
    const row=[...document.querySelectorAll("#schedList .slrow")].find(b=>b.querySelector(".slcompact-title")?.textContent===name);
    if(!row)throw new Error("Расписание не найдено: "+name);
    if(row.getAttribute("aria-expanded")!=="true")row.click();
    const opened=[...document.querySelectorAll("#schedList .slwrap.open")].find(w=>w.querySelector(".slcompact-title")?.textContent===name);
    if(!opened)throw new Error("Расписание не раскрылось: "+name);
    opened.querySelector(".plan-more").click();
    element(`.plan-actions-dialog[open] button[aria-label="Сделать основным: ${name}"]`).click();
  }

  function mark(index) {
    const button = element(`#testaments .tcard:nth-of-type(${index}) .tbtn`);
    button.click();
    if(!window.VSloveReaderMode?.isClassic())button.click();
  }

  function finishReport() {
    const report = document.createElement("pre");
    report.id = "browser-test-report";
    report.dataset.result = failures ? "fail" : "pass";
    report.textContent = results.join("\n");
    document.body.append(report);
  }

  if(location.search==="")await run("Серия после пропуска восстанавливается после чтения и отображается в цветах выбранной темы", () => {
    const num=element("#streak"),line=num.closest(".streakline"),hint=element("#streakRepair");
    equal(app.summary().streak,0);
    equal(num.textContent,"0");
    equal(line.classList.contains("streak-recovering"),true);
    equal(getComputedStyle(num).color,getComputedStyle(element("#streakWord")).color);
    equal(hint.hidden,false);
    equal(hint.textContent.includes("0 из 1"),true);
    const info=element("#seriesHelp");
    equal(info.open,false);
    equal(element("#seriesLabel").textContent,"Восстановить серию · 0 из 1");
    element("#heroFlame").dispatchEvent(new MouseEvent("click",{bubbles:true}));
    equal(info.open,true);
    equal(hint.getBoundingClientRect().height>0,true);
    equal(element("#seriesRules").textContent.includes("7 дней"),true);
    equal(document.querySelector("#paceCard"),null);
    mark(1);
    equal(num.textContent,"1");
    equal(hint.textContent.includes("0 из 1"),true);
    equal(line.classList.contains("streak-recovering"),true);
    mark(2);
    equal(app.summary().streak,1);
    equal(hint.textContent.includes("0 из 1"),true);
    mark(1);
    equal(app.summary().streak,5);
    equal(num.textContent,"5");
    equal(line.classList.contains("streak-recovering"),false);
    equal(hint.hidden,true);
    equal(element("#seriesLabel").textContent,"О серии");
    info.querySelector("button").click();
    equal(info.open,false);
    const root=document.documentElement,theme=root.dataset.theme;
    try{
      root.dataset.theme="light";
      equal(getComputedStyle(num).color,getComputedStyle(element("#streakWord")).color);
      root.dataset.theme="dark";
      equal(getComputedStyle(num).color,"rgb(255, 255, 255)");
    }finally{
      if(theme===undefined)delete root.dataset.theme;
      else root.dataset.theme=theme;
    }
  },false);

  // The main suite runs with reduced motion. Exercise the real CSS animation
  // separately so a removed first-page turn cannot silently pass in CI.
  if (new URLSearchParams(location.search).has("motion")) {
    await run("Искра заполняет последнюю точку только после перелистывания", async () => {
      const leaf = element(".loading-leaf");
      const spark = element(".loading-spark");
      const rays = element(".loading-rays");
      const squares = [...document.querySelectorAll(".loading-logo g rect")];
      const marks = () => squares.map(s=>getComputedStyle(s).fillOpacity).join("");
      const turn = leaf.getAnimations()[0];
      const duration = turn.effect.getTiming().duration;
      turn.pause();
      equal(getComputedStyle(element("#loading-sheet")).fill, "rgb(255, 229, 175)");
      equal(leaf.querySelector("use").getAttribute("href"), "#loading-sheet");
      // The turning sheet must stay compositable while startup blocks the main thread.
      equal(leaf.ownerSVGElement, null);
      const properties = turn.effect.getKeyframes().flatMap(frame=>Object.keys(frame));
      equal(properties.every(k=>["offset","computedOffset","easing","composite","transform","opacity"].includes(k)), true);
      for (const n of [.2, .6, 1.9, 2.3]) {
        turn.currentTime = n*duration;
        equal(marks(), "110");
        equal(getComputedStyle(spark).opacity,"0");
        const style=getComputedStyle(leaf);
        equal(style.opacity,n===1.9?"0":"1");
        if(n!==1.9){
          equal(style.visibility,"visible");
          const matrix=new DOMMatrix(style.transform);
          equal(n===.6?matrix.a<0:matrix.a>0,true);
        }
      }
      window.finishLoading();
      equal(turn.effect.getTiming().iterations, 3);
      equal(marks(), "110");
      const effects = element(".loading-logo").getAnimations({subtree:true}).filter(a=>a!==turn);
      const {delay,duration:flight,iterations} = spark.getAnimations()[0].effect.getTiming();
      equal(iterations,1);
      equal(Math.round(delay),Math.round(duration*.5));
      equal(Math.round(delay+flight),Math.round(duration*.7)+300);
      const seek = fraction => effects.forEach(a=>{a.pause();a.currentTime=delay+flight*fraction;});
      seek(.22);
      equal(getComputedStyle(spark).opacity,"1");
      equal(marks(),"110");
      seek(.54);
      equal(getComputedStyle(rays).opacity,"1");
      equal(marks(),"111");
      turn.finish();
      await turn.finished;
      effects.forEach(a=>a.finish());
      equal(marks(), "111");
      equal(getComputedStyle(spark).opacity,"0");
      equal(getComputedStyle(rays).opacity,"0");
      equal(getComputedStyle(leaf).opacity,"0");
    }, false);

    await run("Отметка остаётся под пальцем и переносит правую карточку в прочитанное", async () => {
      equal(window.OgonekProgressVisual.reduceMotion(), false);
      const page = () => element("#testaments .tcard:first-of-type .reading-book-page");
      const ref=()=>page().querySelector(".scroll-ref .name").textContent;
      const first=ref(),other=element("#testaments .tcard:nth-of-type(2) .scroll-ref .name").textContent;
      const initialButton=page().querySelector(".tbtn");

      equal(getComputedStyle(initialButton).animationName,"readingDoublePulse");
      const rings=()=>["::before","::after"].map(part=>getComputedStyle(initialButton,part));
      equal(rings().map(s=>s.animationName),["readingPulseRing","readingPulseRing"]);
      equal(rings().map(s=>s.animationDelay),["0s","0.57s"]);
      equal(getComputedStyle(element("#testaments .scroll-status"),"::before").animationName,"none");
      initialButton.click();
      equal(getComputedStyle(initialButton).animationName==="readingDoublePulse",false);
      equal(rings().map(s=>s.animationName),["none","none"]);
      equal(app.getState().nt.read, []);
      equal(page().classList.contains("reading-page-turn"), false);
      initialButton.click();
      const turning = page();
      equal(turning.classList.contains("reading-page-turn"), true);
      equal(getComputedStyle(turning.querySelector(".current")).animationName,"readingEnter");
      equal(getComputedStyle(turning.querySelector(".is-read")).animationName,"readingToLeft");
      equal(turning.querySelector(".is-read .name").textContent,first);
      equal(element("#testaments .tcard:nth-of-type(2) .scroll-ref .name").textContent,other);
      equal(document.querySelectorAll("#testaments .reading-page-turn").length,1);

      const locked = turning.querySelector(".tbtn");
      equal(locked.getAttribute("aria-disabled"), "true");
      locked.click(); locked.click();
      equal(app.getState().nt.read, [0]);
      await new Promise(resolve => setTimeout(resolve, 1550));
      equal(page().classList.contains("reading-page-turn"), false);
      equal(page().classList.contains("reading-from-right"),false);
      const next=ref();equal(next!==first,true);
      equal(page().querySelector(".tbtn").hasAttribute("aria-disabled"),false);
      equal(getComputedStyle(page().querySelector(".tbtn")).animationName,"none");
      equal(getComputedStyle(page().querySelector(".tbtn"),"::before").animationName,"none");
      equal(getComputedStyle(element("#testaments .reading-ot-card .tbtn")).animationName,"readingDoublePulse");
      equal(page().querySelector(".scroll-tick"),null);
      equal(page().closest(".tcard").querySelector(".scroll-status.done").textContent,"По плану");
      equal(page().closest(".tcard").querySelector(".scroll-status .reading-check"),null);

      const right=page().querySelector(".tbtn").getBoundingClientRect();
      const tap=page().querySelector(".tbtn");tap.click();tap.click();
      equal(page().classList.contains("reading-page-turn"), true);
      const done=page().querySelector(".passage-done");
      equal(page().querySelector(".reading-outgoing .name").textContent,first);
      equal(done.querySelectorAll(".mark-spark").length,24);
      for(const item of [done,page().querySelector(".is-read")]){
        equal(getComputedStyle(item).animationName,"readingToLeft");
        equal(getComputedStyle(item).animationDuration,"0.72s");
        const box=item.getBoundingClientRect();
        equal(Math.abs(box.left+box.width/2-right.left-right.width/2)<2,true);
      }
      equal(getComputedStyle(page().querySelector(".tbtn")).opacity,"0");
      equal(getComputedStyle(page().querySelector(".current")).animationName,"readingEnter");
      equal(getComputedStyle(page().querySelector(".current")).animationDelay,"0.755s");
      equal(ref()!==next,true);
      await new Promise(resolve => setTimeout(resolve, 1550));
      equal(page().querySelector(".reading-outgoing"),null);
      equal(page().querySelector(".mark-spark"),null);
      page().querySelector(".undolink").click();
      equal(page().querySelector(".mark-spark"),null);
      equal(page().classList.contains("reading-page-reverse"), true);
      for(const node of page().querySelectorAll(".current,.tbtn")){
        equal(getComputedStyle(node).animationName,"readingToRight");
      }
      await new Promise(resolve => setTimeout(resolve, 1550));
      equal(ref(),next);

    });
    await run("Первое чтение дополнительного расписания также перелистывает книгу", async () => {
      const id = "test-motion-extra";
      window.ogPlanAdd({id,name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1});
      const page = () => element('[data-schedule-id="' + id + '"] .reading-book-page');
      equal(getComputedStyle(page().querySelector(".tbtn")).animationName,"readingDoublePulse");
      window.ogPlanMark(id);
      equal(page().classList.contains("reading-page-turn"), true);
      equal(getComputedStyle(page().querySelector(".is-read")).animationName,"readingToLeft");
      await new Promise(resolve => setTimeout(resolve, 1550));
      equal(page().classList.contains("reading-page-turn"), false);
      equal(page().classList.contains("reading-from-right"),false);
    });
    await run("Десятая подтверждённая отметка смягчает пульс во всех расписаниях",()=>{
      window.testDay=40;
      const id="test-soft-pulse";
      window.ogPlanAdd({id,name:"Притчи",books:["Притч."],start:"2026-09-28",by:"chapters",amount:1});
      const track=n=>({read:Array.from({length:n},(_,i)=>i),log:Array.from({length:n},(_,p)=>({p,d:"2026-09-29"}))});
      const old=app.getState();
      old.nt=track(4);old.ot=track(3);old.plans[id].nt=track(2);
      app.setState(old);
      const main=()=>element("#testaments .reading-nt-card .tbtn");
      const extra=()=>element('[data-schedule-id="'+id+'"] .tbtn');
      const pulse=button=>getComputedStyle(button()).animationName;
      equal([pulse(main),pulse(extra)],["readingDoublePulse","readingDoublePulse"]);
      equal(getComputedStyle(extra()).animationDuration,"3s");
      main().click();
      equal(pulse(extra),"readingDoublePulse");
      equal(app.getState().markButtonUses,undefined);
      main().click();
      equal(app.getState().markButtonUses,10);
      equal(pulse(extra),"readingSoftPulse");
      equal(getComputedStyle(extra()).animationDuration,"2s");
      const animations=extra().getAnimations({subtree:true});
      const frameTimes=({effect})=>{
        const {duration,delay}=effect.getTiming();
        return effect.getKeyframes().map(f=>Math.round(delay+f.computedOffset*duration));
      };
      equal(frameTimes(animations.find(a=>a.animationName==="readingSoftPulse")),[0,360,720,1080,1480,2000]);
      const secondRing=animations.find(a=>a.animationName==="readingSoftRing" && a.effect.getTiming().delay>0);
      equal(frameTimes(secondRing),[720,1070,1850,2720]);
      equal(getComputedStyle(extra(),"::before").animationName,"readingSoftRing");
      equal(getComputedStyle(extra(),"::before").animationDuration,"2s");
      equal(getComputedStyle(extra(),"::after").animationDelay,"0.72s");
      element("#testaments .reading-nt-card .undolink").click();
      app.setState(JSON.parse(localStorage.getItem("ogonek-rv-year1")));
      equal(app.getState().nt.log.length,4);
      equal(pulse(main),"readingSoftPulse");
      // Older cloud snapshots have no counter. Restore the threshold from the logs alone.
      old.plans[id].nt=track(3);app.setState(old);
      equal(pulse(main),"readingSoftPulse");
      extra().click();
      equal(getComputedStyle(extra(),"::before").animationName,"none");
      extra().click();
      equal(app.getState().markButtonUses,10);
      equal(pulse(main),"readingSoftPulse");
    });
    await run("Классический режим перелистывает карточки без вспышки кнопок и огонька",async()=>{
      const mode=window.VSloveReaderMode;
      const page=()=>element("#testaments .tcard:first-of-type .reading-book-page");
      const button=()=>page().querySelector(".tbtn");
      equal(getComputedStyle(button()).boxShadow!=="none",true);
      mode.apply("classic");
      try{
        equal(window.OgonekProgressVisual.reduceMotion(),true);
        equal(getComputedStyle(button()).boxShadow,"none");
        equal(getComputedStyle(button(),"::before").animationName,"none");
        equal(getComputedStyle(element("#heroFlame .f2")).animationName,"none");
        equal(getComputedStyle(element("#gemChip")).display,"none");
        mark(1);
        equal(app.getState().nt.read,[0]);
        equal(page().classList.contains("reading-page-turn"),true);
        equal(getComputedStyle(page().querySelector(".is-read")).animationName,"readingToLeft");
        equal(getComputedStyle(button()).animationName,"readingEnter");
        const enter=getComputedStyle(button());
        equal(parseFloat(enter.animationDelay)+parseFloat(enter.animationDuration)<.4,true);
        equal(getComputedStyle(page().querySelector(".passage-done")).boxShadow,"none");
        equal(document.querySelector(".reading-spark-flight,.mark-spark,canvas.sparks"),null);
        button().click();
        equal(app.getState().nt.read,[0]);
        await new Promise(resolve=>setTimeout(resolve,1550));
        equal(page().classList.contains("reading-page-turn"),false);
        page().querySelector(".undolink").click();
        equal(page().classList.contains("reading-page-reverse"),true);
        equal(getComputedStyle(page().querySelector(".current")).animationName,"readingToRight");
        equal(app.getState().nt.read,[]);
        equal(getComputedStyle(element("#heroFlame")).animationName,"none");
      }finally{mode.apply("advanced")}
    });
    await run("Страницы книг используют тот же переход, что и отрывки, в обоих режимах",async()=>{
      const mode=window.VSloveReaderMode;
      try{
        for(const [ms,reader] of [[160,"advanced"],[559,"classic"]]){
          mode.apply(reader);
          const id="test-card-turn-"+ms;
          window.ogPlanAdd({id,name:"Книга "+ms,ms,start:app.today(),by:"pages",ppd:3});
          const page=()=>element('[data-schedule-id="'+id+'"] .reading-book-page');
          const ref=()=>page().querySelector(".current .ministry-link").href;
          const before=ref();
          const btn=page().querySelector(".tbtn");
          btn.click();
          if(reader==="advanced")btn.click();
          equal(page().classList.contains("reading-page-turn"),true);
          equal(ref()!==before,true);
          equal(page().querySelector(".passage-preview .ministry-link").href,before);
          equal(getComputedStyle(page().querySelector(".current")).animationName,"readingEnter");
          equal(getComputedStyle(page().querySelector(".is-read")).animationName,"readingToLeft");
          await new Promise(resolve=>setTimeout(resolve,1550));
          equal(page().classList.contains("reading-from-right"),false);
          page().querySelector(".reading-undo-btn").click();
          equal(page().classList.contains("reading-page-reverse"),true);
          equal(ref(),before);
          equal(app.getState().plans[id].nt.read,[]);
        }
      }finally{mode.apply("advanced")}
    });
    await run("Второе прочтение Завета зажигает всю полку, затем гасит её и показывает цифру 2",async()=>{
      const engine=window.OgonekBibleSchedule;
      const d={id:"my-shelf-motion",custom:true,layout:"balanced-v2",name:"Новый Завет",books:engine.BOOKS.filter(b=>b.t==="nt").map(b=>b.a),mode:"seq",by:"chapters",amount:3,start:app.today()};
      const d2={...d,id:"my-shelf-motion-2"},positions=engine.buildSched(d).plan.map((_,i)=>i);
      const completed=def=>({def,nt:{read:positions,log:positions.map(p=>({p,d:app.today()}))},ot:{read:[],log:[]},frzDays:[]});
      const finished=[d,d2].map(def=>({id:def.id,def,name:def.name,start:app.today(),end:app.today(),cel:true,gone:true}));
      const key="vslove-shelf-cycle-"+(localStorage.getItem("ogonek-owner")||"local")+"-nt";
      localStorage.setItem(key,"1");
      app.setState({...app.fresh(),planChosen:true,tracks:{spb:false,conf:false},finished,plans:{[d.id]:completed(d),[d2.id]:completed(d2)}});
      window.ogSetPage("awards");
      const board=()=>[...document.querySelectorAll("#libraryInline .bboard")].find(x=>x.querySelector(".bplank")?.textContent.includes("Новый Завет"));
      equal(board().classList.contains("shelf-cycle-completing"),true);
      equal(board().querySelector(".shelf-cycle em").textContent,"1");
      equal(board().querySelectorAll(".bible-shelfrow .spine.unread").length,0);
      equal(getComputedStyle(board().querySelector(".spine")).animationName,"shelf-completion-shine");
      await new Promise(resolve=>setTimeout(resolve,3000));
      equal(board().querySelector(".shelf-cycle em").textContent,"2");
      equal(board().querySelectorAll(".bible-shelfrow .spine.unread").length,27);
      equal(!!board().querySelector(".shelf-next-hint"),true);
      equal(localStorage.getItem(key),"2");localStorage.removeItem(key);
    });
    await run("Вопросы и путь плавно открываются, закрываются и меняют направление",async()=>{
      for(const id of ["quizCard","pathCard"]){
        const card=element("#"+id),summary=card.querySelector("summary");
        const motion=()=>card.getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.height));
        const halfway=()=>{
          const animation=motion();
          animation.pause();
          animation.currentTime=animation.effect.getTiming().duration/2;
          return card.offsetHeight;
        };
        const finish=async()=>{
          const animation=motion();
          animation.finish();
          await animation.finished;
        };
        const closed=card.offsetHeight;
        summary.click();
        await Promise.resolve();
        const opening=halfway();
        await finish();
        const full=card.offsetHeight;
        equal(closed<opening&&opening<full,true);
        summary.click();
        const closing=halfway();
        equal(closed<closing&&closing<full,true);
        equal(card.querySelector(".activity-body, #pathBox").offsetHeight>0,true);
        summary.click();
        equal(Math.abs(card.offsetHeight-closing)<=1,true);
        await finish();
        equal(card.offsetHeight,full);
        summary.click();
        await finish();
        equal(card.open,false);
        equal(card.offsetHeight,closed);
        equal(motion(),undefined);
      }
    });
    await run("Алмазы: при соединении стихов анимируется само задание", () => {
      const next=app.getState();
      next.nt.read=next.ot.read=Array.from({length:70},(_,i)=>i);
      app.setState(next);
      element("#gemNav").click();
      try{
        element(".gem-start-test").click();
        element(".gtest .fclose").click();
        const state=app.getState(),run=state.gems.active;
        const index=run.qs.findIndex(q=>q.kind==="match");
        run.res=Array(index).fill(true);
        app.setState(state);
        element(".gem-start-test").click();
        equal(getComputedStyle(element(".gem-match-board.qin")).animationName,"qin");
        run.qs[index].verses.forEach(({book,cv},j)=>{
          [...document.querySelectorAll(".gem-match-ref")].find(b=>b.textContent===book+" "+cv).click();
          element(`[data-gem-verse="${j}"]`).click();
        });
        element(".gem-match-sheet .btn-main").click();
        equal(getComputedStyle(element(".gem-match-board.flash-ok")).animationName,"flashok");
        equal(getComputedStyle(element(".gem-match-board .qverdict.ok")).animationName,"verdict");
        equal(getComputedStyle(element(".gem-match-sheet")).animationName,"none");
      }finally{element("#botNav [data-nav-page=home]").click()}
    });

    finishReport();
    return;
  }

  function answer(id, value) {
    const buttons = document.querySelectorAll(`#quiz .qcard[data-id="${id}"] .qopt`);
    const button = [...buttons].find(option => option.textContent === value);
    if (!button) throw new Error(`Вариант ответа не найден: ${id}`);
    button.click();
  }

  await run("Сохранённое чтение скрыто до проверки входа", () => {
    equal(document.documentElement.classList.contains("auth-starting"), true);
    equal(getComputedStyle(element("#app")).visibility, "hidden");
    equal(element("#loginTop").hidden, true);
    equal(getComputedStyle(element(".auth-loading")).display,"grid");
    equal(getComputedStyle(element(".auth-loading")).backgroundColor,"rgb(16, 24, 60)");
    equal(getComputedStyle(element(".loading-logo")).backgroundColor,"rgba(0, 0, 0, 0)");
    equal(getComputedStyle(element(".loading-logo")).fill,"rgb(245, 184, 94)");
    const logo=element(".loading-logo").getBoundingClientRect();
    equal(logo.top+logo.height/2<innerHeight/2,true);
    const leaf = element(".loading-logo .loading-leaf");
    const squares = [...document.querySelectorAll(".loading-logo g rect")];
    equal(squares.length,3);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      equal(getComputedStyle(leaf).animationName,"none");
      equal(getComputedStyle(leaf).visibility,"hidden");
      equal(getComputedStyle(element(".loading-spark")).opacity,"0");
      equal(element(".loading-logo").getAnimations({subtree:true}).length,0);
      equal(squares.map(s=>getComputedStyle(s).fillOpacity).join(""),"110");
    }
    equal(getComputedStyle(element(".auth-loading"),"::before").content,"none");
  });

  await run("Свой аватар сразу открывает фото с кнопкой изменения под ним", async () => {
    const {createProfilePhotoActions} = await import("/src/profile-photo.js?v=20261216-direct-photo");
    const host = document.createElement("div"), head = document.createElement("div"), avatar = document.createElement("button");
    head.className = "fhead"; avatar.className = "favatar"; avatar.textContent = "А"; head.append(avatar);
    const newSrc = "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='10'%20height='10'%3E%3Crect%20width='10'%20height='10'%20fill='red'/%3E%3C/svg%3E";
    let viewed = 0, picked = 0, changed = null, custom = false, restored = 0;
    const panel = createProfilePhotoActions(avatar, {
      view: actions => {
        viewed++;
        const update = app.photoZoom(custom ? newSrc : "", "Анна", "", "А", actions);
        return () => update(custom ? newSrc : "", "", "А");
      },
      change: async file => { changed = file.name; custom = true; },
      restore: async () => { restored++; custom = false; },
      canRestore: () => custom
    });
    host.append(head); document.body.append(host);
    const [edit, reset, input] = panel.children;
    input.addEventListener("click", e => { e.preventDefault(); picked++; });
    try {
      equal(getComputedStyle(avatar).width,"84px");
      equal(getComputedStyle(avatar).height,"84px");
      equal(host.querySelector(".profile-photo-actions"), null);
      equal(avatar.getAttribute("aria-haspopup"), "dialog");
      avatar.click();
      const zoom = element(".phz"), photoBox = element(".phzbox");
      equal(viewed, 1);
      equal(photoBox.lastElementChild === panel, true);
      equal(photoBox.firstElementChild.className, "phzl");
      equal(edit.textContent, "Изменить фото");
      equal(reset.hidden, true);
      edit.click();
      equal(picked, 1);
      equal(zoom.classList.contains("out"), false);
      const files = new DataTransfer();
      files.items.add(new File(["test"], "new-photo.jpg", {type:"image/jpeg"}));
      input.files = files.files; input.dispatchEvent(new Event("change"));
      await Promise.resolve();
      equal(changed, "new-photo.jpg");
      equal(input.value, "");
      equal(reset.hidden, false);
      equal(edit.disabled, false);
      equal(photoBox.firstElementChild.tagName, "IMG");
      equal(document.querySelector(".phz") === zoom, true);
      reset.click();
      await Promise.resolve();
      equal(restored, 1);
      equal(reset.hidden, true);
      equal(photoBox.firstElementChild.className, "phzl");
      equal(zoom.classList.contains("out"), false);
      document.querySelector(".phzx").click();
      zoom.remove();
      equal(host.querySelector(".profile-photo-actions"), null);
      // Other readers open their photo directly, but cannot edit it.
      const other = document.createElement("div"); other.className = "favatar"; other.textContent = "Б"; head.append(other);
      other.click();
      equal(!!document.querySelector(".phz"), true);
      equal(document.querySelector(".phz .profile-photo-actions"), null);
      document.querySelector(".phzx").click();
      document.querySelector(".phz").remove();
    } finally { host.remove(); }
  });

  await run("Геометрия суши: соседние участки не расходятся на стыках", async () => {
    const source=await (await fetch("/globe.js")).text(),encoded=/const LAND_DATA="([^"]+)"/.exec(source)?.[1];
    if(!encoded)throw Error("Геометрия суши не найдена");
    const bytes=atob(encoded);let i=0;
    function read(){let v=0,shift=0,b;do{b=bytes.charCodeAt(i++);v|=(b&127)<<shift;shift+=7}while(b&128);return(v>>>1)^-(v&1)}
    const rings=[];
    while(i<bytes.length){
      const n=read(),ring=[];let x=0,y=0;
      for(let j=0;j<n;j++){x+=read();y+=read();ring.push([x,y])}rings.push(ring);
    }
    const edgeCounts=new Map();
    for(const ring of rings)for(let j=0;j<ring.length;j++){
      const a=ring[j],b=ring[(j+1)%ring.length];
      for(const [axis,step,limit] of [[0,900,3600],[1,600,1800]]){
        if(a[axis]!==b[axis]||a[axis]%step!==0||Math.abs(a[axis])===limit||a[1-axis]===b[1-axis])continue;
        const lo=Math.min(a[1-axis],b[1-axis]),hi=Math.max(a[1-axis],b[1-axis]);
        const key=[axis,a[axis],lo,hi].join(":");
        edgeCounts.set(key,(edgeCounts.get(key)||0)+Math.sign(b[1-axis]-a[1-axis]));
      }
    }
    // Existing coarse coastline fragments, where the opposite side is ocean.
    // Do not repair them by painting land across genuine water.
    const coastalCuts=new Set(["1:1200:-3340:-3312","1:600:-1800:-1677","1:600:959:973","1:600:991:1004"]);
    const unexpected=[...edgeCounts].filter(([key,count])=>count&&!coastalCuts.has(key));
    equal(unexpected,[]);
    const landAt=(lon,lat)=>rings.some(ring=>{
      const x=lon*20,y=lat*20;let inside=false;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const [ax,ay]=ring[i],[bx,by]=ring[j];
        if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
      }
      return inside;
    });
    for(const [lon,lat,axis,expected] of [
      [0,45,0,true],[0,52,0,true],[32,60,1,true],[37,60,1,true],
      [-65,0,1,true],[-45,-12,0,true],[0,50.3,0,false],[0,38,0,false]
    ])for(const offset of [-.025,.025]){
      equal(landAt(lon+(axis===0?offset:0),lat+(axis===1?offset:0)),expected);
    }
  });

  await run("Только глобус читателей и город в профиле друга", async () => {
    const globe=window.OgonekGlobe;
    const original=window.ogonekOpenGlobe;
    window.ogonekOpenGlobe=()=>globe.open({people:[]});
    try{
      element('[data-nav-page="friends"]').click();
      equal(element(".app>.top .brand h1").textContent,"Друзья");
      element(".bnglobe").click();
      await Promise.resolve();
      equal(element('#botNav [aria-current="page"]').classList.contains("bnglobe"),true);
      equal(element('.gmodal[aria-label="Глобус читателей"]').querySelector(".gmodes"),null);
      equal(!!document.querySelector(".gmodal .gchips"),true);
    }finally{globe.close();window.ogonekOpenGlobe=original;window.ogSetPage("home");}
    const city=globe.createFriendLocalityLabel();
    document.body.append(city.element);
    try{
      equal(city.element.hidden,true);
      await city.update("minsk");
      equal(city.element.textContent,"Минск");
      equal(city.element.hidden,false);
      equal(city.element.querySelector("button"),null);
      await city.update("");
      equal(city.element.hidden,true);
      equal(city.element.textContent,"");
      const pending=city.update("spb");city.dispose();await pending;
      equal(city.element.hidden,true);
    }finally{city.dispose();city.element.remove();}
  });

  await run("Местность в профиле — компактная ссылка с названием города", async () => {
    let locality = {ownCity:"spb", ownCityPublic:false}, saved = null, failSave = false;
    const host = window.OgonekGlobe.createLocalityEditor({
      getState: () => locality,
      onSave: async (id, show) => {
        if (failSave) return false;
        saved = {id, show};
        locality = {ownCity:id, ownCityPublic:show};
        return true;
      }
    });
    document.body.append(host);
    try {
      host.dispatchEvent(new Event("localitysettings"));
      await Promise.resolve();
      const link = host.querySelector(".locality-profile-button");
      const label = link.querySelector(".locality-profile-title");
      const edit = host.querySelector(".glocaledit");
      const input = edit.querySelector("input[type=search]");
      equal(link.textContent,"Санкт-Петербург");
      equal(getComputedStyle(link).borderTopWidth,"0px");
      equal(getComputedStyle(link).backgroundColor,"rgba(0, 0, 0, 0)");
      equal(getComputedStyle(label).textDecorationLine,"underline");
      equal(parseFloat(getComputedStyle(link).fontSize)>=17,true);
      const theme = document.documentElement.getAttribute("data-theme");
      try {
        document.documentElement.setAttribute("data-theme","light");
        equal(getComputedStyle(link).color,"rgb(148, 101, 21)");
        document.documentElement.setAttribute("data-theme","dark");
        equal(getComputedStyle(link).color,"rgb(232, 182, 91)");
      } finally {
        if (theme === null) document.documentElement.removeAttribute("data-theme");
        else document.documentElement.setAttribute("data-theme",theme);
      }
      equal(link.getBoundingClientRect().width < host.getBoundingClientRect().width,true);
      equal(edit.hidden,true);
      link.click();
      equal(edit.hidden,false);
      equal(input.value,"Санкт-Петербург");
      const save = edit.querySelector(".gcitysave");
      equal(edit.querySelectorAll("input").length,1);
      equal(edit.querySelectorAll("button").length,1);
      equal(edit.querySelector(".gcityselected, .gcityprefs, .gremove"),null);
      equal(saved,null); // opening an old private city must not publish it
      equal(locality.ownCityPublic,false);
      input.value = "невыбранный город"; input.dispatchEvent(new Event("input"));
      equal(save.disabled,true);
      input.value = "Минск"; input.dispatchEvent(new Event("input"));
      const city = [...edit.querySelectorAll(".gcityrow")].find(b => b.querySelector("span")?.textContent === "Минск");
      if (!city) throw Error("Город не найден в подсказках");
      city.click();
      equal(input.value,"Минск");
      equal(save.disabled,false);
      equal(saved,null);
      save.click();
      for (let i=0;i<8;i++) await Promise.resolve();
      equal(saved,{id:"minsk",show:true});
      equal(edit.hidden,true);
      equal(link.textContent,"Минск");
      link.click();
      input.value = ""; input.dispatchEvent(new Event("input"));
      equal(save.disabled,false);
      failSave = true;
      save.click();
      for (let i=0;i<8;i++) await Promise.resolve();
      equal(edit.hidden,false);
      equal(locality.ownCity,"minsk");
      equal(save.disabled,false);
      failSave = false;
      save.click();
      for (let i=0;i<8;i++) await Promise.resolve();
      equal(saved,{id:"",show:false});
      equal(edit.hidden,true);
      equal(link.textContent,"Выбрать местность");
      link.click();
      equal(input.value,"");
      equal(save.disabled,true);
    } finally { host.remove(); }
  });

  await run("Местность с общей кнопкой сохраняется только при изменении", async () => {
    let locality = {ownCity:"spb", ownCityPublic:false}, saved = null;
    const host = window.OgonekGlobe.createLocalityEditor({
      getState: () => locality,
      onSave: async (id, show) => { saved = {id, show}; locality = {ownCity:id, ownCityPublic:show}; return true; },
      externalSave: true
    });
    document.body.append(host);
    try {
      host.dispatchEvent(new Event("localitysettings"));
      await Promise.resolve();
      const link = host.querySelector(".locality-profile-button"), edit = host.querySelector(".glocaledit"), input = edit.querySelector("input");
      equal(edit.querySelector(".gcitysave"), null);
      link.click();
      equal(input.value, "Санкт-Петербург");
      equal(host.localityChangeState(), "none");
      input.value = "Минск"; input.dispatchEvent(new Event("input"));
      equal(host.localityChangeState(), "invalid");
      const city = [...edit.querySelectorAll(".gcityrow")].find(b => b.querySelector("span")?.textContent === "Минск");
      if (!city) throw Error("Город не найден в подсказках");
      city.click();
      equal(host.localityChangeState(), "valid");
      equal(await host.commitLocality(), true);
      equal(saved, {id:"minsk", show:true});
      equal(edit.hidden, true);
    } finally { host.remove(); }
  });

  await run("Заставка ждёт облачный прогресс после подтверждения входа", async () => {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.src = "/?startup=1";
    const loaded = new Promise(resolve => frame.addEventListener("load", resolve, { once: true }));
    document.body.append(frame);
    const waitFor = async condition => {
      for (let i = 0; i < 100; i++) {
        if (condition()) return;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      throw new Error("Ожидаемый этап загрузки не наступил");
    };
    try {
      await loaded;
      const child = frame.contentWindow;
      const loading = () => child.document.documentElement.classList.contains("auth-starting");
      await waitFor(() => child.startupFirebase);
      equal(loading(), true);
      child.startupFirebase.finishAuth();
      await waitFor(() => child.startupFirebase.progressRequested);
      equal(loading(), true);
      equal(child.Ogonek.getState().nt.read, []);
      child.startupFirebase.finishProgress({
        ...child.Ogonek.fresh(), planChosen: true, ptrEdit:"on", nt: { read: [0], log: [{ d: "2026-09-28", p: 0 }] }
      });
      await waitFor(() => !loading());
      equal(child.Ogonek.getState().nt.read, [0]);
      const login=child.document.getElementById("loginTop");
      equal(child.getComputedStyle(login).borderTopWidth,"0px");
      equal(child.getComputedStyle(login).boxShadow,"none");
      equal(child.document.querySelector("#ptrDot,#ntDot,#ptrTip,#ntTip"),null);
      equal(login.matches(".ptr,.locality-new"),false);
      equal(child.getComputedStyle(login).backgroundColor,"rgba(0, 0, 0, 0)");
      equal(child.getComputedStyle(login).width,"44px");
      equal(login.textContent,"");
      equal(login.getAttribute("aria-label"),"Меню профиля");
      equal(login.querySelectorAll(".um-bars i").length,3);
      equal(login.getAttribute("aria-haspopup"),"dialog");
      const gems=child.document.getElementById("gemChip").getBoundingClientRect();
      equal(gems.top>=login.getBoundingClientRect().bottom,true);
      equal(Math.abs(gems.right-login.getBoundingClientRect().right)<1,true);
      // Check the actual signed-in profile, not just an isolated input.
      login.click();
      equal(login.getAttribute("aria-expanded"),"true");
      equal(child.document.querySelector(".usermenu").open,true);
      equal(child.getComputedStyle(login).opacity,"0");
      equal(child.document.querySelectorAll(".um-book text").length,0);
      equal(!!child.document.querySelector(".umwho .um-book path"),true);
      equal(child.document.querySelector(".umwho small").textContent,"Открыть профиль");
      child.document.querySelector(".um-close").click();
      await waitFor(()=>!child.document.querySelector(".usermenu"));
      equal(login.getAttribute("aria-expanded"),"false");
      equal(child.getComputedStyle(login).opacity,"1");
      login.click();
      equal(child.document.querySelector(".umwho strong").textContent,"Анна Читатель");
      equal(child.document.querySelector(".usermenu .umitem.ptr"),null);
      child.document.querySelector(".umitem.danger").click();
      const logout=child.document.querySelector(".logout-dialog");
      equal(logout.open,true);
      equal(logout.querySelector("h2").textContent,"Хотите выйти?");
      logout.querySelector(".btn").click();
      equal(logout.open,false);
      equal(child.document.querySelector(".usermenu").open,true);
      const themeItem=child.document.querySelector(".usermenu .theme-menu");
      const wasDark=themeItem.getAttribute("aria-checked")==="true";
      themeItem.click();
      equal(themeItem.getAttribute("aria-checked"),String(!wasDark));
      equal(child.document.documentElement.dataset.theme,wasDark?"light":"dark");
      themeItem.click();
      const profileItem=child.document.querySelector(".usermenu button.umwho");
      profileItem.click();
      await waitFor(() => child.document.querySelector(".profile-view"));
      const profile = child.document.querySelector(".profile-view");
      equal(child.getComputedStyle(profile.querySelector(".profile-shelf")).borderTopColor,"rgba(0, 0, 0, 0)");
      const name = profile.querySelector(".fhead .profile-name-action");
      const editor = profile.querySelector(".profile-name-editor"), input = editor.querySelector("input");
      const save = editor.querySelector("button[type=submit]"), cancel = editor.querySelector("button[type=button]");
      equal(name.textContent, "Анна Читатель");
      equal(parseFloat(child.getComputedStyle(profile.querySelector(".profile-name-pencil svg")).width)>=20, true);
      equal(profile.querySelectorAll(".freading .nickin").length, 0);
      equal(!!editor.querySelector(".locality-profile"), true);
      equal(editor.querySelector(".profile-locality-label").textContent, "Местность");
      equal(editor.querySelector(".gcitysave"), null);
      equal(profile.querySelector(".profile-account .c-label span").textContent, "Настройки");
      equal(profile.querySelectorAll(".profile-account .list-row").length, 1);
      equal(profile.querySelector(".profile-account .locality-profile"), null);
      equal(editor.hidden, true);
      name.click();
      equal(editor.hidden, false);
      equal(input.value, "Анна Читатель");
      input.value = "А"; save.click();
      equal(editor.querySelector("[role=alert]").hidden, false);
      equal(name.textContent, "Анна Читатель");
      input.value = "  Анна   Новая  "; save.click();
      await waitFor(() => editor.hidden);
      equal(name.textContent, "Анна Новая");
      equal(child.document.getElementById("loginTop").getAttribute("aria-label"), "Меню профиля");
      const written = child.startupFirebase.writes.find(w => w.ref === "profiles/startup-reader" && w.data.nick);
      equal(written?.data, {nick:"Анна Новая", name:"Анна Новая", nameSet:true});
      name.click(); input.value = "Не сохранять"; cancel.click();
      equal(editor.hidden, true);
      equal(name.textContent, "Анна Новая");
      const about = profile.querySelector("textarea");
      about.value = "О себе"; profile.querySelector(".aboutsave").click();
      await waitFor(() => profile.querySelector(".aboutsave").classList.contains("saved"));
      equal(child.startupFirebase.writes.find(w => w.ref === "profiles/startup-reader" && w.data.about)?.data, {about:"О себе"});
      equal(name.textContent, "Анна Новая");
      profile.querySelector(".profile-shelf").click();
      equal(child.document.querySelector(".profile-view"), null);
      equal(child.document.body.dataset.page, "awards");
    } finally {
      frame.remove();
      localStorage.removeItem("ogonek-owner");
    }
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

  await run("Алмазы открываются с главной, не занимают библиотеку и сохраняют баланс", () => {
    const saved=app.fresh();saved.gems.n=18;
    app.setState({...saved,planChosen:true});
    const chip=element("#gemChip");
    equal(chip.closest(".top")===element("header.top"),true);
    equal(chip.previousElementSibling.id,"homeStreak");
    equal(chip.querySelectorAll(".balance").length,2);
    equal(chip.querySelector(".home-ruby").offsetWidth>=24,true);
    equal(parseFloat(getComputedStyle(chip).borderTopWidth),0);
    equal(getComputedStyle(chip).backgroundColor,"rgba(0, 0, 0, 0)");
    equal(getComputedStyle(chip.querySelector(".gemicon")).backgroundImage.includes("gem-header-3d.svg?v=20261211-simple-gem"),true);
    equal(parseFloat(getComputedStyle(chip.querySelector(".gemicon")).width)>=29,true);
    equal(document.querySelector("#freezeChip"),null);
    equal(document.querySelector("#freezeText"),null);
    equal(element("#gemChipText").textContent,"18");
    equal(chip.getAttribute("aria-label").includes("Алмазы: 18"),true);
    equal(chip.getBoundingClientRect().width>0,true);
    equal(document.querySelector("#gemsCard"),null);
    equal(document.querySelector("#gemsBody"),null);
    chip.click();
    try{
      equal(element(".gem-menu-sheet").getAttribute("role"),"region");
      equal(element("#gemMenuTitle").textContent,"Драгоценные камни");
      equal(document.querySelector(".gem-menu-modal .fclose"),null);
      const balances=element(".gem-balances");
      equal(balances.nextElementSibling===element(".gem-tabs"),true);
      equal(balances.querySelectorAll(".gem-balance .gem-art").length,2);
      equal(element(".gem-balances #gemTotal-diamond").textContent,"18");
      equal(element(".gem-balances #gemLabel-diamond").textContent,"алмазов");
      equal(element(".gem-balances #gemTotal-ruby").textContent,"0");
      equal(element(".gem-balances #gemLabel-ruby").textContent,"рубинов");
      for(const art of balances.querySelectorAll(".gem-art"))equal(art.getBoundingClientRect().height>=48,true);
      const motion=matchMedia("(prefers-reduced-motion:no-preference)").matches;
      const stones=[...chip.querySelectorAll(".balance .gem-art")];
      equal(stones.length,2);
      for(const stone of stones){
        const art=getComputedStyle(stone),glint=getComputedStyle(stone,"::after");
        equal(art.animationName,motion?"balance-turn":"none");
        equal(glint.animationName,motion?"balance-glint":"none");
        equal(art.animationDuration,glint.animationDuration);
        equal(art.animationDuration,getComputedStyle(stones[0]).animationDuration);
      }
      equal(getComputedStyle(balances).backgroundImage.includes("gem-stars.svg"),true);
      for(const art of balances.querySelectorAll(".gem-art")){
        equal(getComputedStyle(art).animationName.includes("gem-float"),motion);
      }
      const sheet=element(".gem-menu-sheet"),modal=element(".gem-menu-modal");
      const wasGlobeOpen=document.body.classList.contains("globe-open");
      document.body.classList.add("globe-open");
      sheet.style.animation="none"; // measure final layout, not entrance animation
      try{
        equal(getComputedStyle(sheet).maxHeight,"none");
        equal(Math.abs(sheet.getBoundingClientRect().bottom-modal.getBoundingClientRect().bottom)<=1,true);
      }finally{sheet.style.removeProperty("animation");document.body.classList.toggle("globe-open",wasGlobeOpen)}
      equal(element("#gemChipText").textContent,"18");
      equal(element("#gemsBody").textContent.includes("Правила и бонусы"),true);
      equal(element("#gemsBody .gem-prizes tbody").children.length,4);
      app.setState({...app.getState(),gems:{...app.getState().gems,n:19}});
      equal(element("#gemChipText").textContent,"19");
      equal(element("#gemTotal-diamond").textContent,"19");
    }finally{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));}
    equal(document.querySelector(".gem-menu-modal"),null);
    window.ogSetPage("awards");
    equal(chip.getBoundingClientRect().width,0);
    equal(document.querySelector("#gemsBody"),null);
    equal(app.getState().gems.n,19);
    window.ogSetPage("home");
    chip.click();
    document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
    equal(document.querySelector(".gem-menu-modal"),null);
    equal(element("#gemChipText").textContent,"19");
  });

  await run("Меню сокровищ по центру даже после глобуса в светлой теме", () => {
    const root=document.documentElement,theme=root.getAttribute("data-theme");
    root.setAttribute("data-theme","light");
    window.OgonekGlobe.open({people:[]});window.OgonekGlobe.close();
    const st=app.getState();st.gems.review={"contrast-test":{id:"contrast-test",kind:"text",book:"Мф.",cv:"1:1"}};app.setState(st);
    element("#gemNav").click();
    try{
      const modal=element(".gem-menu-modal"),sheet=element(".gem-menu-sheet");
      sheet.style.animation="none";
      const r=sheet.getBoundingClientRect(),m=modal.getBoundingClientRect();
      equal(Math.abs((r.left+r.right)-(m.left+m.right))<=2,true);
      equal(r.width<=520,true);
      equal(getComputedStyle(modal).display,"grid");
      equal(getComputedStyle(element(".gem-balance-count")).color,"rgb(238, 240, 250)");
      equal(getComputedStyle(element(".knowledge-stage-copy b")).color,"rgb(16, 41, 77)");
      const stages=[...modal.querySelectorAll(".knowledge-stage-tile")];
      equal(stages.map(b=>b.getAttribute("aria-label").split(".")[0]),["Этап 1","Этап 2","Этап 3"]);
      equal(stages.map(b=>b.querySelector(".gem-art").classList[1]),["gem-art-cut-1","gem-art-cut-2","gem-art-ruby"]);
      const repeat=element(".gem-diamond-section .gem-secondary");
      equal(repeat.textContent.includes("Повторить"),true);
      equal(getComputedStyle(repeat).color,"rgb(16, 41, 77)");
    }finally{
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      if(theme===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",theme);
    }
  });

  await run("Панель разделов меняет иконки вместе с режимом и темой", () => {
    const root=document.documentElement,theme=root.dataset.theme,mode=window.VSloveReaderMode;
    const icons=()=>[...document.querySelectorAll("#botNav svg[data-icon]")].map(svg=>svg.dataset.icon);
    try{
      window.ogSetPage("home");
      equal(icons(),["home","friends","globe","lib","gems","plan"]);
      const home=element('#botNav [data-nav-page="home"]');
      window.ogSetPage("friends");
      equal(home===element('#botNav [data-nav-page="home"]'),true);
      equal(element('#botNav [aria-current="page"]').dataset.navPage,"friends");
      window.ogSetPage("home");
      for(const [name,bg] of [["light","rgb(225, 241, 255)"],["dark","rgb(25, 47, 84)"]]){
        root.dataset.theme=name;
        equal(getComputedStyle(element("#botNav")).backgroundColor,bg);
      }
      mode.apply("classic");
      equal(icons(),["classic-home","classic-friends","classic-lib","classic-plan"]);
      equal(document.querySelector("#botNav .bnglobe"),null);
      equal([...document.querySelectorAll("#botNav .bnl")].every(label=>getComputedStyle(label).display==="none"),true);
      equal(element('#botNav [data-nav-page="friends"]').getAttribute("aria-label"),"Друзья");
      const current=element('#botNav [aria-current="page"]');
      equal(current.dataset.navPage,"home");
      equal(current.querySelector("svg").getAttribute("stroke"),"currentColor");
      equal(getComputedStyle(current,"::after").backgroundColor,"rgb(42, 75, 112)");
      equal(current.offsetHeight>=44,true);
      element('#botNav [data-nav-page="friends"]').click();
      equal(document.body.dataset.page,"friends");
      equal(element('#botNav [aria-current="page"]').dataset.navPage,"friends");
      equal(getComputedStyle(element("#friendsEmpty")).display!=="none",true);
      equal(getComputedStyle(element("#friendsAll").parentElement).display,"none");
      for(const target of ["plan","awards","home"]){
        element(`#botNav [data-nav-page="${target}"]`).click();
        equal(document.body.dataset.page,target);
      }
    }finally{
      if(theme)root.dataset.theme=theme;else delete root.dataset.theme;
      mode.apply("advanced");
    }
  });

  await run("В классическом режиме основные кнопки одного размера, значки меняются вместе с режимом", () => {
    const mode=window.VSloveReaderMode;
    const appearance=node=>{
      const css=getComputedStyle(node);
      return [css.minHeight,css.fontSize,css.fontWeight,css.borderRadius,css.boxShadow];
    };
    try{
      mode.apply("classic");
      const mark=appearance(element("#testaments .tbtn"));
      window.ogSetPage("plan");
      const add=element("#schedList .sladd-action");
      equal(appearance(add),mark);
      equal(add.querySelector("svg").getAttribute("stroke"),"currentColor");
      equal(add.querySelector("svg").getBoundingClientRect().width<=24,true);
      equal(add.scrollWidth<=add.clientWidth,true);
      equal(!!document.querySelector("#schedList .slrow .classic-icon"),true);
      window.ogSetPage("awards");
      equal(!!document.querySelector(".library-verses-summary .classic-icon"),true);
      mode.apply("advanced");
      window.ogSetPage("plan");
      equal(document.querySelector("#schedList .classic-icon"),null);
      equal(element("#schedList .sladd-plus").textContent,"+");
      equal(window.OgonekIcons.iconSvg("bible"),window.OgonekIcons.ICO.bible);
    }finally{
      mode.apply("advanced");
      window.ogSetPage("home");
    }
  });

  await run("Сокровища в нижней навигации открываются с любой страницы и не конфликтуют с глобусом", async () => {
    window.ogSetPage("awards");
    const nav=element("#gemNav");
    equal(nav.getAttribute("aria-label"),"Сокровища");
    equal(!!nav.querySelector('[data-gem="diamond"]'),true);
    equal(!!nav.querySelector('[data-gem="ruby"]'),true);
    nav.click();
    try{
      equal(!!document.querySelector(".gem-menu-modal"),true);
      await Promise.resolve();
      equal(nav.getAttribute("aria-current"),"page");
      equal(nav.getAttribute("aria-expanded"),"true");
      equal(element('[data-nav-page="friends"]').classList.contains("on"),false);
      const menu=element(".gem-menu-modal");
      const sheet=element(".gem-menu-sheet");
      sheet.scrollTop=100;
      const scroll=sheet.scrollTop;
      for(let i=0;i<3;i++){
        nav.click();await Promise.resolve();
        equal(document.querySelector(".gem-menu-modal")===menu,true);
        equal(sheet.scrollTop,scroll);
        equal(nav.getAttribute("aria-current"),"page");
        equal(nav.getAttribute("aria-expanded"),"true");
      }
      equal(document.body.dataset.page,"awards");
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      equal(document.querySelector(".gem-menu-modal"),null);
      window.OgonekGlobe.open({people:[]});
      nav.click();
      equal(window.OgonekGlobe.isOpen(),false);
      equal(!!document.querySelector(".gem-menu-modal"),true);
      element('[data-nav-page="plan"]').click();
      equal(document.querySelector(".gem-menu-modal"),null);
      equal(document.body.dataset.page,"plan");
      element("#gemNav").click();
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      equal(document.querySelector(".gem-menu-modal"),null);
      equal(document.activeElement.id,"gemNav");
    }finally{
      if(document.querySelector(".gem-menu-modal"))document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      if(window.OgonekGlobe.isOpen())window.OgonekGlobe.close();
      window.ogSetPage("home");
    }
  });

  await run("Короткие стихи на третьем этапе требуют все слова, а не пять", () => {
    const vk=window.OgonekVerseKnowledge;
    equal(vk.wordProgress("Я и Отец — одно.","Я и Отец"),{correct:3,required:4,complete:false});
    equal(vk.wordProgress("Я и Отец — одно.","Я и Отец одно"),{correct:4,required:4,complete:true});
    equal(vk.wordProgress("Не убей","НЕ убей!"),{correct:2,required:2,complete:true});
    equal(vk.wordsMatch("Не убей","Не не"),false);
    equal(vk.wordsMatch("",""),false);
    equal(vk.wordProgress("Один два три четыре пять шесть","шесть пять три два один"),{correct:5,required:5,complete:true});
    const v=window.OgonekImportantVerses.find(v=>v.book==="Ин."&&v.cv==="10:30");
    equal(!!v,true);
    const saved=app.fresh();saved.planChosen=true;saved.verseKnowledge.levels={[vk.key(v)]:3};
    app.setState(saved);
    element("#gemChip").click();
    try{
      element("#gemTab-ruby").click();
      document.querySelectorAll(".knowledge-stage-tile")[2].click();
      const input=element(".knowledge-answer-input"),counter=element(".knowledge-word-counter");
      equal(input.placeholder,"Введите стих целиком");equal(counter.textContent,"0/4");
      input.value="Я и Отец";input.dispatchEvent(new Event("input",{bubbles:true}));
      equal(counter.textContent,"3/4");equal(counter.classList.contains("complete"),false);
      input.value="Я и Отец одно";input.dispatchEvent(new Event("input",{bubbles:true}));
      equal(counter.textContent,"4/4");equal(counter.classList.contains("complete"),true);
      element(".knowledge-answer-form .btn-main").click();
      equal(app.getState().verseKnowledge.mastered.includes(vk.key(v)),true);
      equal(element(".gem-knowledge-sheet .gain").textContent,"+1 рубин");
    }finally{
      document.querySelector(".gem-knowledge-sheet .fclose")?.click();
      element("#botNav [data-nav-page=home]").click();
    }
  });

  await run("Знание прочитанных стихов награждает рубинами после трёх этапов, не алмазами", () => {
    const saved=app.fresh();saved.gems.n=18;
    const plan=window.OgonekBibleSchedule.buildSched({id:"spb"});
    const progress={read:plan.plan.map((_,i)=>i),log:[]};
    app.setState({...saved,planChosen:true,nt:progress,ot:progress});
    const chip=element("#gemChip");
    chip.click();
    try{
      element("#gemTab-ruby").click();
      // Stable fixture: five verses long enough for the final five-word exercise.
      const random=Math.random;let seed=9;
      try{Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);element(".knowledge-stage-tile").click()}finally{Math.random=random}
      const sheet=element(".gem-knowledge-sheet");
      element("#gemNav").click();
      equal(document.querySelector(".gem-knowledge-sheet")===sheet,true);
      for(const layer of [sheet,sheet.closest(".gem-knowledge-modal")]){
        equal(getComputedStyle(layer).backgroundColor.startsWith("rgb("),true);
      }
      sheet.style.maxWidth="390px";sheet.style.maxHeight="650px";
      window.dispatchEvent(new Event("resize"));
      equal(getComputedStyle(sheet).borderTopWidth,"0px");
      equal(sheet.scrollHeight<=sheet.clientHeight+1,true);
      const refs=[...sheet.querySelectorAll(".gem-match-ref")];
      const verses=[...sheet.querySelectorAll(".gem-match-verse")];
      equal(refs.length,5);equal(verses.length,5);
      const check=element(".gem-knowledge-sheet .btn-main");
      equal(check.disabled,true);
      for(const ref of refs){
        ref.click();
        sheet.querySelector('[data-gem-verse="'+ref.dataset.knowledgeRef+'"]').click();
      }
      equal(check.disabled,false);
      equal(sheet.querySelectorAll(".gem-path-stop").length,10);
      check.click();
      equal(element(".gem-knowledge-result").textContent,"Этап 1 из 3 · Верно: 5/5");
      equal(app.getState().verseKnowledge.mastered.length,0);
      equal(element("#rubyChipText").textContent,"0");
      element(".gem-knowledge-sheet .fclose").click();
      const stageTiles=()=>[...document.querySelectorAll(".knowledge-stage-tile")];
      equal(element("#gemTab-ruby").getAttribute("aria-selected"),"true");
      equal(stageTiles()[1].querySelector("small").textContent,"2. Огранка · 5 стихов");
      stageTiles()[1].click();
    function checkAnswerContrast(){
      const field=element(".knowledge-answer-input"),style=getComputedStyle(field);
      equal(style.borderTopWidth,"2px");
      equal(style.color===style.backgroundColor,false);
      equal(style.color,getComputedStyle(element(".knowledge-answer-prompt")).color);
      equal(style.webkitTextFillColor,style.color);
    }
    checkAnswerContrast();
      equal(element(".gem-knowledge-sheet").textContent.includes("Все этапы"),false);
      const stage2=app.getState().verseKnowledge.progress.verses;
      equal(stage2.length,5);
      const cards=[...document.querySelectorAll(".knowledge-answer-card")];
      cards.forEach((card,i)=>{
        card.querySelector("input").value=stage2[i].book+" "+stage2[i].cv;
        card.querySelector(".knowledge-single-check").click();
        equal(!!card.querySelector(".knowledge-single-check svg"),true);
      });
      equal(app.getState().verseKnowledge.mastered.length,0);
      element(".gem-knowledge-sheet .btn-main").click();
      const stage3=app.getState().verseKnowledge.progress.verses;
      checkAnswerContrast();
      equal(stage3.length,5);
      [...document.querySelectorAll(".knowledge-answer-input")].forEach((input,i)=>{input.value=stage3[i].text});
      element(".knowledge-answer-form .btn-main").click();
      equal(element(".gem-knowledge-sheet .gain").textContent,"+5 рубинов");
      equal(app.getState().verseKnowledge.mastered.length,5);
      equal(app.getState().gems.n,18);
      equal(element("#rubyChipText").textContent,"5");
      equal(app.summary().rubies,5);
      app.setState(app.getState());
      equal(element("#rubyChipText").textContent,"5");
      const learnedShortcut=[...document.querySelectorAll(".gem-knowledge-sheet button")].find(b=>b.textContent==="Мои стихи");
      equal(!!learnedShortcut,true);learnedShortcut.click();
      equal(document.body.dataset.page,"awards");
      equal(document.querySelector(".gmodal"),null);
      const collection=element("#libraryVerses");
      equal(collection.previousElementSibling.classList.contains("bcase"),true);
      equal(collection.open,true);
      equal(element(".library-verses-count").textContent,"5");
      equal(collection.querySelectorAll(".knowledge-learned-verse").length,5);
      const texts=[...collection.querySelectorAll(".knowledge-learned-text")].map(e=>e.textContent);
      for(const v of stage3)equal(texts.includes(v.text),true);
      collection.open=false;
      window.ogSetPage("home");
      chip.click();
      equal(document.querySelector(".knowledge-learned-link"),null);
      equal(element("#gemsBody").textContent.includes("Мои стихи"),false);
    }finally{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));window.ogSetPage("home")}
  });

  await run("В новом круге тесты и стихи открываются заново, прежние награды сохраняются", () => {
    const engine=window.OgonekBibleSchedule;
    const def={id:"my-learn-nt",name:"Новый Завет",custom:true,layout:"balanced-v2",books:engine.BOOKS.filter(b=>b.t==="nt").map(b=>b.a),mode:"seq",by:"chapters",amount:3,start:app.today()};
    const p=engine.buildSched(def).plan.map((_,i)=>i),saved=app.fresh();
    saved.planChosen=true;saved.gems.n=35;
    const studied=window.OgonekImportantVerses.find(v=>v.book==="Мф."&&parseInt(v.cv)<=10);
    saved.verseKnowledge.mastered=[window.OgonekVerseKnowledge.key(studied)];
    saved.plans={[def.id]:{def,nt:{read:p,log:p.map(p=>({p,d:app.today()}))},ot:{read:[],log:[]},frzDays:[]}};
    saved.finished=[{id:def.id,def,name:def.name,start:app.today(),end:app.today(),cel:true,gone:true}];
    app.setState(saved);
    equal(window.__gemDebug.chaptersDone(),0);
    equal(element("#rubyChipText").textContent,"1");
    const next={...def,id:"my-learn-again",name:"Матфей",books:["Мф."],amount:1};
    const st=app.getState();st.plans[next.id]={def:next,nt:{read:Array.from({length:10},(_,i)=>i),log:Array.from({length:10},(_,p)=>({p,d:app.today()}))},ot:{read:[],log:[]},frzDays:[]};st.extra={[next.id]:true};
    app.setState(st);
    equal(window.__gemDebug.chaptersDone(),10);
    equal(app.getState().gems.n,35);
    element("#gemChip").click();
    try{
      element("#gemTab-ruby").click();
      equal(element("#gemTotal-ruby").textContent,"1");
      equal(element("#gemLabel-ruby").textContent,"рубин");
      equal(element(".knowledge-stage-tile").disabled,false);
      element(".knowledge-stage-tile").click();
      const round=app.getState().verseKnowledge.progress.verses;
      equal(round.every(v=>v.book==="Мф."&&v.readingCycle===1&&parseInt(v.cv)<=10),true);
      element(".gem-knowledge-sheet .fclose").click();
      equal(element("#rubyChipText").textContent,"1");
    }finally{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));window.ogSetPage("home")}
  });

  await run("Сокровища: вкладки с клавиатуры, условия доступа и шкала наград", () => {
    element("#gemNav").click();
    try{
      const diamond=element("#gemTab-diamond"),ruby=element("#gemTab-ruby");
      equal(diamond.textContent,"Тест по Библии");
      equal(ruby.textContent,"Заучивание стихов");
      const summary=element(".gem-balances");
      const checkTab=(tab,other)=>{
        equal(element(".gem-balances")===summary,true);
        equal(summary.getBoundingClientRect().bottom<=tab.getBoundingClientRect().top,true);
        equal(tab.getAttribute("aria-selected"),"true");
        equal(tab.tabIndex,0);
        equal(other.tabIndex,-1);
        equal(element("#"+tab.getAttribute("aria-controls")).hidden,false);
        equal(element("#"+other.getAttribute("aria-controls")).hidden,true);
      };
      checkTab(diamond,ruby);
      const testStyle=getComputedStyle(element(".gem-test-card"));
      equal(testStyle.borderTopWidth,"0px");
      equal(testStyle.backgroundColor,"rgba(0, 0, 0, 0)");
      equal(element(".gem-progress progress").max,10);
      const help=element(".gem-help");
      equal(help.open,false);
      equal(help.contains(element(".gem-prizes")),true);
      help.querySelector("summary").click();
      equal(help.open,true);
      equal(help.querySelectorAll(".gem-bonuses li").length,3);
      equal(element(".gem-prizes").querySelector("button"),null);
      equal([...document.querySelectorAll(".gem-prizes tbody tr")].map(r=>[r.cells[0].textContent,r.cells[1].textContent]),
        [["10 из 10","+5"],["9 из 10","+4"],["8 из 10","+3"],["7 из 10","+2"]]);
      diamond.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}));
      checkTab(ruby,diamond);
      equal(document.activeElement===ruby,true);
      equal(element("#gemPanel-ruby h3").textContent,"Огранка рубина");
      equal([...document.querySelectorAll(".knowledge-stage-tile")].map(b=>b.disabled),[true,true,true]);
      equal([...document.querySelectorAll(".knowledge-stage-tile small")].map(el=>el.textContent.split(" · ")[0]),
        ["1. Кристалл","2. Огранка","3. Полировка"]);
      const next=app.getState();next.nt.read=Array.from({length:70},(_,i)=>i);
      app.setState(next);
      checkTab(ruby,diamond);
      equal(element(".knowledge-stage-tile").disabled,false);
      ruby.dispatchEvent(new KeyboardEvent("keydown",{key:"Home"}));
      checkTab(diamond,ruby);
    }finally{element("#botNav [data-nav-page=home]").click();}
  });

  await run("Алмазы: отдельная кнопка начала и продолжения теста", () => {
    element("#gemChip").click();
    equal(element(".gem-start-test").textContent,"Начать тест");
    equal(element(".gem-start-test").disabled,true);
    element(".gem-diamond-section .gem-reading").click();
    equal(document.querySelector(".gem-menu-modal"),null);
    equal(document.body.dataset.page,"home");
    const next=app.getState();
    next.nt.read=Array.from({length:70},(_,i)=>i);
    next.ot.read=Array.from({length:70},(_,i)=>i);
    app.setState(next);
    element("#gemChip").click();
    equal(element(".gem-start-test").disabled,false);
    equal(getComputedStyle(element(".gem-start-test"),"::after").content,"none");
    element(".gem-start-test").click();
    element(".gmodal .gtest");
    const questions=app.getState().gems.active.qs.map(q=>q.id);
    equal(questions.length,10);
    element(".gmodal .fclose").click();
    equal(element(".gem-start-test").textContent,"Начать тест");
    equal(document.querySelector(".gem-progress"),null);
    equal(element(".gem-start-test").disabled,false);
    equal(getComputedStyle(element(".gem-start-test"),"::after").content,"none");
    element(".gem-start-test").click();
    equal(app.getState().gems.active.qs.map(q=>q.id),questions);
    const page=element(".gem-practice-modal");
    equal(getComputedStyle(page).backgroundColor.startsWith("rgb("),true);
    equal(getComputedStyle(page).backgroundColor,getComputedStyle(document.body).backgroundColor);
    element(".gtest .qopts .qopt").click();
    element(".gmodal .fclose").click();
    equal(element(".gem-start-test").textContent,"Продолжить тест");
    equal(getComputedStyle(element(".gem-start-test")).boxShadow.includes("0px 3px"),true);
    equal(element(".gem-progress progress").value,1);
    element(".gem-start-test").click();
    equal(app.getState().gems.active.res.length,1);
    element(".gmodal .fclose").click();
    element("#botNav [data-nav-page=home]").click();
  });

  await run("Алмазы: ответ, награда с бонусом и повторение ошибок", () => {
    const next=app.getState();
    next.nt.read=next.ot.read=Array.from({length:70},(_,i)=>i);
    next.gems.lastScore=7;
    app.setState(next);
    element("#gemNav").click();
    try{
      element(".gem-start-test").click();
      const first=app.getState().gems.active.qs[0];
      const choose=answer=>[...document.querySelectorAll(".gtest .qopt")].find(b=>b.textContent===answer).click();
      equal(element(".gem-question-title").textContent,"Вопрос 1 из 10");
      equal(document.querySelector(".gtest .gprog"),null);
      element(".gtest .qcard.qin");
      choose(first.q[2]);
      element(".gtest .qcard.shake .qverdict.no");
      element(".gtest .wrong .qmark svg");
      element(".gtest .right .qmark svg");
      equal(getComputedStyle(element(".gtest")).animationName,"none");
      element(".gtest .fclose").click();
      element(".gem-review p");
      // Restore a completed test just before it pays out.
      const state=app.getState(),run=state.gems.active;
      run.res=[false,false,...Array(8).fill(true)];
      state.gems.review[run.qs[1].id]=run.qs[1];
      app.setState(state);
      element(".gem-start-test").click();
      equal(element(".gresult h2").textContent,"Вы получили 4 алмаза");
      equal(element(".gresult .score").textContent,"Вы ответили верно на 8 из 10 вопросов.");
      element(".gresult .gem-art-diamond");
      equal(document.querySelector(".gresult details"),null);
      equal(element(".gresult button").textContent,"Готово");
      equal(app.getState().gems.n,4);
      element(".gem-result-secondary").click();
      choose(first.q[1]);
      element(".gtest .qcard.flash-ok .qverdict.ok");
      equal(app.getState().gems.n,5);
      equal(app.getState().gems.review[first.id],undefined);
    }finally{element("#botNav [data-nav-page=home]").click()}
  });

  await run("Алмазы: после четвёртой ошибки нет награды", () => {
    const next=app.getState();
    next.nt.read=next.ot.read=Array.from({length:70},(_,i)=>i);
    app.setState(next);
    element("#gemNav").click();
    try{
      element(".gem-start-test").click();
      element(".gtest .fclose").click();
      const state=app.getState(),run=state.gems.active;
      run.res=[false,false,false,false];
      state.gems.review=Object.fromEntries(run.qs.slice(0,4).map(q=>[q.id,q]));
      app.setState(state);
      element(".gem-start-test").click();
      equal(element(".gresult h2").textContent,"Тест завершён");
      equal(document.querySelector(".gresult .gem-reward-art"),null);
      equal(element(".gresult button").textContent,"Готово");
      equal(app.getState().gems.n,0);
      element(".gresult .btn-main").click();
      equal(element(".gem-review button").textContent,"Повторить ошибки · 4");
    }finally{element("#botNav [data-nav-page=home]").click()}
  });

  await run("Объёмный алмаз открывает меню, затем выбранный тест", () => {
    const plan=window.OgonekBibleSchedule.buildSched({id:"spb"});
    const progress={read:plan.plan.map((_,i)=>i),log:[]};
    app.setState({...app.getState(),nt:progress,ot:progress,gems:{...app.getState().gems,n:35}});
    const chip=element("#gemChip");
    equal(element("#gemChipText").textContent,"35");
    chip.click();
    try{
      equal(!!document.querySelector(".gem-menu-modal"),true);
      equal(document.querySelector(".gmodal .gtest"),null);
      equal(element("#gemsBody .gem-start-test").textContent,"Начать тест");
      element("#gemsBody .gem-start-test").click();
      equal(document.querySelector(".gem-menu-modal"),null);
      equal(!!document.querySelector(".gmodal .gtest"),true);
      equal(app.getState().gems.active.qs.length,10);
      equal(app.getState().gems.n,35);
      element(".gmodal .gtest .fclose").click();
      equal(!!document.querySelector(".gem-menu-modal"),true);
    }finally{if(!document.querySelector(".gem-menu-modal"))document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))}
    try{
      equal(!!document.querySelector(".gem-menu-modal"),true);
      equal(document.querySelector(".gmodal .gtest"),null);
      equal(element("#gemsBody .gem-start-test").textContent,"Начать тест");
      equal(element("#gemsBody").textContent.includes("Нажми на светящееся"),false);
      element("#gemsBody .gem-start-test").click();
      equal(!!document.querySelector(".gmodal .gtest"),true);
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      equal(!!document.querySelector(".gem-menu-modal"),true);
      equal(document.querySelector(".gmodal .gtest"),null);
      equal(element("#gemsBody .gem-start-test").textContent,"Начать тест");
    }finally{if(document.querySelector(".gmodal .gtest"))document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))}
  });

  await run("Гость видит короткую подпись «Отметить» даже с сохранённым полом", () => {
    app.setState({ ...app.getState(), gender: "f" });
    equal(element("#testaments .tbtn").firstChild.textContent, "Отметить");
    equal(element("#howReadLabel").textContent, "Отметить");
    mark(1);
    equal(element("#testaments .passage-done").textContent, "Прочитано");
      equal(element("#testaments .tbtn.nextmark").firstChild.textContent, "Отметить");
  });

  await run("Подпись «Отметить» одинакова после входа, смены пола и выхода", () => {
    let logged = false;
    window.ogAuthInfo = () => ({ logged });
    app.setState({ ...app.getState(), gender: "f" });
    logged = true;
    window.ogRefresh();
    equal(element("#testaments .tbtn").firstChild.textContent, "Отметить");
    window.ogGroupsNet({
      uid: "reader",
      name: () => "Читатель",
      watchMine: callback => callback([{
        code: "TEST01", owner: "reader", members: ["reader"], day: app.today(),
      }]),
      update: async () => {},
    });
    try {
      const labels = ["#testaments .tbtn", "#groupCard .rgmark", "#howReadLabel"];
      for (const gender of ["f", "m"]) {
        window.ogGenderLocal(gender);
        for (const selector of labels) equal(element(selector).textContent, "Отметить");
      }
      mark(1);
      equal(element("#testaments .passage-done").textContent, "Прочитано");
      equal(element("#testaments .tbtn.nextmark").firstChild.textContent, "Отметить");
      window.ogGenderLocal("f");
      equal(element("#testaments .passage-done").textContent, "Прочитано");
      equal(element("#testaments .tbtn.nextmark").firstChild.textContent, "Отметить");
      logged = false;
      window.ogRefresh();
      equal(element("#testaments .passage-done").textContent, "Прочитано");
      equal(element("#testaments .tbtn.nextmark").firstChild.textContent, "Отметить");
      equal(element("#howReadLabel").textContent, "Отметить");
      logged = true;
      window.__ogResetGender();
      equal(element("#testaments .passage-done").textContent, "Прочитано");
      equal(element("#testaments .tbtn.nextmark").firstChild.textContent, "Отметить");
    } finally {
      window.ogGroupsNet(null);
      delete window.ogAuthInfo;
    }
  });

  await run("В редакторе владелец может удалить группу после подтверждения", async () => {
    let calls=[],fail=true;
    const group={code:"TEST01",name:"Моя группа",owner:"reader",members:["reader"],day:app.today(),plan:{kind:"bible",def:{id:"fire-TEST01",name:"Моя группа",books:["Мф."],start:app.today(),by:"chapters",amount:1}}};
    const other={code:"TEST02",name:"Чужая группа",owner:"friend",members:["reader","friend"],day:app.today()};
    window.ogGroupsNet({uid:"reader",name:()=>"Читатель",watchMine:cb=>cb([group,other]),update:async()=>{},remove:async code=>{calls.push(code);if(fail)throw Error("network test")}});
    try{
      window.ogFireEdit("TEST02");
      equal(document.querySelector(".rgmodal"),null);
      window.ogFireEdit("TEST01");
      const save=element(".rgmodal .rg-edit-actions [data-make]"),del=element(".rgmodal .rg-edit-actions [data-del]");
      equal(save.textContent,"Сохранить");
      equal(del.textContent,"Удалить группу");
      del.click();equal(calls,[]);equal(del.textContent.includes("Нажмите ещё раз"),true);
      del.click();await Promise.resolve();await Promise.resolve();
      equal(calls,["TEST01"]);equal(del.disabled,false);
      equal(window.ogFireList().map(f=>f.code),["TEST01","TEST02"]);
      fail=false;del.click();del.click();await Promise.resolve();await Promise.resolve();
      equal(calls,["TEST01","TEST01"]);
      equal(window.ogFireList().map(f=>f.code),["TEST02"]);
      equal(document.querySelector(".rgmodal"),null);
      equal(!!app.getState().extra?.["fire-TEST01"],false);
    }finally{document.querySelectorAll(".rgmodal").forEach(m=>m.remove());window.ogGroupsNet(null)}
  });

  await run("Отмена чтения книги служения в группе сразу возвращает страницу даже без ответа сети", async () => {
    const id="fire-MSUNDO", group={code:"MSUNDO",name:"Книга в группе",owner:"reader",members:["reader"],day:app.today(),plan:{kind:"ms",def:{id,name:"Книга в группе",ms:559,start:app.today(),by:"pages",ppd:1}}};
    const writes=[];let watch;
    window.ogGroupsNet({uid:"reader",name:()=>"Читатель",watchMine:cb=>{watch=cb;cb([group])},del:()=>"DELETE",update:(code,patch)=>{writes.push(patch);return new Promise(()=>{})}});
    try{
      const selector="#groupCard [data-fire=MSUNDO]", refs=()=>[...document.querySelectorAll(selector+" .rgtoday2 .rglink2")].map(e=>e.textContent);
      const original=refs();equal(original.length>0,true);
      element(selector+" .rgmark").click();
      equal(!!document.querySelector(selector+" .rgundo"),true);
      element(selector+" .rgundo").click();
      equal(refs(),original);equal(!!document.querySelector(selector+" .rgmark"),true);
      equal(document.querySelector(selector+" .rgnext"),null);
      equal(window.ogPlanToday(id).any,false);
      equal(writes.filter(p=>p["reads.reader"]==="DELETE").length,1);
      const button=element(selector+" .rgmark");
      watch([{...group,reads:{reader:"12:00"}}]);
      equal(refs(),original);equal(element(selector+" .rgmark")===button,true);
      await new Promise(resolve=>setTimeout(resolve,150));
      equal(refs(),original);equal(element(selector+" .rgmark")===button,true);
    }finally{window.ogGroupsNet(null)}
  });

  await run("Подтверждение учитывает системное ограничение анимации", () => {
    const button=element("#testaments .tcard .tbtn");
    button.click();
    equal(app.getState().nt.read,[]);
    equal(document.querySelector(".mark-spark"),null);
    button.click();
    equal(app.getState().nt.read,[0]);
    equal(document.querySelectorAll(".mark-spark").length,window.OgonekProgressVisual.reduceMotion()?0:24);
    equal(document.querySelectorAll(".reading-transfer").length,window.OgonekProgressVisual.reduceMotion()?0:1);
  });

  await run("Анимации пламени, драгоценных камней и глобуса работают в продвинутом режиме на компьютере", () => {
    const root=document.documentElement,previous=root.hasAttribute("data-desktop-motion");
    equal(previous,matchMedia("(min-width: 768px) and (any-hover: hover) and (any-pointer: fine)").matches);
    root.setAttribute("data-desktop-motion","");
    try{
      const st=app.getState(),log=[{d:app.today(),p:0}];
      st.nt={read:[0],log};st.ot={read:[0],log};app.setState(st);
      equal(window.OgonekProgressVisual.reduceMotion(),false);
      equal(element("#heroFlame").classList.contains("off"),false);
      equal(getComputedStyle(element("#heroFlame .f2")).animationName,"fl2");
      equal(getComputedStyle(element(".bnglobe .bni")).animationName,"bnspin");
      element("#gemNav").click();
      for(const item of document.querySelectorAll("#gemMenuTitle .home-gem-orbit-item"))equal(getComputedStyle(item).animationName,"home-gem-orbit");
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      window.VSloveReaderMode.apply("classic");
      equal(window.OgonekProgressVisual.reduceMotion(),true);
      equal(getComputedStyle(element("#heroFlame .f2")).animationName,"none");
    }finally{
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      root.toggleAttribute("data-desktop-motion",previous);
      window.VSloveReaderMode.apply("advanced");
    }
  });

  await run("В продвинутом режиме подтверждение чтения запускает салют у кнопки и след к огоньку", async () => {
    const root=document.documentElement,previous=root.hasAttribute("data-desktop-motion");
    root.setAttribute("data-desktop-motion","");
    try{
      equal(window.OgonekProgressVisual.reduceReadingMotion(),false);
      const button=element("#testaments .tcard .tbtn");
      button.click();button.click();
      const page=element("#testaments .tcard .reading-book-page");
      equal(page.classList.contains("reading-page-turn"),true);
      equal(getComputedStyle(page.querySelector(".current")).animationName,"readingEnter");
      equal(getComputedStyle(page.querySelector(".is-read")).animationName,"readingToLeft");

      const done=page.querySelector(".passage-done");
      equal(done.querySelectorAll(".mark-spark").length,24);
      equal(done.getAnimations().some(a=>a.effect.getTiming().duration===430),true);
      equal(!!document.querySelector(".reading-spark-flight path"),false);
      const trail=element(".reading-spark-flight .reading-transfer");
      equal(trail.textContent,"");
      equal(trail.getAnimations({subtree:true}).length>0,true);
      const hero=element("#heroFlame");
      equal(hero.dataset.readingIgniteFrom,"off");
      const outer=hero.querySelector(".f1"),core=hero.querySelector(".f2");
      const motion=()=>[hero,outer,core].map(node=>getComputedStyle(node).animationName);
      const unlit=getComputedStyle(outer).fill;
      equal(motion(),["none","none","none"]);
      equal(getComputedStyle(hero).filter,"none");
      equal(getComputedStyle(core).filter,"none");
      await new Promise(resolve=>setTimeout(resolve,710));
      equal(hero.hasAttribute("data-reading-ignite-from"),false);
      equal(hero.classList.contains("half"),true);
      equal(document.querySelectorAll(".reading-flight-spark").length,5);
      const glowing=()=>hero.querySelector(".f2").getAnimations().some(a=>a.effect.getTiming().duration===720);
      equal(glowing(),true);
      await new Promise(resolve=>setTimeout(resolve,840));
      equal(glowing(),false);
      equal(document.querySelector(".reading-spark-flight"),null);
      equal(motion(),["flglow","none","fl2"]);
      equal(getComputedStyle(outer).fill,unlit);
      mark(2);
      equal(hero.dataset.readingIgniteFrom,"half");
      equal(hero.classList.contains("full"),true);
      equal(getComputedStyle(outer).fill,unlit);
      equal(motion(),["flglow","none","fl2"]);
      await new Promise(resolve=>setTimeout(resolve,710));
      equal(glowing(),true);
      window.OgonekProgressVisual.cancelReadingSparks();
      equal(glowing(),false);
      equal(motion(),["flglow","fl1","fl2"]);
      equal(document.querySelector(".reading-spark-flight"),null);
      equal(page.classList.contains("reading-page-turn"),false);
    }finally{root.toggleAttribute("data-desktop-motion",previous);window.OgonekProgressVisual.cancelReadingSparks()}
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
    equal(element("#toast").hidden,true);
    equal(element("#heroFlame").classList.contains("off"),false);
    const saved = JSON.parse(localStorage.getItem("ogonek-rv-year1"));
    equal(saved.ot.read, [0]);
    equal(saved.xp, 30);

    element("#testaments .tcard:nth-of-type(2) .undolink").click();
    equal(app.getState().nt.read, [0]);
    equal(app.getState().ot.read, []);
    equal(app.getState().xp, 10);
    equal(element("#celebrate").hidden, true);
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
      const genesisSpine = element('.fmodal .bshelf.lib .spine[title="Бытие"]');
      equal(genesisSpine.classList.contains("unread"), false);
      genesisSpine.click();
      equal(element(".fmodal .bshelf.lib .shelf-popover").textContent.toLowerCase().includes("прочитана"), true);
    } finally {
      document.querySelector(".fmodal .bshelf.lib .fclose").click();
    }
  });

  await run("История прочтения раскрывается из корешка книги", async () => {
    const church=window.OgonekBibleSchedule.buildSched({id:"spb"});
    const positions=church.plan.flatMap((row,i)=>row[2]==="Быт."?[i]:[]);
    app.setState({...app.fresh(),planChosen:true,ot:{read:positions,log:positions.map(p=>({p,d:app.today()}))}});
    app.openBooks();
    try {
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

  await run("Статистика скрывает книги при входе и показывает все даты повторного прочтения", () => {
    const engine=window.OgonekBibleSchedule;
    const dates=["2026-09-24","2026-09-25","2026-09-26","2026-09-26"];
    const plans={};
    for(const [i,d] of dates.entries()){
      const def={id:"my-stats-gal-"+i,name:"Галатам",custom:true,layout:"balanced-v2",books:["Гал."],mode:"seq",by:"chapters",amount:6,start:d};
      const read=engine.buildSched(def).plan.map((_,p)=>p);
      plans[def.id]={def,nt:{read,log:read.map(p=>({p,d}))},ot:{read:[],log:[]},frzDays:[]};
    }
    app.setState({...app.fresh(),planChosen:true,tracks:{spb:false,conf:false},plans});
    app.openStatistics();
    try{
      const sections=[...document.querySelectorAll(".reading-statistics .rs-books")];
      equal(sections.length,2);equal(sections.every(x=>!x.open),true);
      const awards=element(".reading-statistics .rs-awards");
      equal(awards.querySelector("h3").textContent,"Награды");equal(awards.open,false);
      awards.querySelector("summary").click();equal(awards.open,true);
      equal(!!awards.querySelector(".badges .badge"),true);
      sections[0].querySelector("summary").click();equal(sections[0].open,true);
      const gal=[...sections[0].querySelectorAll(".rs-book-entry")].find(x=>x.querySelector("b").textContent==="Галатам");
      equal(!!gal,true);equal(gal.open,false);equal(gal.querySelector(".rs-count").textContent,"4 раза");
      gal.querySelector("summary").click();equal(gal.open,true);
      equal([...gal.querySelectorAll(".rs-book-dates>div")].map(x=>x.textContent),dates.slice().reverse().map(d=>new Date(d+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"})));
      gal.querySelector("summary").click();equal(gal.open,false);
      element(".reading-statistics .fclose").click();app.openStatistics();
      equal([...document.querySelectorAll(".reading-statistics .rs-books")].every(x=>!x.open),true);
    }finally{document.querySelector(".reading-statistics .fclose")?.click()}
  });

  await run("Экран всех наград показывает полученные и ещё не полученные награды", () => {
    app.setState({...app.fresh(),planChosen:true,best:7,seenAwards:["s3","s7"]});
    const total=app.awardsTotal();
    app.openAllAwards();
    try{
      const sheet=element(".all-awards-modal");
      equal(sheet.querySelector("h2").textContent,"Награды");
      equal(sheet.querySelector(".all-awards-summary").textContent,"Получено 2 из "+total);
      equal(sheet.querySelectorAll(".all-awards-list .badge").length,total);
      equal(sheet.querySelectorAll(".all-awards-list .badge:not(.locked)").length,2);
      equal(sheet.querySelectorAll(".all-awards-list .badge.locked").length,total-2);
      equal(sheet.querySelectorAll(".all-awards-list h4").length,4);
    }finally{document.querySelector(".all-awards-modal .fclose")?.click()}
  });

  await run("Сундук показывает награду за серию один раз и сохраняет значок в статистике", () => {
    app.setState({...app.fresh(),planChosen:true,best:7,seenAwards:["s3"]});
    mark(1);
    const chest=element("#chest"),button=element("#chestBtn");
    equal(chest.hidden,false);
    equal(chest.classList.contains("open"),false);
    equal(element("#chestTitle").textContent,"Новая награда");
    button.click();
    equal(chest.classList.contains("open"),true);
    equal(element("#chestTitle").textContent,"Неделя");
    equal(element("#chestDesc").textContent,"7 дней подряд");
    equal(element("#chestMedal svg").textContent.trim(),"7");
    button.click();
    equal(chest.hidden,true);
    mark(2);
    equal(chest.hidden,true);
    equal(app.getState().seenAwards.filter(id=>id==="s7").length,1);
    app.openMyAwards();
    try{
      const list=element(".rs-awards .badges");
      equal(list.querySelectorAll("h4").length,4);
      equal(list.querySelectorAll(".badge:not(.locked) .badge-status svg").length,2);
      equal(list.querySelector(".locked .badge-status").getAttribute("aria-label"),"Ещё не получена");
    }finally{element(".reading-statistics .fclose").click()}
  });

  await run("Статистика показывает текущий круг Библии вместо постоянных 66 из 66", () => {
    const engine=window.OgonekBibleSchedule,all=engine.BOOKS.map(b=>b.a),plans={};
    const complete=(id,books,date)=>{
      const def={id,name:"Прочтение "+id,custom:true,layout:"balanced-v2",books,mode:"seq",by:"chapters",amount:40,start:date};
      const schedule=engine.buildSched(def),progress={def,nt:{read:[],log:[]},ot:{read:[],log:[]},frzDays:[]};
      for(const k of schedule.keys){
        const read=schedule.plan.flatMap((row,p)=>engine.dayParts(row,k).length?[p]:[]);
        progress[k]={read,log:read.map(p=>({p,d:date}))};
      }
      plans[id]=progress;
    };
    const check=(cycle,count,pct,completed)=>{
      app.setState({...app.fresh(),planChosen:true,tracks:{spb:false,conf:false},plans});
      app.openStatistics();
      try{
        equal(element(".rs-bible-metric>b").textContent,count+" / 66");
        equal(element(".rs-bible-cycle h3").textContent,cycle+"-е прочтение Библии");
        equal(element(".rs-bible-cycle .rs-progress-head>b").textContent,pct+"%");
        equal(element(".rs-bible-cycle [role=progressbar]").getAttribute("aria-valuenow"),String(count));
        equal(document.querySelector(".rs-completed-passes")?.textContent||"",completed?"Полных прочтений: "+completed:"");
      }finally{element(".reading-statistics .fclose").click();}
    };
    check(1,0,0,0);
    complete("my-stats-bible-1",all,"2026-09-24");check(2,0,0,1);
    complete("my-stats-bible-2",all,"2026-09-25");check(3,0,0,2);
    complete("my-stats-bible-gal-1",["Гал."],"2026-09-26");check(3,1,2,2);
    complete("my-stats-bible-gal-2",["Гал."],"2026-09-27");check(3,1,2,2);
  });

  await run("Счётчик Завета открывает только название и историю", async () => {
    const engine=window.OgonekBibleSchedule;
    const def={id:"my-full-nt-history",custom:true,layout:"balanced-v2",name:"Новый Завет",books:engine.BOOKS.filter(b=>b.t==="nt").map(b=>b.a),mode:"seq",by:"chapters",amount:3,start:app.today()};
    const plan=engine.buildSched(def),positions=plan.plan.map((_,i)=>i);
    const def2={...def,id:"my-full-nt-history-2"};
    const complete=d=>({def:d,nt:{read:positions,log:positions.map(p=>({p,d:app.today()}))},ot:{read:[],log:[]},frzDays:[]});
    app.setState({...app.fresh(),planChosen:true,tracks:{spb:false,conf:false},plans:{[def.id]:complete(def),[def2.id]:complete(def2)}});
    app.openBooks();
    try {
      const row=[...document.querySelectorAll(".fmodal .bplank")].find(x=>x.textContent.includes("Новый Завет"));
      const button=row.querySelector(".shelf-cycle");equal(!!button,true);equal(button.querySelector("em").textContent,"2");
      equal(row.parentElement.querySelectorAll(".bible-shelfrow .spine.unread").length,27);
      button.click();
      const pop=element(".fmodal .bcase .shelf-popover");
      equal(pop.querySelector("strong").textContent,"Новый Завет");
      equal(pop.querySelector("summary").textContent,"История прочтений");
      equal(pop.querySelector("details").open,true);equal(pop.querySelectorAll(".shelf-history>div").length,2);
      equal(pop.querySelector("p"),null);
      equal(pop.querySelector(".shelf-repeat"),null);
    } finally {document.querySelector(".fmodal .bshelf.lib .fclose").click();}
    window.ogSetPage("awards");
    const inline=[...document.querySelectorAll("#libraryInline .bboard")].find(x=>x.querySelector(".bplank")?.textContent.includes("Новый Завет"));
    equal(inline.querySelector(".shelf-cycle em").textContent,"2");
    const plank=inline.querySelector(".bplank"),title=plank.querySelector("b"),counter=plank.querySelector(".shelf-cycle"),progress=plank.querySelector(":scope > span");
    const oldPlank=plank.cloneNode(true);oldPlank.style.alignItems="baseline";
    const oldTitle=oldPlank.querySelector("b");oldTitle.style.fontSize="clamp(.53rem,2.1vw,.72rem)";oldTitle.style.lineHeight="1.15";
    plank.after(oldPlank);
    try{
      equal(parseFloat(getComputedStyle(title).fontSize)>parseFloat(getComputedStyle(oldTitle).fontSize),true);
      equal(plank.getBoundingClientRect().height<=oldPlank.getBoundingClientRect().height+.1,true);
      equal(title.getBoundingClientRect().right<=counter.getBoundingClientRect().left,true);
      equal(counter.getBoundingClientRect().right<=progress.getBoundingClientRect().left,true);
    }finally{oldPlank.remove()}
    equal(inline.querySelectorAll(".bible-shelfrow .spine.unread").length,27);
    equal(app.booksCount(),0);
    equal(!!inline.querySelector(".shelf-next-hint"),true);
    const single={...def,id:"my-shelf-book",name:"Матфей",books:["Мф."]};
    const st=app.getState();st.tracks={spb:true,conf:false};st.extra={[single.id]:true};
    st.plans[single.id]={def:single,nt:{read:[],log:[]},ot:{read:[],log:[]},frzDays:[]};
    app.setState(st);window.ogSetPage("awards");
    equal(document.querySelector("#libraryInline .shelf-next-hint"),null);
    equal([...document.querySelectorAll("#libraryInline .bplank")].find(x=>x.textContent.includes("Новый Завет")).querySelector(".shelf-cycle em").textContent,"2");
  });

  await run("Завершённое расписание видно в списке и можно убрать с главной без потери истории", () => {
    const id="my-complete-visible",def={id,custom:true,layout:"balanced-v2",name:"Послание Иуды",books:["Иуд."],mode:"seq",by:"chapters",amount:1,start:app.today()};
    const st=app.fresh();st.planChosen=true;st.extra={[id]:true};st.myScheds={[id]:def};
    st.plans={[id]:{def,nt:{read:[0],log:[{p:0,d:app.today()}]},ot:{read:[],log:[]},frzDays:[]}};
    st.finished=[{id,def,name:def.name,start:app.today(),end:app.today(),cel:true}];
    app.setState(st);window.ogSetPage("plan");
    const row=[...document.querySelectorAll("#schedList .slrow")].find(b=>b.querySelector(".slcompact-title")?.textContent===def.name);
    equal(!!row,true);row.click();
    element("#schedList .slwrap.open .plan-more").click();
    equal(!!document.querySelector(".plan-actions-dialog[open] .plan-visibility"),true);
    element(".plan-actions-dialog[open] .plan-actions-cancel").click();
    window.ogSetPage("home");
    element('#xCards [data-schedule-id="'+id+'"] .xfin-dismiss').click();
    equal(document.querySelector('#xCards [data-schedule-id="'+id+'"]'),null);
    equal(app.getState().finished.find(f=>f.id===id).gone,true);
    equal(app.getState().plans[id].nt.read,[0]);
    window.ogSetPage("plan");equal([...document.querySelectorAll("#schedList .slcompact-title")].some(x=>x.textContent===def.name),false);
  });

  await run("Вопрос по главе без ссылки появляется только после последнего стиха",()=>{
    const s={...app.fresh(),planChosen:true};
    s.ot.read=[0,1];s.quiz={"ot-0":{ok:true},"ot-1":{ok:true}};
    app.setState(s);
    equal(document.querySelector("#quiz .qcard"),null);
    s.ot.read.push(2);s.quiz["ot-2"]={ok:true};app.setState(s);
    const id="3-ot|Быт.|1";
    equal(element("#quizTitle").textContent,"Назовите главу");
    equal(element("#quiz .qtext").textContent,window.QCH["ot|Быт.|1"]);
    equal(element("#quizCount").textContent,"ещё 1");
    equal(document.querySelectorAll("#quiz .qopt").length,3);
    equal(document.querySelector("#quiz a, #quiz .qref"),null);
    const wrong=[...document.querySelectorAll("#quiz .qopt")].find(b=>b.textContent!=="Глава 1");
    wrong.click();
    equal(app.getState().quiz[id].wrong.length,1);
    equal(app.getState().gems.used,[]);
  });

  await run("Прокрутка раскрывает вопросы и путь, возврат к чтению сворачивает их",async()=>{
    const quiz=element("#quizCard"),path=element("#pathCard");
    const scroll=async top=>{
      window.scrollTo({top,behavior:"instant"});
      window.dispatchEvent(new Event("scroll"));
      await new Promise(resolve=>setTimeout(resolve,80));
    };
    const bottom=()=>document.documentElement.scrollHeight;
    equal([quiz.open,path.open],[false,false]);
    await scroll(bottom());
    equal(quiz.open,true);
    await scroll(bottom());
    equal(path.open,true);
    equal(!!path.querySelector(".my-stop"),true);
    await scroll(0);
    equal([quiz.open,path.open],[false,false]);
    await scroll(bottom());
    quiz.querySelector("summary").click();
    await scroll(bottom());
    equal(quiz.open,false);
    await scroll(0);
  });

  await run("Викторина открывается после чтения и даёт XP за первую попытку", async () => {
    equal(element("#quizCard").open,false);
    element("#quizCard summary").click();
    equal(element("#quizCard").open,true);
    equal(document.querySelectorAll("#quiz .qopt").length, 0);
    equal(element("#quizTitle").textContent,"Вопросы");
    equal(getComputedStyle(document.documentElement).fontSize,"17px");
    equal(getComputedStyle(document.body).fontSize,"17px");
    equal(element("#quizCount").hidden,true);
    mark(1);
    mark(2);
    equal(element("#quizTitle").textContent,app.refOfPlan("spb","nt",0));
    equal(document.querySelector("#quiz .qref"),null);
    const count=element("#quizCount"), title=element("#quizTitle"), heading=title.parentElement;
    equal(count.textContent,"ещё 2");
    equal(count.hidden,false);
    equal(getComputedStyle(heading).flexWrap,"nowrap");
    const oldTitle=title.textContent,oldCount=count.textContent,oldWidth=heading.style.width;
    try {
      heading.style.width="300px";
      title.textContent="Вопросы: Быт. 8:4–22";
      count.textContent="ещё 133";
      const r=document.createRange();r.selectNodeContents(title);
      equal(r.getClientRects().length,1);
      const a=title.getBoundingClientRect(),b=count.getBoundingClientRect();
      equal(a.right<=b.left&&b.right<=heading.getBoundingClientRect().right+1,true);
    } finally {heading.style.width=oldWidth;title.textContent=oldTitle;count.textContent=oldCount}

    const root=document.documentElement, previous=root.getAttribute("data-theme");
    try {
      for(const [theme,color] of [["light","rgb(133, 82, 13)"],["dark","rgb(243, 202, 121)"]]){
        root.setAttribute("data-theme",theme);
        const font=getComputedStyle(document.body).fontFamily;
        equal(font.includes("Alegreya"),true);
        for(const target of ["#quizTitle","#quiz .qtext","#quiz .qopt","#pathCard summary b","#pzMe","#testaments .reading-schedule-title"]){
          equal(getComputedStyle(element(target)).fontFamily,font);
        }
        equal(getComputedStyle(element("#quiz .qtext")).color,color);
        equal(getComputedStyle(element("#quizTitle")).color===color,false);
        equal(getComputedStyle(element("#quiz .qopt")).color===color,false);
      }
    } finally {if(previous===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",previous)}


    const xp = app.getState().xp;
    const questions = window.QUIZ_D[0];
    answer("nt-0", questions.nt[2]);
    element("#quiz .qcard.shake .qverdict.no");
    equal(app.getState().quiz["nt-0"].wrong, [questions.nt[2]]);
    equal(app.getState().xp, xp);
    answer("nt-0", questions.nt[1]);
    element("#quiz .qcard.flash-ok .qverdict.ok");
    equal(app.getState().quiz["nt-0"].first, false);
    equal(app.getState().xp, xp);
    await new Promise(resolve => setTimeout(resolve, 2100));
    equal(element("#quizTitle").textContent,app.refOfPlan("spb","ot",0));
    answer("ot-0", questions.ot[1]);
    equal(app.getState().quiz["ot-0"].first, true);
    equal(app.getState().xp, xp + 5);
    answer("ot-0", questions.ot[1]);
    equal(app.getState().xp, xp + 5);
    equal(element("#quizProgress").value,2);
    element("#quizCard summary").click();
    equal(element("#quizCard").open,false);
  });

  await run("Путь идёт вверх, показывает начало каждой книги и фото читателей", async () => {
    const card=element("#pathCard");
    const photo="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="16"/></svg>');
    try{
      window.testDay=28+7;
      app.setMyPhoto(photo);
      app.setPathPeople([{id:"friend",name:"Друг",photo,nt:0,ot:0}]);
      const opened=new Promise(resolve=>card.addEventListener("toggle",resolve,{once:true}));
      card.open=true;
      await opened;
      const days=[...document.querySelectorAll("#path .road-day")];
      const {PLAN_SPB,BOOKS}=window.OgonekBibleSchedule;
      const names=new Map(BOOKS.map(b=>[b.a,b.n]));
      equal(days.length,PLAN_SPB.length);
      equal(days[0].getBoundingClientRect().top<days.at(-1).getBoundingClientRect().top,true);
      equal(document.querySelectorAll("#path .road-book").length,66);
      equal(document.querySelectorAll("#path .road-week").length,Math.ceil(PLAN_SPB.length/7));
      const planned=element("#path .plan-stop");
      equal(planned.dataset.day,"8");
      const badge=planned.querySelector(".road-frame > .road-plan");
      equal(badge.textContent,"По плану");
      equal(getComputedStyle(planned.querySelector(".road-coin")).outlineStyle,"none");
      const badgeBox=badge.getBoundingClientRect(),dayBox=planned.getBoundingClientRect();
      equal(Math.abs(badgeBox.left-dayBox.left)<10&&Math.abs(badgeBox.top-dayBox.top)<10,true);
      equal(planned.querySelector(".road-week").textContent,"Неделя 2");
      equal(element("#pathLegend").textContent,"По плану");
      element("#pathLegend").click();
      equal(planned.querySelector(".road-stop").tabIndex,0);
      element("#pzMe").click();
      equal(element("#path .my-stop").dataset.day,"1");
      equal(element("#path .my-stop .road-stop").tabIndex,0);
      equal(planned.querySelector(".road-stop").tabIndex,-1);
      for(const [i,row] of days.reverse().entries()){
        equal(Number(row.dataset.day),i+1);
        const refs=[...row.querySelectorAll(".road-copy .road-ref")].map(node=>node.textContent);
        equal(refs,["nt","ot"].map(k=>app.refOfPlan("spb",k,i)).filter(Boolean));
        equal(!!row.querySelector(".road-week"),i%7===0);
        for(const [col,kind] of [[0,"nt"],[2,"ot"]]){
          const book=PLAN_SPB[i][col],first=!i||book!==PLAN_SPB[i-1][col];
          equal(row.querySelector(".road-book."+kind+" b")?.textContent,first?names.get(book):undefined);
        }
      }
      equal(element("#path .road-person.me img").getAttribute("src"),photo);
      equal(element("#path .road-person[title='Друг'] img").getAttribute("src"),photo);
      const other=days[1].querySelector(".road-stop");
      other.focus({preventScroll:true});
      other.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerType:"touch"}));
      other.click();
      const popup=element(".road-dialog[open]");
      const dismissed=new Promise(resolve=>popup.addEventListener("close",resolve,{once:true}));
      popup.querySelector(".page-close").click();
      await dismissed;
      equal(document.activeElement,other);
      equal(getComputedStyle(other).outlineStyle,"none");
      equal(document.querySelectorAll("#path .road-frame").length,1);
      equal(getComputedStyle(badge.parentElement).boxShadow.includes("inset"),true);
      other.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}));
      const next=days[2].querySelector(".road-stop");
      equal(document.activeElement,next);
      equal(getComputedStyle(next).outlineStyle,"solid");
      days.at(-1).querySelector(".road-stop").click();
      equal(document.querySelectorAll(".road-dialog[open] a.day-ref").length,1);
      element(".road-dialog[open]").close();
      days[0].querySelector(".road-signs").click();
      equal(element(".road-dialog[open] .day-reader img").getAttribute("src"),photo);
    }finally{
      const dialog=document.querySelector(".road-dialog[open]");
      if(dialog){
        const dismissed=new Promise(resolve=>dialog.addEventListener("close",resolve,{once:true}));
        dialog.close();
        await dismissed;
      }
      const closed=new Promise(resolve=>card.addEventListener("toggle",resolve,{once:true}));
      card.open=false;
      window.testDay=28;app.setPathPeople([]);app.setMyPhoto("");
      await closed;
    }
  });

  await run("Путь показывает шесть читателей и открывает весь список по кнопке +N", async () => {
    const card=element("#pathCard"), previous=app.onPersonClick;
    let selected;
    const friends=Array.from({length:35},(_,i)=>({id:"friend"+i,name:"Друг "+i,nt:0,ot:0}));
    try{
      app.onPersonClick=id=>{selected=id};
      app.setPathPeople(friends.slice(0,5));
      const opened=new Promise(resolve=>card.addEventListener("toggle",resolve,{once:true}));
      card.open=true;
      await opened;
      const faces=()=>element("#path .my-stop .road-faces");
      equal(faces().children.length,6);
      equal(faces().querySelectorAll(".road-avatar").length,6);
      equal(faces().firstChild.classList.contains("me"),true);
      faces().lastChild.click();
      equal(selected,"friend4");

      app.setPathPeople([...friends,{id:"other",name:"Другой день",nt:1,ot:1}]);
      equal(faces().querySelectorAll(".road-avatar").length,6);
      const more=element("#path .my-stop .road-more");
      equal(more.textContent,"+30");
      const row=faces().closest(".road-day").getBoundingClientRect();
      for(const face of faces().children){
        const bounds=face.getBoundingClientRect();
        equal(bounds.left>=row.left&&bounds.right<=row.right&&bounds.width>0,true);
      }
      more.click();
      const dialog=element(".road-dialog[open]");
      const list=dialog.querySelector(".day-readers");
      equal([...list.querySelectorAll(".day-reader")].map(b=>b.textContent),["Вы",...friends.map(f=>f.name)]);
      equal(list.scrollHeight>list.clientHeight,true);
      const closed=new Promise(resolve=>dialog.addEventListener("close",resolve,{once:true}));
      list.lastChild.click();
      await closed;
      equal(selected,"friend34");
    }finally{
      document.querySelector(".road-dialog[open]")?.close();
      app.onPersonClick=previous;
      const closed=new Promise(resolve=>card.addEventListener("toggle",resolve,{once:true}));
      card.open=false;
      app.setPathPeople([]);
      await closed;
    }
  });

  await run("Путь центрируется при уменьшении и сохраняет прокрутку при увеличении", async () => {
    equal(element("#pathCard").open,false);
    const opened=new Promise(resolve=>element("#pathCard").addEventListener("toggle",resolve,{once:true}));
    element("#pathCard summary").click();
    await opened;
    equal(document.querySelectorAll("#path .road-day").length,window.OgonekBibleSchedule.PLAN_SPB.length);
    const stop=element("#path .my-stop .road-stop");
    equal(document.querySelectorAll('#path .road-stop[tabindex="0"]').length,1);
    stop.dispatchEvent(new KeyboardEvent("keydown",{key:"End",bubbles:true}));
    equal(document.activeElement,element("#path .road-day:last-child .road-stop"));
    stop.click();
    equal(element(".road-dialog").open,true);
    equal(document.querySelectorAll(".road-dialog a.day-ref").length,2);
    element(".road-dialog .page-close").click();
    const pb=element("#pathBox");
    const level=element("#pzLevel");
    try {
      level.click();
      const frame=element("#path .road-frame"), badge=element("#path .road-plan");
      const badgeWidth=badge.getBoundingClientRect().width;
      function checkPlanFrame(){
        equal(getComputedStyle(frame).boxShadow.includes("inset"),true);
        const box=pb.getBoundingClientRect(), bounds=frame.getBoundingClientRect();
        equal(Math.abs(bounds.width-(pb.clientWidth-10))<2,true);
        equal(Math.abs(bounds.left-box.left-pb.clientLeft-5)<2,true);
        equal(Math.abs(badge.getBoundingClientRect().width-badgeWidth)<2,true);
        const row=frame.closest(".plan-stop"), coin=row.querySelector(".road-coin").getBoundingClientRect();
        const pos=parseFloat(row.style.getPropertyValue("--pos"))/100;
        equal(Math.abs(coin.left+coin.width/2-row.getBoundingClientRect().left-row.getBoundingClientRect().width*pos)<2,true);
      }
      checkPlanFrame();
      for(let i=0;i<5;i++){element("#pzOut").click();checkPlanFrame()}
      equal(level.textContent,"50%");
      const svg=element("#path > .day-road"), area=pb.getBoundingClientRect(), drawing=svg.getBoundingClientRect();
      equal(drawing.width<area.width,true);
      equal(Math.abs((drawing.left+drawing.right)/2-(area.left+pb.clientLeft+pb.clientWidth/2))<2,true);
      equal(pb.scrollWidth<=pb.clientWidth+1,true);
      level.click();
      element("#pzIn").click();
      equal(level.textContent,"125%");
      equal(pb.scrollWidth>pb.clientWidth,true);
      pb.scrollLeft=pb.scrollWidth;
      equal(pb.scrollLeft>0,true);
      checkPlanFrame();
    } finally {level.click();element("#pathCard summary").click()}
  });

  function singleBook(){
    window.ogPlanAdd({id:"test-book",name:"Матфей",books:["Мф."],start:app.today(),by:"chapters",amount:1});
  }
  function markBook(){
    const b=element("#xCards .single-bible-card .tbtn");b.click();b.click();
  }
  await run("Главная показывает начало плана слева, сегодняшний отрывок справа и отдельный статус Завета",()=>{
    const refs=()=>[...document.querySelectorAll("#testaments .scroll-ink:not(.scroll-old) .name")].map(x=>x.textContent);
    const before=refs();equal(before.length,2);
    const cards=[...document.querySelectorAll("#testaments .tcard")];
    equal(cards[0].getBoundingClientRect().bottom<=cards[1].getBoundingClientRect().top,true);
    for(const card of cards){
      const [left,right]=[...card.querySelectorAll(".passage-tile")];
      equal(left.getBoundingClientRect().right<=right.getBoundingClientRect().left,true);
      equal(left.textContent,"Начало плана");
      equal(!!right.querySelector("a[href]"),true);
      equal(card.querySelector(".passage-label"),null);
      equal(right.querySelector(".passage-date").textContent,"Сегодня");
      equal(card.querySelectorAll(".passage-arrow").length,1);
      equal(getComputedStyle(right.querySelector(".name")).textDecorationLine,"none");
      equal(card.querySelector(".scroll-status").textContent,"Сегодня");
      equal(card.querySelector(".scroll-status").offsetHeight>=44,true);
    }
    equal(cards[1].querySelector(".passage-book").textContent,"Бытие");
    const original=cards[1].querySelector(".scroll-ref").href;
    mark(2);equal(refs()[0],before[0]);equal(refs()[1]!==before[1],true);
    equal(element("#testaments .tcard:nth-of-type(2) .current .passage-date").textContent,"Завтра");
    const read=element("#testaments .tcard:nth-of-type(2) .is-read");
    equal(read.querySelector(".passage-arrow"),null);
    equal(read.querySelector("a").href,original);
    equal(app.getState().nt.read,[]);equal(app.getState().ot.read,[0]);
    equal(element("#testaments .tcard:nth-of-type(2) .passage-ref .name").textContent,before[1]);
    element("#testaments .tcard:nth-of-type(2) .undolink").click();equal(refs(),before);
  });

  await run("Вчерашняя отметка остаётся слева без отмены, сегодняшнее чтение справа",()=>{
    const s={...app.fresh(),planChosen:true};
    s.nt.read=[0];s.nt.log=[{p:0,d:"2026-09-27"}];
    app.setState(s);
    const page=element("#testaments .scroll-page");
    equal(page.querySelector(".passage-tile:first-child").classList.contains("is-read"),true);
    equal(page.querySelector(".passage-done").textContent,"Прочитано");
    equal(page.querySelector(".reading-undo-btn"),null);
    const checkEarlier=()=>{
      const status=element("#testaments .passage-done");
      equal(getComputedStyle(status).backgroundColor,"rgba(0, 0, 0, 0)");
      equal(getComputedStyle(status.querySelector(".reading-check")).backgroundColor,"rgba(0, 0, 0, 0)");
      const tile=element("#testaments .is-read");
      equal(getComputedStyle(tile.querySelector(".passage-range")).color,getComputedStyle(tile.querySelector(".name")).color);
    };
    checkEarlier();
    const right=page.querySelector(".current").getBoundingClientRect().left;
    equal(page.querySelector(".tbtn").getBoundingClientRect().left,right);
    mark(1);
    equal(getComputedStyle(element("#testaments .passage-done")).backgroundColor!=="rgba(0, 0, 0, 0)",true);
    equal(element("#testaments .tbtn").getBoundingClientRect().left,right);
    element("#testaments .reading-undo-btn").click();
    checkEarlier();
  });
  await run("Последний отрывок переходит влево, завершение и отмена сохраняют две карточки",()=>{
    const id="test-last-tile";
    window.ogPlanAdd({id,name:"Иуды",books:["Иуд."],start:app.today(),by:"chapters",amount:1});
    const page=()=>element('[data-schedule-id="'+id+'"] .scroll-page');
    window.ogPlanMark(id);
    equal(page().querySelectorAll(".passage-tile").length,2);
    equal(page().querySelector(".boundary.end").textContent,"План завершён");
    equal(page().querySelector(".tbtn"),null);
    page().querySelector(".reading-undo-btn").click();
    equal(page().querySelectorAll(".passage-tile").length,2);
    equal(page().querySelector(".tbtn").textContent,"Отметить");
  });
  await run("Подтверждение, следующий отрывок и отмена остаются под своими ссылками",async()=>{
    const page=()=>element("#testaments .tcard:first-of-type .scroll-page");
    const button=()=>page().querySelector(".tbtn");
    const control=()=>page().querySelector(".reading-undo-btn");
    const original=button().textContent;
    const root=document.documentElement,theme=root.dataset.theme;
    root.dataset.theme="light";
    const gold="rgb(246, 203, 132)";
    equal(getComputedStyle(button()).backgroundColor,gold);
    equal(getComputedStyle(button()).color,"rgb(16, 24, 60)");
    const first=button().getBoundingClientRect();
    equal(control(),null);
    button().click();
    equal(button().textContent,"Нажмите ещё раз");
    equal(getComputedStyle(button()).backgroundColor,"rgb(16, 24, 60)");
    await new Promise(resolve=>setTimeout(resolve,4100));
    equal(button().textContent,original);
    equal(getComputedStyle(button()).backgroundColor,gold);
    button().click();equal(app.getState().nt.read,[]);
    button().click();equal(app.getState().nt.read,[0]);
    equal(page().querySelector(".passage-done").textContent,"Прочитано");
    equal(button().classList.contains("nextmark"),true);
    equal(button().getBoundingClientRect().left,first.left);
    equal(button().getBoundingClientRect().height>=44,true);
    equal(control().getAttribute("aria-label").includes("Отменить последнюю отметку:"),true);
    equal(control().tagName,"BUTTON");
    const status=page().querySelector(".passage-done");
    equal(status.firstChild.matches("svg.reading-check"),true);
    status.click();equal(app.getState().nt.read,[0]);
    equal(status.querySelector("svg.reading-check path").getAttribute("d"),"M4 13l5 5L20 6");
    equal(getComputedStyle(status).backgroundColor,"rgb(194, 230, 223)");
    try{
      root.dataset.theme="dark";
      equal(getComputedStyle(button()).backgroundColor,"rgb(245, 184, 94)");
      equal(getComputedStyle(status).backgroundColor,"rgb(70, 217, 146)");
    }finally{
      if(theme===undefined)delete root.dataset.theme;
      else root.dataset.theme=theme;
    }
    equal(control().offsetWidth,44);equal(control().offsetHeight,44);
    equal(control().getBoundingClientRect().right<button().getBoundingClientRect().left,true);
    equal(element("#testaments .tcard:nth-of-type(2)").querySelector(".reading-undo-btn"),null);
    mark(1);equal(app.getState().nt.read,[0,1]);
    equal(element("#testaments .scroll-status.ahead").textContent,"Заранее 1");
    control().click();equal(app.getState().nt.read,[0]);
    equal(element("#testaments .scroll-status").textContent,"По плану");
    control().click();equal(app.getState().nt.read,[]);
    equal(element("#testaments .scroll-status").textContent,"Сегодня");
    equal(control(),null);
    equal(button().getBoundingClientRect().left,first.left);
  });

  await run("Один библейский свиток показывает следующий отрывок и поддерживает отмену",()=>{
    singleBook();
    const card=()=>element("#xCards .single-bible-card");
    const ref=()=>card().querySelector(".scroll-ink:not(.scroll-old) .scroll-ref").href;
    const before=ref();
    equal(card().querySelectorAll(".scroll-page:not(.has-previous) .passage-tile.current").length,1);
    equal(card().querySelector(".reading-book-spread"),null);
    markBook();
    equal(ref()!==before,true);
    equal(card().querySelector(".scroll-page:not(.has-previous) .passage-tile.current"),null);
    equal(card().querySelector(".reading-undo-btn").title,"Отменить последнюю отметку");
    equal(card().querySelector(".reading-book-page").classList.contains("reading-page-turn"),!window.OgonekProgressVisual.reduceReadingMotion());
    const markBounds=card().querySelector(".tbtn").getBoundingClientRect(),undoBounds=card().querySelector(".reading-undo-btn").getBoundingClientRect();
    equal(undoBounds.bottom<=markBounds.top,true);
    equal(Math.round(undoBounds.width),44);
    equal(Math.round(undoBounds.height),44);
    card().querySelector(".undolink").click();
    equal(ref(),before);
    equal(card().querySelector(".reading-book-page").classList.contains("reading-page-reverse"),!window.OgonekProgressVisual.reduceReadingMotion());
  });

  await run("Статус каждого Завета открывает общее расписание и возвращает к чтению",()=>{
    for(const index of [0,1]){
      const button=document.querySelectorAll("#testaments .scroll-status")[index];
      equal(button.getAttribute("aria-expanded"),"false");
      button.click();
      equal(!!element("#testaments .paired-track-map"),true);
      const back=element("#testaments .xmapbtn");
      equal(back.getAttribute("aria-expanded"),"true");
      equal(back.textContent,"К чтению");
      equal(back.getAttribute("aria-label").startsWith("Вернуться к чтению"),true);
      equal(Math.abs(back.getBoundingClientRect().right-back.parentElement.getBoundingClientRect().right)<1,true);
      window.ogRefresh();element("#testaments .xmapbtn").click();
      equal(document.activeElement===document.querySelectorAll("#testaments .scroll-status")[index],true);
      equal(document.querySelector("#testaments .vbtn"),null);
    }
  });

  await run("Касание статуса и возврата не переносит рамку фокуса",()=>{
    const toggle=()=>element("#testaments .xmapbtn");
    for(const text of ["К чтению","Сегодня"]){
      toggle().dispatchEvent(new PointerEvent("pointerdown",{pointerType:"touch"}));
      toggle().click();
      equal(toggle().textContent,text);
      equal(getComputedStyle(toggle()).outlineStyle,"none");
      equal(getComputedStyle(toggle()).borderWidth,"0px");
    }
  });

  await run("Выбор темы меняет главную и сохраняется на устройстве",()=>{
    const button=element("#guestTheme");
    const before=getComputedStyle(element("#testaments .current")).backgroundColor;
    button.click();
    equal(localStorage.getItem("vslove-theme"),document.documentElement.dataset.theme);
    equal(getComputedStyle(element("#testaments .current")).backgroundColor!==before,true);
    button.click();
    equal(getComputedStyle(element("#testaments .current")).backgroundColor,before);
  });

  await run("Компактная главная сохраняет размер книги и доступные кнопки", () => {
    const hero=element("#homeStreak"),appBox=element(".app");
    const flame=element("#heroFlame"),streak=element("#streak");
    const head=element(".top").getBoundingClientRect();
    const column=appBox.getBoundingClientRect(),title=element(".brand h1").getBoundingClientRect();
    const number=streak.getBoundingClientRect(),words=element("#streakWord").getBoundingClientRect();
    equal(Math.abs(head.left-column.left)<1&&Math.abs(head.right-column.right)<1,true);
    equal(Math.abs(head.top)<1,true);
    equal(getComputedStyle(element(".top"),"::after").backgroundImage.includes("linear-gradient"),true);
    equal(flame.clientHeight>=80&&flame.clientWidth<=60,true);
    equal(flame.getBoundingClientRect().right<=title.left,true);
    equal(number.top>=title.bottom&&Math.abs(number.left-title.left)<1,true);
    equal(words.left>=number.right+9&&words.right<=element("#gemChip").getBoundingClientRect().left,true);
    equal(Math.round(words.height/parseFloat(getComputedStyle(element("#streakWord")).lineHeight)),2);
    for(const balance of element("#gemChip").querySelectorAll(".balance")){
      const count=balance.lastElementChild.getBoundingClientRect(),icon=balance.firstElementChild.getBoundingClientRect();
      equal(count.left>=icon.right||count.top>=icon.bottom,true);
    }
    equal(hero.offsetHeight>=44,true);
    equal(getComputedStyle(document.documentElement).backgroundColor,getComputedStyle(element(".top")).backgroundColor);
    hero.click();
    equal(element("#seriesHelp").open,true);
    element("#seriesHelp").close();
    equal(document.querySelector("#paceChart"),null);
    const page=element("#testaments .scroll-page");
    equal(page.querySelector(".passage-tile").offsetHeight>=70,true);

    equal(parseFloat(getComputedStyle(page.querySelector(".tbtn")).minHeight)>=44,true);
    if(innerWidth<=480){
      equal(getComputedStyle(appBox).rowGap,"10px");
      equal(getComputedStyle(hero).paddingTop,"0px");
      equal(getComputedStyle(element("#heroSub")).display,"none");
      equal(getComputedStyle(element("#testaments")).rowGap,"9px");
    }
  });

  await run("Жизнеизучения и книги служения показывают две карточки, страницы и ссылку на чтение",()=>{
    for(const [ms,kind] of [[160,"life-study"],[559,"ministry"]]){
      const id="test-book-"+ms;
      window.ogPlanAdd({id,name:"Чтение "+ms,ms,start:app.today(),by:"pages",ppd:4});
      const card=()=>element('[data-schedule-id="'+id+'"]');
      const [left,right]=card().querySelectorAll(".passage-tile");
      equal(left.getBoundingClientRect().right<=right.getBoundingClientRect().left,true);
      equal(card().querySelector(".reading-book-page").dataset.bookKind,kind);
      equal(card().querySelector(".reading-book-spread,.mspage-strip"),null);
      equal(card().querySelectorAll(".page-picker").length,1);
      equal(card().querySelector(".page-picker").textContent,ms===160?"Сообщение 1":"Глава 1");
      equal(right.querySelector(".ministry-entry").firstElementChild.matches(".ministry-link"),true);
      equal(card().querySelector(".page-count"),null);
      equal(left.textContent,"Начало плана");
      equal(right.querySelector(".ministry-link").href.includes("part=2"),true);
      equal(card().scrollWidth<=card().clientWidth+1,true);
      window.ogPlanMark(id);
      equal(card().querySelector(".passage-preview .page-count"),null);
      equal(card().querySelector(".passage-done").textContent,"Прочитано");
      equal(!!card().querySelector(".passage-done .reading-check"),true);
      equal(card().querySelector(".passage-preview .page-picker").getAttribute("aria-label").includes("4 из 4"),false);
      equal(card().querySelector(".current .passage-date").textContent,"Завтра");
      equal(card().querySelectorAll(".page-picker").length,2);
      equal(card().querySelectorAll(".passage-date").length,2);
      equal(card().querySelector(".current .ministry-link").href.includes("part=6"),true);
      const undo=card().querySelector(".reading-undo-btn"),mark=card().querySelector(".tbtn");
      equal(undo.offsetWidth,44);equal(undo.offsetHeight,44);
      equal(undo.getBoundingClientRect().right<mark.getBoundingClientRect().left,true);
      undo.click();
      equal(card().querySelector(".passage-done"),null);
      card().querySelector(".xmapbtn").click();
      equal(!!card().querySelector(".xmap"),true);
    }
  });

  await run("Длинный номер сообщения сокращается в узкой карточке, стрелка остаётся справа",()=>{
    const id="test-ministry-width";
    window.ogPlanAdd({id,name:"Жизнеизучение Бытия",ms:160,from:101,start:app.today(),by:"pages",ppd:3});
    const card=element('[data-schedule-id="'+id+'"] .current .ministry-entry');
    const picker=card.querySelector(".page-picker"),arrow=picker.querySelector("i");
    const pages=card.querySelector(".ministry-link .name");
    card.style.width="160px";
    equal(getComputedStyle(picker.firstElementChild).display,"none");
    equal(picker.dataset.short,"Сообщ. 101");
    equal(picker.getAttribute("aria-label").startsWith("Сообщение 101."),true);
    equal(picker.offsetHeight>=44&&picker.scrollWidth<=picker.clientWidth,true);
    equal(picker.getBoundingClientRect().right-arrow.getBoundingClientRect().right<=6,true);
    equal(parseFloat(getComputedStyle(pages).fontSize)<parseFloat(getComputedStyle(picker).fontSize),true);
    picker.click();
    equal(element(".page-dialog[open] h3").textContent,"Сообщение 101");
    element(".page-dialog[open] .page-close").click();
    card.style.width="260px";card.style.flexShrink="0";
    equal(getComputedStyle(picker.firstElementChild).display!=="none",true);
    equal(picker.getBoundingClientRect().right-arrow.getBoundingClientRect().right<=6,true);
  });

  await run("Страницы сохраняются по заданию, отмена не меняет отметки, все страницы завершают задание",()=>{
    const id="test-cell-ls",root='[data-schedule-id="'+id+'"]';
    window.ogPlanAdd({id,name:"Жизнеизучение Бытия",ms:160,start:app.today(),by:"pages",ppd:3});
    const pick=()=>element(root+' .page-picker[data-part="0"]').click();
    const cell=n=>element('.page-dialog[open] [aria-label="Страница '+n+'"]');
    const apply=()=>element(".page-dialog[open] .page-apply").click();
    const track=()=>app.getState().plans[id].nt;
    pick();cell(2).click();equal(element(".page-dialog[open] .page-count").textContent,"1 из 3");
    element(".page-dialog[open] .page-close").click();
    equal(track().pg?.[0],undefined);
    pick();equal(cell(2).getAttribute("aria-pressed"),"false");
    cell(2).click();cell(4).click();apply();
    equal(track().read,[]);equal(track().pg[0],[2,4]);
    equal(JSON.parse(localStorage.getItem("ogonek-rv-year1")).plans[id].nt.pg[0],[2,4]);
    equal(element(root+" .page-count").textContent,"2 из 3");
    equal(element(root+" .ministry-link").href.includes("part=3"),true);
    equal(document.querySelector(root+" .passage-preview .page-count"),null);
    pick();equal(cell(4).getAttribute("aria-pressed"),"true");cell(3).click();apply();
    equal(track().read,[0]);equal(track().pg[0],undefined);
    equal(document.querySelector(root+" .page-count"),null);
    equal(element(root+" .passage-done").textContent,"Прочитано");
    pick();equal(element(".page-dialog[open] .page-count").textContent.trim(),"Прочитано");
    cell(3).click();apply();
    equal(track().read,[]);equal(track().pg[0],[2,4]);
    equal(element(root+" .page-count").textContent,"2 из 3");
    element(root+" .xmapbtn").click();element(root+" .xmc").click();
    equal(document.querySelectorAll(root+" .xmpgc.on").length,2);
    equal(element(root+" .xmread").href.includes("part=3"),true);
    equal(element(root+" .xmdet .page-count").textContent,"2 из 8");
    equal(element(root+" .xmpgc").getAttribute("aria-pressed"),"true");
  });

  await run("Задания на одну и две страницы оставляют только отметку о прочтении",()=>{
    for(const ppd of [1,2]){
      const id="test-ministry-count-"+ppd,root='[data-schedule-id="'+id+'"]';
      window.ogPlanAdd({id,name:"Жизнеизучение Бытия",ms:160,start:app.today(),by:"pages",ppd});
      window.ogPlanMark(id);
      equal(document.querySelector(root+" .page-count"),null);
      equal(element(root+" .passage-done").textContent,"Прочитано");
      equal(element(root+" .passage-preview .page-picker").dataset.part,"0");
    }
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

  await run("Значки расписаний зависят от вида книги и не меняются из-за старых эмблем",()=>{
    const checkIcon=(node,key)=>{
      const expected=document.createElement("span");
      expected.innerHTML=window.OgonekIcons.iconSvg(key);
      equal(node.querySelector("svg").isEqualNode(expected.firstElementChild),true);
    };
    checkIcon(element("#testaments .reading-schedule-icon"),"bible");
    const plans=[
      ["Притчи",{books:["Притч."],emb:"lamp"},"bible"],
      ["Матфей",{books:["Мф."],emb:"autoBible7"},"bible"],
      ["Жизнеизучение Бытия",{ms:160,emb:"scroll"},"life-study"],
      ["Книга служения",{ms:559,emb:"tree"},"ministry"]
    ];
    for(const [name,def,key] of plans){
      const id="test-icon-"+name;
      window.ogPlanAdd({id,name,start:app.today(),by:def.ms?"pages":"chapters",amount:1,ppd:3,...def});
      checkIcon(element('[data-schedule-id="'+id+'"] .reading-schedule-icon'),key);
    }
    window.ogSetPage("plan");
    checkIcon(element("#schedList .k-spb .slrow>.ico"),"bible");
    for(const [name,,key] of plans){
      const row=[...document.querySelectorAll("#schedList .slrow")].find(r=>r.querySelector(".slcompact-title").textContent===name);
      checkIcon(row.querySelector(".ico"),key);
    }
    element("#schedList .sladd-action").click();
    const church=element(".plans .church-option");
    checkIcon(church.querySelector(":scope>.ico"),"bible");
    equal(church.querySelector(".ptxt b").textContent,"Расписание церкви СПб");
    equal(church.querySelector(".wopt-sub").textContent,"Вся Библия за 2 года");
    equal(church.textContent.includes("общий темп"),false);
    equal([...church.querySelectorAll(".wopt-tag")].map(x=>x.textContent),["Совместное","Общие даты"]);
    equal(church.querySelectorAll(".wopt-tag svg").length,2);
    equal(church.querySelector(".wopt-tag[title]").title,"Даты общие для всех читающих — выбрать свои нельзя");
    const churchStatus=church.querySelector(".church-status");
    equal(churchStatus.textContent,"Уже читаю");
    equal(!!churchStatus.querySelector("svg"),true);
    equal(church.textContent.includes("✓"),false);
    equal(church.disabled,true);
    const cardTitle=getComputedStyle(church.querySelector(".ptxt b"));
    const cardSub=getComputedStyle(church.querySelector(".wopt-sub"));
    const cardTag=getComputedStyle(church.querySelector(".wopt-tag"));
    const cardStatus=getComputedStyle(churchStatus);
    equal(parseFloat(cardTitle.fontSize)>parseFloat(cardSub.fontSize),true);
    equal(parseFloat(cardSub.fontSize)>parseFloat(cardTag.fontSize),true);
    equal(cardStatus.fontSize,cardTag.fontSize);
    element(".plans .wopt.bib").click();
    element(".plans .pt-nt").click();
    checkIcon(element(".classic-plan-preview"),"bible");
    element(".plans .fclose").click();
    element("#schedList .sladd-action").click();
    equal(element(".plans .wopt.bib").classList.contains("bib"),true);
    equal(!!element(".plans .wopt.lsb"),true);
    equal(!!element(".plans .wopt.msb"),true);
    element(".plans .wopt.lsb").click();
    checkIcon(element(".classic-plan-preview"),"life-study");
    element(".plans .fclose").click();
    element("#schedList .sladd-action").click();
    element(".plans .wopt.msb").click();
    element(".plans .msrowb").click();
    checkIcon(element(".classic-plan-preview"),"ministry");
    element(".plans .fclose").click();
    window.ogSetPage("home");
  });

  function openScheduleMenu(trigger){
    trigger.click();
    equal(trigger.getAttribute("aria-expanded"),"true");
    const menu=element("dialog.schedule-menu[open]");
    equal(menu.querySelectorAll('[aria-selected="true"]').length,1);
    return menu;
  }
  function chooseScheduleOption(trigger,index){
    const option=openScheduleMenu(trigger).querySelectorAll('[role="option"]')[index];
    option.click();
    equal(trigger.getAttribute("aria-expanded"),"false");
    equal(trigger.textContent,option.textContent);
  }

  await run("Меню недель работает вместе со стрелками расписания",()=>{
    window.ogSetPage("plan");
    element("#schedList .slrow").click();
    const week=element("#wkSel");
    chooseScheduleOption(week,2);
    const third=week.textContent;
    element("#wkPrev").click();
    equal(week.textContent!==third,true);
    element("#wkNext").click();
    equal(week.textContent,third);
    chooseScheduleOption(week,0);
    equal(element("#wkPrev").disabled,true);
    window.ogSetPage("home");
  });

  await run("Добавление расписания в обоих режимах — поиск книг, встроенные списки и даты",()=>{
    const change=(node,value,type="change")=>{node.value=value;node.dispatchEvent(new Event(type))};
    const mode=window.VSloveReaderMode;
    const original=mode.isClassic()?"classic":"advanced";
    try{
      for(const name of ["classic","advanced"]){
        mode.apply(name);
        window.ogSetPage("plan");
        equal(element("#schedList .sladd-action span:last-child").textContent,"Добавить расписание");
        element("#schedList .sladd-action").click();
        element(".plans .wopt.bib").click();
        equal(element(".plans .pcnt").textContent,"Выбрано 0 из 66");
        equal(element(".plans .needs-books .plan-preview-body").textContent,"Выберите хотя бы одну книгу");
        equal(element(".plans .btn-main").disabled,true);
        element(".plans summary").click();
        const search=element(".plans input[type=search]");
        change(search,"притч","input");
        element(".plans .pbooks .pbook-c").click();
        change(search,"","input");
        equal(document.querySelectorAll(".plans .pbooks .on").length,1);
        equal(element(".plans .pcnt").textContent,"Выбрано 1 из 66");
        equal(document.querySelector(".plans .needs-books"),null);
        equal(document.querySelectorAll(".plan-pace input[type=radio]").length,3);
        change(element(".plans input[type=number]"),"3","input");
        element('.plan-pace input[value="verses"]').click();
        equal(element(".plans input[type=number]").value,"40");
        element('.plan-pace input[value="chapters"]').click();
        equal(element(".plans input[type=number]").value,"3");
        element('.plan-pace input[value="end"]').click();
        const [start,end]=document.querySelectorAll(".plans input[type=date]");
        change(start,"2026-10-10");
        equal(end.min,"2026-10-11");
        equal(element(".plans .plan-date-text").textContent.includes("окт"),true);
        const row=element(".plans .prow");
        row.style.width="339px";
        const [left,right]=[start,end].map(input=>input.closest(".plan-date").getBoundingClientRect());
        equal(left.right<right.left||left.bottom<right.top,true);
        equal(right.right<=row.getBoundingClientRect().right+1,true);
        row.style.removeProperty("width");
        change(end,start.value);
        equal(element(".plans .btn-main").disabled,true);
        change(end,"2026-11-10");
        equal(element(".plans .btn-main").disabled,false);
        equal(document.querySelector(".plans .pback"),null);
        element(".plans .fclose").click();
        element("#schedList .sladd-action").click();
        element(".plans .wopt.lsb").click();
        equal(document.querySelector(".plans .mstab"),null);
        equal(document.querySelector(".plans select"),null);
        const study=element(".plans .msgrid .schedule-picker");
        const menu=openScheduleMenu(study);
        equal(menu.querySelectorAll('[role="group"]').length,2);
        const selected=element('.schedule-menu [aria-selected="true"]');
        equal(selected.textContent,study.textContent);
        selected.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",bubbles:true}));
        const next=element('.schedule-menu button:enabled[aria-selected="false"]');
        equal(document.activeElement===next,true);
        next.click();
        equal(study.textContent,next.textContent);
        equal(document.activeElement===study,true);
        const chapter=element(".plans .ms-chapter");
        equal(chapter.textContent.startsWith("1. "),true);
        openScheduleMenu(chapter).dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
        equal(document.querySelector(".schedule-menu"),null);
        equal(document.activeElement===chapter,true);
        element(".plans .msby button:nth-child(3)").click();
        equal(document.querySelectorAll(".plans .msdates input[type=date]").length,2);
        element(".plans .fclose").click();
        element("#schedList .sladd-action").click();
        element(".plans .wopt.msb").click();
        equal(document.querySelector(".plans .mstab"),null);
        equal(document.querySelectorAll(".plans .msf-head").length,1);
        equal(element(".plans .msf-head").textContent,"Выберите книгу");
        equal(element(".plans .msf-label").textContent,"Поиск");
        equal(element(".plans .msq").placeholder,"Название или автор");
        equal([...document.querySelectorAll(".plans .msf-label")].map(x=>x.textContent),["Поиск","Автор","Раздел","Размер"]);
        equal(document.querySelector(".plans .msmore"),null);
        equal(document.querySelector(".plans .msfoot"),null);
        equal(element(".plans .msform .psecs:last-of-type").hidden,true);
        equal(document.querySelectorAll(".plans .msrowb").length,30);
        const list=element(".plans .msolist");
        list.scrollTop=list.scrollHeight;
        list.dispatchEvent(new Event("scroll"));
        equal(document.querySelectorAll(".plans .msrowb").length,60);
        const filters=document.querySelectorAll(".plans .msf-row .schedule-picker");
        chooseScheduleOption(filters[0],17);
        equal(document.querySelectorAll(".plans .msrowb").length,2);
        chooseScheduleOption(filters[0],0);
        chooseScheduleOption(filters[1],4);
        equal(document.querySelectorAll(".plans .msrowb").length,11);
        chooseScheduleOption(filters[1],0);
        equal(document.querySelectorAll(".plans .msrowb").length,30);
        change(element(".plans .msq"),"Основные принципы переживания жизни","input");
        element(".plans .msrowb").click();
        const info=element(".plans .msinfo");
        equal(info.querySelector(":scope > span").textContent,"Уитнесс Ли · 18 глав · 66 стр.");
        equal(info.querySelectorAll(":scope > span").length,1);
        const mchapter=element(".plans .ms-chapter");
        equal(mchapter.getAttribute("aria-label").startsWith("Начать с главы"),true);
        chooseScheduleOption(mchapter,2);
        equal(mchapter.textContent,"3. Первое переживание жизни");
        const reopened=openScheduleMenu(mchapter);
        equal(reopened.querySelector('[aria-selected=true]').textContent,mchapter.textContent);
        reopened.click();
        equal(mchapter.getAttribute("aria-expanded"),"false");
        element(".plans button.mschange").click();
        equal(element(".plans .msgrid").hidden,false);
        element(".plans .msrowb").click();
        equal(mchapter.textContent.startsWith("1. "),true);
        element(".plans .fclose").click();
      }
    }finally{
      document.querySelector(".plans .fclose")?.click();
      mode.apply(original);window.ogSetPage("home");
    }
  });

  await run("Оба варианта добавления расписания имеют видимую рамку",()=>{
    window.ogSetPage("plan");
    element("#schedList .sladd-action").click();
    for(const cls of ["bib","lsb","msb"]){
      const style=getComputedStyle(element(".plans .wopt."+cls));
      equal(style.borderTopStyle,"solid");
      equal(parseFloat(style.borderTopWidth)>=1,true);
      equal(style.borderTopColor!=="rgba(0, 0, 0, 0)",true);
    }
    const bib=element(".plans .wopt.bib"),lsb=element(".plans .wopt.lsb"),msb=element(".plans .wopt.msb");
    equal(bib.compareDocumentPosition(lsb)&Node.DOCUMENT_POSITION_FOLLOWING,Node.DOCUMENT_POSITION_FOLLOWING);
    equal(lsb.compareDocumentPosition(msb)&Node.DOCUMENT_POSITION_FOLLOWING,Node.DOCUMENT_POSITION_FOLLOWING);
    equal(getComputedStyle(bib).backgroundColor!==getComputedStyle(msb).backgroundColor,true);
    equal(getComputedStyle(bib).boxShadow!=="none",true);
    element(".plans .fclose").click();
    window.ogSetPage("home");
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
    const id="test-cross-book";window.ogPlanAdd({id,layout:"balanced-v2",name:"Руфь и 1 Царств",books:["Руфь","1 Цар."],start:app.today(),mode:"seq",by:"chapters",amount:5});
    equal(window.ogPlanToday(id).refs,["Руфь 1–4","1 Цар. 1"]);
    equal(window.ogPlanToday(id).urls.map(u=>u.includes("/ruth/")||u.includes("/1sam/")),[true,true]);
    equal(document.querySelectorAll('#xCards [data-schedule-id="test-cross-book"] .scroll-ink .reading-segment-link').length,2);
    window.ogPlanMark(id);equal(app.getState().plans[id].ot.read,[0]);
    equal(window.ogPlanNext(id).refs,["1 Цар. 2–6"]);
    window.ogPlanUndo(id);equal(window.ogPlanToday(id).refs,["Руфь 1–4","1 Цар. 1"]);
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

  await run("Карточка книги на глобусе показывает только название, если читателей нет", async () => {
    const globe=window.OgonekGlobe;
    globe.open({people:[]});
    const context=element(".gstage canvas").getContext("2d"),originalFill=context.fillText,fonts=[];
    context.fillText=function(text,...args){if(/[А-Яа-яЁё]/.test(text))fonts.push(this.font);return originalFill.call(this,text,...args)};
    try{
      // Chrome's virtual clock can advance past a fixed delay before the first canvas frame.
      await new Promise(resolve=>{
        const timeout=setTimeout(resolve,2000);
        requestAnimationFrame(()=>{clearTimeout(timeout);resolve()});
      });
      equal(fonts.length>0,true);
      equal(fonts.every(font=>font.includes("Alegreya")),true);
      equal(getComputedStyle(element(".gmodal .gchip")).fontFamily,getComputedStyle(document.body).fontFamily);
      const canvas=element(".gstage canvas"),rect=canvas.getBoundingClientRect();
      let name="";
      for(let y=.2;y<=.8&&!name;y+=.1)for(let x=.2;x<=.8&&!name;x+=.1){
        const point={pointerId:1,pointerType:"mouse",button:0,clientX:rect.left+rect.width*x,clientY:rect.top+rect.height*y};
        canvas.dispatchEvent(new PointerEvent("pointerdown",point));
        canvas.dispatchEvent(new PointerEvent("pointerup",point));
        const title=document.querySelector(".gcard .gname");
        if(title&&!title.textContent.includes("Выбирают"))name=title.textContent;
      }
      equal(!!name,true);
      equal(/^\d+\.\s/.test(name),false);
      equal(/^(Книга |Евангелие |Деяния апостолов|(?:Первое |Второе |Третье |Четвёртая |Первая |Вторая |Третья )?(?:послание|Послание|книга)|Бытие|Исход|Левит|Числа|Второзаконие|Псалмы|Откровение)/.test(name),true);
      equal(document.querySelector(".gcard .gmuted"),null);
      equal(document.querySelector(".gcard .gppl"),null);
      equal(element(".gcard").children.length,2);
    }finally{globe.close()}
  });

  await run("Сводка над глобусом учитывает читателя двух Заветов один раз и не дублирует числа на вкладках", () => {
    const globe=window.OgonekGlobe, day=app.today();
    const me={id:"me",rel:"me",seen:day,spots:[{b:0,l:true},{b:39,l:true}],note:"Мф. 1:1",nd:day};
    const friend={id:"second",name:"Друг",rel:"friend",seen:day,spots:[{b:1,l:false},{b:40,l:true}]};
    const other={id:"third",name:"Ещё один",rel:"friend",b:2,note:"Быт. 1:1",nd:"2026-09-27"};
    const tab=f=>element('.gchips [data-filter="'+f+'"]');
    const value=()=>element(".gstat-value").textContent;
    globe.open({people:[me],loading:true});
    try{
      equal(element(".gstat").textContent,"Загружаю читателей…");
      globe.setPeople([me,friend,other]);
      equal(element(".gstat").nextElementSibling.className,"gstage");
      equal(element(".gstat").getBoundingClientRect().bottom<=element(".gstage").getBoundingClientRect().top,true);
      equal(value(),"2 из 3");
      equal(tab("fire").textContent.trim(),"Пламенеют");
      for(const [f,n] of [["friends","1 из 2"],["fire","2 из 3"],["verse","1"],["me","2 из 2"],["all","2 из 3"]]){
        tab(f).click();
        equal(tab(f).getAttribute("aria-pressed"),"true");
        equal(/\d/.test(element(".gchips").textContent),false);
        equal(value(),n);
        if(f==="verse")equal(element(".gvtop b").textContent,me.note);
        if(f==="me")equal(element(".gcard .gname").textContent,"Вы");
      }
      globe.setPeople([me,{...other,nd:day}]);
      tab("verse").click();
      equal(value(),"2 из 2");
      tab("verse").click();
      equal(value(),"1 из 2");
      globe.setPeople([]);
      tab("friends").click();
      equal(element(".gstat-label").textContent,"На глобусе пока нет друзей");
      tab("verse").click();
      equal(element(".gstat-label").textContent,"Сегодня стихов пока нет");
    }finally{globe.close()}
  });

  await run("Воодушевление доступно на карточке друга на глобусе и обновляет состояние", () => {
    const globe=window.OgonekGlobe, book=globe.bookIndex("Мф.");
    const friend={id:"regression-friend",name:"Друг",rel:"friend",b:book,lit:"",seen:app.today(),note:"Мф. 1:1",nd:app.today()};
    let selected="", sent=false;
    const friendAction=p=>{
      const b=document.createElement("button");b.className="cheerbtn";b.textContent=sent?"Отправлено":"Воодушевить";b.disabled=sent;
      b.onclick=()=>{selected=p.id;sent=true;globe.setPeople([friend]);};return b;
    };
    globe.open({people:[friend,{...friend,id:"other",rel:"",note:""}],friendAction});
    try{
      const filter=element('.gchip[data-filter="friends"]');
      filter.click();
      equal(filter.getAttribute("aria-pressed"),"true");
      equal(element(".gstat-value").textContent,"0 из 1");
      [...document.querySelectorAll(".gchips .gchip")].find(b=>b.textContent.trim().includes("Стихи")).click();
      const action=element(".gcard .globe-friend-action");
      equal(getComputedStyle(element(".gcard")).borderTopColor,getComputedStyle(element("#quizCard")).borderTopColor);
      equal(action.textContent,"Воодушевить");
      action.click();
      equal(selected,friend.id);
      equal(element(".gcard .globe-friend-action").disabled,true);
      globe.setPeople([{...friend,rel:""}]);
      equal(document.querySelector(".gcard .globe-friend-action"),null);
    }finally{globe.close();}
  });

  await run("Вчерашний огонёк на глобусе погас, а сегодняшний горит", () => {
    const globe = window.OgonekGlobe;
    const now = new Date(), past = new Date(now); past.setDate(past.getDate() - 1);
    const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    const today = iso(now), yesterday = iso(past), book = globe.bookIndex("4 Цар.");
    const user = {id:"regression",name:"Анна",gender:"f",rel:"me",b:book,plan:"Моё расписание",refs:["4 Цар. 25"],streak:1,
      lit:yesterday,seen:yesterday,spots:[{b:book,l:true}]};
    globe.open({people:[user]});
    try {
      [...document.querySelectorAll(".gchips .gchip")].find(b => b.textContent.trim() === "Я").click();
      equal(element(".gstat-label").textContent,"Сегодня пока без отметки");
      equal(element(".gcard .gfl").title, "Сегодня ещё не читала");
      globe.setPeople([{...user,lit:today,seen:today}]);
      equal(element(".gstat-label").textContent,"Сегодня прочитано");
      equal(element(".gcard .gfl").title, "Сегодня уже прочитала");
      globe.setPeople([{...user,gender:undefined,lit:"",seen:yesterday}]);
      equal(element(".gstat-label").textContent,"Сегодня пока без отметки");
      equal(element(".gcard .gfl").title, "Сегодня ещё не прочитано");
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
    equal(app.summary().globeSchedule.name, "Расписание церкви СПб");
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
      equal(element(".gcard .gname").textContent, "Выбирают расписание");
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

  await run("Библейские расписания без огоньков в заголовках, галочка реагирует на чтение и отмену", () => {
    const id="test-compact-flame";
    window.ogPlanAdd({id,name:"Новый Завет",books:["Мф."],start:app.today(),by:"chapters",amount:1});
    const selector="#xCards .single-bible-card .thead .flame";
    const head=element("#xCards .single-bible-card .thead");
    for(const selector of ["#homeStreak",".reading-main-shell","#xCards .single-bible-card"]){
      const style=getComputedStyle(element(selector));
      equal(style.borderTopWidth==="0px"||style.borderTopColor==="rgba(0, 0, 0, 0)",true);
      equal(style.backgroundColor,"rgba(0, 0, 0, 0)");
    }
    equal(getComputedStyle(element("#xCards .single-bible-card .reading-schedule-grid")).borderTopStyle,"none");
    equal(getComputedStyle(element("#xCards .single-bible-card .tcard")).borderTopWidth,"0px");
    equal(getComputedStyle(element(".reading-main-shell")).paddingLeft,"0px");
    equal(head.querySelector(".reading-schedule-title>span:last-child").textContent,"Новый Завет");
    const titleStyle=getComputedStyle(head.querySelector(".reading-schedule-title>span:last-child"));
    const churchStyle=getComputedStyle(element("#testaments .reading-schedule-title>span:last-child"));
    for(const prop of ["fontWeight","fontSize","color"])equal(titleStyle[prop],churchStyle[prop]);
    equal(head.querySelector(".vbtn"),null);
    equal(head.querySelector(".flame"),null);
    equal(document.querySelector("#testaments .thead .flame"),null);
    equal(!!document.querySelector("#heroFlame"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-head"),null);
    const primary=element("#testaments .tcard"),extra=element("#xCards .single-bible-card .tcard");
    equal(primary.getBoundingClientRect().width===extra.getBoundingClientRect().width,true);
    equal(Math.round(element("#testaments").getBoundingClientRect().width),Math.round(element("#xCards .single-bible-card .reading-schedule-grid").getBoundingClientRect().width));
    equal(getComputedStyle(element("#testaments")).borderTopStyle,"none");
    equal(document.querySelectorAll("#testaments>.tcard").length,2);
    equal(element("#testaments .thead .reading-schedule-title").textContent,"Расписание церкви СПб");
    equal(!!document.querySelector("#testaments .thead .reading-schedule-title .reading-schedule-icon svg"),true);
    equal(!!head.querySelector(".reading-schedule-icon svg"),true);
    equal(getComputedStyle(primary).borderTopWidth,"0px");
    equal(getComputedStyle(element("#testaments>.tcard:nth-of-type(2)")).borderTopWidth,"0px");
    equal(getComputedStyle(element("#testaments")).rowGap,getComputedStyle(element("#xCards .single-bible-card .reading-schedule-grid")).rowGap);
    equal(getComputedStyle(element("#testaments")).rowGap,"9px");
    equal(head.querySelector(".xmapbtn").textContent,"Сегодня");
    element("#testaments .xmapbtn").click();
    const map=element("#testaments .paired-track-map");
    equal([...map.querySelectorAll(".cmhead b")].map(b=>b.textContent),["Ветхий Завет","Новый Завет"]);
    const row=map.querySelector(".cmrow:not(.cmhead)");
    const [ot,nt]=[...row.querySelectorAll(".sitem")].map(c=>c.getBoundingClientRect());
    equal(ot.right<=nt.left&&Math.abs((ot.top+ot.bottom)-(nt.top+nt.bottom))<2,true);
    equal(map.scrollWidth<=map.clientWidth+1,true);
    equal(document.querySelector("#testaments .tcard:first-of-type .reading-book-page"),null);
    equal(!!document.querySelector("#xCards .single-bible-card .reading-book-page"),true);
    element("#testaments .xmapbtn").click();
    element("#xCards .single-bible-card .xmapbtn").click();
    equal(!!document.querySelector("#xCards .single-bible-card .single-track-map"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-book-page"),null);
    element("#xCards .single-bible-card .xmapbtn").click();
    equal(document.querySelectorAll("#xCards .single-bible-card .flame").length,0);
    equal(document.querySelector(selector),null);
    equal(document.querySelector("#xCards .xcard .reading-head .xhr"),null);
    equal(document.querySelector("#xCards .single-bible-card .reading-undo-btn"),null);
    window.ogPlanMark(id);
    equal(document.querySelector(selector),null);
    equal(document.querySelector("#heroFlame").classList.contains("off"),true);
    equal(element("#xCards .single-bible-card .reading-undo-btn").title,"Отменить последнюю отметку");
    equal(element("#xCards .single-bible-card .tbtn").disabled,false);
    equal(document.querySelector("#xCards .single-bible-card .reading-book-footer"),null);
    element("#xCards .single-bible-card .reading-book-page .undolink").click();
    equal(document.querySelector(selector),null);
    equal(document.querySelector("#heroFlame").classList.contains("off"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-undo-btn"),null);
  });

  await run("Расписание двух Заветов: статус в строке с названием каждого Завета", () => {
    const verify=(grid,name)=>{
      const heads=[...grid.querySelectorAll(".reading-testament-head")];
      equal(heads.length,1);
      equal(grid.querySelectorAll(".reading-testament-badge,.reading-testament-head .tht").length,0);
      equal([...grid.querySelectorAll(".reading-schedule-title")].map(x=>x.textContent),[name]);
      equal(heads[0].querySelector(".reading-schedule-title").textContent,name);
      equal(grid.querySelectorAll(".scroll-paper .vbtn").length,0);
      equal(grid.querySelectorAll(".xmapbtn").length,2);
      equal([...grid.querySelectorAll(".reading-testament-card")].map(c=>c.getAttribute("aria-label")),["Новый Завет","Ветхий Завет"]);
      for(const row of grid.querySelectorAll(".passage-heading")){
        const title=row.querySelector("h3").getBoundingClientRect();
        const actions=row.querySelector(".xmapbtn").getBoundingClientRect();
        equal(Math.abs((title.top+title.bottom)/2-(actions.top+actions.bottom)/2)<1,true);
        equal(title.right<=actions.left,true);
      }
    };
    verify(element("#testaments"),"Расписание церкви СПб");
    window.ogPlanAdd({id:"test-compact-head",name:"Два Завета",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1});
    verify(element("#xCards .reading-schedule-grid"),"Два Завета");
  });

  await run("Где я: все прошлые и будущие дни доступны прокруткой, позиция сохраняется",()=>{
    window.testDay=45;
    app.setState({...app.fresh(),planChosen:true});
    const toggle=()=>element("#testaments .xmapbtn"),list=()=>element("#testaments .cmlist");
    toggle().click();
    const rows=[...list().querySelectorAll("[data-reading-day]")];
    const count=window.OgonekBibleSchedule.PLAN_SPB.length;
    equal(rows.length,count);
    equal(rows[0].dataset.readingDay,"0");
    equal(rows[rows.length-1].dataset.readingDay,String(count-1));
    equal(rows[0].querySelectorAll(".cmlate").length,2);
    equal(list().querySelectorAll(".cmhead b").length,2);
    equal(list().scrollHeight>list().clientHeight,true);
    equal(list().scrollTop>0,true);
    const header=list().querySelector(".cmhead");
    equal(getComputedStyle(header).position,"sticky");
    equal(getComputedStyle(header).borderRadius,"0px");
    equal(Math.abs(header.getBoundingClientRect().top-list().getBoundingClientRect().top)<1,true);
    const verifyCheck=map=>{
      const check=map.querySelector(".cmrow.now .sitem:last-child .scheck");
      equal(check.offsetWidth>=44&&check.offsetHeight>=44,true);
      equal(map.getBoundingClientRect().right-check.getBoundingClientRect().right>=8,true);
    };
    verifyCheck(list());
    equal(document.querySelector("#testaments .xmall"),null);
    list().scrollTop=0;equal(list().scrollTop,0);
    list().scrollTop=list().scrollHeight;
    const pos=list().scrollTop;equal(pos>0,true);
    window.ogRefresh();
    equal(Math.abs(list().scrollTop-pos)<=1,true);
    toggle().click();
    window.ogPlanAdd({id:"test-full-single-map",name:"Матфей",books:["Мф."],start:"2026-09-28",by:"chapters",amount:1});
    const single=()=>element('[data-schedule-id="test-full-single-map"]');
    single().querySelector(".xmapbtn").click();
    equal(single().querySelectorAll("[data-reading-day]").length,28);
    verifyCheck(single().querySelector(".cmlist"));
    equal(single().querySelector(".cmlist").scrollHeight>single().querySelector(".cmlist").clientHeight,true);
    single().querySelector(".xmapbtn").click();
  });

  await run("Где я: все главы жизнеизучения видны сразу и прокручиваются",()=>{
    const id="test-full-ministry-map";
    window.ogPlanAdd({id,name:"Жизнеизучение Бытия",ms:160,start:"2026-09-01",by:"pages",amount:1});
    const card=()=>element('[data-schedule-id="'+id+'"]');
    equal(card().querySelector(".xjump"),null);
    const lateButton=card().querySelector(".xmapbtn");
    const lateColor=getComputedStyle(lateButton).color;
    const lateCount=lateButton.textContent.match(/\d+/)[0];
    card().querySelector(".xmapbtn").click();
    equal(getComputedStyle(card().querySelector(".xmlate")).color,lateColor);
    equal(card().querySelector(".xmlate").textContent.match(/\d+/)[0],lateCount);
    const scroll=()=>card().querySelector(".xm-scroll");
    equal(!!scroll(),true);
    const cells=[...scroll().querySelectorAll(".xmc")];
    equal(cells.length>50,true);
    equal(cells[0].textContent,"1");
    equal(cells[0].offsetHeight>=44&&cells[0].offsetWidth>=44,true);
    equal(cells[0].getAttribute("aria-label").startsWith("Сообщение 1 "),true);
    equal(card().querySelector(".xmsum b").textContent,"Сообщения");
    equal(cells.some(cell=>cell.classList.contains("late")),true);
    equal(cells.some(cell=>!cell.classList.contains("late")&&!cell.classList.contains("now")),true);
    equal(card().querySelector(".xmgrid.short"),null);
    equal([...card().querySelectorAll(".xmall")].some(btn=>btn.textContent.startsWith("Показать все")),false);
    cells[0].click();
    equal(!!card().querySelector(".xmdet"),true);
    equal(!!card().querySelector('.xmpgc.late[aria-pressed=false]'),true);
    const root=document.documentElement, theme=root.getAttribute("data-theme");
    try{
      for(const mode of ["light","dark"]){
        root.dataset.theme=mode;
        const message=getComputedStyle(card().querySelector(".xmc.late"));
        const page=getComputedStyle(card().querySelector(".xmpgc.late"));
        equal(page.color,message.color);
        equal(page.backgroundColor,message.backgroundColor);
        equal(page.color,getComputedStyle(card().querySelector(".xmlate")).color);
        equal(page.color,mode==="light"?"rgb(167, 67, 32)":"rgb(255, 180, 161)");
      }
    }finally{if(theme===null)root.removeAttribute("data-theme");else root.dataset.theme=theme}
    equal(card().querySelector(".xmc").getAttribute("aria-expanded"),"true");
    const defer=card().querySelector(".xmjump");defer.click();defer.click();
    equal(!!card().querySelector(".xmc.held"),true);
    card().querySelector(".xmall").click();
    equal(card().querySelector(".xmc.held"),null);
    card().querySelector(".xmapbtn").click();
  });

  await run("Единый стиль: лишние рамки скрыты, состояние и фокус видны в обеих темах", () => {
    const root=document.documentElement, previous=root.getAttribute("data-theme");
    const invisible=node=>{
      const style=getComputedStyle(node);
      return style.borderTopWidth==="0px"||style.borderTopColor==="rgba(0, 0, 0, 0)";
    };
    const fixture=document.createElement("div");
    fixture.innerHTML='<div class="rs-metric"></div><div class="grp"></div><button class="qopt">Ответ</button><button class="qopt right">Верно</button><button class="qopt wrong">Неверно</button><input class="knowledge-answer-input knowledge-answer-wrong"><button class="reader-mode-choice" aria-pressed="true">Выбран</button>';
    document.body.append(fixture);
    try {
      for(const theme of ["light","dark"]){
        root.setAttribute("data-theme",theme);
        window.ogSetPage("home");
        equal(invisible(element("#testaments")),true);
        for(const section of [element("#quizCard"),element("#pathCard")]){
          equal(invisible(section),false);
          equal(section.open,false);
          equal(section.querySelector("summary").offsetHeight>=44,true);
          equal(getComputedStyle(section).borderTopLeftRadius,"18px");
        }
        equal(getComputedStyle(element("#pathCard .pathbox")).overflowY,"auto");
        equal(getComputedStyle(element("#testaments")).borderTopLeftRadius,"16px");
        equal(invisible(fixture.querySelector(".rs-metric")),true);
        equal(invisible(fixture.querySelector(".grp")),true);
        equal(invisible(fixture.querySelector(".qopt")),true);
        equal(getComputedStyle(fixture.querySelector(".qopt")).borderTopLeftRadius,"12px");
        equal(invisible(fixture.querySelector(".qopt.right")),false);
        equal(invisible(fixture.querySelector(".qopt.wrong")),false);
        equal(invisible(fixture.querySelector("input")),false);
        equal(invisible(fixture.querySelector(".reader-mode-choice")),false);
        const selected=getComputedStyle(element(".botnav .bn.on"),"::after");
        equal(selected.backgroundColor,theme==="light"?"rgb(188, 223, 253)":"rgb(38, 76, 117)");
        equal(selected.boxShadow!=="none",true);
        window.ogSetPage("plan");
        equal(invisible(element("#schedule")),true);
        for(const card of [element("#scheduleDraftCard"),element("#calendarCard")]){
          equal(invisible(card),false);
          equal(card.open,false);
          card.querySelector("summary").click();
          equal(card.open,true);
          card.querySelector("summary").click();
        }
        equal(invisible(element("#schedList .slcompact")),false);
        equal(invisible(element("#schedList .sladd-action")),true);
        window.ogSetPage("awards");
        equal(invisible(element("#libraryInline .bcase")),false);
        equal(invisible(element("#libraryInline .library-verses")),true);
      }
    }finally{
      fixture.remove();
      if(previous===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",previous);
      window.ogSetPage("home");
    }
  });

  await run("Новое расписание двух Заветов имеет единый контейнер без видимой рамки", () => {
    window.ogPlanAdd({id:"test-shared-frame",name:"Два Завета",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1});
    const grid=element("#xCards .reading-schedule-grid");
    equal(grid.querySelectorAll(".tcard").length,2);
    equal(grid.querySelector(".reading-schedule-title").textContent,"Два Завета");
    equal(!!grid.querySelector(".reading-schedule-title .reading-schedule-icon svg"),true);
    equal(getComputedStyle(grid).borderTopWidth,"0px");
    equal([...grid.querySelectorAll(".tcard")].every(c=>getComputedStyle(c).borderTopWidth==="0px"),true);
    equal(Math.round(grid.getBoundingClientRect().width),Math.round(element("#testaments").getBoundingClientRect().width));
    const statuses=()=>[...document.querySelectorAll("#xCards .scroll-status")].map(s=>s.textContent);
    equal(statuses(),["Сегодня","Сегодня"]);
    window.ogPlanMark("test-shared-frame");
    equal(statuses(),["По плану","По плану"]);
    equal(document.querySelectorAll("#xCards .scroll-status .reading-check").length,0);
    equal(document.querySelector("#xCards .scroll-tick"),null);
    window.ogPlanUndo("test-shared-frame");
    equal(statuses(),["Сегодня","Сегодня"]);
  });

  await run("Свиток показывает дату непрочитанного отрывка при отставании",()=>{
    const id="test-passage-status";
    window.ogPlanAdd({id,name:"Матфей",books:["Мф."],start:"2026-09-26",by:"chapters",amount:1});
    const status=()=>element("#xCards .scroll-status").textContent;
    equal(status(),"Догнать 2");
    const dot=getComputedStyle(element("#xCards .scroll-status"),"::before");
    equal(dot.borderRadius,"50%");
    equal(dot.width,dot.height);
    equal(dot.animationName,"none");
    const button=()=>element("#xCards .scroll-mark-actions .tbtn");
    const due=()=>button().classList.contains("reading-due");
    equal(due(),true);
    equal(getComputedStyle(button()).animationName,"none");
    equal(getComputedStyle(button(),"::before").animationName,"none");
    equal(element("#xCards .scroll-ref .passage-date").textContent.includes("26"),true);
    window.ogPlanMark(id);equal(status(),"Догнать 1");equal(due(),true);
    for(const text of ["Сегодня","По плану","Заранее 1"]){
      window.ogPlanMarkNext(id);equal(status(),text);
      equal(due(),text==="Сегодня");
    }
    window.ogPlanUndo(id);equal(status(),"По плану");
    window.ogPlanUndo(id);equal(status(),"Сегодня");equal(due(),true);
  });

  await run("Пламя зависит только от главного расписания, один или два Завета", () => {
    const single="test-main-flame-one",dual="test-main-flame-two";
    window.ogPlanAdd({id:single,name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1});
    window.ogPlanAdd({id:dual,name:"Вся Библия",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1});
    const flame=()=>{const f=element("#heroFlame");return f.classList.contains("off")?"off":f.classList.contains("half")?"half":"full"};
    const hero=element("#heroFlame"),outer=hero.querySelector(".f1");
    const core=()=>getComputedStyle(element("#heroFlame .f2")).fill;
    const select=name=>{window.ogSetPage("plan");chooseMain(name);window.ogSetPage("home")};
    const extraMark=(id,index)=>{const b=element('[data-schedule-id="'+id+'"] .tcard:nth-of-type('+index+') .tbtn');b.click();b.click()};
    equal(flame(),"off");
    equal(getComputedStyle(hero).filter,"none");
    equal(hero.getAnimations({subtree:true}).length,0);
    const root=document.documentElement,theme=root.dataset.theme;
    try{
      root.dataset.theme="light";
      equal([getComputedStyle(outer).fill,core()],["rgb(175, 200, 220)","rgb(196, 220, 237)"]);
      root.dataset.theme="dark";
      equal([getComputedStyle(outer).fill,core()],["rgb(51, 62, 98)","rgb(36, 47, 83)"]);
    }finally{
      if(theme===undefined)delete root.dataset.theme;
      else root.dataset.theme=theme;
    }
    window.ogPlanMark(single);
    equal(flame(),"off");
    equal(app.summary().heroFlameDay,app.today());
    mark(1);
    equal(flame(),"half");
    if(!hero.hasAttribute("data-reading-ignite-from"))equal(getComputedStyle(hero.querySelector(".f2")).filter.includes("drop-shadow"),true);
    if(window.OgonekProgressVisual.reduceMotion())equal(core(),"rgb(255, 213, 107)");
    mark(2);
    equal(flame(),"full");
    select("Притчи");equal(flame(),"full");
    window.ogPlanUndo(single);equal(flame(),"off");
    select("Вся Библия");equal(flame(),"off");
    extraMark(dual,1);equal(flame(),"half");
    equal(app.summary().heroFlameDay,app.today());
    window.ogPlanMark(single);equal(flame(),"half");
    extraMark(dual,2);equal(flame(),"full");
    element('[data-schedule-id="'+dual+'"] .tcard:nth-of-type(2) .undolink').click();
    equal(flame(),"half");
    window.ogPlanUndo(dual);equal(flame(),"off");
    select("Притчи");equal(flame(),"full");
    select("Расписание церкви СПб");equal(flame(),"full");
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
    const yesterday="2026-09-28",today=app.today();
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
    equal(flame(),1);equal(element("#heroSub").textContent.includes("Ветхий Завет"),true);
    app.setState({...initial,ot:{read:[0,1],log:[...normal.log,{p:1,d:today}]}});
    equal(flame(),2);
    app.setState({...initial,nt:ahead,ot:ahead});
    equal(flame(),2);equal(app.summary().heroFlameDay,app.today());
    equal(cheer.canCheer(unread),true);
    equal(app.getState().nt.log,ahead.log);
    window.testDay=30;app.setState({...initial,nt:ahead,ot:ahead});
    equal(flame(),0);equal(cheer.canCheer(unread),false);
    window.testDay=29;
    const gap={read:[0,2],log:[{p:0,d:yesterday},{p:2,d:yesterday}]};
    app.setState({...initial,nt:gap,ot:ahead});
    equal(flame(),1);equal(element("#heroSub").textContent.includes("Новый Завет"),true);
    app.setState({...initial,nt:{read:[0],log:[{p:0,d:today}]},ot:normal});
    equal(flame(),1);
    // Single-testament personal schedule uses the same rule.
    window.testDay=28;app.setState({...app.fresh(),planChosen:true});
    const id="test-ahead-flame-personal";
    window.ogPlanAdd({id,name:"Чтение заранее",books:["Ин."],start:app.today(),by:"chapters",amount:1});
    window.ogSetPage("plan");chooseMain("Чтение заранее");window.ogSetPage("home");
    const st=app.getState();st.plans[id].nt=ahead;
    window.testDay=29;app.setState(st);equal(flame(),2);
    window.testDay=30;app.setState(st);equal(flame(),0);
  });

  await run("Порядок, скрытие и удаление личных расписаний",()=>{
    for(const id of ["one","two"])window.ogPlanAdd({id,name:id,books:["Притч."],start:app.today(),by:"chapters",amount:1});
    window.ogSetPage("plan");
    const order=()=>[...document.querySelectorAll("#schedList .slcompact-title")].map(b=>b.firstChild.textContent);
    element(".plan-sort").click();
    equal(document.activeElement.className,"schedule-dialog-heading");
    equal(document.querySelectorAll(".order-item .move-up,.order-item .move-down").length,0);
    const grip=element(".order-item:nth-child(2) .order-grip");
    equal(grip.parentElement.lastElementChild===grip,true);
    equal(getComputedStyle(grip).backgroundColor,"rgba(0, 0, 0, 0)");
    equal(getComputedStyle(grip).borderTopWidth,"0px");
    grip.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}));
    element(".schedule-dialog[open] .btn-main").click();
    equal(order(),["one","Расписание церкви СПб","two"]);
    window.ogSetPage("home");
    equal([...document.querySelectorAll(".reading-main-shell,.xcard")].map(e=>e.dataset.scheduleId),["one","spb","two"]);
    window.ogSetPage("plan");element("#schedList .slrow").click();
    const openActions=()=>element("#schedList .slwrap.open .plan-more").click();
    openActions();element(".plan-actions-dialog[open] .plan-visibility").click();
    equal(document.querySelector('[data-schedule-id="one"]'),null);
    equal(element("#schedList .slcompact.is-hidden-home .plan-hidden-label").textContent,"Скрыто с главной");
    equal(!!element("#schedList .slcompact.is-hidden-home .plan-hidden-label svg"),true);
    openActions();equal(element(".plan-actions-dialog[open] .plan-visibility .plan-action-label").textContent,"Показать на главной");
    element(".plan-actions-dialog[open] .plan-visibility").click();
    equal(!!document.querySelector('[data-schedule-id="one"]'),true);
    openActions();element(".plan-actions-dialog[open] .plan-remove").click();element(".schedule-dialog[open] .btn").click();
    equal(app.getState().extra.one,true);
    openActions();element(".plan-actions-dialog[open] .plan-remove").click();element("dialog[open] .btn-main").click();
    equal(!!app.getState().plans.one,false);equal(!!app.getState().myScheds.one,false);
    equal(!!app.getState().extra.two,true);
  });

  await run("Свайп расписания влево открывает удаление с подтверждением",()=>{
    window.ogPlanAdd({id:"swipe-one",name:"Для свайпа",books:["Притч."],start:app.today(),by:"chapters",amount:1});
    window.ogSetPage("plan");
    const wrap=()=>[...document.querySelectorAll("#schedList .slwrap")].find(w=>w.querySelector(".slcompact-title")?.textContent==="Для свайпа");
    equal(!!wrap().querySelector(".sl-delete-btn"),true);
    const swipe=()=>{
      const row=wrap().querySelector(".slrow");
      const fire=(type,x)=>row.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:20,pointerId:11,pointerType:"touch",isPrimary:true,button:0}));
      fire("pointerdown",300);fire("pointermove",260);fire("pointermove",220);fire("pointerup",220);
    };
    swipe();
    equal(wrap().classList.contains("swipe-open"),true);
    equal(getComputedStyle(wrap().querySelector(".sl-delete-btn")).visibility,"visible");
    wrap().querySelector(".slrow").click();
    equal(wrap().classList.contains("swipe-open"),false);
    equal(wrap().classList.contains("open"),false);
    swipe();
    wrap().querySelector(".sl-delete-btn").click();
    equal(!!document.querySelector(".schedule-delete[open]"),true);
    equal(document.querySelector(".schedule-delete[open]").textContent.includes("Для свайпа"),true);
    document.querySelector(".schedule-delete[open] .btn").click();
    equal(!!app.getState().extra["swipe-one"],true);
    swipe();
    wrap().querySelector(".sl-delete-btn").click();
    element("dialog[open] .btn-main").click();
    equal(!!app.getState().plans["swipe-one"],false);
  });

  await run("В общем расписании церкви поясняется, что его нельзя изменить",()=>{
    window.ogSetPage("plan");
    const row=[...document.querySelectorAll("#schedList .slrow")].find(b=>b.querySelector(".slcompact-title")?.textContent==="Расписание церкви СПб");
    row.click();
    element("#schedList .slwrap.open .plan-more").click();
    const note=element(".plan-actions-dialog[open] .plan-actions-note");
    equal(note.textContent.includes("общее расписание"),true);
    equal(note.textContent.includes("изменить или переименовать его нельзя"),true);
    equal(note.textContent.includes("где сейчас читает церковь"),true);
    equal(!!document.querySelector(".plan-actions-dialog[open] .plan-edit"),false);
    equal(!!document.querySelector(".plan-actions-dialog[open] .plan-rename"),false);
    element(".plan-actions-dialog[open] .plan-actions-cancel").click();
  });

  await run("Свободная книга без дат и отставания, произвольная отметка",()=>{
    window.ogPlanAdd({id:"free-test",name:"Книга",custom:true,ms:160,by:"free",start:"2020-01-01"});
    const root='#xCards [data-schedule-id="free-test"] ';
    equal(element(root+".scroll-status").textContent,"Свободно");
    equal(element(root+".passage-date").textContent,"");
    element(root+".scroll-status").click();
    equal(document.querySelector(root+".late"),null);
    element(root+".xmc:nth-child(3)").click();
    element(root+".xmpgc").click();
    equal(!!app.getState().plans["free-test"].nt.pg?.[2]?.length||app.getState().plans["free-test"].nt.read.includes(2),true);
    equal(app.getState().plans["free-test"].nt.read.includes(0),false);
  });

  await run("Название книги и темп можно менять отдельно от материала чтения",()=>{
    const book=window.MSB.toc[160];
    const def={id:"free-convert",name:book.t,custom:true,ms:160,from:2,by:"pages",ppd:1,start:app.today()};
    window.ogPlanAdd(def);
    window.ogPlanMark(def.id);
    const progress=structuredClone(app.getState().plans[def.id].nt);
    window.ogSetPage("plan");
    const row=[...document.querySelectorAll("#schedList .slrow")].find(b=>b.querySelector(".slcompact-title").textContent===def.name);
    row.click();
    equal(element("#schedList .open .slrow").nextElementSibling.className,"plan-overview");
    equal(element("#schedList .open .plan-overview-title").textContent,"Обзор");
    equal(!!element("#schedList .open .plan-overview .sring-num"),true);
    equal(document.querySelector("#schedList .open .plan-overview .sring .ico"),null);
    equal(document.querySelector("#schedList .open .schip"),null);
    equal(element("#schedList .open .plan-more").textContent,"");
    equal(!!element("#schedList .open .plan-more .ui-ico"),true);
    equal(element("#schedList .open .plan-more .ui-ico svg").querySelectorAll("circle").length,3);
    equal(!!element("#schedList .open .plan-accent"),true);
    element("#schedList .open .plan-more").click();
    equal(element(".plan-actions-dialog[open] .plan-actions-title small").textContent,"Действия с расписанием");
    equal(element(".plan-actions-dialog[open] .plan-actions-list").children.length,3);
    element(".plan-actions-dialog[open] .plan-rename").click();
    const name=element(".schedule-rename[open] input");
    const save=element(".schedule-rename[open] .btn-main");
    equal(name.value,book.t);
    name.value="   ";name.dispatchEvent(new Event("input"));
    equal(save.disabled,true);
    name.value="  Моё Жизнеизучение  ";name.dispatchEvent(new Event("input"));
    name.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter"}));
    equal(element("#schedList .open .slcompact-title").textContent,"Моё Жизнеизучение");
    equal(app.getState().myScheds[def.id].name,"Моё Жизнеизучение");
    equal(app.getState().plans[def.id].nt,progress);
    element("#schedList .open .plan-more").click();
    element(".plan-actions-dialog[open] .plan-edit").click();
    equal(document.querySelector(".msform .mstabs, .msform .msgrid, .msform .ms-chapter"),null);
    equal(element(".msform .plan-reading-material b").textContent,book.t);
    equal(element(".msform .plan-reading-material .hint").textContent,"С сообщения 2");
    equal(element(".msform .plan-preview-title").textContent,"Предпросмотр расписания");
    equal(element(".msprev .msweek").childElementCount>0,true);
    equal(element(".msprev").textContent.includes("стр."),true);
    element(".msby button:last-child").click();
    equal(element(".mswd").hidden,true);
    element(".msform .btn-main").click();
    const saved=app.getState().plans[def.id];
    equal(saved.def.by,"free");
    equal([saved.def.ms,saved.def.from,saved.def.name],[160,2,"Моё Жизнеизучение"]);
    equal(saved.nt.pg[0],[book.m[1][0]]);
    window.ogSetPage("home");
    equal(element('[data-schedule-id="free-convert"] .reading-schedule-title').textContent,"Моё Жизнеизучение");
  });

  await run("Редактор расписания Библии сохраняет книги, название и отметки при открытии",()=>{
    const def={id:"older-bible-plan",name:"Евангелия для себя",sec:["gosp"],mode:"seq",by:"chapters",amount:1,start:app.today()};
    window.ogPlanAdd(def);
    window.ogPlanMark(def.id);
    const original=structuredClone(app.getState().plans[def.id]);
    window.ogSetPage("plan");
    [...document.querySelectorAll("#schedList .slrow")].find(row=>row.textContent.includes(def.name)).click();
    element("#schedList .open .plan-more").click();
    element(".plan-actions-dialog[open] .plan-edit").click();
    equal(element(".plans .plan-reading-material b").textContent.includes("Евангелие по Иоанну"),true);
    equal(document.querySelector(".plans .book-picker, .plans .ptest-select"),null);
    equal(element(".plans .plan-preview-title").textContent,"Предпросмотр расписания");
    element(".plans .btn-main").click();
    equal(app.getState().plans[def.id],original);
    element("#schedList .open .plan-more").click();
    element(".plan-actions-dialog[open] .plan-edit").click();
    const amount=element('.plans input[type="number"]');
    amount.value="2";amount.dispatchEvent(new Event("input"));
    const save=element(".plans .btn-main");
    save.click();
    equal(save.classList.contains("warn"),true);
    equal(app.getState().plans[def.id],original);
    save.click();
    const saved=app.getState().plans[def.id].def;
    equal([saved.amount,saved.sec,saved.name],[2,def.sec,def.name]);
  });

  await run("Главное расписание первым на главной, у каждого есть название и эмблема", () => {
    window.ogPlanAdd({id:"test-home-first-a",name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1,emb:"book"});
    window.ogPlanAdd({id:"test-home-first-b",name:"Вся Библия",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1,emb:"book"});
    window.ogSetPage("plan");
    chooseMain("Вся Библия");
    window.ogSetPage("home");
    const box=element("#xCards"),primary=element(".reading-main-shell");
    const gap=(before,after)=>after.getBoundingClientRect().top-before.getBoundingClientRect().bottom;
    equal(box.nextElementSibling===primary,true);
    equal(gap(box.firstElementChild,box.lastElementChild)>=20,true);
    equal(gap(box,primary)>=20,true);
    equal(box.firstElementChild.dataset.scheduleId,"test-home-first-b");
    equal(box.firstElementChild.querySelector(".reading-schedule-title").textContent,"Вся Библия");
    equal(!!box.firstElementChild.querySelector(".reading-schedule-icon svg"),true);
    window.ogSetPage("plan");chooseMain("Расписание церкви СПб");window.ogSetPage("home");
    equal(primary.nextElementSibling===box,true);
    equal(gap(primary,box)>=20,true);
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
    equal(document.querySelectorAll("#schedList .slwrap.slmain").length,1);
    equal(element("#schedList .slwrap.slmain .slcompact-title").textContent,"«Божья гора»");
    equal(document.querySelectorAll("#schedList .slwrap").length,3);
    const globe = window.OgonekGlobe;
    const position = globe.schedulePosition(app.summary().globeSchedule, app.today());
    equal(position.plan, "Божья гора");
    equal(position.b, globe.bookIndex("Исх."));
    window.ogSetPage("home");
    equal(element("#confCard").nextElementSibling===element(".reading-main-shell"),true);
    window.ogSetPage("plan");
    chooseMain("Расписание церкви СПб");
    equal(globe.schedulePosition(app.summary().globeSchedule, app.today()).b, globe.bookIndex("Мф."));
  });

  await run("Расписание группы не подменяет личное главное расписание", () => {
    window.ogPlanAdd({
      id: "fire-TEST01", name: "Чтение группы", books: ["Иуд."], start: app.today(),
      by: "chapters", amount: 1,
    });
    window.ogSetPage("plan");
    const groupRow=[...document.querySelectorAll("#schedList .slrow")].find(b=>b.querySelector(".slcompact-title")?.textContent==="Чтение группы");
    if(!groupRow)throw new Error("Группа не найдена");
    if(groupRow.getAttribute("aria-expanded")!=="true")groupRow.click();
    equal(document.querySelector('button[aria-label="Сделать основным: Чтение группы"]'),null);
    equal(app.summary().globeSchedule.passages[0].ref, "Мф. 1:1–2");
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

  await run("Несколько прочитанных книг открываются по очереди, незаконченная не награждается", async () => {
    const id="test-book-queue";
    // Three selected NT books, first daily reading completes two and starts the third.
    window.ogPlanAdd({id,name:"Три книги",layout:"balanced-v2",books:["Флм.","2 Ин.","Откр."],start:app.today(),mode:"seq",by:"chapters",amount:3});
    const waitFor=async selector=>{for(let i=0;i<150;i++){const node=document.querySelector(selector);if(node)return node;await new Promise(r=>setTimeout(r,25))}throw Error("Не появилось: "+selector)};
    window.ogPlanMark(id);
    equal(app.getState().plans[id].nt.read,[0]);
    const one=await waitFor(".bkcel");
    equal(one.querySelector("h2").textContent,"Филимону");
    equal(document.querySelectorAll(".bkcel").length,1);
    equal(one.querySelector(".bkgo").textContent.includes("Следующая книга"),true);
    equal(app.getState().bkCel.k.includes("b@Флм."),false);
    one.querySelector(".bkgo").click();
    for(let i=0;i<150&&one.isConnected;i++)await new Promise(r=>setTimeout(r,25));
    const two=await waitFor(".bkcel");
    equal(two.querySelector("h2").textContent,"2 Иоанна");
    equal(document.querySelectorAll(".bkcel").length,1);
    two.querySelector(".bknext").click();
    await new Promise(r=>setTimeout(r,800));
    equal(document.querySelector(".bkcel"),null);
    equal(app.getState().bkCel.k.filter(k=>k.startsWith("b@")),["b@Флм.","b@2 Ин."]);
  });

  await run("Повторное прочтение одной книги в тот же день снова запускает эффект", async () => {
    const d={name:"Повторное чтение",custom:true,layout:"balanced-v2",books:["Флм.","Откр."],start:app.today(),mode:"seq",by:"chapters",amount:1};
    const waitForBook=async()=>{for(let i=0;i<200;i++){const node=document.querySelector(".bkcel");if(node?.querySelector("h2")?.textContent==="Филимону")return node;await new Promise(r=>setTimeout(r,25))}throw Error("Нет эффекта прочитанной книги")};
    for(const [id,key] of [["my-effect-first","b@Флм."],["my-effect-second","b@Флм.@2"]]){
      window.ogPlanAdd({...d,id});window.ogPlanMark(id);
      const book=await waitForBook();
      equal(app.getState().bkCel.k.includes(key),false);
      book.querySelector(".bknext").click();
      for(let i=0;i<150&&book.isConnected;i++)await new Promise(r=>setTimeout(r,25));
      equal(app.getState().bkCel.k.includes(key),true);
    }
    equal(app.getState().bkCel.k.filter(k=>k.startsWith("b@Флм.")),["b@Флм.","b@Флм.@2"]);
  });

  await run("Пропущенные поздравления восстанавливаются без сброса прочитанного", async () => {
    const id="test-recover-books",def={id,name:"Прочитано ранее",layout:"balanced-v2",books:["Флм.","2 Ин.","Откр."],start:app.today(),mode:"seq",by:"chapters",amount:3};
    const date=app.today(),s=app.getState();s.plans={[id]:{def,nt:{read:[0],log:[{p:0,d:date}]},ot:{read:[],log:[]},frzDays:[]}};s.myScheds={[id]:def};
    s.bkCel={d:date,k:["b@Флм.","b@2 Ин."]};app.setState(s);
    app.progressLoaded();
    const waitFor=async title=>{for(let i=0;i<200;i++){const node=document.querySelector(".bkcel");if(node?.querySelector("h2")?.textContent===title)return node;await new Promise(r=>setTimeout(r,25))}throw Error("Пропущенное поздравление: "+title)};
    (await waitFor("Филимону")).querySelector(".bknext").click();
    (await waitFor("2 Иоанна")).querySelector(".bknext").click();
    await new Promise(r=>setTimeout(r,800));
    equal(app.getState().plans[id].nt.read,[0]);
    equal(app.getState().bkCel.v,2);
    equal(app.getState().bkCel.k,["b@Флм.","b@2 Ин."]);
  });

  finishReport();
})();
