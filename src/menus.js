// ---------- menu generator
const TYPES=DATA.types, REGIONS=DATA.regions;
const NUM='〇一二三四五六七八九';
function priceText(p, style){ if(p==='時価') return '時価';
  if(style==='digits') return [...String(p)].map(d=>NUM[d]).join('')+'円';
  if(style==='trad'){ const th=Math.floor(p/1000), h=Math.floor(p%1000/100), t=Math.floor(p%100/10); let s=''; if(th) s+=(th>1?NUM[th]:'')+'千'; if(h) s+=(h>1?NUM[h]:'')+'百'; if(t) s+=(t>1?NUM[t]:'')+'十'; return s+'円'; }
  return p+'円'; }
// one price range per dish (menudata PRICES, 'type:dish' first), the section's range only as a fallback
const PRICES=DATA.prices||{}; const priceOf=(r,tk,w,ab)=>{ const [a,b]=PRICES[tk+':'+w]||PRICES[w]||ab; return roundPrice(r,a,b); };
function roundPrice(r,a,b){ const v=a+(b-a)*Math.pow(r(),1.3); const st=v<400?10:50; const cut=r()<0.3; return Math.max(st,Math.round(v/st)*st - (cut&&v>=300?20:0)); }
function shopName(r,t){ const pat=pick(r,t.names), n=pick(r,t.names_n||DATA.names); const jp=pat.replace('{n}',n[0]).replace(' ','　');
  const rd=pat.split(/(\{n\})/).map(x=>x==='{n}'?n[1]:x.trim()?(DATA.namepat[x.trim()]||x.trim()):'').join('');
  const parts=pat.split(/(\{n\})/).map(x=>x==='{n}'?[n[0],n[1]]:x.trim()?[x.trim(),DATA.namepat[x.trim()]||'']:null).filter(Boolean);
  return {jp:pat.replace('{n}',n[0]).replace(' ',''), rd, parts}; }
const LAYOUTS={
  tanzaku:{wall:'wall',label:'bandes de papier',en:'paper strips'}, wood:{wall:'darkwood',label:'plaques de bois',en:'wooden plaques'}, sheet:{wall:'wall',label:'grande feuille',en:'large sheet'},
  poster:{wall:'wall',label:'affiches',en:'posters'}, slate:{wall:'board',label:'ardoise',en:'slate'}, card:{wall:'wood',label:'carte',en:'menu card'}, receipt:{wall:'wood',label:'ticket de caisse',en:'till receipt'} };
let MENU=null, mmode='meaning', lastQ='meaning', QCLUE=(()=>{ try{ return localStorage.getItem('menyomi.qclue')||'auto'; }catch(e){ return 'auto'; } })(), lastTarget=-1, streak=0, target=null, score={ok:0,n:0}, menuGen=0, qmiss=false;
let qpool='known'; try{ const v=localStorage.getItem('menyomi.qpool'); if(v==='all'||v==='known') qpool=v; }catch(e){}
const knownWord=w=>['r:','m:','k:','p:'].some(p=>S.cards[p+w]&&S.cards[p+w].reps>0);
const knownKanji=c=>(S.cards['w:'+c]&&S.cards['w:'+c].reps>0)||WORDS.some(w=>w[0].includes(c)&&knownWord(w[0]));
const queued=id=>(S.queue||[]).includes(id)||!!S.cards[id];
// "+ réviser": put a word or kanji at the front of the next session, outside the daily quota
function addReview(id,btn){ S.queue=[...(S.queue||[]).filter(x=>!S.cards[x]&&x!==id),id]; store.set(SKEY,S); if(btn){ btn.disabled=true; btn.textContent=tr('Ajouté ✓','Added ✓'); } }
const reviewBtn=id=>queued(id)||!CARDS.includes(id)?'':`<button class="btn" type="button" data-addrev="${esc(id)}">+ ${tr('réviser','review')}</button>`;
document.addEventListener('click',e=>{ const b=e.target.closest('[data-addrev]'); if(!b) return; e.stopPropagation(); addReview(b.dataset.addrev,b); },true);
let LF='all'; const lfBar=()=>`<div class="qmode lf" role="group" aria-label="${tr('Filtre','Filter')}">${[['all',tr('Tous','All')],['kn',tr('Appris','Learned')],['new',tr('À apprendre','To learn')]].map(([k,l])=>`<button data-lf="${k}" aria-pressed="${LF===k}">${l}</button>`).join('')}</div>`;
document.addEventListener('click',e=>{ const b=e.target.closest('[data-lf]'); if(!b) return; LF=b.dataset.lf; renderKList(); renderVocab(); });
// a challenge answer counts for the matching card: clue in meaning → m:, clue in reading → r:
function menuReview(w,ok){ const pref=mmode==='reading'?'r:':'m:'; let id=pref+w; if(!(S.cards[id]&&S.cards[id].reps>0)) id=firstId(w); const c=S.cards[id]; if(!c||!(c.reps>0)) return '';
  if(!ok){ S.cards[id]=schedule(c,0); store.set(SKEY,S); return tr(`${w} revient dans tes révisions`,`${w} goes back to your reviews`); }
  if(c.due<=Date.now()){ S.cards[id]=schedule(c,2); if(!S.todayIds.includes(id)){ S.todayIds.push(id); logDay(true,id); } store.set(SKEY,S); return tr(`${w} : révision comptée`,`${w}: counted as a review`); }
  return ''; }
