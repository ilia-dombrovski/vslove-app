import {firebaseConfig} from "../firebase-config.js";

const $ = id => document.getElementById(id);
const sections = {home:"Главная",library:"Библиотека",schedule:"Расписания",friends:"Друзья",globe:"Глобус",path:"Путь"};
const features = {passage:"Открыли отрывок",mark:"Отметили чтение",menu:"Меню камней",diamond:"Алмазы",ruby:"Рубины",cheer:"Воодушевили друга",invite:"Позвали читать",group:"Группы"};
const metrics = {active:"Активные аккаунты",...features,start:"Попытки теста",pass:"Успешные тесты",earned:"Получено рубинов",...sections};
for(const [k,v] of Object.entries(metrics)) $("metric").add(new Option(v,k));
const number = v => v == null ? "—" : v.toLocaleString("ru-RU",{maximumFractionDigits:1});
const pct = (n,total) => total ? number(100*n/total)+"%" : "—";
const date = d => d?.split("-").reverse().join(".") || "—";
const iso = ms => new Date(ms).toISOString().slice(0,10);
const today = () => iso(Date.now());
let selected = false;
let days = 7, day = today(), recent, legacy;
const online = new Set();

function render(){
  if(!recent || !legacy) return;
  const dates = [...new Set([...recent.keys(),...legacy.keys()])].sort();
  const first = days ? iso(Date.parse(day)-(days-1)*86400000) : dates[0] || day;
  const range = dates.filter(d=>d>=first && d<=day);
  const measured = range.filter(d=>recent.has(d));
  const count = measured.length;
  const value = (d,k,field="events") => {
    const row = recent.get(d);
    if(k==="active") return row?.active;
    if(field==="events" && Object.hasOwn(sections,k)) return (row?.[k]?.events||0)+(legacy.get(d)?.[k]||0);
    return row ? row[k]?.[field]||0 : undefined;
  };
  const sum = (k,f) => range.reduce((s,d)=>s+(value(d,k,f)||0),0);
  const active = sum("active"), avg = k => count ? number(sum(k,"users")/count) : "—";
  const events = k => count ? number(sum(k)) : "—";
  const finished = sum("pass")+sum("fail");
  const unit = days===1 ? "Аккаунты" : "В день";
  $("coverage").textContent = date(first)+(day===first?"":" — "+date(day))+" · UTC · "+(count?"Дней с новой статистикой за период — "+count:"Пока доступны только открытия разделов");
  if(!selected) $("metric").value=count?"active":"home";
  const cards = !count && range.length ? ["home","friends","globe","library"].map((k,i)=>
    [sections[k],number(sum(k)),"открытий",["#19846f","#3572dd","#c93b64","#8254c9"][i]]) : [
    ["Активные",avg("active"),days===1?"аккаунтов сегодня":"аккаунтов в день","#19846f"],
    ["Алмазы",avg("diamond"),"запусков и возвратов · "+events("diamond"),"#3572dd"],
    ["Рубины",avg("ruby"),"запусков этапов · "+events("ruby"),"#c93b64"],
    ["Успех в тестах",pct(sum("pass"),finished),finished?sum("pass")+" из "+finished+" завершённых":"нет результатов","#8254c9"]
  ];
  $("cards").innerHTML=cards.map(([name,n,label,color],i)=>`<article style="--ink:${color}">${name}<strong>${n}</strong><small>${count && (i===1||i===2)?(days===1?"аккаунтов":"аккаунтов в день")+"<br>":""}${label}</small></article>`).join("");
  const table = (labels,history) => {
    const max = Math.max(1,...Object.keys(labels).map(k=>sum(k)));
    return `<div class="row head"><small>Функция</small><small>${history?"":"Охват"}</small><small>${unit}</small><small>Действия</small></div>`+
    Object.entries(labels).map(([k,label])=>{
      const users=sum(k,"users"), width=history?sum(k)/max:active?users/active:0;
      return `<div class="row"><span>${label}</span><span>${history?"":pct(users,active)}<i><b style="width:${width*100}%"></b></i></span><span>${avg(k)}</span><span>${history&&range.length?number(sum(k)):events(k)}</span></div>`;
    }).join("");
  };
  $("reach").parentElement.hidden=!count;
  $("details").style.display=count?"":"none";
  $("reach").innerHTML=table(features,false);
  $("method").textContent=(days===1?"Аккаунт учитывается один раз в каждой функции.":"«В день» — среднее число уникальных аккаунтов за дни с новой статистикой.")+" Охват — доля активных аккаунтов, использовавших функцию. За период сравниваются суммы дневных аудиторий. Действия включают повторы.";
  const detail = (title,rows,note) => `<article><h2>${title}</h2><dl>${Object.entries(rows).map(([key,label])=>`<div><dt>${label}</dt><dd>${key==="finished"?(count?number(finished):"—"):events(key)}</dd></div>`).join("")}</dl><p>${note}</p></article>`;
  $("details").innerHTML=
    detail("Алмазы · тесты",{start:"Новые попытки",resume:"Продолжения",finished:"Завершено",pass:"Успешно · 7–10",perfect:"Из них 10 из 10",fail:"Четыре ошибки",review:"Повторение ошибок"},"Результат попадает в день завершения. Повторение ошибок учитывается отдельно.")+
    detail("Рубины · изучение стихов",{stage1:"1. Соедини стих и ссылку",stage2:"2. Напиши ссылку",stage3:"3. Вспомни слова",earned:"Получено рубинов"},"Каждый этап учитывается при запуске. За один раунд можно получить несколько рубинов.")+
    detail("Друзья",{cheer:"Воодушевления",invite:"Приглашения читать"},"Только подтверждённые отправки друзьям.")+
    detail("Совместное чтение",{group:"Действия в группах",createGroup:"Создано групп",joinGroup:"Вступлений"},"Включает действия на карточках групп, открытие меню, создание и вступление.");
  $("sections").innerHTML=table(sections,true);
  $("history").textContent=(legacy.size?"Архив открытий с "+date([...legacy.keys()].sort()[0])+". ":"Архив открытий пуст. ")+(recent.size?"Подсчёт аккаунтов с "+date([...recent.keys()].sort()[0])+". ":"")+"В действия включены открытия из старой версии. Для «Пути» считается просмотр карточки.";
  const k=$("metric").value;
  const series=[];
  for(let t=Date.parse(first);t<=Date.parse(day);t+=86400000){
    const d=iso(t), v=range.includes(d)?value(d,k):undefined;
    series.push([d,v]);
  }
  const peak=Math.max(0,...series.map(([,v])=>v||0));
  $("plot").replaceChildren(...series.map(([d,v])=>{
    const bar=document.createElement("div");
    bar.className="bar"; bar.tabIndex=0;
    bar.setAttribute("aria-label",date(d)+" · "+number(v));
    bar.style.height=v?Math.max(2,135*v/peak)+"px":"3px";
    if(!v) bar.style.background=v===0?"#95acd8":"#e6ebf3";
    return bar;
  }));
  $("from").textContent=date(first);
  $("peak").textContent=series.some(([,v])=>v!=null)?"Максимум · "+number(peak):"Нет данных";
  $("to").textContent=date(day);
}
$("metric").onchange=()=>{selected=true;render()};
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{
  days=Number(b.value);
  document.querySelectorAll("nav button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  render();
});
setInterval(()=>{if(day!==today()){day=today();render()}},30000);
// Some proxies load HTTPS pages but buffer the Firestore streaming channel.
// Keep the subscription for instant updates and poll only while disconnected.
const collections=["section_counts","usage_daily"];
const sources={section_counts:new Map(),usage_daily:new Map()};
const ready=new Set();
let retry, polling=false, lastUpdate;
const live=()=>online.size===collections.length;

