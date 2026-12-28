import {options} from "./model.js?v=20261228111000";
import {pollId} from "./store.js?v=20261228111000";
import {firebaseConfig} from "../firebase-config.js";

const $=id=>document.getElementById(id);
const url="https://firestore.googleapis.com/v1/projects/"+firebaseConfig.projectId+
  "/databases/(default)/documents/survey_totals/"+pollId;

export function renderSurvey(data){
  const total=data.total||0;
  $("total").textContent="Участников · "+total;
  $("surveyData").hidden=!total;
  $("emptySurvey").hidden=!!total;
  if(!total)return;
  const {used,keep,onlyUsed,onlyKeep}=data;
  const pct=n=>(100*n/total).toLocaleString("ru-RU",{maximumFractionDigits:1})+"%";
  const extra=total-onlyKeep-(keep.none||0);
  $("summary").innerHTML=[[onlyUsed,"Пользовались только чтением и отметками"],
    [onlyKeep,"Хотят сохранить только чтение и отметки"],
    [extra,"Хотят сохранить хотя бы одну дополнительную функцию"]]
    .map(([n,label])=>`<article><strong>${pct(n)}</strong><span>${label}</span></article>`).join("");
  const bar=(n,caption)=>`<div class="poll-metric"><span>${caption}</span>
    <div class="poll-bar"><i style="width:${100*n/total}%"></i></div><span>${n}</span><b>${pct(n)}</b></div>`;
  $("ranking").innerHTML=options.map(([id,label])=>({label,used:used[id]||0,keep:keep[id]||0}))
    .sort((a,b)=>b.used-a.used||b.keep-a.keep)
    .map(row=>`<div class="poll-row"><b>${row.label}</b>
      ${bar(row.used,"Пользовались")}${bar(row.keep,"Хотят сохранить")}</div>`).join("");
  $("none").textContent="Ничем из списка не пользовались — "+pct(used.none||0)+
    ". Не выбрали ни одной функции для сохранения — "+pct(keep.none||0)+".";
}

let busy=false;
async function update(){
  if(busy||$("pollReport").hidden||document.hidden)return;
  busy=true;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(url,{signal:controller.signal,cache:"no-store"});
    const doc=await response.json();
    if(response.status===404&&doc.error?.status==="NOT_FOUND")renderSurvey({});
    else{
      if(!response.ok||!doc.fields)throw Error("Unavailable");
      const fields=doc.fields;
      const map=key=>Object.fromEntries(Object.entries(fields[key].mapValue.fields)
        .map(([k,v])=>[k,Number(v.integerValue)]));
      renderSurvey({used:map("used"),keep:map("keep"),total:Number(fields.total.integerValue),
        onlyKeep:Number(fields.onlyKeep.integerValue),onlyUsed:Number(fields.onlyUsed.integerValue)});
    }
    $("pollStatus").textContent="Обновлено в "+new Date().toLocaleTimeString("ru-RU")+" · каждые 30 секунд";
  }catch{
    $("pollStatus").textContent="Не удалось обновить результаты. Повторим через 30 секунд.";
  }finally{clearTimeout(timer);busy=false}
}

function switchReport(){
  const survey=location.hash==="#survey";
  $("pollReport").hidden=!survey;
  $("usageReport").hidden=survey;
  $("status").hidden=survey;
  $("pollStatus").hidden=!survey;
  $("usageTab").setAttribute("aria-current",String(!survey));
  $("pollTab").setAttribute("aria-current",String(survey));
  const mirror=$("backup");
  if(mirror)mirror.hash=survey?"survey":"";
  document.title=(survey?"Результаты опроса":"Использование функций")+" · В Слове";
  if(survey)update();
  else import("../src/monitor.js?v=20261227203000").catch(()=>{
    $("status").textContent="Не удалось загрузить мониторинг. Обновите страницу.";
  });
}
window.addEventListener("hashchange",switchReport);
document.addEventListener("visibilitychange",update);
window.addEventListener("online",update);
setInterval(update,30000);
switchReport();