function fillSelects(){
  const mt=document.getElementById('mtype'); mt.innerHTML=`<option value="">${tr('Au hasard','Random')}</option>`+Object.entries(TYPES).map(([k,t])=>`<option value="${k}">${t.jp} · ${esc(t.fr)}</option>`).join('');
  const mr=document.getElementById('mreg'); mr.innerHTML=`<option value="">${tr('Tout le Japon','All Japan')}</option>`+Object.entries(REGIONS).map(([k,t])=>`<option value="${k}">${t.jp} · ${esc(t.fr)}</option>`).join('');
}
// a dish is sometimes written another way on the wall (old kanji, other okurigana), as on real menus
const VARIANTS=DATA.variants||{};
function spelling(r,w){ for(const [v,p] of VARIANTS[w]||[]){ if(WMAP[v]&&r()<p) return v; } return w; }
function genMenu(){
  const r=rng(newSeed()); const want=mmode!=='explore'&&qpool==='known';
  const F=new Set(window.MENU_FOCUS||[]); window.MENU_FOCUS=null; // words of the day, from the done screen
  const kc=k=>TYPES[k].sections.reduce((a,s)=>a+s[1].filter(knownWord).length+s[1].filter(w=>F.has(w)).length*4,0);
  let tk=document.getElementById('mtype').value; if(!tk){ const ks=Object.keys(TYPES); if(want&&ks.some(k=>kc(k))){ const ws=ks.map(k=>1+kc(k)*3); let x=r()*ws.reduce((a,b)=>a+b,0); tk=ks.find((k,i)=>(x-=ws[i])<0)||ks[0]; } else tk=pick(r,ks); } const t=TYPES[tk];
  const pref=list=>{ if(!want) return shuffle(r,list); const sh=shuffle(r,list); const f=sh.filter(w=>F.has(w)), a=sh.filter(w=>knownWord(w)&&!F.has(w)), b=sh.filter(w=>!knownWord(w)&&!F.has(w)); return [...f,...a,...b]; };
  const rk0=document.getElementById('mreg').value||(r()<0.55?pick(r,Object.keys(REGIONS)):''), rk=['cafe','patisserie','bakery'].includes(tk)?'':rk0; const reg=rk?REGIONS[rk]:null;
  if(t.layouts[0]==='receipt'){ const items=genKonbini(r,tk,t,want,F), shop=shopName(r,t);
    MENU={tk,t,rk:'',reg:null,layout:'receipt',vertical:false,tool:'print',writer:makeWriter(r,'hurry','marker'),pstyle:'arabic',sections:[{h:'',items}],items,shop,branch:pick(r,t.branches),seed:r()*1e9|0,tax:false}; MENU.focus=F; MENU.id=shopIdentity(MENU);
    renderMenu(); newQuest(); return; }
  const layout=pick(r,t.layouts); const vertical=['tanzaku','wood','sheet'].includes(layout);
  const tool = layout==='slate'?'chalk' : layout==='poster'?pick(r,['chisel','chisel','marker']) : layout==='card'?'pen' : pick(r,['brush','brush','brush','chisel']);
  const writer=makeWriter(r,pick(r,['kaisho','hurry','hurry','gyosho','gyosho']),tool);
  const pstyle = vertical? pick(r,['digits','digits','trad']) : 'arabic';
  const sections=[]; const maxItems = layout==='card'||layout==='slate'? 9 : vertical? 14 : 12; let count=0;
  if(reg){ const its=pref(reg.items).slice(0,vertical?4:3); sections.push({h:pick(r,['名物',reg.jp+'名物','当店自慢']),items:its.map(w=>({w:spelling(r,w),price:w==='蟹'&&r()<0.5?'時価':priceOf(r,tk,w,[480,1680])})),accent:true}); count+=its.length; }
  for(const [h,list,[a,b]] of t.sections){ if(count>=maxItems) break; const n=Math.min(list.length, Math.max(2,Math.round((maxItems-count)/ (t.sections.length>2?2.2:1.4))));
    const its=pref(list).slice(0,n).filter(w=>WMAP[w]); sections.push({h, items:its.map(w=>({w:spelling(r,w), price: (tk==='sushi'&&['中とろ','大とろ','雲丹','鮑'].includes(w)&&r()<0.35)?'時価':priceOf(r,tk,w,[a,b])}))}); count+=its.length; }
  MENU={tk,t,rk,reg,layout,vertical,tool,writer,pstyle,sections,shop:shopName(r,t),seed:r()*1e9|0, tax:r()<0.6}; MENU.focus=F; MENU.id=shopIdentity(MENU); MENU.ticket=!TICKET_SKIP.includes(tk)&&r()<.14;
  renderMenu(); newQuest();
}
async function renderMenu(){
  const gen=++menuGen; const m=MENU, b=document.getElementById('board'); const L=LAYOUTS[m.layout];
  b.className='board'+(m.vertical?'':' h')+(m.layout==='slate'?' slate':'')+(m.layout==='card'?' card':'')+(m.layout==='receipt'?' rc':''); const ID=m.id; b.style.setProperty('--tape',ID.tape);
  b.style.backgroundImage=`url(${surfaceURL(L.wall)})`; b.style.backgroundSize='256px 256px';
  b.innerHTML=`<div class="sign"><button id="signbtn" aria-label="${tr('Enseigne','Shop sign')}"><canvas id="signc"></canvas></button></div><div class="items" id="mitems"></div><div class="scene" id="mscene"><div class="notes"></div><div class="talk"></div></div><button class="mtext" id="mtextbtn" type="button" aria-haspopup="dialog" title="${tr('Version texte du menu','Text version of the menu')}"><span class="j" lang="ja" aria-hidden="true">文</span>${tr('Texte','Text')}</button><p class="caption"><span>${esc(m.t.jp)} ${esc(m.t.fr)}${m.reg?' · '+esc(m.reg.jp)+' '+esc(m.reg.fr):''} · ${esc(tr(L.label,L.en))}</span></p><div class="pop" id="minfo" hidden></div>`;
  const vw=b.clientWidth-40; const r=rng(m.seed);
  // sign: noren for brush shops, painted board for the others
  const signW=makeWriter(r,'kaisho', m.layout==='slate'?'chalk':'brush',{weight:1.25});
  textCanvas(b.querySelector('#signc'), m.shop.jp, {seed:m.seed+1, writer:signW, size:clamp(vw/ ([...m.shop.jp].length+1.5),34,64), surface: m.layout==='slate'?'board':ID.noren, color: m.layout==='slate'?'#ffe27a':'#f5f1e8', pad:0.4});
  b.querySelector('#signbtn').onclick=e=>showSign(e.currentTarget); b.querySelector('#mtextbtn').onclick=openMenuText;
  if(ID.logo&&m.layout!=='receipt'){ const lc=document.createElement('canvas'); lc.className='logo'; lc.setAttribute('aria-hidden','true'); b.querySelector('.sign').prepend(lc); const dark=['darkwood','board'].includes(L.wall);
    const lw=makeWriter(rng(m.seed+93),'kaisho',m.tool==='chalk'||dark?'chalk':'marker',{weight:.8}), ls=clamp(vw/9,46,72);
    textCanvas(lc,DCH[ID.logo],{seed:m.seed+94,writer:lw,size:ls,surface:'washi',transparent:true,color:dark?pick(r,ACC_CHALK):ID.acc,pad:0.3,after:(x,W,H)=>{ x.save(); x.lineWidth=ls*DPR*.07; x.beginPath(); x.arc(W/2,H/2,Math.min(W,H)/2-ls*DPR*.06,0,7); x.stroke(); x.restore(); }}); }
  const box=b.querySelector('#mitems'); const items=[]; MENU.flat=[]; const DD=menuDoodles(m);
  const ink = m.tool==='chalk'?null: m.tool==='pen'?'#1d2a6b':null;
  const tasks=[];
  let vsize=clamp(vw/18,34,62);
  if(m.vertical){ const inner=vw-(m.layout==='sheet'?36:0); const ns=m.sections.length, ni=m.sections.reduce((a,q)=>a+q.items.length,0), n=ns+ni;
    const total=q=>q*(1.8*ns+1.56*ni)+12*(n-1);
    if(total(vsize)>inner){ const fitS=(inner-12*(n-1))/(1.8*ns+1.56*ni);
      if(fitS>=vsize*0.72 && fitS>=30) vsize=fitS;
      else { const avg=(1.8*ns+1.56*ni)/n, per=q=>Math.floor((inner+12)/(avg*q*1.03+12));
        // narrow screens: go down to five strips per row when the text stays big enough for the strokes to read
        if(inner<640 && per(vsize)<5){ const q5=(inner-12*4)/(5*avg*1.03); if(q5>=Math.max(27,vsize*0.8)) vsize=Math.min(vsize,q5); }
        const k=per(vsize), rows=Math.ceil(n/k), cols=Math.ceil(n/rows); box.style.maxWidth=Math.ceil(cols*(avg*vsize*1.03+12)+(m.layout==='sheet'?36:0))+'px'; box.style.marginInline='auto'; } } }
  const VL=[]; // vertical strips in page order, so the prices can be lined up row by row once the wrapping is known
  if(m.layout==='receipt') receiptMenu(b,box,m,vw,tasks);
  (m.layout==='receipt'?[]:m.sections).forEach((sec,si)=>{
    let host=box;
    if(!m.vertical && (m.layout==='poster'||(m.layout==='card'&&si===0))){ const pc=m.layout==='card'?'cream':pick(r,['yellow','white','pink','white']); const pdiv=document.createElement('div'); pdiv.className='poster'; pdiv.style.backgroundImage=`url(${surfaceURL(pc)})`; pdiv.style.transform=`rotate(${(r()-.5)*2}deg)`; pdiv.innerHTML='<div class="rows"></div>'; box.appendChild(pdiv); host=pdiv.querySelector('.rows'); }
    else if(!m.vertical && m.layout==='card'){ host=box.querySelector('.rows'); }
    if(m.vertical && m.layout==='sheet' && si===0){ b.querySelector('#mitems').style.backgroundImage=`url(${surfaceURL('washi')})`; b.querySelector('#mitems').style.padding='16px'; b.querySelector('#mitems').style.boxShadow='3px 4px 12px rgba(0,0,0,.35)'; b.querySelector('#mitems').style.gap='0'; }
    // header
    const hb=document.createElement('button'); hb.className='itm'; hb.setAttribute('aria-label',tr('Rubrique','Section')); const hc=document.createElement('canvas'); hb.appendChild(hc); host.appendChild(hb);
    const hcolor = m.tool==='chalk'? (si%2&&ID.dcol?ID.dcol:ID.acc) : ID.acc;
    const size = m.vertical? vsize : clamp(vw/20,30,50);
    const hw=Object.assign({},m.writer,{weight:m.writer.weight*1.1});
    if(m.vertical){ const surf = m.layout==='wood'?'wood':m.layout==='sheet'?null: pick(r,['red','yellow']); const hcol = surf==='red'?'#f6f1e6':hcolor; if(surf==='wood') Ambience.wood(hb,m.seed+si*101);
      VL.push({w:layoutText(sec.h+(DD.head[si]||''),{size:size*1.1,vertical:true,pad:0.32,writer:hw,r:rng(1)}).W/DPR});
      tasks.push(()=>textCanvas(hc,sec.h+(DD.head[si]||''),{seed:m.seed+si*101,writer:hw,size:size*1.1,vertical:true,dcolor:ID.dcol,surface:surf||'washi',transparent:!surf||surf==='wood',color:hcol,pad:0.32,minH:size*3.2})); }
    else tasks.push(()=>textCanvas(hc,sec.h+(DD.head[si]||''),{seed:m.seed+si*101,writer:hw,size:size*1.15,surface:'washi',transparent:true,color:hcolor,pad:0.22,align:'start',minW:Math.min(560,vw-60),dcolor:ID.dcol,after:(lx,W,H)=>{ if(ID.rule==='none') return; lx.save(); lx.lineWidth=3*DPR; lx.lineCap='round'; const y=H-size*DPR*0.15, x0=size*DPR*0.3;
      if(ID.rule==='double'){ lx.lineWidth=2*DPR; [0,5].forEach(dy=>{ lx.beginPath(); lx.moveTo(x0,y-dy*DPR); lx.lineTo(W*0.6,y-dy*DPR-1); lx.stroke(); }); }
      else if(ID.rule==='dots'){ for(let x=x0;x<W*0.6;x+=size*DPR*0.22){ lx.beginPath(); lx.arc(x,y,2*DPR,0,7); lx.fill(); } }
      else { lx.beginPath(); lx.moveTo(x0,y); lx.quadraticCurveTo(W*0.3,H-size*DPR*0.05,W*0.55,H-size*DPR*0.18); lx.stroke(); } lx.restore();}}));
    hb.onclick=()=>clickItem({w:sec.h,isHeader:true},hb);
    sec.items.forEach((it,ii)=>{ const btn=document.createElement('button'); btn.className='itm'; btn.setAttribute('aria-label',tr('Plat','Dish')); const cv=document.createElement('canvas'); btn.appendChild(cv); host.appendChild(btn);
      const idx=MENU.flat.length; MENU.flat.push({...it, sec:sec.h, btn}); btn.onclick=()=>clickItem(MENU.flat[idx],btn);
      const pt=priceText(it.price, m.pstyle); const seed=m.seed+si*101+ii*7+3; const dk=si+':'+ii, txt=(DD.pre[dk]||'')+it.w+(DD.suf[dk]||'');
      if(m.vertical){
        const surf = m.layout==='wood'?'wood': m.layout==='sheet'? null : pick(r,['washi','kinari','white','washi']);
        if(surf==='wood') Ambience.wood(btn,seed); const ptxt = pt;
        const lay=layoutText(txt,{size,vertical:true,pad:0.28,writer:m.writer,r:rng(1)}), vl={w:lay.W/DPR,nat:lay.H/DPR+size*([...ptxt].length*0.612+0.24),h:0}; VL.push(vl);
        tasks.push(()=>{ const pn=[...ptxt].length; textCanvas(cv,txt,{seed,writer:m.writer,size,vertical:true,dcolor:ID.dcol,surface:surf||'washi',transparent:!surf||surf==='wood',pad:0.28,valign:'start',color:ink,minH:vl.h||vl.nat,
          after:(lx,W,H,Lay,rr)=>{ const ps=size*0.6*DPR; const its=[]; let y=H - pn*ps*1.02 - size*0.3*DPR; [...ptxt].forEach(c=>{ its.push({ch:c,cx:W/2,cy:y+ps/2,size:ps*0.95}); y+=ps*1.02; });
            const sim=simulate(its,m.writer,rng(seed+5)); const tl=new Tool(lx,m.writer.tool,ps*0.09*m.writer.weight,rng(seed+6)); play(tl,sim.samples,0,sim.samples.length); }}); }); }
      else { const W0=Math.min(560,vw-60); const u=c=>/[0-9]/.test(c)?.6:SMALLKANA.includes(c)?.62:isKana(c)?.86:1, isz=Math.min(size,W0/(1.7+[...txt].reduce((a,c)=>a+u(c),0)+0.8*[...String(pt)].reduce((a,c)=>a+(/[0-9]/.test(c)?.6:1),0)));
        tasks.push(()=>textCanvas(cv,txt,{seed,writer:m.writer,size:isz,surface:m.layout==='slate'?'board':'washi',transparent:true,pad:0.18,dcolor:ID.dcol,align:'start',minW:W0,color:ink,
          after:(lx,W,H,Lay)=>{ const ps=isz*0.8*DPR; const s2=String(pt); const chs=[...s2]; const its=[]; let x=W-isz*0.25*DPR; const adv=c=>/[0-9]/.test(c)?0.6:1;
            for(let i=chs.length-1;i>=0;i--){ const a=adv(chs[i])*ps; x-=a; its.unshift({ch:chs[i],cx:x+a/2,cy:H/2,size:ps*(/[0-9]/.test(chs[i])?0.8:0.9)}); }
            const sim=simulate(its,m.writer,rng(seed+5)); const tl=new Tool(lx,m.writer.tool,ps*0.09*m.writer.weight,rng(seed+6)); play(tl,sim.samples,0,sim.samples.length);
            const endText=Lay.items.length? Lay.items[Lay.items.length-1].cx+isz*DPR*0.6 : isz*DPR; lx.save(); lx.setLineDash([2*DPR,7*DPR]); lx.lineWidth=2*DPR; lx.lineCap='round'; lx.beginPath(); lx.moveTo(endText,H*0.62); lx.lineTo(x-isz*DPR*0.3,H*0.62); lx.stroke(); lx.restore(); }})); }
    });
  });
  if(m.vertical && VL.length){ // group the strips the way the row wraps, then every dish of a row ends at the same height with its price;
    // one much longer dish keeps its own length instead of pushing every price of the row down
    const cs=getComputedStyle(box), cw=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight), rows=[[]]; let used=0;
    VL.forEach(v=>{ const add=(rows[rows.length-1].length?12:0)+v.w; if(used+add>cw+0.5 && rows[rows.length-1].length){ rows.push([v]); used=v.w; } else { rows[rows.length-1].push(v); used+=add; } });
    rows.forEach(row=>{ const it=row.filter(v=>v.nat).sort((a,c)=>a.nat-c.nat); if(!it.length) return; const med=it[Math.floor((it.length-1)/2)].nat, keep=it.filter(v=>it.length<3||v.nat<=med*1.4), t=keep[keep.length-1].nat;
      it.forEach(v=>v.h=Math.max(v.nat,t)); }); }
  if(DD.corner){ const hosts=box.querySelectorAll('.rows'), host=hosts.length?hosts[hosts.length-1]:box, dc=document.createElement('canvas'); dc.className='doodle'+(host===box?' free':''); dc.setAttribute('aria-hidden','true'); host.appendChild(dc);
    const dw=Object.assign({},m.writer,{weight:m.writer.weight*(m.tool==='brush'?0.6:0.85)}), dcol=ID.dcol||(m.tool==='chalk'?pick(r,['#ffd84d','#ff9ccf','#9fe3ff','#f4efe2']):ink);
    tasks.push(()=>textCanvas(dc,DCH[DD.corner],{seed:m.seed+4343,writer:dw,size:clamp(vw/8,64,104),surface:'washi',transparent:true,color:dcol,pad:0.08})); }
  if(DD.wall.length && b.clientWidth>=900){ const sw=(b.querySelector('#signc')||b.querySelector('.rcpt')).getBoundingClientRect().width, side=(b.clientWidth-sw)/2, wr=rng(m.seed+4444);
    const spots=[...(side>=180&&!ID.logo?[{left:'3%',top:'16px'},{right:'3%',top:'16px'}]:[]),...(m.vertical?[]:[{left:'4%',top:'34%'},{right:'4%',top:'34%'},{left:'5%',top:'55%'},{right:'5%',top:'55%'}])];
    const sp=shuffle(wr,spots), dark=['darkwood','board'].includes(L.wall);
    DD.wall.forEach((id,i)=>{ if(!sp[i]) return; const c=document.createElement('canvas'); c.className='wdoodle'; c.setAttribute('aria-hidden','true'); Object.assign(c.style,sp[i]); c.style.transform=`rotate(${((wr()-.5)*14).toFixed(1)}deg)`; b.appendChild(c);
      const tool=dark?'chalk':m.tool==='chalk'?'marker':m.tool, w=makeWriter(wr,'hurry',tool,{weight:tool==='brush'?0.6:0.85});
      tasks.push(()=>textCanvas(c,DCH[id],{seed:m.seed+4500+i*17,writer:w,size:clamp(b.clientWidth/8,120,180),surface:'washi',transparent:true,color:dark?'#efe6d2':ID.dcol||(tool==='pen'?'#1d2a6b':ID.acc),pad:0.06})); }); }
  if(!m.vertical && m.tax){ const nb=document.createElement('p'); nb.className='hint'; nb.style.cssText='margin:0;font-size:15px;color:#333'; const hosts=box.querySelectorAll('.rows'); if(hosts.length){ const tc=document.createElement('canvas'); hosts[hosts.length-1].appendChild(tc); tasks.push(()=>textCanvas(tc,'税込',{seed:m.seed+999,writer:m.writer,size:22,surface:'washi',transparent:true,pad:0.2,align:'end',minW:Math.min(560,vw-60),color:ink})); } }
  sceneTasks(b,m,vw,ink).forEach(t=>tasks.push(t));
  if(m.ticket){ const te=ticketEl(m,vw,tasks); if(te) b.querySelector('#mscene .notes').appendChild(te); }
  for(const tk of tasks){ if(gen!==menuGen) return; tk(); await nextFrame(); }
}
// the konbini receipt, one button per line
function receiptMenu(b,box,m,vw,tasks){ b.querySelector('.sign')?.remove(); const width=Math.round(Math.min(vw-8,420));
  const R=receiptEl({lines:konbiniLines(m),seed:m.seed+5,cols:32,width,cutTop:true,style:{bold:m.id.bold}},(l,el)=>{
    if(l.sign){ el.id='signbtn'; el.setAttribute('aria-label',tr('Enseigne','Shop sign')); el.onclick=()=>showSign(el); return; }
    if(l.item){ const idx=MENU.flat.length; MENU.flat.push({w:l.item.w,price:l.item.price,sec:l.item.sec,btn:el,full:l.item.line!==l.item.w?l.item.line:null}); el.setAttribute('aria-label',tr('Article','Item')); el.onclick=()=>clickItem(MENU.flat[idx],el); return; }
    if(l.word&&WMAP[l.word]){ const idx=MENU.flat.length; MENU.flat.push({w:l.word,btn:el,kind:'rcpt',price:l.price,full:l.t.trim()!==l.word?l.t.trim():null}); el.setAttribute('aria-label',tr('Ligne du ticket','Receipt line')); el.onclick=()=>clickItem(MENU.flat[idx],el); } });
  box.appendChild(R.el); tasks.push(...R.tasks); }
