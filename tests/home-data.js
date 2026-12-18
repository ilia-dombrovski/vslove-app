// Keep the sample date fixed but let the landscape follow the real local hour.
const previewClock = Date;
window.testHour = () => new previewClock().getHours();
// Each comparison frame keeps its own changes until reload.
for (const key of ["localStorage","sessionStorage"]) {
  const values = new Map();
  Object.defineProperty(window, key, {value:{
    getItem: name => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, String(value)),
    removeItem: name => values.delete(name),
    clear: () => values.clear(),
    key: index => [...values.keys()][index],
    get length() { return values.size; }
  }});
}
localStorage.setItem("ogonek-chpromo-x","1");

// Optional second schedule for the route comparison. Exists in this frame only.
document.addEventListener("DOMContentLoaded",()=>{
  const params=new URLSearchParams(location.search);
  // A completed pair, with the two Testaments at different points in the plan.
  if(params.get("sample")==="read"){
    window.testDay=108;
    const app=window.Ogonek,s=app.fresh(),today=app.today();
    const history=length=>{
      const read=Array.from({length},(_,i)=>i);
      const log=read.map(p=>({p,d:window.OgonekDates.add(today,p>=length-16?p-length+1:-80+Math.floor(p*.7))}));
      return {read,log};
    };
    s.gems.n=32;
    app.setState({...s,planChosen:true,nt:history(94),ot:history(16),gender:"m",best:16});
  }
  const example=params.get("extra");
  const common={id:"preview-extra",start:"2026-10-01"};
  if(example==="psalms"||example==="both")window.ogPlanAdd({...common,name:"Псалмы",books:["Пс."],by:"chapters",amount:1});
  if(example==="ministry"||example==="both")window.ogPlanAdd({...common,id:"preview-ministry",name:"Жизнеизучение",ms:559,by:"pages",ppd:2});
});
