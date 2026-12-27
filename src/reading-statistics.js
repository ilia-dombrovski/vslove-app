/* Read-only statistics from dated reading marks, never from planned or frozen days. */
window.VSloveReadingStatistics=(function(){
  function collect(sources,today){
    const events=new Map();
    for(const {schedule:S,progress} of sources){
      if(!S||!progress||!Array.isArray(S.plan))continue;
      for(const k of S.keys||[]){
        const bi=k==="nt"?0:2,st=progress[k]||{},read=new Set(st.read||[]);
        for(const entry of st.log||[]){
          if(!entry||!read.has(entry.p)||!/^\d{4}-\d{2}-\d{2}$/.test(entry.d)||entry.d>today)continue;
          const row=S.plan[entry.p];if(!row||!row[bi])continue;
          const type=S.ms?"ministry":"bible";
          const identities=S.ms?[String(S.def?.ms||S.name||"")+"|"+(row[4]||"")+"|"+row[bi]+"|"+row[bi+1]]:(row[7]?.[k]||[[row[bi],row[bi+1]]]).map(([book,ref])=>book+"|"+ref);
          for(const identity of identities){const key=entry.d+"|"+type+"|"+identity;events.set(key,{date:entry.d,type});}
        }
      }
    }
    return [...events.values()].sort((a,b)=>a.date.localeCompare(b.date));
  }
  function period(events,today,days,add){
    const rows=Array.from({length:days},(_,i)=>({date:add(today,i-days+1),bible:0,ministry:0}));
    const byDate=new Map(rows.map(r=>[r.date,r]));
    for(const e of events){const r=byDate.get(e.date);if(r&&(e.type==="bible"||e.type==="ministry"))r[e.type]++}
    const bible=rows.reduce((n,r)=>n+r.bible,0),ministry=rows.reduce((n,r)=>n+r.ministry,0);
    const active=rows.filter(r=>r.bible+r.ministry>0).length;
    return {rows,bible,ministry,active,average:bible/days};
  }
  return {collect,period};
})();