// a short receipt left on the counter, for the other shops (now and then)
function ticketEl(m,vw,tasks){ const r=rng(m.seed+59);
  const dup=(x,el)=>{ const idx=MENU.flat.length; MENU.flat.push({...x,btn:el,dup:true}); el.setAttribute('aria-label',tr('Ligne du ticket','Receipt line')); el.onclick=()=>clickItem(MENU.flat[idx],el); };
  const word=(w,el,extra={})=>{ if(!WMAP[w]) return; const idx=MENU.flat.length; MENU.flat.push({w,btn:el,kind:'rcpt',dup:true,...extra}); el.setAttribute('aria-label',tr('Ligne du ticket','Receipt line')); el.onclick=()=>clickItem(MENU.flat[idx],el); };
  if(DENPYO_SHOPS.includes(m.tk)){ // handwritten bill on a lined pad
    const its=shuffle(r,MENU.flat.filter(x=>!x.kind&&!x.dup&&typeof x.price==='number')).slice(0,3+Math.floor(r()*3)); if(!its.length) return null;
    const d=document.createElement('div'); d.className='denpyo'; d.style.setProperty('--rot',((r()-.5)*5).toFixed(1)+'deg'); const wr=makeWriter(r,'hurry','pen'), W0=Math.round(Math.min(vw*.8,300)), sz=Math.round(clamp(W0/10,20,28)); d.style.setProperty('--lh',(Math.round(sz*1.32*DPR)/DPR).toFixed(2)+'px'); let k=0;
    const row=(txt,price,onEl,col)=>{ const el=document.createElement('button'); el.type='button'; el.className='itm dl'; const cv=document.createElement('canvas'); el.appendChild(cv); d.appendChild(el); onEl(el); const seed=m.seed+800+(k++)*13;
      tasks.push(()=>textCanvas(cv,txt,{seed,writer:wr,size:sz,transparent:true,surface:'white',pad:.16,align:'start',minW:W0,color:col||'#1d2a6b',after:(x,W,H)=>{ if(price==null) return; const ps=sz*.85*DPR, s2=String(price), its=[]; let xx=W-sz*.2*DPR;
        for(let i=s2.length-1;i>=0;i--){ const a=(/[0-9]/.test(s2[i])?.6:1)*ps; xx-=a; its.unshift({ch:s2[i],cx:xx+a/2,cy:H/2,size:ps*.8}); } const sim=simulate(its,wr,rng(seed+5)); const tl=new Tool(x,wr.tool,ps*.09*wr.weight,rng(seed+6)); play(tl,sim.samples,0,sim.samples.length); }})); };
    row('お会計',null,el=>word('お会計',el),'#2f6b3a'); its.forEach(x=>row(x.w,x.price,el=>dup(x,el))); const sum=its.reduce((a,x)=>a+x.price,0); row('合計',sum,el=>word('合計',el,{price:sum}),'#c8261a');
    return d; }
  const spec=shortTicket(m,r,vw); if(!spec) return null;
  const R=receiptEl(spec,(l,el)=>{ if(l.sign){ el.setAttribute('aria-label',tr('Enseigne','Shop sign')); el.onclick=()=>showSign(el); return; } if(l.item) dup(l.item,el); else if(l.word) word(l.word,el,{price:l.price}); });
  tasks.push(...R.tasks); return R.el; }
