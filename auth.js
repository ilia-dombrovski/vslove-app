// Вход через Google (Firebase Authentication), прогресс и друзья (Cloud Firestore).
import { createSectionCounts, watchPathCard } from "./src/section-counts.js?v=2";
import { firebaseConfig } from "./firebase-config.js?v=20261203-first-party";
import { createEncouragementService, friendEncouragementKind } from "./src/encouragement-service.js?v=20261222-globe-encouragement";
import { createFriendActions, pendingFriendRequests, createCoalescedUpdate, buildFriendPreviews, friendListPhase, createProfileNavigation } from "./src/friend-actions.js?v=20261127-profile-open";
import { createEncouragementConfig } from "./src/encouragement-config.js?v=flame-words-1";
import { createFriendLookup } from "./src/friend-lookup.js?v=refactor10";
import { shrinkPhoto, createProfilePhotoActions } from "./src/profile-photo.js?v=20261216-direct-photo";
import { fKeys,fLabel,fShort,fDone,fRef,fUrl,fLit,fGlobeReadToday,fProfileReadToday,fScheduleReadToday,fLiveAhead } from "./src/friend-progress.js?v=live-pace-1";

import { markGoogleRedirect, restoreGoogleSession, googleSignInMode } from "./src/auth-startup.js?v=20261203-single-login";

const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
const $ = (id) => document.getElementById(id);
const OWNER_KEY = "ogonek-owner";
const progressPendingKey = uid => "ogonek-reading-pending-" + uid;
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
const finishAuthStartup = () => window.finishLoading();

