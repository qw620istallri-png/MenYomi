// idle: after a minute with no input everything but the seal fades away, leaving the paper and the moving shadow; any input brings it back in 0.7 s.
// The tap or key that wakes the page does nothing else, so a sleeping screen can't be answered by accident.
(()=>{ const OUT=2600, IN=700; let last=Date.now(), idle=false, at=0, swallow=false;
  const els=()=>[...document.querySelectorAll('.wrap>*:not(.top),.top>*:not(#logo),#onb,#dlg,.toast')];
  const sleep=()=>{ idle=true; at=Date.now(); document.documentElement.classList.add('idle'); dispatchEvent(new Event('menyomi:idle'));
    els().forEach(e=>{ e.getAnimations().forEach(a=>{ if(a.id==='idlein') a.cancel(); }); const from=getComputedStyle(e).opacity; e.animate([{opacity:from},{opacity:0}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:OUT,easing:'ease-in-out',fill:'forwards',id:'idle'}); }); };
  const wake=ms=>{ idle=false; document.documentElement.classList.remove('idle'); dispatchEvent(new Event('menyomi:wake'));
    els().forEach(e=>{ const a=e.getAnimations().find(a=>a.id==='idle'); if(!a) return; const from=getComputedStyle(e).opacity; a.cancel(); const to=getComputedStyle(e).opacity; if(ms) e.animate([{opacity:from},{opacity:to}],{duration:ms,easing:'ease-out',id:'idlein'}); }); };
  const act=e=>{ last=Date.now(); if(!idle) return; const deep=Date.now()-at>800; wake(matchMedia('(prefers-reduced-motion: reduce)').matches?0:IN);
    if(deep&&(e.type==='pointerdown'||e.type==='keydown')){ swallow=e.type==='pointerdown'; e.preventDefault(); e.stopPropagation(); } };
  ['pointermove','pointerdown','keydown','wheel','touchstart','input'].forEach(t=>addEventListener(t,act,{capture:true,passive:t!=='pointerdown'&&t!=='keydown'}));
  addEventListener('click',e=>{ if(swallow){ swallow=false; e.preventDefault(); e.stopPropagation(); } },true);
  addEventListener('pointerup',()=>setTimeout(()=>{ swallow=false; },350),true);
  document.addEventListener('visibilitychange',()=>{ last=Date.now(); if(!document.hidden&&idle) wake(0); });
  addEventListener('menyomi:restchange',()=>{last=Date.now();if(idle)wake(0);});
  setInterval(()=>{const timeout=Rest.delay(lsGet('menyomi.idle')),active=document.activeElement;
    const busy=document.getElementById('dlg').open||document.getElementById('onb').classList.contains('on')||(active?.matches('input,textarea')||active?.isContentEditable);
    if(busy){last=Date.now();return;}
    if(timeout&&!idle&&!document.hidden&&Date.now()-last>timeout)sleep();
  },1000); })();
