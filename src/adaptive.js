// Pure review decisions. The bounded trace travels with the card, including on undo.
// Tuple: time, exercise, exact first try, hint bits, confused word, medium, hand,
// predicted recall in thousandths (-1 if unavailable), elapsed hours.
const Adaptive=(()=>{
  const DAY=86400000;
  const free=e=>['r','p'].includes(e[1])&&!e[3];
  function event(c,a,at){
    const elapsed=c?.lr?Math.max(0,at-c.lr):0;
    const prediction=c?.reps&&c.s&&elapsed&&!c.confirm?
      Math.round(1000/Math.sqrt(1+19/81*elapsed/DAY/c.s)):-1;
    return [at,a.mode,+a.ok,a.hints||0,a.wrong||'',a.media??-1,a.hand||'',prediction,Math.floor(elapsed/3600000)];
  }
  function record(c,previous,a){
    c.trace=[...(previous?.trace||[]),event(previous,a,c.at)].slice(-8);
  }
  function pairs(cards,key,now=Date.now()){
    const scores=new Map();
    const rows=['r','p','k','m','h'].flatMap(k=>cards[k+':'+key]?.trace||[]).sort((a,b)=>a[0]-b[0]);
    for(const [at,,ok,hints,x] of rows){
      if(x&&!ok)scores.set(x,(scores.get(x)||0)+Math.pow(.5,Math.max(0,now-at)/(30*DAY)));
      if(ok&&!hints)for(const [w,n] of scores)scores.set(w,n*.65);
    }
    return scores;
  }
  const weak=c=>(c?.trace||[]).slice(-3).reduce((n,e)=>n+(!e[2]?2:e[3]?1:0),0);
  // Same due window only. Very overdue cards retain their place.
  function priority(ids,cards,now){
    const bucket=id=>Math.floor((now-cards[id].due)/DAY);
    return ids.slice().sort((a,b)=>bucket(b)-bucket(a)||weak(cards[b])-weak(cards[a])||cards[a].due-cards[b].due);
  }
  function variant(c,normal,alternatives){
    if(!c?.trace?.length||c.confirm)return normal;
    const recent=c.trace.slice(-5), last=recent.at(-1);
    // Revisit a failed format after one different turn, without getting stuck in it.
    const missed=recent.slice(0,-1).reverse().find(e=>!e[2]&&alternatives.includes(e[1])&&
      !recent.some(l=>l[0]>e[0]&&l[1]===e[1]&&l[2]));
    if(missed&&missed[1]!==last[1])return missed[1];
    if(last[1]===normal&&!last[2])return alternatives.find(x=>x!==normal)||normal;
    return normal;
  }
  function medium(c,count,r){
    const history=(c?.trace||[]).filter(e=>e[5]>=0);
    if(!history.length)return Math.floor(r()*count);
    const last=history.at(-1)[5];
    let best=-Infinity,choice=0;
    for(let i=0;i<count;i++){
      const rows=history.filter(e=>e[5]===i);
      const score=r()+(!rows.length ? .45 : rows.at(-1)[2] ? -.3 : .85)-(last===i?2:0);
      if(score>best){best=score;choice=i;}
    }
    return choice;
  }
  // Estimate a small multiplicative correction to stability, tested on later
  // observations before use. Never modify FSRS memory, learning or lapse steps.
  const prob=(p,f)=>p/Math.sqrt(p*p+(1-p*p)/f);
  function calibrate(rows){
    const valid=rows.filter(e=>free(e)&&e[7]>0&&e[8]>=24).sort((a,b)=>a[0]-b[0]);
    const n=valid.length;
    const result={n,factor:1,expected:0,observed:0};
    if(!n)return result;
    result.expected=valid.reduce((s,e)=>s+e[7]/1000,0)/n;
    result.observed=valid.reduce((s,e)=>s+e[2],0)/n;
    if(n<160||new Set(valid.map(e=>Math.floor(e[0]/DAY))).size<20)return result;
    const cut=Math.floor(n*.75),train=valid.slice(0,cut),test=valid.slice(cut);
    const loss=(set,f)=>set.reduce((s,e)=>s+(prob(e[7]/1000,f)-e[2])**2,0)/set.length;
    const fit=[1,.95,1.05,.9,1.1].sort((a,b)=>loss(train,a)-loss(train,b))[0];
    if(loss(test,fit)+.0002<loss(test,1))result.factor=fit;
    return result;
  }
  function summary(cards){
    const rows=Object.values(cards).flatMap(c=>c.trace||[]);
    const stats=a=>[a.filter(e=>e[2]).length,a.length];
    const recall=rows.filter(free), spaced=recall.filter(e=>e[8]>=24);
    const varied=Object.entries(cards).filter(([id,c])=>id.startsWith('r:')&&
      new Set((c.trace||[]).filter(e=>free(e)&&e[2]&&e[5]>=0).map(e=>e[5])).size>=2).length;
    return {total:rows.length,varied,assisted:stats(rows.filter(e=>e[3])),recall:stats(recall),
      bands:[stats(spaced.filter(e=>e[8]<168)),stats(spaced.filter(e=>e[8]>=168&&e[8]<720)),stats(spaced.filter(e=>e[8]>=720))],
      fits:['r','p'].map(k=>calibrate(rows.filter(e=>e[1]===k)))};
  }
  return {record,event,pairs,priority,medium,variant,weak,summary,calibrate};
})();
if(typeof module!=='undefined')module.exports=Adaptive;
