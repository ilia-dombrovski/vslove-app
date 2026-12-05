/* Automatic labels and distinct emblems for the classic Bible plan editor.
   Inputs are read-only; the existing schedule engine still computes all passages. */
window.VSloveClassicPlan=(function(){
  function selectedBooks(books,ids){
    const wanted=new Set(ids||[]);return books.filter(b=>wanted.has(b.a));
  }
  function title(books,sections,ids){
    const picked=selectedBooks(books,ids);
    if(!picked.length)return "";
    if(picked.length===books.length)return "Вся Библия";
    for(const [t,name] of [["ot","Ветхий Завет"],["nt","Новый Завет"]]){
      if(picked.every(b=>b.t===t)&&picked.length===books.filter(b=>b.t===t).length)return name;
    }
    if(picked.length===1)return picked[0].n;
    for(const [id,name] of sections){
      if(picked.every(b=>b.s===id)&&picked.length===books.filter(b=>b.s===id).length)return name;
    }
    const short=b=>b.n.replace(/^Евангелие (?:от|по) /,"По ");
    const names=picked.map(short);
    if(names.join(", ").length<=40)return names.join(", ");
    const first=names[0],last=names[names.length-1],from=books.indexOf(picked[0]);
    const range=first+" — "+last;
    if(picked.every((b,i)=>books[from+i]===b)&&range.length<=40)return range;
    const suffix=" +"+(picked.length-1);
    return first.slice(0,40-suffix.length)+suffix;
  }
  function allocateEmblem(preferred,plans,currentId,currentEmblem,palette){
    const used=new Set(["flame"]); // reserved for the church schedule
    for(const p of plans||[])if(p&&p.id!==currentId)used.add(p.emb||"book");
    if(currentEmblem&&!used.has(currentEmblem)&&(palette.includes(currentEmblem)||/^autoBible[1-9][0-9]{0,8}$/.test(currentEmblem)))return currentEmblem;
    const choices=[preferred,...palette].filter(Boolean);
    const free=choices.find(x=>!used.has(x));if(free)return free;
    let n=1;while(used.has("autoBible"+n))n++;return "autoBible"+n;
  }
  function emblem(books,ids,plans,currentId,currentEmblem,palette){
    const picked=selectedBooks(books,ids);
    const bySection={law:"tree",hist:"mount",poet:"lamp",proph:"scroll",gosp:"heart",ep:"wheat",rev:"star"};
    const preferred=picked.length===books.length?"book":picked.length&&picked.every(b=>b.s===picked[0].s)?bySection[picked[0].s]:"book";
    return allocateEmblem(preferred,plans,currentId,currentEmblem,palette);
  }
  function ministryEmblem(book,plans,currentId,currentEmblem,palette){
    const preferred=book?.k==="ls"?"scroll":"readerClassic";
    return allocateEmblem(preferred,plans,currentId,currentEmblem,palette);
  }
  return {title,emblem,ministryEmblem,selectedBooks};
})();
