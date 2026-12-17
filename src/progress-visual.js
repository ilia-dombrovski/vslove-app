window.OgonekProgressVisual=(function(){
const {fireSound}=window.OgonekSounds;
const FLAME='<path class="f1" d="M33 2c3 15 19 24 19 46a20 20 0 0 1-40 0c0-11 6-17 10-21 0 8 4 13 9 13-3-13-1-26 2-38z"/><path class="f2" d="M32 40c4 8 10 11 10 21a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 7 5 7-2-5-2-11-1-16z"/>';
/* ---------- reaction: vibration + flame ignition + sparks ---------- */
// Match the desktop presentation, even if Windows disables system animations.
// Keep reduced motion on touch devices and honour the application's classic mode.
const desktopMotionQuery=window.matchMedia?.("(min-width: 768px) and (any-hover: hover) and (any-pointer: fine)");
function syncDesktopMotion(){document.documentElement.toggleAttribute("data-desktop-motion",!!desktopMotionQuery?.matches)}
syncDesktopMotion();
if(desktopMotionQuery?.addEventListener)desktopMotionQuery.addEventListener("change",syncDesktopMotion);
else desktopMotionQuery?.addListener?.(syncDesktopMotion);
// Page turns are available in both reader modes; other reactions still honour classic mode.
const reduceReadingMotion=()=>!!(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches&&!document.documentElement.hasAttribute("data-desktop-motion"));
const reduceMotion=()=>!!window.VSloveReaderMode?.isClassic()||reduceReadingMotion();
function vibrate(pattern){if(window.VSloveReaderMode?.isClassic())return;try{if(navigator.vibrate)navigator.vibrate(pattern)}catch(e){}}
function burst(x,y,n,cols0,soft,reading=false){
  if(reduceMotion())return;
  const c=document.createElement("canvas"),dpr=window.devicePixelRatio||1;
  c.className="sparks";c.width=innerWidth*dpr;c.height=innerHeight*dpr;document.body.append(c);
  const g=c.getContext("2d");g.scale(dpr,dpr);
  const cols=cols0||["#ff7a1a","#ffc53d","#ff9f43","#ffe08a","#ff5b1f"];
  const ps=Array.from({length:n},()=>{const a=Math.random()*Math.PI*2,sp=soft?.6+Math.random()*1.6:2+Math.random()*6;return {x,y,vx:Math.cos(a)*sp,vy:soft?Math.random()*1.2:Math.sin(a)*sp-3,r:2+Math.random()*3.5,c:cols[cols0?Math.floor(Math.random()*cols.length):n%5===0?0:Math.floor(Math.random()*5)],life:1}});
  let last=performance.now();
  (function frame(now){
    const dt=Math.min(32,now-last)/16;last=now;g.clearRect(0,0,innerWidth,innerHeight);let alive=0;
    ps.forEach(p=>{if(p.life<=0)return;p.vy+=.18*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=.018*dt;if(p.life>0){alive++;g.globalAlpha=p.life;g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fill()}});
    if(alive)requestAnimationFrame(frame);else c.remove();
  })(last);
}
function ignite(svgEl,level){
  if(window.VSloveReaderMode?.isClassic())return;
  if(level)vibrate(level===2?[90,60,90,60,220]:[60,40,60]);
  if(level)fireSound(level);
  if(!svgEl)return;
  svgEl.classList.remove("ignite");void svgEl.getBoundingClientRect();svgEl.classList.add("ignite");
  if(level===1){const r=svgEl.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,28)}
}


// Reading feedback: a small number of compositor-animated sparks travel from the confirmed button.
let readingFlight=null;
function cancelReadingSparks(){
  if(!readingFlight)return;
  const f=readingFlight;readingFlight=null;clearTimeout(f.timer);
  f.layer.remove();f.target.removeAttribute("data-reading-ignite-from");
}
function readingSparkSource(button,target){
  if(!button||!target||reduceMotion())return null;
  const r=button.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  return {x:r.left+r.width/2,y:r.top+r.height/2,prior:target.classList.contains("off")?"off":target.classList.contains("half")?"half":"full"};
}
function flyReadingSparks(source,target,level=0){
  cancelReadingSparks();
  if(!target||reduceMotion())return;
  if(!source||typeof Element.prototype.animate!=="function"){ignite(target,level);return}
  const r=target.getBoundingClientRect();
  if(!r.width||!r.height){ignite(target,level);return}
  const x=r.left+r.width/2,y=Math.max(-20,Math.min(innerHeight+20,r.top+r.height*.66));
  const layer=document.createElement("div");layer.className="reading-spark-flight";layer.setAttribute("aria-hidden","true");document.body.append(layer);
  const f={layer,target,timer:0};readingFlight=f;
  target.setAttribute("data-reading-ignite-from",source.prior);
  for(let i=0;i<12;i++){
    const p=document.createElement("i");p.className="reading-flight-spark";const size=3+(i%4);p.style.width=size+"px";p.style.height=size+"px";p.style.background=i%3===0?"#ffe59c":i%3===1?"#ffbb48":"#ff8a33";layer.append(p);
    const spread=(i-5.5)*7,dx=x-source.x,dy=y-source.y;
    p.animate([
      {transform:"translate3d("+source.x+"px,"+source.y+"px,0) scale(.5)",opacity:0},
      {transform:"translate3d("+(source.x+dx*.16+spread)+"px,"+(source.y+dy*.2-12)+"px,0) scale(1)",opacity:1,offset:.20},
      {transform:"translate3d("+(x+spread*.32)+"px,"+(y+12)+"px,0) scale(.85)",opacity:.95,offset:.82},
      {transform:"translate3d("+x+"px,"+y+"px,0) scale(.15)",opacity:0}
    ],{duration:720+i*12,delay:i*8,easing:"cubic-bezier(.25,.55,.55,1)",fill:"both"});
  }
  f.timer=setTimeout(()=>{if(readingFlight!==f)return;cancelReadingSparks();if(target.isConnected&&!target.classList.contains("off"))ignite(target,level)},950);
}
function flameSvg(lit) {
 const s=document.createElementNS("http://www.w3.org/2000/svg","svg");
 s.setAttribute("viewBox","0 0 64 80");s.setAttribute("class","flame"+(lit?"":" off"));s.innerHTML=FLAME;return s;
}
function mountStatic(){document.querySelectorAll("svg[data-progress-visual]").forEach(s=>{s.innerHTML=FLAME})}
  function sleepFlame(ctx, x, y, s, f) {
    const h = 15 * s * f, w = 6 * s; ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "#6b7cb0"; ctx.beginPath(); ctx.moveTo(0, -h); ctx.bezierCurveTo(w * 0.9, -h * 0.45, w * 1.1, -h * 0.05, 0, 2 * s); ctx.bezierCurveTo(-w * 1.1, -h * 0.05, -w * 0.9, -h * 0.45, 0, -h); ctx.fill();
    ctx.fillStyle = "#9fb0e0"; ctx.beginPath(); ctx.ellipse(0, -h * 0.2, w * 0.4, h * 0.24, 0, 0, (Math.PI*2)); ctx.fill(); ctx.restore();
  }
  function flame(ctx, x, y, s, f) {
    const h = 15 * s * f, w = 6 * s; ctx.save(); ctx.translate(x, y);
    const g = ctx.createLinearGradient(0, -h, 0, 2); g.addColorStop(0, "#fff3a0"); g.addColorStop(0.45, "#ffb020"); g.addColorStop(1, "#ff4a1a");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -h); ctx.bezierCurveTo(w * 0.9, -h * 0.45, w * 1.1, -h * 0.05, 0, 2 * s); ctx.bezierCurveTo(-w * 1.1, -h * 0.05, -w * 0.9, -h * 0.45, 0, -h); ctx.fill();
    ctx.fillStyle = "rgba(255,250,220,.9)"; ctx.beginPath(); ctx.ellipse(0, -h * 0.2, w * 0.33, h * 0.2, 0, 0, (Math.PI*2)); ctx.fill(); ctx.restore();
  }

mountStatic();
return {FLAME,reduceMotion,reduceReadingMotion,vibrate,burst,ignite,flameSvg,sleepFlame,flame,readingSparkSource,flyReadingSparks,cancelReadingSparks};
})();
