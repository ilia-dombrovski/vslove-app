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

export function createEncouragementService({KIND,lsGet,lsSet,O,F,db,fLit,fProfileReadToday,getProfile,setProfile,getRef,getMe,myName,myPhoto}){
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

  async function sendMsg(uid, i, kind) {
    const K = KIND[kind], day = O().today();
    const data = { from: getMe().uid, name: String(myName() || "Друг").slice(0, 60), photo: myPhoto(), msg: i, day, at: F.serverTimestamp() };
    if (kind !== "cheer") data.kind = kind;
    const suffix = { invite: "_inv", conf: "_conf", confjoin: "_cjoin" }[kind] || "";
    try {
      if (kind === "cheer") {
        const sender = getProfile();
        if (sender?.privacy?.audience === "private" || sender?.privacy?.activity) {
          O().toast(cheerHelp[sender.privacy.audience === "private" ? "private" : "activity"]); return false;
        }
        const s = O().summary();
        if (!litToday(s)) { O().toast("Сначала прочитайте сегодняшний отрывок"); return false; }
        // A friend's cached profile can be hours old. Never send a cheer
        // without checking the recipient's latest reading on the server.
        let peer;
        try {
          const peerRef = F.doc(db, "profiles", uid);
          peer = await (F.getDocFromServer ? F.getDocFromServer(peerRef) : F.getDoc(peerRef));
        } catch (e) {
          console.warn("Could not check friend's reading status", e);
          O().toast("Не удалось проверить чтение друга. Проверьте интернет.");
          return false;
        }
        if (!peer || !peer.exists()) {
          O().toast("Не удалось проверить чтение друга.");
          return false;
        }
        if (peer.data().privacy?.audience === "private" || peer.data().privacy?.activity) {
          O().toast("Воодушевление для этого друга недоступно."); return false;
        }
        if (litToday(peer.data())) {
          O().toast("Друг сегодня уже прочитал — воодушевление не требуется.");
          return false;
        }
        // A separate globe write can arrive before the profile summary.
        // Verify the current public flame server-side to avoid bothering readers.
        let globe;
        try {
          const ref = F.doc(db, "globe", uid);
          globe = await (F.getDocFromServer ? F.getDocFromServer(ref) : F.getDoc(ref));
        } catch (e) {
          console.warn("Could not verify friend's globe", e);
          O().toast("Не удалось проверить чтение друга. Попробуйте позже.");
          return false;
        }
        if (globe && globe.exists() && fProfileReadToday(peer.data(), day, globe.data())) {
          O().toast("Друг сегодня уже прочитал — воодушевление не требуется.");
          return false;
        }
        // The normal reading sync owns the globe and full profile.
        await F.setDoc(getRef(), { flameDay: day }, { merge: true });
      }
      await F.setDoc(F.doc(db, "cheers", uid, "inbox", getMe().uid + "_" + day + suffix), data);
      markSent(uid, kind); O().toast(K.sent); return true;
    } catch (e) {
      console.warn(e);
      if (e && e.code === "permission-denied") { O().toast("Отправка не подтверждена сервером."); return false; }
      O().toast("Не удалось отправить: " + (e && e.code ? e.code : "ошибка приложения")); return false;
    }
  }


return {sentTodaySet,sentToday,left,markSent,litToday,readAnyToday,canCheer,canInvite,sendMsg};
}
