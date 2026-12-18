// A spread in local coordinates. u runs from the binding to the fore-edge,
// v from the top of the page to the bottom. Only redraw during a gesture.
window.OgonekBook = function (canvas,{leafOnly=false,reading=false}={}) {
  const ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const pi = Math.PI;
  const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const ratio = Math.min(3,window.devicePixelRatio || 1);
  canvas.width = Math.round(360*ratio);
  canvas.height = Math.round(240*ratio);
  let frame;

  function gradient(x, y, endX, endY, stops) {
    const g = ctx.createLinearGradient(x, y, endX, endY);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  }
  function path(points, fill, stroke, width = 1) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  // Integrate the sheet's changing tangent. The lower corner leads the
  // upper one, then the curl relaxes against the opposite stack.
  function sheet(turn, rigid = false) {
    const lift = Math.sin(pi * turn);
    const rows = new Map();
    function point(u,v) {
      const w = 128 + 19*v;
      const bow = -22*(1-(1-u)**3) + 5*u**4;
      let x = w*u, z = 0;
      if (turn === 1) x = -x;
      else if (turn > 0) {
        if (!rows.has(v)) {
          let a = 0, b = 0;
          const row = [[0,0]];
          for (let i=0; i<40; i++) {
            const angle = pi*turn + (rigid ? 0 : lift*(1.55*((i+.5)/40-.5)+.46*(v-.5)));
            a += w/40*Math.cos(angle);
            b += w/40*Math.sin(angle);
            row.push([a,b]);
          }
          rows.set(v,row);
        }
        const row = rows.get(v), i = Math.min(39,Math.floor(u*40)), t = u*40-i;
        x = row[i][0]*(1-t)+row[i+1][0]*t;
        z = row[i][1]*(1-t)+row[i+1][1]*t;
      }
      const scale = 1 + z/680;
      const height=49+126*v;
      return [x*scale, 106+(height+bow-106)*scale - .19*z];
    }
    const edge = (from,to,v,n=24) => Array.from({length:n+1},(_,i)=>point(from+(to-from)*i/n,v));
    const outline = [...edge(0,.98,0),point(.996,.008),point(1,.03),
      ...Array.from({length:11},(_,i)=>point(1,(i+1)/12)),
      point(1,.97),point(.996,.992),...edge(.98,0,1)];
    return {point,edge,outline,side:turn>.5?-1:1};
  }

  function stack(page) {
    const {outline,side} = page;
    ctx.save();
    ctx.translate(0,16);
    ctx.scale(1.075,1.02);
    ctx.lineJoin = "round";
    path(outline,"#18376c","#0b214e",7);
    path(outline,null,"#5476ab",1.3);
    ctx.restore();
    for (let i=6; i>0; i--) {
      ctx.save();
      ctx.translate(0,i*2.35);
      ctx.scale(1+i*.006,1);
      path(outline,gradient(0,0,side*152,0,[[0,"#895022"],[.22,"#eab66b"],[.7,"#ffdf99"],[1,"#d69a4c"]]),"#a76b30",.65);
      ctx.restore();
    }
  }

  function paper(page, moving = false) {
    const {point,edge,outline,side} = page;
    ctx.save();
    const [x,y] = point(1,.5);
    const shade = gradient(0,105,x || side,y,[
      [0,"#c8975d"],[.045,"#ebcc92"],[.18,"#fff0c8"],[.45,"#fff8df"],
      [.82,"#fff4d5"],[1,moving?"#eac890":"#ffe8b5"]]);
    if (moving) {
      // Draw the visible ridge too: at a grazing angle the curled paper
      // folds back over its outline instead of leaving a hole in the sheet.
      const ridge = [];
      for (let i=0;i<=12;i++) {
        const row = edge(0,1,i/12,24);
        const peak = row.reduce((a,b)=>a[0]>b[0]?a:b);
        if (i===0) ridge.push(...row.slice(0,row.indexOf(peak)));
        ridge.push(peak);
        if (i===12) ridge.push(...row.slice(0,row.indexOf(peak)).reverse());
      }
      path(ridge,shade);
    }
    path(outline,shade,"#fff1c8",.85);
    ctx.clip();
    ctx.lineCap="round";
    const line = (a,b,v,width,color) => path(edge(a,b,v,16),null,color,width);
    line(.12,.87,.13,1.25,"#d99134");
    line(.12,.87,.87,1.25,"#d99134");
    if(reading){ctx.restore();return}
    const lengths = [.85,.79,.86,.72,.86,.83,.76,.85,.58];
    for (let i=0;i<9;i++) {
      const start = side<0 && i<3 ? .63 : .87;
      if (side<0) line(start,1-lengths[i],.225+i*.071,3.15,"#9d692c88");
      else line(.135,lengths[i],.225+i*.071,3.15,"#9d692c88");
    }
    if (!leafOnly && side<0 && (!moving || x < -106)) {
      const [a,b]=point(.76,.365);
      if(moving)ctx.globalAlpha=smooth((-x-106)/30);
      ctx.translate(a,b);
      ctx.transform(1,.005,-.12,1,0,0);
      ctx.font="bold 32px Georgia, serif";
      ctx.textAlign="center";
      ctx.fillStyle="#b86422";
      ctx.fillText("В",0,0);
    }
    ctx.restore();
  }

  function cover(page,turn) {
    const {outline,point} = page;
    const [x,y] = point(1,.5);
    ctx.save();
    ctx.scale(1.064,1.04);
    ctx.lineJoin="round";
    path(outline,gradient(0,0,x,y,[[0,"#10234d"],[.22,"#354f92"],[1,"#142956"]]),"#102450",5);
    path(outline,null,"#dda451",1.6);
    if (turn<.5) {
      const [a,b]=point(.5,.46);
      ctx.translate(a,b);
      ctx.scale(Math.cos(pi*turn),1);
      ctx.fillStyle="#ffdb8d";
      ctx.textAlign="center";
      ctx.font="bold 16px Georgia, serif";
      ctx.fillText("В СЛОВЕ",0,0);
      for(let i=-1;i<2;i++)ctx.fillRect(i*9-2.5,13,5,5);
    }
    ctx.restore();
  }

  function ribbon(swing) {
    ctx.save();
    ctx.translate(78,156);
    ctx.rotate(-.16+swing);
    ctx.shadowColor="#431b1499";ctx.shadowBlur=2*ratio;ctx.shadowOffsetX=ratio;
    path([[-10,0],[10,0],[10,45],[0,37],[-10,45]],
      gradient(0,0,0,42,[[0,"#a23813"],[.35,"#f76b1b"],[.57,"#ffa239"],[1,"#ff6a17"]]));
    ctx.restore();
  }

  const right=sheet(0), left=sheet(1);
  function draw(open,flip=0,swing=0) {
    ctx.setTransform(ratio,0,0,ratio,canvas.width/2,25*ratio);
    ctx.clearRect(-180,-25,360,240);
    const spread = smooth(open/.77);
    ctx.translate(-74*(1-spread),0);
    if(!leafOnly){
      stack(right);
      if (spread===1) stack(left);
      paper(right);
      ribbon(swing);
      if (spread===1) paper(left);
      else if(spread>=.5) cover(sheet(spread,true),spread);
    }else{
      ctx.globalAlpha=smooth(Math.min(flip,1-flip)*6);
    }
    // The top sheet lifts first. The following two catch up at the spine.
    const leaves = leafOnly ? [0,.16,.32].map(delay=>smooth((flip-delay)/.68))
      : open<1 ? [smooth((open-.10)/.79),smooth((open-.21)/.79)] : [flip];
    for (const t of leaves) {
      if (t<=0 || t>=1) continue;
      const page = sheet(t);
      const h = Math.sin(t*pi);
      ctx.save();
      ctx.translate(10*h,13*h);
      ctx.shadowBlur=9*ratio*h;
      ctx.shadowColor="#47220766";
      path(page.outline,"#411b0638");
      ctx.restore();
      paper(page,true);
    }
    // Until the cover crosses the binding it occludes the first leaf.
    if(spread<.5) cover(sheet(spread,true),spread);
  }

  function play(kind) {
    cancelAnimationFrame(frame);
    const opening = kind==="open", closing = kind==="close";
    if (kind==="still" || motion.matches) return draw(closing?0:1);
    const duration = opening || closing ? 940 : leafOnly ? 760 : 540;
    const start=performance.now();
    function animate(now) {
      const t=Math.max(0,Math.min(1,(now-start)/duration));
      if (motion.matches || !canvas.isConnected) {
        if(leafOnly)canvas.remove();else draw(closing?0:1);
        return;
      }
      const swing=.13*Math.sin(t*3*pi)*Math.sin(t*pi);
      const progress=leafOnly?t:smooth(t);
      draw(opening?t:closing?1-t:1,kind==="undo"?1-progress:progress,swing);
      if(t<1) frame=requestAnimationFrame(animate);
      else if(leafOnly)canvas.remove();
    }
    animate(start);
  }
  if(!leafOnly)draw(reading||motion.matches?1:0);
  return play;
};
