// Rest-screen policy and asynchronous screen-lock ownership, independent of the UI.
const Rest=(()=>{
  const delay=value=>['0','60000','180000'].includes(String(value))?Number(value):60000;
  function wakeLock({request,allowed,hidden,keep=()=>false,setTimer=setTimeout,clearTimer=clearTimeout}){
    let lock=null,pending=null,generation=0,timer=0;
    const release=()=>{generation++;clearTimer(timer);timer=0;pending=null;const old=lock;lock=null;if(old)old.release().catch(()=>{});};
    const awake=()=>{
      clearTimer(timer);timer=0;
      if(!allowed()||hidden()){release();return;}
      if(lock||pending||!request)return;
      const gen=generation;
      const work=Promise.resolve().then(request).then(result=>{
        if(gen!==generation||!allowed()||hidden()){result.release().catch(()=>{});return;}
        lock=result;result.addEventListener('release',()=>{if(lock===result)lock=null;});
      }).catch(()=>{}).finally(()=>{if(pending===work)pending=null;});pending=work;
      return work;
    };
    const rest=()=>{clearTimer(timer);timer=0;if(!keep())timer=setTimer(release,30000);};
    return {awake,rest,release};
  }
  function scaleDrawing(input,width,height,dpr=1){
    const css=Math.min(Math.min(width*.9,820)/input.w,Math.min(height*.8,820)/input.h);
    const scale=Math.min(1,css*Math.min(2,dpr));
    if(scale>=1)return {...input,renderScale:1};
    const point=p=>p.map(n=>n*scale);
    return {...input,w:Math.round(input.w*scale),h:Math.round(input.h*scale),renderScale:scale,
      strokes:input.strokes.map(s=>s.map(point)),
      wash:(input.wash||[]).map(g=>({...g,R:g.R*scale,polys:g.polys.map(p=>p.map(point)),rows:g.rows.map(point)}))};
  }
  // Solid black areas were traced as dense rows of thin strokes (one every few pixels), so the hand filled them one
  // narrow line at a time. Regroup each run of rows into bands drawn by a broad brush that sweeps back and forth:
  // a few wide passes per area. The reveal stays clipped to the real ink, so a pass that overlaps paper shows nothing there.
  function fillPasses(strokes,rows=6){
    const isRow=s=>s.length===2&&s[0][1]===s[1][1]&&s[0][2]===s[1][2]&&s[0][2]>0;
    const out=[];let run=[];
    const flush=()=>{
      if(!run.length)return;
      const ys=[...new Set(run.map(s=>s[0][1]))].sort((a,b)=>a-b);
      const step=ys.length>1?Math.min(...ys.slice(1).map((y,i)=>y-ys[i])):run[0][0][2]*1.4;
      const band=Math.max(step*rows,run[0][0][2]*2),y0=ys[0],hw=band*0.5*0.85,bands=new Map();
      for(const s of run){const k=Math.floor((s[0][1]-y0)/band),a=Math.min(s[0][0],s[1][0])-s[0][2],b=Math.max(s[0][0],s[1][0])+s[0][2];
        if(!bands.has(k))bands.set(k,[]);bands.get(k).push([a,b]);}
      let path=null,prevSpan=null,flip=false;
      [...bands.keys()].sort((a,b)=>a-b).forEach(k=>{
        const spans=bands.get(k).sort((p,q)=>p[0]-q[0]).reduce((m,c)=>{const l=m[m.length-1];if(l&&c[0]<=l[1]+band)l[1]=Math.max(l[1],c[1]);else m.push(c.slice());return m;},[]);
        const y=y0+(k+0.5)*band-step*0.5;
        spans.forEach(([a,b])=>{
          const lo=Math.min(a+hw*0.6,(a+b)/2),hi=Math.max(b-hw*0.6,(a+b)/2),pts=flip?[[hi,y,hw],[lo,y,hw]]:[[lo,y,hw],[hi,y,hw]];
          const joins=spans.length===1&&path&&prevSpan&&a<prevSpan[1]&&b>prevSpan[0];
          if(joins)path.push(...pts);else{path=pts;path.broad=true;out.push(path);}
          flip=!flip;
        });
        prevSpan=spans.length===1?spans[0]:null;if(spans.length!==1)path=null;
      });
      run=[];
    };
    for(const s of strokes){if(isRow(s)&&(!run.length||s[0][1]>=run[run.length-1][0][1]))run.push(s);else{flush();if(isRow(s))run.push(s);else out.push(s);}}
    flush();return out;
  }
  return {delay,wakeLock,scaleDrawing,fillPasses};
})();
if(typeof module!=='undefined')module.exports=Rest;
