// Keep just the latest active day per account. No event stream or content.
export function recordUsage(F, db, uid, day, key) {
  const marker = F.doc(db, "usage_seen", uid);
  const totals = F.doc(db, "usage_daily", day);
  return F.runTransaction(db, async tx => {
    const old = (await tx.get(marker)).data();
    const seen = old?.day === day ? old.seen : {};
    const first = !seen[key];
    if (first) tx.set(marker, {day, seen: {...seen, [key]: true}});
    tx.set(totals, {
      last: key,
      active: F.increment(old?.day === day ? 0 : 1),
      [key]: {events: F.increment(1), users: F.increment(first ? 1 : 0)}
    }, {merge: true});
  });
}

export function usageTracker(F, db, auth) {
  let queue = Promise.resolve();
  return key => {
    const uid = auth.currentUser?.uid;
    if (!uid || navigator.onLine === false || location.hostname !== "bible-fire.ru") return;
    const day = new Date().toISOString().slice(0,10);
    queue = queue.then(() => {
      if (auth.currentUser?.uid === uid) return recordUsage(F, db, uid, day, key);
    }).catch(() => {});
  };
}
