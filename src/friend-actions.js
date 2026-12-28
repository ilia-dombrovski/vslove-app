export function pendingFriendRequests(followers, friends, declined, uid) {
  const excluded = new Set([...friends, ...declined, uid]);
  return [...new Set(followers)].filter(u => u && !excluded.has(u));
}

export function createFriendActions({F,db,O,getContext,openPrivacy}){
  const privacyBlocked = () => {
    O().toast("В режиме «Личное чтение» заявки отключены. Выберите «Только друзья» или «Все пользователи».",
      openPrivacy ? {label:"Настройки",fn:openPrivacy} : undefined);
    return false;
  };
  const failed = (e, message) => {
    console.warn(e);
    O().toast(e?.code === "permission-denied"
      ? "Не удалось отправить заявку: проверьте настройки конфиденциальности. Возможно, профиль недоступен."
      : message);
    return false;
  };
  // Two matching documents must change together, or neither does.
  async function addFriendUid(fuid) {
    const ctx = getContext(), uid = ctx.me?.uid;
    if (!uid || !ctx.myRef || !fuid) { O().toast("Дождитесь загрузки профиля"); return false; }
    if (fuid === uid) { O().toast("Это вы сами"); return false; }
    if (ctx.myFriends.includes(fuid)) { O().toast("Вы уже друзья"); return false; }
    if (ctx.myProfile?.privacy?.audience === "private") return privacyBlocked();
    const ref = F.doc(db, "profiles", fuid), already = ctx.myFollowing.includes(fuid);
    try {
      const batch = F.writeBatch(db);
      batch.update(ref, { followers: F.arrayUnion(uid) });
      batch.update(ctx.myRef, { following: F.arrayUnion(fuid) });
      await batch.commit();
    } catch (e) {
      // The privacy choice might have changed on another device.
      if(e?.code==="permission-denied" && F.getDocFromServer) {
        try {
          const snap=await F.getDocFromServer(ctx.myRef);
          if(snap.exists() && snap.data().privacy?.audience==="private") return privacyBlocked();
        } catch (_) {}
      }
      return failed(e, "Не удалось отправить заявку. Проверьте подключение и повторите.");
    }
    if (getContext().me?.uid !== uid) return true;
    // A friends-only profile is not readable before acceptance. The incoming
    // request is already in our own followers; access to their profile is unnecessary.
    let reciprocal = (ctx.myFollowers || []).includes(fuid) || (getContext().myFollowers || []).includes(fuid);
    if (!reciprocal) {
      try {
        const sn=await (F.getDocFromServer ? F.getDocFromServer(ref) : F.getDoc(ref));
        reciprocal=sn.exists() && (sn.data().following||[]).includes(uid);
      } catch (_) {}
    }
    if (reciprocal && getContext().me?.uid === uid) {
      if (await acceptRequest(fuid, true)) return true;
      O().toast("Заявка отправлена. Подтверждение дружбы пока не удалось — попробуйте принять входящую заявку ещё раз.");
      return true;
    }
    O().toast(already ? "Заявка уже отправлена — ждём, когда друг её примет" : "Заявка отправлена");
    return true;
  }

  async function acceptRequest(uid, quiet=false) {
    const ctx=getContext(), meUid=ctx.me?.uid;
    if(!meUid || !ctx.myRef || !uid || uid===meUid)return false;
    if(ctx.myProfile?.privacy?.audience==="private")return privacyBlocked();
    try {
      const ref=F.doc(db,"profiles",uid), batch=F.writeBatch(db);
      batch.update(ctx.myRef, { friends:F.arrayUnion(uid), following:F.arrayUnion(uid), declined:F.arrayRemove(uid) });
      batch.update(ref, { friends:F.arrayUnion(meUid) });
      await batch.commit();
      // This optional reciprocal subscription is separate from the confirmed friendship.
      F.updateDoc(ref, { followers: F.arrayUnion(meUid) }).catch(() => {});
      O().toast("Вы теперь друзья!"); if (O().vibrate) O().vibrate([30, 40, 30]);
      return true;
    } catch (e) {
      if(quiet){console.warn(e);return false;}
      return failed(e,"Не удалось принять заявку. Проверьте подключение и повторите.");
    }
  }
  async function declineRequest(uid) {
    try { await F.updateDoc(getContext().myRef, { declined: F.arrayUnion(uid) }); O().toast("Заявка отклонена — человек останется подписчиком"); }
    catch (e) { console.warn(e); O().toast("Не удалось. Попробуйте позже."); }
  }

  async function removeFriend(fuid) {
    try {
      await F.updateDoc(getContext().myRef, { friends: F.arrayRemove(fuid), following: F.arrayRemove(fuid) });
      await F.updateDoc(F.doc(db, "profiles", fuid), { friends: F.arrayRemove(getContext().me.uid) }).catch(() => {});
      await F.updateDoc(F.doc(db, "profiles", fuid), { followers: F.arrayRemove(getContext().me.uid) }).catch(() => {});
      O().toast("Друг удалён");
    } catch (e) { console.warn(e); O().toast("Не удалось удалить. Попробуйте позже."); }
  }
  async function unfollow(fuid) {
    try {
      await F.updateDoc(getContext().myRef, { following: F.arrayRemove(fuid) });
      await F.updateDoc(F.doc(db, "profiles", fuid), { followers: F.arrayRemove(getContext().me.uid) }).catch(() => {});
      O().toast("Вы отписались");
    } catch (e) { console.warn(e); O().toast("Не удалось. Попробуйте позже."); }
  }


return {addFriendUid,acceptRequest,declineRequest,removeFriend,unfollow};
}

export function createCoalescedUpdate(run, schedule, cancel) {
  let ticket = null;
  return {
    request() {
      if (ticket !== null) return;
      ticket = schedule(() => { ticket = null; run(); });
    },
    clear() {
      if (ticket !== null) cancel(ticket);
      ticket = null;
    }
  };
}

export function buildFriendPreviews(ids, profiles, previews) {
  const out = Object.create(null);
  for (const uid of new Set(ids)) {
    const live = profiles[uid], old = previews[uid];
    if (live && live.name) out[uid] = {n:String(live.name).slice(0,60),p:live.photo || ""};
    else if (old && old.n) out[uid] = {n:String(old.n).slice(0,60),p:old.p || ""};
  }
  return out;
}

export function friendListPhase(loaded, ids, verified, unavailable, expired) {
  if (!loaded) return expired ? "error" : "loading";
  return expired || ids.every(uid=>verified.has(uid)||unavailable.has(uid)) ? "ready" : "loading";
}

export function createProfileNavigation() {
  let revision=0;
  return {begin:()=>++revision, cancel:()=>{revision++;}, current:token=>token===revision};
}