function display(){
  legacy=sources.section_counts;
  recent=sources.usage_daily;
  $("status").className=live()?"live":"";
  $("status").textContent=live()?"Обновляется автоматически":
    ready.size?"Резервная загрузка · "+lastUpdate:"Подключение…";
  $("error").textContent=ready.size===1?
    (ready.has("usage_daily")?"Архив пока недоступен.":"Новые данные пока недоступны."):"";
  if(ready.size) render();
}

function decode(fields){
  const result={};
  for(const [key,v] of Object.entries(fields)){
    if(v.integerValue!==undefined) result[key]=Number(v.integerValue);
    else if(v.mapValue) result[key]=decode(v.mapValue.fields||{});
  }
  return result;
}

async function loadTotals(name){
  const url=new URL("https://firestore.googleapis.com/v1/projects/"+firebaseConfig.projectId+"/databases/(default)/documents/"+name);
  const data=new Map();
  const current=today();
  // Refresh only today's document after the initial archive download.
  const single=ready.has(name) && sources[name].has(current);
  if(single) url.pathname+="/"+current;
  else url.searchParams.set("pageSize","500");
  for(;;){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    let response;
    try{
      const res=await fetch(url,{signal:controller.signal,cache:"no-store"});
      if(!res.ok) throw Error("HTTP "+res.status);
      response=await res.json();
    }finally{clearTimeout(timeout)}
    for(const doc of single?[response]:response.documents||[]){
      const id=doc.name.split("/").pop();
      if(/^\d{4}-\d{2}-\d{2}$/.test(id)) data.set(id,decode(doc.fields||{}));
    }
    if(!response.nextPageToken) break;
    url.searchParams.set("pageToken",response.nextPageToken);
  }
  if(online.has(name)) return;
  if(single) sources[name].set(current,data.get(current));
  else sources[name]=data;
  ready.add(name);
  lastUpdate=new Date().toLocaleTimeString("ru-RU");
  display();
}

function schedule(delay=6000){
  clearTimeout(retry);
  if(!live() && !polling) retry=setTimeout(refresh,delay);
}
async function refresh(){
  if(live() || polling || document.hidden) return;
  polling=true;
  const results=await Promise.allSettled(collections.filter(n=>!online.has(n)).map(loadTotals));
  polling=false;
  if(!live() && results.some(r=>r.status==="rejected")){
    $("status").textContent="Повторяем подключение…";
    $("error").textContent=ready.size?"Часть данных могла устареть.":"Нет связи со статистикой. Повторим автоматически.";
  }
  schedule(30000);
}
function disconnected(name){
  online.delete(name);
  display();
  schedule();
}
async function connect(){
  const sdk="https://www.gstatic.com/firebasejs/10.12.2/";
  const [{initializeApp},F]=await Promise.all([import(sdk+"firebase-app.js"),import(sdk+"firebase-firestore.js")]);
  const db=F.getFirestore(initializeApp(firebaseConfig));
  for(const name of collections){
    F.onSnapshot(F.collection(db,name),{includeMetadataChanges:true},snap=>{
      if(snap.metadata.fromCache){disconnected(name);return}
      const data=new Map();
      snap.forEach(doc=>{if(/^\d{4}-\d{2}-\d{2}$/.test(doc.id))data.set(doc.id,doc.data())});
      sources[name]=data;
      online.add(name);
      ready.add(name);
      lastUpdate=new Date().toLocaleTimeString("ru-RU");
      display();
      if(live()) clearTimeout(retry);
    },()=>disconnected(name));
  }
}
window.addEventListener("online",()=>schedule(0));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule(0)});
schedule();
connect().catch(()=>schedule(0));
