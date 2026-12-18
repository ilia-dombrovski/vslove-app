(async () => {
  const app = window.Ogonek;
  const living = document.documentElement.dataset.home === "living";
  const spread = document.documentElement.dataset.home === "spread";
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

  function mark(index) {
    const button = element(`#testaments .tcard:nth-child(${index}) .tbtn`);
    button.click();
    if (!living) button.click();
  }

  function answer(id, value) {
    const buttons = document.querySelectorAll(`#quiz .qcard[data-id="${id}"] .qopt`);
    const button = [...buttons].find(option => option.textContent === value);
    if (!button) throw new Error(`Вариант ответа не найден: ${id}`);
    button.click();
  }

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

  if (spread) await run("Два разворота, чтение вперёд и отдельная карта Завета", () => {
    const nt = '[data-testament="nt"] ';
    equal(document.querySelectorAll(".spread-pages").length, 2);
    equal(document.querySelectorAll(".spread-book").length, 2);
    equal(element("#rhythmCard #paceCard #paceTiles").children.length, 2);
    equal(element(nt+".nextlink").target,"_blank");
    equal(document.querySelector(nt+".route-status"),null);
    const first = element(nt+".tlink").href;
    equal(document.querySelector(nt+".last-passage"),null);
    equal(document.querySelectorAll(nt+".dot-mark").length,1);
    equal(document.querySelector(nt+".nextmark"), null);
    mark(1);
    equal(app.getState().nt.read, [0]);
    equal(element(nt+".last-passage").href,first);
    equal(element(nt+".undolink").getAttribute("aria-pressed"),"true");
    element(nt+".route-status").click();
    equal(element(".vmodal .vref").textContent,"Мф. 1:1–2");
    element(".vmodal .linkbtn").click();
    equal((app.getState().notes||[]).length,0);
    const next=element(nt+".nextlink").href;
    equal(next, "https://bible.recoveryversion.ru/matt/1/3");
    element(nt+".nextmark").click();
    equal(element(nt+".nextmark").dataset.armed,"1");
    equal(app.getState().nt.read, [0]);
    element(nt+".nextmark").click();
    equal(app.getState().nt.read, [0,1]);
    equal(element(nt+".last-passage").href,next);
    equal(element(nt+".tlink").href,"https://bible.recoveryversion.ru/matt/1/8");
    equal(element("#readingProgress").value, 1);
    element(nt+".undolink").click();
    equal(app.getState().nt.read, [0]);
    equal(element(nt+".last-passage").href,first);
    equal(element(nt+".tlink").href,next);
    element(nt+".spread-menu summary").click();
    element(nt+".xmapbtn").click();
    equal(document.querySelectorAll(nt+".cmrow.now .sitem").length, 1);
    equal(!!element('[data-testament="ot"] .spread-pages'), true);
    element(nt+".xmapbtn").click();
    element(nt+".undolink").click();
    equal(app.getState().nt.read, []);
    equal(element("#readingProgress").value, 0);
  });

  if (spread) await run("Вчерашнее чтение остаётся слева, новая отметка сдвигает разворот", () => {
    const nt='[data-testament="nt"] ';
    mark(1);
    window.testDay++;
    window.ogRefresh();
    const previous=element(nt+".last-passage").href;
    equal(element(nt+".checked").disabled,true);
    equal(element(nt+".tlink").href,"https://bible.recoveryversion.ru/matt/1/3");
    equal(element("#readingProgress").value,0);
    mark(1);
    equal(element(nt+".last-passage").href,"https://bible.recoveryversion.ru/matt/1/3");
    element(nt+".undolink").click();
    equal(element(nt+".last-passage").href,previous);
    equal(element(nt+".checked").disabled,true);
    equal(app.getState().nt.read,[0]);
  });

  if (spread) await run("Дополнительные книги отмечаются независимо от церковного расписания", () => {
    const id="extra-psalms",start=app.today();
    window.ogPlanAdd({id,name:"Псалмы",books:["Пс."],start,by:"chapters",amount:1});
    const button=element("#xCards .dot-mark.tbtn");
    const url=element("#xCards .nextlink").href;
    button.click();
    equal(app.getState().plans[id].ot.read,[]);
    button.click();
    equal(element("#xCards .last-passage").href,url);
    equal(app.getState().plans[id].ot.read,[0]);
    equal(app.getState().ot.read,[]);
    element("#xCards .undolink").click();
    equal(app.getState().plans[id].ot.read,[]);
    window.ogPlanAdd({id:"extra-ms",name:"Жизнеизучение",ms:559,start,by:"pages",ppd:2});
    equal(document.querySelectorAll("#xCards .spread-book").length,2);
    element("#xCards .route-pages-toggle summary").click();
    element("#xCards .mspage-box").click();
    equal(app.getState().plans["extra-ms"].nt.read,[]);
    equal(element("#xCards .mspage-box").getAttribute("aria-pressed"),"true");
  });

  if (spread) await run("В статус попадает выбранный отрывок только после сохранения", () => {
    mark(1);
    element("#testaments .route-status").click();
    equal(element(".vmodal .whole-passage.on").textContent,"Весь отрывок");
    equal((app.getState().notes||[]).length,0);
    element(".vmodal .btn-main").click();
    equal(app.getState().notes[0].v,"Мф. 1:1–2");
    mark(2);
    equal(document.querySelector("#testaments .route-status"),null);
    equal(app.getState().notes.length,1);
  });

  if (living) await run("Книга остаётся на месте, квадраты учитывают порядок и отмену", () => {
    const canvas = element(".living-book");
    const squares = () => [...document.querySelectorAll(".book-marks i")].map(s => s.classList.contains("filled"));
    const checkbox = key => element(`[data-testament="${key}"] [role=checkbox]`);
    equal(squares(), [false,false]);
    checkbox("ot").click();
    equal(squares(), [false,true]);
    equal(checkbox("ot").getAttribute("aria-checked"), "true");
    checkbox("nt").click();
    equal(squares(), [true,true]);
    equal(element("#readingTitle").textContent, "План на день выполнен");
    checkbox("ot").click();
    equal(squares(), [true,false]);
    checkbox("nt").click();
    equal(squares(), [false,false]);
    equal(element(".living-book") === canvas, true);
    equal(element(".passage-options .nextlink").href, "https://bible.recoveryversion.ru/matt/1/3");
  });

  await run("Версия из URL, текущий шаг и счётчик выбранной недели", () => {
    const design = new URLSearchParams(location.search).get("design");
    equal(document.documentElement.dataset.design, design);
    if (design === "classic") equal(!!document.querySelector(".reading-banner #rhythmWeek"), true);
    const layout = new URLSearchParams(location.search).get("home");
    if (layout) {
      equal(document.documentElement.dataset.home, layout);
      equal(document.documentElement.dataset.theme, "light");
      equal(!!document.querySelector(".reading-banner #rhythmWeek"), layout === "books");
      if (layout === "focus") {
        element('[data-testament="ot"] .focus-switch').click();
        equal(element(".in-focus").dataset.testament, "ot");
        element('[data-testament="nt"] .focus-switch').click();
      }
    }
    const current = () => element('#testaments [aria-current="step"]').dataset.testament;
    equal(current(), "nt");
    mark(1);
    equal(current(), "ot");
    if (layout === "focus") equal(element(".in-focus").dataset.testament, "ot");
    equal(element('#testaments [data-step="done"]').dataset.testament, "nt");
    element("#readingPlan").click();
    equal(document.body.dataset.page, "plan");
    equal(element("#schedWeek").hidden, false);
    equal(document.querySelectorAll(".week-segments i").length, 14);
    equal(document.querySelectorAll(".week-segments .filled").length, 1);
    element("#wkNext").click();
    equal(document.querySelectorAll(".week-segments .filled").length, 0);
    element("#wkPrev").click();
    equal(document.querySelectorAll(".week-segments .filled").length, 1);
  });

  await run("Плашка чтения и отметка недели обновляются после чтения и отмены", () => {
    const progress = element("#readingProgress");
    const todayMark = () => element('#rhythmWeek [aria-current="date"]').dataset.status;
    equal(progress.max, 2);
    equal(progress.value, 0);
    equal(todayMark(), "empty");

    mark(1);
    equal(progress.value, 1);
    equal(todayMark(), "partial");

    mark(2);
    equal(progress.value, 2);
    equal(todayMark(), "full");

    element("#toast .toastbtn").click();
    equal(progress.value, 1);
    equal(todayMark(), "partial");
  });

  await run("Чтение двух заветов зажигает пламя без модального окна, XP можно отменить", () => {
    const button = element("#testaments .tcard .tbtn");
    button.click();
    if (!living) {
      equal(app.getState().nt.read, []);
      button.click();
    }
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
      equal(element(".bshelf.lib .libinfo").textContent.includes("прочитана"), true);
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
    element('button[aria-label="Сделать главным: Мой план"]').click();
    equal(element("#schedList .sllab.main + .slwrap .stl b").textContent, "Мой план");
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
    element('button[aria-label="Сделать главным: Читаю служение"]').click();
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
    element('button[aria-label="Сделать главным: «Божья гора»"]').click();
    const labels = [...document.querySelectorAll("#schedList .sllab")];
    equal(labels.map(label => label.firstChild.textContent), [
      "✓ Главное расписание", "Расписание 2", "Расписание 3",
    ]);
    const globe = window.OgonekGlobe;
    const position = globe.schedulePosition(app.summary().globeSchedule, app.today());
    equal(position.plan, "Божья гора");
    equal(position.b, globe.bookIndex("Исх."));
    element('button[aria-label="Сделать главным: Церковь"]').click();
    equal(globe.schedulePosition(app.summary().globeSchedule, app.today()).b, globe.bookIndex("Мф."));
  });

  await run("Расписание группы можно сделать главным", () => {
    window.ogPlanAdd({
      id: "fire-TEST01", name: "Чтение группы", books: ["Иуд."], start: app.today(),
      by: "chapters", amount: 1,
    });
    window.ogSetPage("plan");
    element('button[aria-label="Сделать главным: Чтение группы"]').click();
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
    element('button[aria-label="Сделать главным: Мой сохранённый план"]').click();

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
      equal(restored.document.querySelector("#schedList .sllab.main + .slwrap .stl b").textContent,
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
      element('button[aria-label="Сделать главным: Мой главный план"]').click();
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

  if (document.documentElement.dataset.home === "trail") {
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
      choose(10);
      equal(element(".route-return").textContent,"Сегодня");
      choose(4);
      equal(currentStop().dataset.index, "4");
      equal(element(".route-kicker").textContent,"Главное расписание");
      equal(element("#readingDate").textContent,"День 5 из 728");
      equal(document.querySelector(".reading-banner input[type=date]"),null);
      choose(18);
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

    await run("Сегодня выделено только при уходе с текущего дня или открытии расписания", () => {
      const back=element(".route-primary > .reading-head .route-return");
      const away=()=>{
        const active=back.classList.contains("away");
        equal(back.disabled,!active);
        equal(getComputedStyle(back,"::before").content!=="none",active);
        equal(getComputedStyle(back).boxShadow!=="none",active);
        return active;
      };
      equal(away(),false);
      choose(1);
      equal(away(),true);
      back.click();
      equal(away(),false);
      const road=element(".route-road");
      road.scrollTop=180;
      road.dispatchEvent(new Event("scroll"));
      equal(away(),true);
      road.scrollTop=0;
      road.dispatchEvent(new Event("scroll"));
      equal(away(),false);
      const toggle=()=>element("#primMapBtn");
      equal(toggle().getAttribute("aria-label").includes("Расписание"),true);
      toggle().click();
      equal(toggle().getAttribute("aria-expanded"),"true");
      equal(toggle().getAttribute("aria-label").includes("К отрывку"),true);
      equal(away(),true);
      toggle().click();
      equal(toggle().getAttribute("aria-expanded"),"false");
      equal(away(),false);
    });

    await run("Прокрутка в обе стороны сохраняет выбор и прогресс, Сегодня возвращает к чтению", () => {
      const road=element(".route-road");
      for(const index of [14,28,42,56,64])choose(index);
      equal(element("#readingDate").dateTime,"2026-12-01");
      const day=currentStop().dataset.index, state=app.getState();
      const last=()=>Number(road.lastElementChild.dataset.index);
      const oldEnd=last(), oldStart=Number(road.firstElementChild.dataset.index);
      road.scrollTop=road.scrollHeight;
      road.dispatchEvent(new Event("scroll"));
      equal(last()>oldEnd,true);
      road.scrollTop=0;
      road.dispatchEvent(new Event("scroll"));
      equal(Number(road.firstElementChild.dataset.index)<oldStart,true);
      equal(currentStop().dataset.index,day);
      equal(app.getState(),state);
      element(".route-return").click();
      equal(currentStop().dataset.index,"0");
      equal(road.scrollTop,0);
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

    await run("Ритм расположен над планом, тема переключается без сброса дня", () => {
      equal(element("#rhythmTitle").textContent,"Мой ритм");
      equal(!!(element("#rhythmCard").compareDocumentPosition(element(".reading-banner")) & Node.DOCUMENT_POSITION_FOLLOWING),true);
      equal(document.querySelector(".day-streak"),null);
      choose(1);
      for(const theme of ["dark","light"]){
        element("#themeSwitch").click();
        equal(document.documentElement.dataset.theme,theme);
        equal(new URLSearchParams(location.search).get("theme"),theme);
        equal(element('meta[name="theme-color"][media="all"]').dataset.scheme,theme);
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
      element('button[aria-label="Сделать главным: Псалмы"]').click();
      window.ogSetPage("home");
      check("partial");
      confirm(".route-road .tbtn");
      check("full");
      element(".route-road .undolink").click();
      check("partial");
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
      equal(currentStop().dataset.index,"0");
      equal(currentStop().dataset.status,"partial");
      equal(element("#testaments .tbtn.done").disabled,true);
      element("#primMapBtn").click();
      element(".route-today").click();
      equal(currentStop().dataset.index,"2");
      element(".route-return").click();
      mark(2);
      equal(app.getState().ot.log,[{d:"2026-09-30",p:0}]);
      equal(element("#heroFlame").matches(".off,.half,.smolder"),false);
      equal(currentStop().dataset.status,"done");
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
      element('button[aria-label="Сделать главным: Псалмы"]').click();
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
  }

  const report = document.createElement("pre");
  report.id = "browser-test-report";
  report.dataset.result = failures ? "fail" : "pass";
  report.textContent = results.join("\n");
  document.body.append(report);
})();
