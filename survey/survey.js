import {steps, options, valid, icon} from "./model.js?v=20261228111000";
import {pollId, receipt, submitVote} from "./store.js?v=20261228111000";

export async function offerSurvey(F,db,auth,user){
  const uid=user.uid;
  // The old local flag also meant "skipped". Only a server receipt counts.
  const current=()=>auth.currentUser?.uid===uid;
  if(!current()||!window.HTMLDialogElement)return;
  const answered=async()=>{
    const snap=await F.getDocFromServer(receipt(F,db,uid));
    return snap.exists()&&!snap.metadata.hasPendingWrites;
  };
  if(await answered())return;
  const deferral=F.doc(db,"survey_totals",pollId,"deferrals",uid);
  const canDefer=!(await F.getDocFromServer(deferral)).exists();
  async function defer(){
    if(!current()||navigator.onLine===false)throw Error("Offline");
    // Recheck both documents in case another device finished or skipped first.
    return F.runTransaction(db,async tx=>{
      if((await tx.get(receipt(F,db,uid))).exists())return "answered";
      if((await tx.get(deferral)).exists())return "used";
      tx.set(deferral,{used:true});
      return "deferred";
    });
  }
  // Wait for the home page even after a long onboarding or reading session.
  while(current()){
    await new Promise(resolve=>setTimeout(resolve,1500));
    if(!current())return;
    if(document.hidden||document.body.dataset.page!=="home"||window.__onbActive||
      document.body.classList.contains("onbon")||window.OgonekGlobe?.isOpen?.()||
      document.querySelector("dialog[open],.fmodal:not([hidden]),.onb,input:focus,textarea:focus"))continue;
    const modal=openSurvey(async answers=>{
      if(!current()||navigator.onLine===false)throw Error("Offline");
      try{await submitVote(F,db,uid,answers)}
      catch(error){
        if(error.code!=="permission-denied"||!current()||!await answered())throw error;
      }
    },canDefer?defer:null);
    const unsubscribe=auth.onAuthStateChanged(()=>{if(!current())modal.close()});
    modal.addEventListener("close",()=>{
      unsubscribe();
      modal.remove();
    },{once:true});
    return;
  }
}