// konbini counter cards, handwritten in marker; seasonal ones come up more in their season
function popTasks(nb,m,r,vw,phone){ const S0=SEASON_NOW, hr=new Date().getHours(), tasks=[];
  const hj=S0.summer?'冷やし中華はじめました':S0.autumn?pick(r,['おでんはじめました','中華まんはじめました']):pick(r,['冷やし中華はじめました','おでんはじめました','中華まんはじめました']);
  const P=[['揚げたて','揚げたて！',2,'kira'],['新発売','新発売！',1.2,'kira'],['全品',`おでん全品${pick(r,[70,80,100])}円`,S0.winter?3:.4,'steam'],['割引',`${pick(r,['お弁当','サラダ','パスタ'])}${pick(r,[10,20,30])}%割引`,1,null],
    ['半額','半額',hr>=18?3:.6,null],['はじめました',hj,S0.summer||S0.autumn?3:.5,hj.startsWith('冷')?'wave':'steam'],['期間限定','期間限定',.8,pick(r,seasonDoodles().length?seasonDoodles():['kira'])]].filter(p=>WMAP[p[0]]);
  const picks=[]; while(picks.length<(phone?2:3)&&P.length){ let x=r()*P.reduce((a,p)=>a+p[2],0), i=P.findIndex(p=>(x-=p[2])<0); if(i<0) i=P.length-1; picks.push(P.splice(i,1)[0]); }
  picks.forEach(([w,txt,,dd],i)=>{ const btn=document.createElement('button'); btn.className='itm note popc'; btn.setAttribute('aria-label',tr('Affichette','Shop card')); const cv=document.createElement('canvas'); btn.appendChild(cv); nb.appendChild(btn); Ambience.paper(btn,w,i);
    const idx=MENU.flat.length; MENU.flat.push({w,btn,kind:'sign',full:txt!==w?txt:null}); btn.onclick=()=>clickItem(MENU.flat[idx],btn);
    const surf=w==='半額'?'yellow':pick(r,['yellow','white','pink','yellow','white']), col=w==='半額'||r()<.5?'#c8261a':m.id.acc, t2=txt+(dd&&r()<.75?DCH[dd]:''), len=[...t2].length;
    const vert=len<=4&&r()<.4, size=Math.round(vert?clamp(vw/14,28,44):Math.min(clamp(vw/14,26,42),Math.min(vw*.62,320)/(len*.92+0.6)));
    const wr=makeWriter(r,pick(r,['hurry','hurry','kaisho']),pick(r,['marker','marker','chisel']),{weight:1.4});
    tasks.push(()=>textCanvas(cv,t2,{seed:m.seed+520+i*29,writer:wr,size,vertical:vert,surface:surf,color:col,dcolor:col==='#c8261a'?'#1d4e89':'#c8261a',pad:0.42})); });
  return tasks; }
