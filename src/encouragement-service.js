// Keep the control visible when only the sender is not yet eligible.
// Never expose actions for a non-friend, a hidden recipient or a reader who already read.
export function cheerAvailability({isFriend, recipient, sender, sameSex, recipientRead, senderRead}) {
  if (!isFriend || !recipient || recipient.privacy?.audience === "private" ||
      recipient.privacy?.activity || !sameSex || recipientRead) return "hidden";
  if (sender?.privacy?.audience === "private") return "private";
  if (sender?.privacy?.activity) return "activity";
  return senderRead ? "ready" : "reading";
}
export const cheerHelp = {
  private:"В режиме «Личное чтение» воодушевления отключены. Выберите «Только друзья» или «Все пользователи» в настройках конфиденциальности.",
  activity:"Чтобы воодушевлять друзей, включите «Активность чтения и Путь» в настройках конфиденциальности.",
  reading:"Сначала прочитайте сегодняшний отрывок Библии — затем сможете воодушевить друга."
};
export function createCheerButton({state, compact=false, K, sent, full, name, flameSvg, onPick, onBlocked}) {
  if (state === "hidden") return null;
  const blocked = state !== "ready", b = document.createElement("button");
  b.type = "button";
  b.className = "cheerbtn" + (blocked ? " cheerbtn-unavailable" : "");
  const label = sent ? (compact ? "Отправлено ✓" : K.done) : full ? (compact ? "Лимит" : K.full) : K.btn;
  const description = sent ? K.done : full ? K.full : blocked ? cheerHelp[state] : K.btn;
  b.append(flameSvg(!blocked), document.createTextNode(label));
  b.disabled = sent || full;
  b.title = description;
  b.setAttribute("aria-label", label + " · " + (name || "Друг"));
  if (blocked) b.setAttribute("aria-description", description);
  b.addEventListener("click", e => { e.stopPropagation(); if (blocked) onBlocked(cheerHelp[state]); else onPick(); });
  b.addEventListener("keydown", e => e.stopPropagation());
  return b;
}

