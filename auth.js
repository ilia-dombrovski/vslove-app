import { markGoogleRedirect, restoreGoogleSession, googleSignInMode } from "./src/auth-startup.js?v=20261203-single-login";
// Вход через Google (Firebase Authentication), прогресс и друзья (Cloud Firestore).
import { usageTracker } from "./src/usage.js?v=20261227170000";
import { createSectionCounts, watchPathCard } from "./src/section-counts.js?v=2";
import { firebaseConfig } from "./firebase-config.js?v=202610031821";
import { createEncouragementService, cheerAvailability, createCheerButton } from "./src/encouragement-service.js?v=20261230111000";
import { createFriendActions, pendingFriendRequests, createCoalescedUpdate, buildFriendPreviews, friendListPhase, createProfileNavigation } from "./src/friend-actions.js?v=20261228095200";
import { createEncouragementConfig } from "./src/encouragement-config.js?v=flame-words-1";
import { createFriendLookup } from "./src/friend-lookup.js?v=refactor10";
import { mountFoldedFriends } from "./src/profile-friends.js?v=20261227234500";
import { shrinkPhoto, createProfilePhotoActions } from "./src/profile-photo.js?v=20261227-profile";
import { fKeys,fLabel,fShort,fDone,fRef,fUrl,fLit,fGlobeReadToday,fProfileReadToday,fScheduleReadToday,fLiveAhead } from "./src/friend-progress.js?v=live-pace-1";

const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
const $ = (id) => document.getElementById(id);
const OWNER_KEY = "ogonek-owner";
const SKIP_KEY = "ogonek-skip-login";
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const configured = firebaseConfig && firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("ВСТАВЬТЕ");
const O = () => window.Ogonek;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function showError(msg) { const e = $("authError"); e.textContent = msg; e.hidden = !msg; }

const ERRORS = {
  "auth/popup-closed-by-user": "Окно входа закрыто. Попробуйте ещё раз.",
  "auth/cancelled-popup-request": "Окно входа закрыто. Попробуйте ещё раз.",
  "auth/network-request-failed": "Нет связи с сервером. Проверьте интернет.",
  "auth/unauthorized-domain": "Адрес сайта не добавлен в разрешённые домены Firebase (Authentication → Settings → Authorized domains).",
  "auth/operation-not-allowed": "Вход через Google не включён в Firebase (Authentication → Sign-in method → Google)."
};
const errText = (e) => ERRORS[e && e.code] || ("Не получилось войти: " + ((e && (e.code || e.message)) || "неизвестная ошибка"));