// notices pinned around the menu, and a short exchange between staff and customer
const TICKET_SHOPS=['ramen','soba','teishoku','don'], CAFE_SHOPS=['cafe','patisserie','bakery'], TICKET_SKIP=['konbini'], DENPYO_SHOPS=['izakaya','yakitori','sakaba','okonomiyaki'];
function sceneTasks(b,m,vw,ink){ const tasks=[]; if(!PH.signs.length) return tasks; const r=rng(m.seed+77); const phone=vw<520;
  const nb=b.querySelector('#mscene .notes'), tb=b.querySelector('#mscene .talk');
  if(m.tk==='konbini') popTasks(nb,m,r,vw,phone).forEach(t=>tasks.push(t)); else {
  const pool=['禁煙','全席禁煙','現金のみ','お冷はセルフ','ご自由にどうぞ','ラストオーダー','お持ち帰り','定休日','営業時間','お手洗い','予約席','お一人様','お会計','ご注文','お冷','喫煙席','ご予約'];
  if(TICKET_SHOPS.includes(m.tk)) pool.unshift('食券','券売機','食券制');
  if(CAFE_SHOPS.includes(m.tk)){ pool.unshift('テイクアウト','イートイン'); if(m.tk==='bakery') pool.unshift('焼きたて'); pool.splice(pool.indexOf('喫煙席'),1); }
  const picks=[]; if(r()<.4) picks.push(pick(r,['営業中','営業中','満席']));
  const clash=[['禁煙','全席禁煙','喫煙席'],['食券','券売機','食券制'],['お冷','お冷はセルフ'],['予約席','ご予約'],['テイクアウト','お持ち帰り']];
  for(const w of shuffle(r,pool)){ if(picks.length>=(phone?2:3)) break; if(!WMAP[w]||clash.some(g=>g.includes(w)&&g.some(x=>picks.includes(x)))) continue; picks.push(w); }
  const nw=makeWriter(r,pick(r,['kaisho','hurry','gyosho']),pick(r,['marker','brush','marker']));
  picks.forEach((w,i)=>{ const n=[...w].length; const btn=document.createElement('button'); btn.className='itm note note-'+(i%3); btn.style.setProperty('--tape-rot',((r()-.5)*12).toFixed(1)+'deg'); btn.style.setProperty('--rot',((r()-.5)*7).toFixed(1)+'deg'); btn.setAttribute('aria-label',tr('Écriteau','Notice'));
    const cv=document.createElement('canvas'); btn.appendChild(cv); nb.appendChild(btn); Ambience.paper(btn,w,i); const idx=MENU.flat.length; MENU.flat.push({w,btn,kind:'sign'}); btn.onclick=()=>clickItem(MENU.flat[idx],btn);
    const surf=pick(r,['white','white','kinari','yellow','pink']); const vert=n<=4&&r()<.5; const color=(w.includes('禁')||r()<.25)?'#c8261a':null;
    const size=Math.round(vert? clamp(vw/16,26,40) : Math.min(clamp(vw/16,24,38),(Math.min(vw*.62,300))/(n+0.6)));
    tasks.push(()=>textCanvas(cv,w,{seed:m.seed+500+i*13,writer:nw,size,vertical:vert,surface:surf,color,pad:0.48,after:(x,W,H)=>{ x.save(); x.globalAlpha=.16; x.strokeStyle='#80643c'; x.lineWidth=DPR; x.beginPath(); x.moveTo(W*.08,H*.12); x.lineTo(W*.92,H*.1); x.stroke(); x.restore(); }})); });
  }
  // the exchange
  const cafe=CAFE_SHOPS.includes(m.tk), kb=m.tk==='konbini', km=['kanmi','chaya'].includes(m.tk), ks=['yakitori','izakaya'].includes(m.tk), sc=pick(r,kb&&PH.konbini&&r()<.85?PH.konbini:cafe&&PH.cafe&&r()<.7?PH.cafe:km&&PH.kanmi&&r()<.6?PH.kanmi:ks&&PH.kushi&&r()<.5?PH.kushi:PH.scenes); const all=MENU.flat.filter(x=>!x.kind&&!x.dup&&x.sec!=='カスタマイズ'&&[...x.w].length<=5), counter=all.filter(x=>['ホットスナック','中華まん','おでん'].includes(x.sec)), dishes=kb&&counter.length?counter:all; const kushi=sc.some(([,l])=>l.includes('|二本|')||l.includes('|一本|')), sk=all.filter(x=>x.sec==='串焼'||['焼鳥','焼き鳥','燒鳥','串カツ'].includes(x.w)), pool=kushi&&sk.length?sk:dishes; const dish=pool.length? (pool.find(x=>knownWord(x.w)&&r()<.6)||pick(r,pool)).w : 'ビール';
  const bw=makeWriter(r,pick(r,['kaisho','hurry']),'pen'); const maxW=Math.min(vw*(phone?.8:.72),420);
  sc.forEach(([who,line],i)=>{ const [pre,w,post='']=line.includes('|')? line.split('|') : ['',line]; const full=pre.replace('{d}',dish)+w+post; if(!WMAP[w]) return; const n=[...full].length;
    const row=document.createElement('div'); row.className='trow '+who; row.innerHTML=`<span class="who" lang="ja" aria-hidden="true">${who==='s'?'店':'客'}</span>`;
    const btn=document.createElement('button'); btn.className='itm bub'; btn.setAttribute('aria-label',tr('Réplique','Line')); const cv=document.createElement('canvas'); btn.appendChild(cv); row.appendChild(btn); tb.appendChild(row);
    const idx=MENU.flat.length; MENU.flat.push({w,btn,kind:'talk',full:full!==w?full:null}); btn.onclick=()=>clickItem(MENU.flat[idx],btn);
    const size=Math.round(Math.min(clamp(vw/20,22,30),(maxW-30)/(n*0.98+0.3)));
    tasks.push(()=>textCanvas(cv,full,{seed:m.seed+700+i*17,writer:bw,size,surface:'washi',transparent:true,pad:0.2,align:'start',color:who==='s'?'#1d2a6b':null})); });
  return tasks; }
