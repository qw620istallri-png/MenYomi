// Pure FSRS scheduling and the local 4 AM study-day boundary.
const Scheduler=(()=>{
  const MIN=60e3,DAY=864e5,DAY0=4;
  const dayKey=t=>{const d=new Date(t);if(d.getHours()<DAY0)d.setDate(d.getDate()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  const dayStart=(n,now=Date.now())=>{const d=new Date(now);if(d.getHours()<DAY0)d.setDate(d.getDate()-1);d.setHours(DAY0,0,0,0);d.setDate(d.getDate()+n);return d.getTime();};
  const dueIn=(ivl,now=Date.now())=>dayStart(Math.max(1,Math.round(ivl)),now);
// FSRS-4.5 (default weights): each card keeps a stability s (days until recall falls to 90 %) and a difficulty d.
// Short learning steps stay for new and forgotten cards; cards from the old SM-2 start from their interval and ease.
const FW=[0.4872,1.4003,3.7145,13.8206,5.1618,1.2298,0.8975,0.031,1.6474,0.1367,1.0461,2.1072,0.0793,0.3246,1.587,0.2272,2.8755];
const fR=(t,st)=>Math.pow(1+19/81*t/st,-0.5), fD0=G=>Math.min(10,Math.max(1,FW[4]-(G-3)*FW[5]));
const fNextD=(d,G)=>Math.min(10,Math.max(1,FW[7]*fD0(3)+(1-FW[7])*(d-FW[6]*(G-3))));
const fRecall=(d,st,r,G)=>st*(Math.exp(FW[8])*(11-d)*Math.pow(st,-FW[9])*(Math.exp(FW[10]*(1-r))-1)*(G===2?FW[15]:1)*(G===4?FW[16]:1)+1);
const fForget=(d,st,r)=>Math.min(st,FW[11]*Math.pow(d,-FW[12])*(Math.pow(st+1,FW[13])-1)*Math.exp(FW[14]*(1-r)));
const fState=c=>c.s>0&&c.d>0? {s:c.s,d:c.d} : {s:Math.max(.5,c.ivl||1),d:Math.min(10,Math.max(1,5-((c.ease||2.5)-2.5)*4))};
function schedule(c,g,now=Date.now()){ c=c?{...c}:{ivl:0,ease:2.5,reps:0,lapses:0,due:0}; const G=g+1;
  if(c.reps===0){ // learning (new, or just forgotten): minutes-long steps, then a first interval in days
    if(!c.lapses){ c.s=FW[G-1]; c.d=fD0(G); } else if(!(c.s>0&&c.d>0)) Object.assign(c,fState(c));
    if(g===0) c.due=now+(c.lapses?10:1)*MIN; else if(g===1) c.due=now+6*MIN;
    else { c.reps=1; c.ivl=g===2? Math.max(1,c.lapses?Math.round(c.s):1) : Math.max(2,Math.round(c.s*(c.lapses?FW[16]:1))); c.due=dueIn(c.ivl,now); } }
  else { const st=fState(c), t=Math.max(0,(now-(c.lr||c.due-(c.ivl||0)*DAY))/DAY), r=fR(t,st.s);
    if(g===0){ c.s=Math.max(.1,fForget(st.d,st.s,r)); c.lapses++; c.reps=0; c.ivl=1; c.due=now+10*MIN; }
    else { c.s=fRecall(st.d,st.s,r,G); c.ivl=Math.min(36500,Math.max(1,Math.round(c.s))); c.reps++; c.due=dueIn(c.ivl,now); }
    c.d=fNextD(st.d,G); }
  c.ease=Math.round(Math.min(3.5,Math.max(1.3,2.5+(5-c.d)/4))*100)/100; // kept for older app versions that sync the same save
  c.lr=now; c.at=now; return c; }
  // Photo-assisted recognition cannot grant a long interval on its own.
  // Keep the last unaided memory state until a regular question confirms it.
  function review(c,g,guided=false,now=Date.now(),factor=1){
    const next=schedule(c,g,now);
    delete next.confirm;
    if(guided&&g>=2&&c?.reps>0&&next.ivl>7){
      return {...c,confirm:true,at:now,due:dueIn(7,now)};
    }
    if(!guided&&c?.reps&&g>=2&&next.ivl>=7&&factor!==1&&factor>=.9&&factor<=1.1){
      next.ivl=Math.min(36500,Math.round(next.ivl*factor));
      next.due=dueIn(next.ivl,now);
    }
    return next;
  }
  return {review,schedule,dayKey,dayStart,dueIn};
})();
if(typeof module!=='undefined')module.exports=Scheduler;
