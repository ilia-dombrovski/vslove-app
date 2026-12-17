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
    element(`button[aria-label="Сделать главным: ${name}"]`).click();
  }

  function mark(index) {
    const button = element(`#testaments .tcard:nth-of-type(${index}) .tbtn`);
    button.click();
    button.click();
  }

  function finishReport() {
    const report = document.createElement("pre");
    report.id = "browser-test-report";
    report.dataset.result = failures ? "fail" : "pass";
    report.textContent = results.join("\n");
    document.body.append(report);
  }

  if (location.search==="") {
    // External Firebase is blocked in this suite. Wait for the offline UI.
    for(let i=0;i<110&&document.documentElement.classList.contains("auth-starting");i++)
      await new Promise(resolve=>setTimeout(resolve,100));
    const currentStop = () => element(".route-stop[aria-current]");
    const choose = index => element('.route-stop[data-index="'+index+'"]').click();
    const confirm = selector => {
      const button = element(selector);
      button.click();
      button.click();
    };
    await run("Маршрут открывает дни в обе стороны без записи прогресса", () => {
      const initial = JSON.stringify(app.getState());
      choose(1);
      equal(element("#testaments .tlink").href, "https://bible.recoveryversion.ru/matt/1/3");
      choose(0);
      equal(currentStop().dataset.index, "0");
      equal(document.querySelector(".route-more"),null);
      choose(3);
      choose(6);
      choose(7);
      equal(element(".route-return").textContent,"Сегодня");
      choose(4);
      equal(currentStop().dataset.index, "4");
      equal(element(".route-kicker").textContent,"Главное расписание");
      equal(element("#readingDate").textContent,"День 5 из 728");
      equal(document.querySelector(".reading-banner input[type=date]"),null);
      for(let i=7;i<=25;i+=3)choose(i);
      choose(27);
      equal(currentStop().dataset.index, "27");
      equal(element("#readingDate").dateTime,"2026-10-25");
      element(".route-return").click();
      equal(currentStop().dataset.index, "0");
      equal(JSON.stringify(app.getState()), initial);
    });

    await run("Пейзаж меняется в 6, 10, 19 и 22 часа по местному времени", () => {
      const hour=window.testHour;
      try{
        for(const [h,sky] of [[0,"night"],[5,"night"],[6,"dawn"],[9,"dawn"],[10,"day"],[18,"day"],[19,"sunset"],[21,"sunset"],[22,"night"]]){
          window.testHour=()=>h;
          document.dispatchEvent(new Event("visibilitychange"));
          equal(document.documentElement.dataset.sky,sky);
          equal(getComputedStyle(element(".route-landscape .sky-"+sky)).display!=="none",true);
        }
      }finally{
        window.testHour=hour;
        document.dispatchEvent(new Event("visibilitychange"));
      }
    });

    await run("Путь с друзьями свёрнут под вопросами и раскрывается независимо от чтения", () => {
      const friends=element("#quizCard + #pathCard .route-friends");
      equal(friends.open,false);
      const state=app.getState();
      friends.querySelector("summary").click();
      equal(friends.open,true);
      equal(element("#pathBox").clientHeight>0,true);
      friends.querySelector("summary").click();
      equal(friends.open,false);
      equal(app.getState(),state);
    });

    await run("Возврат к сегодняшнему дню находится на краях пути и в обзоре", () => {
      equal(document.querySelector(".route-primary > .reading-head .route-return"),null);
      equal(document.querySelector(".route-edge.upper"),null);
      equal(element(".route-edge.lower .route-load").textContent,"Дальше");
      equal(element(".route-edge.lower .route-return").textContent,"Сегодня");
      choose(1);
      element(".route-edge.upper .route-return").click();
      equal(currentStop().dataset.today,"true");
      const toggle=()=>element("#primMapBtn");
      equal(toggle().getAttribute("aria-label").includes("Расписание"),true);
      toggle().click();
      equal(toggle().getAttribute("aria-expanded"),"true");
      equal(toggle().getAttribute("aria-label").includes("К отрывку"),true);
      equal(element(".route-overview .route-return").textContent,"Сегодня");
      toggle().click();
      equal(toggle().getAttribute("aria-expanded"),"false");
    });

    await run("Оба края маршрута возвращают к шапке расписания и сегодняшнему отрывку",()=>{
      window.testDay=39;
      app.setState({...app.fresh(),planChosen:true});
      const head=element(".route-primary > .reading-head");
      const banner=element(".reading-banner");
      const road=element(".route-road");
      for(const edge of ["upper","lower"]){
        choose(edge==="upper"?10:12);
        road.scrollTop=edge==="upper"?0:road.scrollHeight;
        window.scrollTo(0,0);
        const row=element(".route-edge."+edge);
        equal(row.firstElementChild.textContent,edge==="upper"?"Раньше":"Дальше");
        equal(row.lastElementChild.textContent,"Сегодня");
        row.lastElementChild.click();
        equal(currentStop().dataset.today,"true");
        equal(Math.abs(banner.getBoundingClientRect().top-parseFloat(getComputedStyle(banner).scrollMarginTop))<2,true);
        equal(Math.abs(currentStop().getBoundingClientRect().top-head.getBoundingClientRect().bottom)<2,true);
        equal(road.scrollTop,currentStop().offsetTop);
      }
    });

    await run("Ответ на последний вопрос сохраняет место и не перестраивает маршрут",async()=>{
      const nt={read:[0],log:[{p:0,d:app.today()}]};
      app.setState({...app.fresh(),planChosen:true,nt});
      const road=element(".route-road");
      road.scrollTop=115;
      element(".route-jump").click();
      const stop=currentStop(),scroll=road.scrollTop,card=element("#quizCard");
      const y=card.getBoundingClientRect().top;
      const right=window.QUIZ_D[0].nt[1];
      const options=()=>[...card.querySelectorAll(".qopt")];
      for(const correct of [false,true]){
        options().find(b=>(b.textContent===right)===correct).click();
        equal(stop===currentStop(),true);
        equal(road.scrollTop,scroll);
        equal(Math.abs(card.getBoundingClientRect().top-y)<2,true);
      }
      await new Promise(resolve=>setTimeout(resolve,2100));
      equal(options().length,0);
      equal(Math.abs(card.getBoundingClientRect().top-y)<2,true);
      window.scrollTo(0,0);
    });

    await run("У границы пути колесо продолжает прокручивать страницу к пейзажу",()=>{
      const road=element(".route-road");
      window.scrollTo(0,0);
      road.scrollTop=road.scrollHeight-road.clientHeight-20;
      const wheel=options=>road.dispatchEvent(new WheelEvent("wheel",{cancelable:true,deltaY:100,...options}));
      equal(wheel({ctrlKey:true}),true);
      equal(wheel({deltaX:120}),true);
      equal(window.scrollY,0);
      equal(wheel(),false);
      equal(Math.abs(window.scrollY-80)<2,true);
      equal(wheel(),false);
      equal(Math.abs(window.scrollY-180)<2,true);
      road.scrollTop=0;
      window.scrollTo(0,0);
    });

    await run("Прокрутка в обе стороны сохраняет выбор и прогресс, Сегодня возвращает к чтению", () => {
      const road=element(".route-road");
      window.testDay=38;
      app.setState({...app.fresh(),planChosen:true});
      const visible=()=>[...road.querySelectorAll(".route-stop")].map(n=>Number(n.dataset.index));
      const initial=app.getState();
      equal(currentStop().dataset.index,"10");
      equal(road.scrollTop,currentStop().offsetTop);
      equal(visible(),[7,8,9,10,11,12,13]);
      road.scrollTop=road.scrollHeight;
      road.dispatchEvent(new Event("scroll"));
      equal(visible().length,7);
      element(".route-load.later").click();
      equal(visible().at(-1),16);
      road.scrollTop=0;
      road.dispatchEvent(new Event("scroll"));
      equal(visible()[0],7);
      element(".route-load.earlier").click();
      equal(visible()[0],4);
      equal(currentStop().dataset.index,"10");
      choose(14);
      element(".route-return").click();
      equal(currentStop().dataset.index,"10");
      equal(road.scrollTop,currentStop().offsetTop);
      equal(app.getState(),initial);
    });

    await run("Последний день начинается сверху, загрузки будущих дней нет",()=>{
      window.testDay=28+727;
      app.setState({...app.fresh(),planChosen:true});
      const road=element(".route-road");
      equal(currentStop().dataset.index,"727");
      equal(road.scrollTop,currentStop().offsetTop);
      equal(road.querySelector(".later"),null);
      equal(road.querySelectorAll(".route-stop").length,4);
      choose(726);
      element(".route-return").click();
      equal(currentStop().dataset.index,"727");
      equal(road.scrollTop,currentStop().offsetTop);
    });

    await run("Сегодня остаётся на календарной дате после чтения, возврата и отмены",()=>{
      window.testDay=60;
      const nt={read:[0,1,2],log:[{p:0,d:"2026-09-30"},{p:1,d:"2026-10-01"},{p:2,d:"2026-10-29"}]};
      app.setState({...app.fresh(),planChosen:true,nt});
      equal(currentStop().dataset.index,"32");
      equal(element("#monthProgress").value,2);
      mark(1);
      equal(element("#monthCount").textContent,"3 дня");
      mark(2);
      equal(element("#monthProgress").value,3);
      equal(currentStop().dataset.status,"done");
      choose(33);
      equal(currentStop().dataset.status,"empty");
      element(".route-return").click();
      equal(currentStop().dataset.today,"true");
      equal(element(".route-stop[aria-current] .route-coin").textContent,"✓");
      element("#testaments .undolink").click();
      equal(element("#monthProgress").value,3);
      element("#testaments .undolink").click();
      equal(element("#monthProgress").value,2);
    });

    await run("После отметки текст доступен по названию, статус сохраняется только по подтверждению", () => {
      const first="#testaments [data-testament=nt] ";
      const link=element(first+".tlink").href;
      equal(element(first+".route-read").textContent,"Открыть");
      equal(document.querySelector(".route-status"),null);
      element(first+".tbtn").click();
      equal(document.querySelector(".route-status"),null);
      element(first+".tbtn").click();
      equal(document.querySelector('#testaments [data-testament=ot] .route-status'),null);
      element(first+".undolink").click();
      equal(document.querySelector(".route-status"),null);
      mark(1);
      equal(element(first+".tlink").href,link);
      equal(document.querySelector(first+".route-read"),null);
      equal(element(first+".route-status").textContent,"В статус");
      element(first+".route-status").click();
      equal(app.getState().notes,[]);
      element(".vmodal .linkbtn").click();
      equal(app.getState().notes,[]);
      element(first+".route-status").click();
      element(".vmodal .vchip").click();
      element("#verseWords").value="Моя заметка";
      element(".vmodal .btn-main").click();
      equal(app.getState().notes.length,1);
      equal(app.getState().notes[0].w,"Моя заметка");
      equal(document.querySelector(".route-status"),null);
      mark(2);
      equal(document.querySelector(".route-status"),null);
      equal(element(first+".tlink").href,link);
      equal(app.getState().notes.length,1);
    });

    await run("График ритма показывает выбранное главное расписание", () => {
      const toggle=element("#paceToggle");
      toggle.click();
      equal(element("#paceBody").hidden,false);
      equal(document.querySelectorAll("#paceTable th").length,3);
      element("#paceChart rect[tabindex]").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowLeft"}));
      equal(element(".pacetip").hidden,false);
      window.ogPlanAdd({id:"pace-ps",name:"Псалмы",books:["Пс."],start:app.today(),by:"chapters",amount:1});
      window.ogSetPage("plan");
      chooseMain("Псалмы");
      window.ogSetPage("home");
      equal(document.querySelectorAll("#paceTable th").length,2);
      equal(document.querySelectorAll("#paceChart circle").length,1);
      toggle.click();
      equal(element("#paceBody").hidden,true);
    });

    await run("Постоянство расположено над планом, тема переключается без сброса дня", () => {
      equal(element("#rhythmTitle").textContent,"Постоянство в Слове");
      equal(!!(element("#rhythmCard").compareDocumentPosition(element(".reading-banner")) & Node.DOCUMENT_POSITION_FOLLOWING),true);
      equal(document.querySelector(".day-streak"),null);
      choose(1);
      const dark=element("#themeSwitch").classList.contains("dark");
      for(const theme of dark?["light","dark"]:["dark","light"]){
        element("#themeSwitch").click();
        equal(document.documentElement.dataset.theme,theme);
        equal(new URLSearchParams(location.search).get("theme"),theme);
        equal(getComputedStyle(element("#themeSwitch")).display,"grid");
        equal(currentStop().dataset.index,"1");
      }
      element(".route-return").click();
    });

    await run("Дополнительные планы раскрыты под маршрутом и сворачиваются независимо", () => {
      for(const id of ["extra-a","extra-b"])window.ogPlanAdd({id,name:id,books:["Пс."],start:app.today(),by:"chapters",amount:1});
      const extras=()=>[...document.querySelectorAll(".route-extra")].map(x=>x.open);
      equal(extras(),[true,true]);
      equal(element(".route-extra summary").textContent,"extra-a");
      equal(!!element(".route-extra .route-tasks + .extra-nav"),true);
      equal(element(".extra-date").textContent,"Сегодня");
      equal(element(".extra-date time").dateTime,app.today());
      equal(getComputedStyle(element(".extra-nav .route-arrow:first-child")).visibility,"hidden");
      equal(document.querySelector(".extra-reading .extra-position"),null);
      element(".extra-nav .route-arrow:last-child").click();
      equal(element(".extra-date").textContent,"Завтра, 29 сентября");
      equal(getComputedStyle(element(".extra-nav .route-arrow:first-child")).visibility,"visible");
      element(".extra-location").click();
      equal(element(".extra-map .extra-position").textContent,"День 2 из 150");
      equal(element(".day-point[aria-current]").textContent,"2");
      element(".extra-location").click();
      element(".extra-nav .route-arrow:first-child").click();
      equal(element(".extra-nav .route-arrow:first-child").disabled,true);
      equal(!!element(".route-primary .route-road + .route-landscape + #quizCard"),true);
      equal(element(".route-primary + .extra-title").textContent,"Другие расписания");
      equal(!!(element(".route-road").compareDocumentPosition(element(".route-extra")) & Node.DOCUMENT_POSITION_FOLLOWING),true);
      element(".route-extra summary").click();
      mark(1);
      equal(extras(),[false,true]);
      equal(element(".route-extra .extra-mark").getAttribute("aria-label"),"Не прочитано");
      equal(getComputedStyle(element(".route-extra .extra-mark")).display,"grid");
      const summary=element(".route-extra > summary");
      equal(Number(getComputedStyle(summary.querySelector(".extra-mark")).order)>
        Number(getComputedStyle(summary,"::after").order),true);
      const state=app.getState();
      element(".extra-location").click();
      equal(extras(),[true,true]);
      equal(element(".day-map progress").max,150);
      element(".day-grid .day-point:nth-child(3)").click();
      equal(element(".route-extra .tlink").href,"https://bible.recoveryversion.ru/psa/3/1");
      equal(element(".extra-map").hidden,true);
      equal(app.getState(),state);
      equal(currentStop().dataset.status,"partial");
    });

    await run("Полный огонёк зависит от главного плана, дополнительные отрывки необязательны", () => {
      window.ogPlanAdd({id:"rhythm-ps",name:"Псалмы",books:["Пс."],start:app.today(),by:"chapters",amount:1});
      const check=status=>{
        const flame=element("#heroFlame");
        equal(flame.classList.contains("off"),status==="empty");
        equal(flame.classList.contains("half"),status==="partial");
        equal(element('#rhythmWeek [aria-current="date"]').dataset.status,status);
        if(status==="full"){
          equal(flame.classList.contains("smolder"),false);
          equal(element("#heroSub").textContent,"");
        }
      };
      check("empty");
      mark(1);
      check("partial");
      mark(2);
      check("full");
      choose(1);
      check("full");
      element(".route-return").click();
      element("#testaments .undolink").click();
      check("partial");
      window.ogSetPage("plan");
      chooseMain("Псалмы");
      window.ogSetPage("home");
      check("empty");
      confirm(".route-road .tbtn");
      check("full");
      element(".route-road .undolink").click();
      check("empty");
    });

    await run("Галочка требует прочитать оба Завета одного дня плана", () => {
      mark(1);
      equal(currentStop().dataset.status, "partial");
      choose(1);
      mark(2);
      equal(currentStop().dataset.status, "partial");
      equal(element("#readingProgress").value, 1);
      choose(0);
      equal(currentStop().dataset.status, "partial");
      mark(2);
      equal(currentStop().dataset.status, "done");
      equal(element('.route-stop[data-index="1"]').dataset.status, "partial");
      element('#testaments [data-testament="ot"] .undolink').click();
      equal(currentStop().dataset.status, "partial");
      element(".route-return").click();
    });

    await run("Старая галочка защищена, пропущенная часть засчитывается сегодня", () => {
      window.testDay = 30;
      const nt = {read:[0], log:[{d:"2026-09-28",p:0}]};
      app.setState({...app.fresh(),planChosen:true,nt});
      equal(currentStop().dataset.index,"2");
      element("#primMapBtn").click();
      element(".route-today").click();
      equal(currentStop().dataset.index,"0");
      equal(currentStop().dataset.status,"partial");
      equal(element("#testaments .tbtn.done").disabled,true);
      element(".route-return").click();
      equal(currentStop().dataset.index,"2");
      choose(0);
      mark(2);
      equal(app.getState().ot.log,[{d:"2026-09-30",p:0}]);
      equal(element("#heroFlame").classList.contains("off"),false);
      equal(currentStop().dataset.status,"done");
    });

    await run("Галочка дополнительного плана остаётся на месте при отметке и отмене",()=>{
      window.ogPlanAdd({id:"keep-ps",name:"Псалмы",books:["Пс."],start:app.today(),by:"chapters",amount:1});
      window.ogPlanAdd({id:"keep-ms",name:"Жизнеизучение",ms:559,start:app.today(),by:"pages",ppd:2});
      const road=element(".route-road");
      road.scrollTop=115;
      for(const id of ["keep-ps","keep-ms"]){
        const selector='.extra-wrap[data-plan="'+id+'"] .tbtn';
        element(selector).scrollIntoView({block:"center"});
        const pos=()=>element(selector).getBoundingClientRect().top;
        const y=pos(),offset=road.scrollTop;
        confirm(selector);
        equal(element(selector).classList.contains("done"),true);
        equal(Math.abs(pos()-y)<2,true);
        element(selector).click();
        equal(Math.abs(pos()-y)<2,true);
        equal(road.scrollTop,offset);
      }
      window.scrollTo(0,0);
    });

    await run("Отмена в главном плане сохраняет отметку и XP дополнительного", () => {
      const id="route-psalms";
      window.ogPlanAdd({id,name:"Псалмы",books:["Пс."],start:app.today(),by:"chapters",amount:1});
      mark(1);
      equal(element(".route-extra").open,true);
      equal(document.querySelector(".route-extra .route-status"),null);
      confirm(".route-extra .tbtn");
      equal(element(".route-extra .route-status").textContent,"В статус");
      equal(element(".route-extra summary").textContent,"Псалмы");
      equal(element(".route-extra .tbtn.done").textContent,"✓");
      equal(getComputedStyle(element(".route-extra .extra-mark")).display,"none");
      element(".route-extra summary").click();
      equal(element(".route-extra .extra-mark.done").getAttribute("aria-label"),"Прочитано");
      element(".route-extra summary").click();
      element("#testaments .undolink").click();
      equal(app.getState().nt.read,[]);
      equal(app.getState().plans[id].ot.read,[0]);
      equal(app.getState().xp,5);
      window.ogSetPage("plan");
      chooseMain("Псалмы");
      window.ogSetPage("home");
      equal(element(".daily-reading").dataset.routePlan,id);
      equal(currentStop().dataset.status,"done");
      equal(element("#readingProgress").max,1);
      choose(1);
      equal(currentStop().dataset.status,"empty");
      equal(element(".route-extra").dataset.plan,"spb");
      equal(!!element(".route-extra #quizCard"),true);
      element(".route-return").click();
    });

    await run("Карта служения открывается из заголовка, отметки страниц сохраняются", () => {
      const id="route-ms";
      window.ogPlanAdd({id,name:"Жизнеизучение",ms:559,start:app.today(),by:"pages",ppd:2});
      equal(element(".route-extra").open,true);
      equal(element(".route-extra .route-name").textContent,"Глава 1 стр. 2–3");
      equal(!!element(".route-extra .route-tasks + .extra-nav"),true);
      element(".extra-location").click();
      equal(element(".extra-map").hidden,false);
      equal(element(".extra-map .extra-position").textContent,"День 1 из 56");
      equal(!!element(".extra-map .xmgrid"),true);
      element(".extra-location").click();
      element(".route-pages-toggle summary").click();
      element(".route-extra .mspage-box").click();
      equal(element(".route-extra .mspage-box").getAttribute("aria-pressed"),"true");
      equal(app.getState().plans[id].nt.read,[]);
      equal(document.querySelector(".route-extra .route-status"),null);
      element(".route-extra .mspage-box:nth-child(2)").click();
      equal(element(".route-extra .route-status").textContent,"В статус");
      equal(app.getState().plans[id].nt.read,[0]);
      equal(currentStop().dataset.status,"empty");
      equal(element(".route-extra .tbtn.done").textContent,"✓");
      equal(getComputedStyle(element(".route-extra .extra-mark")).display,"none");
      element(".route-extra summary").click();
      equal(element(".route-extra .extra-mark.done").getAttribute("aria-label"),"Прочитано");
      element(".route-extra summary").click();
      mark(1);
      equal(document.querySelectorAll(".route-status").length,2);
      element(".route-extra .route-status").click();
      element(".vmodal .vrc").click();
      element(".vmodal .btn-main").click();
      equal(app.getState().notes[0].m,1);
      equal(document.querySelector(".route-status"),null);
      equal(!!element(".route-extra .tbtn.done"),true);
    });
    await run("Камни, переходы по разделам и классическое чтение сохраняются с маршрутом",()=>{
      const saved=app.fresh();saved.gems.n=18;
      app.setState({...saved,planChosen:true});
      const chip=element("#gemChip");
      equal(element("#gemChipText").textContent,"18");
      equal(element("#rubyChipText").textContent,"0");
      equal(getComputedStyle(chip).display,"none");
      equal([...document.querySelectorAll("#botNav .bnl")].filter(n=>n.offsetWidth).map(n=>n.textContent).join(","),"Чтение,Друзья,Глобус,Книги,Камни,Планы");
      equal(element("#gemNav").offsetWidth>0,true);
      element("#gemNav").click();
      equal(element("#gemMenuTitle").textContent,"Драгоценные камни");
      element(".gem-menu-modal").click();
      for(const page of ["friends","awards","plan"]){
        window.ogSetPage(page);
        equal(element(".route-road").offsetWidth,0);
        equal(element(".reading-banner").offsetWidth,0);
        equal(element("#themeSwitch").offsetWidth,0);
      }
      window.ogSetPage("home");
      window.VSloveReaderMode.apply("classic");
      equal(!!element("#testaments .reading-book-page"),true);
      mark(1);
      window.VSloveReaderMode.apply("advanced");
      equal(currentStop().dataset.status,"partial");
      equal(element("#gemChipText").textContent,"18");
    });
    finishReport();
    return;
  }

  if(location.search==="?home=book")await run("Серия после пропуска видна серым сразу при запуске и восстанавливается после чтения", () => {
    const num=element("#streak"),line=num.closest(".streakline"),hint=element("#streakRepair");
    equal(app.summary().streak,0);
    equal(num.textContent,"3");
    equal(line.classList.contains("streak-recovering"),true);
    equal(getComputedStyle(num).color,getComputedStyle(element("#streakWord")).color);
    equal(hint.hidden,false);
    equal(hint.textContent.includes("за 2 дня"),true);
    const markers=[...document.querySelectorAll("#paceTiles .pacekey")];
    equal(markers.length,2);
    equal(Math.round(markers[0].getBoundingClientRect().left),Math.round(markers[1].getBoundingClientRect().left));
    equal(getComputedStyle(element("#paceCard .pacetitle")).textAlign,"left");
    mark(1);
    equal(num.textContent,"4");
    equal(hint.textContent.includes("за 1 день"),true);
    equal(line.classList.contains("streak-recovering"),true);
    mark(1);
    equal(app.summary().streak,5);
    equal(num.textContent,"5");
    equal(line.classList.contains("streak-recovering"),false);
    equal(hint.hidden,true);
    equal(getComputedStyle(num).color===getComputedStyle(element("#streakWord")).color,false);
  },false);

  // The main suite runs with reduced motion. Exercise the real CSS animation
  // separately so a removed first-page turn cannot silently pass in CI.
  if (new URLSearchParams(location.search).has("motion")) {
    await run("Первая отметка перелистывает страницу за секунду, затем подсвечивает правую", async () => {
      equal(window.OgonekProgressVisual.reduceMotion(), false);
      const page = () => element("#testaments .tcard:first-of-type .reading-book-page");
      const ref = side => page().querySelector(".reading-book-" + side + " .name").textContent;
      const outline = side => getComputedStyle(page().querySelector(".reading-book-" + side), "::after");
      const first = ref("active"), next = ref("preview");
      equal(outline("active").content, '""');
      equal(outline("active").backgroundImage.includes("%23e1faff"), true);
      equal(outline("preview").content, "none");
      const initialButton = page().querySelector(".tbtn");
      initialButton.click();
      equal(app.getState().nt.read, []);
      equal(page().classList.contains("reading-page-turn"), false);
      initialButton.click();
      const turning = page();
      equal(turning.classList.contains("reading-page-turn"), true);
      equal(turning.querySelectorAll(".reading-turn-overlay").length, 2);
      equal(getComputedStyle(turning.querySelector(".reading-turn-old-right")).animationName, "readingRightFold");
      equal(getComputedStyle(turning.querySelector(".reading-book-active")).animationName, "readingLeftUnfold");
      equal(getComputedStyle(turning.querySelector(".reading-book-active")).animationDuration, "1s");
      equal(getComputedStyle(turning.querySelector(".reading-turn-old-left")).visibility, "visible");
      equal(getComputedStyle(turning.querySelector(".reading-turn-old-left")).opacity, "1");
      const locked = turning.querySelector(".tbtn");
      equal(locked.getAttribute("aria-disabled"), "true");
      locked.click(); locked.click();
      equal(app.getState().nt.read, [0]);
      await new Promise(resolve => setTimeout(resolve, 1150));
      equal(page().classList.contains("reading-page-turn"), false);
      equal(page().querySelectorAll(".reading-turn-overlay").length, 0);
      equal(ref("active"), first);
      equal(ref("preview"), next);
      equal(outline("active").content, "none");
      equal(outline("preview").content, '""');
      equal(outline("preview").backgroundImage.includes("%23e1faff"), true);
      equal(page().querySelector(".tbtn").hasAttribute("aria-disabled"), false);
      equal(page().querySelector(".reading-page-check").textContent, "✓");
      mark(1);
      equal(page().classList.contains("reading-page-turn"), true);
      equal(ref("active"), next);
      await new Promise(resolve => setTimeout(resolve, 1150));
      page().querySelector(".undolink").click();
      equal(page().classList.contains("reading-page-reverse"), true);
      await new Promise(resolve => setTimeout(resolve, 1150));
      equal(ref("active"), first);
      equal(ref("preview"), next);
    });
    await run("Первое чтение дополнительного расписания также перелистывает книгу", async () => {
      const id = "test-motion-extra";
      window.ogPlanAdd({id,name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1});
      const page = () => element('[data-schedule-id="' + id + '"] .reading-book-page');
      window.ogPlanMark(id);
      equal(page().classList.contains("reading-page-turn"), true);
      equal(page().querySelectorAll(".reading-turn-overlay").length, 2);
      await new Promise(resolve => setTimeout(resolve, 1150));
      equal(page().classList.contains("reading-page-turn"), false);
      equal(getComputedStyle(page().querySelector(".reading-book-preview"), "::after").content, '""');
    });
    await run("Классический режим перелистывает книгу вперёд и назад без салюта", async () => {
      const mode=window.VSloveReaderMode, visual=window.OgonekProgressVisual;
      const page=()=>element("#testaments .tcard:first-of-type .reading-book-page");
      mode.apply("classic");
      try{
        equal(visual.reduceMotion(),true);
        equal(visual.reduceReadingMotion(),false);
        equal(getComputedStyle(element("#heroFlame .f2")).animationName,"none");
        mark(1);
        equal(app.getState().nt.read,[0]);
        equal(page().classList.contains("reading-page-turn"),true);
        equal(page().querySelectorAll(".reading-turn-overlay").length,2);
        equal(getComputedStyle(page().querySelector(".reading-turn-old-left")).display!=="none",true);
        equal(getComputedStyle(page().querySelector(".reading-turn-old-right")).animationName,"readingRightFold");
        equal(getComputedStyle(page().querySelector(".reading-book-active")).animationName,"readingLeftUnfold");
        equal(getComputedStyle(page().querySelector(".reading-book-active")).animationDuration,"1s");
        equal(document.querySelector(".reading-spark-flight"),null);
        equal(document.querySelector("canvas.sparks"),null);
        await new Promise(resolve=>setTimeout(resolve,1150));
        equal(page().classList.contains("reading-page-turn"),false);
        mark(1);
        await new Promise(resolve=>setTimeout(resolve,1150));
        page().querySelector(".undolink").click();
        equal(page().classList.contains("reading-page-reverse"),true);
        equal(getComputedStyle(page().querySelector(".reading-turn-old-left")).animationName,"readingRightFold");
        equal(getComputedStyle(page().querySelector(".reading-book-preview")).animationName,"readingLeftUnfold");
        await new Promise(resolve=>setTimeout(resolve,1150));
        equal(page().classList.contains("reading-page-turn"),false);
        equal(app.getState().nt.read,[0]);
      }finally{mode.apply("advanced")}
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
    globe.open({people:[]});
    try{
      equal(element('.gmodal[aria-label="Глобус читателей"]').querySelector(".gmodes"),null);
      equal(!!document.querySelector(".gmodal .gchips"),true);
    }finally{globe.close();}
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
        ...child.Ogonek.fresh(), planChosen: true, nt: { read: [0], log: [{ d: "2026-09-28", p: 0 }] }
      });
      await waitFor(() => !loading());
      equal(child.Ogonek.getState().nt.read, [0]);
      // Even after the locality novelty is dismissed, the profile keeps its blue outline.
      const login=child.document.getElementById("loginTop");
      const wasNew=login.classList.contains("locality-new");
      login.classList.remove("locality-new");
      equal(child.getComputedStyle(login).borderTopColor,"rgb(132, 169, 227)");
      equal(child.getComputedStyle(login).borderTopStyle,"solid");
      if(wasNew)login.classList.add("locality-new");
      const dot=child.document.querySelector(".top .ptrdot");
      if(dot)equal(child.getComputedStyle(dot).backgroundColor,"rgb(85, 137, 239)");
      // Check the actual signed-in profile, not just an isolated input.
      login.click();
      await new Promise(resolve=>setTimeout(resolve,10));
      const menu=child.document.querySelector(".usermenu");
      equal(child.getComputedStyle(child.document.querySelector("#themeSwitch")).display,"none");
      const theme=menu.querySelector(".trail-theme"),before=theme.getAttribute("aria-checked");
      theme.click();
      equal(theme.getAttribute("aria-checked")!==before,true);
      equal(menu.isConnected,true);
      theme.click();
      const sky=menu.querySelector(".trail-time select");
      for(const value of ["sunset","night","dawn","day",""]){
        sky.value=value;
        sky.dispatchEvent(new child.Event("change"));
        equal(child.document.documentElement.dataset.sky,value||"day");
      }
      equal(child.Ogonek.getState().nt.read,[0]);
      const profileItem = [...child.document.querySelectorAll(".usermenu .umitem")].find(b => b.querySelector(".umt")?.textContent === "Профиль");
      if (!profileItem) throw Error("Нет пункта Профиль");
      profileItem.click();
      await waitFor(() => child.document.querySelector(".profile-view"));
      const profile = child.document.querySelector(".profile-view");
      const name = profile.querySelector(".fhead .profile-name-action");
      const editor = profile.querySelector(".profile-name-editor"), input = editor.querySelector("input");
      const save = editor.querySelector("button[type=submit]"), cancel = editor.querySelector("button[type=button]");
      equal(name.textContent, "Анна Читатель");
      equal(profile.querySelectorAll(".freading .nickin").length, 0);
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
      equal(child.document.getElementById("loginTop").textContent, "Анна");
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
    equal(chip.parentElement.classList.contains("top"),true);
    equal(chip.nextElementSibling.id,"loginTop");
    equal(element("#paceCard .pacetitle").textContent,"График чтения");
    equal(element("#paceTiles").children.length,2);
    equal(parseFloat(getComputedStyle(chip).borderTopWidth),0);
    equal(getComputedStyle(chip).backgroundColor,"rgba(0, 0, 0, 0)");
    equal(parseFloat(getComputedStyle(element("#paceCard")).borderTopWidth),0);
    equal(getComputedStyle(chip.querySelector(".gemicon")).backgroundImage.includes("gem-header-3d.svg?v=20261211-simple-gem"),true);
    if(!window.OgonekProgressVisual.reduceMotion())for(const item of chip.querySelectorAll(".home-gem-orbit-item"))equal(getComputedStyle(item).animationName,"home-gem-orbit");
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
      equal(element(".gem-menu-sheet").getAttribute("role"),"dialog");
      equal(element("#gemMenuTitle").textContent,"Драгоценные камни");
      equal(document.querySelector(".gem-menu-modal .fclose"),null);
      const orbit=element("#gemMenuTitle .home-gem-orbit");
      equal(orbit.getAttribute("aria-hidden"),"true");
      equal(orbit.querySelectorAll(".home-gem-orbit-item").length,2);
      equal(!!orbit.querySelector(".home-gem-diamond .gemicon"),true);
      equal(!!orbit.querySelector(".home-gem-ruby .knowledge-reward-icon"),true);
      if(!window.OgonekProgressVisual.reduceMotion()){
        for(const item of orbit.querySelectorAll(".home-gem-orbit-item"))equal(getComputedStyle(item).animationName,"home-gem-orbit");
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
      equal(element("#gemsBody").textContent.includes("Как это работает"),true);
      equal(element("#gemsBody .gem-four").children.length,4);
      app.setState({...app.getState(),gems:{...app.getState().gems,n:19}});
      equal(element("#gemChipText").textContent,"19");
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
      equal(getComputedStyle(element(".gem-section-copy h3")).color,"rgb(238, 240, 250)");
      equal(getComputedStyle(element(".knowledge-stage-copy b")).color,"rgb(238, 240, 250)");
      const rubyHint=element(".ruby-stage-hint");
      equal(rubyHint.textContent,"Выучи стих: 1→2→3");
      equal(getComputedStyle(rubyHint).whiteSpace,"nowrap");
      equal(rubyHint.querySelector(".ruby-stage-sequence")!==null,true);
      equal(element(".ruby-stage-sequence").textContent,"1→2→3");
      for(const number of modal.querySelectorAll(".ruby-stage-sequence b,.ruby-stage-number,.knowledge-stage-amount,.gem-four .lstep b,.gem-four .lstep>span"))equal(getComputedStyle(number).color,"rgb(238, 240, 250)");
      equal([...modal.querySelectorAll(".ruby-sequence-arrow")].map(x=>getComputedStyle(x).color),["rgb(255, 255, 255)","rgb(255, 255, 255)"]);
      const stages=[...modal.querySelectorAll(".knowledge-stage-tile")];
      equal(stages.map(b=>b.querySelector(".ruby-stage-number").textContent),["1.","2.","3."]);
      equal(stages.map(b=>b.getAttribute("aria-label").split(".")[0]),["Этап 1","Этап 2","Этап 3"]);
      const links=element(".ruby-stage-connectors");
      equal(links.querySelectorAll(".ruby-stage-curve").length,2);
      equal(links.querySelectorAll(".ruby-stage-arrow").length,2);
      equal(getComputedStyle(links).pointerEvents,"none");
      equal(getComputedStyle(links).stroke,"rgb(255, 255, 255)");
      const bounds=links.getBoundingClientRect(),view=links.viewBox.baseVal;
      for(const [i,curve] of [...links.querySelectorAll(".ruby-stage-curve")].entries()){
        const start=curve.getPointAtLength(0),end=curve.getPointAtLength(curve.getTotalLength());
        for(const [point,stage,offset] of [[start,stages[i],i===1?.16:0],[end,stages[i+1],i===0?-.16:0]]){
          const facet=stage.querySelector(".ruby-stage-gem").getBoundingClientRect();
          equal(Math.abs(bounds.left+point.x*bounds.width/view.width-facet.left)<3,true);
          equal(Math.abs(bounds.top+point.y*bounds.height/view.height-(facet.top+facet.height*(.5+offset)))<3,true);
        }
      }
      const repeat=element(".gem-actions .gem-small-action");
      equal(repeat.textContent.includes("Повторить"),true);
      equal(getComputedStyle(repeat).color,"rgb(238, 240, 250)");
    }finally{
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      if(theme===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",theme);
    }
  });

  await run("Камни в нижней навигации открываются с любой страницы и не конфликтуют с глобусом", async () => {
    window.ogSetPage("awards");
    const nav=element("#gemNav");
    equal(nav.getAttribute("aria-label"),"Камни");
    equal(!!nav.querySelector(".gemicon"),true);
    equal(!!nav.querySelector(".knowledge-reward-icon"),true);
    nav.click();
    try{
      equal(!!document.querySelector(".gem-menu-modal"),true);
      await Promise.resolve();
      equal(nav.getAttribute("aria-current"),"page");
      equal(nav.getAttribute("aria-expanded"),"true");
      equal(element(".bnglobe").classList.contains("on"),false);
      nav.click();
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
      if(document.querySelector(".gem-menu-modal"))element("#gemNav").click();
      if(window.OgonekGlobe.isOpen())window.OgonekGlobe.close();
      window.ogSetPage("home");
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
      // Stable fixture: five verses long enough for the final five-word exercise.
      const random=Math.random;let seed=9;
      try{Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);element(".knowledge-stage-tile").click()}finally{Math.random=random}
      const sheet=element(".gem-knowledge-sheet");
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
      check.click();
      equal(element(".gem-knowledge-result b").textContent,"Этап 1 из 3 · Верно: 5/5");
      equal(app.getState().verseKnowledge.mastered.length,0);
      equal(element("#rubyChipText").textContent,"0");
      element(".gem-knowledge-sheet .fclose").click();
      const stageTiles=()=>[...document.querySelectorAll(".knowledge-stage-tile")];
      equal(stageTiles()[1].querySelector(".knowledge-stage-amount").textContent,"5");
      stageTiles()[1].click();
      const stage2=app.getState().verseKnowledge.progress.verses;
      equal(stage2.length,5);
      const cards=[...document.querySelectorAll(".knowledge-answer-card")];
      cards.forEach((card,i)=>{
        card.querySelector("input").value=stage2[i].book+" "+stage2[i].cv;
        card.querySelector(".knowledge-single-check").click();
      });
      equal(app.getState().verseKnowledge.mastered.length,0);
      element(".gem-knowledge-sheet .btn-main").click();
      const stage3=app.getState().verseKnowledge.progress.verses;
      equal(stage3.length,5);
      [...document.querySelectorAll(".knowledge-answer-input")].forEach((input,i)=>{input.value=stage3[i].text});
      element(".knowledge-answer-form .btn-main").click();
      equal(element(".gem-knowledge-sheet .gain").textContent,"+5 рубинов");
      equal(app.getState().verseKnowledge.mastered.length,5);
      equal(app.getState().gems.n,18);
      equal(element("#rubyChipText").textContent,"5");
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
      equal(element("#gemsBody .gem-possible-reward").title,"Начать тест");
      element("#gemsBody .gem-possible-reward").click();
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
      equal(element("#gemsBody .gem-possible-reward").title,"Продолжить тест");
      equal(element("#gemsBody").textContent.includes("Нажми на светящееся"),false);
      element("#gemsBody .gem-possible-reward").click();
      equal(!!document.querySelector(".gmodal .gtest"),true);
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      equal(!!document.querySelector(".gem-menu-modal"),true);
      equal(document.querySelector(".gmodal .gtest"),null);
      equal(element("#gemsBody .gem-possible-reward").title,"Продолжить тест");
    }finally{if(document.querySelector(".gmodal .gtest"))document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))}
  });

  await run("Гость видит короткую подпись «Прочитал» даже с сохранённым полом", () => {
    app.setState({ ...app.getState(), gender: "f" });
    equal(element("#testaments .tbtn").textContent, "Прочитал");
    equal(element("#howReadLabel").textContent, "Прочитал");
    mark(1);
    equal(element("#testaments .tbtn").textContent, "Прочитал");
  });

  await run("Вход, пол в профиле и выход сразу обновляют подписи", () => {
    let logged = false;
    window.ogAuthInfo = () => ({ logged });
    app.setState({ ...app.getState(), gender: "f" });
    logged = true;
    window.ogRefresh();
    equal(element("#testaments .tbtn").textContent, "Прочитала");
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
      for (const [gender, label] of [["f", "Прочитала"], ["m", "Прочитал"]]) {
        window.ogGenderLocal(gender);
        for (const selector of labels) equal(element(selector).textContent, label);
      }
      mark(1);
      equal(element("#testaments .tbtn").textContent, "Прочитал");
      window.ogGenderLocal("f");
      equal(element("#testaments .tbtn").textContent, "Прочитала");
      logged = false;
      window.ogRefresh();
      equal(element("#testaments .tbtn").textContent, "Прочитал");
      equal(element("#howReadLabel").textContent, "Прочитал");
      logged = true;
      window.__ogResetGender();
      equal(element("#testaments .tbtn").textContent, "Прочитал");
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

  await run("Подтверждение чтения запускает салют как при сохранении профиля", () => {
    const button=element("#testaments .tcard .tbtn");
    const animate=button.getBoundingClientRect().width>0&&!window.OgonekProgressVisual.reduceReadingMotion();
    const before=new Set(document.querySelectorAll("canvas.sparks"));
    const newSparks=()=>[...document.querySelectorAll("canvas.sparks")].filter(n=>!before.has(n));
    button.click();
    equal(app.getState().nt.read,[]);
    equal(newSparks().length,0);
    button.click();
    equal(app.getState().nt.read,[0]);
    if(animate)equal(newSparks().length>0,true);
    equal(document.querySelector(".reading-tap-check"),null);
    newSparks().forEach(n=>n.remove());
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
      for(const item of document.querySelectorAll("#gemChip .home-gem-orbit-item"))equal(getComputedStyle(item).animationName,"home-gem-orbit");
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

  await run("В продвинутом режиме подтверждение чтения на компьютере сохраняет перелистывание и салют", async () => {
    const root=document.documentElement,previous=root.hasAttribute("data-desktop-motion");
    root.setAttribute("data-desktop-motion","");
    try{
      equal(window.OgonekProgressVisual.reduceReadingMotion(),false);
      const button=element("#testaments .tcard .tbtn"),before=new Set(document.querySelectorAll("canvas.sparks"));
      button.click();button.click();
      const page=element("#testaments .tcard .reading-book-page");
      equal(page.classList.contains("reading-page-turn"),true);
      equal(getComputedStyle(page.querySelector(".reading-book-active")).animationName,"readingLeftUnfold");
      equal(getComputedStyle(page.querySelector(".reading-turn-old-right")).animationName,"readingRightFold");
      equal([...document.querySelectorAll("canvas.sparks")].some(n=>!before.has(n)),true);
      equal(!!document.querySelector(".reading-spark-flight"),true);
      await new Promise(resolve=>setTimeout(resolve,1150));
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
    equal(element("#paceCard").tagName,"DIV");
    equal(element("#paceCard .pacetitle").textContent,"График чтения");
    equal(element("#paceTiles").children.length,2);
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
      equal(element(".fmodal .bshelf.lib .libinfo").textContent.includes("прочитана"), true);
    } finally {
      document.querySelector(".fmodal .bshelf.lib .fclose").click();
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

  await run("После отметки открывается следующий отрывок без отдельной награды", () => {
    const first = element("#testaments .reading-book-active .name").textContent;
    const next = element("#testaments .reading-book-preview .name").textContent;
    mark(1);
    equal(element("#testaments .reading-book-active .label").textContent,"Прочитано сегодня");
    equal(element("#testaments .reading-book-active .name").textContent,first);
    equal(element("#testaments .reading-book-preview .name").textContent,next);
    equal(element("#testaments .reading-book-preview .label").textContent,"Следующий");
    equal(getComputedStyle(element("#testaments .reading-book-preview"),"::after").content,'""');
    equal(getComputedStyle(element("#testaments .reading-book-active"),"::after").content,"none");
    equal(element("#testaments .reading-book-page>.reading-ahead-hint").textContent,"+1 день");
    equal(document.querySelector("#testaments .reading-book-spread .reading-ahead-hint"),null);
    equal(getComputedStyle(element("#testaments .reading-book-page>.reading-ahead-hint")).gridColumnStart,"2");
    equal(getComputedStyle(element("#testaments .reading-book-page>.reading-ahead-hint")).gridRowStart,"3");
    equal(element("#testaments .reading-book-active .reading-page-check").textContent,"✓");
    const page=element("#testaments .reading-book-page");
    equal(page.querySelector(".reading-completed-btn").textContent,"Прочитано ✓");
    equal(page.querySelector(".reading-completed-btn").disabled,true);
    equal(page.querySelector(".tbtn").disabled,false);
    equal(getComputedStyle(page.querySelector(".reading-completed-btn")).gridColumnStart,"1");
    equal(getComputedStyle(page.querySelector(".tbtn")).gridColumnStart,"2");
    equal(document.querySelector("#testaments .reading-book-footer"),null);
    equal(document.querySelector("#testaments .reading-book-status"),null);
    element("#testaments .reading-book-page .undolink").click();
    equal(document.querySelector("#testaments .reading-page-check"),null);
    equal(document.querySelector("#testaments .reading-completed-btn"),null);
    equal(document.querySelector("#freezeChip"),null);
    equal(/замороз/i.test(element("#howCard").textContent),false);
  });

  await run("Даты и отрывки выровнены и не пересекают изогнутый край листа", () => {
    mark(1);
    const original=element("#testaments .reading-book-page");
    const host=document.createElement("div");host.style.cssText="position:absolute;left:0;top:0;visibility:hidden";
    document.body.append(host);
    try {
      // Narrow mobile spreads and a longer reference that wraps to another line.
      for(const width of [280,320,344,400]){
        const page=original.cloneNode(true);host.style.width=width+"px";host.replaceChildren(page);
        const left=page.querySelector(".reading-book-active"),right=page.querySelector(".reading-book-preview");
        left.querySelector(".name").textContent="Мк. 5:21–43";
        right.querySelector(".name").textContent="Мк. 6:1–29";
        left.querySelector(".sub").textContent="Ср, 30 декабря";
        right.querySelector(".sub").textContent="Чт, 31 декабря";
        const rect=(leaf,part)=>leaf.querySelector(part).getBoundingClientRect();
        const checkSafe=leaf=>{
          const paper=leaf.getBoundingClientRect(),content=rect(leaf,".reading-book-content");
          if(!(paper.height>0&&content.top>=paper.top+paper.height*.225&&content.bottom<=paper.top+paper.height*.77)){
            throw Error("Текст вышел за бумагу: ширина "+width+", высота "+paper.height+", верх "+(content.top-paper.top)+", низ "+(content.bottom-paper.top));
          }
          for(const node of leaf.querySelectorAll(".label,.name,.sub")){
            const box=node.getBoundingClientRect();
            if(box.top<content.top-1||box.bottom>content.bottom+1)throw Error("Строка вне текстовой области: "+node.textContent);
          }
        };
        checkSafe(left);checkSafe(right);
        equal(Math.abs(rect(left,".label").top-rect(right,".label").top)<2,true);
        equal(Math.abs(rect(left,".name").top-rect(right,".name").top)<2,true);
        equal(Math.abs(rect(left,".sub").bottom-rect(right,".sub").bottom)<2,true);
        const height=left.getBoundingClientRect().height;
        left.querySelector(".name").textContent="1 Кор. 14:26–40; 15:1–11; 16:1–24";
        checkSafe(left);checkSafe(right);
        equal(left.getBoundingClientRect().height>=height,true);
        equal(Math.abs(rect(left,".sub").bottom-rect(right,".sub").bottom)<2,true);
      }
    } finally {host.remove();}
  });

  await run("Компактная главная сохраняет размер книги и доступные кнопки", () => {
    const hero=element(".reading-hero-shell"),appBox=element(".app");
    const page=element("#testaments .reading-book-page"),leaf=page.querySelector(".reading-book-active");
    equal(getComputedStyle(leaf).minHeight,"126px");
    equal(parseFloat(getComputedStyle(page.querySelector(".tbtn")).minHeight)>=44,true);
    if(innerWidth<=480){
      equal(getComputedStyle(appBox).rowGap,"10px");
      equal(getComputedStyle(hero).paddingTop,"4px");
      equal(getComputedStyle(hero.querySelector(".pacepills")).rowGap,"3px");
      equal(getComputedStyle(element("#heroSub")).display,"none");
      equal(getComputedStyle(element("#testaments")).rowGap,"9px");
    }
  });

  await run("Левая страница не гаснет при перелистывании книги", async () => {
    const active=element("#testaments .tcard:first-of-type .reading-book-active");
    const oldRef=active.querySelector(".name").textContent;
    equal(getComputedStyle(active).opacity,"1");
    equal(getComputedStyle(active).backgroundImage.includes("data:image/svg+xml"),true);
    equal(getComputedStyle(active).backgroundImage.includes("%23e7d8b8"),true);
    equal(getComputedStyle(active).borderTopWidth,"0px");
    equal(getComputedStyle(active).minHeight,"126px");
    equal(parseFloat(getComputedStyle(active.querySelector(".name")).fontSize)>=17,true);
    equal(parseFloat(getComputedStyle(active.querySelector(".sub")).fontSize)>12,true);
    equal(document.querySelector("#testaments .reading-book-page .reading-ahead-hint"),null);
    mark(1);
    const firstSpread=element("#testaments .tcard:first-of-type .reading-book-page");
    equal(firstSpread.querySelector(".reading-book-active .name").textContent,oldRef);
    equal(firstSpread.classList.contains("reading-page-turn"),!window.OgonekProgressVisual.reduceReadingMotion());
    if(firstSpread.classList.contains("reading-page-turn"))await new Promise(resolve=>setTimeout(resolve,1150));
    const secondRef=firstSpread.querySelector(".reading-book-preview .name").textContent;
    mark(1);
    const page=element("#testaments .tcard:first-of-type .reading-book-page");
    const next=page.querySelector(".reading-book-active");
    equal(next.querySelector(".name").textContent,secondRef);
    equal(getComputedStyle(next).opacity,"1");
    const old=page.querySelector(".reading-turn-old-left");
    if(old){
      equal(old.querySelector(".name").textContent,oldRef);
      equal(getComputedStyle(old).animationName,"none");
      equal(getComputedStyle(old).visibility,"visible");
      equal(getComputedStyle(old).opacity,"1");
      const spread=page.querySelector(".reading-book-spread"),right=page.querySelector(".reading-turn-old-right");
      equal(getComputedStyle(spread).perspective,"none");
      equal(getComputedStyle(spread).overflow,"hidden");
      equal(getComputedStyle(old).gridArea,"auto");
      equal(getComputedStyle(right).gridArea,"auto");
      equal(getComputedStyle(old).left,"0px");
      equal(getComputedStyle(right).right,"0px");
      const bounds=spread.getBoundingClientRect();
      if(bounds.width>0){
        const half=(bounds.width-5)/2;
        equal(Math.abs(old.getBoundingClientRect().width-half)<2,true);
        equal(right.getBoundingClientRect().width<=half+2,true);
      }
      const before=app.getState().nt.read.length+app.getState().ot.read.length;
      const button=page.querySelector(".tbtn");button.click();button.click();
      equal(app.getState().nt.read.length+app.getState().ot.read.length,before);
      await new Promise(resolve=>setTimeout(resolve,700));
      equal(getComputedStyle(old).visibility,"visible");
      equal(getComputedStyle(old).opacity,"1");
      await new Promise(resolve=>setTimeout(resolve,500));
      equal(page.querySelectorAll(".reading-turn-overlay").length,0);
      equal(page.classList.contains("reading-page-turn"),false);
      equal(button.hasAttribute("aria-disabled"),false);
    }
    equal(page.querySelector(".reading-page-check").textContent,"✓");
  });

  await run("Отмена перелистывает книгу назад; +1 день появляется после первого отрывка", async () => {
    const card=()=>element("#testaments .tcard:first-of-type");
    const page=()=>card().querySelector(".reading-book-page");
    const ref=()=>page().querySelector(page().classList.contains("reading-two-buttons")?".reading-book-preview .name":".reading-book-active .name").textContent;
    const initial=ref();
    equal(page().querySelector(".reading-ahead-hint"),null);
    mark(1);
    equal(ref()===initial,false);
    equal(page().querySelector(".reading-ahead-hint").textContent,"+1 день");
    await new Promise(resolve=>setTimeout(resolve,1150));
    const previous=page().querySelector(".reading-book-active .name").textContent;
    page().querySelector(".undolink").click();
    equal(ref(),initial);
    equal(page().querySelector(".reading-ahead-hint"),null);
    const reverse=page();
    if(reverse.classList.contains("reading-page-turn")){
      equal(reverse.classList.contains("reading-page-reverse"),true);
      equal(reverse.querySelector(".reading-turn-old-left .name").textContent,previous);
      equal(getComputedStyle(reverse.querySelector(".reading-turn-old-left")).animationName,"readingRightFold");
      equal(getComputedStyle(reverse.querySelector(".reading-turn-old-right")).animationName,"none");
      equal(getComputedStyle(reverse.querySelector(".reading-book-preview")).animationName,"readingLeftUnfold");
      await new Promise(resolve=>setTimeout(resolve,1150));
      equal(reverse.querySelectorAll(".reading-turn-overlay").length,0);
      equal(reverse.classList.contains("reading-page-reverse"),false);
    }
    const id="test-reverse-extra";
    window.ogPlanAdd({id,name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1});
    const extra=()=>element('[data-schedule-id="'+id+'"] .reading-book-page');
    const before=extra().querySelector(".reading-book-active .name").textContent;
    equal(extra().querySelector(".reading-ahead-hint"),null);
    window.ogPlanMark(id);
    equal(extra().querySelector(".reading-ahead-hint").textContent,"+1 день");
    await new Promise(resolve=>setTimeout(resolve,1150));
    extra().querySelector(".undolink").click();
    equal(extra().querySelector(".reading-book-active .name").textContent,before);
    equal(extra().querySelector(".reading-ahead-hint"),null);
    if(extra().classList.contains("reading-page-turn"))equal(extra().classList.contains("reading-page-reverse"),true);
  });

  await run("Цвет книги зависит от категории и сохраняется при перелистывании", async () => {
    window.ogPlanAdd({id:"test-color-ls",name:"Жизнеизучение Бытия",ms:160,start:app.today(),by:"pages",amount:1});
    window.ogPlanAdd({id:"test-color-book",name:"Нормальная христианская жизнь",ms:559,start:app.today(),by:"pages",amount:1});
    const page=(id)=>element('[data-schedule-id="'+id+'"] .reading-book-page');
    const paper=(p)=>getComputedStyle(p.querySelector(".reading-book-active")).backgroundImage;
    const bible=element("#testaments .reading-book-page");
    equal(bible.dataset.bookKind,"bible");
    equal(paper(bible).includes("%23e7d8b8"),true);
    equal(page("test-color-ls").dataset.bookKind,"life-study");
    equal(paper(page("test-color-ls")).includes("%23dce6cd"),true);
    equal(page("test-color-book").dataset.bookKind,"ministry");
    equal(paper(page("test-color-book")).includes("%23dce5ef"),true);
    for(const id of ["test-color-ls","test-color-book"]){
      const p=page(id);
      const left=p.querySelector(".reading-book-active"),right=p.querySelector(".reading-book-preview");
      equal(getComputedStyle(left).minHeight,"126px");
      equal(getComputedStyle(left).opacity,"1");
      equal(getComputedStyle(right).opacity,"1");
      const original=paper(p);
      window.ogPlanMark(id);
      const after=page(id);
      if(after.classList.contains("reading-page-turn")){
        const opaque=paper(after);
        equal(opaque,original);
        equal(getComputedStyle(after.querySelector(".reading-book-active")).opacity,"1");
        await new Promise(resolve=>setTimeout(resolve,1150));
      }
      equal(paper(page(id)),original);
      window.ogPlanUndo(id);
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
    equal(document.querySelectorAll('#xCards [data-schedule-id="test-cross-book"] .reading-book-active .reading-segment-link').length,2);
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
    try{
      await new Promise(resolve=>setTimeout(resolve,300));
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
      equal(element(".gstat").textContent.includes("пламенеют: 0"),true);
      equal(element(".gcard .gfl").title, "Сегодня ещё не читала");
      globe.setPeople([{...user,lit:today,seen:today}]);
      equal(element(".gstat").textContent.includes("пламенеют: 1"),true);
      equal(element(".gcard .gfl").title, "Сегодня уже прочитала");
      globe.setPeople([{...user,gender:undefined,lit:"",seen:yesterday}]);
      equal(element(".gstat").textContent.includes("пламенеют: 0"),true);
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

  await run("Библейские расписания без огоньков в заголовках, галочка реагирует на чтение и отмену", () => {
    const id="test-compact-flame";
    window.ogPlanAdd({id,name:"Новый Завет",books:["Мф."],start:app.today(),by:"chapters",amount:1});
    const selector="#xCards .single-bible-card .thead .flame";
    const head=element("#xCards .single-bible-card .thead");
    for(const selector of [".reading-hero-shell",".reading-main-shell","#xCards .single-bible-card"]){
      const style=getComputedStyle(element(selector));
      equal(style.borderTopWidth==="0px"||style.borderTopColor==="rgba(0, 0, 0, 0)",true);
      equal(style.backgroundColor,"rgba(0, 0, 0, 0)");
    }
    equal(getComputedStyle(element("#xCards .single-bible-card .reading-schedule-grid")).borderTopStyle,"solid");
    equal(getComputedStyle(element("#xCards .single-bible-card .tcard")).borderTopWidth,"0px");
    equal(getComputedStyle(element(".reading-main-shell")).paddingLeft,"0px");
    equal(head.querySelector(".tht b").textContent,"Новый Завет");
    equal(head.querySelector(".vbtn").textContent,"❞Стих");
    equal(head.querySelector(".flame"),null);
    equal(document.querySelector("#testaments .thead .flame"),null);
    equal(!!document.querySelector("#heroFlame"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-head"),null);
    const primary=element("#testaments .tcard"),extra=element("#xCards .single-bible-card .tcard");
    equal(Math.round(primary.getBoundingClientRect().width),Math.round(extra.getBoundingClientRect().width));
    equal(Math.round(element("#testaments").getBoundingClientRect().width),Math.round(element("#xCards .single-bible-card .reading-schedule-grid").getBoundingClientRect().width));
    equal(getComputedStyle(element("#testaments")).borderTopStyle,"solid");
    equal(document.querySelectorAll("#testaments>.tcard").length,2);
    equal(element("#testaments .thead .reading-schedule-title").textContent,"Расписание церкви");
    equal(!!document.querySelector("#testaments .thead .reading-schedule-title .reading-schedule-icon svg"),true);
    equal(!!head.querySelector(".reading-schedule-icon svg"),true);
    equal(getComputedStyle(primary).borderTopWidth,"0px");
    equal(getComputedStyle(element("#testaments>.tcard:nth-of-type(2)")).borderTopWidth,"0px");
    equal(getComputedStyle(element("#testaments")).rowGap,getComputedStyle(element("#xCards .single-bible-card .reading-schedule-grid")).rowGap);
    equal(getComputedStyle(element("#testaments")).rowGap,"9px");
    equal(head.querySelector(".vbtn").parentElement===head.querySelector(".xmapbtn").parentElement,true);
    element("#testaments .tcard .xmapbtn").click();
    equal(!!document.querySelector("#testaments .tcard .single-track-map"),true);
    equal(document.querySelector("#testaments .tcard:first-of-type .reading-book-page"),null);
    equal(!!document.querySelector("#xCards .single-bible-card .reading-book-page"),true);
    element("#testaments .tcard .xmapbtn").click();
    element("#xCards .single-bible-card .xmapbtn").click();
    equal(!!document.querySelector("#xCards .single-bible-card .single-track-map"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-book-page"),null);
    element("#xCards .single-bible-card .xmapbtn").click();
    equal(document.querySelectorAll("#xCards .single-bible-card .flame").length,0);
    equal(document.querySelector(selector),null);
    equal(document.querySelector("#xCards .xcard .reading-head .xhr"),null);
    equal(document.querySelector("#xCards .single-bible-card .reading-page-check"),null);
    window.ogPlanMark(id);
    equal(document.querySelector(selector),null);
    equal(document.querySelector("#heroFlame").classList.contains("off"),true);
    equal(element("#xCards .single-bible-card .reading-book-active .reading-page-check").textContent,"✓");
    equal(element("#xCards .single-bible-card .reading-completed-btn").textContent,"Прочитано ✓");
    equal(document.querySelector("#xCards .single-bible-card .reading-book-footer"),null);
    element("#xCards .single-bible-card .reading-book-page .undolink").click();
    equal(document.querySelector(selector),null);
    equal(document.querySelector("#heroFlame").classList.contains("off"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-page-check"),null);
  });

  await run("Расписание двух Заветов: название и кнопки в одной строке, без меток", () => {
    const verify=(grid,name)=>{
      const heads=[...grid.querySelectorAll(".reading-testament-head")];
      equal(heads.length,2);
      equal(grid.querySelectorAll(".reading-testament-badge,.reading-testament-head .tht").length,0);
      equal([...grid.querySelectorAll(".reading-schedule-title")].map(x=>x.textContent),[name]);
      equal(heads[0].querySelector(".reading-schedule-title").textContent,name);
      equal(heads[1].querySelector(".reading-schedule-title"),null);
      equal([...grid.querySelectorAll(".reading-testament-card")].map(c=>c.getAttribute("aria-label")).sort(),["Ветхий Завет","Новый Завет"]);
      for(const head of heads){
        equal(!!head.querySelector(".reading-actions .vbtn"),true);
        equal(!!head.querySelector(".reading-actions .xmapbtn"),true);
        equal(getComputedStyle(head).alignItems,"center");
      }
      const title=heads[0].querySelector(".reading-schedule-title").getBoundingClientRect();
      const actions=heads[0].querySelector(".reading-actions").getBoundingClientRect();
      equal(Math.abs((title.top+title.bottom)/2-(actions.top+actions.bottom)/2)<1,true);
      equal(title.right<=actions.left,true);
    };
    verify(element("#testaments"),"Расписание церкви");
    window.ogPlanAdd({id:"test-compact-head",name:"Два Завета",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1});
    verify(element("#xCards .reading-schedule-grid"),"Два Завета");
  });

  await run("Новое расписание двух Заветов имеет одну общую рамку", () => {
    window.ogPlanAdd({id:"test-shared-frame",name:"Два Завета",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1});
    const grid=element("#xCards .reading-schedule-grid");
    equal(grid.querySelectorAll(".tcard").length,2);
    equal(grid.querySelector(".reading-schedule-title").textContent,"Два Завета");
    equal(!!grid.querySelector(".reading-schedule-title .reading-schedule-icon svg"),true);
    equal(getComputedStyle(grid).borderTopStyle,"solid");
    equal([...grid.querySelectorAll(".tcard")].every(c=>getComputedStyle(c).borderTopWidth==="0px"),true);
    equal(Math.round(grid.getBoundingClientRect().width),Math.round(element("#testaments").getBoundingClientRect().width));
    equal(document.querySelector("#xCards .reading-page-check"),null);
    window.ogPlanMark("test-shared-frame");
    equal(document.querySelectorAll("#xCards .reading-book-active .reading-page-check").length,2);
    equal(document.querySelector("#xCards .thead .reading-page-check"),null);
    window.ogPlanUndo("test-shared-frame");
    equal(document.querySelector("#xCards .reading-page-check"),null);
  });

  await run("Пламя зависит только от главного расписания, один или два Завета", () => {
    const single="test-main-flame-one",dual="test-main-flame-two";
    window.ogPlanAdd({id:single,name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1});
    window.ogPlanAdd({id:dual,name:"Вся Библия",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1});
    const flame=()=>{const f=element("#heroFlame");return f.classList.contains("off")?"off":f.classList.contains("half")?"half":"full"};
    const glow=()=>getComputedStyle(element("#heroFlame")).filter;
    const core=()=>getComputedStyle(element("#heroFlame .f2")).fill;
    const select=name=>{window.ogSetPage("plan");chooseMain(name);window.ogSetPage("home")};
    const extraMark=(id,index)=>{const b=element('[data-schedule-id="'+id+'"] .tcard:nth-of-type('+index+') .tbtn');b.click();b.click()};
    equal(flame(),"off");
    equal(glow().includes("drop-shadow"),true);
    const neutralCore=document.createElement("span");
    neutralCore.style.color="var(--line)";
    document.body.append(neutralCore);
    equal(core(),getComputedStyle(neutralCore).color);
    neutralCore.remove();
    window.ogPlanMark(single);
    equal(flame(),"off");
    equal(app.summary().heroFlameDay,"");
    mark(1);
    equal(flame(),"half");
    equal(glow().includes("drop-shadow"),true);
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
    select("Церковь");equal(flame(),"full");
  });

  await run("Главное расписание первым на главной, у каждого есть название и эмблема", () => {
    window.ogPlanAdd({id:"test-home-first-a",name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1,emb:"book"});
    window.ogPlanAdd({id:"test-home-first-b",name:"Вся Библия",books:["Быт.","Мф."],start:app.today(),mode:"par",by:"chapters",amount:1,emb:"book"});
    window.ogSetPage("plan");
    chooseMain("Вся Библия");
    window.ogSetPage("home");
    const box=element("#xCards"),primary=element(".reading-main-shell");
    equal(box.nextElementSibling===primary,true);
    equal(box.firstElementChild.dataset.scheduleId,"test-home-first-b");
    equal(box.firstElementChild.querySelector(".reading-schedule-title").textContent,"Вся Библия");
    equal(!!box.firstElementChild.querySelector(".reading-schedule-icon svg"),true);
    window.ogSetPage("plan");chooseMain("Церковь");window.ogSetPage("home");
    equal(primary.nextElementSibling===box,true);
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
    chooseMain("Церковь");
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
    equal(document.querySelector('button[aria-label="Сделать главным: Чтение группы"]'),null);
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
