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
function ignite(svgEl,level,celebrate=true){
  if(window.VSloveReaderMode?.isClassic())return;
  if(level)vibrate(level===2?[90,60,90,60,220]:[60,40,60]);
  if(level)fireSound(level);
  if(!svgEl)return;
  svgEl.classList.remove("ignite");void svgEl.getBoundingClientRect();svgEl.classList.add("ignite");
  if(celebrate&&level===1){const r=svgEl.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,28)}
}


// «Ритм недели»: bounce the new mark, not the next unread passage.
const feedbackEase="cubic-bezier(.2,.8,.25,1)";
function animateMark(button){
  if(reduceMotion()||!button.animate)return;
  button.animate([{transform:"scale(.96)"},{transform:"scale(1.025)",offset:.55},{transform:"scale(1)"}],
    {duration:430,easing:feedbackEase});
  const check=button.querySelector(".reading-check path");
  check?.animate([{strokeDasharray:"24",strokeDashoffset:24},{strokeDasharray:"24",strokeDashoffset:0}],
    {duration:280,easing:feedbackEase});
  // Two staggered rings radiate from the edge, leaving the check and label clear.
  const colors=["#ffac17","#ff506c","#278aff","#16c68a","#ff802e"];
  const radius=button.offsetWidth/2,count=24,duration=580,stagger=45;
  const rect=button.getBoundingClientRect(),center=rect.left+rect.width/2;
  for(let n=0;n<count;n++){
    const spark=document.createElement("i"),angle=(n+.5)*2*Math.PI/count;
    const x=Math.cos(angle),y=Math.sin(angle),reach=n%2?34:55;
    const width=Math.min(radius+reach,(x>0?innerWidth-center:center)-13);
    const height=24+reach*(y>0 ? .36 : 1);
    spark.className="mark-spark";spark.setAttribute("aria-hidden","true");
    spark.style.color=colors[n%colors.length];button.append(spark);
    const pose=(r,h,scale)=>"translate("+x*r+"px,"+y*h+"px) rotate("+angle+"rad) scale("+scale+")";
    spark.animate([
      {transform:pose(radius*.8,18,.35),opacity:0},
      {opacity:1,offset:.12},
      {transform:pose(width*.91,height*.86,1),opacity:1,offset:.72},
      {transform:pose(width,height,.5),opacity:0}
    ],{duration,delay:n%2*stagger,easing:"cubic-bezier(.15,.55,.35,1)",fill:"both"});
  }
  // Clear the whole burst even if the browser suspends animation frames.
  setTimeout(()=>button.querySelectorAll(".mark-spark").forEach(s=>s.remove()),duration+stagger+40);
}
let readingFlight=null;
function cancelReadingSparks(){
  if(!readingFlight)return;
  const f=readingFlight;readingFlight=null;clearTimeout(f.timer);
  f.flame?.cancel();f.core?.cancel();f.layer.remove();f.target.removeAttribute("data-reading-ignite-from");
}
function readingSparkSource(button,target){
  if(!button||!target||reduceMotion())return null;
  const r=button.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  return {x:r.left+r.width/2,y:r.top+r.height/2,prior:target.classList.contains("off")?"off":target.classList.contains("half")?"half":"full"};
}
function kindleReadingFlame(f,x,y){
  const duration=720,full=f.target.classList.contains("full");
  // Let the hot centre rise first. Implicit endpoints blend back into the idle flicker.
  f.core=f.target.querySelector(".f2")?.animate([
    {offset:.18,fill:"#fffac0",transform:"scale(1.22,1.58) skewX(-5deg)"},
    {offset:.43,fill:"#ffed86",transform:"scale(.96,1.12) skewX(4deg)"},
    {offset:.62,transform:"scale(1.06,1.28) skewX(-2deg)"}
  ],{duration,easing:"ease-in-out"});
  f.flame=f.target.animate([
    {offset:.12,transform:"scale(1.06,.96)"},
    {offset:.33,transform:full?"scale(1.13,1.25) skewX(-4deg)":"scale(1.06,1.1)",
      filter:"drop-shadow(0 0 14px #ff9425)"},
    {offset:.55,transform:"scale(1.03,.99) skewX(2deg)"},
    {offset:.72,transform:"scale(1.02,1.06)"}
  ],{duration,easing:"ease-in-out"});
  // These embers belong to the flight layer so undo removes them immediately.
  for(const [dx,dy,delay] of [[-25,58,90],[18,72,114],[-12,81,158],[28,49,185],[-30,41,220]]){
    const ember=document.createElement("i");
    ember.className="reading-flight-spark";
    Object.assign(ember.style,{left:x+"px",top:y+"px",width:"4px",height:"7px",background:dx<0?"#ff9023":"#ffbd39"});
    f.layer.append(ember);
    const rise=full?dy:dy*.77;
    ember.animate([
      {opacity:0,transform:"translate("+dx*.4+"px,-8px) scale(.5)"},
      {opacity:1,offset:.21},
      {opacity:.9,offset:.55,transform:"translate("+dx+"px,"+(-rise*.68)+"px) rotate("+dx+"deg)"},
      {opacity:0,transform:"translate("+dx*.84+"px,"+(-rise)+"px) scale(.2)"}
    ],{delay,duration:460,easing:"ease-out",fill:"both"});
  }
  return duration;
}
function flyReadingSparks(source,target,level=0){
  cancelReadingSparks();
  if(!target||reduceMotion())return;
  if(!source||typeof Element.prototype.animate!=="function"){ignite(target,level,false);return}
  const r=target.getBoundingClientRect();
  if(!r.width||!r.height){ignite(target,level,false);return}
  const x=r.left+r.width/2,y=Math.max(-20,Math.min(innerHeight+20,r.top+r.height*.66));
  const layer=document.createElement("div");layer.className="reading-spark-flight";layer.setAttribute("aria-hidden","true");document.body.append(layer);
  const f={layer,target,timer:0};readingFlight=f;
  if(source.prior!=="full")target.setAttribute("data-reading-ignite-from",source.prior);
  // Overlapping soft gradients follow the same curve, fading towards the tail.
  const trail=document.createElement("span");
  trail.className="reading-transfer";layer.append(trail);
  const bend=Math.min(innerWidth-16,source.x+36);
  trail.style.setProperty("--route",'path("M '+source.x+' '+source.y+' Q '+bend+' '+((source.y+y)/2)+' '+x+' '+y+'")');
  const duration=620,lag=100;
  for(let n=0;n<12;n++){
    const t=n/11,opacity=.68*(1-t*.94);
    const wash=document.createElement("i");
    wash.style.offsetPath="var(--route)";
    trail.append(wash);
    wash.animate([
      {offsetDistance:"0%",opacity:0,transform:"scale(.45)"},
      {opacity,transform:"scale("+(1-t*.38)+")",offset:.21},
      {opacity,offset:.76},
      {offsetDistance:"100%",opacity:0,transform:"scale(.28)"}
    ],{duration,delay:lag*t,easing:"cubic-bezier(.36,.06,.36,1)",fill:"both"});
  }
  f.timer=setTimeout(()=>{
    if(readingFlight!==f)return;
    target.removeAttribute("data-reading-ignite-from");
    if(reduceMotion()||!target.isConnected||target.classList.contains("off"))return cancelReadingSparks();
    if(level){vibrate(level===2?[90,60,90,60,220]:[60,40,60]);fireSound(level)}
    f.timer=setTimeout(cancelReadingSparks,kindleReadingFlame(f,x,y)+40);
  },duration-120);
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
return {FLAME,animateMark,reduceMotion,reduceReadingMotion,vibrate,burst,ignite,flameSvg,sleepFlame,flame,readingSparkSource,flyReadingSparks,cancelReadingSparks};
})();