async function main() {
  if (!O()) { finishAuthStartup(); return; }
  const top = $("loginTop");
  if (!configured) {
    const msg = "Вход не настроен: в файле firebase-config.js на GitHub ещё стоят заглушки «ВСТАВЬТЕ_API_KEY». Вставьте туда настройки из Firebase (Project settings → Your apps).";
    const note = el("div", "demo-note", "Демо-режим. " + msg);
    document.querySelector(".app").prepend(note);
    top.hidden = false;
    top.addEventListener("click", () => { O().toast(msg); note.scrollIntoView({ behavior: "smooth" }); });
    finishAuthStartup();
    return;
  }
  const firestore = import(SDK + "firebase-firestore.js").catch(e => {
    console.warn(e);
    return null;
  });
  const [{ initializeApp }, A] = await Promise.all([
    import(SDK + "firebase-app.js"),
    import(SDK + "firebase-auth.js")
  ]);
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) {}
  // Test Hosting only. Do not change the production Firebase config or web.app login.
  const effectiveConfig = firebaseConfig.projectId === "vslove-test" &&
    firebaseConfig.testSameOriginAuth === true && location.hostname === "test.bible-fire.ru"
    ? { ...firebaseConfig, authDomain: location.hostname } : firebaseConfig;
  const app = initializeApp(effectiveConfig);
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
  const loginMode = googleSignInMode({ standalone, hostname: location.hostname, authDomain: effectiveConfig.authDomain });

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
  window.ogSignIn = () => { if (!top.hidden) $("googleBtn").click(); };
  window.ogSkipLogin = () => { lsSet(SKIP_KEY, "1"); $("auth").hidden = true; $("account").hidden = true; };
  $("skipLogin").addEventListener("click", window.ogSkipLogin);

  let openAccount = () => O().toast("Данные аккаунта ещё загружаются.");
  let progressUnavailable = false;
  const finishWithCachedProgress = () => {
    finishAuthStartup();
    if (auth.currentUser) O().toast("Не удалось загрузить прогресс. Проверьте интернет.");
  };
  // A modal can restore :focus-visible to the trigger even after a tap.
  const pointerMenu = () => top.classList.add("pointer-menu");
  const keyboardMenu = () => top.classList.remove("pointer-menu");
  top.addEventListener("pointerdown", pointerMenu);
  top.addEventListener("keydown", keyboardMenu);
  top.addEventListener("blur", keyboardMenu);
  top.addEventListener("click", () => {
    if (!sessionResolved) { location.reload(); return; }
    if (auth.currentUser) openAccount();
    else { lsSet(SKIP_KEY, null); $("auth").hidden = false; }
  });
  // Wait for local Firebase state; only actual redirects need Google recovery.
  // For a signed-in reader the startup screen also waits for reading progress.
  const sessionReady = redirect.then(() => {
    A.onAuthStateChanged(auth, user => {
      sessionResolved = true;
      clearTimeout(startupTimer);
      $("account").hidden = true;
      if (user) {
        lsSet(SKIP_KEY, null);
        showError("");
        top.replaceChildren(menuBars());
        top.setAttribute("aria-label", "Меню профиля");
        top.title = "";
        top.classList.add("user");
        $("auth").hidden = true;
      } else {
        top.removeAttribute("aria-label");
        top.textContent = "Войти";
        top.title = "";
        top.classList.remove("user");
        $("auth").hidden = !!lsGet(SKIP_KEY);
      }
      top.hidden = false;
      const owner = lsGet(OWNER_KEY), uid = user?.uid || null;
      lsSet(OWNER_KEY, uid);
      if (owner && owner !== uid) {
        O().setRemote(null);
        O().onSave = null;
        lsSet(progressPendingKey(owner), null);
        if (O().setState(O().fresh()) === false) return;
      }
      if (progressUnavailable) finishWithCachedProgress();
      else if (!user) finishAuthStartup();
    });
  });
  await sessionReady;
  const F = await firestore;
  let db;
  try {
    if (F) db = F.getFirestore(app);
  } catch (e) {
    console.warn(e);
  }
  if (!db) {
    progressUnavailable = true;
    openAccount = () => O().toast("Не удалось загрузить данные аккаунта. Проверьте интернет и обновите страницу.");
    if (sessionResolved) finishWithCachedProgress();
    return;
  }
  const sectionCounts = createSectionCounts({
    write: (day, section) => F.setDoc(F.doc(db, "section_counts", day), { [section]: F.increment(1) }, { merge: true })
  });
  const refreshPathCount = watchPathCard({
    counts: sectionCounts, card: $("pathBox"),
    isSignedIn: () => !!auth.currentUser,
    isGlobeOpen: () => !!window.OgonekGlobe?.isOpen()
  });
  window.addEventListener("vslove:section-page", e => {
    sectionCounts.page(e.detail);
    refreshPathCount();
  });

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
    myProfile=Object.assign({},data||{});applyProfileMode(data,user.uid);
    if(!data)myProfile.privacy={audience:"friends"};
    globeHide = hideGlobe(myProfile);
    myNick = (data && data.nick) || ""; myNameSet = !!(data && (data.nameSet || data.nick));
    if (data && data.code) myCode = data.code;
    // Start friend subscriptions independently of reading recovery.
    if (!friendsLoaded && data) {
      friendPreviews = data.fof || Object.create(null);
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
        await F.setDoc(profileRef, { ...(!data?{privacy:{audience:"friends"}}:{}), code, friends: (data && data.friends) || [], name: user.displayName || "Читатель", photo: user.photoURL || "" }, { merge: true });
        return;
      }
    }
    throw new Error("Не удалось создать код");
  }

  let pubTimer = null;
  let lastFof = "";
  let presenceRevision = 0, presenceSequence = 0, presencePending = false;
  let lastReadingSyncError = "", lastReadingSyncAt = "";
  let progressVerified = false, profileReady = false, cloudHasPlan = false;
  // Only confirmed cloud data may decide whether onboarding is needed.
  function onboardingStatus() {
    if (!me) return "signed-out";
    if (!progressVerified || !profileReady) return "pending";
    if (myNameSet) return "returning";
    return cloudHasPlan ? "needs-name" : "new";
  }
  /* Reader mode is independent of schedules and of the existing conference mode. */
  let modeSaving=false, modeChoiceUid="", readerModeKnown=false;
  const readerMode=()=>window.VSloveReaderMode;
  function setReaderMode(value, uid){
    const R=readerMode();if(!R)return;
    const v=R.valid(value)?value:"advanced";
    if(uid)lsSet("vslove-reader-mode-"+uid,v);
    const changed=R.get()!==v;R.apply(v);
    if(changed&&me){
      if(R.isClassic()){
        closeAll();
        closeProfile();
        selectInlineTab("friends");
        resetOwnLocality();
        disconnectGroups();
        if(cheerShown){
          document.querySelectorAll(".cheerin").forEach(s=>s.closest(".fmodal")?.remove());
          cheerQueue.unshift(cheerShown);cheerShown=null;
        }
      } else {
        startLocalities();refreshLocalities();
        showNextCheer();
        if(profileReady)try{setupGroups();setupTeams()}catch(e){console.warn(e)}
      }
      if(readerModeKnown)refreshPush();
    }
  }
  function applyProfileMode(data,uid){
    const wasKnown=readerModeKnown;
    readerModeKnown=true;
    if(!modeSaving)setReaderMode(data?.readerMode,uid);
    if(!wasKnown&&me?.uid===uid){
      if(!readerMode()?.isClassic()){startLocalities();refreshLocalities();}
      refreshPush(false);
    }
  }
  function closeReaderMode(){document.querySelector(".reader-mode-modal")?.remove();modeChoiceUid="";}
  const audiences = { public:"Все пользователи", friends:"Только друзья", private:"Личное чтение" };
  function audienceSelect(value) {
    const select=el("select");
    select.setAttribute("aria-label","Кто видит мой профиль");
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
    const classic=readerMode()?.isClassic();
    const uid=me.uid,p=myProfile.privacy||{},modal=el("div","fmodal reader-mode-modal privacy-modal"),sheet=el("div","fsheet reader-mode-sheet menu-page");
    sheet.setAttribute("role","dialog");
    sheet.setAttribute("aria-modal","true");
    sheet.setAttribute("aria-label","Конфиденциальность");
    const head=el("div","fhead"),x=el("button","fclose","×"),save=el("button","btn-main","Сохранить");
    x.setAttribute("aria-label","Закрыть");x.onclick=()=>modal.remove();
    head.append(el("h2",null,"Конфиденциальность"),x);
    const audience=audienceSelect(p.audience||"public"),note=el("p","hint"),fields=el("div","privacy-fields"),inputs={};
    sheet.append(head,el("strong",null,"Кто видит мой профиль"),audience,note,fields,save);
    for(const [key,label] of Object.entries({streak:"Серия и рекорд",shelf:"Книжная полка",gems:"Драгоценные камни",activity:"Активность чтения и Путь",globe:"Показывать на Глобусе",city:"Мой город для друзей"})){
      if(classic&&["gems","globe","city"].includes(key))continue;
      const row=el("label"),box=inputs[key]=el("input");
      const toggle=el("span","ntsw");
      box.type="checkbox";box.checked=key==="globe"?!myProfile.globeHide:!p[key];
      toggle.append(box,el("span"));
      row.append(classic&&key==="activity"?"Прогресс чтения":label,toggle);fields.append(row);
    }
    function refresh(){
      fields.hidden=audience.value==="private";
      note.textContent=classic
        ?fields.hidden?"Ваш профиль виден только вам. Заявки отключены.":audience.value==="friends"?"Другие читатели могут найти вас по коду или почте и увидеть имя и фото.":"Выберите, что показывать другим читателям."
        :fields.hidden?"Ваш профиль виден только вам. Заявки и воодушевления отключены. Участники ваших групп по-прежнему видят вас в группе.":audience.value==="friends"?"Другие читатели могут найти вас по коду или почте и увидеть имя и фото. На общем Глобусе вас не будет.":"Выберите, что показывать другим читателям. Без активности профиль не появится на Глобусе.";
      if(inputs.globe)inputs.globe.closest("label").hidden=audience.value!=="public"||!inputs.activity.checked;
    }
    audience.onchange=inputs.activity.onchange=refresh;refresh();
    save.onclick=async()=>{
      save.disabled=x.disabled=true;save.textContent="Сохраняю…";
      try{
        const settings={...p,globe:!!myProfile.globeHide,audience:audience.value};
        for(const [key,box] of Object.entries(inputs))settings[key]=!box.checked;
        await savePrivacy(uid,settings);modal.remove();O().toast("Настройки сохранены");
      }catch(e){save.disabled=x.disabled=false;save.textContent="Повторить";note.textContent="Не удалось сохранить. Проверьте подключение и повторите попытку."}
    };
    modal.append(sheet);document.body.append(modal);x.focus();
  }
  function openReaderMode(first){
    if(!me||document.querySelector(".reader-mode-modal")||!readerMode())return;
    const uid=me.uid;modeChoiceUid=uid;
    const modal=el("div","fmodal reader-mode-modal"),sheet=el("div","fsheet reader-mode-sheet menu-page");
    sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Режим приложения");
    let selected=first?"":readerMode().get();
    const hd=el("div","fhead");hd.append(el("h2",null,"Режим приложения"));
    if(!first){const x=el("button","fclose","×");x.type="button";x.setAttribute("aria-label","Закрыть");x.onclick=()=>{if(!modeSaving)closeReaderMode()};hd.append(x)}
    sheet.append(hd,el("p","hint","Как вам удобнее читать?"));
    const choices=[];
    const go=el("button","btn-main",first?"Продолжить":"Сохранить");go.type="button";go.disabled=!selected;
    for(const [id,icon,title,desc] of [["classic","readerClassic","Классический","Чтение, расписания и друзья."],["advanced","flame","Продвинутый","Анимация отметок, чтение с друзьями, группы, Глобус, Путь и Алмазы."]]){
      const b=el("button","reader-mode-choice");b.type="button";b.append(O().ico(icon));const tx=el("span","reader-mode-copy");tx.append(el("strong",null,title),el("small",null,desc));const check=el("span","reader-mode-check","✓");check.setAttribute("aria-hidden","true");b.append(tx,check);
      b.setAttribute("aria-pressed",String(selected===id));choices.push([id,b]);
      b.onclick=()=>{if(modeSaving)return;selected=id;choices.forEach(([v,c])=>c.setAttribute("aria-pressed",String(v===id)));go.disabled=false};sheet.append(b);
    }
    const visibility=first?audienceSelect(myProfile.privacy?.audience||"friends"):null;
    if(first)sheet.append(el("strong",null,"Кто видит мой профиль"),visibility);
    const note=el("p","hint reader-mode-note","При смене режима прогресс сохраняется.");
    go.onclick=async()=>{
      if(!selected||modeSaving||me?.uid!==uid)return;
      modeSaving=true;go.disabled=true;choices.forEach(([,b])=>b.disabled=true);go.textContent="Сохраняю…";
      try{
        if(first)await savePrivacy(uid,{...myProfile.privacy,audience:visibility.value,globe:!!myProfile.globeHide},{readerMode:selected});
        else await F.setDoc(F.doc(db,"profiles",uid),{readerMode:selected},{merge:true});
        if(me?.uid!==uid)return;
        myProfile=Object.assign({},myProfile,{readerMode:selected});
        setReaderMode(selected,uid);closeReaderMode();O().toast(selected==="classic"?"Классический режим":"Продвинутый режим");
      }catch(e){console.warn(e);if(me?.uid===uid){go.textContent="Повторить";O().toast("Не удалось сохранить режим. Проверьте интернет.")}}
      finally{modeSaving=false;go.disabled=false;choices.forEach(([,b])=>b.disabled=false)}
    };
    sheet.append(go,note);modal.append(sheet);document.body.append(modal);choices[0][1].focus();
  }
  function maybeChooseReaderMode(){
    if(!me||!profileReady||!progressVerified||modeSaving||modeChoiceUid===me.uid)return;
    if(onboardingStatus()==="new"&&!readerMode()?.valid(myProfile.readerMode))openReaderMode(true);
  }
  function notifyOnboarding() {
    maybeChooseReaderMode();
    window.dispatchEvent(new Event("og-auth"));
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
  let progressRecoveryBusy = false, profileRecoveryBusy = false;
  function fofChanged() {
    const fof = friendCardIndex();
    return JSON.stringify(fof) !== lastFof;
  }
  // A locally completed Exodus passage may still be newer than an older
  // /users cloud snapshot after interrupted sync. Do not erase that reading
  // on next login, especially when an iPhone went to the background.
  function preferLocalProgress(local, remote, uid) {
    if (!local || !remote) return false;
    const plan = x => String((x.schedDef && x.schedDef.id) || x.sched || "spb");
    if (plan(local) !== plan(remote)) return false;
    if (lsGet(progressPendingKey(uid)) === "1") return true;
    const keys = ["nt", "ot"];
    const set = (s,k) => new Set((s[k] && s[k].read) || []);
    const ahead = keys.every(k => [...set(remote,k)].every(p => set(local,k).has(p)))
      && keys.some(k => set(local,k).size > set(remote,k).size);
    const recent = keys.some(k => ((local[k] && local[k].log) || [])
      .some(l => l && l.d === O().today() && !set(remote,k).has(l.p)));
    return ahead && recent;
  }
  function restoreReadingProgress(snap, uid) {
    const remote = snap.exists() ? snap.data() : null;
    cloudHasPlan = hasSavedPlan(remote);
    if (!remote || preferLocalProgress(O().getState(), remote, uid)) {
      lsSet(progressPendingKey(uid), "1");
    } else {
      lsSet(progressPendingKey(uid), null);
      return O().setState(remote);
    }
  }
  // имя, которое видят друзья: своё (если задано) или из Google
  const myName = () => (myNick || (me && me.displayName) || "Читатель").slice(0, 40);
  // Publish the friend profile and the public globe as ONE Firestore commit.
  // Otherwise the flame can show today while the friend still sees Genesis.
  async function commitReadingPresence(s, profileUpdate, progressState) {
    const uid = me && me.uid;
    if (!uid || !myRef) return false;
    const profileRef = myRef, globeRef = F.doc(db, "globe", uid), progressRef = F.doc(db, "users", uid);
    const visible = !globeHide, initial = globeDoc(s);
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
      if (me && me.uid === uid) O().toast("Отметка сохранена на телефоне, но не синхронизирована с друзьями. Проверьте интернет.");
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
      if (!me || !myRef || !progressVerified || !profileReady) {
        lastReadingSyncError = !me ? "not-signed-in" :
          !progressVerified ? "progress-not-loaded" :
          !profileReady ? "profile-not-loaded" : "profile-ref-missing";
        return Promise.resolve(false);
      }
      const publisherUid = me.uid;
      const revision = presenceRevision;
      const pendingKey = progressPendingKey(publisherUid);
      const snapshot = progressState || (lsGet(pendingKey) === "1" ? O().getState() : null);
      const s = O().summary();
      // имена и фото моих друзей — чтобы мои друзья видели, кто у меня в друзьях
      const fof = friendCardIndex();
      lastFof = JSON.stringify(fof);
      const profileUpdate = Object.assign(s, { flameDay: fLit(s, O().today()) ? O().today() : "", fof, name: myName(), photo: myPhoto(), updated: F.serverTimestamp() });
      if (myCode) profileUpdate.code = myCode; // never erase codes when initialization fails
      // A single atomic batch prevents today's globe flame from getting ahead
      // of yesterday's reading chapters in the friend-facing profile.
      const filtered = myProfile.privacy ? redact({...profileUpdate},myProfile.privacy,myProfile) : profileUpdate;
      const commitPending = commitReadingPresence(s, filtered, snapshot);
      F.setDoc(F.doc(db, "cards", publisherUid), { name: myName(), photo: myPhoto() }).catch((e) => console.warn(e));
      return commitPending.then((ok) => {
        if (me && me.uid === publisherUid && sequence === presenceSequence) {
          presencePending = !ok;
          if (ok && snapshot && revision === presenceRevision) lsSet(pendingKey, null);
        }
        return ok;
      });
    };
    // Persist the event immediately so iOS does not suspend a pending timer.
    if (immediate) return publish();
    pubTimer = setTimeout(publish, 1200);
  }

  // друг ищется по коду (6 знаков), по почте Google или по ID
  const findFriendUid=createFriendLookup(F,db);

  async function addFriendByCode(input) {
    const user = me;
    if (!user) return;
    const raw = (input || "").trim();
    if (!raw) { O().toast("Введите код, почту или ID друга"); return; }
    try {
      const fuid = await findFriendUid(raw);
      if (me !== user) return;
      if (fuid === undefined) { O().toast("Введите код из 6 знаков, почту Google или ID друга"); return; }
      if (!fuid) { O().toast(raw.includes("@") ? "Человек с такой почтой ещё не входил в приложение «В Слове»" : "Код не найден. Проверьте его ещё раз."); return; }
      if (fuid === me.uid) { O().toast("Это вы сами"); return; }
      $("friendCode").value = "";
      await openProfile(fuid); // сначала профиль — решите, добавлять ли
    } catch (e) { console.warn(e); O().toast("Не удалось добавить друга. Проверьте код или почту."); }
  }

  const {addFriendUid,acceptRequest,declineRequest,removeFriend,unfollow}=createFriendActions({F,db,O,getContext:()=>({me,myRef,myFriends,myFollowing})});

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
          if (snap.metadata && snap.metadata.fromCache) return;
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
    if (cardCache[uid]) return cardCache[uid];
    if (cardPending[uid]) return cardPending[uid];
    const request = (async () => {
      try { const sn = await F.getDoc(F.doc(db, "cards", uid)); if (sn.exists()) return (cardCache[uid] = sn.data()); }
      catch (e) {}
      return {};
    })();
    cardPending[uid] = request;
    try { return await request; } finally { if (cardPending[uid] === request) delete cardPending[uid]; }
  }

  const flameSvg = window.OgonekProgressVisual.flameSvg;
  /* ---------- воодушевление и приглашение почитать вместе ---------- */
  const {CHEERS,INVITES,KIND,kindOf}=createEncouragementConfig();
  const {sentTodaySet,sentToday,left,markSent,litToday,readAnyToday,canCheer,canInvite,sendMsg}=createEncouragementService({KIND,lsGet,lsSet,O,F,db,fLit,fProfileReadToday,getProfile:()=>myProfile,setProfile:v=>{myProfile=v},getRef:()=>myRef,getMe:()=>me,myName,myPhoto});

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
  function friendAction(uid, d, cheerOnly = false) {
    if (!me || !d || uid === me.uid || myProfile.privacy?.audience==="private" || myProfile.privacy?.activity || d.privacy?.activity) return null;
    const kind = friendEncouragementKind({
      friend: myFriends.includes(uid), classic: !!window.VSloveReaderMode?.isClassic(),
      sameSex: sameSex(d), readToday: profileReadToday(d, uid, O().today()),
      canCheer: canCheer(d), canInvite: canInvite(d), cheerOnly
    });
    return kind ? actionButton(uid, d, kind) : null;
  }
  function compactFriendAction(uid, d) {
    const action = friendAction(uid, d, true);
    if (!action) return null;
    const sent = sentToday(uid, "cheer"), full = !sent && left("cheer") === 0;
    action.lastChild.textContent = sent ? "Отправлено ✓" : full ? "Лимит" : "Воодушевить";
    action.setAttribute("aria-label", (sent ? KIND.cheer.done : full ? KIND.cheer.full : KIND.cheer.btn) + " · " + (d.name || "Друг"));
    action.title = sent ? KIND.cheer.done : full ? KIND.cheer.full : KIND.cheer.btn;
    return action;
  }
  function bookSvg() {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>';
    return s;
  }

  function openPicker(uid, d, kind) {
    const K = KIND[kind];
    if (sentToday(uid, kind)) { O().toast(K.again); return; }
    if (left(kind) === 0) { O().toast(K.full); return; }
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
        list.querySelectorAll("button").forEach((b) => { b.disabled = true; });
        const ok = await sendMsg(uid, i, kind);
        closeProfile();
        if (ok) { renderFriends(); refreshGlobeList(); try { navigator.vibrate && navigator.vibrate([30, 40, 30]); } catch (e) {} }
      });
      list.append(o);
    });
    const note = el("p", "hint", K.rule(left(kind))); note.style.margin = "0";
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

  function systemNotify(c) {if(window.VSloveReaderMode?.isClassic())return;
    if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
    try { if (O().ntLoad && !O().ntLoad().friends) return; } catch (e) {} // «От друзей» выключено в настройках уведомлений
    const title = (c.name || "Друг") + " " + KIND[kindOf(c)].verb;
    const opts = { body: msgText(c), icon: "icon-192.png", tag: "cheer-" + c.id, lang: "ru" };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts)).catch(() => { try { new Notification(title, opts); } catch (e) {} });
    } else { try { new Notification(title, opts); } catch (e) {} }
  }

  function showNextCheer() {if(window.VSloveReaderMode?.isClassic())return;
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
        lsSet(REMIND_KEY, "1"); await refreshPush();
        O().toast("Уведомления включены");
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
    const av = avatarEl(d.name,d.photo,40);
    const mid = el("div"); mid.style.minWidth = "0";
    mid.append(el("div", "fname", isMe ? "Вы" : (d.name || "Читатель")));
    const lit = profileReadToday(d, isMe ? me.uid : uid, t);
    if (!d.privacy?.activity && lit) row.classList.add("read-today");
    if (d.privacy?.activity) mid.append(el("small","hint","Чтение скрыто"));
    if(!d.privacy?.activity)fKeys(d).forEach((k) => {
      const line = el("div", "fline");
      const readToday = d[k + "Last"] === t;
      line.append(el("span", null, fShort(d, k) + ": " + (fDone(d, k) ? "пройден" : fRef(d, k))));
      const st = el("span", readToday ? "ok" : null, readToday ? "✓" : "—"); st.title = readToday ? "Прочитано сегодня" : O().genderText(isMe ? myG() : d.gender, "Сегодня ещё не читал", "Сегодня ещё не читала", "Сегодня ещё не прочитано"); line.append(st);
      mid.append(line);
    });
    const right = el("div", "fstreak");
    right.append(readerMode()?.isClassic() ? O().ico("flame") : flameSvg(lit), el("span", null, String(d.streak || 0)));
    right.setAttribute("aria-label", "Серия: " + (d.streak || 0) + " " + O().daysWord(d.streak || 0));
    row.append(av, mid);if(!d.privacy?.streak)row.append(right);
    // Keep the compact action separate from the profile's keyboard target.
    const action = !isMe && compactFriendAction(uid, d);
    const open = () => openProfile(isMe ? "me" : uid);
    const title = isMe ? "Мой профиль" : "Открыть профиль";
    row.title = title;
    row.addEventListener("click", (e) => { if (!e.target.closest("button")) open(); });
    if (action) {
      action.classList.add("friend-cheer-small");
      row.classList.add("friend-with-cheer");
      row.setAttribute("role", "group");
      mid.tabIndex = 0; mid.setAttribute("role", "button"); mid.setAttribute("aria-label", title + " · " + (d.name || "Читатель"));
      mid.addEventListener("keydown", (e) => { if(e.key === "Enter" || e.key === " "){e.preventDefault();open();} });
      const side = el("div", "friend-cheer-side");
      row.append(side);
      if(!d.privacy?.streak) side.append(right);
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
    if (!photo) av.dataset.tint = String(Array.from(name||"?").reduce((n,c)=>n+c.codePointAt(0),0)%5);
    return av;
  }
  function uiIconEl(key, cls = "ui-ico") {
    const s = el("span", cls);
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = window.OgonekIcons.uiIconSvg(key);
    return s;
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
    const m = document.querySelector(".fmodal:not(.fall)");
    if (m) m.remove();
    activeProfileId = null;
    document.removeEventListener("keydown", escClose);
    uncoverDirectory();
  }
  function escClose(e) { if (e.key === "Escape") closeProfile(); }

  async function openProfile(id, edit, skipRefresh, preview) {
    if (!me) return;
    const classic = readerMode()?.isClassic();
    const viewerUid = me.uid;
    const isMe = id === "me" || id === viewerUid;
    let d = isMe ? Object.assign(O().summary(), { name: myName(), photo: myPhoto(), about: myProfile.about || "", friends: myFriends }) : friendData[id];
    let loadingModal = null, loadingStatus = null;
    if (!skipRefresh) {
      closeProfile();
      if (!isMe) {
        const known = preview || d || cardCache[id] || readerRows.find(p=>p.uid===id) || {};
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
        failed("Не удалось загрузить профиль. Проверьте интернет.");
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
    const previousModal = loadingModal || document.querySelector(".fmodal:not(.fall)");
    activeProfileId = isMe ? me.uid : id;
    // Verify the independent globe flame too; the reading schedule above
    // has already been read directly from the server.
    if (!classic && !isMe && !skipRefresh && F.getDocFromServer) {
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
    modal.dataset.readToday = String(readToday);
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => { if (e.target === modal) closeProfile(); });
    document.addEventListener("keydown", escClose);

    const topline = el("div", "profile-topline");
    const pageTitle = el("h2", "profile-page-title", "Профиль");
    const x = el("button", "fclose", "×"); x.type = "button"; x.setAttribute("aria-label", "Закрыть"); x.addEventListener("click", closeProfile);
    topline.append(pageTitle, x);

    const head = el("div", "fhead profile-identity");
    const avatarWrap = el("div", "profile-avatar-wrap");
    const avatar = avatarEl(d.name, d.photo, 76, isMe ? myPhotoHQ() : (d.photoHQ || ""), isMe ? "button" : "div");
    avatarWrap.append(avatar);
    if (isMe) {
      const cam = el("span", "profile-cam-badge");
      cam.setAttribute("aria-hidden", "true");
      cam.innerHTML = window.OgonekIcons.uiIconSvg("camera");
      avatarWrap.append(cam);
    }
    const ht = el("div", "profile-heading identity-copy");
    head.append(avatarWrap, ht);
    let nameEditor = null, nameText = null, localityEditor = null, ownLocalityHost = null;
    if (isMe) {
      const nameAction = el("button", "profile-name-action");
      nameAction.type = "button";
      nameText = el("span", "profile-name-text", d.name || "Читатель");
      const pencil = el("span", "profile-name-pencil");
      pencil.setAttribute("aria-hidden", "true");
      pencil.innerHTML = window.OgonekIcons.uiIconSvg("pencil");
      nameAction.append(nameText, pencil);
      nameAction.setAttribute("aria-label", "Изменить имя: " + nameText.textContent);
      nameAction.setAttribute("aria-expanded", "false");
      nameAction.setAttribute("aria-controls", "profile-name-editor");
      ht.append(nameAction);
      const refreshAvatar = () => {
        const fresh = avatarEl(myName(), myPhoto(), 76, myPhotoHQ());
        if (fresh.dataset.tint != null) avatar.dataset.tint = fresh.dataset.tint; else delete avatar.dataset.tint;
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
        localityEditor?.closeLocalityEditor?.();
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
        const localityState = localityEditor?.localityChangeState?.() || "none";
        if (localityState === "invalid") {
          nameError.textContent = "Выберите местность из списка или очистите поле"; nameError.hidden = false;
          localityEditor.querySelector(".gcityinput")?.focus(); return;
        }
        busy = true; nameSave.disabled = nameCancel.disabled = nameIn.disabled = true;
        nameSave.textContent = "Сохраняю…"; nameError.hidden = true;
        try {
          if (localityState === "valid" && !(await localityEditor.commitLocality())) {
            nameError.textContent = "Не удалось сохранить местность. Попробуйте ещё раз."; nameError.hidden = false; return;
          }
          await window.ogSaveNick(nick);
          nameText.textContent = myName();
          nameAction.setAttribute("aria-label", "Изменить имя: " + nameText.textContent);
          refreshAvatar(); renderFriends();
          closeNameEditor();
          O().toast(localityState === "valid" ? "Профиль сохранён" : "Имя сохранено — его увидят друзья");
        } catch (e) {
          console.warn(e); nameError.textContent = "Не удалось сохранить имя. Попробуйте ещё раз."; nameError.hidden = false;
        } finally {
          busy = false; nameSave.disabled = nameCancel.disabled = nameIn.disabled = false;
          nameSave.textContent = "Сохранить";
        }
      });
      if (!classic && window.OgonekGlobe?.createLocalityEditor) {
        startLocalities();
        localityEditor = window.OgonekGlobe.createLocalityEditor({ getState: localitySettings, onSave: saveLocality, externalSave: true });
        ownLocalityHost = localityEditor;
        const choose = localityEditor.querySelector(".locality-profile-button");
        const title = choose?.querySelector(".locality-profile-title");
        if (choose && title) {
          const locText = el("span", "profile-locality-copy");
          title.classList.add("locality-profile-sub");
          locText.append(el("small", "profile-locality-label", "Местность"), title);
          choose.replaceChildren(uiIconEl("pin", "profile-locality-icon"), locText, uiIconEl("chevron", "profile-locality-chev"));
          choose.classList.add("profile-locality-row");
        }
        localityEditor.classList.add("profile-edit-locality");
        nameEditor.append(localityEditor);
      }
    } else ht.append(el("h2", "profile-name", d.name || "Читатель"));

    let citySubline = null, cityTextEl = null;
    if (!classic) {
      citySubline = el("div", "profile-subline");
      const pin = el("span", "profile-subline-pin");
      pin.setAttribute("aria-hidden", "true");
      pin.innerHTML = window.OgonekIcons.uiIconSvg("pin");
      cityTextEl = el("span", "profile-subline-text", isMe ? "Город не указан" : "");
      citySubline.append(pin, cityTextEl);
      if (!isMe) citySubline.hidden = true;
      ht.append(citySubline);
    }
    let friendCityToken = 0, ownCityToken = 0;
    const resolveCityName = async cityId => {
      if (!cityId || !window.OgonekGlobe?.resolveLocality) return "";
      try {
        const city = await window.OgonekGlobe.resolveLocality(cityId);
        return city && city.name ? String(city.name) : "";
      } catch (e) { return ""; }
    };
    const showFriendCity = cityId => {
      if (!citySubline || !cityTextEl) return;
      const mine = ++friendCityToken;
      if (!cityId) { cityTextEl.textContent = ""; citySubline.hidden = true; return; }
      resolveCityName(cityId).then(name => {
        if (mine !== friendCityToken || !current()) return;
        cityTextEl.textContent = name;
        citySubline.hidden = !name;
      });
    };
    const updateOwnCity = () => {
      if (!citySubline || !cityTextEl) return;
      const mine = ++ownCityToken;
      const cityId = localitySettings().ownCity;
      if (!cityId) { cityTextEl.textContent = "Город не указан"; citySubline.hidden = false; return; }
      resolveCityName(cityId).then(name => {
        if (mine !== ownCityToken || !current()) return;
        cityTextEl.textContent = name || "Город не указан";
        citySubline.hidden = false;
      });
    };

    let friendCityWatcher = false;
    const mountProfile = () => {
      if(!current())return;
      stopProfileLocality();
      modal.append(sheet);
      if(previousModal && previousModal.isConnected) previousModal.replaceWith(modal);
      else document.body.append(modal);
      if(friendCityWatcher){
        const unsubscribe=watchFriendLocality(id, city=>{
          if(!current()||!myFriends.includes(id)){showFriendCity("");return;}
          showFriendCity(city);
        });
        profileLocalityCleanup=()=>{unsubscribe();friendCityToken++;};
      }
      if(ownLocalityHost){
        const onSettings=()=>updateOwnCity();
        ownLocalityHost.addEventListener("localitysettings", onSettings);
        updateOwnCity();
        profileLocalityCleanup=()=>{ownLocalityHost.removeEventListener("localitysettings", onSettings);ownCityToken++;};
      }
      x.focus({preventScroll:true});
    };

    const cBody = el("div", "c-body");
    const sectionLabel = (title, meta) => {
      const lbl = el("div", "c-label");
      lbl.append(el("span", null, title));
      if (meta) lbl.append(typeof meta === "string" ? el("span", "c-meta", meta) : meta);
      return lbl;
    };

    // Чтение: серия, рекорд, камни и заметка дня.
    const readingSection = el("section", "c-section profile-reading");
    const hideStreak = !!d.privacy?.streak;
    const hideGems = !!d.privacy?.gems;
    let statCards = false;
    if (!hideStreak) {
      const streak = d.streak || 0;
      const card = el("div", "c-card c-streak-card");
      const flameWrap = el("span", "c-flame" + (classic && readToday ? " lit" : ""));
      flameWrap.setAttribute("aria-hidden", "true");
      if (classic) {
        flameWrap.classList.add("profile-line-icon");
        flameWrap.innerHTML = window.OgonekIcons.iconSvg("flame");
      } else flameWrap.append(flameSvg(readToday));
      const line = el("div", "c-streak-line");
      line.append(el("b", null, String(streak)));
      const word = el("span", "c-streak-word");
      word.append(O().plural(streak, "день", "дня", "дней"), document.createElement("br"), "подряд");
      line.append(word);
      const best = d.best || 0;
      const record = el("div", "c-record");
      record.append(el("span", null, "рекорд"), el("b", null, best + " " + O().plural(best, "день", "дня", "дней")));
      card.append(flameWrap, line, record);
      readingSection.append(card);
      statCards = true;
    }
    if (!hideGems) {
      const gemsGrid = el("div", "c-gems");
      const gemCard = (kind, value, label) => {
        const card = el("div", "c-card c-gem-card");
        let icon;
        if (classic) {
          icon = el("span", "c-gem-art profile-line-icon");
          icon.setAttribute("aria-hidden", "true");
          icon.innerHTML = window.OgonekIcons.iconSvg(kind);
        } else if (kind === "gem") {
          icon = el("span", "gemicon c-gem-art");
          icon.setAttribute("aria-hidden", "true");
        } else {
          icon = el("span", "knowledge-reward-icon c-gem-art");
          icon.setAttribute("aria-hidden", "true");
        }
        const copy = el("div", "c-gem-copy");
        copy.append(el("b", null, String(value)), el("span", null, label));
        card.append(icon, copy);
        return card;
      };
      const gems = d.gems || 0;
      gemsGrid.append(gemCard("gem", gems, O().plural(gems, "алмаз", "алмаза", "алмазов")));
      gemsGrid.append(gemCard("ruby", d.rubies ?? "—", d.rubies == null ? "Рубины" : O().plural(d.rubies, "рубин", "рубина", "рубинов")));
      readingSection.append(gemsGrid);
      statCards = true;
    }
    if (statCards) readingSection.prepend(sectionLabel("Чтение", readToday ? "отмечено сегодня" : "сегодня без отметки"));
    let notesBox = null;
    try { const nb = O().notesEl && O().notesEl(d.notes, isMe); if (nb) notesBox = nb; } catch (e) { console.warn(e); }
    if (notesBox) readingSection.append(notesBox);
    if (readingSection.childElementCount) cBody.append(readingSection);

    // Действие друга: воодушевить или пригласить читать вместе.
    const act = !isMe && friendAction(id, d);
    if (act) cBody.append(act);
    else if (!classic && !isMe && myFriends.includes(id) && !litToday(d) && !litToday(O().summary())) {
      cBody.append(el("p", "hint profile-action-hint", "Прочитайте сегодняшний отрывок — и сможете воодушевить друга."));
    }

    // Расписание друга: его текущие отрывки и темп.
    if (!isMe && !d.privacy?.activity) {
      const reading = el("div", "freading profile-schedule");
      const schedule = readingSchedule(d);
      const passages = Array.isArray(schedule?.passages)
        ? schedule.passages.filter(p => p && typeof p.ref === "string").slice(0, 3) : [];
      const scheduleName = schedule?.name || d.planName || (passages.length ? "Моё расписание" : "");
      const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : ""; } catch (_) { return ""; } };
      if (passages.length) {
        passages.forEach((p) => {
          const row = el("div", "frow"), left = el("div");
          const samePlan = schedule.name === d.planName;
          const matchingKey = samePlan ? fKeys(d).find(k => fRef(d,k) === p.ref && (!p.key || p.key === k)) : null;
          const pace = fLiveAhead(d, p.key || matchingKey, t, schedule === d.globeSchedule ? p : null);
          const label = p.label === "НЗ" ? "Новый Завет" : p.label === "ВЗ" ? "Ветхий Завет" : p.label || "Отрывок";
          left.append(el("small", null, label + (pace === 0 ? "" : pace === null ? " · нет данных о темпе" : " · " + fmtAhead(pace))));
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
      if (reading.childElementCount) {
        const scheduleSection = el("section", "c-section profile-schedule-section");
        scheduleSection.append(sectionLabel("Расписание", scheduleName || ""));
        scheduleSection.append(reading);
        cBody.append(scheduleSection);
      }
    }

    // Награды списком с медалями и пояснениями.
    if (!window.VSloveReaderMode?.isClassic()) {
      const awards = Array.isArray(d.awards) ? d.awards : [];
      let total = 0;
      try { total = typeof O().awardsTotal === "function" ? O().awardsTotal() : 0; } catch (e) {}
      const section = el("section", "c-section profile-awards");
      const metaText = total ? awards.length + " из " + total : String(awards.length);
      if (isMe && typeof O().openAllAwards === "function") {
        const allAwardsBtn = el("button", "c-meta c-awards-all", metaText);
        allAwardsBtn.type = "button";
        allAwardsBtn.setAttribute("aria-label", "Показать все награды: " + metaText);
        allAwardsBtn.addEventListener("click", () => { closeProfile(); O().openAllAwards(); });
        section.append(sectionLabel("Награды", allAwardsBtn));
      } else section.append(sectionLabel("Награды", metaText));
      const card = el("div", "c-card c-awards-card");
      let shown = 0;
      awards.forEach((aid) => {
        const m = O().medal(aid, 40);
        if (!m) return;
        const row = el("div", "c-award-row");
        row.title = m.name + " — " + m.desc;
        const medal = el("span", "c-award-medal");
        medal.setAttribute("aria-hidden", "true");
        medal.innerHTML = m.svg;
        const copy = el("div", "c-award-copy");
        copy.append(el("strong", null, m.name), el("small", null, m.desc));
        row.append(medal, copy);
        card.append(row);
        shown++;
      });
      if (!shown) card.append(el("p", "hint c-empty", "Пока нет наград"));
      section.append(card);
      cBody.append(section);
    }

    // Книжная полка: прогресс и переход в библиотеку.
    if (!d.privacy?.shelf) {
      const bl = isMe ? null : (Array.isArray(d.books) ? d.books : []);
      const bn = isMe ? O().booksCount() : bl.length;
      const pct = Math.max(0, Math.min(100, bn / 66 * 100));
      const profileButtonIcon = name => {
        const icon = el("span", "ico");
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = window.OgonekIcons.iconSvg(name);
        return icon;
      };
      const shelfBtn = el("button", "bsbtn profile-shelf"); shelfBtn.type = "button";
      const shelfLine = el("span", "profile-shelf-line");
      const shelfName = isMe ? "Моя библиотека" : "Книжная полка";
      const shelfText = el("span", "profile-shelf-text");
      shelfText.append(el("strong", "profile-shelf-name", shelfName), el("small", "profile-shelf-count", "Прочитано " + bn + " из 66 книг"));
      shelfLine.append(profileButtonIcon("lib"), shelfText, uiIconEl("chevron", "profile-shelf-arrow"));
      const track = el("span", "profile-shelf-track"), fill = el("span", "profile-shelf-fill");
      track.setAttribute("aria-hidden", "true");
      fill.style.width = pct + "%";
      track.append(fill);
      shelfBtn.append(shelfLine, track);
      shelfBtn.addEventListener("click", () => {
        closeProfile();
        if (isMe) {
          if (typeof O().openLibrary === "function") O().openLibrary();
          else O().openBooks(null, null, null);
        } else O().openBooks(bl, (d.name || "").split(" ")[0], d.ministryBooks);
      });
      const section = el("section", "c-section profile-shelf-section");
      section.append(sectionLabel("Полка", Math.round(pct) + "%"), shelfBtn);
      cBody.append(section);
    }

    // О себе: текст или редактор для владельца профиля.
    const aboutSection = el("section", "c-section profile-about");
    const aboutLabel = el("div", "c-label");
    aboutLabel.append(el("span", null, "О себе"));
    if (isMe && !edit) {
      const editAbout = el("button", "mini-link c-edit");
      editAbout.type = "button";
      editAbout.append(uiIconEl("pencil", "c-edit-icon"), document.createTextNode("Изменить"));
      editAbout.addEventListener("click", () => openProfile("me", true, true));
      aboutLabel.append(editAbout);
    }
    const aboutCard = el("div", "c-card c-about-card");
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
      aboutCard.append(ta, row);
      aboutSection.append(aboutLabel, aboutCard);
      cBody.append(aboutSection);
    } else if (isMe) {
      aboutCard.append(el("p", "fabout about-copy" + (d.about ? "" : " empty"), d.about || "Вы пока ничего не написали."));
      aboutSection.append(aboutLabel, aboutCard);
      cBody.append(aboutSection);
    } else if (String(d.about || "").trim()) {
      aboutCard.append(el("p", "fabout about-copy", d.about));
      aboutSection.append(aboutLabel, aboutCard);
      cBody.append(aboutSection);
    }

    // Друзья друга: можно сразу добавить к себе.
    if (!isMe && !classic) {
      const fof = el("div", "ffof"), others = (d.friends || []).filter((u) => u !== me.uid);
      // я тоже его друг — показываем себя первым, а в счётчике учитываем
      const meToo = myFriends.includes(id) || (d.friends || []).includes(me.uid), total = others.length + (meToo ? 1 : 0);
      fof.append(el("span", "label", "Друзья · " + total));
      if (meToo) { const r = el("div", "ffrow ffme"); r.append(avatarEl(myName(), myPhoto(), 34), el("span", null, myName() + " (вы)")); const b = el("span", "hint", "Это вы"); b.style.flex = "none"; r.append(b); fof.append(r); }
      if (!total) fof.append(el("span", "hint", "Друзей пока нет"));
      cBody.append(fof);
      others.slice(0, 50).forEach(async (u) => {
        const row = el("div", "ffrow"); fof.append(row);
        let card;
        try { card=await F.getDocFromServer(F.doc(db,"cards",u)); } catch {}
        if(!card?.exists()){row.remove();return}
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
          const b = el("button", "btn btn-xp", "Добавить"); b.type = "button";
          b.addEventListener("click", async () => { b.disabled = true; const ok = await addFriendUid(u); b.textContent = ok ? "Заявка ✓" : "Добавить"; b.disabled = ok; });
          row.append(b);
        }
      });
    }

    // Собственный профиль: настройки конфиденциальности.
    if (isMe) {
      const section = el("section", "c-section profile-account");
      section.append(sectionLabel("Настройки", ""));
      const list = el("div", "c-card list-card");
      const privacyRow = el("button", "list-row profile-privacy-row");
      privacyRow.type = "button";
      const privacyText = el("span", "list-text");
      const audienceKey = myProfile.privacy?.audience || "public";
      const audienceDesc = {
        public: "Профиль видят все читатели",
        friends: "Профиль видят только друзья",
        private: "Профиль виден только вам"
      }[audienceKey] || audiences[audienceKey] || "";
      privacyText.append(el("strong", null, "Конфиденциальность"), el("small", null, audienceDesc));
      privacyRow.append(uiIconEl("lock", "list-ico"), privacyText, uiIconEl("chevron", "list-chev"));
      privacyRow.addEventListener("click", () => { closeProfile(); openPrivacy(); });
      list.append(privacyRow);
      section.append(list);
      cBody.append(section);
    }

    // Связь с чужим профилем: заявка, подписка или удаление.
    if (!isMe) {
      const isFriend = myFriends.includes(id), isFollowing = myFollowing.includes(id), asksMe = pendingRequests().includes(id);
      if (!isFriend && !isFollowing) {
        // ещё не подписан: можно отправить заявку или принять входящую
        const box = el("div", "frel");
        box.append(el("p", "hint", asksMe ? "Этот человек хочет стать вашим другом." : "Хотите читать вместе? Отправьте заявку — когда её примут, вы станете друзьями."));
        const go = el("button", "btn-main", asksMe ? "Принять заявку" : "Добавить в друзья"); go.type = "button";
        go.addEventListener("click", async () => { go.disabled = true; if (asksMe) await acceptRequest(id); else await addFriendUid(id); closeProfile(); });
        box.append(go);
        cBody.prepend(box);
        sheet.append(topline, head);
        if (nameEditor) sheet.append(nameEditor);
        sheet.append(cBody);
        mountProfile();
        return;
      }
      const lbl = isFriend ? "Удалить из друзей" : "Отменить заявку и отписаться";
      if (!isFriend) {
        const h = el("p", "hint profile-pending-hint", "Заявка в друзья отправлена. Пока друг её не примет, вы подписаны на него.");
        h.style.margin = "0";
        cBody.prepend(h);
      }
      const rm = el("button", "linkbtn profile-relation-btn", lbl); rm.type = "button"; rm.style.alignSelf = "center";
      rm.addEventListener("click", () => {
        if (rm.dataset.armed) { (isFriend ? removeFriend : unfollow)(id); closeProfile(); return; }
        rm.dataset.armed = "1"; rm.textContent = "Нажмите ещё раз для подтверждения"; setTimeout(() => { delete rm.dataset.armed; rm.textContent = lbl; }, 4000);
      });
      cBody.append(rm);
    }

    sheet.append(topline, head);
    if (nameEditor) sheet.append(nameEditor);
    sheet.append(cBody);
    mountProfile();
    if (localityEditor && localityEditor.isConnected) localityEditor.dispatchEvent(new Event("localitysettings"));
  }

  let allOpen = false, allTab = "friends", inlineTab = "friends";
  const inlineReadersActive = () => !readerMode()?.isClassic() && inlineTab === "readers" && document.body.dataset.page === "friends";
  const readersActive = () => allOpen || inlineReadersActive();
  function selectInlineTab(tab) {
    const showReaders = tab === "readers" && !readerMode()?.isClassic();
    inlineTab = showReaders ? "readers" : "friends";
    $("friendsTab").setAttribute("aria-pressed", String(!showReaders));
    $("friendsAll").setAttribute("aria-pressed", String(showReaders));
    $("friendsList").hidden = showReaders;
    $("friendFilters").hidden = showReaders || !myFriends.length;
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
  window.addEventListener("vslove:section-page", () => {
    if (!me) return;
    if (inlineReadersActive()) { startReaders(); updateReaderList(); }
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
    if (!me || readerUnsub || readerMode()?.isClassic()) return;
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
        const b = el("button","btn btn-xp reader-add",pending?"Принять":compact?"+":"Добавить"); b.type="button";
        b.setAttribute("aria-label", (pending ? "Принять заявку: " : "Добавить в друзья: ") + p.name);
        if(compact && !pending) b.classList.add("reader-add-icon");
        b.addEventListener("click",async()=>{
          b.disabled=true;
          const ok=await addFriendUid(p.uid);
          if (!b.isConnected) return;
          if (ok) { b.classList.remove("reader-add-icon"); b.textContent=pending?"В друзьях":"Заявка отправлена"; }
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
  function openAll(tab) {if(window.VSloveReaderMode?.isClassic())return;
    closeAll(); closeProfile(); allTab = tab === "friends" ? "friends" : "readers"; allOpen = true;
    readerSearch = "";
    const modal = el("div", "fmodal fall"), sheet = el("div", "fsheet");
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => { if (e.target === modal) closeAll(); });
    document.addEventListener("keydown", escAll);
    modal.append(sheet); document.body.append(modal); drawAll();
  }
  function closeAll() { allOpen = false; coveredDirectory = null; stopReaders(); const m = document.querySelector(".fall"); if (m) m.remove(); document.removeEventListener("keydown", escAll); }
  function escAll(e) { if (e.key === "Escape" && !coveredDirectory && !document.querySelector(".fmodal:not(.fall)")) closeAll(); }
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
    if (readerMode()?.isClassic()) return fProfileReadToday(profile, day);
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
  function openGlobe() {if(window.VSloveReaderMode?.isClassic())return;
    const G = window.OgonekGlobe; if (!G || !me) return;
    stopGlobeLive();
    const mine = Object.assign(globeDoc(O().summary()), { id: me.uid, rel: "me", gender: myG() });
    globeList = [mine];
    G.open({
      people: [mine], visible: !globeHide, loading: true, onClose: stopGlobeLive,
      onAdd: async (id) => { const ok = await addFriendUid(id); if (!ok) return false; return myFollowers.includes(id) ? "friend" : "pending"; },
      onProfile: (id) => openProfile(id === me.uid ? "me" : id),
      friendAction: (p) => friendAction(p.id, serverVerifiedFriends.has(p.id) ? friendData[p.id] : null, true),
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
        cloudHasPlan = hasSavedPlan(snap.exists() ? snap.data() : null);
        if (startedAt === presenceRevision && restoreReadingProgress(snap, uid) === false) return;
        progressVerified = true;
        notifyOnboarding();
        publishSummary(true);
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
        publishSummary(true);
      }).catch((e) => console.warn("Profile recovery failed", e))
        .finally(() => { profileRecoveryBusy = false; });
    }
    if (presencePending && progressVerified && profileReady) publishSummary(true);
    if (globeList) refreshGlobeList();
  }
  window.addEventListener("online", republishPresence);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) republishPresence(); });
  window.ogonekOpenGlobe = openGlobe;

  /* ---------- поиск друзей: по имени среди друзей, подписчиков и всех читателей «В Слове»; код или почта — сразу профиль ---------- */
  let fsReaders = null, fsReadersAt = 0, fsTimer = 0;
  const fsNorm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  async function fsLoadReaders() {
    if (readerMode()?.isClassic()) return [];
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
    const row = el("div", "fsbar"); row.append(icon, inp, clr);
    const invite=el("button","friend-invite");
    invite.type="button";invite.setAttribute("aria-label","Пригласить друга");
    invite.innerHTML='<svg viewBox="0 0 32 32" width="26" height="26" fill="currentColor" aria-hidden="true"><circle cx="11" cy="10" r="6"/><path d="M1 26a10 10 0 0 1 20 0q0 2-2 2H3q-2 0-2-2"/><path d="M25 9v10m-5-5h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
    invite.onclick=()=>{
      const card=$("inviteCard");
      card.open=true;
      card.scrollIntoView({block:"center"});
      card.querySelector("summary").focus({preventScroll:true});
    };
    wrap.append(row,invite,res);
    $("friendFilters").before(wrap);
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
    if (readerMode()?.isClassic()) return;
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
        ok.addEventListener("click", () => { ok.disabled = true; acceptRequest(u); });
        const no = el("button", "btn", "Отклонить"); no.type = "button";
        no.addEventListener("click", () => { no.disabled = true; declineRequest(u); });
        const bt = el("div", "fbtns"); bt.append(ok, no); row.append(bt); rq.append(row);
      });
    return rq;
  }

  let friendFilter="all";
  $("friendFilters").addEventListener("click",event=>{
    const button=event.target.closest("[data-filter]");
    if (!button || !me || readerMode()?.isClassic()) return;
    friendFilter=button.dataset.filter;
    renderFriendPanel($("friendsList"),false);
  });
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
    const entries = [], classic = readerMode()?.isClassic();
    if (full || (reqs.length && (classic || friendFilter==="all"))) entries.push(["requests",requestSection(reqs)]);
    let rows = sortedRows();
    if (!full && !classic) {
      const filters=$("friendFilters"), day=O().today();
      filters.hidden=!rows.length;
      const visible=rows.filter(r=>!r.pending&&!r.d.privacy?.activity);
      const read=visible.filter(r=>profileReadToday(r.d,r.uid,day));
      const lists={all:rows,read,waiting:visible.filter(r=>!profileReadToday(r.d,r.uid,day))};
      for(const button of filters.querySelectorAll("button")){
        const key=button.dataset.filter;
        button.setAttribute("aria-pressed",String(key===friendFilter));
        button.querySelector("span").textContent=lists[key].length;
      }
      rows=lists[friendFilter];
      if (!rows.length && myFriends.length) entries.push(["no-match",el("p","hint","Нет друзей с таким статусом.")]);
    }
    // Render all friends in place; keep stable order during live updates.
    for(const r of rows) entries.push(["friend:"+r.uid,friendListRow(r)]);
    if(!myFriends.length) entries.push(["empty",el("p","hint",full?"Пока нет друзей.":"Пока нет друзей. Отправьте другу приглашение или введите его код — он получит заявку.")]);

    const outgoing = classic ? subsOnly() : [];
    if (outgoing.length) {
      const sent=el("div","freqs");
      sent.append(el("span","label","Исходящие заявки"));
      for(const uid of outgoing)sent.append(personRow(uid,null,null,"Ожидает ответа"));
      entries.push(["sent",sent]);
    }
    syncStableRows(host,entries);
  }
  function renderFriends() {
    if (!me) return;
    if (!readerMode()?.isClassic()) try { fsSetup(); } catch (e) { console.warn(e); }
    $("myCode").textContent = myCode || "…";
    $("copyInvite").disabled = !myCode;
    if (inlineTab === "friends" || readerMode()?.isClassic()) renderFriendPanel($("friendsList"),false);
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
  $("friendCode").addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addFriendByCode(event.currentTarget.value);
  });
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
        } catch (e) {
          console.warn(e); myNameSet = false;
          go.disabled = false; go.textContent = "Повторить";
          O().toast("Не удалось сохранить имя. Проверьте интернет.");
          return;
        }
        modal.remove(); resolve();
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
  let MSG = null;
  async function pushToken() {
    const reg = await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready;
    if (!MSG) { const Msg = await import(SDK + "firebase-messaging.js"); if (!(await Msg.isSupported())) throw new Error("unsupported"); MSG = { Msg, m: Msg.getMessaging(app) }; }
    return MSG.Msg.getToken(MSG.m, { serviceWorkerRegistration: reg });
  }
  async function savePush(token, on) {
    let cfg = null, hours = [22]; try { cfg = O().ntLoad(); hours = O().ntHours(cfg); } catch (e) {}
    const base = { on: !!on && hours.length > 0, hour: hours.includes(22) ? 22 : (hours[hours.length - 1] || 22), tz: -new Date().getTimezoneOffset(), updated: F.serverTimestamp() };
    if (token) base.tokens = F.arrayUnion(token);
    const ref = F.doc(db, "push", me.uid);
    // новые поля: hours (все часы напоминаний) и friends; если правила Firestore их ещё не знают — сохраняем как раньше
    try { await F.setDoc(ref, Object.assign({}, base, { hours, friends: !window.VSloveReaderMode?.isClassic() && (cfg ? !!cfg.friends : true) }), { merge: true }); }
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
        let t = null; try { t = await pushToken(); } catch (e) { console.warn(e); }
        await savePush(t, hours.length > 0);
      },
      test: async () => {
        if (notifyStatus() !== "granted") { O().toast("Сначала разрешите уведомления"); return; }
        try { const reg = await navigator.serviceWorker.ready; await reg.showNotification("В Слове", { body: "Так будет выглядеть напоминание: пламя сегодня ещё не горит 🙏", icon: "icon-192.png", tag: "ogonek-test" }); }
        catch (e) { console.warn(e); O().toast("Не получилось показать уведомление"); }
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
  let pushRefreshBusy=false,pushRefreshAgain=false,pushRefreshedUid="",pushRefreshedAt=0;
  async function refreshPush(force=true) {
    if (!me || !readerModeKnown || !pushCapable() || Notification.permission !== "granted") return;
    const uid=me.uid;
    if(pushRefreshBusy){if(force)pushRefreshAgain=true;return}
    if(!force&&pushRefreshedUid===uid&&Date.now()-pushRefreshedAt<60000)return;
    pushRefreshBusy=true;
    try {
      const reminders = remindOn();
      const friends = !window.VSloveReaderMode?.isClassic() && O().ntLoad().friends !== false;
      const token=reminders||friends?await pushToken():null;
      if(me?.uid!==uid)return;
      if((reminders||friends)&&!token)throw new Error("Missing push token");
      await savePush(token,reminders);
      pushRefreshedUid=uid;pushRefreshedAt=Date.now();
    } catch (e) { console.warn("Push registration failed",e); }
    finally{
      pushRefreshBusy=false;
      if(pushRefreshAgain){pushRefreshAgain=false;refreshPush()}
    }
  }
  // Recover registration after a failed startup or reconnection without asking for permission again.
  function autoReminder() { if (me) refreshPush(); }
  window.addEventListener("online",()=>refreshPush());
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshPush(false)});

  function menuBars() {
    const bars = el("span", "um-bars");
    bars.setAttribute("aria-hidden", "true");
    bars.append(el("i"), el("i"), el("i"));
    return bars;
  }
  function closeUserMenu() {
    const menu = document.querySelector(".usermenu");
    if (!menu) return;
    top.classList.toggle("pointer-menu", menu.classList.contains("pointer-menu"));
    document.querySelector(".logout-dialog")?.close();
    menu.close();
    menu.remove();
    top.setAttribute("aria-expanded", "false");
  }
  function showUserMenu(menu, panel) {
    const close = el("button", "um-close");
    close.type = "button";
    close.setAttribute("aria-label", "Закрыть меню");
    close.append(menuBars());
    menu.append(close, panel);
    document.body.append(menu);
    top.setAttribute("aria-expanded", "true");
    menu.classList.toggle("pointer-menu", top.classList.contains("pointer-menu"));
    menu.addEventListener("pointerdown", () => menu.classList.add("pointer-menu"));
    menu.addEventListener("keydown", () => menu.classList.remove("pointer-menu"));
    menu.showModal();

    // On wide screens the opener sits in the reading column, not at the viewport edge.
    function alignTrigger() {
      const r = top.getBoundingClientRect();
      close.style.setProperty("--trigger-x", (r.left - close.offsetLeft) + "px");
      close.style.setProperty("--trigger-y", (r.top - close.offsetTop) + "px");
      close.style.setProperty("--trigger-color", getComputedStyle(top).color);
    }
    alignTrigger();
    close.getBoundingClientRect();
    menu.classList.add("is-open", "um-ready");

    function dismiss() {
      if (menu.inert) return;
      alignTrigger();
      menu.classList.remove("is-open");
      menu.inert = true;
      const finish = () => { if (menu.isConnected) closeUserMenu(); };
      const slide = panel.getAnimations?.().find(a => a.transitionProperty === "transform");
      if (slide) slide.finished.then(finish, finish);
      else finish();
    }
    close.onclick = dismiss;
    menu.addEventListener("cancel", e => { e.preventDefault(); dismiss(); });
    menu.addEventListener("click", e => { if (e.target === menu) dismiss(); });
    let start;
    panel.addEventListener("touchstart", e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    panel.addEventListener("touchend", e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (dx > 55 && dx > 1.5 * Math.abs(dy)) {
        e.preventDefault();
        dismiss();
      }
    }, {passive:false});
  }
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
    const m = el("dialog", "usermenu");
    m.setAttribute("aria-label", "Меню профиля");
    const panel = el("div", "um-panel");
    const name = myName();
    const who = el("button", "umwho");
    who.type = "button";
    const initial = el("span", "um-initial", Array.from(name)[0].toUpperCase());
    initial.setAttribute("aria-hidden", "true");
    if (!readerMode()?.isClassic() && me?.photoURL) {
      const photo = el("img");
      photo.alt = "";
      photo.referrerPolicy = "no-referrer";
      photo.onload = () => initial.replaceChildren(photo);
      photo.src = me.photoURL;
    }
    if (!readerMode()?.isClassic()) who.append($("menuBook").content.cloneNode(true));
    who.append(initial, el("strong", "", name), el("small", "", "Открыть профиль"));
    who.onclick = () => { closeUserMenu(); openProfile("me", true); };
    const item = (cls, icon, text) => {
      const button = el("button", "umitem" + cls);
      button.type = "button";
      const i = el("span", "umi");
      i.innerHTML = window.OgonekIcons.iconSvg(icon);
      i.setAttribute("aria-hidden","true");
      button.append(i, el("span", "umt", text));
      return button;
    };
    const bell = item("", "bell", "Уведомления");
    try { if (O().ntNew && O().ntNew()) bell.append(el("span", "newbadge", "Новое")); } catch (e) {}
    bell.addEventListener("click", () => { closeUserMenu(); openNotifySettings(); });
    const statistics = item("", "stats", "Статистика");
    statistics.addEventListener("click", () => { closeUserMenu(); O().openStatistics?.(); });
    const out = item(" danger", "exit", "Выйти");
    out.addEventListener("click", () => {
      const dialog = el("dialog", "logout-dialog menu-page");
      dialog.setAttribute("aria-labelledby","logout-title");
      const title = el("h2", null, "Хотите выйти?");
      title.id = "logout-title";
      const actions = el("div", "logout-actions");
      const cancel = el("button", "btn", "Отмена");
      const confirm = el("button", "btn-main", "Выйти");
      cancel.autofocus = true;
      cancel.onclick = () => dialog.close();
      confirm.onclick = async () => {
        dialog.close();
        closeUserMenu();
        try { await A.signOut(auth); }
        catch { O().toast("Не удалось выйти. Попробуйте ещё раз."); }
      };
      dialog.onclose = () => dialog.remove();
      actions.append(cancel, confirm);
      dialog.append(out.querySelector(".umi").cloneNode(true), title, actions);
      document.body.append(dialog);
      dialog.showModal();
    });
    const mode=item(" reader-mode-menu","mode","Режим приложения");
    mode.querySelector(".umt").append(el("small","reader-mode-menu-sub",window.VSloveReaderMode?.isClassic()?"Классический":"Продвинутый"));
    mode.onclick=()=>{closeUserMenu();openReaderMode(false)};
    const privacy=item(" reader-mode-menu","privacy","Конфиденциальность");
    privacy.querySelector(".umt").append(el("small","reader-mode-menu-sub",audiences[myProfile.privacy?.audience||"public"]));
    privacy.onclick=()=>{closeUserMenu();openPrivacy()};
    const theme=item(" theme-menu","moon","Тёмная тема");
    theme.setAttribute("role","switch");
    theme.setAttribute("aria-checked",$("guestTheme").getAttribute("aria-pressed"));
    theme.onclick=()=>$("guestTheme").click();
    const activity = el("div", "um-group"), settings = el("div", "um-group");
    activity.append(statistics, bell);
    settings.append(mode, theme, privacy);
    panel.append(who, activity, settings, out);
    showUserMenu(m, panel);
  }

  /* ---------- онлайн-команды конференции «Восхождение на Синай» ---------- */
  let teamInvUnsub = null;
  function setupTeams() {
    if (!window.confNet || readerMode()?.isClassic()) return;
    const tref = (code) => F.doc(db, "teams", code);
    const net = {
      uid: me.uid, name: () => myName(), get photo() { return myPhoto(); }, code: () => myCode,
      cheer: (uid, i, join) => sendMsg(uid, i, join ? "confjoin" : "conf"),
      cheerLeft: () => left("conf"),
      cheerSent: (uid, join) => sentToday(uid, join ? "confjoin" : "conf"),
      friends: () => myFriends.filter((u) => sameSex(friendData[u])).map((u) => ({ uid: u, name: (friendData[u] && friendData[u].name) || "Друг", photo: (friendData[u] && friendData[u].photo) || "", g: (friendData[u] && friendData[u].gender) || "" })),
      async create(data) {
        if(window.VSloveReaderMode?.isClassic())throw new Error("Группы доступны в продвинутом режиме");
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
  function disconnectGroups() {
    groupInvUnsub?.();groupInvUnsub=null;
    window.ogGroupsNet?.(null);
    if(groupsUnsub){groupsUnsub();groupsUnsub=null;}
    teamInvUnsub?.();teamInvUnsub=null;
    window.confNet?.(null);
    document.querySelectorAll(".rgmodal").forEach(modal=>modal.remove());
  }
  function setupGroups() {
    if (!window.ogGroupsNet || readerMode()?.isClassic()) return;
    const gref = (code) => F.doc(db, "groups", code);
    const nm = () => String(myName() || "Читатель").slice(0, 40), ph = () => myPhoto();
    const net = {
      uid: me.uid, name: nm, photo: ph(),
      del: () => F.deleteField(),
      genderOf: (uid) => friendData[uid]?.gender,
      // друзья из «В Слове» — чтобы позвать их в группу
      friends: () => myFriends.filter((u) => sameSex(friendData[u])).map((u) => ({ uid: u, name: (friendData[u] && friendData[u].name) || "Друг", photo: (friendData[u] && friendData[u].photo) || "", g: (friendData[u] && friendData[u].gender) || "" })),
      invite(uid, code, gname) {
        if(window.VSloveReaderMode?.isClassic())return Promise.reject(new Error("Группы доступны в продвинутом режиме"));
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
        if(window.VSloveReaderMode?.isClassic())throw new Error("Группы доступны в продвинутом режиме");
        for (let i = 0; i < 6; i++) {
          const code = randomCode();
          const ok = await F.runTransaction(db, async (tx) => {
            const s = await tx.get(gref(code));
            if (s.exists()) return false;
            tx.set(gref(code), Object.assign({}, data, { code, owner: me.uid, members: [me.uid], names: { [me.uid]: nm() }, photos: { [me.uid]: ph() } }));
            return true;
          }).catch((e) => { console.warn(e); return false; });
          if (ok) return code;
        }
        throw new Error("Не удалось создать группу");
      },
      async get(code) { const s = await F.getDoc(gref(code)); return s.exists() ? s.data() : null; },
      update(code, patch) { return F.updateDoc(gref(code), patch); },
      remove(code) { return F.deleteDoc(gref(code)); }, // удалить группу — только создатель
      join(code) {
        if(window.VSloveReaderMode?.isClassic())return Promise.resolve(false);
        return F.runTransaction(db, async (tx) => {
          const s = await tx.get(gref(code)); if (!s.exists()) return false;
          const d = s.data(), m = d.members || [];
          if (m.includes(me.uid)) return true;
          if (m.length >= (d.size || 4)) return false;
          tx.update(gref(code), { members: m.concat(me.uid), ["names." + me.uid]: nm(), ["photos." + me.uid]: ph() });
          return true;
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
  window.ogAuthInfo = () => ({ logged: !!me, name: me ? myName() : "", nameSet: myNameSet, onboardingStatus: onboardingStatus() });
  window.ogEnableReminder = () => enableReminder();
  window.ogSaveNick = async (nick) => {
    if (!me) throw new Error("Not signed in");
    nick = String(nick || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (nick.length < 2) throw new Error("Invalid name");
    const uid = me.uid;
    await F.setDoc(F.doc(db, "profiles", uid), { nick, name: nick, nameSet: true }, { merge: true });
    if (!me || me.uid !== uid) throw new Error("Account changed");
    myNick = nick; myNameSet = true;
    myProfile = Object.assign({}, myProfile, { nick, name: nick, nameSet: true });
    F.setDoc(F.doc(db, "cards", uid), { name: nick, photo: myPhoto() }).catch((e) => console.warn(e));
    try { publishSummary(); } catch (e) {}
  };
  A.onAuthStateChanged(auth, user => {
    loadAccount(user).catch(error => {
      console.warn(error);
      if (auth.currentUser === user && document.documentElement.classList.contains("auth-starting")) {
        finishWithCachedProgress();
      }
    });
  });

  async function loadAccount(user) {
    sectionCounts.setSignedIn(!!user, document.body.dataset.page || "home");
    refreshPathCount();
    window.OgonekGlobe?.close();resetOwnLocality();
    friendUpdates.clear(); closeAll(); closeProfile(); stopReaders(true); fsReaders = null; fsReadersAt = 0;
    friendsLoaded = false; lastPathPeople = ""; lastFof = ""; friendPreviews = Object.create(null); friendUnavailable.clear();
    clearTimeout(friendLoadTimer); friendLoadExpired = false; friendOrder = []; ownProgressSettled = false;
    requestCardsReady.clear(); requestCardsWaiting.clear();
    friendFilter="all";$("friendFilters").hidden=true;
    const friendHost = $("friendsList"); friendHost.replaceChildren(); delete friendHost.dataset.friendReady;
    $("friendsDirectory").replaceChildren();
    inlineTab = "friends"; $("friendsTab").setAttribute("aria-pressed","true"); $("friendsAll").setAttribute("aria-pressed","false");
    $("friendsList").hidden = false; $("friendsDirectory").hidden = true; readerSearch = "";
    clearTimeout(fsTimer);
    if ($("fsInput")) $("fsInput").value = "";
    if ($("fsRes")) { $("fsRes").hidden = true; $("fsRes").replaceChildren(); }
    if ($("fsearch")) { const clear = $("fsearch").querySelector(".fsclear"); if(clear) clear.hidden=true; }
    document.querySelector(".privacy-modal")?.remove();
    closeReaderMode();readerModeKnown=false;
    myProfile = {}; myCode = ""; myNick = ""; myNameSet = false; cloudHasPlan = false;
    window.__ogLoaded = false;
    Object.values(friendUnsubs).forEach((u) => u()); friendUnsubs = {}; friendData = {}; serverVerifiedFriends.clear(); globeReadCache = Object.create(null); myFriends = []; myFollowing = []; myFollowers = []; myDeclined = [];
    if (myUnsub) { myUnsub(); myUnsub = null; }
    if (inboxUnsub) { inboxUnsub(); inboxUnsub = null; } cheerQueue = []; seenCheers.clear();
    disconnectGroups();
    if (!user) {
      closeUserMenu(); closeAll(); top.removeAttribute("aria-haspopup"); top.removeAttribute("aria-expanded");
      if (window.OgonekGlobe) window.OgonekGlobe.close();
      clearTimeout(pubTimer); presenceSequence++; presencePending = false;
      progressVerified = false; profileReady = false;
      progressRecoveryBusy = false; profileRecoveryBusy = false;
      me = null; readerMode()?.apply("advanced"); O().setRemote(null); O().onSave = null; O().onPersonClick = null; O().setMyPhoto(""); O().setPathPeople([]); closeProfile();
      $("friendsCard").hidden = true; $("inviteCard").hidden = true;
      { const fe = $("friendsEmpty"); if (fe) fe.hidden = false; }
      window.ogRefresh();
      return;
    }
    clearTimeout(pubTimer); presenceSequence++; presencePending = false;
    progressVerified = false; profileReady = false;
    progressRecoveryBusy = false; profileRecoveryBusy = false;
    me = user; readerMode()?.apply(lsGet("vslove-reader-mode-"+user.uid)); O().setMyPhoto(user.photoURL);
    top.setAttribute("aria-haspopup", "dialog"); top.setAttribute("aria-expanded", "false");
    openAccount = toggleUserMenu;
    $("storage").textContent = "Прогресс сохраняется в вашем аккаунте";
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
    try {
      // getDoc may return a stale cached snapshot after a failed connection.
      // Publish reading to friends only after checking the server itself.
      const snap = await F.getDocFromServer(ref);
      if (!me || me.uid !== user.uid) return; // an older login cannot replace the next user's progress
      if (restoreReadingProgress(snap, user.uid) === false) return;
      progressVerified = true;
    } catch (e) { console.warn(e); O().toast("Не удалось загрузить прогресс. Проверьте интернет."); }
    finally { if(me && me.uid===user.uid){progressRecoveryBusy = false; ownProgressSettled = true; friendUpdates.request();} }
    if (!me || me.uid !== user.uid) return;
    if (O().progressLoaded) O().progressLoaded();
    window.ogRefresh();
    finishAuthStartup();
    try { window.dispatchEvent(new Event("og-auth")); } catch (e) {}
    // One save action must never send /users on a different queue from
    // /profiles and /globe: an older queued write used to restore Genesis 50.
    O().setRemote((progressSnapshot) => {
      const uid = me && me.uid;
      presenceRevision++;
      if (uid) lsSet(progressPendingKey(uid), "1");
      return publishSummary(true, progressSnapshot);
    });
    O().onSave = () => { renderFriends(); if (globeList) refreshGlobeList(); };
    publishSummary();

    try {
      try { const result = await startupProfile; if (!me || me.uid !== user.uid) return; if (!result.ok) throw result.error; profileReady = true; if (progressVerified && presencePending) publishSummary(true); }
      catch (e) { console.warn("Profile initialization failed; keep reading sync active", e); O().toast("Не удалось полностью загрузить профиль. Синхронизация продолжится при подключении."); }
      finally { profileRecoveryBusy = false; }
      if (!me || me.uid !== user.uid) return;
      notifyOnboarding();
      if(readerModeKnown)autoReminder();
      if (profileReady && progressVerified && !myNameSet && !window.__onbActive && !document.body.classList.contains("onbon")) await askName(user); // в «первом входе» имя спрашивается на своём шаге
      if (!me || me.uid !== user.uid) return;
      if (user.email) F.setDoc(F.doc(db, "emails", user.email.toLowerCase()), { uid: user.uid }).catch((e) => console.warn(e));
      $("myEmail").textContent = user.email || "";
      $("myId").textContent = user.uid;
      $("friendsCard").hidden = false; $("inviteCard").hidden = false;
      { const fe = $("friendsEmpty"); if (fe) fe.hidden = true; } // подсказка «Войдите через Google» не нужна
      renderFriends();
      // Reconcile previously mismatched private reading and public presence.
      publishSummary(true, O().getState());
      window.ogSetGender = (g) => { if (g !== "m" && g !== "f") return; if (myProfile.gender === g) return; myProfile = Object.assign({}, myProfile, { gender: g }); F.setDoc(myRef, { gender: g }, { merge: true }).catch((e) => console.warn(e)); renderFriends(); };
      let genderAsked = false;
      myUnsub = F.onSnapshot(myRef, (snap) => {
        const oldPh = myPhoto(); myProfile = snap.exists() ? snap.data() : {}; if(!snap.metadata.fromCache)applyProfileMode(myProfile,user.uid); if (myPhoto() !== oldPh) O().setMyPhoto(myPhoto());
        // пол: из профиля → на телефон; выбран на телефоне, а в профиле нет → в профиль; нигде нет → одно окно «Ваш пол»
        { const pg = myProfile.gender, lg = myG();
          if (pg === "m" || pg === "f") { if (pg !== lg && window.ogGenderLocal) window.ogGenderLocal(pg); }
          else if (lg) window.ogSetGender(lg);
          else if (snap.exists() && !genderAsked) { genderAsked = true; const ask = () => { if (document.body.classList.contains("onbon") || window.__onbActive) return setTimeout(ask, 2000); if (!myG() && window.ogAskGender) window.ogAskGender(); }; setTimeout(ask, 1500); } }
        myFollowers = myProfile.followers || []; myDeclined = myProfile.declined || [];
        myNick = myProfile.nick || "";
        const hideChanged = hideGlobe(myProfile) !== globeHide;
        if (hideChanged) { globeHide = hideGlobe(myProfile); if (window.OgonekGlobe) window.OgonekGlobe.setVisible(!globeHide); }
        // A server-confirmed profile snapshot also recovers the privacy choice.
        if (!profileReady && snap.exists() && !snap.metadata.fromCache) {
          myNameSet = !!(myProfile.nameSet || myProfile.nick);
          profileReady = true; notifyOnboarding(); publishSummary(true);
        }
        else if (hideChanged && profileReady && progressVerified) publishSummary();
        // Заявки показываем только в разделе друзей, без всплывающих уведомлений.
        friendPreviews = buildFriendPreviews(myProfile.friends || [], friendData, myProfile.fof || friendPreviews);
        syncFriendSubs(myProfile.friends || [], myProfile.following || []);
        globeRelSync();
      });
      O().onPersonClick = (id) => openProfile(id);
      window.addEventListener("og-gender", () => { try { renderFriends(); globeRelSync(); } catch (e) {} });
      listenCheers();
      try { setupTeams(); } catch (e) { console.warn(e); }
      try { setupGroups(); } catch (e) { console.warn(e); }
      const url = new URL(location.href), add = url.searchParams.get("add");
      if (add) {
        url.searchParams.delete("add");
        history.replaceState(null, "", url);
        window.ogSetPage("friends");
        addFriendByCode(add);
      }
    } catch (e) { console.warn(e); O().toast("Не удалось загрузить друзей. Проверьте настройки Firestore."); }
  }
}

main().catch((e) => {
  console.error(e);
  const top = $("loginTop"); if (top) { top.hidden = false; top.textContent = "Вход недоступен"; top.onclick = () => O() && O().toast("Не удалось загрузить вход Google. Проверьте интернет и обновите страницу."); }
  finishAuthStartup();
  if (O()) O().toast("Не удалось загрузить вход Google. Проверьте интернет и обновите страницу.");
});
