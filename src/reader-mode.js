/* Presentation preference only: never modify reading data. */
(function(){
  let mode="advanced";
  const valid=v=>v==="classic"||v==="advanced";
  function apply(v){
    v=valid(v)?v:"advanced";
    const changed=mode!==v;
    mode=v;document.body.dataset.readerMode=v;
    if(changed){
      if(v==="classic"){
        window.OgonekGlobe?.close();
        document.getAnimations?.().forEach(animation=>animation.cancel());
        document.querySelectorAll(".sparks").forEach(n=>n.remove());
        const chest=document.getElementById?.("chest");if(chest)chest.hidden=true;
      }
      window.dispatchEvent(new CustomEvent("vslove:reader-mode",{detail:v}));
    }
  }
  window.VSloveReaderMode={valid,get:()=>mode,isClassic:()=>mode==="classic",apply};
  apply("advanced");
})();
