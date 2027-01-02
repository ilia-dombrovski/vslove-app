// «В Слове»: вечерние напоминания (push) и открытие приложения по нажатию на уведомление
// App shell only: personal progress lives in the account's local journal.
const SHELL="vslove-shell-v2-20270102043101";
const FILES=["icon-192.png", "styles/reading-statistics.css?v=20261227110000", "styles/base.css?v=20261229162000", "styles/reading-map.css?v=20261229171000", "survey/survey.css?v=20261228114000", "styles/conference.css?v=20261229074500", "styles/flame-animation.css?v=refactor2", "styles/schedule-interface.css?v=20261229080500", "styles/reading-groups.css?v=refactor2", "styles/interface-fixes.css?v=refactor2", "data.js?v=1a82153e", "src/ministry-schedule.js?v=refactor2", "src/bible-schedule.js?v=20261227235500", "src/icons.js?v=20261227204000", "src/classic-plan.js?v=20261226203000", "src/dates.js?v=refactor4", "src/state-schema.js?v=20261227103000", "src/sounds.js?v=refactor5", "src/progress-visual.js?v=refactor13", "src/award-visual.js?v=refactor6", "src/bible-verses.js?v=refactor7", "src/reading-progress.js?v=20261228225000", "src/important-verses.js?v=20261227103000", "src/verse-knowledge.js?v=20261230202100", "src/reading-statistics.js?v=20261227235500", "src/local-progress.js?v=20270102043101", "src/app.js?v=20270102043101", "src/reading-groups.js?v=20270101062500", "globe.js?v=20261229152500", "auth.js?v=20270102043101", "src/keyboard.js?v=refactor1", "src/auth-startup.js?v=20261203-single-login", "src/usage.js?v=20261227170000", "src/section-counts.js?v=2", "firebase-config.js?v=202610031821", "src/encouragement-service.js?v=20261230111000", "src/friend-actions.js?v=20261228095200", "src/encouragement-config.js?v=flame-words-1", "src/friend-lookup.js?v=refactor10", "src/profile-friends.js?v=20261227234500", "src/profile-photo.js?v=20261227-profile", "src/friend-progress.js?v=live-pace-1"];
const ROOT=new URL("./",self.registration.scope).href;
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(SHELL);
  // One unavailable optional asset must not disable push notifications.
  await Promise.allSettled([ROOT,...FILES.map(p=>new URL(p,ROOT).href)].map(async url=>{
    const response=await fetch(url,{cache:"reload"});
    if(response.ok)await cache.put(url,response);
  }));
  await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  // Keep the previous shell until the new shell has been installed.
  const keys=(await caches.keys()).filter(k=>k.startsWith("vslove-shell-v2-")).sort().reverse();
  await Promise.all(keys.slice(2).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { data: { body: e.data && e.data.text() } }; }
  const n = d.notification || {}, m = d.data || {};
  const title = m.title || n.title || "В Слове";
  const opts = { body: m.body || n.body || "Пора зажечь пламя", icon: "icon-192.png", badge: "icon-192.png", tag: m.tag || "remind", lang: "ru", data: { url: m.url || "./" } };
  e.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./");
  }));
});
// Online always loads current HTML. Offline opening uses the cached shell.
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url),base=new URL(ROOT);
  if(url.origin!==base.origin)return;
  if(e.request.mode==="navigate"&&(url.pathname===base.pathname||url.pathname===base.pathname+"index.html")){
    e.respondWith((async()=>{
      try{const response=await fetch(e.request);if(response.ok){const cache=await caches.open(SHELL);await cache.put(ROOT,response.clone())}return response}
      catch(e){return (await (await caches.open(SHELL)).match(ROOT))||(await caches.match(ROOT))||Response.error()}
    })());
  }else if(FILES.some(p=>new URL(p,ROOT).href===url.href)){
    e.respondWith((async()=>{
      const cached=await (await caches.open(SHELL)).match(e.request)||await caches.match(e.request);if(cached)return cached;
      const response=await fetch(e.request);
      if(response.ok){const cache=await caches.open(SHELL);await cache.put(e.request,response.clone())}
      return response;
    })());
  }
});
