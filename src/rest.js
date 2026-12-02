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
  return {delay,wakeLock,scaleDrawing};
})();
if(typeof module!=='undefined')module.exports=Rest;