const finishAuthStartup = () => document.documentElement.classList.remove("auth-starting");
async function main() {
  if (!O()) { finishAuthStartup(); return; }
  const top = $("loginTop");
  if (!configured) {
    const msg = "Вход не настроен: в файле firebase-config.js на GitHub ещё стоят заглушки «ВСТАВЬТЕ_API_KEY». Вставьте туда настройки из Firebase (Project settings → Your apps).";
    finishAuthStartup(); top.hidden = false;
    const note = el("div", "demo-note", "Демо-режим. " + msg);
    document.querySelector(".app").prepend(note);
    top.addEventListener("click", () => { O().toast(msg); note.scrollIntoView({ behavior: "smooth" }); });
    return;
  }
  let topAction = () => { if (top.textContent !== "Повторить подключение") location.reload(); };
  top.addEventListener("click", () => topAction());

  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + "firebase-app.js"),
    import(SDK + "firebase-auth.js"),
    import(SDK + "firebase-firestore.js")
  ]);
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) {}
  const app = initializeApp(firebaseConfig);
  // Keep the default persistence order so existing sessions still restore.
  // Load the Google iframe only for an actual popup or redirect.
  const auth = A.initializeAuth(app, {
    persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence, A.browserSessionPersistence]
  });
  auth.languageCode = "ru";
  const resolver = A.browserPopupRedirectResolver;
  const provider = new A.GoogleAuthProvider();
  // Let Google reuse its existing session; do not force a second account chooser.
  const standalone = navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  const loginMode = googleSignInMode({ standalone, hostname: location.hostname, authDomain: firebaseConfig.authDomain });
  const db = F.getFirestore(app);
  const track = usageTracker(F, db, auth);
  window.addEventListener("vslove:usage", e => track(e.detail));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) track("visit"); });
  document.addEventListener("click", e => {
    if (e.target.closest?.("a.tlink,a.nextlink,a.sref,a.xnl,a.xmread,a.mspage-name")) track("passage");
  }, true);
  const sectionCounts = createSectionCounts({
    write: (_, section) => track(section)
  });
  const refreshPathCount = watchPathCard({
    counts: sectionCounts, card: $("pathCard"),
    isSignedIn: () => !!auth.currentUser,
    isGlobeOpen: () => !!window.OgonekGlobe?.isOpen()
  });
  window.addEventListener("vslove:section-page", e => {
    sectionCounts.page(e.detail);
    refreshPathCount();
  });
  /* ---------- sign in / out ---------- */
  let redirectStorage = null;
  try { redirectStorage = window.sessionStorage; } catch (_) {}
  const googleBtn = $("googleBtn"), googleLabel = $("googleBtnLabel");
  let sessionResolved = false, signInBusy = false, signInSlow = false;
  const startupTimer = setTimeout(() => {
    // Keep the reading UI accessible without declaring the user signed out.
    if (!sessionResolved) {
      top.hidden = false;
      top.textContent = "Повторить проверку входа";
      top.title = "Проверка входа затянулась. Нажмите, чтобы повторить.";
      finishAuthStartup();
    }
  }, 12000);
  const redirect = restoreGoogleSession({
    auth, storage: redirectStorage, apiKey: firebaseConfig.apiKey,
    getRedirectResult: () => A.getRedirectResult(auth, resolver),
    reportError: e => showError(e ? errText(e) : "Google не вернул результат входа. Попробуйте ещё раз.")
  });

  googleBtn.addEventListener("click", async () => {
    if (!sessionResolved || auth.currentUser) return;
    if (signInBusy) {
      // Reload cancels a stuck attempt; never run two OAuth requests at once.
      if (signInSlow) location.reload();
      return;
    }
    showError(""); signInBusy = true; googleBtn.disabled = true;
    const slowTimer = setTimeout(() => {
      if (!signInBusy || auth.currentUser) return;
      signInSlow = true;
      googleBtn.disabled = false;
      googleLabel.textContent = "Повторить вход";
      showError("Google долго не отвечает. Завершите вход в открытом окне или нажмите «Повторить вход».");
    }, 20000);
    const startRedirect = async () => {
      markGoogleRedirect(redirectStorage, firebaseConfig.apiKey, true);
      try { await A.signInWithRedirect(auth, provider, resolver); }
      catch (error) {
        markGoogleRedirect(redirectStorage, firebaseConfig.apiKey, false);
        if (!auth.currentUser) showError(errText(error));
      }
    };
    try {
      if (loginMode === "redirect") await startRedirect();
      else await A.signInWithPopup(auth, provider, resolver);
    } catch (e) {
      // If Firebase already has a user, do not restart OAuth on a late popup error.
      if (auth.currentUser) return;
      if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(e.code)) await startRedirect();
      else showError(errText(e));
    } finally {
      clearTimeout(slowTimer);
      signInBusy = signInSlow = false;
      googleBtn.disabled = false;
      googleLabel.textContent = "Войти через Google";
    }
  });
  await redirect;
  $("skipLogin").addEventListener("click", () => { lsSet(SKIP_KEY, "1"); $("auth").hidden = true; showLoginLink(); });
  // вход и выход — только кнопкой вверху (внизу страницы ничего не показываем)
  function showLoginLink() { $("account").hidden = true; }

  /* ---------- friends ---------- */
  let me = null, myRef = null, myCode = "", myNick = "", myNameSet = false, friendUnsubs = {}, friendData = {}, myUnsub = null, myFriends = [], myFollowing = [], myFollowers = [], myDeclined = [], globeHide = false, activeProfileId = null;
  const serverVerifiedFriends = new Set();
  let friendsLoaded = false, lastPathPeople = "", friendPreviews = Object.create(null);
  const friendUnavailable = new Set();
  let friendLoadExpired = false, friendLoadTimer = null, friendOrder = [], ownProgressSettled = false;
  const requestCardsWaiting = new Set();
  const requestCardsReady = new Set();
  const friendPhase = () => !ownProgressSettled && !friendLoadExpired ? "loading" : friendListPhase(friendsLoaded, myFriends, serverVerifiedFriends, friendUnavailable, friendLoadExpired);
  const rowMarkup = new WeakMap();
  function syncStableRows(host, entries) {
    const old = new Map(Array.from(host.children).map(node=>[node.dataset.stableKey,node]));
    let cursor = host.firstElementChild;
    for (const [key, fresh] of entries) {
      const before = old.get(key), markup = fresh.outerHTML;
      let node = fresh;
      if (before && rowMarkup.get(before) === markup) node = before;
      else {
        fresh.dataset.stableKey = key; rowMarkup.set(fresh,markup);
        if (before) {
          // Preserve already decoded avatars when only the reading status changes.
          const a = before.querySelector(".favatar"), b = fresh.querySelector(".favatar");
          if (a && b && a.isEqualNode(b)) b.replaceWith(a);
          before.replaceWith(fresh);
          if (cursor === before) cursor = fresh;
        }
      }
      if (node !== cursor) host.insertBefore(node,cursor);
      cursor = node.nextElementSibling; old.delete(key);
    }
    for (const node of old.values()) node.remove();
  }
  function requestsReady(reqs) {
    for (const uid of reqs) if (!requestCardsReady.has(uid) && !requestCardsWaiting.has(uid)) {
      requestCardsWaiting.add(uid);
      const viewer = me && me.uid;
      cardOf(uid).finally(()=>{if(me && me.uid===viewer){requestCardsWaiting.delete(uid);requestCardsReady.add(uid);friendUpdates.request();}});
    }
    // A card may already be loading from search or the public directory.
    for (const uid of reqs) if (!requestCardsReady.has(uid) && cardCache[uid]) requestCardsReady.add(uid);
    return friendLoadExpired || reqs.every(uid=>requestCardsReady.has(uid));
  }
  const friendCardIndex = () => ({}); // Never republish another reader’s identity.
  const friendUpdates = createCoalescedUpdate(() => { if (!me) return; renderFriends(); if (globeList && window.OgonekGlobe && window.OgonekGlobe.isOpen()) refreshGlobeList(); publishFriendCards(); }, cb => setTimeout(cb, 50), clearTimeout);
  function publishFriendCards() {
    if (!myRef || !friendsLoaded || !fofChanged()) return;
    const fof = friendCardIndex();
    lastFof = JSON.stringify(fof);
    F.setDoc(myRef, { fof }, { merge: true }).catch(e => console.warn(e));
  }

  function randomCode() { let s = ""; const a = new Uint32Array(6); crypto.getRandomValues(a); a.forEach((n) => { s += CODE_ABC[n % CODE_ABC.length]; }); return s; }

  async function ensureProfile(user) {
    // Use the immutable user UID, not a mutable "myRef" which may change
    // if the user switches accounts while a server request is in flight.
    const profileRef = F.doc(db, "profiles", user.uid);
    // Cloud state is required before deciding whether the reader opted out
    // of the public globe. Cached data may describe an old privacy choice.
    const snap = await F.getDocFromServer(profileRef);
    if (!me || me.uid !== user.uid) return;
    const data = snap.exists() ? snap.data() : null;
    myProfile=Object.assign({},data||{});
    globeHide = hideGlobe(myProfile);
    myNick = (data && data.nick) || ""; myNameSet = !!(data && (data.nameSet || data.nick));
    if (data && data.code) myCode = data.code;
    // Start friend subscriptions independently of reading recovery.
    if (!friendsLoaded && data) {
      friendPreviews = Object.create(null);
      myFollowers = data.followers || []; myDeclined = data.declined || [];
      syncFriendSubs(data.friends || [], data.following || []);
    }
    if (data && data.code) return;
    for (let i = 0; i < 6; i++) {
      const code = randomCode(), cref = F.doc(db, "codes", code);
      const ok = await F.runTransaction(db, async (tx) => {
        const c = await tx.get(cref);
        if (c.exists()) return false;
        tx.set(cref, { uid: user.uid });
        return true;
      }).catch(() => false);
      if (ok) {
        myCode = code;
        await F.setDoc(profileRef, { code, friends: (data && data.friends) || [], name: user.displayName || "Читатель", photo: user.photoURL || "" }, { merge: true });
        return;
      }
    }
    throw new Error("Не удалось создать код");
  }

  let pubTimer = null;
  let lastFof = "";
  let presenceRevision = 0, presenceSequence = 0, presencePending = false;
  let pendingProgressWrite = null, activeProgressWrite = null;
  let lastReadingSyncError = "", lastReadingSyncAt = "";
  let progressVerified = false, profileReady = false, cloudHasPlan = false;
  // Only confirmed cloud data may decide whether onboarding is needed.
  function onboardingStatus() {
    if (!me) return "signed-out";
    if (!progressVerified || !profileReady) return "pending";
    if (myNameSet) return "returning";
    return cloudHasPlan ? "needs-name" : "new";
  }
  const audiences = { public:"Все пользователи", friends:"Только друзья", private:"Личное чтение" };
  function audienceSelect(value) {
    const select=el("select");
    select.setAttribute("aria-label","Кто видит мой профиль");
    select.style.cssText="width:100%;padding:12px;border-radius:14px;background:#1a293d;color:white;font:inherit;border:1px solid #7892ae";
    for(const [key,title] of Object.entries(audiences)) select.add(new Option(title,key));
    select.value=value;
    return select;
  }
  function hideGlobe(p) {
    return !!p.globeHide || !!p.privacy?.activity || (p.privacy?.audience || "public")!=="public";
  }
  // Remove old values as well, since the profile is written with merge.
  function redact(data,p,old) {
    const drop=k=>{data[k]=F.deleteField()};
    if(p.shelf) ["books","ministryBooks","plansDone"].forEach(drop);
    if(p.gems) ["gems","rubies"].forEach(drop);
    if(p.streak) ["streak","best"].forEach(drop);
    if(p.activity) "notes conf globeSchedule heroFlameDay flameDay plan planName paceMeta keys noPlan chosen xp level plansDone updated".split(" ").forEach(drop);
    if(p.activity||p.streak||p.gems||p.shelf) drop("awards");
    for(const k of new Set(["nt","ot",...(old.keys||[]),...(data.keys instanceof Array?data.keys:[])])){
      if(p.streak)drop(k+"Streak");
      if(p.activity)for(const suffix of ["Next","Read","Last","Ahead","Ref","Url","Label","Days"])drop(k+suffix);
    }
    return data;
  }
  async function savePrivacy(uid,p,extra={}) {
    if(me?.uid!==uid||!profileReady)throw Error("Profile unavailable");
    const batch=F.writeBatch(db);
    const update=redact({...extra,privacy:p,globeHide:!!p.globe,fof:{}},p,myProfile);
    batch.set(myRef,update,{merge:true});
    // Older rules deny this marker, so the UI cannot confirm an unprotected save.
    batch.set(F.doc(db,"privacyVersion",uid),{v:1});
    batch.delete(F.doc(db,"globe",uid));
    await batch.commit();
    if(me?.uid!==uid)return;
    myProfile={...myProfile,privacy:p,globeHide:!!p.globe};
    globeHide=hideGlobe(myProfile);
    publishSummary(true);
  }
  function openPrivacy(){
    if(!me||!profileReady)return O().toast("Дождитесь загрузки профиля");
    document.querySelector(".privacy-modal")?.remove();
    const uid=me.uid,p=myProfile.privacy||{},modal=el("div","fmodal privacy-modal"),sheet=el("div","fsheet privacy-sheet");
    sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Конфиденциальность");
    const head=el("div","fhead"),x=el("button","fclose","×"),save=el("button","btn-main","Сохранить");
    x.setAttribute("aria-label","Закрыть");x.onclick=()=>modal.remove();
    modal.addEventListener("click",e=>{if(e.target===modal&&!save.disabled)modal.remove()});
    modal.addEventListener("keydown",e=>{if(e.key==="Escape"&&!save.disabled){e.stopPropagation();modal.remove()}});
    head.append(el("h2",null,"Конфиденциальность"),x);
    const audience=audienceSelect(p.audience||"public"),note=el("p","hint"),fields=el("div"),inputs={};
    sheet.append(head,el("strong",null,"Кто видит мой профиль"),audience,note,fields,el("p","hint","Общедоступная статистика показывает число действий и аккаунтов по дням без имён. Для подсчёта у аккаунта хранится только последний активный день и список использованных тогда функций."),save);
    for(const [key,label] of Object.entries({streak:"Серия и рекорд",shelf:"Книжная полка",gems:"Драгоценные камни",activity:"Активность чтения и Путь",globe:"Показывать на Глобусе",city:"Мой город для друзей"})){
      const row=el("label"),box=inputs[key]=el("input");
      row.style.cssText="display:flex;justify-content:space-between;align-items:center;padding:11px 0";
      box.type="checkbox";box.checked=key==="globe"?!myProfile.globeHide:!p[key];box.style.cssText="width:21px;height:21px;accent-color:#69bdff";
      row.append(label,box);fields.append(row);
    }
    function refresh(){
      fields.hidden=audience.value==="private";
      note.textContent=fields.hidden?"Ваш профиль виден только вам. Заявки и воодушевления отключены. Участники ваших групп по-прежнему видят вас в группе.":audience.value==="friends"?"Другие читатели могут найти вас по коду или почте и увидеть имя и фото. На общем Глобусе вас не будет.":"Выберите, что показывать другим читателям. Без активности профиль не появится на Глобусе.";
      inputs.globe.parentElement.hidden=audience.value!=="public"||!inputs.activity.checked;
      inputs.globe.parentElement.style.display=inputs.globe.parentElement.hidden?"none":"flex";
    }
    audience.onchange=inputs.activity.onchange=refresh;refresh();
    save.onclick=async()=>{
      save.disabled=x.disabled=true;save.textContent="Сохраняю…";
      try{
        const settings={audience:audience.value};
        for(const [key,box] of Object.entries(inputs))settings[key]=!box.checked;
        await savePrivacy(uid,settings);modal.remove();O().toast("Настройки сохранены");
      }catch(e){save.disabled=x.disabled=false;save.textContent="Повторить";note.textContent="Не удалось сохранить. Проверьте подключение и повторите попытку."}
    };
    modal.append(sheet);document.body.append(modal);audience.focus();
  }
  function hasSavedPlan(s) {
    if (!s) return false;
    const hasReads = p => !!(p && ((p.nt && (p.nt.read?.length || p.nt.log?.length)) ||
      (p.ot && (p.ot.read?.length || p.ot.log?.length))));
    return !!(s.planChosen || (s.schedDef?.id && s.schedDef.id !== "spb") ||
      Object.keys(s.myScheds || {}).length || hasReads(s) ||
      Object.values(s.plans || {}).some(hasReads) || s.conf?.log?.length ||
      s.hist?.length || s.finished?.length || s.frzDays?.length || s.comp?.length);
  }
  let surveyUser = null;
  function checkSurvey(){
    if (location.hostname !== "bible-fire.ru" || !me || me !== auth.currentUser ||
        surveyUser === me || navigator.onLine === false || onboardingStatus() !== "returning") return;
    const user = surveyUser = me;
    import("./survey/survey.js?v=20261228114000")
      .then(({offerSurvey})=>offerSurvey(F,db,auth,user))
      .catch(()=>{ if(surveyUser === user) surveyUser = null; });
  }
  window.addEventListener("online",checkSurvey);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkSurvey()});
  function notifyOnboarding(){
    window.dispatchEvent(new Event("og-auth"));
    checkSurvey();
  }
  let progressRecoveryBusy = false, profileRecoveryBusy = false;
  function fofChanged() {
    const fof = friendCardIndex();
    return JSON.stringify(fof) !== lastFof;
  }
  // Keep the entire unsent reading snapshot per account, not just a flag.
  // The token prevents an older tab's acknowledgement from clearing newer work.
  const progressPendingKey = uid => "ogonek-reading-pending-" + uid;
  function savedPendingProgress(uid) {
    try {
      const marker = lsGet(progressPendingKey(uid));
      const entry = JSON.parse(marker || "null");
      if (entry && typeof entry.token === "string" && entry.state && typeof entry.state === "object")
        return {uid, state:entry.state, marker};
    } catch (e) {}
    return null;
  }
  function rememberPendingProgress(uid, state) {
    const marker = JSON.stringify({token:Date.now()+"-"+Math.random().toString(36).slice(2),state});
    lsSet(progressPendingKey(uid),marker);
    return {uid,state,marker};
  }
  function choosePendingProgress(local, remote, uid) {
    const saved=savedPendingProgress(uid);
    return saved ? saved.state : preferLocalProgress(local,remote,uid) ? local : null;
  }
  function preferLocalProgress(local, remote, uid) {
    if (!local || !remote) return false;
    const plan = x => String((x.schedDef && x.schedDef.id) || x.sched || "spb");
    if (plan(local) !== plan(remote)) return false;
    if (lsGet(progressPendingKey(uid)) === "1" || savedPendingProgress(uid)) return true;
    // Without an explicit pending write, verify ALL schedules. Never replace
    // a newer personal schedule or resurrect a removed historical mark.
    const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?
      Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
    const lp=local.plans||{},rp=remote.plans||{};
    const ids=Object.keys(lp).sort();
    if (JSON.stringify(ids)!==JSON.stringify(Object.keys(rp).sort())) return false;
    const tracks=[[local,remote]];
    for (const id of ids) {
      if (JSON.stringify(canonical(lp[id]?.def||null))!==JSON.stringify(canonical(rp[id]?.def||null))) return false;
      tracks.push([lp[id],rp[id]]);
    }
    const keys=["nt","ot"], read=(s,k)=>new Set(s?.[k]?.read||[]);
    let additions=0;
    for (const [l,r] of tracks) for (const k of keys) {
      const lr=read(l,k),rr=read(r,k);
      if ([...rr].some(p=>!lr.has(p))) return false;
      for (const p of lr) if (!rr.has(p)) {
        if (!(l?.[k]?.log||[]).some(e=>e&&e.p===p&&e.d===O().today())) return false;
        additions++;
      }
    }
    return additions>0;
  }
  // имя, которое видят друзья: своё (если задано) или из Google
  const myName = () => (myNick || (me && me.displayName) || "Читатель").slice(0, 40);
  function setTopName() { if (me) top.textContent = myName().split(" ")[0]; }
  // Publish the friend profile and the public globe as ONE Firestore commit.
  // Otherwise the flame can show today while the friend still sees Genesis.
  async function commitReadingPresence(s, profileUpdate, progressState) {
    const uid = me && me.uid;
    if (!uid || !myRef) return false;
    const profileRef = myRef, globeRef = F.doc(db, "globe", uid), progressRef = F.doc(db, "users", uid);
    const visible = !globeHide && !hideGlobe(myProfile), initial = globeDoc(s);
    const commit = (globeData) => {
      const batch = F.writeBatch(db);
      // Persist the actual private progress and its public representations as
      // one Firestore transaction. Previously /users could stay on Genesis
      // while /profiles or /globe had already advanced to Exodus.
      if (progressState) batch.set(progressRef, progressState);
      batch.set(profileRef, profileUpdate, { merge: true });
      if (visible) batch.set(globeRef, globeData);
      else batch.delete(globeRef);
      return batch.commit();
    };
    try {
      await commit(initial);
      lastReadingSyncError = "";
      lastReadingSyncAt = new Date().toLocaleTimeString("ru-RU");
      return true;
    } catch (first) {
      // Keep the existing backwards-compatible fallback if an old photo or
      // verse note is rejected by the globe's stricter public document rules.
      if (visible) {
        const reduced = Object.assign({}, initial);
        if (String(reduced.photo || "").length > 500)
          reduced.photo = (me && me.photoURL || "").slice(0, 500);
        try {
          await commit(reduced);
          lastReadingSyncError = "";
          lastReadingSyncAt = new Date().toLocaleTimeString("ru-RU");
          return true;
        } catch (second) {
          delete reduced.note;
          delete reduced.nd;
          try {
            await commit(reduced);
            lastReadingSyncError = "";
            lastReadingSyncAt = new Date().toLocaleTimeString("ru-RU");
            return true;
          } catch (third) {
            // Include a short SDK explanation in the user's read-only sync
            // diagnostics; a bare "invalid-argument" hid unsupported fields.
            lastReadingSyncError = (
              String((third && third.code) || "unknown") + ": " +
              String((third && third.message) || "")
            ).slice(0, 250);
            console.warn("Unable to commit profile and globe together", third);
          }
        }
      } else {
        lastReadingSyncError = String((first && (first.code || first.message)) || "unknown").slice(0, 120);
        console.warn("Unable to commit hidden profile and globe together", first);
      }
      // A rejected PUBLIC profile/globe must never prevent private reading
      // from being saved. Even if public presentation is invalid, keep the
      // actual marks, archive and shelf in the owner's account.
      if (progressState && me?.uid === uid) {
        try {
          await F.setDoc(progressRef,progressState);
          lastReadingSyncAt = new Date().toLocaleTimeString("ru-RU");
          O().toast("Отметка сохранена в аккаунте. Обновление у друзей повторится позже.");
          return "private-only";
        } catch (e) {
          lastReadingSyncError=String(e?.code||e?.message||"private-write-failed").slice(0,250);
        }
      }
      if (me && me.uid === uid) O().toast("Отметка сохранена на телефоне, но не синхронизирована с аккаунтом. Проверьте интернет.");
      return false;
    }
  }

  function publishSummary(immediate = false, progressState = null) {
    // A failed startup read must never replace a current cloud profile with
    // yesterday's locally cached progress, nor reveal a previously hidden globe.
    const sequence = ++presenceSequence;
    presencePending = true;
    clearTimeout(pubTimer);
    const publish = () => {
      // Private progress can be safely stored after its own server read,
      // even when the social profile hasn't loaded. Do not publish a public
      // profile until its privacy settings are known.
      if (me && progressVerified && !profileReady && progressState) {
        const uid=me.uid;
        return F.setDoc(F.doc(db,"users",uid),progressState).then(()=>{
          lastReadingSyncAt=new Date().toLocaleTimeString("ru-RU");
          presencePending=true;
          return "private-only";
        }).catch(e=>{lastReadingSyncError=String(e?.code||e?.message||"private-write-failed").slice(0,250);return false});
      }
      if (!me || !myRef || !progressVerified || !profileReady) {
        lastReadingSyncError = !me ? "not-signed-in" :
          !progressVerified ? "progress-not-loaded" :
          !profileReady ? "profile-not-loaded" : "profile-ref-missing";
        return Promise.resolve(false);
      }
      const publisherUid = me.uid;
      const s = O().summary();
      // имена и фото моих друзей — чтобы мои друзья видели, кто у меня в друзьях
      const fof = friendCardIndex();
      lastFof = JSON.stringify(fof);
      const profileUpdate = Object.assign(s, { flameDay: fLit(s, O().today()) ? O().today() : "", fof, name: myName(), photo: myPhoto(), updated: F.serverTimestamp() });
      if (myCode) profileUpdate.code = myCode; // never erase codes when initialization fails
      // A single atomic batch prevents today's globe flame from getting ahead
      // of yesterday's reading chapters in the friend-facing profile.
      const filtered = myProfile.privacy ? redact({...profileUpdate},myProfile.privacy,myProfile) : profileUpdate;
      const commitPending = commitReadingPresence(s, filtered, progressState);
      F.setDoc(F.doc(db, "cards", publisherUid), { name: myName(), photo: myPhoto() }).catch((e) => console.warn(e));
      return commitPending.then((ok) => {
        if (me && me.uid === publisherUid && sequence === presenceSequence) {
          presencePending = ok !== true;
        }
        return ok;
      });
    };
    // Persist the event immediately so iOS does not suspend a pending timer.
    if (immediate) return publish();
    pubTimer = setTimeout(publish, 1200);
  }

  function retryProgressWrite() {
    const pending = pendingProgressWrite;
    if (!pending || !me || me.uid !== pending.uid) return publishSummary(true);
    // All full private snapshots, including retries, run in order. A newer
    // save is coalesced while an older batch is still in flight; the old
    // batch can never finish/retry after that newer save.
    if (activeProgressWrite) {
      if (activeProgressWrite.pending===pending) return activeProgressWrite.promise;
      return activeProgressWrite.promise.then(()=>me?.uid===pending.uid ? retryProgressWrite() : false);
    }
    const active={pending,promise:null};
    activeProgressWrite=active;
    active.promise=Promise.resolve(publishSummary(true,pending.state)).then(ok=>{
      if (ok && pendingProgressWrite===pending && me?.uid===pending.uid) {
        pendingProgressWrite=null;
        if (lsGet(progressPendingKey(pending.uid))===pending.marker)
          lsSet(progressPendingKey(pending.uid),null);
      }
      return !!ok;
    }).finally(()=>{if(activeProgressWrite===active)activeProgressWrite=null});
    return active.promise;
  }
  function queueProgressWrite(progressSnapshot) {
    if (!me) return Promise.resolve(false);
    presenceRevision++;
    pendingProgressWrite=rememberPendingProgress(me.uid,progressSnapshot);
    return retryProgressWrite();
  }

  // друг ищется по коду (6 знаков), по почте Google или по ID
  const findFriendUid=createFriendLookup(F,db);

  async function addFriendByCode(input) {
    const raw = (input || "").trim();
    if (!raw) { O().toast("Введите код, почту или ID друга"); return; }
    try {
      const fuid = await findFriendUid(raw);
      if (fuid === undefined) { O().toast("Введите код из 6 знаков, почту Google или ID друга"); return; }
      if (!fuid) { O().toast(raw.includes("@") ? "Человек с такой почтой ещё не входил в приложение «В Слове»" : "Код не найден. Проверьте его ещё раз."); return; }
      if (fuid === me.uid) { O().toast("Это вы сами"); return; }
      $("friendCode").value = "";
      openProfile(fuid); // сначала профиль — решите, добавлять ли
    } catch (e) { console.warn(e); O().toast("Не удалось добавить друга. Проверьте код или почту."); }
  }

  const {addFriendUid,acceptRequest,declineRequest,removeFriend,unfollow}=createFriendActions({F,db,O,getContext:()=>({me,myRef,myFriends,myFollowing,myFollowers,myProfile}),openPrivacy});

  // подписка на профили: друзья и те, на кого я подписан
  function syncFriendSubs(friends, following) {
    myFriends = [...new Set(friends)]; myFollowing = [...new Set(following)];
    const list = [...new Set(myFriends.concat(myFollowing))], ids = new Set(list);
    const viewer = me && me.uid;
    friendPreviews = buildFriendPreviews(myFriends, friendData, friendPreviews);
    Object.keys(friendUnsubs).forEach((uid) => { if (!ids.has(uid)) { friendUnsubs[uid](); delete friendUnsubs[uid]; delete friendData[uid]; serverVerifiedFriends.delete(uid); friendUnavailable.delete(uid); } });
    list.forEach((uid) => {
      if (friendUnsubs[uid]) return;
      friendUnsubs[uid] = F.onSnapshot(F.doc(db, "profiles", uid), {includeMetadataChanges:true},
        (snap) => {
          if (!me || me.uid !== viewer || !friendUnsubs[uid]) return;
          // An older cached snapshot must not replace a profile already
          // confirmed from Firestore's server on this phone.
          if (snap.metadata?.fromCache) return;
          if (snap.metadata && !snap.metadata.fromCache) serverVerifiedFriends.add(uid);
          const before = friendData[uid];
          if (snap.exists()) { friendData[uid] = snap.data(); friendUnavailable.delete(uid); }
          else if (!snap.metadata.fromCache) { delete friendData[uid]; friendUnavailable.add(uid); }
          friendUpdates.request();
          // Refresh an open friend's profile instead of leaving a frozen snapshot.
          if (activeProfileId === uid && JSON.stringify(before) !== JSON.stringify(friendData[uid]) && document.querySelector(".fmodal")) {
            openProfile(uid, false, true);
          }
          // Render and publish the friend cards once per burst of snapshots.
        },
        (e) => { if (!me || me.uid !== viewer || !friendUnsubs[uid]) return; if(e.code==="permission-denied"){
            delete friendPreviews[uid];delete cardCache[uid];serverVerifiedFriends.delete(uid);
            if(activeProfileId===uid)closeProfile();
            delete globeReadCache[uid];
            if(friendUnsubs[uid]){friendUnsubs[uid]();delete friendUnsubs[uid]}
          }
          console.warn("Friend subscription failed", e); delete friendData[uid]; friendUnavailable.add(uid); friendUpdates.request(); });
    });
    friendsLoaded = true;
    friendUpdates.request();
  }
  const pendingRequests = () => pendingFriendRequests(myFollowers, myFriends, myDeclined, me && me.uid);
  const cardCache = Object.create(null), cardPending = Object.create(null);
  async function cardOf(uid) {
    
    if (cardPending[uid]) return cardPending[uid];
    const request = (async () => {
      try { const sn = await F.getDocFromServer(F.doc(db, "cards", uid)); if (sn.exists()) return (cardCache[uid] = sn.data()); }
      catch (e) {}
      return {};
    })();
    cardPending[uid] = request;
    try { return await request; } finally { if (cardPending[uid] === request) delete cardPending[uid]; }
  }

  const flameSvg = window.OgonekProgressVisual.flameSvg;
  /* ---------- воодушевление и приглашение почитать вместе ---------- */
  const {CHEERS,INVITES,KIND,kindOf}=createEncouragementConfig();
  const {sentTodaySet,sentToday,left,markSent,litToday,readAnyToday,canCheer,canInvite,sendMsg}=createEncouragementService({syncReading:()=>publishSummary(true),notifyPush:async (recipient,id)=>{
    if (!me || location.origin !== "https://bible-fire.ru") return;
    const token=await me.getIdToken();
    await fetch("https://push.bible-fire.ru/api/friend-push",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({recipient,id}),keepalive:true,credentials:"omit"});
  },KIND,lsGet,lsSet,O,F,db,fLit,fProfileReadToday,getProfile:()=>myProfile,setProfile:v=>{myProfile=v},getRef:()=>myRef,getMe:()=>me,myName,myPhoto});

  function actionButton(uid, d, kind) {
    const K = KIND[kind], b = el("button", "cheerbtn" + (kind === "invite" ? " invitebtn" : "")); b.type = "button";
    const sent = sentToday(uid, kind), full = !sent && left(kind) === 0;
    b.append(kind === "invite" ? bookSvg() : flameSvg(true), document.createTextNode(sent ? K.done : full ? K.full : K.btn));
    b.disabled = sent || full;
    b.addEventListener("click", (e) => { e.stopPropagation(); openPicker(uid, d, kind); });
    b.addEventListener("keydown", (e) => e.stopPropagation());
    return b;
  }
  // пол: братья — братьям, сёстры — сёстрам; пока кто-то не выбрал пол — как раньше
  const myG = () => { try { return (window.ogGender && window.ogGender()) || ""; } catch (e) { return ""; } };
  const sameSex = (d) => { const g = myG(), h = d && d.gender; return !g || !h || g === h; };
  function compactFriendAction(uid, d, compact = true) {
    if (!me || !d) return null;
    const state = cheerAvailability({
      isFriend: uid !== me.uid && myFriends.includes(uid),
      recipient: d, sender: myProfile, sameSex: sameSex(d),
      recipientRead: profileReadToday(d, uid, O().today()),
      senderRead: litToday(O().summary())
    });
    const sent = sentToday(uid, "cheer");
    return createCheerButton({state, compact, K:KIND.cheer, sent,
      full:!sent && left("cheer") === 0, name:d.name, flameSvg,
      onPick:()=>openPicker(uid,d,"cheer"),
      onBlocked:message=>O().toast(message)});
  }
  function friendInvite(uid, d) {
    if (!me || !d || myProfile.privacy?.audience==="private" || myProfile.privacy?.activity ||
        d.privacy?.audience==="private" || d.privacy?.activity || !sameSex(d) ||
        profileReadToday(d, uid, O().today()) || !canInvite(d)) return null;
    return actionButton(uid,d,"invite");
  }
  function bookSvg() {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>';
    return s;
  }

  function openPicker(uid, d, kind) {
    const K = KIND[kind];
    if (!sentToday(uid, kind) && left(kind) === 0) { O().toast(K.full); return; }
    closeProfile();
    const modal = el("div", "fmodal"), sheet = el("div", "fsheet");
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => { if (e.target === modal) closeProfile(); });
    document.addEventListener("keydown", escClose);
    const head = el("div", "fhead"), ht = el("div");
    ht.append(el("h2", null, K.title), el("div", "hint", (d.name || "Друг") + " получит уведомление"));
    const x = el("button", "fclose", "×"); x.type = "button"; x.setAttribute("aria-label", "Закрыть"); x.addEventListener("click", closeProfile);
    head.append(avatarEl(d.name, d.photo, 64), ht, x);
    const list = el("div", "cheerlist");
    K.list.forEach((txt, i) => {
      const o = el("button", "cheeropt", txt); o.type = "button";
      o.addEventListener("click", async () => {
        const buttons = list.querySelectorAll("button");
        buttons.forEach(b => b.disabled = true);
        note.textContent = "Отправляем…";
        const slow = setTimeout(() => { note.textContent = "Ждём ответа сервера. Окно можно закрыть."; }, 5000);
        let ok = false;
        try {
          ok = await sendMsg(uid, i, kind, message => {
            if (modal.isConnected) note.textContent = message;
            else O().toast(message);
          });
        } catch (e) {
          console.warn(e);
          note.textContent = "Ошибка при отправке. Попробуйте ещё раз.";
        } finally {
          clearTimeout(slow);
          if (!ok) buttons.forEach(b => b.disabled = false);
        }
        if (!ok) return;
        if (modal.isConnected) closeProfile();
        renderFriends();
        if (kind === "cheer" || kind === "invite") track(kind);
        try { navigator.vibrate?.([30, 40, 30]); } catch {}
      });
      list.append(o);
    });
    const note = el("p", "hint", K.rule(left(kind))); note.style.margin = "0"; note.setAttribute("role","status");
    sheet.append(head, note, el("span", "label", "Выберите слова"), list);
    modal.append(sheet); document.body.append(modal); list.querySelector("button").focus();
  }

  // входящие: показываем по одному
  let inboxUnsub = null, cheerQueue = [], cheerShown = null;
  const seenCheers = new Set();
  function listenCheers() {
    if (inboxUnsub) inboxUnsub();
    inboxUnsub = F.onSnapshot(F.collection(db, "cheers", me.uid, "inbox"), (qs) => {
      const fresh = [];
      qs.forEach((docSnap) => {
        const c = docSnap.data();
        if (seenCheers.has(docSnap.id)) return;
        seenCheers.add(docSnap.id);
        fresh.push({ id: docSnap.id, ...c });
      });
      fresh.sort((a, b) => String(a.day).localeCompare(String(b.day)));
      fresh.forEach((c) => { cheerQueue.push(c); systemNotify(c); });
      showNextCheer();
    }, (e) => console.warn(e));
  }
  const msgText = (c) => { const L = KIND[kindOf(c)].list; return L[c.msg] || L[0]; };

  function systemNotify(c) {
    if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
    try { if (O().ntLoad && !O().ntLoad().friends) return; } catch (e) {} // «От друзей» выключено в настройках уведомлений
    const title = (c.name || "Друг") + " " + KIND[kindOf(c)].verb;
    const opts = { body: msgText(c), icon: "icon-192.png", tag: "cheer-" + c.id, lang: "ru" };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts)).catch(() => { try { new Notification(title, opts); } catch (e) {} });
    } else { try { new Notification(title, opts); } catch (e) {} }
  }

  function showNextCheer() {
    if (cheerShown || !cheerQueue.length) return;
    if (document.querySelector(".fmodal")) { setTimeout(showNextCheer, 1500); return; }
    const c = cheerQueue.shift(); cheerShown = c;
    const inv = kindOf(c) === "invite";
    const modal = el("div", "fmodal"), sheet = el("div", "fsheet cheerin");
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    const from = el("div", "from"); from.append(avatarEl(c.name, c.photo, 36), el("span", null, (c.name || "Друг") + " " + KIND[kindOf(c)].verb));
    const fl = flameSvg(true);
    const q = el("blockquote", null, "«" + msgText(c) + "»");
    const acts = el("div", "acts");
    const ck = kindOf(c), isConf = ck === "conf" || ck === "confjoin";
    const lit = isConf ? false : litToday(O().summary());
    const go = el("button", "btn-main", isConf ? (ck === "confjoin" ? "Присоединиться" : "Открыть челлендж") : lit ? "Спасибо!" : inv ? "Читать вместе" : "Зажечь пламя"); go.type = "button";
    acts.append(go);
    const done = () => {
      modal.remove(); document.removeEventListener("keydown", esc);
      F.deleteDoc(F.doc(db, "cheers", me.uid, "inbox", c.id)).catch((e) => console.warn(e));
      cheerShown = null; setTimeout(showNextCheer, 400);
    };
    const esc = (e) => { if (e.key === "Escape") done(); };
    document.addEventListener("keydown", esc);
    go.addEventListener("click", () => { done(); if (isConf && window.confGo) { window.confGo(ck === "confjoin"); return; } if (!lit) window.scrollTo({ top: 0, behavior: "smooth" }); });
    if (!lit) { const later = el("button", "linkbtn", "Позже"); later.type = "button"; later.addEventListener("click", done); acts.append(later); }
    sheet.append(fl, from, q, acts);
    modal.append(sheet); document.body.append(modal); go.focus();
    try { navigator.vibrate && navigator.vibrate([60, 40, 60, 40, 140]); } catch (e) {}
  }

  // одно согласие на всё: воодушевления и приглашения от друзей + напоминания
  function bellButton() {
    if (!("Notification" in window) || Notification.permission !== "default") return null;
    const b = el("button", "linkbtn bellbtn", "🔔 Включить уведомления: напоминания и воодушевления от друзей");
    b.type = "button";
    b.addEventListener("click", async () => {
      let perm = "default"; try { perm = await Notification.requestPermission(); } catch (e) {}
      if (perm === "granted") {
        lsSet(REMIND_KEY, "1");
        if (await refreshPush()) O().toast("Уведомления включены");
        else O().toast("Подписка не зарегистрировалась. Откройте настройки уведомлений и повторите проверку.");
      }
      renderFriends();
    });
    return b;
  }

  function fmtAhead(n) { return !Number.isFinite(n) ? "нет свежих данных" : n > 0 ? "+" + n + " " + O().daysWord(n) : n < 0 ? "−" + Math.abs(n) + " " + O().daysWord(Math.abs(n)) : "по плану"; }
  function shortPassageLabel(label) {
    return ({"Новый Завет":"НЗ","Ветхий Завет":"ВЗ"})[label] || label || "Отрывок";
  }
  function validReadingUrl(url) {
    try { const u = new URL(url); return u.protocol === "https:" ? u.href : ""; } catch (_) { return ""; }
  }
  function appendReadingRef(target, ref, url) {
    const safe = validReadingUrl(url) || (O().urlOfRef && validReadingUrl(O().urlOfRef(ref)));
    if (safe) { const a = el("a", null, ref); a.href = safe; a.target = "_blank"; a.rel = "noopener"; target.append(a); }
    else target.append(el("b", null, ref));
  }

  // У старых профилей выбранное Жизнеизучение может скрыть активный план Библии.
  function readingSchedule(d) {
    const chosen = d.globeSchedule;
    const G = window.OgonekGlobe;
    if (!G || !chosen || d.noPlan === true || d.paceMeta?.daily === false ||
        chosen.passages?.some(p => G.bookIndex(p?.ref) >= 0)) return chosen;
    const passages = fKeys(d).filter(k => !fDone(d, k) && G.bookIndex(d[k + "Ref"]) >= 0)
      .map(k => ({key:k, ref:d[k + "Ref"], url:fUrl(d,k), label:fLabel(d,k), last:d[k + "Last"] || ""}));
    return passages.length ? {name:d.planName || "Библия", passages} : chosen;
  }
  function friendRow(d, isMe, uid) {
    const t = O().today(), row = el("div", "friend" + (isMe ? " me" : ""));
    const av = el("div", "favatar");
    if (d.photo) { const img = document.createElement("img"); img.loading = "lazy"; img.decoding = "async"; img.src = d.photo; img.alt = ""; img.referrerPolicy = "no-referrer"; img.width = 40; img.height = 40; av.append(img); }
    else av.textContent = (d.name || "?").trim().charAt(0).toUpperCase();
    const mid = el("div"); mid.style.minWidth = "0";
    mid.append(el("div", "fname", isMe ? "Вы" : (d.name || "Читатель")));
    const lit = profileReadToday(d, isMe ? me.uid : uid, t);
    if(!d.privacy?.activity)fKeys(d).forEach((k) => {
      const line = el("div", "fline");
      const readToday = d[k + "Last"] === t;
      line.append(el("span", null, fShort(d, k) + ": " + (fDone(d, k) ? "пройден" : fRef(d, k))));
      const st = el("span", readToday ? "ok" : null, readToday ? "✓" : "—"); st.title = readToday ? "Прочитано сегодня" : "Сегодня ещё не читал(а)"; line.append(st);
      mid.append(line);
    });
    const right = el("div", "fstreak");
    right.append(flameSvg(lit), el("span", null, String(d.streak || 0)));
    right.setAttribute("aria-label", "Серия: " + (d.streak || 0) + " " + O().daysWord(d.streak || 0));
    row.append(av, mid);if(!d.privacy?.streak)row.append(right);
    // Keep the compact action separate from the profile's keyboard target.
    const action = !isMe && compactFriendAction(uid, d);
    const open = () => openProfile(isMe ? "me" : uid);
    const title = isMe ? "Мой профиль" : "Открыть профиль";
    row.title = title;
    row.addEventListener("click", (e) => { if (!e.target.closest("button")) open(); });
    if (action) {
      row.classList.add("friend-with-cheer");
      row.setAttribute("role", "group");
      mid.tabIndex = 0; mid.setAttribute("role", "button"); mid.setAttribute("aria-label", title + " · " + (d.name || "Читатель"));
      mid.addEventListener("keydown", (e) => { if(e.key === "Enter" || e.key === " "){e.preventDefault();open();} });
      const side = el("div", "friend-cheer-side");
      row.append(side);
      if (!d.privacy?.streak) side.append(right);
      side.append(action);
    } else {
      row.tabIndex = 0; row.setAttribute("role", "button");
      row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    }
    return row;
  }

  /* ---------- profile screen ---------- */
  let myProfile = {};
  // своё фото: загруженное с телефона (profiles.photoX, маленький JPEG data:) или фото Google
  function myPhoto() { return (myProfile && myProfile.photoX) || (me && me.photoURL) || ""; }
  function myPhotoS() { return (myProfile && myProfile.photoX && myProfile.photoS) || (me && me.photoURL) || ""; }
  function myPhotoHQ() { return (myProfile && myProfile.photoX && myProfile.photoHQ) || ""; }
  // фото с телефона: квадрат size×size JPEG, не длиннее maxLen знаков
  async function saveMyPhoto(ph) {
    ph = ph || { thumb: "", big: "", small: "" };
    const user = me;
    const photo = ph.thumb || user.photoURL || "";
    await F.setDoc(myRef, { photoX: ph.thumb, photoHQ: ph.big, photoS: ph.small, photo }, { merge: true });
    if (me?.uid !== user.uid) return false;
    myProfile = Object.assign({}, myProfile, { photoX: ph.thumb, photoHQ: ph.big, photoS: ph.small });
    await F.setDoc(F.doc(db, "cards", user.uid), { name: myName(), photo }).catch((e) => console.warn(e));
    if (me?.uid !== user.uid) return false;
    O().setMyPhoto(myPhoto()); publishSummary(); renderFriends();
    return true;
  }
  function avatarEl(name, photo, size, hq, tag = "div") {
    const av = el(tag, "favatar");
    if (tag === "button") av.type = "button";
    if (photo) { const img = document.createElement("img"); img.loading = "lazy"; img.decoding = "async"; img.src = photo; img.alt = ""; img.referrerPolicy = "no-referrer"; img.width = size; img.height = size; if (hq) img.dataset.hq = hq; av.append(img); }
    else av.textContent = (name || "?").trim().charAt(0).toUpperCase();
    return av;
  }
  const profileNavigation = createProfileNavigation();
  let coveredDirectory = null;
  function coverDirectory() {
    const modal = document.querySelector(".fall");
    if (!allOpen || !modal) return;
    if (coveredDirectory && coveredDirectory.modal === modal) return;
    const sheet = modal.querySelector(".fsheet");
    coveredDirectory = {modal, sheet, scrollTop:sheet ? sheet.scrollTop : 0};
    modal.classList.add("directory-covered");
    modal.setAttribute("aria-hidden","true"); modal.inert = true;
  }
  function uncoverDirectory() {
    const saved = coveredDirectory; coveredDirectory = null;
    if (!saved || !saved.modal.isConnected) return;
    saved.modal.classList.remove("directory-covered");
    saved.modal.removeAttribute("aria-hidden"); saved.modal.inert = false;
    if (saved.sheet) saved.sheet.scrollTop = saved.scrollTop;
  }
  let profileLocalityCleanup=null;
  function stopProfileLocality(){if(profileLocalityCleanup){profileLocalityCleanup();profileLocalityCleanup=null;}}
  function closeProfile() {
    stopProfileLocality();
    profileNavigation.cancel();
    const m = document.querySelector(".fmodal:not(.fall):not(.privacy-modal)");
    if (m) m.remove();
    activeProfileId = null;
    document.removeEventListener("keydown", escClose);
    uncoverDirectory();
  }
  function escClose(e) { if (e.key === "Escape") closeProfile(); }

  async function openProfile(id, edit, skipRefresh, preview) {
    if (!me) return;
    const viewerUid = me.uid;
    const isMe = id === "me" || id === viewerUid;
    let d = isMe ? Object.assign(O().summary(), { name: myName(), photo: myPhoto(), about: myProfile.about || "", friends: myFriends }) : friendData[id];
    let loadingModal = null, loadingStatus = null;
    if (!skipRefresh) {
      closeProfile();
      if (!isMe) {
        const known = {}; // Do not display stale identity before the server authorizes access.
        loadingModal = el("div","fmodal profile-opening");
        const shell = el("div","fsheet");
        shell.setAttribute("role","dialog"); shell.setAttribute("aria-modal","true");
        shell.setAttribute("aria-busy","true");
        const head = el("div","fhead"), title = el("h2",null,known.name || "Читатель");
        const x = el("button","fclose","×"); x.type="button"; x.setAttribute("aria-label","Закрыть"); x.addEventListener("click",closeProfile);
        head.append(avatarEl(known.name,known.photo,64),title,x);
        loadingStatus = el("p","hint friends-loading","Загрузка профиля…"); loadingStatus.setAttribute("role","status");
        shell.append(head,loadingStatus); loadingModal.append(shell);
        loadingModal.addEventListener("click",e=>{if(e.target===loadingModal)closeProfile();});
        document.body.append(loadingModal);
        document.addEventListener("keydown",escClose);
      }
      // Keep the original directory, its tab, search and scroll position.
      if(allOpen) coverDirectory();
    } else if (activeProfileId !== id && !isMe) return;
    const token = profileNavigation.begin();
    const current = () => !!me && me.uid===viewerUid && profileNavigation.current(token);
    const failed = message => {
      if(!current())return;
      if(loadingModal && loadingStatus) {
        loadingModal.querySelector(".fsheet").setAttribute("aria-busy","false");
        loadingStatus.textContent=message;
        const retry=el("button","btn","Повторить");retry.type="button";
        retry.addEventListener("click",()=>openProfile(id,edit,false,preview));
        loadingStatus.after(retry);
      } else O().toast(message);
    };
    if (!isMe && !skipRefresh) {
      // Friend's reading must come from the actual server before showing
      // a chapter number. The local onSnapshot cache may be days behind.
      try {
        const ref = F.doc(db, "profiles", id);
        const snap = await (F.getDocFromServer ? F.getDocFromServer(ref) : F.getDoc(ref));
        if (!current()) return;
        if (snap.exists()) {
          d = snap.data();
          friendData[id] = d;
          serverVerifiedFriends.add(id);
          renderFriends();
          refreshGlobeList();
        } else {
          failed("Профиль пока недоступен.");
          return;
        }
      } catch (e) {
        console.warn("Could not verify live friend profile", e);
        if (!current()) return;
        failed(e.code==="permission-denied"?"Профиль закрыт или недоступен.":"Не удалось загрузить профиль. Проверьте интернет.");
        return;
      }
    } else if (!d) { // fallback for a profile outside the friends list
      try {
        const ref = F.doc(db, "profiles", id);
        const sn = await (F.getDocFromServer ? F.getDocFromServer(ref) : F.getDoc(ref));
        if (!current()) return;
        d = sn.exists() ? sn.data() : null;
      } catch (e) { console.warn(e); }
      if (!d) { failed("Профиль закрыт или недоступен."); return; }
    }
    if (!current()) return;
    const previousModal = loadingModal || document.querySelector(".fmodal:not(.fall):not(.privacy-modal)");
    activeProfileId = isMe ? me.uid : id;
    // Verify the independent globe flame too; the reading schedule above
    // has already been read directly from the server.
    if (!isMe && !skipRefresh && F.getDocFromServer) {
      F.getDocFromServer(F.doc(db, "globe", id)).then((snap) => {
        if(!me || me.uid!==viewerUid) return;
        const day = O().today(), person = friendData[id] || d;
        const oldStatus = profileReadToday(person, id, day);
        if (snap.exists()) {
          const publicData = snap.data();
          globeReadCache[id] = { lit: publicData.lit || "", seen: publicData.seen || "",
            spots: Array.isArray(publicData.spots) ? publicData.spots : [] };
        } else globeReadCache[id] = null;
        const newStatus = profileReadToday(person, id, day);
        if (oldStatus !== newStatus) {
          renderFriends();
          refreshGlobeList();
          const shown = document.querySelector(".profile-view");
          if (activeProfileId === id && shown && shown.dataset.readToday !== String(newStatus)) openProfile(id, false, true);
        }
      }).catch((e) => console.warn("Could not verify globe day", e));
    }
    const t = O().today(), readToday = profileReadToday(d, isMe ? me.uid : id, t);
    const modal = el("div", "fmodal profile-view"), sheet = el("div", "fsheet");
    let friendLocality=null;
    const mountProfile = () => {
      if(!current())return;
      stopProfileLocality();
      modal.append(sheet);
      if(previousModal && previousModal.isConnected) previousModal.replaceWith(modal);
      else document.body.append(modal);
      if(friendLocality){
        const unsubscribe=watchFriendLocality(id, city=>friendLocality.update(current()&&myFriends.includes(id)?city:""));
        profileLocalityCleanup=()=>{unsubscribe();friendLocality.dispose();};
      }
      x.focus({preventScroll:true});
    };
    modal.dataset.readToday = String(readToday);
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => { if (e.target === modal) closeProfile(); });
    document.addEventListener("keydown", escClose);

    const head = el("div", "fhead"), ht = el("div", "profile-heading");
    const heading = el("h2", null);
    ht.append(heading);
     const x = el("button", "fclose", "×"); x.type = "button"; x.setAttribute("aria-label", "Закрыть"); x.addEventListener("click", closeProfile);
    const avatar = avatarEl(d.name, d.photo, 64, isMe ? myPhotoHQ() : (d.photoHQ || ""), isMe ? "button" : "div");
    head.append(avatar, ht, x);
    let nameEditor = null;
    if (isMe) {
      const nameAction = el("button", "profile-name-action", d.name || "Читатель");
      nameAction.type = "button";
      nameAction.setAttribute("aria-label", "Изменить имя: " + nameAction.textContent);
      nameAction.setAttribute("aria-expanded", "false");
      nameAction.setAttribute("aria-controls", "profile-name-editor");
      heading.append(nameAction);
      const refreshAvatar = () => {
        const fresh = avatarEl(myName(), myPhoto(), 64, myPhotoHQ());
        avatar.replaceChildren(...fresh.childNodes);
      };
      createProfilePhotoActions(avatar, {
        view: actions => {
          const update = O().photoZoom(myPhotoHQ() || myPhoto(), myName(), getComputedStyle(avatar).backgroundColor, avatar.textContent, actions);
          return () => update(myPhotoHQ() || myPhoto(), getComputedStyle(avatar).backgroundColor, avatar.textContent);
        },
        change: async file => {
          try {
            const photo = await shrinkPhoto(file);
            if (!me || me.uid !== viewerUid) return;
            if (await saveMyPhoto(photo)) {
              refreshAvatar();
              O().toast("Фото обновлено — его увидят друзья");
            }
          } catch (e) { console.warn(e); O().toast("Не удалось загрузить фото. Попробуйте другое."); }
        },
        restore: async () => {
          try {
            if (me?.uid === viewerUid && await saveMyPhoto(null)) {
              refreshAvatar();
              O().toast("Вернули фото Google");
            }
          } catch (e) { console.warn(e); O().toast("Не удалось вернуть фото Google. Попробуйте позже."); }
        },
        canRestore: () => !!(me?.uid === viewerUid && myProfile.photoX && me.photoURL)
      });
      nameEditor = el("form", "profile-name-editor");
      nameEditor.id = "profile-name-editor"; nameEditor.hidden = true;
      const nameIn = el("input", "nickin");
      nameIn.type = "text"; nameIn.maxLength = 40; nameIn.autocomplete = "name";
      nameIn.setAttribute("aria-label", "Имя"); nameIn.placeholder = "Ваше имя";
      const nameError = el("small", "hint");
      nameError.setAttribute("role", "alert"); nameError.hidden = true;
      const nameCancel = el("button", "btn", "Отмена"); nameCancel.type = "button";
      const nameSave = el("button", "btn btn-xp", "Сохранить"); nameSave.type = "submit";
      const nameRow = el("div", "profile-name-buttons"); nameRow.append(nameCancel, nameSave);
      nameEditor.append(nameIn, nameError, nameRow);
      let busy = false;
      const closeNameEditor = () => {
        nameEditor.hidden = true; nameAction.setAttribute("aria-expanded", "false");
        nameAction.focus({preventScroll:true});
      };
      nameAction.addEventListener("click", () => {
        if (busy) return;
        if (!nameEditor.hidden) { closeNameEditor(); return; }
        nameIn.value = myName(); nameError.hidden = true;
        nameEditor.hidden = false; nameAction.setAttribute("aria-expanded", "true");
        nameIn.focus(); nameIn.select();
      });
      nameCancel.addEventListener("click", closeNameEditor);
      nameIn.addEventListener("input", () => { nameError.hidden = true; });
      nameEditor.addEventListener("keydown", e => {
        if (e.key === "Escape") { e.stopPropagation(); if (!busy) closeNameEditor(); }
      });
      nameEditor.addEventListener("submit", async e => {
        e.preventDefault();
        if (busy || me?.uid !== viewerUid) return;
        const nick = nameIn.value.replace(/\s+/g, " ").trim().slice(0, 40);
        if (nick.length < 2) {
          nameError.textContent = "Введите минимум два символа"; nameError.hidden = false; nameIn.focus(); return;
        }
        busy = true; nameSave.disabled = nameCancel.disabled = nameIn.disabled = true;
        nameSave.textContent = "Сохраняю…"; nameError.hidden = true;
        try {
          await window.ogSaveNick(nick);
          nameAction.textContent = myName();
          nameAction.setAttribute("aria-label", "Изменить имя: " + nameAction.textContent);
          refreshAvatar(); renderFriends();
          closeNameEditor();
          O().toast("Имя сохранено — его увидят друзья");
        } catch (e) {
          console.warn(e); nameError.textContent = "Не удалось сохранить имя. Попробуйте ещё раз."; nameError.hidden = false;
        } finally {
          busy = false; nameSave.disabled = nameCancel.disabled = nameIn.disabled = false;
          nameSave.textContent = "Сохранить";
        }
      });
    } else heading.textContent = d.name || "Читатель";

    const stats = el("div", "fstats");
    const streak = d.streak || 0;
    const statIcon = name => {
      const icon = el("span", "fstat-icon");
      icon.setAttribute("aria-hidden", "true");
      if (name === "flame") icon.append(flameSvg(readToday));
      else if (name === "gem") icon.append(el("span", "gemicon"));
      else if (name === "ruby") icon.append(el("span", "knowledge-reward-icon"));
      else icon.innerHTML = window.OgonekIcons.ICO[name];
      return icon;
    };
    [
      [streak, O().plural(streak, "день подряд", "дня подряд", "дней подряд"), "flame"],
      [Math.max(Number(streak)||0, Number(d.best)||0), "Рекорд дней", "awards"],
      [d.gems || 0, O().plural(d.gems || 0, "алмаз", "алмаза", "алмазов"), "gem"],
      [d.rubies ?? "—", d.rubies == null ? "Рубины" : O().plural(d.rubies, "рубин", "рубина", "рубинов"), "ruby"]
    ].forEach(([value, label, icon]) => {
      if ((icon === "gem" || icon === "ruby") ? d.privacy?.gems : d.privacy?.streak) return;
      const cell = el("div", "fstat");
      cell.append(statIcon(icon), el("b", null, String(value)), el("span", "fstat-label", label));
      stats.append(cell);
    });

    const reading = el("div", "freading");
    const schedule = readingSchedule(d);
    const passages = Array.isArray(schedule?.passages)
      ? schedule.passages.filter(p => p && typeof p.ref === "string").slice(0, 3) : [];
    const scheduleName = schedule?.name || d.planName || (passages.length ? "Моё расписание" : "");
    const scheduleHeading = el("div", "hint freading-title");
    scheduleHeading.append(el("strong", null, "Расписание"));
    if (scheduleName) scheduleHeading.append(": " + scheduleName);
    reading.append(scheduleHeading);
    if (passages.length) {
      passages.forEach((p) => {
        const row = el("div", "frow"), left = el("div");
        const samePlan = schedule.name === d.planName;
        const matchingKey = samePlan ? fKeys(d).find(k => fRef(d,k) === p.ref && (!p.key || p.key === k)) : null;
        const pace = fLiveAhead(d, p.key || matchingKey, t, schedule === d.globeSchedule ? p : null);
        const label = p.label === "НЗ" ? "Новый Завет" : p.label === "ВЗ" ? "Ветхий Завет" : p.label || "Отрывок";
        left.append(el("small", null, label + (pace === 0 ? "" : pace === null ? " · нет данных о темпе" : " · " + fmtAhead(pace))));
        const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : ""; } catch (_) { return ""; } };
        const matching = fKeys(d).find(k => fRef(d, k) === p.ref);
        const url = p.ref && (safeUrl(p.url) || (matching && safeUrl(fUrl(d, matching))) || (O().urlOfRef && safeUrl(O().urlOfRef(p.ref))));
        if (url) { const a = el("a", null, p.ref); a.href = url; a.target = "_blank"; a.rel = "noopener"; left.append(a); }
        else left.append(el("b", null, p.ref || "Пройдено"));
        // The reference is the NEXT passage; its completion must not be inferred
        // from a flame earned on another schedule or from the previous passage.
        const readOnPlan = fScheduleReadToday(p, t);
        row.append(left, el("span", readOnPlan ? "ok" : "hint", readOnPlan ? "✓" : "следующий отрывок"));
        reading.append(row);
      });
    } else {
    fKeys(d).forEach((k) => {
      const done = fDone(d, k), planReadToday = d[k + "Last"] === t;
      const row = el("div", "frow"), left = el("div");
      const pace = fLiveAhead(d, k, t);
      left.append(el("small", null, fLabel(d, k) + (pace === 0 ? "" : " · " + fmtAhead(pace))));
      if (done) left.append(el("b", null, "Пройдено"));
      else { const a = el("a", null, fRef(d, k)); a.href = fUrl(d, k); a.target = "_blank"; a.rel = "noopener"; left.append(a); }
      row.append(left, el("span", planReadToday ? "ok" : "hint", planReadToday ? "✓" : "следующий отрывок"));
      reading.append(row);
    });
    }

    const aboutBox = el("div", "freading"); aboutBox.append(el("span", "label", "О себе"));
    if (isMe && edit) {
      const ta = document.createElement("textarea"); ta.maxLength = 300; ta.value = d.about || ""; ta.placeholder = "Пара слов о себе: церковь, город, любимая книга Библии…"; ta.style.minHeight = "160px"; ta.rows = 6;
      const save = el("button", "btn btn-xp aboutsave", "Сохранить"); save.type = "button";
      const count = el("small", "hint", ta.value.length + " / 300"); count.style.margin = "0";
      ta.addEventListener("input", () => { count.textContent = ta.value.length + " / 300"; save.classList.remove("saved"); save.textContent = "Сохранить"; });
      save.addEventListener("click", async () => {
        if (me?.uid !== viewerUid) return;
        save.disabled = true; save.textContent = "Сохраняю…";
        try {
          const about = ta.value.trim().slice(0, 300);
          await F.setDoc(myRef, { about }, { merge: true });
          if (me?.uid !== viewerUid) return;
          myProfile = Object.assign({}, myProfile, { about });
          save.classList.add("saved"); save.textContent = "Сохранено ✓";
          ta.classList.remove("aboutok"); void ta.offsetWidth; ta.classList.add("aboutok");
          const r = save.getBoundingClientRect(); if (O().burst) O().burst(r.left + r.width / 2, r.top + r.height / 2, 30);
          try { navigator.vibrate && navigator.vibrate([30, 40, 30]); } catch (e) {}
          O().toast("Сохранено — друзья увидят «О себе»");
        } catch (e) { console.warn(e); save.textContent = "Сохранить"; O().toast("Не удалось сохранить. Попробуйте позже."); }
        finally { save.disabled = false; }
      });
      const row = el("div", "aboutrow"); row.append(count, save);
      aboutBox.append(ta, row);
    } else if (isMe) {
      aboutBox.append(el("p", "fabout" + (d.about ? "" : " empty"), d.about || "Вы пока ничего не написали."));
      aboutBox.append(el("small", "hint", "Изменить можно вверху: нажмите на своё имя → «О себе»."));
    } else aboutBox.append(el("p", "fabout" + (d.about ? "" : " empty"), d.about || "Пока ничего не написал(а)."));

    const badges = el("div", "freading"); badges.append(el("span", "label", "Награды: " + ((d.awards || []).length)));
    const bw = el("div", "fbadges");
    (d.awards || []).forEach((aid) => { const m = O().medal(aid, 40); if (!m) return; const w = el("div"); w.innerHTML = m.svg; w.title = m.name + " — " + m.desc; bw.append(w); });
    if (!(d.awards || []).length) bw.append(el("span", "hint", "Пока нет наград"));
    badges.append(bw);

    // книжная полка: какие книги прочитаны и когда
    const bl = isMe ? null : (Array.isArray(d.books) ? d.books : []);
    const bn = isMe ? O().booksCount() : bl.length;
    const profileButtonIcon = name => {
      const icon = el("span", "ico");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = window.OgonekIcons.ICO[name];
      return icon;
    };
    const shelfBtn = el("button", "bsbtn profile-shelf"); shelfBtn.type = "button";
    const shelfLine = el("span", "profile-shelf-line");
    const shelfName = isMe ? "Моя библиотека" : "Книжная полка";
    shelfLine.append(profileButtonIcon("lib"), el("span", "profile-shelf-name", shelfName), el("span", "profile-shelf-count", bn + " из 66"));
    const chevron = el("span", "profile-shelf-arrow");
    chevron.setAttribute("aria-hidden", "true");
    shelfLine.append(chevron);
    const track = el("span", "profile-shelf-track"), fill = el("span", "profile-shelf-fill");
    track.setAttribute("aria-hidden", "true");
    fill.style.width = Math.max(0, Math.min(100, bn / 66 * 100)) + "%";
    track.append(fill);
    shelfBtn.append(shelfLine, track);
    shelfBtn.addEventListener("click", () => O().openBooks(isMe ? null : bl, isMe ? null : (d.name || "").split(" ")[0], isMe ? null : d.ministryBooks));
    sheet.append(head);
    if (nameEditor) sheet.append(nameEditor);
    let localityEditor=null;
    if(isMe&&window.OgonekGlobe?.createLocalityEditor){
      startLocalities();
      localityEditor=window.OgonekGlobe.createLocalityEditor({getState:localitySettings,onSave:saveLocality});
      sheet.append(localityEditor);
    }else if(!isMe&&myFriends.includes(id)&&window.OgonekGlobe?.createFriendLocalityLabel){
      friendLocality=window.OgonekGlobe.createFriendLocalityLabel();
      sheet.append(friendLocality.element);
    }
    if(isMe){
      const privacy=el("button","bsbtn profile-shelf","Конфиденциальность · "+audiences[myProfile.privacy?.audience||"public"]);
      privacy.onclick=()=>{closeProfile();openPrivacy()};sheet.append(privacy);
    }
    if(stats.childElementCount) sheet.append(stats);
    if(!d.privacy?.shelf)sheet.append(shelfBtn);
    // Собственное расписание уже показано на главной и в разделе расписаний.
    // В чужом профиле оставляем отрывки, чтобы друзья видели прогресс.
    if (!isMe&&!d.privacy?.activity) sheet.append(reading);
    const act = !isMe && compactFriendAction(id, d, false);
    if (act) sheet.append(act);
    const invite = !isMe && myFriends.includes(id) && friendInvite(id,d);
    if (invite) sheet.append(invite);
    // стихи, которые затронули (из сводки профиля)
    try { const nb = O().notesEl && O().notesEl(d.notes, isMe); if (nb) sheet.append(nb); } catch (e) { console.warn(e); }
    if ((isMe && edit) || String(d.about || "").trim()) sheet.append(aboutBox);
    if(!(d.privacy?.streak||d.privacy?.activity||d.privacy?.gems||d.privacy?.shelf))sheet.append(badges);

    if (!isMe) {
      // друзья друга: можно сразу добавить к себе
      const fof = el("div", "ffof"), others = (d.friends || []).filter((u) => u !== me.uid);
      // я тоже его друг — показываем себя первым, а в счётчике учитываем
      const meToo = myFriends.includes(id) || (d.friends || []).includes(me.uid), total = others.length + (meToo ? 1 : 0);
      fof.append(el("span", "label", "Друзья · " + total));
      let ownRow = null;
      if (meToo) { const r = el("div", "ffrow ffme"); r.append(avatarEl(myName(), myPhoto(), 34), el("span", null, myName() + " (вы)")); const b = el("span", "hint", "Это вы"); b.style.flex = "none"; r.append(b); ownRow = r; }
      if (!total) fof.append(el("span", "hint", "Друзей пока нет"));
      sheet.append(fof);
      if (total) mountFoldedFriends(fof, others, ownRow, async (u) => {
        const row = el("div", "ffrow");
        let card;
        try { card=await F.getDocFromServer(F.doc(db,"cards",u)); } catch {}
        if(!card?.exists())return null;
        const {name:nm,photo:ph}=card.data();
        row.append(avatarEl(nm, ph, 34), el("span", null, nm || "Читатель"));
        row.style.cursor = "pointer"; row.title = "Открыть профиль";
        row.addEventListener("click", (e) => { if (!e.target.closest("button")) openProfile(u); });
        if (!nm) { const h = el("small", "hint", "имя появится, когда он откроет «В Слове»"); h.style.margin = "0"; row.querySelector("span").append(document.createElement("br"), h); }
        if (myFriends.includes(u) || myFollowing.includes(u)) {
          const action = compactFriendAction(u, serverVerifiedFriends.has(u) ? friendData[u] : null);
          if (action) row.append(action);
          else { const b = el("span", "hint", myFriends.includes(u) ? "Уже друзья" : "Заявка отправлена"); b.style.flex = "none"; row.append(b); }
        }
        else {
          const b = el("button", "btn btn-xp friend-add-text", "Добавить\nв друзья"); b.type = "button"; b.setAttribute("aria-label", "Добавить в друзья");
          b.addEventListener("click", async (e) => {
            e.stopPropagation();
            b.disabled = true; b.textContent = "Отправляю…";
            const ok = await addFriendUid(u);
            b.textContent = ok ? (myFriends.includes(u) ? "Уже друзья" : "Заявка отправлена") : "Добавить\nв друзья";
            b.disabled = ok;
            if(ok){b.classList.add("reader-add-sent");b.setAttribute("aria-label",b.textContent);}
          });
          row.append(b);
        }
        return row;
      });
      const isFriend = myFriends.includes(id), isFollowing = myFollowing.includes(id), asksMe = pendingRequests().includes(id);
      if (!isFriend && !isFollowing) {
        // ещё не подписан: можно отправить заявку или принять входящую
        const box = el("div", "frel");
        box.append(el("p", "hint", asksMe ? "Этот человек хочет стать вашим другом." : "Хотите читать вместе? Отправьте заявку — когда её примут, вы станете друзьями."));
        const go = el("button", "btn-main", asksMe ? "Принять заявку" : "Добавить в друзья"); go.type = "button";
        go.addEventListener("click", async () => { go.disabled = true; const ok = asksMe ? await acceptRequest(id) : await addFriendUid(id); if(ok)closeProfile(); else go.disabled=false; });
        box.append(go); sheet.insertBefore(box, sheet.children[1]);
        mountProfile(); return;
      }
      const lbl = isFriend ? "Удалить из друзей" : "Отменить заявку и отписаться";
      if (!isFriend) { const h = el("p", "hint", "Заявка в друзья отправлена. Пока друг её не примет, вы подписаны на него."); h.style.margin = "0"; sheet.insertBefore(h, sheet.children[1]); }
      const rm = el("button", "linkbtn", lbl); rm.type = "button"; rm.style.alignSelf = "center";
      rm.addEventListener("click", () => {
        if (rm.dataset.armed) { (isFriend ? removeFriend : unfollow)(id); closeProfile(); return; }
        rm.dataset.armed = "1"; rm.textContent = "Нажмите ещё раз для подтверждения"; setTimeout(() => { delete rm.dataset.armed; rm.textContent = lbl; }, 4000);
      });
      sheet.append(rm);
    }
    mountProfile();
    if(localityEditor&&localityEditor.isConnected)localityEditor.dispatchEvent(new Event("localitysettings"));
  }

  let allOpen = false, allTab = "friends", inlineTab = "friends";
  const inlineReadersActive = () => inlineTab === "readers" && document.body.dataset.page === "friends";
  const readersActive = () => allOpen || inlineReadersActive();
  function selectInlineTab(tab) {
    inlineTab = tab;
    const showReaders = tab === "readers";
    $("friendsTab").setAttribute("aria-pressed", String(!showReaders));
    $("friendsAll").setAttribute("aria-pressed", String(showReaders));
    $("friendsList").hidden = showReaders;
    const directory = $("friendsDirectory");
    directory.hidden = !showReaders;
    if (showReaders && me) {
      if (!directory.firstElementChild) directory.append(readerDirectory(true));
      if (inlineReadersActive()) startReaders();
      updateReaderList();
    } else {
      if (!allOpen) stopReaders();
      if (me) renderFriendPanel($("friendsList"), false);
    }
  }
  window.addEventListener("vslove:section-page", ({detail}) => {
    if (!me) return;
    if (detail === "friends" && inlineTab === "readers") { startReaders(); updateReaderList(); }
    else if (!allOpen) stopReaders();
  });
  let readerUnsub = null, readerRows = [], readerState = "idle", readerSearch = "", readerHasCache = false, readerSignature = "", readerLoadTimer = null;
  const stopReaders = (clear = false) => {
    if (readerUnsub) readerUnsub();
    clearTimeout(readerLoadTimer); readerLoadTimer = null;
    readerUnsub = null;
    if (clear) { readerRows = []; readerHasCache = false; readerSignature = ""; }
    readerState = readerHasCache ? "cached" : "idle";
  };
  const startReaders = () => {
    if (!me || readerUnsub) return;
    readerState = readerHasCache ? "cached" : "loading";
    const uid = me.uid;
    const q = F.query(F.collection(db, "globe"), F.limit(1000));
    readerLoadTimer = setTimeout(()=>{if(readersActive() && me && me.uid===uid){readerState=readerHasCache?"offline":"error";updateReaderList();}},12000);
    readerUnsub = F.onSnapshot(q, {includeMetadataChanges:true}, snap => {
      if (!readersActive() || !me || me.uid !== uid) return;
      // Do not replace a previously loaded list with an empty SDK cache.
      if (snap.metadata.fromCache) return; // initial reader list appears once the complete server snapshot arrives
      clearTimeout(readerLoadTimer); readerLoadTimer = null;
      readerRows = snap.docs.map(doc => {
        const p = doc.data();
        return {uid:doc.id,name:String(p.name || "Читатель"),photo:p.photo || "",plan:p.plan || "",choosing:p.b===-2};
      });
      readerHasCache = !snap.metadata.fromCache || readerRows.length > 0 || readerHasCache;
      readerState = snap.metadata.fromCache ? (readerHasCache ? "cached" : "loading") : "ready";
      updateReaderList();
    }, e => {
      console.warn("Reader directory unavailable", e);
      if (!readersActive() || !me || me.uid !== uid) return;
      clearTimeout(readerLoadTimer); readerLoadTimer = null;
      readerState = readerHasCache ? "offline" : "error"; updateReaderList();
    });
  };
  function updateReaderList() {
    const compact = !allOpen && inlineTab === "readers";
    const host = compact ? $("friendsDirectory").querySelector(".reader-directory") : document.querySelector(".fall .reader-directory");
    if (!host || (!compact && allTab !== "readers") || !me) return;
    const count = host.querySelector(".reader-count"), list = host.querySelector(".reader-list");
    const friendSet = new Set(myFriends), followingSet = new Set(myFollowing), pendingSet = new Set(pendingRequests());
    const friendActionState = compact ? myFriends.map(uid => compactFriendAction(uid, serverVerifiedFriends.has(uid) ? friendData[uid] : null)?.outerHTML || "") : [];
    const signature = JSON.stringify([readerState === "error" ? "error" : readerHasCache ? "list" : "loading", readerSearch, readerRows, myFriends.map(uid=>[uid,friendData[uid]?.name,friendData[uid]?.photo,friendData[uid]?.planName]), myFollowing, myFollowers, myDeclined, friendActionState]);
    const otherCount = readerRows.filter(p=>p.uid!==me.uid&&!friendSet.has(p.uid)).length;
    count.textContent = readerState === "loading" ? "Загрузка читателей…" :
      readerState === "error" ? "Список недоступен" :
      readerState === "offline" ? "Список сохранён · нет связи" :
      (readerRows.length === 1000 ? "Не менее " : "") + readerRows.length + " · всего читателей";
    const tab = document.querySelector(".fall .reader-other-tab");
    if(tab)tab.textContent="Другие"+(readerState==="ready"||readerState==="cached"||readerState==="offline"?" · "+otherCount:"");
    if (list.dataset.signature === signature) return;
    list.dataset.signature = signature;
    const entries = [];
    if (readerState === "error") {
      const retry=el("button","btn","Повторить");retry.type="button";
      retry.addEventListener("click",()=>{stopReaders();startReaders();updateReaderList();});
      syncStableRows(list,[["error",el("p","hint","Не удалось загрузить список. Проверьте интернет.")],["retry",retry]]);return;
    }
    if (!readerHasCache) { syncStableRows(list,[["loading",el("p","hint friends-loading","Загрузка читателей…")]]); return; }
    const normalize = s => String(s || "").toLocaleLowerCase("ru").replace(/ё/g,"е").trim();
    const words = normalize(readerSearch).split(/\s+/).filter(Boolean);
    const source = readerRows.slice();
    if (compact) {
      // Only public readers and already-known friends: respect globe privacy.
      const publicIds = new Set(source.map(p => p.uid));
      for (const uid of myFriends) if (!publicIds.has(uid) && serverVerifiedFriends.has(uid) && friendData[uid]) {
        const d = friendData[uid] || {}, preview = friendPreviews[uid] || {};
        source.push({uid, name:d.name || preview.n || "Читатель", photo:d.photo || preview.p || "", plan:d.planName || ""});
      }
    }
    const people = source.filter(p => p.uid !== me.uid &&
      (compact || !friendSet.has(p.uid)) &&
      words.every(w => normalize(p.name).includes(w)))
      .sort((a,b)=>a.name.localeCompare(b.name,"ru"));
    for (const p of people) {
      const row = el("div","reader-row");
      const profile = el("button","reader-profile");profile.type="button";
      const name = el("span","reader-name",p.name);
      const details = el("span","reader-person-text"); details.append(name);
      if (p.plan || p.choosing) details.append(el("small","reader-plan",p.plan || "Выбирает расписание"));
      profile.append(avatarEl(p.name,p.photo,40),details);
      profile.addEventListener("click",()=>openProfile(p.uid,false,false,p));
      row.append(profile);
      if (friendSet.has(p.uid)) row.append(compactFriendAction(p.uid, serverVerifiedFriends.has(p.uid) ? friendData[p.uid] : null) || el("span","reader-status friend","В друзьях"));
      else if (followingSet.has(p.uid)) row.append(el("span","reader-status","Заявка отправлена"));
      else {
        const pending = pendingSet.has(p.uid);
        const b = el("button","btn btn-xp reader-add",pending?"Принять заявку":"Добавить\nв друзья"); b.type="button";
        b.setAttribute("aria-label", (pending ? "Принять заявку: " : "Добавить в друзья: ") + p.name);
        b.addEventListener("click",async()=>{
          b.disabled=true;
          const ok=await addFriendUid(p.uid);
          if (!b.isConnected) return;
          if (ok) { b.textContent=pending?"В друзьях":"Заявка отправлена"; b.setAttribute("aria-label",b.textContent+": "+p.name); b.classList.add("reader-add-sent"); }
          else b.disabled=false;
        });
        row.append(b);
      }
      entries.push(["reader:"+p.uid,row]);
    }
    // Preserve access to existing incoming/outgoing requests, even when the
    // other person has chosen not to appear on the public globe.
    const visibleIds = new Set(readerRows.map(p=>p.uid));
    const known = [...new Set(myFollowers.concat(myFollowing))].filter(u=>u!==me.uid&&!myFriends.includes(u)&&!visibleIds.has(u));
    if(!words.length && known.length){
      entries.push(["outside-title",el("span","label","Заявки вне открытого списка")]);
      for(const u of known){
        const outgoing=myFollowing.includes(u);
        entries.push(["outside:"+u,personRow(u,outgoing?null:"Принять",outgoing?null:acceptRequest,outgoing?"Заявка отправлена":"Входящая заявка")]);
      }
    }
    if (!people.length && (words.length || !known.length)) entries.push(["empty",el("p","hint","Читатели не найдены.")]);
    syncStableRows(list,entries);
  }
  function readerDirectory(compact = false) {
    const host=el("div","reader-directory");
    const metrics=el("div","reader-metrics");
    metrics.append(el("strong","reader-count","Загрузка читателей…"),el("span",null,"Мои друзья · "+myFriends.length));
    const input=el("input","reader-search");input.type="search";input.placeholder="Найти по имени";input.value=readerSearch;
    input.setAttribute("aria-label","Найти читателя по имени");
    input.addEventListener("input",()=>{readerSearch=input.value;updateReaderList();});
    host.append(metrics);
    if (!compact) host.append(input);
    host.append(el("div","reader-list"));
    return host;
  }
  function sortedRows() {
    const rows = myFriends.filter(u=>!friendUnavailable.has(u)).map(u => {
      const d = friendData[u], preview = serverVerifiedFriends.has(u) && friendPreviews[u] || {};
      return {d:d || {name:preview.n || "Читатель",photo:preview.p || ""}, me:false, uid:u, pending:!d || !serverVerifiedFriends.has(u)};
    });
    rows.sort((a,b) => Number(!!a.pending)-Number(!!b.pending) || (b.d.streak || 0)-(a.d.streak || 0));
    if (friendPhase() === "ready") {
      const active = new Set(rows.map(r=>r.uid));
      friendOrder = friendOrder.filter(uid=>active.has(uid));
      const seen = new Set(friendOrder);
      for(const r of rows) if(!seen.has(r.uid)){friendOrder.push(r.uid);seen.add(r.uid);}
      const rank = new Map(friendOrder.map((uid,i)=>[uid,i]));
      rows.sort((a,b)=>rank.get(a.uid)-rank.get(b.uid));
    }
    return rows;
  }
  function friendListRow(r) {
    if (!r.pending) return friendRow(r.d, r.me, r.uid);
    const row = el("div","friend"), mid = el("div");
    mid.style.minWidth = "0";
    mid.append(el("div","fname",r.d.name || "Читатель"),
      el("div","hint",friendUnavailable.has(r.uid) || friendLoadExpired ? "Данные пока недоступны" : "Обновляем чтение…"));
    row.append(avatarEl(r.d.name,r.d.photo,40),mid);
    row.tabIndex = 0; row.setAttribute("role","button"); row.title="Открыть профиль";
    row.addEventListener("click",()=>openProfile(r.uid));
    row.addEventListener("keydown",e=>{if(e.key==="Enter")openProfile(r.uid);});
    return row;
  }
  const followersOnly = () => { const friends = new Set(myFriends), pending = new Set(pendingRequests()); return myFollowers.filter(u => !friends.has(u) && !pending.has(u)); };
  const subsOnly = () => myFollowing.filter((u) => !myFriends.includes(u));
  function personRow(u, btnText, onBtn, note) {
    const row = el("div", "ffrow freq"), nm = el("span", null, "…"), av = el("div", "favatar", "?");
    row.append(av, nm); row.style.cursor = "pointer"; row.title = "Открыть профиль";
    row.addEventListener("click", (e) => { if (!e.target.closest("button")) openProfile(u); });
    const d = friendData[u];
    if (d && d.name) { nm.textContent = d.name; av.replaceWith(avatarEl(d.name, d.photo, 34)); }
    else cardOf(u).then((c) => { nm.textContent = c.name || "Читатель"; av.replaceWith(avatarEl(c.name, c.photo, 34)); });
    if (note) { const h = el("small", "hint", note); h.style.margin = "0"; row.append(h); }
    if (btnText) { const b = el("button", "btn btn-xp", btnText); b.type = "button"; b.addEventListener("click", () => { b.disabled = true; b.textContent = "…"; onBtn(u); }); const bt = el("div", "fbtns"); bt.append(b); row.append(bt); }
    return row;
  }
  // отдельный экран: все друзья, подписчики и подписки (удобно, когда друзей много)
  function openAll(tab) {
    closeAll(); closeProfile(); allTab = tab === "friends" ? "friends" : "readers"; allOpen = true;
    readerSearch = "";
    const modal = el("div", "fmodal fall"), sheet = el("div", "fsheet");
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => { if (e.target === modal) closeAll(); });
    document.addEventListener("keydown", escAll);
    modal.append(sheet); document.body.append(modal); drawAll();
  }
  function closeAll() { allOpen = false; coveredDirectory = null; stopReaders(); const m = document.querySelector(".fall"); if (m) m.remove(); document.removeEventListener("keydown", escAll); }
  function escAll(e) { if (e.key === "Escape" && !coveredDirectory && !document.querySelector(".fmodal:not(.fall):not(.privacy-modal)")) closeAll(); }
  function drawAll() {
    const sheet = document.querySelector(".fall .fsheet"); if (!sheet) { allOpen = false; return; }
    if (sheet.dataset.tab === allTab && sheet.querySelector(".fallTop")) {
      const tab = sheet.querySelector(".friend-count-tab");
      if(tab && tab.textContent !== "Друзья · " + myFriends.length) tab.textContent = "Друзья · " + myFriends.length;
      if(allTab === "friends") renderFriendPanel(sheet.querySelector(".friends"),true);
      else updateReaderList();
      return;
    }
    sheet.dataset.tab = allTab;
    sheet.replaceChildren();
    const head = el("div", "fhead"), h = el("h2", null, "Вместе в Слове");
    const x = el("button", "fclose", "×"); x.type = "button"; x.setAttribute("aria-label", "Закрыть"); x.addEventListener("click", closeAll);
    head.append(h, x);
    const tabs = el("div", "ftabs");
    [["friends", "Друзья", myFriends.length], ["readers", "Другие", null]].forEach(([k, t, n]) => {
      const b = el("button", "ftab" + (k==="readers"?" reader-other-tab":" friend-count-tab") + (allTab === k ? " on" : ""), t + (n === null ? "" : " · " + n)); b.type = "button";
      b.addEventListener("click", () => { if(allTab === k) return; allTab = k; drawAll(); }); tabs.append(b);
    });
    const list = el("div", "friends");
    if (allTab === "readers") {
      list.append(readerDirectory());
    } else if (allTab === "friends") {
      renderFriendPanel(list,true);
    }
    const top = el("div", "fallTop"); top.append(head, tabs); // шапка с крестиком и вкладками не уезжает при прокрутке
    sheet.append(top, list);
    if (allTab === "readers") { startReaders(); updateReaderList(); }
  }
  $("friendsTab").addEventListener("click", () => { if(me) selectInlineTab("friends"); });
  $("friendsAll").addEventListener("click", () => { if(me) selectInlineTab("readers"); });

  /* ---------- глобус читателей ---------- */
  // globe/{uid}: имя, фото, книга, которую человек читает сейчас, огонёк и серия. Видят все вошедшие; можно скрыть себя.
  function globeDoc(s) { return globeFrom(myProfile.privacy?.streak?{...s,streak:0}:s, myName(), myPhotoS(), myFriends.length); }
  // запись для глобуса из сводки (своей или друга из его профиля)
  // ещё не начал читать: новая версия пишет noPlan / chosen; у старой версии смотрим, что ничего не прочитано
  function stillChoosing(s) {
    if (!s) return false;
    // кто хоть что-то прочитал (есть серия, рекорд, прочитанные отрывки) — уже не на острове, что бы ни было записано в флагах
    const rd = (s.ntRead || 0) + (s.otRead || 0) + ((s.conf && s.conf.u) || 0);
    if (rd > 0 || s.streak > 0 || s.best > 0 || (s.plansDone || []).length) return false;
    // профиль пишется с merge: старый noPlan:true мог остаться рядом с новым chosen:true — тогда верим chosen
    if (s.chosen === true) return false;
    if (s.noPlan === true) return true;
    return !s.plan || s.plan === "spb";
  }
  const toIce = (p) => Object.assign(p, { b: -2, spots: [], refs: ["Ещё выбирает расписание"], plan: "" });
  // сегодняшний стих — его видят все на глобусе до полуночи: только ссылка на стих, без слов
  function verseOf(s) {
    const t = O().today();
    const n = (Array.isArray(s && s.notes) ? s.notes : []).find((z) => z && z.v && z.d === t);
    return n ? { note: String(n.v).slice(0, 40), nd: n.d } : {};
  }
  function globeFrom(s, name, photo, fc) {
    const doc = Object.assign(globeFrom0(s, name, photo, fc), verseOf(s));
    if (typeof s.heroFlameDay === "string") {
      doc.lit = s.heroFlameDay === O().today() ? O().today() : "";
      if (Array.isArray(doc.spots)) doc.spots = doc.spots.map(p => Object.assign({}, p, {l: !!doc.lit}));
    }
    return doc;
  }
  function globeFrom0(s, name, photo, fc) {
    const t = O().today(), keys = fKeys(s), G = window.OgonekGlobe;
    // ещё не выбрал расписание — стоит на «Острове выбора», без книги
    if (stillChoosing(s)) return { name: String(name || "Читатель").slice(0, 60), photo: photo || "", b: -2, refs: ["Ещё выбирает расписание"], plan: "", streak: s.streak || 0, lit: "", seen: t, fc: fc || 0, spots: [] };
    if ("globeSchedule" in s && G && G.schedulePosition) {
      return {
        name: String(name || "Читатель").slice(0, 60), photo: photo || "",
        streak: s.streak || 0, seen: t, fc: fc || 0,
        ...G.schedulePosition(readingSchedule(s), t),
      };
    }
    let b = -1;
    if (G) for (const k of keys) { if (fDone(s, k)) continue; const i = G.bookIndex(fRef(s, k)); if (i >= 0) { b = i; break; } }
    return {
      name: String(name || "Читатель").slice(0, 60), photo: photo || "", b,
      refs: keys.slice(0, 3).map((k) => (fShort(s, k) + ": " + (fDone(s, k) ? "пройден" : fRef(s, k))).slice(0, 60)),
      plan: String(s.planName || "").slice(0, 60), streak: s.streak || 0,
      lit: fLit(s, t) ? t : "", seen: t, fc: fc || 0,
      // по огоньку на каждой книге, которую человек читает сейчас (НЗ и ВЗ): горит, если этот отрывок прочитан сегодня
      spots: G ? keys.filter((k) => !fDone(s, k)).map((k) => ({ b: G.bookIndex(fRef(s, k)), l: s[k + "Last"] === t })).filter((x) => x.b >= 0).slice(0, 3) : []
    };
  }
  function publishGlobe(s) {
    if (!me) return;
    const ref = F.doc(db, "globe", me.uid);
    const doc = globeDoc(s);
    // если правила Firestore ещё не обновлены (нет полей note/nd) — сохраняем без стиха
    return (globeHide ? F.deleteDoc(ref) : F.setDoc(ref, doc).catch(() => { const d2 = Object.assign({}, doc); if (String(d2.photo || "").length > 500) d2.photo = (me.photoURL || "").slice(0, 500); return F.setDoc(ref, d2).catch(() => { delete d2.note; delete d2.nd; return F.setDoc(ref, d2); }); }))
      .then(() => true, (e) => { console.warn("Could not publish globe presence", e); return false; });
  }
  const relOf = (u) => myFriends.includes(u) ? "friend" : myFollowing.includes(u) ? "pending" : myFollowers.includes(u) && !myDeclined.includes(u) ? "req" : "";
  // Live public globe documents are the source of truth for daily flames.
  // Profile summaries are only a fallback for friends using an older version.
  let globeList = null, globeDocs = [], globeUnsub = null;
  let globeReadCache = Object.create(null);
  // City settings are separate from reader globe data; only friends can read opted-in cities.
  let localityOwnUnsub=null, localityOwnerUid="", ownLocality="", ownCityPublic=false, localityDraft=false;
  const localityDraftKey=uid=>"vslove-private-locality-draft-"+uid;
  let localityOwnLoading=true, localityOwnError=false;
  function localitySettings(){return {ownCity:ownLocality,ownCityPublic,settingsLoading:localityOwnLoading,settingsError:localityOwnError,draft:localityDraft};}
  function refreshLocalities(){
    if(!me)return;
    top.classList.toggle("locality-new",!ownLocality);
    document.querySelectorAll(".locality-profile").forEach(host=>host.dispatchEvent(new Event("localitysettings")));
  }
  async function saveLocality(city){
    const uid=me?.uid;
    if(!uid||!db||city&&!window.OgonekGlobe?.hasLocality(city))return false;
    try{
      const ref=F.doc(db,"globeLocalities",uid);
      // Saving a selected city is an explicit opt-in; clearing it removes the record.
      if(city)await F.setDoc(ref,{city,show:true});else await F.deleteDoc(ref);
      if(me?.uid!==uid)return false;
      lsSet(localityDraftKey(uid),null);localityDraft=false;
      ownLocality=city;ownCityPublic=!!city;
      refreshLocalities();
      O().toast(city?"Город сохранён":"Город удалён");return true;
    }catch(e){
      console.warn("Locality selection failed",e);
      if(me?.uid!==uid)return false;
      O().toast("Не удалось сохранить город. Попробуйте снова.");return false;
    }
  }
  function watchFriendLocality(uid,update){
    const current=me?.uid;
    if(!current||!uid||!myFriends.includes(uid))return ()=>{};
    return F.onSnapshot(F.doc(db,"globeLocalities",uid),{includeMetadataChanges:true},snap=>{
      if(me?.uid!==current||snap.metadata.fromCache){update("");return;}
      const value=snap.exists()?snap.data():null;
      update(value?.show===true&&window.OgonekGlobe?.hasLocality(value.city)?value.city:"");
    },()=>update(""));
  }
  function startLocalities(){
    const uid=me?.uid;
    if(!uid||localityOwnerUid===uid)return;
    if(localityOwnUnsub)localityOwnUnsub();
    localityOwnerUid=uid;
    const draft=lsGet(localityDraftKey(uid));
    if(window.OgonekGlobe?.hasLocality(draft)){localityDraft=true;ownLocality=draft;ownCityPublic=false;refreshLocalities();}
    localityOwnUnsub=F.onSnapshot(F.doc(db,"globeLocalities",uid),{includeMetadataChanges:true},snap=>{
      if(me?.uid!==uid||localityOwnerUid!==uid||snap.metadata.fromCache)return;
      const value=snap.exists()?snap.data():null;
      if(!localityDraft){
        ownLocality=window.OgonekGlobe?.hasLocality(value?.city)?value.city:"";
        ownCityPublic=!!ownLocality&&value?.show===true;
      }
      localityOwnLoading=false;localityOwnError=false;refreshLocalities();
    },e=>{
      if(me?.uid!==uid||localityOwnerUid!==uid)return;
      console.warn("Private locality settings unavailable",e);
      localityOwnLoading=false;localityOwnError=true;refreshLocalities();
    });
  }
  function profileReadToday(profile, uid, day) {
    const live = Object.prototype.hasOwnProperty.call(globeReadCache, uid) ? globeReadCache[uid] : globeDocs.find((p) => p.id === uid);
    return fProfileReadToday(profile, day, live || null);
  }
  function stopGlobeLive() {
    if (globeUnsub) { globeUnsub(); globeUnsub = null; }
    globeDocs = []; globeList = null;
  }
  function resetOwnLocality(){
    if(localityOwnUnsub){localityOwnUnsub();localityOwnUnsub=null;}
    localityOwnerUid="";ownLocality="";ownCityPublic=false;localityDraft=false;localityOwnLoading=true;localityOwnError=false;
    top.classList.remove("locality-new");
  }
  function refreshGlobeList() {
    const G = window.OgonekGlobe;
    if (!me || !globeList || !G || !G.isOpen()) return;
    const mine = Object.assign(globeDoc(O().summary()), { id: me.uid, rel: "me" });
    const byId = new Map();
    globeDocs.forEach((p) => { if (p.id !== me.uid) byId.set(p.id, Object.assign({}, p, { rel: relOf(p.id) })); });
    Object.keys(friendData).forEach((uid) => {
      const d = friendData[uid]; if (!d) return;
      if (hideGlobe(d)) { byId.delete(uid); return; }
      const live = byId.get(uid);
      if (live?.b === -1 && !live.spots?.some(spot => spot && spot.b >= 0)) {
        const position = G.schedulePosition(readingSchedule(d), O().today());
        if (position.b >= 0) {
          byId.set(uid, {...live, b:position.b, refs:position.refs, plan:position.plan,
            spots:position.spots.map(spot => ({...spot, l:fGlobeReadToday(live,O().today())}))});
        }
      }
      if (!live) {
        try { byId.set(uid, Object.assign(globeFrom(d, d.name, d.photo, (d.friends || []).length), { id: uid, rel: relOf(uid) })); }
        catch (e) { console.warn(e); }
      }
    });
    const list = [mine, ...byId.values()];
    list.forEach((p) => {
      p.gender = p.rel === "me" ? myG() : friendData[p.id]?.gender;
      if (!p.note || (p.rel !== "me" && p.rel !== "friend")) return;
      const d = p.rel === "me" ? O().summary() : friendData[p.id];
      const n = (d && Array.isArray(d.notes) ? d.notes : []).find((z) => z && z.v === p.note);
      if (n && n.w) p.w = String(n.w).slice(0, 1000);
    });
    globeList = list;
    G.setPeople(list);
    refreshLocalities();
    // A live flame might arrive before Firestore updates a friend's profile.
    // Keep an open profile in sync with the globe's authoritative day marker.
    if (activeProfileId && activeProfileId !== me.uid) {
      const shown = document.querySelector(".profile-view");
      const person = friendData[activeProfileId];
      if (shown && person && shown.dataset.readToday !== String(profileReadToday(person, activeProfileId, O().today()))) {
        openProfile(activeProfileId, false, true);
      }
    }
  }
  function globeRelSync() { refreshGlobeList(); }
  function openGlobe() {
    const G = window.OgonekGlobe; if (!G || !me) return;
    stopGlobeLive();
    const mine = Object.assign(globeDoc(O().summary()), { id: me.uid, rel: "me", gender: myG() });
    globeList = [mine];
    G.open({
      people: [mine], visible: !globeHide, loading: true, onClose: stopGlobeLive,
      onAdd: async (id) => { const ok = await addFriendUid(id); if (!ok) return false; return myFollowers.includes(id) ? "friend" : "pending"; },
      onProfile: (id) => openProfile(id === me.uid ? "me" : id),
      friendAction: (p) => compactFriendAction(p.id, serverVerifiedFriends.has(p.id) ? friendData[p.id] : null),
      onToggle: async () => {
        if(hideGlobe({...myProfile,globeHide:false})){openPrivacy();return false}
        globeHide = !globeHide;
        try {
          if(myProfile.privacy)await savePrivacy(me.uid,{...myProfile.privacy,globe:globeHide});
          else await F.setDoc(myRef, { globeHide }, { merge: true });
          publishGlobe(O().summary());
          refreshLocalities();
          O().toast(globeHide ? "Вы скрыты с глобуса" : "Теперь вас видно на глобусе");
        } catch (e) { console.warn(e); globeHide = !globeHide; O().toast("Не удалось. Попробуйте позже."); }
        return !globeHide;
      }
    });
    startLocalities();refreshLocalities();
    sectionCounts.globe();
    refreshPathCount();
    // The previous getDocs call returned a one-time snapshot; live updates
    // now arrive while the globe is open, including on other people's phones.
    const q = F.query(F.collection(db, "globe"), F.limit(1000));
    globeUnsub = F.onSnapshot(q, {includeMetadataChanges:true}, (snap) => {
      if(snap.metadata?.fromCache)return;
      const previousIds = new Set(globeDocs.map(p => p.id));
      globeDocs = [];
      snap.forEach((d) => {
        if (d.id === me.uid) return;
        const x = d.data();
        globeDocs.push({
          id: d.id, name: String(x.name || "Читатель").slice(0, 60), photo: x.photo || "",
          b: typeof x.b === "number" ? x.b : -1,
          spots: Array.isArray(x.spots) ? x.spots.slice(0, 3) : null,
          refs: Array.isArray(x.refs) ? x.refs.slice(0, 3).map(String) : [],
          plan: String(x.plan || ""), streak: x.streak || 0, lit: x.lit || "",
          fc: x.fc || 0, note: typeof x.note === "string" ? x.note.slice(0, 40) : "",
          nd: typeof x.nd === "string" ? x.nd : "", seen: x.seen || ""
        });
      });
      const ids = new Set(globeDocs.map(p => p.id));
      if (!snap.metadata?.fromCache) previousIds.forEach(id => { if (!ids.has(id)) globeReadCache[id] = null; });
      globeDocs.forEach(p => {
        if (!snap.metadata?.fromCache || !Object.prototype.hasOwnProperty.call(globeReadCache, p.id)) globeReadCache[p.id] = p;
      });
      refreshGlobeList();
      renderFriends();
    }, (e) => {
      console.warn("Globe live updates failed", e);
      O().toast("Не удалось обновить глобус. Проверьте интернет.");
      refreshGlobeList();
    });
  }
  // Retry cloud publication on reconnect and when the app returns to the screen.
  function republishPresence() {
    if (!me || !myRef) return;
    const uid = me.uid;
    // If startup failed, refresh from the server *before* publishing local state.
    // Don't overwrite reading entered locally while the server was unavailable.
    if (!progressVerified && !progressRecoveryBusy) {
      progressRecoveryBusy = true;
      const startedAt = presenceRevision, ref = F.doc(db, "users", uid);
      F.getDocFromServer(ref).then((snap) => {
        if (!me || me.uid !== uid) return;
        if (startedAt === presenceRevision && snap.exists() && !pendingProgressWrite) {
          const remote=snap.data(),local=O().getState();
          const recovery=choosePendingProgress(local,remote,uid);
          if (recovery) {
            if (JSON.stringify(recovery)!==JSON.stringify(local)) O().setState(recovery);
            pendingProgressWrite=rememberPendingProgress(uid,O().getState());
          } else {
            O().setState(remote);
          }
        }
        cloudHasPlan = hasSavedPlan(snap.exists() ? snap.data() : null);
        progressVerified = true;
        notifyOnboarding();
        retryProgressWrite();
      }).catch((e) => console.warn("Reading progress recovery failed", e))
        .finally(() => { progressRecoveryBusy = false; });
    }
    // Don't guess the user's globe privacy choice from a blank profile.
    if (!profileReady && !profileRecoveryBusy) {
      profileRecoveryBusy = true;
      ensureProfile(me).then(() => {
        if (!me || me.uid !== uid) return;
        profileReady = true;
        notifyOnboarding();
        retryProgressWrite();
      }).catch((e) => console.warn("Profile recovery failed", e))
        .finally(() => { profileRecoveryBusy = false; });
    }
    if ((presencePending || pendingProgressWrite) && progressVerified && profileReady) retryProgressWrite();
    if (globeList) refreshGlobeList();
  }
  window.addEventListener("online", republishPresence);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) republishPresence(); });
  {
    // глобус открывается кнопкой в центре нижней панели; в «Друзьях» отдельной кнопки больше нет
    window.ogonekOpenGlobe = () => openGlobe();
  }

  /* ---------- поиск друзей: по имени среди друзей, подписчиков и всех читателей «В Слове»; код или почта — сразу профиль ---------- */
  let fsReaders = null, fsReadersAt = 0, fsTimer = 0;
  const fsNorm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  async function fsLoadReaders() {
    if (readerHasCache && readerState === "ready") return readerRows;
    if (fsReaders && Date.now() - fsReadersAt < 300000) return fsReaders;
    const out = [];
    try {
      const snap = await F.getDocs(F.query(F.collection(db, "globe"), F.limit(1000)));
      snap.forEach((d) => { const x = d.data() || {}; out.push({ uid: d.id, name: String(x.name || ""), photo: x.photo || "" }); });
    } catch (e) { console.warn(e); }
    fsReaders = out; fsReadersAt = Date.now(); return out;
  }
  function fsSetup() {
    if ($("fsearch")) return;
    const wrap = el("div", "fsearch"); wrap.id = "fsearch";
    const inp = document.createElement("input"); inp.type = "search"; inp.id = "fsInput"; inp.className = "fsinput";
    inp.placeholder = "Имя, код или почта"; inp.autocomplete = "off"; inp.setAttribute("enterkeyhint", "search");
    inp.setAttribute("aria-label", "Поиск по имени, коду или почте");
    const icon = el("span", "fsicon"); icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="10.5" cy="10.5" r="6.25" stroke="currentColor" stroke-width="1.9"/><path d="m15 15 5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    const clr = el("button", "fsclear", "×"); clr.type = "button"; clr.hidden = true; clr.setAttribute("aria-label", "Очистить");
    const res = el("div", "fsres"); res.id = "fsRes"; res.hidden = true;
    const row = el("div", "fsbar"); row.append(icon, inp, clr); wrap.append(row, res);
    $("friendsList").before(wrap);
    const run = () => { clr.hidden = !inp.value; clearTimeout(fsTimer); fsTimer = setTimeout(() => fsSearch(inp.value), 250); };
    inp.addEventListener("input", run);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(fsTimer); fsSearch(inp.value, true); inp.blur(); } });
    // нажатие в любом другом месте экрана убирает клавиатуру — не нужно жать «Готово»
    const hideKb = (e) => { if (document.activeElement === inp && e.target !== inp && e.target !== clr) inp.blur(); };
    document.addEventListener("touchstart", hideKb, { passive: true, capture: true });
    document.addEventListener("mousedown", hideKb, true);
    clr.addEventListener("click", () => { inp.value = ""; clr.hidden = true; res.hidden = true; res.textContent = ""; inp.focus(); });
  }
  function fsPerson(uid, name, photo, note) {
    const row = el("div", "ffrow freq fsrow"); row.style.cursor = "pointer"; row.title = "Открыть профиль";
    const nm = el("span", "fsname", name || "Читатель");
    row.append(avatarEl(name, photo, 34), nm);
    if (note) row.append(el("small", "fsnote", note));
    const go = el("span", "fsgo", "›"); row.append(go);
    row.addEventListener("click", () => openProfile(uid === me.uid ? "me" : uid));
    return row;
  }
  async function fsSearch(raw, enter) {
    const res = $("fsRes"); if (!res) return;
    const q = String(raw || "").trim(), nq = fsNorm(q);
    if (!nq) { res.hidden = true; res.textContent = ""; return; }
    res.hidden = false; res.textContent = "";
    // код из 6 знаков или почта — ищем точно и открываем профиль
    const code = q.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const looksCode = !/\s/.test(q) && code.length === 6 && /^[A-Za-z0-9-]+$/.test(q), looksMail = q.includes("@");
    if (looksCode || looksMail) {
      const b = el("button", "btn btn-xp fsbtn", looksMail ? "Найти по почте " + q : "Найти по коду " + code); b.type = "button";
      b.addEventListener("click", () => addFriendByCode(q)); res.append(b);
      if (enter) { addFriendByCode(q); return; }
    }
    if (nq.length < 2) { res.append(el("p", "hint fshint", "Введите хотя бы две буквы имени")); return; }
    const words = nq.split(" "), hit = (name) => { const n = fsNorm(name); return words.every((w) => n.includes(w)); };
    const seen = new Set([me.uid]);
    // свои: друзья, заявки, подписчики и подписки
    const mine = [];
    const rel = (u) => myFriends.includes(u) ? "друг" : pendingRequests().includes(u) ? "заявка вам" : myFollowing.includes(u) ? "заявка отправлена" : myFollowers.includes(u) ? "подписчик" : "";
    const known = [...new Set(myFriends.concat(myFollowing, myFollowers))];
    await Promise.all(known.map(async (u) => {
      const d = friendData[u]; let name = d && d.name, photo = d && d.photo;
      if (!name) { const c = await cardOf(u); name = c.name; photo = c.photo; }
      if (name && hit(name)) { mine.push({ uid: u, name, photo }); seen.add(u); }
    }));
    if (fsNorm($("fsInput") && $("fsInput").value) !== nq) return; // пока искали, запрос изменился
    if (mine.length) {
      res.append(el("span", "label", "Ваши друзья и подписки"));
      mine.sort((a, b) => a.name.localeCompare(b.name, "ru")).forEach((p) => res.append(fsPerson(p.uid, p.name, p.photo, rel(p.uid))));
    }
    const wait = el("p", "hint fshint", "Ищу среди читателей «В Слове»…"); res.append(wait);
    const all = await fsLoadReaders();
    if (fsNorm($("fsInput") && $("fsInput").value) !== nq) return;
    wait.remove();
    const others = all.filter((p) => !seen.has(p.uid) && p.name && hit(p.name)).sort((a, b) => a.name.localeCompare(b.name, "ru"));
    if (others.length) {
      res.append(el("span", "label", "Читатели «В Слове» · " + others.length));
      others.slice(0, 30).forEach((p) => res.append(fsPerson(p.uid, p.name, p.photo, "")));
      if (others.length > 30) res.append(el("p", "hint fshint", "Показаны первые 30 — уточните имя"));
    }
    if (!mine.length && !others.length) res.append(el("p", "hint fshint", "Никого не нашли. Попросите у друга код из 6 знаков или его почту Google и введите сюда."));
    else res.append(el("p", "hint fshint", "Нажмите на человека, чтобы открыть профиль и добавить в друзья."));
  }

  function requestSection(reqs) {
    const rq = el("div", "freqs"); rq.append(el("span", "label", "Заявки · " + reqs.length));
    if (!reqs.length) rq.append(el("p", "hint", "Нет новых заявок в друзья."));
      reqs.forEach((u) => {
        const row = el("div", "ffrow freq"), nm = el("span", null, "…"), av = el("div", "favatar", "?");
        row.append(av, nm);
        row.style.cursor = "pointer"; row.title = "Открыть профиль";
        row.addEventListener("click", (e) => { if (!e.target.closest("button")) openProfile(u); });
        const c = cardCache[u] || friendData[u] || {}; nm.textContent = c.name || "Читатель"; av.replaceWith(avatarEl(c.name, c.photo, 34));
        const ok = el("button", "btn btn-xp", "Принять"); ok.type = "button";
        ok.addEventListener("click", async () => { ok.disabled = true; if(!await acceptRequest(u))ok.disabled=false; });
        const no = el("button", "btn", "Отклонить"); no.type = "button";
        no.addEventListener("click", () => { no.disabled = true; declineRequest(u); });
        const bt = el("div", "fbtns"); bt.append(ok, no); row.append(bt); rq.append(row);
      });
    return rq;
  }

  function renderFriendPanel(host, full) {
    if (!host || !me) return;
    const reqs = pendingRequests(), cardsReady = requestsReady(reqs), phase = friendPhase();
    if ((phase !== "ready" || !cardsReady) && !host.dataset.friendReady) {
      const msg = phase === "error" ? "Не удалось загрузить друзей. Проверьте интернет." : "Загрузка друзей…";
      host.setAttribute("aria-busy",phase === "error" ? "false" : "true");
      syncStableRows(host,[["loading",el("p","hint friends-loading",msg)]]);
      return;
    }
    host.dataset.friendReady = "1"; host.setAttribute("aria-busy","false");
    const entries = [];
    if (full || reqs.length) entries.push(["requests",requestSection(reqs)]);
    const rows = sortedRows();
    // Render all friends in place; keep stable order during live updates.
    for(const r of rows) entries.push(["friend:"+r.uid,friendListRow(r)]);
    if(!myFriends.length) entries.push(["empty",el("p","hint",full?"Пока нет друзей.":"Пока нет друзей. Отправьте другу приглашение или введите его код — он получит заявку.")]);

    syncStableRows(host,entries);
  }
  function renderFriends() {
    if (!me) return;
    try { fsSetup(); } catch (e) { console.warn(e); }
    $("myCode").textContent = myCode || "…";
    if (inlineTab === "friends") renderFriendPanel($("friendsList"),false);
    else { if (inlineReadersActive()) startReaders(); updateReaderList(); }
    if (allOpen) {
      if (allTab === "readers" && document.querySelector(".reader-directory")) {
        const metric=document.querySelector(".reader-metrics > span");
        if(metric)metric.textContent="Мои друзья · "+myFriends.length;
        updateReaderList();
      } else drawAll();
    }
    // на пути — только друзья
    const pathPeople = myFriends.filter((u) => friendData[u]&&!friendData[u].privacy?.activity).map((u) => ({ id: u, name: friendData[u].name, photo: friendData[u].photo, gender: friendData[u].gender, nt: friendData[u].ntNext || 0, ot: friendData[u].otNext || 0, conf: friendData[u].conf || null, notes: Array.isArray(friendData[u].notes) ? friendData[u].notes.slice(0, 10) : [], plan: friendData[u].plan || "spb", keys: friendData[u].keys, refs: (Array.isArray(friendData[u].keys) && friendData[u].keys.length ? friendData[u].keys : ["nt", "ot"]).map((k) => friendData[u][k + "Ref"] || null) }));
    const pathSignature = JSON.stringify(pathPeople);
    if (pathSignature !== lastPathPeople) { lastPathPeople = pathSignature; O().setPathPeople(pathPeople); }
  }

  $("addFriend").addEventListener("click", () => addFriendByCode($("friendCode").value));
  $("friendCode").addEventListener("keydown", (e) => { if (e.key === "Enter") addFriendByCode($("friendCode").value); });
  // копирование без всплывающих окон: сначала Clipboard API, иначе скрытое поле + execCommand (работает и на http)
  function copyText(text) {
    const legacy = () => {
      const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0"; document.body.append(ta);
      ta.select(); ta.setSelectionRange(0, text.length);
      let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove(); return ok;
    };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, () => legacy());
    return Promise.resolve(legacy());
  }
  $("copyInvite").addEventListener("click", async () => {
    const btn = $("copyInvite");
    const link = location.origin + location.pathname + "?add=" + myCode;
    const text = (window.confInviteText && window.confInviteText(myCode)) || ("Мой код в «В Слове»: " + myCode + "\n" + link);
    const ok = await copyText(text);
    if (ok) {
      btn.classList.remove("copied"); void btn.offsetWidth; btn.classList.add("copied"); btn.textContent = "Скопировано ✓";
      const r = btn.getBoundingClientRect(); if (O().burst) O().burst(r.left + r.width / 2, r.top + r.height / 2, 24);
      if (O().vibrate) O().vibrate([30, 40, 30]);
      O().toast("Приглашение скопировано. Отправьте его другу.");
      clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove("copied"); btn.textContent = "Скопировать приглашение"; }, 2500);
    } else {
      O().toast("Не удалось скопировать. Ваш код: " + myCode);
    }
  });

  /* ---------- обязательное имя при первом входе ---------- */
  function askName(user) {
    return new Promise((resolve) => {
      const modal = el("div", "fmodal namegate"), sheet = el("div", "fsheet");
      sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
      const h = el("h2", null, "Как вас зовут?");
      const p = el("p", "hint", "Это имя увидят ваши друзья. Без имени продолжить нельзя."); p.style.margin = "0";
      const inp = document.createElement("input"); inp.type = "text"; inp.maxLength = 40; inp.className = "nickin";
      inp.placeholder = "Например: " + ((user.displayName || "Илья").split(" ")[0]); inp.setAttribute("aria-label", "Имя"); inp.autocomplete = "given-name";
      const go = el("button", "btn-main", "Продолжить"); go.type = "button"; go.disabled = true;
      const ok = () => inp.value.replace(/\s+/g, " ").trim().length >= 2;
      inp.addEventListener("input", () => { go.disabled = !ok(); });
      const save = async () => {
        if (!ok()) { inp.focus(); return; }
        go.disabled = true; go.textContent = "Сохраняю…";
        const nick = inp.value.replace(/\s+/g, " ").trim().slice(0, 40);
        myNick = nick; myNameSet = true;
        try {
          await F.setDoc(myRef, { nick, name: nick, nameSet: true }, { merge: true });
          await F.setDoc(F.doc(db, "cards", user.uid), { name: nick, photo: user.photoURL || "" }).catch(() => {});
        } catch (e) { console.warn(e); }
        setTopName(); modal.remove(); resolve();
      };
      go.addEventListener("click", save);
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") save(); });
      sheet.append(h, p, inp, go); modal.append(sheet); document.body.append(modal);
      setTimeout(() => inp.focus(), 50);
    });
  }

  /* ---------- напоминание в 22:00: пуш через Firebase Cloud Messaging, рассылает GitHub Actions (.github/scripts/remind.py) ---------- */
  const REMIND_KEY = "ogonek-remind", REMIND_HIDE = "ogonek-remind-hide";
  const pushCapable = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && "ontouchend" in document);
  const remindOn = () => lsGet(REMIND_KEY) !== "0" && "Notification" in window && Notification.permission === "granted"; // включено по умолчанию
  const PUSH_VAPID = "BIc37qNaLRgycnLj62eWHOIDVa9YSZYZlPUrOZ8XFFJr2UNZcNtZj7QEPr1k-mq-wJuWlh2ZcVB5DxT0N-fmdY0";
  let MSG = null, pushPending = null;
  function pushDeadline(promise, ms = 15000) {
    let timer;
    return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("timeout")),ms);})]).finally(()=>clearTimeout(timer));
  }
  async function pushToken() {
    if (pushPending) return pushPending;
    pushPending = (async () => {
      let step = "service-worker";
      try {
        const reg = await pushDeadline(navigator.serviceWorker.register("sw.js"));
        await pushDeadline(navigator.serviceWorker.ready);
        step = "messaging";
        if (!MSG) { const Msg = await pushDeadline(import(SDK + "firebase-messaging.js")); if (!(await pushDeadline(Msg.isSupported()))) throw new Error("unsupported"); MSG = { Msg, m: Msg.getMessaging(app) }; }
        step = "subscription";
        // Migrate old subscriptions to the project's VAPID key.
        const sub = await pushDeadline(reg.pushManager.getSubscription());
        const wanted = Uint8Array.from(atob(PUSH_VAPID.replace(/-/g,"+").replace(/_/g,"/")), x=>x.charCodeAt(0));
        const actual = sub?.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
        if (sub && (actual ? actual.length !== wanted.length || actual.some((v,i)=>v!==wanted[i]) : lsGet("ogonek-push-vapid") !== PUSH_VAPID)) {
          const removed = await pushDeadline(sub.unsubscribe());
          if (!removed && await pushDeadline(reg.pushManager.getSubscription())) throw new Error("old-push-subscription");
        }
        step = "token";
        const token = await pushDeadline(MSG.Msg.getToken(MSG.m, { serviceWorkerRegistration: reg, vapidKey: PUSH_VAPID }));
        if (!token) throw new Error("empty-push-token");
        lsSet("ogonek-push-vapid", PUSH_VAPID);
        return token;
      } catch (e) {
        const err = new Error("push-registration");
        err.pushStep=step; err.pushCode=e?.code || e?.name || "error";
        if (e?.message==="timeout") err.pushCode="timeout";
        throw err;
      }
    })();
    try { return await pushPending; } finally { pushPending = null; }
  }
  async function savePush(token, on) {
    let cfg = null, hours = [22]; try { cfg = O().ntLoad(); hours = O().ntHours(cfg); } catch (e) {}
    const base = { on: !!on && hours.length > 0, hour: hours.includes(22) ? 22 : (hours[hours.length - 1] || 22), tz: -new Date().getTimezoneOffset(), updated: F.serverTimestamp() };
    if (token) base.tokens = F.arrayUnion(token);
    const ref = F.doc(db, "push", me.uid);
    // новые поля: hours (все часы напоминаний) и friends; если правила Firestore их ещё не знают — сохраняем как раньше
    try { await F.setDoc(ref, Object.assign({}, base, { hours, friends: cfg ? !!cfg.friends : true }), { merge: true }); }
    catch (e) { console.warn(e); await F.setDoc(ref, base, { merge: true }); }
  }
  // окно «Уведомления» (из меню имени и из подсказки «Новое»)
  window.ogonekOpenNotify = () => openNotifySettings();
  function notifyStatus() { if (!pushCapable()) return "unsupported"; return Notification.permission; }
  function openNotifySettings() {
    O().openNotify({
      status: notifyStatus,
      ask: () => enableReminder(),
      save: async (c, hours) => {
        lsSet(REMIND_KEY, hours.length ? "1" : "0");
        if (notifyStatus() !== "granted") return;
        const t = hours.length || c.friends !== false ? await pushToken() : null;
        await savePush(t, hours.length > 0);
      },
      test: async () => {
        if (notifyStatus() !== "granted") return "Сначала разрешите уведомления в настройках телефона.";
        // Same local preview as dev. No FCM registration or network request:
        // the user just wants to see what the notification looks like.
        try {
          const reg = await pushDeadline(navigator.serviceWorker.ready, 5000);
          await pushDeadline(reg.showNotification("В Слове", {
            body: "Так будет выглядеть напоминание: пламя сегодня ещё не горит 🙏",
            icon: "icon-192.png",
            tag: "ogonek-test"
          }), 5000);
          return "";
        } catch (e) {
          console.warn(e);
          return "Не получилось показать уведомление. Попробуйте ещё раз.";
        }
      }
    });
  }
  async function enableReminder() {
    if (!me) return;
    if (!pushCapable()) {
      if (isIOS()) { O().toast("На iPhone напоминания работают, когда приложение «В Слове» добавлено на экран «Домой». Откройте его оттуда и включите снова."); const l = $("installLink"); if (l && !l.hidden) l.click(); }
      else O().toast("Этот браузер не умеет присылать уведомления. Попробуйте Chrome.");
      return;
    }
    let perm = Notification.permission;
    if (perm === "default") { try { perm = await Notification.requestPermission(); } catch (e) {} }
    if (perm !== "granted") { O().toast("Уведомления запрещены. Разрешите их для приложения «В Слове» в настройках браузера или телефона."); return; }
    try {
      const t = await pushToken(); await savePush(t, true);
      lsSet(REMIND_KEY, "1"); lsSet(REMIND_HIDE, null);
      { let tx = "22:00"; try { tx = O().ntText(O().ntLoad()); } catch (e) {} O().toast("Готово! Если не прочитаете, «В Слове» напомнит: " + tx); }
    } catch (e) { console.warn(e); O().toast("Не получилось включить напоминание. Проверьте интернет и попробуйте ещё раз."); }
  }
  async function disableReminder() {
    lsSet(REMIND_KEY, "0");
    try { await savePush(null, false); } catch (e) { console.warn(e); }
    O().toast("Напоминание выключено");
  }
  let pushLastRefresh = 0;
  async function refreshPush() {
    if (!me || !pushCapable() || Notification.permission !== "granted") return false;
    const uid = me.uid;
    try {
      const reminders = remindOn(), friends = O().ntLoad().friends !== false;
      const token = reminders || friends ? await pushToken() : null;
      if (me?.uid !== uid) return false;
      await savePush(token, reminders);
      pushLastRefresh = Date.now();
      return true;
    } catch (e) { console.warn(e); return false; }
  }
  // Переподключение при входе и возвращении на главный экран.
  function autoReminder() { if (me) refreshPush(); }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && me && Date.now()-pushLastRefresh>300000) refreshPush();
  });

  /* ---------- меню пользователя в шапке: «О себе» и «Выйти» ---------- */
  function closeUserMenu() { const m = document.querySelector(".usermenu"); if (m) m.remove(); top.setAttribute("aria-expanded", "false"); document.removeEventListener("click", outsideMenu, true); document.removeEventListener("keydown", escMenu); }
  function outsideMenu(e) { const m = document.querySelector(".usermenu"); if (m && !m.contains(e.target) && e.target !== top) closeUserMenu(); }
  function escMenu(e) { if (e.key === "Escape") { closeUserMenu(); top.focus(); } }
  // Read-only diagnostics, opened from the account menu. Never changes a
  // reading mark, profile or globe: compare what this phone displays with
  // actual Firestore documents to locate account-specific sync failures.
  function nextPassagesFromState(state) {
    if (!state || typeof state !== "object") return "нет данных";
    try {
      const schedule = window.OgonekBibleSchedule.buildSched(state.schedDef || { id: "spb" });
      const plan = schedule.plan || [];
      const one = (key, index) => {
        if (!(schedule.keys || []).includes(key)) return "нет в расписании";
        const track = state[key] || {}, marked = new Set(track.read || []),
          skipped = new Set(track.skip || []);
        const pos = plan.findIndex((_, i) => !marked.has(i) && !skipped.has(i) && plan[i][index]);
        const count = marked.size;
        return pos < 0 ? "завершено (" + count + " отметок)" :
          String(plan[pos][index] || "") + " " + String(plan[pos][index + 1] || "") +
          " (" + count + " отметок)";
      };
      return "НЗ: " + one("nt",0) + "\nВЗ: " + one("ot",2);
    } catch (e) { return "Невозможно определить главу: " + String(e.message || e).slice(0, 70); }
  }
  function profilePassages(data) {
    const ps = data && data.globeSchedule && data.globeSchedule.passages;
    if (!Array.isArray(ps)) return "нет опубликованного расписания";
    return ps.map(p => String(p.label || "Отрывок") + ": " +
      String(p.ref || "завершено") + (p.last ? " (последняя отметка: " + String(p.last) + ")" : "")).join("\n")
      || "нет отрывков";
  }
  function openSyncDiagnostics() {
    if (!me) return;
    closeUserMenu();
    const uid = me.uid;
    const old = document.querySelector(".ogsync-modal");
    if (old) old.remove();
    const modal = el("div","fmodal ogsync-modal"), sheet = el("div","fsheet");
    sheet.setAttribute("role","dialog"); sheet.setAttribute("aria-modal","true");
    sheet.setAttribute("aria-label","Проверка синхронизации чтения");
    const heading = el("h2",null,"Проверка синхронизации");
    const hint = el("p","hint","Сравнение данных этого телефона и Firebase. Ничего не меняет.");
    const report = el("div","freading","Загрузка данных с сервера…");
    report.style.whiteSpace = "pre-wrap";
    report.style.overflowWrap = "anywhere";
    report.style.fontSize = "14px";
    const buttons = el("div","row");
    buttons.style.display = "flex"; buttons.style.flexWrap = "wrap"; buttons.style.gap = "8px";
    const check = el("button","btn-main","Проверить снова"), copy = el("button","btn-main","Копировать"), close = el("button","btn-main","Закрыть");
    [check,copy,close].forEach(b => { b.type = "button"; buttons.append(b); });
    close.addEventListener("click",()=>modal.remove());
    modal.addEventListener("click",e=>{ if(e.target===modal)modal.remove(); });
    let currentReport = "";
    const fetchReport = async () => {
      if (!me || me.uid !== uid) { report.textContent = "Вход в аккаунт изменился."; return; }
      report.textContent = "Проверяю три документа Firebase…";
      const names = ["users","profiles","globe"];
      const result = await Promise.all(names.map(async name => {
        try {
          const snap = await F.getDocFromServer(F.doc(db,name,uid));
          return snap.exists() ? {data:snap.data()} : {error:"документ отсутствует"};
        } catch (e) { return {error:String((e && (e.code || e.message)) || e).slice(0,100)}; }
      }));
      if (!me || me.uid !== uid || !modal.isConnected) return;
      const local = O().getState(), summary = O().summary();
      const published = result[1].data || {}, globe = result[2].data || {};
      const title = (name, value) => name + "\n" + value;
      const sections = [
        title("НА ТЕЛЕФОНЕ",nextPassagesFromState(local)),
        title("FIREBASE · ПРОГРЕСС (users)",result[0].error || nextPassagesFromState(result[0].data)),
        title("FIREBASE · ПРОФИЛЬ (profiles)",result[1].error || profilePassages(published)),
        title("FIREBASE · ГЛОБУС (globe)",result[2].error || ((globe.refs || []).join("\n") || "нет отрывков")),
        "Текущий локальный профиль:\n" + profilePassages(summary),
        "Огонь на сервере: " + (globe.lit || "нет") + "; сегодня: " + O().today(),
        "Готовность прогресса: " + (progressVerified?"да":"нет") +
          "; готовность профиля: " + (profileReady?"да":"нет"),
        "Незавершённая публикация: " + (presencePending?"да":"нет"),
        "Последний успешный обмен: " + (lastReadingSyncAt || "нет данных"),
        "Последняя ошибка: " + (lastReadingSyncError || "не зафиксирована"),
        "Версия: 20261121010000"
      ];
      currentReport = sections.join("\n\n");
      report.textContent = currentReport;
    };
    check.addEventListener("click",fetchReport);
    copy.addEventListener("click",async()=>{
      try { await navigator.clipboard.writeText(currentReport); O().toast("Диагностика скопирована"); }
      catch(e) { O().toast("Сделайте скриншот проверки синхронизации"); }
    });
    sheet.append(heading,hint,report,buttons); modal.append(sheet); document.body.append(modal);
    fetchReport();
  }
  function toggleUserMenu() {
    if (document.querySelector(".usermenu")) { closeUserMenu(); return; }
    const m = el("div", "usermenu"); m.setAttribute("role", "menu");
    const who = el("div", "umwho", me ? myName() : "");
    const item = (cls, icon, text) => { const b = el("button", "umitem umico" + cls); b.type = "button"; b.setAttribute("role", "menuitem"); const i = el("span", "umi"); try { i.append(O().ico(icon)); } catch (e) {} const t = el("span", "umt", text); b.append(i, t); return b; };
    const about = item(window.ogonekPtr && window.ogonekPtr() === "on" ? " ptr" : "", "user", "Профиль");
    about.addEventListener("click", () => { closeUserMenu(); openProfile("me", true); });
    const bell = item("", "bell", "Уведомления");
    try { if (O().ntNew && O().ntNew()) bell.append(el("span", "newbadge", "Новое")); } catch (e) {}
    bell.addEventListener("click", () => { closeUserMenu(); openNotifySettings(); });
    const awards = item("", "awards", "Награды");
    awards.addEventListener("click", () => { closeUserMenu(); if(O().openMyAwards) O().openMyAwards(); });
    const out = item(" danger", "exit", "Выйти"), outT = out.querySelector(".umt");
    out.addEventListener("click", () => {
      if (out.dataset.armed) { closeUserMenu(); O().setRemote(null); O().onSave = null; A.signOut(auth); return; }
      out.dataset.armed = "1"; outT.textContent = "Нажмите ещё раз, чтобы выйти";
      setTimeout(() => { delete out.dataset.armed; outT.textContent = "Выйти"; }, 3000);
    });
    const privacy=item(" privacy-menu","user","Конфиденциальность");
    privacy.querySelector(".umt").append(el("small","privacy-menu-sub",audiences[myProfile.privacy?.audience||"public"]));
    privacy.onclick=()=>{closeUserMenu();openPrivacy()};
    const statistics=item("","stats","Статистика");
    statistics.onclick=()=>{closeUserMenu();O().openStatistics?.()};
    m.append(who, about, privacy, bell, statistics, awards, out);
    const r = top.getBoundingClientRect();
    m.style.top = (r.bottom + window.scrollY + 6) + "px";
    m.style.right = Math.max(8, document.documentElement.clientWidth - r.right) + "px";
    document.body.append(m); top.setAttribute("aria-expanded", "true"); about.focus();
    setTimeout(() => { document.addEventListener("click", outsideMenu, true); document.addEventListener("keydown", escMenu); }, 0);
  }

  /* ---------- онлайн-команды конференции «Восхождение на Синай» ---------- */
  let teamInvUnsub = null;
  function setupTeams() {
    if (!window.confNet) return;
    const tref = (code) => F.doc(db, "teams", code);
    const net = {
      uid: me.uid, name: () => myName(), get photo() { return myPhoto(); }, code: () => myCode,
      cheer: (uid, i, join) => sendMsg(uid, i, join ? "confjoin" : "conf"),
      cheerLeft: () => left("conf"),
      cheerSent: (uid, join) => sentToday(uid, join ? "confjoin" : "conf"),
      friends: () => myFriends.filter((u) => sameSex(friendData[u])).map((u) => ({ uid: u, name: (friendData[u] && friendData[u].name) || "Друг", photo: (friendData[u] && friendData[u].photo) || "", g: (friendData[u] && friendData[u].gender) || "" })),
      async create(data) {
        for (let i = 0; i < 6; i++) {
          const code = randomCode();
          const ok = await F.runTransaction(db, async (tx) => {
            const s = await tx.get(tref(code));
            if (s.exists()) return false;
            tx.set(tref(code), Object.assign({}, data, { code, owner: me.uid, members: [me.uid] }));
            return true;
          }).catch((e) => { console.warn(e); return false; });
          if (ok) return code;
        }
        throw new Error("Не удалось создать команду");
      },
      async get(code) { const s = await F.getDoc(tref(code)); return s.exists() ? s.data() : null; },
      watch(code, cb, err) { return F.onSnapshot(tref(code), (s) => cb(s.exists() ? s.data() : null), (e) => { console.warn(e); if (e && e.code === "permission-denied") cb(null); if (err) err(e); }); },
      act(code, fn) {
        return F.runTransaction(db, async (tx) => {
          const s = await tx.get(tref(code));
          if (!s.exists()) return false;
          const p = fn(s.data());
          if (!p) return false;
          tx.update(tref(code), p);
          return true;
        });
      },
      update(code, patch) { return F.updateDoc(tref(code), patch); },
      invite(uid, code, tname) {
        return F.setDoc(F.doc(db, "teaminv", uid, "inbox", code), { from: me.uid, name: String(myName()).slice(0, 60), team: code, tname: String(tname).slice(0, 40), at: Date.now() });
      },
      dropInvite(code) { return F.deleteDoc(F.doc(db, "teaminv", me.uid, "inbox", code)).catch(() => {}); }
    };
    if (teamInvUnsub) teamInvUnsub();
    teamInvUnsub = F.onSnapshot(F.collection(db, "teaminv", me.uid, "inbox"), (qs) => {
      const list = []; qs.forEach((d) => list.push(d.data()));
      if (window.confNet && window.confNet.invites) window.confNet.invites(list);
    }, (e) => console.warn(e));
    const team = new URLSearchParams(location.search).get("team");
    if (team) history.replaceState(null, "", location.pathname);
    window.confNet(net, team);
  }

  /* ---------- группы: читать вместе (groups/{КОД}) ---------- */
  let groupsUnsub = null, groupInvUnsub = null;
  function setupGroups() {
    if (!window.ogGroupsNet) return;
    const gref = (code) => F.doc(db, "groups", code);
    const nm = () => String(myName() || "Читатель").slice(0, 40), ph = () => myPhoto();
    const net = {
      uid: me.uid, name: nm, photo: ph(),
      del: () => F.deleteField(),
      // друзья из «В Слове» — чтобы позвать их в группу
      friends: () => myFriends.filter((u) => sameSex(friendData[u])).map((u) => ({ uid: u, name: (friendData[u] && friendData[u].name) || "Друг", photo: (friendData[u] && friendData[u].photo) || "", g: (friendData[u] && friendData[u].gender) || "" })),
      invite(uid, code, gname) {
        return F.setDoc(F.doc(db, "groupinv", uid, "inbox", code), { from: me.uid, name: nm(), photo: ph(), group: code, gname: String(gname || "").slice(0, 60), at: Date.now() });
      },
      dropInvite(code) { return F.deleteDoc(F.doc(db, "groupinv", me.uid, "inbox", code)).catch(() => {}); },
      // отозвать своё приглашение / проверить, ждёт ли оно ещё ответа
      revoke(uid, code) { return F.deleteDoc(F.doc(db, "groupinv", uid, "inbox", code)); },
      async invAlive(uid, code) { const s = await F.getDoc(F.doc(db, "groupinv", uid, "inbox", code)); return s.exists(); },
      watchInv(cb) {
        if (groupInvUnsub) groupInvUnsub();
        groupInvUnsub = F.onSnapshot(F.collection(db, "groupinv", me.uid, "inbox"),
          (qs) => { const list = []; qs.forEach((d) => list.push(d.data())); cb(list); }, (e) => console.warn(e));
      },
      watchMine(cb) {
        if (groupsUnsub) groupsUnsub();
        groupsUnsub = F.onSnapshot(F.query(F.collection(db, "groups"), F.where("members", "array-contains", me.uid)),
          (qs) => { const list = []; qs.forEach((d) => list.push(d.data())); list.sort((x, y) => String(x.created || "").localeCompare(String(y.created || ""))); cb(list); },
          (e) => console.warn(e));
        return () => { if (groupsUnsub) { groupsUnsub(); groupsUnsub = null; } };
      },
      async create(data) {
        for (let i = 0; i < 6; i++) {
          const code = randomCode();
          const ok = await F.runTransaction(db, async (tx) => {
            const s = await tx.get(gref(code));
            if (s.exists()) return false;
            tx.set(gref(code), Object.assign({}, data, { code, owner: me.uid, members: [me.uid], names: { [me.uid]: nm() }, photos: { [me.uid]: ph() } }));
            return true;
          }).catch((e) => { console.warn(e); return false; });
          if (ok) { track("createGroup"); track("group"); return code; }
        }
        throw new Error("Не удалось создать группу");
      },
      async get(code) { const s = await F.getDoc(gref(code)); return s.exists() ? s.data() : null; },
      update(code, patch) { return F.updateDoc(gref(code), patch); },
      remove(code) { return F.deleteDoc(gref(code)); }, // удалить группу — только создатель
      join(code) {
        return F.runTransaction(db, async (tx) => {
          const s = await tx.get(gref(code)); if (!s.exists()) return false;
          const d = s.data(), m = d.members || [];
          if (m.includes(me.uid)) return "member";
          if (m.length >= (d.size || 4)) return false;
          tx.update(gref(code), { members: m.concat(me.uid), ["names." + me.uid]: nm(), ["photos." + me.uid]: ph() });
          return true;
        }).then(result => {
          if (result === true) { track("joinGroup"); track("group"); }
          return !!result;
        });
      },
      leave(code) {
        return F.runTransaction(db, async (tx) => {
          const s = await tx.get(gref(code)); if (!s.exists()) return;
          const d = s.data(), m = (d.members || []).filter((u) => u !== me.uid);
          if (!m.length) { tx.delete(gref(code)); return; }
          const patch = { members: m };
          if (d.owner === me.uid) patch.owner = m[0]; // создатель ушёл — группу ведёт следующий
          tx.update(gref(code), patch);
        });
      }
    };
    const q = new URLSearchParams(location.search), code = (q.get("group") || q.get("fire") || "").toUpperCase();
    if (code) history.replaceState(null, "", location.pathname);
    window.ogGroupsNet(net, /^[A-Z0-9]{6}$/.test(code) ? code : null);
  }

  /* ---------- session ---------- */
  // для «первого входа по шагам» (index.html openOnb)
  window.ogSignIn = () => $("googleBtn").click();
  window.ogSkipLogin = () => { lsSet(SKIP_KEY, "1"); $("auth").hidden = true; showLoginLink(); };
  window.ogAuthInfo = () => ({ logged: !!me, name: me ? myName() : "", nameSet: myNameSet, onboardingStatus: onboardingStatus() });
  window.ogEnableReminder = () => enableReminder();
  window.ogSaveNick = async (nick) => {
    if (!me) throw new Error("Not signed in");
    nick = String(nick || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (nick.length < 2) throw new Error("Invalid name");
    const uid = me.uid;
    await F.setDoc(F.doc(db, "profiles", uid), { nick, name: nick, nameSet: true }, { merge: true });
    if (!me || me.uid !== uid) throw new Error("Account changed");
    myNick = nick; myNameSet = true; setTopName();
    myProfile = Object.assign({}, myProfile, { nick, name: nick, nameSet: true });
    F.setDoc(F.doc(db, "cards", uid), { name: nick, photo: myPhoto() }).catch((e) => console.warn(e));
    try { publishSummary(); } catch (e) {}
  };
  A.onAuthStateChanged(auth, async (user) => {
    if (user !== auth.currentUser) return;
    surveyUser = null;
    sessionResolved = true;
    clearTimeout(startupTimer);
    top.hidden = false;
    window.__ogLoaded = false;
    cloudHasPlan = false;
    if (!user) finishAuthStartup();
    if (user) track("visit");
    sectionCounts.setSignedIn(!!user, document.body.dataset.page || "home");
    refreshPathCount();
    window.OgonekGlobe?.close();resetOwnLocality();document.querySelector(".privacy-modal")?.remove();
    friendUpdates.clear(); closeAll(); closeProfile(); stopReaders(true); fsReaders = null; fsReadersAt = 0;
    friendsLoaded = false; lastPathPeople = ""; lastFof = ""; friendPreviews = Object.create(null); friendUnavailable.clear();
    clearTimeout(friendLoadTimer); friendLoadExpired = false; friendOrder = []; ownProgressSettled = false;
    requestCardsReady.clear(); requestCardsWaiting.clear();
    const friendHost = $("friendsList"); friendHost.replaceChildren(); delete friendHost.dataset.friendReady;
    $("friendsDirectory").replaceChildren();
    inlineTab = "friends"; $("friendsTab").setAttribute("aria-pressed","true"); $("friendsAll").setAttribute("aria-pressed","false");
    $("friendsList").hidden = false; $("friendsDirectory").hidden = true; readerSearch = "";
    clearTimeout(fsTimer);
    if ($("fsInput")) $("fsInput").value = "";
    if ($("fsRes")) { $("fsRes").hidden = true; $("fsRes").replaceChildren(); }
    if ($("fsearch")) { const clear = $("fsearch").querySelector(".fsclear"); if(clear) clear.hidden=true; }
    myProfile = {}; globeHide=false; myCode = ""; myNick = ""; myNameSet = false;
    Object.keys(cardCache).forEach(id=>delete cardCache[id]);
    Object.values(friendUnsubs).forEach((u) => u()); friendUnsubs = {}; friendData = {}; serverVerifiedFriends.clear(); globeReadCache = Object.create(null); myFriends = []; myFollowing = []; myFollowers = []; myDeclined = [];
    if (myUnsub) { myUnsub(); myUnsub = null; }
    if (inboxUnsub) { inboxUnsub(); inboxUnsub = null; } cheerQueue = []; seenCheers.clear();
    if (teamInvUnsub) { teamInvUnsub(); teamInvUnsub = null; } if (window.confNet) window.confNet(null);
    if (groupsUnsub) { groupsUnsub(); groupsUnsub = null; } if (groupInvUnsub) { groupInvUnsub(); groupInvUnsub = null; } if (window.ogGroupsNet) window.ogGroupsNet(null);
    if (!user) {
      closeUserMenu(); closeAll(); top.removeAttribute("aria-haspopup"); top.removeAttribute("aria-expanded"); top.title = "";
      if (window.OgonekGlobe) window.OgonekGlobe.close();
      clearTimeout(pubTimer); presenceSequence++; presencePending = false; pendingProgressWrite = null;
      progressVerified = false; profileReady = false;
      progressRecoveryBusy = false; profileRecoveryBusy = false;
      me = null; O().setRemote(null); O().onSave = null; O().onPersonClick = null; O().setPathPeople([]); closeProfile();
      $("friendsCard").hidden = true; $("inviteCard").hidden = true;
      { const fe = $("friendsEmpty"); if (fe) fe.hidden = false; }
      if (lsGet(OWNER_KEY)) { lsSet(OWNER_KEY, null); O().setState(O().fresh()); }
      top.textContent = "Войти"; top.classList.remove("user"); topAction = () => { lsSet(SKIP_KEY, null); $("auth").hidden = false; };
      if (lsGet(SKIP_KEY)) { $("auth").hidden = true; showLoginLink(); }
      else { $("account").hidden = true; $("auth").hidden = false; }
      return;
    }
    clearTimeout(pubTimer); presenceSequence++; presencePending = false; pendingProgressWrite = null;
    progressVerified = false; profileReady = false; presenceRevision = 0;
    progressRecoveryBusy = false; profileRecoveryBusy = false;
    me = user; lsSet(SKIP_KEY, null); O().setMyPhoto(user.photoURL);
    top.textContent = (myNick || user.displayName || user.email || "Аккаунт").split(" ")[0]; top.classList.add("user");
    top.title = "Вы вошли как " + (user.displayName || user.email || "");
    top.setAttribute("aria-haspopup", "menu"); top.setAttribute("aria-expanded", "false");
    topAction = () => toggleUserMenu();
    $("auth").hidden = true; $("account").hidden = true;
    $("storage").textContent = "Прогресс сохраняется в вашем аккаунте";
    autoReminder();

    // progress left on this device by another account is not mixed in
    const owner = lsGet(OWNER_KEY);
    if (owner && owner !== user.uid) O().setState(O().fresh());
    lsSet(OWNER_KEY, user.uid);

    const ref = F.doc(db, "users", user.uid);
    myRef = F.doc(db, "profiles", user.uid);
    // Make the friends interface available before any network reads finish.
    $("friendsCard").hidden = false; $("inviteCard").hidden = false;
    { const fe = $("friendsEmpty"); if (fe) fe.hidden = true; }
    renderFriends();
    friendLoadTimer = setTimeout(()=>{if(me && me.uid===user.uid){friendLoadExpired=true;renderFriends();}},12000);
    // Fetch own social profile and reading state in parallel.
    profileRecoveryBusy = true;
    const startupProfile = ensureProfile(user).then(() => ({ok:true}), error => ({ok:false,error}));
    progressRecoveryBusy = true;
    let startupNeedsProgressWrite = false;
    try {
      // getDoc may return a stale cached snapshot after a failed connection.
      // Publish reading to friends only after checking the server itself.
      const snap = await F.getDocFromServer(ref);
      if (!me || me.uid !== user.uid) return; // an older login cannot replace the next user's progress
      const local = O().getState(), remote = snap.exists() ? snap.data() : null;
      cloudHasPlan = hasSavedPlan(remote);
      if (remote) {
        const recovery=choosePendingProgress(local,remote,user.uid);
        if (recovery) {
          if (JSON.stringify(recovery)!==JSON.stringify(local)) O().setState(recovery);
          // Publish the locally completed reading to all three documents
          // once the profile's visibility and invitation fields are loaded.
          console.info("Recovering locally completed reading absent from the cloud");
          presencePending = true;
          startupNeedsProgressWrite = true;
        } else {
          O().setState(remote);
          // Loading a just-completed plan may archive it during render.
          // Persist that change even though this was nominally read-only login.
          const loaded=O().getState();
          if (JSON.stringify(loaded.finished||[])!==JSON.stringify(remote.finished||[]) ||
              JSON.stringify(loaded.extra||{})!==JSON.stringify(remote.extra||{}))
            startupNeedsProgressWrite=true;
        }
      } else {
        const saved=savedPendingProgress(user.uid);
        if(saved) O().setState(saved.state);
        presencePending = true;
        startupNeedsProgressWrite = true;
      }
      progressVerified = true;
    } catch (e) { console.warn(e); O().toast("Не удалось загрузить прогресс. Проверьте интернет."); }
    finally { if(me && me.uid===user.uid){progressRecoveryBusy = false; ownProgressSettled = true; friendUpdates.request();} }
    if (!me || me.uid !== user.uid) return;
    if (O().progressLoaded) O().progressLoaded();
    finishAuthStartup();
    try { window.dispatchEvent(new Event("og-auth")); } catch (e) {}
    // One save action must never send /users on a different queue from
    // /profiles and /globe: an older queued write used to restore Genesis 50.
    O().setRemote((progressSnapshot) => {
      return queueProgressWrite(progressSnapshot);
    });
    O().onSave = () => { renderFriends(); if (globeList) refreshGlobeList(); };
    publishSummary();

    try {
      try { const result = await startupProfile; if (!me || me.uid !== user.uid) return; if (!result.ok) throw result.error; profileReady = true; if (progressVerified && (presencePending || pendingProgressWrite)) retryProgressWrite(); }
      catch (e) { console.warn("Profile initialization failed; keep reading sync active", e); O().toast("Не удалось полностью загрузить профиль. Синхронизация продолжится при подключении."); }
      finally { profileRecoveryBusy = false; }
      if (!me || me.uid !== user.uid) return;
      notifyOnboarding();
      if (progressVerified && profileReady && !myNameSet && !window.__onbActive && !document.body.classList.contains("onbon")) await askName(user); // в «первом входе» имя спрашивается на своём шаге
      if (!me || me.uid !== user.uid) return;
      if (user.email) F.setDoc(F.doc(db, "emails", user.email.toLowerCase()), { uid: user.uid }).catch((e) => console.warn(e));
      $("myEmail").textContent = user.email || "";
      $("myId").textContent = user.uid;
      $("friendsCard").hidden = false; $("inviteCard").hidden = false;
      { const fe = $("friendsEmpty"); if (fe) fe.hidden = true; } // подсказка «Войдите через Google» не нужна
      renderFriends();
      // A read-only login may refresh public presence, but must not overwrite
      // private reading with a stale snapshot after a correction on another device.
      if (pendingProgressWrite) retryProgressWrite();
      else if (startupNeedsProgressWrite && progressVerified && presenceRevision === 0)
        queueProgressWrite(O().getState());
      else publishSummary(true);
      window.ogSetGender = (g) => { if (g !== "m" && g !== "f") return; if (myProfile.gender === g) return; myProfile = Object.assign({}, myProfile, { gender: g }); F.setDoc(myRef, { gender: g }, { merge: true }).catch((e) => console.warn(e)); renderFriends(); };
      let genderAsked = false;
      myUnsub = F.onSnapshot(myRef, (snap) => {
        const oldPh = myPhoto(); myProfile = snap.exists() ? snap.data() : {}; if (myPhoto() !== oldPh) O().setMyPhoto(myPhoto());
        // пол: из профиля → на телефон; выбран на телефоне, а в профиле нет → в профиль; нигде нет → одно окно «Ваш пол»
        { const pg = myProfile.gender, lg = myG();
          if (pg === "m" || pg === "f") { if (pg !== lg && window.ogGenderLocal) window.ogGenderLocal(pg); }
          else if (lg) window.ogSetGender(lg);
          else if (snap.exists() && !genderAsked) { genderAsked = true; const ask = () => { if (document.body.classList.contains("onbon") || window.__onbActive) return setTimeout(ask, 2000); if (!myG() && window.ogAskGender) window.ogAskGender(); }; setTimeout(ask, 1500); } }
        myFollowers = myProfile.followers || []; myDeclined = myProfile.declined || [];
        if ((myProfile.nick || "") !== myNick) { myNick = myProfile.nick || ""; setTopName(); }
        const hideChanged = hideGlobe(myProfile) !== globeHide;
        if (hideChanged) { globeHide = hideGlobe(myProfile); if (window.OgonekGlobe) window.OgonekGlobe.setVisible(!globeHide); }
        // A server-confirmed profile snapshot also recovers the privacy choice.
        if (!profileReady && snap.exists() && !snap.metadata.fromCache) {
          myNameSet = !!(myProfile.nameSet || myProfile.nick);
          profileReady = true; notifyOnboarding(); retryProgressWrite();
        }
        else if (hideChanged && profileReady && progressVerified) publishSummary();
        // Заявки показываем только в разделе друзей, без всплывающих уведомлений.
        friendPreviews = buildFriendPreviews(myProfile.friends || [], friendData, friendPreviews);
        syncFriendSubs(myProfile.friends || [], myProfile.following || []);
        globeRelSync();
      });
      O().onPersonClick = (id) => openProfile(id);
      window.addEventListener("og-gender", () => { try { renderFriends(); } catch (e) {} });
      listenCheers();
      try { setupTeams(); } catch (e) { console.warn(e); }
      try { setupGroups(); } catch (e) { console.warn(e); }
      const add = new URLSearchParams(location.search).get("add");
      if (add) { history.replaceState(null, "", location.pathname); addFriendByCode(add); }
    } catch (e) { console.warn(e); O().toast("Не удалось загрузить друзей. Проверьте настройки Firestore."); }
  });
}

main().catch((e) => {
  finishAuthStartup();
  console.error(e);
  const top = $("loginTop"); if (top) { top.hidden = false; top.textContent = "Войти"; top.onclick = () => O() && O().toast("Не удалось загрузить вход Google. Проверьте интернет и обновите страницу."); }
  if (O()) O().toast("Не удалось загрузить вход Google. Проверьте интернет и обновите страницу.");
});
