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

  if(location.search==="")await run("Серия после пропуска видна серым сразу при запуске и восстанавливается после чтения", () => {
    const num=element("#streak"),line=num.closest(".streakline"),hint=element("#streakRepair");
    equal(app.summary().streak,0);
    equal(num.textContent,"3");
    equal(line.classList.contains("streak-recovering"),true);
    equal(getComputedStyle(num).color,getComputedStyle(element("#streakWord")).color);
    equal(hint.hidden,false);
    equal(hint.textContent.includes("за 2 дня"),true);
    const markers=[...document.querySelectorAll("#paceTiles .pacekey")];
    equal(markers.length,2);
    equal(element("#paceCard").parentElement.hidden,true);
    equal(element("#paceCard").getBoundingClientRect().height,0);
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
    await run("Первая отметка прокручивает один свиток и сохраняет второй", async () => {
      equal(window.OgonekProgressVisual.reduceMotion(), false);
      const page = () => element("#testaments .tcard:first-of-type .reading-book-page");
      const ref=()=>page().querySelector(".scroll-ref .name").textContent;
      const first=ref(),other=element("#testaments .tcard:nth-of-type(2) .scroll-ref .name").textContent;
      const initialButton=page().querySelector(".tbtn");

      initialButton.click();
      equal(app.getState().nt.read, []);
      equal(page().classList.contains("reading-page-turn"), false);
      initialButton.click();
      const turning = page();
      equal(turning.classList.contains("reading-page-turn"), true);
      equal(getComputedStyle(turning.querySelector(".scroll-ink")).animationName,"rollIn");
      const slide=turning.querySelector(".scroll-ink").getAnimations().find(a=>a.animationName==="rollIn");
      equal(slide.effect.getKeyframes()[0].transform.includes("translateX"),true);
      equal(getComputedStyle(turning.querySelector(".scroll-old")).animationName,"rollOut");
      equal(turning.querySelector(".scroll-old .name").textContent,first);
      equal(element("#testaments .tcard:nth-of-type(2) .scroll-ref .name").textContent,other);
      equal(document.querySelectorAll("#testaments .reading-page-turn").length,1);

      const locked = turning.querySelector(".tbtn");
      equal(locked.getAttribute("aria-disabled"), "true");
      locked.click(); locked.click();
      equal(app.getState().nt.read, [0]);
      await new Promise(resolve => setTimeout(resolve, 1150));
      equal(page().classList.contains("reading-page-turn"), false);
      equal(page().querySelector(".scroll-old"),null);
      const next=ref();equal(next!==first,true);
      equal(page().querySelector(".tbtn").hasAttribute("aria-disabled"),false);
      equal(page().querySelector(".scroll-tick"),null);
      equal(page().querySelector(".scroll-status").textContent,"Заранее");

      mark(1);
      equal(page().classList.contains("reading-page-turn"), true);
      equal(ref()!==next,true);
      await new Promise(resolve => setTimeout(resolve, 1150));
      page().querySelector(".undolink").click();
      equal(page().classList.contains("reading-page-reverse"), true);
      await new Promise(resolve => setTimeout(resolve, 1150));
      equal(ref(),next);

    });
    await run("Первое чтение дополнительного расписания также перелистывает книгу", async () => {
      const id = "test-motion-extra";
      window.ogPlanAdd({id,name:"Притчи",books:["Притч."],start:app.today(),by:"chapters",amount:1});
      const page = () => element('[data-schedule-id="' + id + '"] .reading-book-page');
      window.ogPlanMark(id);
      equal(page().classList.contains("reading-page-turn"), true);
      equal(getComputedStyle(page().querySelector(".scroll-old")).animationName,"rollOut");
      await new Promise(resolve => setTimeout(resolve, 1150));
      equal(page().classList.contains("reading-page-turn"), false);
      equal(page().querySelector(".scroll-old"),null);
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
        equal(getComputedStyle(page().querySelector(".scroll-old")).animationName,"rollOut");
        equal(getComputedStyle(page().querySelector(".scroll-ink")).animationName,"rollIn");
        equal(getComputedStyle(page().querySelector(".scroll-ink")).animationDuration,"1s");

        equal(document.querySelector(".reading-spark-flight"),null);
        equal(document.querySelector("canvas.sparks"),null);
        await new Promise(resolve=>setTimeout(resolve,1150));
        equal(page().classList.contains("reading-page-turn"),false);
        mark(1);
        await new Promise(resolve=>setTimeout(resolve,1150));
        page().querySelector(".undolink").click();
        equal(page().classList.contains("reading-page-reverse"),true);
        equal(getComputedStyle(page().querySelector(".scroll-old")).animationName,"rollOut");
        equal(getComputedStyle(page().querySelector(".scroll-ink")).animationName,"rollIn");

        await new Promise(resolve=>setTimeout(resolve,1150));
        equal(page().classList.contains("reading-page-turn"),false);
        equal(app.getState().nt.read,[0]);
      }finally{mode.apply("advanced")}
    });
    await run("Округлая книга поворачивает лист в 3D в обе стороны",async()=>{
      const mode=window.VSloveReaderMode;
      try{
        for(const [ms,reader] of [[160,"advanced"],[559,"classic"]]){
          mode.apply(reader);
          const id="test-rounded-turn-"+ms;
          window.ogPlanAdd({id,name:"Книга "+ms,ms,start:app.today(),by:"pages",amount:1});
          const page=()=>element('[data-schedule-id="'+id+'"] .reading-book-page');
          const spread=()=>page().querySelector(".reading-book-spread");
          const sheet=()=>page().querySelector(".reading-book-active");
          const normalPaper=getComputedStyle(sheet()).backgroundImage;
          const before=sheet().querySelector(".mspage-box").textContent;
          const btn=page().querySelector(".tbtn");btn.click();btn.click();
          equal(page().classList.contains("reading-page-turn"),true);
          equal(spread().inert,true);
          equal(spread().querySelectorAll(".reading-turn-overlay").length,2);
          equal(getComputedStyle(spread()).perspective!=="none",true);
          equal(getComputedStyle(spread()).overflow,"visible");
          const old=page().querySelector(".reading-turn-old-right");
          const style=getComputedStyle(old);
          equal(style.animationName.includes("readingPageFold3d"),true);
          equal(style.backfaceVisibility,"hidden");
          equal(getComputedStyle(sheet()).animationName.includes("readingPageUnfold3d"),true);
          const movingPaper=getComputedStyle(sheet()).backgroundImage;
          equal(decodeURIComponent(movingPaper).includes("#fbf0d7"),true);
          equal(movingPaper!==normalPaper,true);
          equal(decodeURIComponent(getComputedStyle(page().querySelector(".reading-turn-old-left")).backgroundImage).includes("#fbf0d7"),true);
          const animation=old.getAnimations().find(a=>a.animationName==="readingPageFold3d");
          equal(!!animation,true);
          animation.currentTime=260;
          equal(getComputedStyle(old).transform.startsWith("matrix3d"),true);
          page().querySelector(".reading-undo-btn").click();
          equal(app.getState().plans[id].nt.read,[0]);
          await new Promise(resolve=>setTimeout(resolve,1300));
          equal(page().classList.contains("reading-page-turn"),false);
          equal(spread().querySelectorAll(".reading-turn-overlay").length,0);
          equal(spread().inert,false);
          equal(getComputedStyle(sheet()).backgroundImage,normalPaper);
          equal(page().querySelector(".tbtn").hasAttribute("aria-disabled"),false);
          page().querySelector(".reading-undo-btn").click();
          equal(page().classList.contains("reading-page-reverse"),true);
          equal(getComputedStyle(page().querySelector(".reading-turn-old-left")).animationName.includes("readingPageFold3d"),true);
          equal(getComputedStyle(page().querySelector(".reading-book-preview")).animationName.includes("readingPageUnfold3d"),true);
          await new Promise(resolve=>setTimeout(resolve,1300));
          equal(page().classList.contains("reading-page-turn"),false);
          equal(spread().inert,false);
          equal(sheet().querySelector(".mspage-box").textContent,before);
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
      // Even after the locality novelty is dismissed, the profile keeps its gold outline.
      const login=child.document.getElementById("loginTop");
      const wasNew=login.classList.contains("locality-new");
      login.classList.remove("locality-new");
      equal(child.getComputedStyle(login).borderTopColor,"rgb(232, 166, 90)");
      equal(child.getComputedStyle(login).borderTopStyle,"solid");
      if(wasNew)login.classList.add("locality-new");
      // Check the actual signed-in profile, not just an isolated input.
      login.click();
      const profileItem = [...child.document.querySelectorAll(".usermenu .umitem")].find(b => b.querySelector(".umt")?.textContent === "Профиль");
      if (!profileItem) throw Error("Нет пункта Профиль");
      profileItem.click();
      await waitFor(() => child.document.querySelector(".profile-view"));
      const profile = child.document.querySelector(".profile-view");
      equal(child.getComputedStyle(profile.querySelector(".profile-shelf")).borderTopColor,"rgba(0, 0, 0, 0)");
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

  await run("Сокровища в нижней навигации открываются с любой страницы и не конфликтуют с глобусом", async () => {
    window.ogSetPage("awards");
    const nav=element("#gemNav");
    equal(nav.getAttribute("aria-label"),"Сокровища");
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
      equal(Number(element(".knowledge-stage-amount").textContent)>0,true);
      element(".knowledge-stage-tile").click();
      const round=app.getState().verseKnowledge.progress.verses;
      equal(round.every(v=>v.book==="Мф."&&v.readingCycle===1&&parseInt(v.cv)<=10),true);
      element(".gem-knowledge-sheet .fclose").click();
      equal(element("#rubyChipText").textContent,"1");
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
    equal(element("#testaments .tbtn").firstChild.textContent, "Прочитал");
    equal(element("#howReadLabel").textContent, "Прочитал");
    mark(1);
    equal(element("#testaments .tbtn").firstChild.textContent, "Прочитано ✓");
      equal(element("#testaments .tbtn.nudge").firstChild.textContent, "Прочитал");
  });

  await run("Вход, пол в профиле и выход сразу обновляют подписи", () => {
    let logged = false;
    window.ogAuthInfo = () => ({ logged });
    app.setState({ ...app.getState(), gender: "f" });
    logged = true;
    window.ogRefresh();
    equal(element("#testaments .tbtn").firstChild.textContent, "Прочитала");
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
      equal(element("#testaments .tbtn").firstChild.textContent, "Прочитано ✓");
      equal(element("#testaments .tbtn.nudge").firstChild.textContent, "Прочитал");
      window.ogGenderLocal("f");
      equal(element("#testaments .tbtn").firstChild.textContent, "Прочитано ✓");
      equal(element("#testaments .tbtn.nudge").firstChild.textContent, "Прочитала");
      logged = false;
      window.ogRefresh();
      equal(element("#testaments .tbtn").firstChild.textContent, "Прочитано ✓");
      equal(element("#testaments .tbtn.nudge").firstChild.textContent, "Прочитал");
      equal(element("#howReadLabel").textContent, "Прочитал");
      logged = true;
      window.__ogResetGender();
      equal(element("#testaments .tbtn").firstChild.textContent, "Прочитано ✓");
      equal(element("#testaments .tbtn.nudge").firstChild.textContent, "Прочитал");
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
      equal(getComputedStyle(page.querySelector(".scroll-ink")).animationName,"rollIn");
      equal(getComputedStyle(page.querySelector(".scroll-old")).animationName,"rollOut");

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
    equal(!!row,true);row.click();equal(!!document.querySelector("#schedList .slwrap.open .ssw"),true);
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
    equal(element("#quizTitle").textContent,"Вопросы");
    equal(element("#quiz .qtext").textContent,window.QCH["ot|Быт.|1"]);
    equal(element("#quizCount").textContent,"ещё 1");
    equal(document.querySelectorAll("#quiz .qopt").length,3);
    equal(document.querySelector("#quiz a, #quiz .qref"),null);
    const wrong=[...document.querySelectorAll("#quiz .qopt")].find(b=>b.textContent!=="Глава 1");
    wrong.click();
    equal(app.getState().quiz[id].wrong.length,1);
    equal(app.getState().gems.used,[]);
  });

  await run("Викторина открывается после чтения и даёт XP за первую попытку", async () => {
    equal(document.querySelectorAll("#quiz .qopt").length, 0);
    equal(element("#quizTitle").textContent,"Вопросы");
    equal(getComputedStyle(document.documentElement).fontSize,"17px");
    equal(getComputedStyle(document.body).fontSize,"17px");
    equal(element("#quizCount").hidden,true);
    mark(1);
    mark(2);
    equal(element("#quizTitle").textContent,"Вопросы: "+app.refOfPlan("spb","nt",0));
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
        for(const target of ["#quizTitle","#quiz .qtext","#quiz .qopt","#pathCard h2","#pzMe","#testaments .reading-schedule-title"]){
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
    equal(app.getState().quiz["nt-0"].wrong, [questions.nt[2]]);
    equal(app.getState().xp, xp);
    answer("nt-0", questions.nt[1]);
    equal(app.getState().quiz["nt-0"].first, false);
    equal(app.getState().xp, xp);
    await new Promise(resolve => setTimeout(resolve, 2100));
    equal(element("#quizTitle").textContent,"Вопросы: "+app.refOfPlan("spb","ot",0));
    answer("ot-0", questions.ot[1]);
    equal(app.getState().quiz["ot-0"].first, true);
    equal(app.getState().xp, xp + 5);
    answer("ot-0", questions.ot[1]);
    equal(app.getState().xp, xp + 5);
  });

  await run("Путь центрируется при уменьшении и сохраняет прокрутку при увеличении", () => {
    const pb=element("#pathBox");
    const level=element("#pzLevel");
    try {
      level.click();
      for(let i=0;i<5;i++)element("#pzOut").click();
      equal(level.textContent,"50%");
      const svg=element("#path > .pathsvg"), area=pb.getBoundingClientRect(), drawing=svg.getBoundingClientRect();
      equal(drawing.width<area.width,true);
      equal(Math.abs((drawing.left+drawing.right)/2-(area.left+pb.clientLeft+pb.clientWidth/2))<2,true);
      equal(pb.scrollWidth<=pb.clientWidth+1,true);
      level.click();
      element("#pzIn").click();
      equal(level.textContent,"125%");
      equal(pb.scrollWidth>pb.clientWidth,true);
      pb.scrollLeft=pb.scrollWidth;
      equal(pb.scrollLeft>0,true);
    } finally {level.click()}
  });

  function singleBook(){
    window.ogPlanAdd({id:"test-book",name:"Матфей",books:["Мф."],start:app.today(),by:"chapters",amount:1});
  }
  function markBook(){
    const b=element("#xCards .single-bible-card .tbtn");b.click();b.click();
  }
  await run("Свитки компактны, при отметке меняется только выбранный Завет",()=>{
    const refs=()=>[...document.querySelectorAll("#testaments .scroll-ink:not(.scroll-old) .scroll-ref")].map(x=>x.textContent);
    const before=refs();equal(before.length,2);
    const halos=()=>[...document.querySelectorAll("#testaments .bible-roll")].map(r=>getComputedStyle(r,"::before").borderTopStyle==="solid");
    equal(halos(),[true,true]);
    for(const card of document.querySelectorAll("#testaments .bible-roll")){
      const edge=getComputedStyle(card,"::before");
      equal(edge.borderTopColor,"rgb(139, 222, 255)");
      if(matchMedia("(prefers-reduced-motion:no-preference)").matches)equal(edge.animationName,"scrollHalo");
    }
    equal(getComputedStyle(element("#testaments .scroll-ref .name")).textDecorationLine,"underline");
    equal(getComputedStyle(element("#testaments .scroll-ref .name"),"::after").backgroundImage.includes("svg"),true);
    equal(getComputedStyle(element("#testaments .scroll-ink")).rowGap,"3px");
    const roll=element("#testaments .bible-roll"),caption=element("#testaments .scroll-next-caption");
    equal(roll.querySelector(".scroll-progress-line").getBoundingClientRect().top>=caption.getBoundingClientRect().bottom,true);
    equal(roll.offsetHeight>0 && roll.offsetHeight<=180,true);
    equal(caption.getBoundingClientRect().bottom<=roll.getBoundingClientRect().bottom+1,true);
    mark(2);equal(halos(),[true,false]);equal(refs()[0],before[0]);equal(refs()[1]!==before[1],true);
    equal(app.getState().nt.read,[]);equal(app.getState().ot.read,[0]);
    element("#testaments .tcard:nth-of-type(2) .undolink").click();equal(refs(),before);equal(halos(),[true,true]);
  });

  await run("После подтверждения кнопка делится на Прочитал и квадратную отмену справа",async()=>{
    const page=()=>element("#testaments .tcard:first-of-type .scroll-page");
    const button=()=>page().querySelector(".tbtn");
    const control=()=>page().querySelector(".reading-undo-btn");
    const ring=()=>getComputedStyle(button(),"::after").borderTopStyle;
    equal(ring(),"none");
    if(matchMedia("(prefers-reduced-motion:no-preference)").matches)equal(getComputedStyle(button()).animationName,"nudge");
    const orig=button().textContent;
    const full=button().getBoundingClientRect().width;
    const normalColor="rgb(255, 138, 51)",normalText="rgb(255, 255, 255)",green="rgb(63, 207, 138)",greenText="rgb(255, 255, 255)";
    equal(getComputedStyle(button()).backgroundColor,normalColor);
    equal(getComputedStyle(button()).color,normalText);
    equal(control(),null);
    button().click();
    equal(button().textContent,"Нажмите ещё раз");
    equal(getComputedStyle(button()).backgroundColor,"rgb(255, 255, 255)");
    equal(getComputedStyle(button()).color,"rgb(16, 19, 39)");
    if(matchMedia("(prefers-reduced-motion:no-preference)").matches)equal(getComputedStyle(button()).animationName,"armpulse");
    await new Promise(resolve=>setTimeout(resolve,4100));
    equal(button().textContent,orig);
    equal(getComputedStyle(button()).backgroundColor,normalColor);
    button().click();
    equal(control(),null);
    equal(app.getState().nt.read,[]);
    button().click();
    equal(app.getState().nt.read,[0]);
    equal(ring(),"none");
    const doneMark=()=>page().querySelector(".reading-done-mark");
    equal(doneMark()===button(),true);
    equal(button().firstChild.textContent,"Прочитано ✓");
    equal(page().querySelectorAll(".scroll-mark-actions>button:not(.reading-undo-btn)").length,1);
    equal(page().querySelector(".nextmark"),null);
    equal(button().querySelector(".reading-day-step").textContent,"+1 день");
    const stepStyle=getComputedStyle(button().querySelector(".reading-day-step"));
    equal(stepStyle.color,"rgb(86, 255, 148)");
    const dayRect=button().querySelector(".reading-day-step").getBoundingClientRect();
    equal(dayRect.top>button().getBoundingClientRect().bottom,true);
    equal(dayRect.bottom<=button().parentElement.getBoundingClientRect().bottom+1,true);
    equal(stepStyle.backgroundColor,"rgba(0, 0, 0, 0)");
    equal(stepStyle.webkitTextStrokeWidth,"0px");
    equal(stepStyle.textShadow,"none");
    equal(parseInt(stepStyle.fontWeight,10)>=700,true);
    equal(button().getBoundingClientRect().height>=44,true);
    equal(getComputedStyle(doneMark()).backgroundColor,green);
    equal(getComputedStyle(doneMark()).color,greenText);
    equal(button().disabled,false);
    equal(control().getAttribute("aria-label").startsWith("Отменить последнюю отметку:"),true);
    const left=doneMark().getBoundingClientRect(),right=control().getBoundingClientRect();
    equal(Math.round(right.width),44);
    equal(Math.round(right.height),44);
    equal(left.height>=44 && left.height<=50,true);
    equal(Math.abs(left.top+left.height/2-right.top-right.height/2)<1,true);
    equal(right.left>left.right,true);
    equal(Math.round(right.right-left.left),Math.round(full));
    equal(element("#testaments .tcard:nth-of-type(2)").querySelector(".reading-undo-btn"),null);
    button().click();
    equal(getComputedStyle(button()).backgroundColor,"rgb(255, 255, 255)");
    equal(button().textContent,"Нажмите ещё раз");
    button().click();
    equal(app.getState().nt.read,[0,1]);
    equal(getComputedStyle(doneMark()).backgroundColor,green);
    equal(button().querySelector(".reading-day-step").textContent,"+2 дня");
    control().click();
    equal(app.getState().nt.read,[0]);
    equal(getComputedStyle(doneMark()).backgroundColor,green);
    equal(button().querySelector(".reading-day-step").textContent,"+1 день");
    equal(!!control(),true);
    control().click();
    equal(app.getState().nt.read,[]);
    equal(button().querySelector(".reading-day-step"),null);
    equal(getComputedStyle(button()).backgroundColor,normalColor);
    equal(control(),null);
    equal(Math.round(button().getBoundingClientRect().width),Math.round(full));
  });

  await run("Один библейский свиток показывает следующий отрывок и поддерживает отмену",()=>{
    singleBook();
    const card=()=>element("#xCards .single-bible-card");
    const ref=()=>card().querySelector(".scroll-ink:not(.scroll-old) .scroll-ref").href;
    const before=ref();
    equal(card().querySelectorAll(".bible-roll.needs-reading").length,1);
    equal(card().querySelector(".reading-book-spread"),null);
    markBook();
    equal(ref()!==before,true);
    equal(card().querySelector(".bible-roll.needs-reading"),null);
    equal(card().querySelector(".reading-undo-btn").title,"Отменить последнюю отметку");
    equal(card().querySelector(".reading-book-page").classList.contains("reading-page-turn"),!window.OgonekProgressVisual.reduceReadingMotion());
    const markBounds=card().querySelector(".reading-done-mark").getBoundingClientRect(),undoBounds=card().querySelector(".reading-undo-btn").getBoundingClientRect();
    equal(Math.abs(markBounds.top+markBounds.height/2-undoBounds.top-undoBounds.height/2)<1,true);
    equal(Math.round(undoBounds.width),44);
    equal(Math.round(undoBounds.height),44);
    card().querySelector(".undolink").click();
    equal(ref(),before);
    equal(card().querySelector(".reading-book-page").classList.contains("reading-page-reverse"),!window.OgonekProgressVisual.reduceReadingMotion());
  });

  await run("Один выбор статуса на расписание, после отметки доступен прочитанный отрывок",()=>{
    const first=element("#testaments .scroll-ref").textContent;
    mark(1);
    element("#testaments .vbtn").click();
    const picker=element("dialog.scroll-choice");
    try{
      equal([...picker.querySelectorAll("b")].map(b=>b.textContent).sort(),["Ветхий Завет","Новый Завет"]);
      equal(picker.querySelector(".scroll-option span").textContent,first);
    }finally{picker.close()}
  });

  await run("Компактная главная сохраняет размер книги и доступные кнопки", () => {
    const hero=element(".reading-hero-shell"),appBox=element(".app");
    const flame=element("#heroFlame"),streak=element("#streak");
    equal(getComputedStyle(flame).scale,"1.1");
    const scaled=flame.getBoundingClientRect(),heroHeight=hero.getBoundingClientRect().height,
      streakX=streak.getBoundingClientRect().left,layoutWidth=flame.clientWidth,layoutHeight=flame.clientHeight;
    try {
      flame.style.scale="none";
      const nominal=flame.getBoundingClientRect();
      equal(Math.abs(scaled.width-nominal.width*1.1)<.25,true);
      equal(Math.abs(scaled.height-nominal.height*1.1)<.25,true);
      equal(hero.getBoundingClientRect().height,heroHeight);
      equal(streak.getBoundingClientRect().left,streakX);
      equal(flame.clientWidth,layoutWidth);
      equal(flame.clientHeight,layoutHeight);
    } finally {flame.style.removeProperty("scale")}
    const page=element("#testaments .scroll-page");
    equal(element("#streakWord").getBoundingClientRect().top>=streak.getBoundingClientRect().bottom,true);
    equal(page.querySelector(".bible-roll").offsetHeight,138);

    equal(parseFloat(getComputedStyle(page.querySelector(".tbtn")).minHeight)>=44,true);
    if(innerWidth<=480){
      equal(getComputedStyle(appBox).rowGap,"10px");
      equal(getComputedStyle(hero).paddingTop,"4px");
      equal(getComputedStyle(hero.querySelector(".pacepills")).rowGap,"3px");
      equal(getComputedStyle(element("#heroSub")).display,"none");
      equal(getComputedStyle(element("#testaments")).rowGap,"9px");
    }
  });

  await run("Жизнеизучения и книги служения сохраняют оттенки, ссылки и отмену в книге",()=>{
    singleBook();
    const colors=new Set([getComputedStyle(element("#xCards .scroll-paper")).backgroundImage]);
    for(const [ms,kind] of [[160,"life-study"],[559,"ministry"]]){
      const id="test-color-"+ms;
      window.ogPlanAdd({id,name:"Чтение "+ms,ms,start:app.today(),by:"pages",amount:1});
      const card=()=>element('[data-schedule-id="'+id+'"]');
      const paper=()=>getComputedStyle(card().querySelector(".reading-book-active")).backgroundImage;
      const orig=paper();colors.add(orig);
      // Both covers have the same warm cream page gradient and rounded geometry.
      const svg=decodeURIComponent(orig);
      equal(svg.includes('#fbf0d7'),true);
      equal(svg.includes('Q6 6 6 23'),true);
      equal(svg.includes(kind==="life-study"?"#52613d":"#674626"),true);
      const spread=card().querySelector(".reading-book-spread");
      equal(getComputedStyle(spread).columnGap,"0px");
      const [left,right]=[...spread.querySelectorAll(".reading-book-leaf")].map(node=>node.getBoundingClientRect());
      equal(Math.abs(left.right-right.left)<1,true);
      equal(card().querySelector(".reading-book-page").dataset.bookKind,kind);
      equal(card().querySelectorAll(".reading-book-leaf .mspage-strip").length,2);
      const cell=()=>card().querySelector(".reading-book-active .mspage-box");
      equal(cell().disabled,false);
      const pageCellWidth=cell().offsetWidth;
      equal(pageCellWidth>=30,true);
      equal(card().querySelectorAll(".reading-book-leaf .sub").length,kind==="life-study"?0:2);
      equal(card().querySelector(".reading-undo-btn"),null);
      equal(card().querySelector(".reading-book-preview .mspage-box").disabled,true);
      equal(card().querySelector(".reading-book-spread").scrollWidth<=card().clientWidth+1,true);
      equal(!!card().querySelector(".reading-book-active a[href]"),true);
      equal(card().querySelectorAll(".reading-actions .vbtn").length,1);
      window.ogPlanMark(id);
      equal(paper(),orig);
      equal(card().querySelector(".reading-completed-btn"),null);
      equal(card().querySelectorAll(".tbtn").length,1);
      const undo=card().querySelector(".reading-undo-btn"),mark=card().querySelector(".reading-done-mark");
      equal(undo.offsetWidth,44);equal(undo.offsetHeight,44);
      equal(undo.getBoundingClientRect().left>mark.getBoundingClientRect().right,true);
      equal(card().querySelector(".reading-page-check").textContent,"✓");
      equal(cell().offsetWidth,pageCellWidth);
      equal(card().querySelector(".reading-book-active .label").textContent,"Сегодня");
      equal(card().querySelector(".reading-book-preview .label").textContent,"Следующий");
      equal(!!card().querySelector(".reading-book-preview .mspage-box:not(:disabled)"),true);
      undo.click();
      equal(card().querySelector(".undolink"),null);
      card().querySelector(".xmapbtn").click();
      equal(!!card().querySelector(".xmap"),true);
    }
    equal(colors.size,3);
  });

  await run("Ячейка страницы сохраняет частичное чтение и снимает отметку",()=>{
    const id="test-cell-ls";
    window.ogPlanAdd({id,name:"Жизнеизучение Бытия",ms:160,start:app.today(),by:"pages",ppd:3});
    const cell=()=>element('[data-schedule-id="test-cell-ls"] .reading-book-active .mspage-box');
    const number=cell().textContent;
    cell().click();
    equal(cell().textContent,number);
    equal(cell().getAttribute("aria-pressed"),"true");
    equal(app.getState().plans[id].nt.read,[]);
    cell().click();
    equal(cell().getAttribute("aria-pressed"),"false");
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

  await run("Главное пламя учитывает прочитанные заранее отрывки за точную дату",()=>{
    window.testDay=29;
    const yesterday="2026-09-28",ahead={read:[0,1],log:[{p:0,d:yesterday},{p:1,d:yesterday}]},normal={read:[0],log:[{p:0,d:yesterday}]};
    const flame=()=>{const f=element("#heroFlame");return f.classList.contains("off")?0:f.classList.contains("half")?1:2};
    const initial={...app.fresh(),planChosen:true,nt:ahead,ot:normal};
    app.setState(initial);equal(flame(),1);
    app.setState({...initial,nt:ahead,ot:ahead});equal(flame(),2);equal(app.summary().heroFlameDay,"");
    window.testDay=30;app.setState({...initial,nt:ahead,ot:ahead});equal(flame(),0);
    window.testDay=29;const wrong={read:[0,2],log:[{p:0,d:yesterday},{p:2,d:yesterday}]};
    app.setState({...initial,nt:wrong,ot:ahead});equal(flame(),1);
  });

  await run("Восстановление требует прочитать оба отрывка конкретного пропущенного дня",()=>{
    window.testDay=30;
    const t=app.today(),old="2026-09-28",base={read:[0,2],log:[{p:0,d:old},{p:2,d:t}]};
    app.setState({...app.fresh(),planChosen:true,nt:base,ot:base});
    equal(app.summary().streak,1);
    equal(element("#heroFlame").classList.contains("smolder"),true);
    equal(element("#streakRepair").textContent.includes("0 из 1"),true);
    const st=app.getState();st.nt.read.push(1);st.nt.log.push({p:1,d:t});app.setState(st);
    equal(app.summary().streak,1);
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
      await new Promise(resolve=>setTimeout(resolve,300));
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

  await run("Воодушевление доступно на карточке друга на глобусе и обновляет состояние", () => {
    const globe=window.OgonekGlobe, book=globe.bookIndex("Мф.");
    const friend={id:"regression-friend",name:"Друг",rel:"friend",b:book,lit:"",seen:app.today(),note:"Мф. 1:1",nd:app.today()};
    let selected="", sent=false;
    const friendAction=p=>{
      const b=document.createElement("button");b.className="cheerbtn";b.textContent=sent?"Отправлено":"Воодушевить";b.disabled=sent;
      b.onclick=()=>{selected=p.id;sent=true;globe.setPeople([friend]);};return b;
    };
    globe.open({people:[friend],friendAction});
    try{
      [...document.querySelectorAll(".gchips .gchip")].find(b=>b.textContent.trim().includes("Стихи")).click();
      const action=element(".gcard .globe-friend-action");
      equal(getComputedStyle(element(".gcard")).borderTopColor,"rgba(0, 0, 0, 0)");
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
    equal(head.querySelector(".reading-schedule-title>span:last-child").textContent,"Новый Завет");
    const titleStyle=getComputedStyle(head.querySelector(".reading-schedule-title>span:last-child"));
    const churchStyle=getComputedStyle(element("#testaments .reading-schedule-title>span:last-child"));
    for(const prop of ["fontWeight","fontSize","color"])equal(titleStyle[prop],churchStyle[prop]);
    equal(head.querySelector(".vbtn").textContent,"❞В статус");
    equal(head.querySelector(".flame"),null);
    equal(document.querySelector("#testaments .thead .flame"),null);
    equal(!!document.querySelector("#heroFlame"),true);
    equal(document.querySelector("#xCards .single-bible-card .reading-head"),null);
    const primary=element("#testaments .tcard"),extra=element("#xCards .single-bible-card .tcard");
    equal(primary.getBoundingClientRect().width<extra.getBoundingClientRect().width,true);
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

  await run("Расписание двух Заветов: название и кнопки в одной строке, без меток", () => {
    const verify=(grid,name)=>{
      const heads=[...grid.querySelectorAll(".reading-testament-head")];
      equal(heads.length,1);
      equal(grid.querySelectorAll(".reading-testament-badge,.reading-testament-head .tht").length,0);
      equal([...grid.querySelectorAll(".reading-schedule-title")].map(x=>x.textContent),[name]);
      equal(heads[0].querySelector(".reading-schedule-title").textContent,name);
      equal(grid.querySelectorAll(".scroll-paper .vbtn").length,0);
      equal(grid.querySelectorAll(".xmapbtn").length,1);
      equal([...grid.querySelectorAll(".reading-testament-card")].map(c=>c.getAttribute("aria-label")).sort(),["Ветхий Завет","Новый Завет"]);
      for(const head of heads){
        equal(head.querySelectorAll(".reading-actions .vbtn").length,1);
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
    equal(single().querySelector(".cmlist").scrollHeight>single().querySelector(".cmlist").clientHeight,true);
    single().querySelector(".xmapbtn").click();
  });

  await run("Где я: все главы жизнеизучения видны сразу и прокручиваются",()=>{
    const id="test-full-ministry-map";
    window.ogPlanAdd({id,name:"Жизнеизучение Бытия",ms:160,start:"2026-09-01",by:"pages",amount:1});
    const card=()=>element('[data-schedule-id="'+id+'"]');
    card().querySelector(".xmapbtn").click();
    const scroll=()=>card().querySelector(".xm-scroll");
    equal(!!scroll(),true);
    const cells=[...scroll().querySelectorAll(".xmc")];
    equal(cells.length>50,true);
    equal(cells[0].textContent,"1");
    equal(cells.some(cell=>cell.classList.contains("late")),true);
    equal(cells.some(cell=>!cell.classList.contains("late")&&!cell.classList.contains("now")),true);
    equal(card().querySelector(".xmgrid.short"),null);
    equal([...card().querySelectorAll(".xmall")].some(btn=>btn.textContent.startsWith("Показать все")),false);
    cells[0].click();
    equal(!!card().querySelector(".xmdet"),true);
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
        equal(invisible(element("#quizCard")),true);
        for(const section of [element("#quizCard"),element("#pathCard")]){
          const style=getComputedStyle(section),divider=getComputedStyle(section,"::before");
          equal(style.backgroundColor,"rgba(0, 0, 0, 0)");
          equal(style.borderTopWidth,"0px");
          equal(style.borderTopLeftRadius,"0px");
          equal(divider.content.includes("~"),true);
          equal(divider.backgroundImage.includes("linear-gradient"),true);
          equal(divider.pointerEvents,"none");
        }
        equal(getComputedStyle(element("#pathCard .pathbox")).overflowY,"auto");
        equal(getComputedStyle(element("#pathCard .pathbox")).backgroundColor,"rgba(0, 0, 0, 0)");
        equal(getComputedStyle(element("#testaments")).borderTopLeftRadius,"16px");
        equal(invisible(fixture.querySelector(".rs-metric")),true);
        equal(invisible(fixture.querySelector(".grp")),true);
        equal(invisible(fixture.querySelector(".qopt")),true);
        equal(getComputedStyle(fixture.querySelector(".qopt")).borderTopLeftRadius,"12px");
        equal(invisible(fixture.querySelector(".qopt.right")),false);
        equal(invisible(fixture.querySelector(".qopt.wrong")),false);
        equal(invisible(fixture.querySelector("input")),false);
        equal(invisible(fixture.querySelector(".reader-mode-choice")),false);
        equal(invisible(element(".botnav .bn.on")),false);
        window.ogSetPage("plan");
        equal(invisible(element("#schedule")),true);
        equal(invisible(element("#schedList .slcompact")),true);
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
    equal(getComputedStyle(grid).borderTopColor,"rgba(0, 0, 0, 0)");
    equal([...grid.querySelectorAll(".tcard")].every(c=>getComputedStyle(c).borderTopWidth==="0px"),true);
    equal(Math.round(grid.getBoundingClientRect().width),Math.round(element("#testaments").getBoundingClientRect().width));
    const statuses=()=>[...document.querySelectorAll("#xCards .scroll-ink:not(.scroll-old) .scroll-progress-line")].map(s=>s.textContent);
    equal(statuses(),["Сегодня","Сегодня"]);
    window.ogPlanMark("test-shared-frame");
    equal(statuses(),["Заранее","Заранее"]);
    equal(document.querySelector("#xCards .scroll-tick"),null);
    window.ogPlanUndo("test-shared-frame");
    equal(statuses(),["Сегодня","Сегодня"]);
  });

  await run("Свиток показывает дату непрочитанного отрывка при отставании",()=>{
    const id="test-passage-status";
    window.ogPlanAdd({id,name:"Матфей",books:["Мф."],start:"2026-09-26",by:"chapters",amount:1});
    const status=()=>element("#xCards .scroll-ink:not(.scroll-old) .scroll-progress-line").textContent;
    const paceColor=()=>getComputedStyle(element("#xCards .scroll-ink:not(.scroll-old) .scroll-progress-line")).color;
    equal(status(),"Догнать −2 дня");
    equal(element("#xCards .next-bible-roll .scroll-progress-line").previousElementSibling.classList.contains("scroll-ref"),true);
    equal(paceColor(),"rgb(255, 86, 92)");
    window.ogPlanMark(id);equal(status(),"Догнать −1 день");
    window.ogPlanMarkNext(id);equal(status(),"Сегодня");
    window.ogPlanMarkNext(id);equal(status(),"Заранее");
    window.ogPlanMarkNext(id);equal(status(),"Заранее +1 день");
    equal(paceColor(),"rgb(86, 255, 148)");
    window.ogPlanUndo(id);equal(status(),"Заранее");
    window.ogPlanUndo(id);equal(status(),"Сегодня");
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
    equal(app.summary().heroFlameDay,app.today());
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