export function createEncouragementService({KIND,lsGet,lsSet,O,F,db,fLit,fProfileReadToday,getProfile,setProfile,getRef,getMe,myName,myPhoto,syncReading,notifyPush}){
  const sentMap = (kind) => { try { return JSON.parse(lsGet(KIND[kind].key) || "{}"); } catch (e) { return {}; } };
  // кому я отправил сегодня: этот браузер + профиль (чтобы лимит работал на всех устройствах)
  function sentTodaySet(kind) {
    const t = O().today(), m = sentMap(kind), set = new Set(Object.keys(m).filter((k) => m[k] === t));
    const profile=getProfile(); const c = profile && profile[KIND[kind].field]; if (c && c.d === t) (c.u || []).forEach((u) => set.add(u));
    return set;
  }
  const sentToday = (uid, kind) => sentTodaySet(kind).has(uid);
  const left = (kind) => Math.max(0, KIND[kind].limit - sentTodaySet(kind).size);
  function markSent(uid, kind) {
    const K = KIND[kind], m = sentMap(kind), t = O().today();
    Object.keys(m).forEach((k) => { if (m[k] !== t) delete m[k]; }); m[uid] = t; lsSet(K.key, JSON.stringify(m));
    const u = [...sentTodaySet(kind)], patch = {}; patch[K.field] = { d: t, u };
    setProfile(Object.assign({}, getProfile(), patch));
    F.setDoc(getRef(), patch, { merge: true }).catch((e) => console.warn(e));
  }
  const litToday = (d) => !!d && fLit(d, O().today());
  const readAnyToday = (d) => litToday(d) || !!(d && (d.ntLast === O().today() || d.otLast === O().today()));
  // воодушевлять: мой огонёк сегодня горит, а у друга ещё нет
  const canCheer = (d) => litToday(O().summary()) && !litToday(d);
  // звать почитать вместе: я сегодня ещё не начинал читать, и друг тоже
  const canInvite = (d) => !readAnyToday(O().summary()) && !readAnyToday(d);

  // A dismissed sheet can be opened again while Firestore is still writing.
  const pending = new Set();
  async function sendMsg(uid, i, kind, report = message => O().toast(message)) {
    const K = KIND[kind], day = O().today(), from = getMe()?.uid;
    const fail = message => { report(message); return false; };
    if (!from) return fail("Войдите в приложение ещё раз.");
    const key = from + "/" + kind;
    if (pending.has(key)) return fail("Предыдущее сообщение ещё отправляется.");
    if (sentToday(uid, kind)) return fail(K.again);
    if (!left(kind)) return fail(K.full);
    pending.add(key);
    let timer;
    try {
      if (kind === "cheer") {
        const sender = getProfile();
        if (sender?.privacy?.audience === "private") return fail(cheerHelp.private);
        if (sender?.privacy?.activity) return fail(cheerHelp.activity);
        if (!litToday(O().summary())) return fail(cheerHelp.reading);
        const read = (collection,id) => F.getDocFromServer(F.doc(db,collection,id));
        const visible = !sender?.globeHide && sender?.privacy?.audience !== "friends";
        // Only time out reads. A pending write can still succeed after reconnecting.
        const [peer, globe, mine] = await Promise.race([
          Promise.all([read("profiles",uid),read("globe",uid),visible ? read("globe",from) : null]),
          new Promise((_,reject) => {timer=setTimeout(()=>reject(new Error("Reading check timed out")),12000)})
        ]);
        clearTimeout(timer);
        if (!peer?.exists()) return fail("Не удалось проверить чтение друга.");
        const friend = peer.data();
        if (friend.privacy?.audience === "private" || friend.privacy?.activity)
          return fail("Воодушевление для этого друга недоступно.");
        if (fLit(friend,day) || (globe?.exists() && fProfileReadToday(friend,day,globe.data())))
          return fail("Друг сегодня уже прочитал — воодушевление не требуется.");
        if (getMe()?.uid !== from || day !== O().today() || !litToday(O().summary()))
          return fail("Данные изменились. Откройте список друзей заново.");
        // Rules check both sender markers before accepting the inbox document.
        if (getProfile()?.flameDay !== day || (visible && mine?.data()?.lit !== day)) {
          if (!await syncReading()) return fail("Не удалось синхронизировать ваше чтение. Попробуйте ещё раз.");
        }
      }
      if (getMe()?.uid !== from || day !== O().today()) return fail("Откройте список друзей заново.");
      if (sentToday(uid,kind)) return fail(K.again);
      if (!left(kind)) return fail(K.full);
      const data = {from,name:String(myName() || "Друг").slice(0,60),photo:myPhoto(),msg:i,day,at:F.serverTimestamp()};
      if (kind !== "cheer") data.kind = kind;
      const suffix = {invite:"_inv",conf:"_conf",confjoin:"_cjoin"}[kind] || "";
      const messageId = from+"_"+day+suffix;
      await F.setDoc(F.doc(db,"cheers",uid,"inbox",messageId),data);
      if ((kind === "cheer" || kind === "invite") && getMe()?.uid === from && notifyPush) {
        Promise.resolve().then(()=>notifyPush(uid,messageId)).catch(()=>{});
      }
      if (getMe()?.uid === from && O().today() === day) {
        markSent(uid,kind);
        O().toast(K.sent);
      }
      return true;
    } catch (e) {
      console.warn("Message failed", e);
      if (e?.code === "permission-denied") return fail("Сервер отклонил отправку. Обновите список друзей и проверьте, не отправляли ли вы сообщение сегодня.");
      return fail("Не удалось отправить. Проверьте подключение и выберите фразу ещё раз.");
    } finally {
      clearTimeout(timer);
      pending.delete(key);
    }
  }

return {sentTodaySet,sentToday,left,markSent,litToday,readAnyToday,canCheer,canInvite,sendMsg};
}