export function openSurvey(save,defer=null){
  const modal=document.createElement("dialog");
  modal.className="poll";
  modal.setAttribute("closedby","none");
  modal.addEventListener("cancel",event=>event.preventDefault());
  modal.setAttribute("aria-labelledby","poll-title");
  modal.innerHTML=`
    <form>
      <header><span class="poll-tag">${icon("flame")} Опрос «В Слове»</span>
        ${defer?'<button type="button" class="poll-close" aria-label="Отложить опрос">×</button>':""}
      </header>
      <div class="poll-step"></div>
      <h2 id="poll-title" tabindex="-1"></h2>
      <div class="poll-hint"><span></span><b aria-live="polite"></b></div>
      <div class="poll-list"></div>
      <p class="poll-error" role="alert" hidden></p>
      <footer><button type="submit" class="poll-primary" disabled>Отправить ответ</button>
      <button type="button" class="poll-back" hidden>Назад</button></footer>
    </form>
    <div class="poll-confirm" hidden>
      <h2 id="poll-defer-title">Отложить опрос?</h2>
      <p id="poll-defer-note">Пропустить опрос можно только один раз. В следующий раз закрыть его не получится — чтобы продолжить чтение, нужно будет ответить на оба вопроса.</p>
      <p class="poll-error" role="alert" hidden></p>
      <button type="button" class="poll-primary">Вернуться к опросу</button>
      <button type="button" class="poll-back">Пропустить сейчас</button>
    </div>
    <div class="poll-thanks" hidden>
      ${icon("heart")}<h2>Спасибо за ответ!</h2>
      <p>Вы помогаете нам понять, что важно сохранить в приложении.</p>
      <button class="poll-primary">Вернуться к чтению</button>

    </div>`;
  document.body.append(modal);
  const form=modal.querySelector("form"), thanks=modal.querySelector(".poll-thanks");
  let step, boxes;
  const answers=[[],[]];
  const back=form.querySelector(".poll-back");
  const close=form.querySelector(".poll-close");
  const confirm=modal.querySelector(".poll-confirm");
  const resume=confirm.querySelector(".poll-primary");
  const postpone=confirm.querySelector(".poll-back");
  function updateStep(){
    form.querySelector(".poll-step").textContent=(defer?"":"Обязательный опрос · ")+"Вопрос "+(step+1)+" из "+steps.length;
  }
  function resumeSurvey(){
    confirm.hidden=true;
    form.hidden=false;
    modal.setAttribute("aria-labelledby","poll-title");
    modal.removeAttribute("aria-describedby");
    form.querySelector("h2").focus({preventScroll:true});
  }
  if(close){
    close.onclick=()=>{
      if(modal.dataset.pending||!defer)return;
      form.hidden=true;
      confirm.hidden=false;
      confirm.querySelector(".poll-error").hidden=true;
      modal.setAttribute("aria-labelledby","poll-defer-title");
      modal.setAttribute("aria-describedby","poll-defer-note");
      resume.focus();
    };
    resume.onclick=resumeSurvey;
    postpone.onclick=async()=>{
      if(postpone.disabled||!defer)return;
      postpone.disabled=resume.disabled=true;
      postpone.textContent="Сохраняем…";
      const error=confirm.querySelector(".poll-error");
      error.hidden=true;
      try{
        const result=await defer();
        if(!modal.open)return;
        if(result!=="used"){modal.close();return}
        defer=null;
        close.remove();
        updateStep();
        resumeSurvey();
        const notice=form.querySelector(".poll-error");
        notice.textContent="Вы уже пропустили этот опрос. Ответьте на оба вопроса, чтобы продолжить.";
        notice.hidden=false;
      }catch{
        error.textContent="Не удалось отложить опрос. Проверьте соединение и попробуйте ещё раз.";
        error.hidden=false;
      }finally{
        postpone.textContent="Пропустить сейчас";
        postpone.disabled=resume.disabled=false;
      }
    };
  }
  function draw(index){
    step=index;
    form.querySelector(".poll-error").hidden=true;
    const current=steps[step];
    updateStep();
    form.querySelector("h2").textContent=current.title;
    form.querySelector(".poll-hint span").textContent=current.hint;
    form.querySelector(".poll-hint b").hidden=!current.limit;
    form.querySelector("[type=submit]").textContent=step?"Отправить ответы":"Далее";
    back.hidden=step===0;
    const list=form.querySelector(".poll-list");
    list.innerHTML=[...options,["none",current.none]].map(([id,label,image,detail])=>
      `<label>${icon(image)}<span>${label}${detail?`<small>${detail}</small>`:""}</span><input type="checkbox" value="${id}"></label>`).join("");
    boxes=[...list.querySelectorAll("input")];
    boxes.forEach(b=>b.checked=answers[step].includes(b.value));
    list.scrollTop=0;
    refresh();
    if(modal.open)form.querySelector("h2").focus();
  }
  back.onclick=()=>{
    if(!step||modal.dataset.pending)return;
    answers[step]=selected();
    draw(0);
  };
  const selected=()=>boxes.filter(b=>b.checked).map(b=>b.value);
  function refresh(){
    const ids=selected(),limit=steps[step].limit;
    boxes.forEach(b=>b.disabled=ids.length===limit && !b.checked && b.value!=="none");
    form.querySelector(".poll-hint b").textContent=limit?ids.length+" из "+limit:"";
    form.querySelector("[type=submit]").disabled=!valid(ids,step);
  }
  form.onchange=({target})=>{
    if(target.checked){
      for(const b of boxes) if(b!==target && (b.value==="none"||target.value==="none"))b.checked=false;
    }
    refresh();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const ids=selected();
    if(modal.dataset.pending||!valid(ids,step))return;
    answers[step]=ids;
    if(!step)return draw(1);
    const submit=form.querySelector("[type=submit]");
    const message=form.querySelector(".poll-error");
    modal.dataset.pending="1";
    message.hidden=true;
    submit.textContent="Отправляем…";
    if(close)close.disabled=true;
    for(const el of [...boxes,back,submit])el.disabled=true;
    const slow=setTimeout(()=>{
      message.textContent="Ждём подтверждения. Если связь прервалась, отправка продолжится после подключения.";
      message.hidden=false;
    },8000);
    try{
      await save(answers);
    }catch{
      message.textContent="Не удалось отправить ответы. Проверьте соединение и попробуйте ещё раз.";
      message.hidden=false;
      if(close)close.disabled=false;
      back.disabled=false;
      submit.textContent="Попробовать снова";
      refresh();
      return;
    }finally{clearTimeout(slow);delete modal.dataset.pending}
    if(!modal.open)return;
    form.hidden=true;
    thanks.hidden=false;
    modal.setAttribute("aria-labelledby","poll-saved");
    thanks.querySelector("button").focus();
  };
  thanks.querySelector("h2").id="poll-saved";
  thanks.querySelector("button").onclick=()=>modal.close();
  draw(0);
  modal.showModal();
  return modal;
}
