import {steps, options, valid, icon} from "./model.js?v=20261228111000";
import {pollId, receipt, submitVote} from "./store.js?v=20261228111000";

export async function offerSurvey(F,db,auth,user){
  const uid=user.uid;
  const key="vslove-poll-"+pollId+"-"+uid;
  const current=()=>auth.currentUser?.uid===uid;
  const remember=()=>{try{localStorage.setItem(key,"1")}catch{}};
  try{if(localStorage.getItem(key))return}catch{}
  if(!current()||navigator.onLine===false||!window.HTMLDialogElement)return;
  const answered=async()=>(await F.getDocFromServer(receipt(F,db,uid))).exists();
  if(await answered()){remember();return}
  // Leave login, onboarding and open reading activities undisturbed.
  for(let i=0;i<30&&current();i++){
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
      remember();
    });
    const unsubscribe=auth.onAuthStateChanged(()=>{if(!current())modal.close()});
    modal.addEventListener("close",()=>{
      unsubscribe();
      if(current()&&!modal.dataset.pending&&!modal.dataset.failed)remember();
      modal.remove();
    },{once:true});
    return;
  }
}

export function openSurvey(save){
  const modal=document.createElement("dialog");
  modal.className="poll";
  modal.setAttribute("aria-labelledby","poll-title");
  modal.innerHTML=`
    <form>
      <header><span class="poll-tag">${icon("flame")} Опрос «В Слове»</span>
        <button type="button" class="poll-close" aria-label="Закрыть опрос">×</button></header>
      <div class="poll-step"></div>
      <h2 id="poll-title" tabindex="-1"></h2>
      <div class="poll-hint"><span></span><b aria-live="polite"></b></div>
      <div class="poll-list"></div>
      <p class="poll-error" role="alert" hidden></p>
      <footer><button type="submit" class="poll-primary" disabled>Отправить ответ</button>
      <button type="button" class="poll-skip">Пропустить</button></footer>
    </form>
    <div class="poll-thanks" hidden>
      ${icon("heart")}<h2>Спасибо за ответ!</h2>
      <p>Вы помогаете нам понять, что важно сохранить в приложении.</p>
      <button class="poll-primary">Вернуться к чтению</button>

    </div>`;
  document.body.append(modal);
  const form=modal.querySelector("form"), thanks=modal.querySelector(".poll-thanks");
  let step, boxes;
  const answers=[[],[]];
  const skip=form.querySelector(".poll-skip");
  function draw(index){
    step=index;
    form.querySelector(".poll-error").hidden=true;
    const current=steps[step];
    form.querySelector(".poll-step").textContent="Вопрос "+(step+1)+" из "+steps.length;
    form.querySelector("h2").textContent=current.title;
    form.querySelector(".poll-hint span").textContent=current.hint;
    form.querySelector(".poll-hint b").hidden=!current.limit;
    form.querySelector("[type=submit]").textContent=step?"Отправить ответы":"Далее";
    skip.textContent=step?"Назад":"Пропустить";
    const list=form.querySelector(".poll-list");
    list.innerHTML=[...options,["none",current.none]].map(([id,label,image,detail])=>
      `<label>${icon(image)}<span>${label}${detail?`<small>${detail}</small>`:""}</span><input type="checkbox" value="${id}"></label>`).join("");
    boxes=[...list.querySelectorAll("input")];
    boxes.forEach(b=>b.checked=answers[step].includes(b.value));
    list.scrollTop=0;
    refresh();
    if(modal.open)form.querySelector("h2").focus();
  }
  skip.onclick=()=>{
    if(!step)return modal.close();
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
    for(const el of [...boxes,skip,submit])el.disabled=true;
    try{
      await save(answers);
    }catch{
      modal.dataset.failed="1";
      message.textContent="Не удалось отправить ответы. Проверьте соединение и попробуйте ещё раз.";
      message.hidden=false;
      skip.disabled=false;
      submit.textContent="Попробовать снова";
      refresh();
      return;
    }finally{delete modal.dataset.pending}
    if(!modal.open)return;
    form.hidden=true;
    thanks.hidden=false;
    modal.setAttribute("aria-labelledby","poll-saved");
    thanks.querySelector("button").focus();
  };
  thanks.querySelector("h2").id="poll-saved";
  modal.querySelectorAll(".poll-close,.poll-thanks button").forEach(b=>b.onclick=()=>modal.close());
  draw(0);
  modal.showModal();
  return modal;
}