function clickItem(it,btn){
  if(mmode==='explore' || it.isHeader){ const was=btn.classList.contains('sel'); clearSel(); if(!was){ btn.classList.add('sel'); document.getElementById('board').classList.add('hassel'); showInfo(it,undefined,btn); } return; }
  if(target==null) return; score.n++;
  const tw=MENU.flat[target].w;
  if(it===MENU.flat[target]||it.w===MENU.flat[target].w){ buzz(true); if(!qmiss){ Progress.bump(S,COUNTER_DEVICE,'firsts'); store.set(SKEY,S); } score.ok++; streak++; btn.classList.add('good'); const note=qmiss?'':menuReview(tw,true); showInfo(it,true,btn,note); target=null; const sk=document.getElementById('qskip'); if(sk){ sk.textContent=tr('Suivant →','Next →'); sk.classList.add('go'); } }
  else { buzz(false); streak=0; const note=qmiss?'':menuReview(tw,false); qmiss=true; btn.classList.remove('bad'); void btn.offsetWidth; btn.classList.add('bad'); showInfo(it,false,btn,note); }
  updScore(); }
function clearSel(){ document.querySelectorAll('.board .itm').forEach(b=>b.classList.remove('sel')); const bd=document.getElementById('board'); if(bd) bd.classList.remove('hassel'); hidePop(); }
document.addEventListener('click',e=>{ if(e.target.closest('.qnext')) newQuest(); });
function hidePop(){ const p=document.getElementById('minfo'); if(p){ p.hidden=true; p.innerHTML=''; } const bd=document.getElementById('board'); if(bd) bd.style.paddingBottom=''; }
function showPop(html,anchor){ const b=document.getElementById('board'), p=document.getElementById('minfo'); if(!p||!anchor) return;
  b.style.paddingBottom=''; p.innerHTML=`<button class="x" aria-label="${tr('Fermer','Close')}">✕</button>`+html; p.hidden=false; p.style.left='0px'; p.style.top='0px';
  p.querySelector('.x').onclick=()=>clearSel();
  const br0=b.getBoundingClientRect(), ar0=anchor.getBoundingClientRect(); const pw=p.offsetWidth, ph=p.offsetHeight;
  const z=(br0.width/(b.offsetWidth||br0.width))||1, br={left:br0.left/z,top:br0.top/z}, ar={left:ar0.left/z,top:ar0.top/z,width:ar0.width/z,bottom:ar0.bottom/z};
  const ax=ar.left-br.left+b.scrollLeft+ar.width/2; const left=clamp(ax-pw/2, b.scrollLeft+8, Math.max(b.scrollLeft+8, b.scrollLeft+b.clientWidth-pw-8));
  const below=ar.bottom-br.top+b.scrollTop+14, above=ar.top-br.top+b.scrollTop-ph-14; const content=b.scrollHeight; let top=below, up=false;
  if(below+ph+12>content && above>8){ top=above; up=true; } else { const need=below+ph+20-content; if(need>0) b.style.paddingBottom=(parseFloat(getComputedStyle(b).paddingBottom)+need)+'px'; }
  p.style.left=left+'px'; p.style.top=top+'px'; p.classList.toggle('up',up); p.style.setProperty('--ax',clamp(ax-left,18,pw-18)+'px');
  const r=p.getBoundingClientRect(); if(!TEXTPICK&&(r.bottom>innerHeight||r.top<0)) p.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); }