// Traced drawing -> pen samples for our brush (same sample format as simulate(): {x,y,p,v,t}).
// strokes: [[x,y,halfWidth],...] in drawing pixels. Timing: lognormal pieces like the kanji writer,
// a damped spring pen, real hand speeds (about 6 to 9 cm/s on an A4 sheet).
function planDrawing(strokes, R, seed, o={}){
  const r=rng(seed), px=o.pxPerCm||66, base=(o.cmps||7.5)*px;
  const moves=[]; let t=0.4, prev=null;
  const rs=(s,step)=>{ const out=[s[0]]; let acc=0; for(let i=1;i<s.length;i++){ const a=s[i-1], b=s[i], d=Math.hypot(b[0]-a[0],b[1]-a[1]); if(!d) continue;
      let u=step-acc; while(u<=d){ const f=u/d; out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]); u+=step; } acc=(acc+d)%step; }
    const L=s[s.length-1]; if(Math.hypot(L[0]-out[out.length-1][0],L[1]-out[out.length-1][1])>0.3) out.push(L); return out; };
  for(const s0 of strokes){
    let s=rs(s0,1.5); if(s.length<2) s=[s0[0],s0[s0.length-1]];
    // the skeleton stops a half width short of each end: give the brush its landing and its lift (harai)
    const ext=(a,b,len,k)=>{ const dx=a[0]-b[0], dy=a[1]-b[1], l=Math.hypot(dx,dy)||1, n=Math.max(1,Math.round(len/1.5)), q=[];
      for(let i=1;i<=n;i++){ const f=i/n; q.push([a[0]+dx/l*len*f, a[1]+dy/l*len*f, a[2]*(1-f*(1-k))]); } return q; };
    const e=s[s.length-1], eb=s[Math.max(0,s.length-4)], h=s[0], hb=s[Math.min(s.length-1,3)];
    s=[...ext(h,hb,h[2]*0.7,0.55).reverse(), ...s, ...ext(e,eb,e[2]*1.3,0.12)];
    const cum=[0]; for(let i=1;i<s.length;i++) cum.push(cum[i-1]+Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]));
    const L=cum[cum.length-1];
    if(prev){ const d=Math.hypot(s[0][0]-prev[0],s[0][1]-prev[1]); const dur=0.12+d/(base*3.2)+(r()<0.12?0.25+r()*0.35:0); // a look at the model now and then
      moves.push({up:true,a:prev,b:s[0],t0:t,dur}); t+=dur; }
    // cut at corners and every ~2 cm so speed follows the shape
    const cuts=[0]; let last=0; for(let k=4;k<s.length-4;k++){ const a=[s[k][0]-s[k-4][0],s[k][1]-s[k-4][1]], b=[s[k+4][0]-s[k][0],s[k+4][1]-s[k][1]];
      const an=Math.acos(clamp((a[0]*b[0]+a[1]*b[1])/((Math.hypot(...a)*Math.hypot(...b))||1),-1,1)); if((an>0.9&&cum[k]-cum[last]>6)||cum[k]-cum[last]>px*2){ cuts.push(k); last=k; k+=3; } }
    cuts.push(s.length-1);
    const rm=s.reduce((m,q)=>m+q[2],0)/s.length, v=base*(0.85+r()*0.3)*(s0.broad?1.6:1.25-0.35*Math.min(1,rm/5)); // a broad fill brush sweeps fast
    const segs=[]; let st=t; for(let j=0;j<cuts.length-1;j++){ const l=cum[cuts[j+1]]-cum[cuts[j]]; const dur=0.05+l/v; if(j) st=segs[j-1].start+segs[j-1].dur*0.62; segs.push({L:l,start:st,dur}); }
    const end=segs.length?segs[segs.length-1].start+segs[segs.length-1].dur:t+0.05;
    moves.push({up:false,s,cum,L,segs,t0:t,dur:end-t}); t=end+0.03+r()*0.05; prev=s[s.length-1];
  }
  const T=t+0.1, dt=0.001, w0=2*Math.PI*(o.stiff||24), k=w0*w0, c=2*0.85*w0, samples=[], bounds=[];
  let x=moves[0].s[0][0], y=moves[0].s[0][1], vx=0, vy=0, mi=0;
  const at=(m,a)=>{ let j=1; while(j<m.cum.length-1&&m.cum[j]<a) j++; const a0=m.cum[j-1], b0=m.cum[j], f=b0>a0?(a-a0)/(b0-a0):0, p=m.s[j-1], q=m.s[j]; return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,p[2]+(q[2]-p[2])*f]; };
  for(let tt=0,step=0;tt<T;tt+=dt,step++){
    while(mi<moves.length-1&&tt>moves[mi].t0+moves[mi].dur) mi++;
    const m=moves[mi]; let tx,ty,p=0;
    if(tt<m.t0){ tx=x; ty=y; }
    else if(m.up){ const e=lognCDF(clamp((tt-m.t0)/m.dur,0,1)); tx=m.a[0]+(m.b[0]-m.a[0])*e; ty=m.a[1]+(m.b[1]-m.a[1])*e; }
    else { let a=0; for(const sg of m.segs) a+=sg.L*lognCDF((tt-sg.start)/sg.dur); a=Math.min(a,m.L); const q=at(m,a); tx=q[0]; ty=q[1]; p=2*q[2]/R*(o.wk||1); }
    const ax=k*(tx-x)-c*vx, ay=k*(ty-y)-c*vy; vx+=ax*dt; vy+=ay*dt; x+=vx*dt; y+=vy*dt;
    if(step%2===0) samples.push({x:m.up||tt<m.t0?x:tx*0.6+x*0.4,y:m.up||tt<m.t0?y:ty*0.6+y*0.4,p,t:tt,v:Math.hypot(vx,vy)});
  }
  return {samples,dur:T};
}
// idle drawing: once the page has faded, today's ink drawing (Istallri's own) traces itself at a real hand's pace straight on the page,
// under the window shadow. Our brush plays the gesture; the paper shows the drawing's real ink, revealed along the brush path.
// One drawing a day, loaded only when needed; it pauses when the page wakes and carries on at the next fade. Off switch in i.
const DESSINS=['dango','arbre','pecheur','chat','the','samourai','kanpai','otoshi','neko2','shinobi','gohan','ebi','onsen','nemuri','gaikotsu','yokai','oni'];
const DRAW_ON=()=>lsGet('menyomi.dessins')!=='0';
const KEEP_ON=()=>lsGet('menyomi.eveil')!=='0';
(()=>{ let P=null, box=null, loading=false;
  // a shuffled deck per cycle of N days: random order, and no drawing comes back before every other one has been shown.
  // Each deck is chained to the one shown before it (from a fixed start cycle), so the end of one deck never opens the next.
  const deck=c=>{ const a=DESSINS.slice(), r=rng(c*7919+13); for(let k=a.length-1;k>0;k--){ const m=Math.floor(r()*(k+1)); [a[k],a[m]]=[a[m],a[k]]; } return a; };
  const today=()=>{ const n=new Date(), d=Math.floor(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/864e5), N=DESSINS.length, K=Math.floor(N/2), c=Math.floor(d/N);
    let a=deck(Math.min(c,1200));
    for(let cc=1201;cc<=c;cc++){ const tail=a.slice(N-K); a=deck(cc); for(let k=0;k<K;k++) if(tail.includes(a[k])) for(let m=K;m<N;m++) if(!tail.includes(a[m])){ [a[k],a[m]]=[a[m],a[k]]; break; } }
    return a[d%N]; };
  const sheet=()=>{ if(box) return box; box=document.createElement('div'); box.id='idraw'; box.setAttribute('aria-hidden','true'); box.innerHTML='<canvas></canvas>'; document.body.appendChild(box); return box; };
  const fitBox=d=>{ const k=Math.min(Math.min(innerWidth*.9,820)/d.w,Math.min(innerHeight*.8,820)/d.h); box.style.width=Math.round(d.w*k)+'px'; box.style.height=Math.round(d.h*k)+'px'; };
  async function load(id){ const [raw,im]=await Promise.all([fetch('dessins/'+id+'.json').then(r=>{ if(!r.ok) throw 0; return r.json(); }),new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src='dessins/'+id+'.png'; })]);
    const d=Rest.scaleDrawing(raw,innerWidth,innerHeight,devicePixelRatio||1);d.id=id; const W=d.w, H=d.h, mk=()=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; return c; };
    const T=mk(), tx=T.getContext('2d'); tx.drawImage(im,0,0,W,H); const D=tx.getImageData(0,0,W,H), q=D.data; for(let k=0;k<q.length;k+=4){ const a=q[k]; q[k]=27; q[k+1]=23; q[k+2]=20; q[k+3]=a; } tx.putImageData(D,0,0);
    const R=9*d.renderScale, r=rng(d.seed), sim=planDrawing(Rest.fillPasses(d.strokes),R,d.seed,{wk:d.wk,pxPerCm:66*d.renderScale});
    const M=mk(), mx=M.getContext('2d'); mx.lineCap=mx.lineJoin='round';
    const layer=mk(), prev=mk(), tool=new Tool(layer.getContext('2d'),'brush',R,r,{dry:0.2,smooth:0.5});
    const items=[]; let t=sim.dur+0.6;
    (d.wash||[]).forEach((g,gi)=>{ const path=new Path2D(); g.polys.forEach(pl=>{ pl.forEach((p,i)=>i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1])); path.closePath(); }); if(gi) t+=0.5;
      g.rows.forEach(w=>{ const len=Math.hypot(w[2]-w[0],w[3]-w[1]), dur=0.1+len/(1500*d.renderScale); items.push({g,path,w,len,t0:t,dur}); t+=dur+0.05; }); });
    return {d,T,M,mx,mid:mk(),layer,prev,tool,sim,items,end:Math.max(sim.dur,t),R,tt:0,i:0,wi:0,wets:[],spts:[],down:false,lastP:null,done:false}; }
  // the drawing's frame of reference: pen samples from the traced skeleton (planDrawing), mask grows along them, wash rows grow inside their outline
  function step(P,dt,now){ const {d,sim,mx,R}=P; P.tt+=dt; let j=P.i; while(j<sim.samples.length&&sim.samples[j].t<=P.tt) j++;
    for(let k=P.i;k<j;k++){ const q=sim.samples[k];
      if(q.p>0.035){ const w=q.p*R/d.wk*1.25+7*d.renderScale; mx.lineWidth=w; mx.beginPath(); if(P.lastP){ mx.moveTo(P.lastP.x,P.lastP.y); mx.lineTo(q.x,q.y); mx.stroke(); } else { mx.arc(q.x,q.y,w/2,0,7); mx.fill(); } P.lastP=q; P.spts.push([q.x,q.y,now-(P.tt-q.t)*1000]); } else P.lastP=null;
      play(P.tool,sim.samples,k,k+1); if(P.down&&!P.tool.down) wet(P,now); P.down=P.tool.down; }
    P.i=j;
    for(let k=P.wi;k<P.items.length;k++){ const it=P.items[k]; if(P.tt<it.t0) break; const u=Math.min(1,(P.tt-it.t0)/it.dur), f=u>=1?1:lognCDF(u), w=it.w;
      mx.save(); mx.clip(it.path,'evenodd'); mx.lineWidth=it.g.R*2.6; mx.beginPath(); mx.moveTo(w[0],w[1]); mx.lineTo(w[0]+(w[2]-w[0])*f,w[1]+(w[3]-w[1])*f); mx.stroke(); mx.restore(); if(u>=1) P.wi=k+1; }
    if(P.i>=sim.samples.length&&P.tt>=P.end){ P.tool.end(); if(P.down) wet(P,now); P.down=false; P.done=true; } }
  function wet(P,now){ const s=P.spts; P.spts=[]; if(s.length<2) return; const {d,R,layer,prev}=P; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of s){ x0=Math.min(x0,q[0]); y0=Math.min(y0,q[1]); x1=Math.max(x1,q[0]); y1=Math.max(y1,q[1]); }
    const m=R*3; x0=Math.max(0,Math.floor(x0-m)&~1); y0=Math.max(0,Math.floor(y0-m)&~1); x1=Math.min(d.w,Math.ceil(x1+m)); y1=Math.min(d.h,Math.ceil(y1+m)); if(x1<=x0||y1<=y0) return;
    const c=document.createElement('canvas'); c.width=x1-x0; c.height=y1-y0; const x=c.getContext('2d'); x.drawImage(layer,-x0,-y0); x.globalCompositeOperation='destination-out'; x.drawImage(prev,-x0,-y0);
    prev.getContext('2d').drawImage(layer,0,0); const w=Ambience.wetInk(c,{pts:s.map(q=>[q[0]-x0,q[1]-y0,q[2]]),R:R*1.4,css:box.clientWidth||400}); if(w){ w.x+=x0; w.y+=y0; P.wets.push(w); } }
  function show(P,now){ const cv=box.firstChild, ctx=cv.getContext('2d'), {d}=P; if(cv.width!==d.w){ cv.width=d.w; cv.height=d.h; }
    ctx.globalCompositeOperation='source-over'; ctx.clearRect(0,0,d.w,d.h); let live=false; P.wets.forEach(w=>{ if(!w.settled&&w.update(now)) live=true; });
    if(P.wets.length){ ctx.save(); ctx.globalCompositeOperation='multiply'; P.wets.forEach(w=>ctx.drawImage(w.halo,w.x,w.y,w.w,w.h)); ctx.restore(); }
    const t=P.mid.getContext('2d'); t.globalCompositeOperation='source-over'; t.clearRect(0,0,d.w,d.h); t.drawImage(P.M,0,0); t.globalCompositeOperation='source-in'; t.drawImage(P.T,0,0); t.fillStyle='#1b1714'; t.fillRect(0,0,d.w,d.h);
    t.globalCompositeOperation='destination-out'; t.globalAlpha=0.1; t.fillStyle=t.createPattern(grain(),'repeat'); t.fillRect(0,0,d.w,d.h); t.globalAlpha=1;
    ctx.drawImage(P.mid,0,0); return live; }
  let run=0;
  const go=()=>{ if(matchMedia('(prefers-reduced-motion: reduce)').matches){P.mx.fillRect(0,0,P.d.w,P.d.h);P.done=true;show(P,performance.now());rest();return;} const me=++run; let last=null; const f=now=>{ if(me!==run||!P) return; const dt=last==null?0:Math.min(0.1,(now-last)/1000); last=now;
      if(!P.done) step(P,dt,now); const live=show(P,now); if(!P.done||live) requestAnimationFrame(f); else rest(); }; requestAnimationFrame(f); };
  // the phone would lock its screen before the drawing gets a chance: keep it awake while the app is in use, and let it sleep
  // half a minute after today's drawing is finished on the resting screen (or right away when drawings are off),
  // unless the "screen always on" setting asks to keep it lit as long as the app is open
  const screenLock=Rest.wakeLock({request:navigator.wakeLock?()=>navigator.wakeLock.request('screen'):null,
    allowed:()=>KEEP_ON()||DRAW_ON()&&Rest.delay(lsGet('menyomi.idle'))>0,keep:KEEP_ON,hidden:()=>document.hidden});
  const awake=()=>screenLock.awake(),rest=()=>screenLock.rest();
  ['pointerdown','keydown','touchstart'].forEach(t=>addEventListener(t,awake,{capture:true,passive:true}));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)screenLock.release();else awake();});awake();
  addEventListener('change',e=>{if(e.target?.id==='drawcb')awake();});
  addEventListener('menyomi:restchange',awake);
  addEventListener('menyomi:idle',async()=>{ if(!DRAW_ON()||loading) return; const id=today();
    if(!P||P.d.id!==id){ loading=true; try{ P=await load(id); }catch(e){ P=null; } loading=false; if(!P){ rest(); return; } if(!document.documentElement.classList.contains('idle')) return; }
    sheet(); fitBox(P.d); show(P,performance.now()); setTimeout(()=>{ if(!document.documentElement.classList.contains('idle')) return; box.classList.add('on'); go(); },matchMedia('(prefers-reduced-motion: reduce)').matches?0:1800); });
  addEventListener('menyomi:wake',()=>{ run++; awake(); if(box) box.classList.remove('on'); });
  addEventListener('resize',()=>{ if(box&&P) fitBox(P.d); }); })();