function priceBlock(it,m){ if(it.price==null) return '';
  if(it.price==='時価') return `<div class="price"><span class="lab">${tr('Prix','Price')}</span><span class="big">時価</span><span>じか · <span class="mono">jika</span> · ${tr('prix du marché du jour','today’s market price')}</span></div>`;
  const nr=numReading(it.price); const written=priceText(it.price,m.vertical?m.pstyle:'arabic');
  return `<div class="price"><span class="lab">${tr('Prix','Price')}</span><span class="big">${it.price} ¥</span>${written!==it.price+'円'?`<span>${tr('écrit','written')} <b style="font-family:var(--f-jp);font-weight:600">${esc(written)}</b></span>`:''}<span>${esc(nr.kana)}</span><span class="mono" style="text-transform:none;color:var(--mute)">${esc(nr.romaji)}</span></div>`; }
function showInfo(it,ok,btn,note){ const w=WMAP[it.w]||[it.w,'','']; const m=MENU; const sec=it.sec?WMAP[it.sec]:null;
  showPop(`${ok===false?`<p class="feedback ko" style="margin:0 0 8px">${tr('Raté · voici ce que vous avez touché','Missed · here is what you tapped')}</p>`:ok?`<p class="feedback ok" style="margin:0 0 8px">${tr('Trouvé !','Found it!')}</p>`:''}${note?`<p class="qnote">${esc(note)}</p>`:''}
    ${ok===true?`<button class="btn k qnext" type="button">${tr('Mot suivant →','Next word →')}</button>`:''}${it.full?`<p class="full" lang="ja">${esc(it.full)}</p>`:''}<div class="whead"><div class="w">${esc(w[0])}</div>${favoriteBtn(w[0])}</div><div class="answer" style="margin-top:6px"><div class="rd">${hasKanji(w[0])?esc(w[1]):''}${sayBtn(w[0],w[1])}</div><div class="ro">${esc(toRomaji(w[1]))}</div><div class="mn">${esc(w[2])}</div></div>${xp(w[0])}${reviewBtn(firstId(w[0]))?`<div class="row">${reviewBtn(firstId(w[0]))}</div>`:''}
    ${priceBlock(it,m)}
    ${sec?`<p class="hint" style="margin:10px 0 0">${tr('Rubrique','Section')} ${esc(sec[0])} · ${esc(toRomaji(sec[1]))} · ${esc(sec[2])}</p>`:''}
    <div style="height:12px"></div>${wordChips(w[0]+(typeof it.price==='number'&&m.vertical?priceText(it.price,m.pstyle):''))}`, btn||it.btn); }
function showSign(btn){ const s=MENU.shop; clearSel(); const L=LANG==='en'?1:0;
  const parts=(s.parts||[]).map(([w,r])=>{ const x=NX[w]; return `<div class="spart"><div class="sh"><b>${esc(w)}</b><span class="rd2">${esc(r)}</span>${sayBtn(w,r)}</div>${x?`<p>${esc(x[L])}</p>`:''}</div>`; }).join('');
  showPop(`<p class="lab" style="margin:0">${tr('Enseigne','Shop sign')}</p><div class="w">${esc(s.jp)}</div><div class="answer" style="margin-top:6px"><div class="rd">${esc(s.rd)}${sayBtn((s.parts||[]).map(p=>p[0]).join('|'),s.rd)}</div><div class="ro">${esc(toRomaji(s.rd))}</div><div class="mn">${esc(MENU.t.jp)} · ${esc(MENU.t.fr)}${MENU.reg?' · '+esc(MENU.reg.fr):''}</div></div><div class="sparts">${parts}</div>${wordChips(s.jp)}`, btn); }
function updateMenuLabels(){ if(!MENU) return; const readable=mmode==='explore'; MENU.flat.forEach((it,i)=>{ const title=readable?(it.full||it.w):tr('Élément ','Item ')+(i+1); it.btn.setAttribute('aria-label',title); it.btn.querySelector('canvas')?.setAttribute('aria-hidden','true'); }); }
// the menu in print, in a sheet: tapping a word answers the challenge (when one is asked) and opens its card
let TEXTPICK=false;
function openMenuText(){ if(!MENU) return; const m=MENU, body=document.getElementById('dlgbody'); const groups=[];
  const add=(h,list)=>{ list=list.filter(i=>!m.flat[i].dup); if(list.length) groups.push([h,list]); };
  const idx=m.flat.map((x,i)=>i); const secs=[...new Set(idx.filter(i=>!m.flat[i].kind&&m.flat[i].sec!=null).map(i=>m.flat[i].sec))];
  if(m.layout==='receipt') add(['領収証',tr('Ticket','Receipt')],idx.filter(i=>!m.flat[i].kind||m.flat[i].kind==='rcpt'));
  else secs.forEach(h=>add([h,WMAP[h]?'':''],idx.filter(i=>!m.flat[i].kind&&m.flat[i].sec===h)));
  add(['貼紙',tr('Affichettes','Notices')],idx.filter(i=>m.flat[i].kind==='sign')); add(['会話',tr('Au comptoir','At the counter')],idx.filter(i=>m.flat[i].kind==='talk'));
  const q=target!=null&&mmode!=='explore'? document.querySelector('#mquest .quest b') : null;
  body.innerHTML=`<div class="mtl"><div class="mshop"><b lang="ja">${esc(m.shop.jp)}</b><span>${esc(m.t.jp)} · ${esc(m.t.fr)}</span></div>${q?`<p class="mq">${tr('Trouve','Find')} <b>${q.innerHTML}</b></p>`:''}
    ${groups.map(([[h,l],list])=>`<section><h3><span class="j" lang="ja">${esc(h)}</span>${esc(l)}</h3><div class="its">${list.map(i=>{ const it=m.flat[i]; return `<button class="mt" type="button" data-i="${i}"><span class="w" lang="ja">${esc(it.full||it.w)}</span>${typeof it.price==='number'?`<span class="p">${esc(priceText(it.price,'arabic'))}</span>`:it.price==='時価'?'<span class="p" lang="ja">時価</span>':''}</button>`; }).join('')}</div></section>`).join('')}</div>`;
  body.querySelectorAll('button.mt').forEach(b=>b.onclick=()=>{ const it=m.flat[+b.dataset.i]; let fb='';
    if(mmode!=='explore'&&target!=null){ const ok=it===m.flat[target]||it.w===m.flat[target].w; TEXTPICK=true; try{ clickItem(it,it.btn); } finally { TEXTPICK=false; } hidePop(); b.classList.add(ok?'good':'bad');
      fb=`<p class="feedback ${ok?'ok':'ko'}" style="margin:0 0 10px">${ok?tr('Trouvé !','Found it!'):tr('Raté · voici ce que vous avez choisi','Missed · here is what you picked')}</p>`; }
    openWord(it.w); const bd=document.getElementById('dlgbody'); bd.insertAdjacentHTML('afterbegin',`<button class="btn" type="button" id="mtback" style="margin-bottom:12px">← ${tr('Version texte','Text version')}</button>${it.full?`<p class="full" lang="ja" style="margin:0 0 8px;font-size:18px">${esc(it.full)}</p>`:''}${fb}`);
    bd.querySelector('#mtback').onclick=openMenuText; });
  if(!dlg.open) dlg.showModal(); body.scrollTop=0; }
let QSET=false;
function updScore(){ const s=document.querySelector('#mquest .sc'); if(s){ s.innerHTML=streak>1?`<span lang="ja">連</span>${streak}`:''; s.title=`${score.ok} / ${score.n}`; } }
function newQuest(){ const q=document.getElementById('mquest'); target=null; document.querySelectorAll('.board .itm').forEach(b=>b.classList.remove('good','bad','sel')); clearSel();
  document.querySelectorAll('#v-menu .modes button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.m==='explore')===(mmode==='explore'))));
  updateMenuLabels();
  if(mmode==='explore'||!MENU||!MENU.flat.length){ q.innerHTML=''; return; }
  qmiss=false; const idx=MENU.flat.map((x,i)=>i).filter(i=>!MENU.flat[i].dup); const kn=idx.filter(i=>knownWord(MENU.flat[i].w)); if(qpool==='known'&&!kn.length&&(newQuest.tries=(newQuest.tries||0)+1)<12){ genMenu(); return; } newQuest.tries=0; const base=qpool==='known'&&kn.length? kn : idx;
  // each word is asked once per menu; when none is left, a new menu is drawn
  const asked=MENU.asked||(MENU.asked=new Set()); let pool=base.filter(i=>!asked.has(i)); if(!pool.length){ genMenu(); return; } const fp=pool.filter(i=>MENU.focus&&MENU.focus.has(MENU.flat[i].w)); if(fp.length) pool=fp;
  let t=0; for(let k=0;k<6;k++){ t=pool[Math.floor(Math.random()*pool.length)]; if(t!==lastTarget||pool.length<2) break; } asked.add(t); lastTarget=t; target=t; const w=WMAP[MENU.flat[target].w];
  // clue: the one asked for, or in auto the side of the word that is the least worked (meaning card vs reading card), a coin toss when even
  if(QCLUE!=='auto') mmode=QCLUE; else { const st=id=>{ const c=S.cards[id]; return !CARDS.includes(id)?Infinity:!c?-1:c.reps>0?c.ivl+c.reps:0; }, a=st('m:'+w[0]), b=st('r:'+w[0]); mmode=a<b?'meaning':b<a?'reading':Math.random()<.5?'meaning':'reading'; }
  lastQ=mmode;
  const kanaOnly=!hasKanji(w[0]); const main = mmode==='meaning'? w[2] : kanaOnly? toRomaji(w[1]) : w[1]; const hidden = mmode==='meaning'? `${w[1]} · ${toRomaji(w[1])}` : w[2];
  const nk=MENU.flat.filter(x=>knownWord(x.w)).length;
  q.innerHTML=`<div class="quest">
    <b>${esc(main)}${mmode==='reading'&&!kanaOnly?` <span class="mono" style="font-size:16px;text-transform:none;opacity:.8">${esc(toRomaji(w[1]))}</span>`:''}</b>
    <button class="spoiler" id="qsp" title="${tr('Afficher l’indice','Show the hint')}">${esc(hidden)}</button><span class="sc"></span><button class="qset" id="qset" aria-expanded="${QSET}" aria-label="${tr('Réglages du défi','Challenge settings')}" title="${tr('Réglages du défi','Challenge settings')}">⚙</button><button class="btn" id="qskip">${tr('Passer','Skip')}</button><div class="qgroups"${QSET?'':' hidden'}><div class="qmode" role="group" aria-label="${tr('Indice donné','Clue')}"><button data-q="auto" aria-pressed="${QCLUE==='auto'}" title="${tr('Sens ou lecture, selon ce qui est le moins travaillé pour chaque mot','Meaning or reading, whichever the word needs most')}">Auto</button><button data-q="meaning" aria-pressed="${QCLUE==='meaning'}">${tr('Sens','Meaning')}</button><button data-q="reading" aria-pressed="${QCLUE==='reading'}">${tr('Lecture','Reading')}</button></div><div class="qmode" role="group" aria-label="${tr('Mots demandés','Words asked')}"><button data-p="known" aria-pressed="${qpool==='known'}" title="${tr('Mots déjà appris sur ce menu','Words you have learned on this menu')}">${tr('Mes mots','My words')} ${nk}</button><button data-p="all" aria-pressed="${qpool==='all'}">${tr('Tous','All')}</button></div></div></div>`;
  q.querySelector('#qset').onclick=e=>{ QSET=!QSET; e.currentTarget.setAttribute('aria-expanded',QSET); q.querySelector('.qgroups').hidden=!QSET; };
  updScore(); q.querySelector('#qskip').onclick=()=>{ streak=0; newQuest(); }; q.querySelector('#qsp').onclick=e=>e.currentTarget.classList.toggle('on');
  q.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{ QCLUE=b.dataset.q; try{ localStorage.setItem('menyomi.qclue',QCLUE); }catch(e){} newQuest(); });
  q.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ qpool=b.dataset.p; try{ localStorage.setItem('menyomi.qpool',qpool); }catch(e){} if(qpool==='known'&&!nk) genMenu(); else newQuest(); }); }
document.querySelector('#v-menu .modes').addEventListener('click',e=>{ const b=e.target.closest('[data-m]'); if(!b) return; mmode=b.dataset.m==='explore'?'explore':lastQ; score={ok:0,n:0}; streak=0; newQuest(); });
const freeMenu=e=>{ const type=document.getElementById('mtype').value,region=document.getElementById('mreg').value; if(e?.target.id==='mtype') document.getElementById('mtype').value=type; if(e?.target.id==='mreg') document.getElementById('mreg').value=region; genMenu(); };
document.getElementById('mnew').onclick=freeMenu; document.getElementById('mtype').onchange=freeMenu; document.getElementById('mreg').onchange=freeMenu;
addEventListener('keydown',e=>{ if(e.key==='Escape') clearSel(); });
// a tap anywhere outside the dish card closes it (tapping another dish opens that one instead)
document.addEventListener('click',e=>{ const p=document.getElementById('minfo'); if(!p||p.hidden) return; if(e.target.closest('#minfo,.board .itm,#signbtn,dialog')) return; clearSel(); });
let menuResize=null, menuW=innerWidth; addEventListener('resize',()=>{ clearTimeout(menuResize); menuResize=setTimeout(()=>{ if(Math.abs(innerWidth-menuW)<2) return; menuW=innerWidth; if(MENU && document.getElementById('v-menu').classList.contains('on')) renderMenu(); },400); });

