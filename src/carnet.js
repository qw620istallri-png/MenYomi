// ---------- stamp book (帳): review days on a retro wall calendar with the 72 micro-seasons, a stamp-rally booklet for the shops, and tiered milestones.
// No streaks: only the total number of days with a review counts.
var SHOPS=[['izakaya','酒','Izakaya','Izakaya'],['yakitori','鳥','Yakitori','Yakitori'],['sakaba','盃','Bar à saké','Sake bar'],['ramen','麺','Ramen','Ramen'],['soba','蕎','Soba','Soba'],['sushi','鮨','Sushi','Sushi'],['don','丼','Donburi','Donburi'],['teishoku','定','Teishoku','Teishoku'],
  ['konbini','店','Konbini','Konbini'],['okonomiyaki','焼','Okonomiyaki','Okonomiyaki'],['kissaten','喫','Kissaten','Kissaten'],['cafe','珈','Café','Café'],['chaya','茶','Salon de thé','Tea house'],['kanmi','甘','Douceurs','Sweets'],['patisserie','菓','Pâtisserie','Patisserie'],['bakery','麦','Boulangerie','Bakery']];
var OLDM=['睦月','如月','弥生','卯月','皐月','水無月','文月','葉月','長月','神無月','霜月','師走'];
function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
const VIB_ON=()=>lsGet('menyomi.vib')!=='0';
const shopLabel=s=>LANG==='en'?s[3]:s[2];
function shopWords(k){ return TYPES[k]? [...new Set(TYPES[k].sections.flatMap(s=>s[1]))].filter(w=>WMAP[w]) : []; }
function shopPct(k){ const ws=shopWords(k); return ws.length? ws.filter(knownWord).length/ws.length : 0; }
// a shop gets its stamp once 80 % of its words are read; a stamp stays even if a word slips later
function checkStamps(){ const got=[]; S.stamps=S.stamps||{}; for(const s of SHOPS) if(TYPES[s[0]]&&!S.stamps[s[0]]&&shopPct(s[0])>=.8){ S.stamps[s[0]]=Date.now(); got.push(s); } if(got.length) store.set(SKEY,S); return got; }
function reviewDays(){ return new Set(Progress.reviewDays(S)); }
function tracks(){ const days=reviewDays().size, words=WORDS.filter(w=>knownWord(w[0])).length, kan=CARDS.filter(id=>id[0]==='w'&&S.cards[id]&&S.cards[id].reps>0).length;
  return [['日',tr('Jours de révision','Review days'),tr('jours avec une révision','days with a review'),days,[10,30,100,200,365]],
    ['語',tr('Mots lus','Words read'),tr('mots appris','words learned'),words,[10,50,100,250,500]],
    ['回',tr('Révisions','Reviews'),tr('cartes revues','cards reviewed'),S.nrev||0,[100,500,1000,5000,10000]],
    ['書',tr('Kanji écrits','Kanji written'),tr('kanji tracés','kanji traced'),kan,[10,50,150,300,600]],
    ['皆',tr('Trouvés du premier coup','Found at first try'),tr('plats trouvés sur un menu','dishes found on a menu'),S.firsts||0,[1,10,50,100,500]]]; }
const tiersGot=()=>tracks().reduce((a,t)=>a+t[4].filter(x=>t[3]>=x).length,0);
// the red dot on 帳: a shop stamp or a milestone tier not seen yet
function stampDot(){ const b=document.getElementById('stampbtn'); if(!b) return; checkStamps(); const seen=+(lsGet('menyomi.stseen')||0), tseen=+(lsGet('menyomi.tseen')||0);
  const on=Object.values(S.stamps||{}).some(at=>at>seen)||tiersGot()>tseen; let i=b.querySelector('i'); if(on&&!i) b.insertAdjacentHTML('beforeend','<i aria-hidden="true"></i>'); else if(!on&&i) i.remove(); }
// rubber stamp: wobbly double ring (or square) in vermilion, the kanji written with the brush, uneven ink and paper tooth
function stampCanvas(ch,o={}){ const size=o.size||90, r=rng(o.seed||7), D=Math.max(2,DPR||1)*1.25, S2=Math.round(size*D), col=o.col||'#c8261a';
  const c=document.createElement('canvas'); c.width=S2; c.height=S2; c.style.width=size+'px'; c.style.height=size+'px'; c.className='stmp'; c.setAttribute('aria-hidden','true');
  const x=c.getContext('2d'); x.save(); x.translate(S2/2,S2/2); x.rotate(o.rot!=null?o.rot:(r()-.5)*0.4); x.strokeStyle=col; x.fillStyle=col; x.lineCap='round'; x.lineJoin='round';
  const lw=S2*(o.lw||0.05), shape=o.shape||'circle';
  const wob=f=>{ x.beginPath(); for(let a=0;a<=72;a++){ const t=a/72*6.283, rr=S2*f*(1+(r()-.5)*0.03); const px=Math.cos(t)*rr, py=Math.sin(t)*rr; a?x.lineTo(px,py):x.moveTo(px,py); } x.closePath(); x.stroke(); };
  if(shape==='circle'){ x.lineWidth=lw; wob(0.44); if(!o.single){ x.lineWidth=lw*.35; wob(0.36); } }
  else { x.lineWidth=lw; const h=S2*.42; x.beginPath(); x.moveTo(-h,-h+S2*.04); x.lineTo(-h+(r()-.5)*S2*.01,h); x.lineTo(h,h+(r()-.5)*S2*.01); x.lineTo(h+(r()-.5)*S2*.01,-h); x.closePath(); x.stroke(); }
  const kf=o.kf||(shape==='circle'&&!o.single?0.5:0.6);
  if(ch.trim()&&KVG[ch]&&!o.font){ const k=document.createElement('canvas'); textCanvas(k,ch,{seed:o.seed||7,writer:makeWriter(rng(o.seed||7),'kaisho','brush',{weight:o.weight||1.3}),size:60,surface:'washi',transparent:true,color:col,pad:0.05});
    const sc=S2*kf/Math.max(k.width,k.height); const w=k.width*sc, h=k.height*sc; x.drawImage(k,-w/2,-h/2+(o.ky||0)*S2,w,h); }
  else if(ch.trim()){ x.font=`700 ${S2*kf*0.92}px "Klee One","Zen Kaku Gothic New",serif`; x.textAlign='center'; x.textBaseline='middle'; x.fillText(ch,0,(o.ky||0)*S2+S2*.03); }
  if(o.sub){ x.font=`700 ${S2*0.13}px "IBM Plex Mono",monospace`; x.textAlign='center'; x.textBaseline='middle'; x.fillText(o.sub,0,S2*(o.subY||0.29)); }
  x.restore(); x.globalCompositeOperation='destination-out';
  const a=r()*6.283, gx=S2/2+Math.cos(a)*S2*.55, gy=S2/2+Math.sin(a)*S2*.55, g=x.createRadialGradient(gx,gy,0,gx,gy,S2*.55); g.addColorStop(0,`rgba(0,0,0,${(.35+r()*.35).toFixed(2)})`); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(0,0,S2,S2);
  for(let i=0;i<S2*1.6;i++){ x.globalAlpha=.25+r()*.75; x.beginPath(); x.arc(r()*S2,r()*S2,.6+r()*r()*S2*.012,0,7); x.fill(); }
  for(let i=0;i<5;i++){ x.globalAlpha=.15+r()*.3; x.beginPath(); const y0=r()*S2; x.moveTo(0,y0); x.lineTo(S2,y0+(r()-.5)*S2*.2); x.lineWidth=.6+r()*1.6; x.strokeStyle='#000'; x.stroke(); }
  x.globalAlpha=1; x.globalCompositeOperation='source-over'; return c; }
const shopStamp=(s,size)=>{ const i=SHOPS.indexOf(s); return stampCanvas(s[1],{size,seed:31+i*7,shape:i%3===2?'square':'circle'}); };
// ---- calendar data: Japanese public holidays, the solar term and micro-season of a day
function jpHolidays(y){ const h={}, add=(m,d,n)=>{ h[m+'-'+d]=n; }, mon=(m,k)=>{ const f=new Date(y,m-1,1).getDay(); return 1+((8-f)%7)+(k-1)*7; }, b=y-1980, q=Math.floor(b/4);
  add(1,1,'元日'); add(1,mon(1,2),'成人の日'); add(2,11,'建国記念の日'); add(2,23,'天皇誕生日'); add(3,Math.floor(20.8431+0.242194*b)-q,'春分の日'); add(4,29,'昭和の日');
  add(5,3,'憲法記念日'); add(5,4,'みどりの日'); add(5,5,'こどもの日'); add(7,mon(7,3),'海の日'); add(8,11,'山の日'); add(9,mon(9,3),'敬老の日'); add(9,Math.floor(23.2488+0.242194*b)-q,'秋分の日');
  add(10,mon(10,2),'スポーツの日'); add(11,3,'文化の日'); add(11,23,'勤労感謝の日');
  for(const k of Object.keys(h)){ const [m,d]=k.split('-').map(Number); if(new Date(y,m-1,d).getDay()!==0) continue; const t=new Date(y,m-1,d+1); while(h[(t.getMonth()+1)+'-'+t.getDate()]) t.setDate(t.getDate()+1); h[(t.getMonth()+1)+'-'+t.getDate()]='振替休日'; }
  // a weekday squeezed between two holidays is one too (Silver Week)
  const r=new Date(y,8,1); for(;r.getMonth()===8;r.setDate(r.getDate()+1)){ const k=(m,d)=>h[m+'-'+d], d=r.getDate(); if(!k(9,d)&&k(9,d-1)&&k(9,d+1)&&r.getDay()!==0) h['9-'+d]='国民の休日'; }
  return h; }
const koIdx=(m,d)=>{ const md=m*100+d; let best=-1, bmd=-1, top=-1, tmd=-1; SEASONS.ko.forEach((k,i)=>{ const v=k[0]*100+k[1]; if(v<=md&&v>bmd){ best=i; bmd=v; } if(v>tmd){ top=i; tmd=v; } }); return best<0?top:best; };
const sekkiOf=i=>Math.floor(i/3);
const SEASON_JP=['春','夏','秋','冬'];
const roma=rd=>rd.split(/\s+/).map(romaji1).join(' ');
// doodles on the wall calendar, by month: spring flowers, summer sun and waves, autumn leaves, winter mountain and cranes
const CAL_DD=m=>[[['fuji','#3d5a7a'],['tsuru','#1b1712'],['kumo','#5d6e7e']],[['sakura','#d46a86'],['dango','#6f8f3a'],['kumo','#5d6e7e']],[['sun','#d9861c'],['nami','#2f6f9a'],['kumo','#5d6e7e']],[['momiji','#b5481e'],['icho','#c49a1c'],['kumo','#5d6e7e']]][Math.floor((m%12)/3)];
let CKM=null; // month shown on the calendar: [year, month 1-12]
let CKW=null; // layout the page was drawn for, to redraw when it changes
function renderCarnet(){ const v=document.getElementById('v-carnet'); if(!v) return; const wide=DESK(); CKW=wide; const now=new Date(dayStart(0));
  if(!CKM) CKM=[now.getFullYear(),now.getMonth()+1]; const [Y,M]=CKM, isNow=Y===now.getFullYear()&&M===now.getMonth()+1;
  checkStamps(); const rd=reviewDays(), nst=Object.keys(S.stamps||{}).length, mdays=[...rd].filter(d=>d.startsWith(`${Y}-${String(M).padStart(2,'0')}-`)).length;
  lsSet('menyomi.stseen',String(Date.now())); lsSet('menyomi.tseen',String(tiersGot())); stampDot();
  const MN=LANG==='en'?['January','February','March','April','May','June','July','August','September','October','November','December']:['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  const ti=isNow?koIdx(M,now.getDate()):koIdx(M,15), sk=SEASONS.sekki[sekkiOf(ti)], season=SEASON_JP[Math.floor(((sekkiOf(ti))%24)/6)];
  const first=koIdx(M,1), inMonth=SEASONS.ko.map((k,i)=>i).filter(i=>SEASONS.ko[i][0]===M), rows=SEASONS.ko[first][0]===M&&SEASONS.ko[first][1]===1?inMonth:[first,...inMonth];
  const nd=new Date(Y,M,0).getDate(), todayKo=isNow?koIdx(M,now.getDate()):-1, L=LANG==='en';
  const rowHTML=(i,n)=>{ const k=SEASONS.ko[i], st=k[0]===M?k[1]:1, nx=rows[n+1]!=null?SEASONS.ko[rows[n+1]][1]-1:nd, skn=k[8]||(n===0?SEASONS.sekki[sekkiOf(i)][0]:'');
    return `<div class="kor${i===todayKo?' cur':''}" role="button" tabindex="0" aria-expanded="false" data-ko="${i}"><span class="sk2" lang="ja">${skn}</span><span class="kd">${st===nx?st:st+'–'+nx}</span><span class="kj" lang="ja">${k[2]}</span>${wide?`<span class="kn"><span class="kk" lang="ja">${k[3].replace(/\s+/g,'')}</span><span class="rr">${roma(k[3])}</span></span>`:''}<span class="fr">${esc(L?k[5]:k[4])}</span></div>`; };
  v.innerHTML=`<div class="ck">
   <div class="ck-h"><h1>${tr('Carnet de tampons','Stamp book')} <span class="jp">スタンプ帳</span></h1><p><b>${rd.size}</b> ${rd.size>1?tr('jours de révision','review days'):tr('jour de révision','review day')} · <b>${nst}</b> ${nst>1?tr('boutiques tamponnées','shops stamped'):tr('boutique tamponnée','shop stamped')}</p></div>
   <nav class="ck-shortcuts" aria-label="${tr('Dans le carnet','In the stamp book')}"><button class="btn ghost" type="button" data-cjump="ck-shops">${tr('Boutiques','Shops')}</button><button class="btn ghost" type="button" data-cjump="ck-milestones">${tr('Étapes','Milestones')}</button></nav><div class="ck-cols"><div class="ck-l">
    <div><div class="ck-lab">${tr('Calendrier','Calendar')} <i>${mdays} ${mdays>1?tr('jours ce mois-ci','days this month'):tr('jour ce mois-ci','day this month')}</i></div>
     <div class="rcal" style="--washi:url(${surfaceURL('washi')});--tp:${TAPES[2]}">
      <div class="rc-nav"><button id="ckprev" aria-label="${tr('Mois précédent','Previous month')}">‹</button><button id="cknext" aria-label="${tr('Mois suivant','Next month')}"${isNow?' disabled':''}>›</button></div>
      <div class="rc-top"><div class="rc-num">${M}</div><div class="rc-old" lang="ja"></div><div class="rc-meta"><span class="y">${Y} · 令和${Y-2018}年</span><span class="m">${MN[M-1]}</span><span class="s" lang="ja">${season} · ${sk[0]}の候</span></div></div>
      <div class="rc-g">${['日','月','火','水','木','金','土'].map((d,i)=>`<div class="wd ${i===0?'su':i===6?'sa':''}" lang="ja">${d}</div>`).join('')}</div>
      <div class="rc-ko">${rows.map(rowHTML).join('')}</div>
     </div></div>
    <div><div class="ck-lab">旬 · ${tr('De saison','In season')} <i>${tr('sur les menus en ce moment','on the menus right now')}</i></div><div class="shun"></div></div>
    ${wide?`<div><div class="ck-lab">${tr('L’année','The year')} <i>${Y}</i></div><div class="year"></div></div>`:''}</div>
   <div class="ck-l">
    <div><div class="ck-lab">${tr('Boutiques','Shops')} <i>${tr('tampon à 80 % des mots lus','stamp at 80 % of the words read')}</i></div><div class="book" id="ck-shops"><div class="pgs" style="--washi:url(${surfaceURL('washi')})"></div><div class="tabs2" role="group"><button aria-pressed="true" lang="ja">一</button><button aria-pressed="false" lang="ja">二</button></div></div></div>
    <div><div class="ck-lab">${tr('Étapes','Milestones')} <i>${tr('5 paliers chacune','5 tiers each')}</i></div><div class="miles" id="ck-milestones"></div></div>
    ${wide?'':`<div><div class="ck-lab">${tr('L’année','The year')} <i>${Y}</i></div><div class="year"></div></div>`}</div></div></div>`;
  v.querySelectorAll('[data-cjump]').forEach(b=>b.onclick=()=>v.querySelector('#'+b.dataset.cjump).scrollIntoView({block:'start',behavior:'auto'}));
  // calendar: old month name with the brush, days with review stamps, holidays and solar terms
  const oc=document.createElement('canvas'); v.querySelector('.rc-old').appendChild(oc); textCanvas(oc,OLDM[M-1],{seed:800+M,writer:makeWriter(rng(800+M),'kaisho','brush',{weight:1}),size:wide?40:34,vertical:true,surface:'washi',transparent:true,color:'#1b1712',pad:0.05}); oc.setAttribute('aria-label',OLDM[M-1]);
  const g=v.querySelector('.rc-g'), hol=jpHolidays(Y), off=new Date(Y,M-1,1).getDay(), cells=Math.ceil((off+nd)/7)*7, pd=new Date(Y,M-1,0).getDate(), skStart={};
  SEASONS.ko.forEach(k=>{ if(k[8]&&k[0]===M) skStart[k[1]]=k[8]; });
  for(let n=0;n<cells;n++){ const d=n-off+1, inm=d>=1&&d<=nd, day=inm?d:d<1?pd+d:d-nd, dow=n%7, c=document.createElement('div'), key=`${Y}-${String(M).padStart(2,'0')}-${String(d).padStart(2,'0')}`, hn=inm&&hol[M+'-'+d];
    c.className='d'+(inm?'':' out')+(isNow&&d===now.getDate()?' today':''); const col=inm&&(dow===0||hn)?'#b3261b':inm&&dow===6?'#1d4e89':'';
    c.innerHTML=`<b${col?` style="color:${col}"`:''}>${day}</b>${inm&&skStart[d]?`<small lang="ja">${skStart[d]}</small>`:hn?`<small lang="ja" title="${hn}">${wide?hn:'祝'}</small>`:''}`;
    if(inm&&(skStart[d]||hn)){ c.classList.add('sp'); c.tabIndex=0; c.setAttribute('role','button'); c.setAttribute('aria-label',[skStart[d],hn].filter(Boolean).join(' · '));
      const go=()=>openSpecial(skStart[d],hn,Y,M,d); c.onclick=go; c.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } }; }
    if(inm&&rd.has(key)){ c.appendChild(stampCanvas(' ',{size:wide?46:34,seed:d*17+M,single:1,lw:wide?.075:.065})); c.title=tr('Révision faite','Reviewed'); }
    g.appendChild(c); }
  const cal=v.querySelector('.rcal'); CAL_DD(M).forEach(([id,col],i)=>{ if(!DCH[id]) return; const c=document.createElement('canvas'); c.className='rc-dd';c.dataset.doodle=i; c.setAttribute('aria-hidden','true');
    c.style.cssText=[wide?'left:36%;top:30px;transform:rotate(14deg)':'left:-16px;top:-22px;transform:rotate(-18deg)','right:22px;bottom:14px;transform:rotate(-12deg)','left:44%;top:-30px'][i]; cal.appendChild(c);
    textCanvas(c,DCH[id],{seed:31+i*26+M,writer:makeWriter(rng(31+i*26+M),'hurry','brush',{weight:.8}),size:[wide?64:46,wide?52:42,wide?62:48][i],surface:'washi',transparent:true,color:col,pad:0.05}); c.style.width=''; });
  v.querySelector('#ckprev').onclick=()=>{ CKM=M===1?[Y-1,12]:[Y,M-1]; renderCarnet(); };
  v.querySelector('#cknext').onclick=()=>{ if(!isNow){ CKM=M===12?[Y+1,1]:[Y,M+1]; renderCarnet(); } };
  // a micro-season opens on click: its reading, its kanji and what it describes
  v.querySelectorAll('.kor').forEach(row=>{ const tog=e=>{ if(e.target.closest('.kx')) return; const open=row.querySelector('.kx'); v.querySelectorAll('.kor .kx').forEach(x=>{ x.parentNode.setAttribute('aria-expanded','false'); x.remove(); }); if(open) return;
      const k=SEASONS.ko[+row.dataset.ko]; row.setAttribute('aria-expanded','true'); row.insertAdjacentHTML('beforeend',`<div class="kx"><div class="rd" lang="ja">${k[3]}<span>${roma(k[3])}</span></div>${kanjiChips(k[2])}<p>${esc(L?k[7]:k[6])}</p></div>`); };
    row.onclick=tog; row.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); tog(e); } }; });
  // dishes in season: written with the brush, each opens its card
  const sh=v.querySelector('.shun'), sw=((SEASONS.shun[M]||SEASONS.shun[String(M)])||[]).slice(0,wide?6:4); sh.parentNode.hidden=!sw.length;
  sw.forEach((w,i)=>{ const b=document.createElement('button'); b.setAttribute('aria-label',w); sh.appendChild(b); const c=document.createElement('canvas'); b.appendChild(c);
    textCanvas(c,w,{seed:900+i*13+M,writer:makeWriter(rng(900+i*13+M),'hurry','brush',{weight:.9}),size:wide?30:26,surface:'washi',transparent:true,pad:0.05}); c.style.width='';
    b.insertAdjacentHTML('beforeend',`<span class="r" lang="ja">${esc(WMAP[w][1])}</span><span class="m">${esc(WMAP[w][2])}</span>`); b.onclick=()=>openWord(w); });
  // the year: a dot per day, red when there was a review; a month opens on the calendar
  const yr=v.querySelector('.year'); for(let m=1;m<=12;m++){ const f=new Date(Y,m-1,1).getDay(), n=new Date(Y,m,0).getDate(); let cs='';
    for(let i=0;i<f;i++) cs+='<i class="e"></i>'; for(let d=1;d<=n;d++) cs+=`<i${rd.has(`${Y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`)?' class="r"':''}></i>`;
    const b=document.createElement('button'); b.className='mo'+(Y===now.getFullYear()&&m===now.getMonth()+1?' now':'')+(m===M?' sel':''); b.disabled=Y===now.getFullYear()&&m>now.getMonth()+1; b.style.opacity=b.disabled?.45:'';
    b.innerHTML=`<b><span>${m}</span><span lang="ja" style="font:inherit;color:inherit">${OLDM[m-1]}</span></b><div class="mg">${cs}</div>`; b.onclick=()=>{ CKM=[Y,m]; renderCarnet(); v.querySelector('.rcal').scrollIntoView({block:'start',behavior:'smooth'}); }; yr.appendChild(b); }
  // the booklet: two pages of eight shops
  const pgs=v.querySelector('.book .pgs'), PGN=[['食事 · 酒場',0],['喫茶 · 甘味 · 軽食',8]];
  PGN.forEach(([hd,o],pi)=>{ const pg=document.createElement('div'); pg.className='pg'; pg.innerHTML=`<header><b lang="ja">${hd}</b><span>${pi+1} / 2</span></header><div class="bx"></div><footer lang="ja">${pi?'二':'一'}</footer>`; pgs.appendChild(pg);
    SHOPS.slice(o,o+8).forEach((s,i)=>{ if(!TYPES[s[0]]) return; const got=!!(S.stamps||{})[s[0]], pc=Math.round(100*shopPct(s[0])), c=document.createElement('button'); c.className='cell'+(got?' got':'');
      c.innerHTML=`<div class="ring" lang="ja">${got?'':s[1]}</div><b>${esc(shopLabel(s))}</b><small lang="ja">${TYPES[s[0]].jp}</small><span class="pc">${pc} %</span><span class="open-words">${tr('Voir les mots →','View words →')}</span>`; pg.querySelector('.bx').appendChild(c);
      if(got){ const r=rng(77+i+pi*9), st=shopStamp(s,wide?78:66); st.style.transform=`translate(calc(-50% + ${((r()-.5)*14).toFixed(1)}px),calc(-50% + ${((r()-.5)*12).toFixed(1)}px))`; c.appendChild(st); }
      c.onclick=()=>openShop(s[0]); }); });
  const bk=v.querySelector('.book'); bk.querySelectorAll('.tabs2 button').forEach((b,i)=>b.onclick=()=>{ bk.classList.toggle('p2',i===1); bk.querySelectorAll('.tabs2 button').forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j))); });
  // milestones: five tiers each, the stamps grow bigger and finer
  const mi=v.querySelector('.miles'), Z=wide?[46,56,66,78,92]:[36,43,51,60,70], fmt=n=>n.toLocaleString(L?'en':'fr');
  tracks().forEach(([k,nm,what,cur,th],ti)=>{ const got=th.filter(x=>cur>=x).length, nx=th[got]; const d=document.createElement('div'); d.className='track';
    d.innerHTML=`<div class="th"><span class="ico2" lang="ja">${k}</span><span class="tx"><b>${nm}</b><small>${tr('palier','tier')} ${got} ${tr('sur','of')} 5 · ${fmt(cur)} ${what}</small></span>${nx?`<span class="nx">${fmt(cur)} / ${fmt(nx)}</span>`:''}</div><div class="tiers"></div>`;
    const row=d.querySelector('.tiers'); th.forEach((x,i)=>{ const c=document.createElement('div'); c.className='tier'+(i<got?' got':i===got?' next':' later'); const s=Z[i];
      if(i<got) c.appendChild(stampCanvas(k,{size:s,seed:500+ti*31+i*7,shape:['circle','circle','square','circle','square'][i],single:i===0,lw:[.05,.05,.055,.06,.07][i],weight:1.1+i*.12}));
      else c.insertAdjacentHTML('beforeend',`<div class="tph" lang="ja" style="width:${s}px;height:${s}px;font-size:${Math.round(s*.42)}px;${[2,4].includes(i)?'border-radius:0':''}">${k}</div>`);
      c.insertAdjacentHTML('beforeend',`<span class="tl">${fmt(x)}</span>${i===got?`<span class="pb"><i style="width:${Math.round(100*cur/x)}%"></i></span>`:''}`); row.appendChild(c); }); mi.appendChild(d); }); }
addEventListener('resize',()=>{ clearTimeout(renderCarnet._t); renderCarnet._t=setTimeout(()=>{ const v=document.getElementById('v-carnet'); if(v&&v.classList.contains('on')&&CKW!==DESK()) renderCarnet(); },250); });
// a special day on the calendar: the start of a solar term (with its three micro-seasons) and/or a public holiday
function openSpecial(sek,hol,Y,M,d){ const L=LANG==='en', B=document.getElementById('dlgbody'), fd=(y,m,dd)=>new Date(y,m-1,dd).toLocaleDateString(L?'en-GB':'fr-FR',{day:'numeric',month:'long'}); document.getElementById('dlgslot').innerHTML='';
  const parts=[`<p class="dt">${new Date(Y,M-1,d).toLocaleDateString(L?'en-GB':'fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>`];
  if(hol){ const h=SEASONS.hol[hol]; parts.push(`<span class="pill" lang="ja">祝日 · ${tr('jour férié','public holiday')}</span><h2 lang="ja">${hol}</h2>${h?`<div class="rd"><span lang="ja">${h[0]}</span><b>${roma(h[0])}</b></div><p class="mn">${esc(L?h[2]:h[1])}</p>`:''}${kanjiChips(hol)}${h?`<p>${esc(L?h[4]:h[3])}</p>`:''}`); }
  if(sek){ const si=SEASONS.sekki.findIndex(x=>x[0]===sek), sk=SEASONS.sekki[si], k0=SEASONS.ko[si*3], nx=SEASONS.ko[(si*3+3)%72], ey=nx[0]<k0[0]?Y+1:Y, end=new Date(ey,nx[0]-1,nx[1]-1);
    if(hol) parts.push('<hr>');
    parts.push(`<span class="pill" lang="ja">節気 · ${tr('saison solaire','solar term')} ${si+1}/24</span><h2 lang="ja">${sk[0]}</h2><div class="rd"><span lang="ja">${sk[1]}</span><b>${roma(sk[1])}</b></div><p class="mn">${esc(L?sk[3]:sk[2])}</p>
      <p class="dt">${tr('Du','From')} ${fd(Y,k0[0],k0[1])} ${tr('au','to')} ${fd(end.getFullYear(),end.getMonth()+1,end.getDate())}</p>${kanjiChips(sk[0])}
      <p>${tr('L’ancien calendrier découpe l’année en 24 saisons solaires d’environ quinze jours, chacune partagée en trois micro-saisons de cinq jours.','The old calendar splits the year into 24 solar terms of about fifteen days, each shared into three micro-seasons of five days.')}</p>
      <div class="kos">${[0,1,2].map(j=>{ const k=SEASONS.ko[si*3+j]; return `<div><small>${k[0]}/${k[1]}</small><b lang="ja">${k[2]}</b><span lang="ja">${k[3].replace(/\s+/g,'')} · ${roma(k[3])}</span><i>${esc(L?k[5]:k[4])}</i></div>`; }).join('')}</div>`); }
  B.innerHTML=`<div class="spd">${parts.join('')}</div>`; if(!dlg.open) dlg.showModal(); dlg.scrollTop=0; }
// a shop's page: its stamp, the words still to read and those already read, all clickable
function openShop(k){ const s=SHOPS.find(x=>x[0]===k), t=TYPES[k]; if(!s||!t) return; const ws=shopWords(k), miss=ws.filter(w=>!knownWord(w)), read=ws.filter(knownWord), at=(S.stamps||{})[k], pc=Math.round(100*read.length/Math.max(1,ws.length));
  const B=document.getElementById('dlgbody'); document.getElementById('dlgslot').innerHTML='';
  const wb=(w,no)=>`<button class="${no?'no':''}" data-w="${esc(w)}" lang="ja" title="${esc(WMAP[w][2])}">${esc(w)}</button>`;
  B.innerHTML=`<div class="sd"><div class="sd-top">${at?'':`<div class="ring" lang="ja">${s[1]}</div>`}<div><h2>${esc(shopLabel(s))}</h2><div class="jp" lang="ja">${t.jp}</div><p>${at?tr('Tamponné le ','Stamped on ')+new Date(at).toLocaleDateString(LANG==='en'?'en-GB':'fr-FR',{day:'numeric',month:'long',year:'numeric'}):tr('Tampon à 80 % des mots lus','Stamp at 80 % of the words read')}</p></div></div>
    <div class="sd-pc"><b>${pc} %</b><span>${read.length} ${tr('mots lus sur','words read out of')} ${ws.length}</span></div>
    ${miss.length?`<div class="lab2">${tr('À lire encore','Still to read')}</div><div class="sd-w">${miss.map(w=>wb(w,1)).join('')}</div>`:''}
    ${read.length?`<div class="lab2">${tr('Déjà lus','Already read')}</div><div class="sd-w">${read.map(w=>wb(w)).join('')}</div>`:''}
    <div class="drow">${miss.length?`<button class="btn k" id="sdrev">${tr('Réviser les','Review the')} ${miss.length} ${tr('restants','remaining')}</button>`:''}<button class="btn r" id="sdmenu">${tr('Lire un menu de ce type','Read a menu of this kind')}</button></div></div>`;
  if(at) B.querySelector('.sd-top').prepend(shopStamp(s,104));
  B.querySelectorAll('.sd-w button').forEach(b=>b.onclick=()=>openWord(b.dataset.w));
  const rv=B.querySelector('#sdrev'); if(rv) rv.onclick=()=>{ miss.forEach(w=>addReview(firstId(w))); dlg.close(); toast(tr(`${miss.length} mots ajoutés aux révisions`,`${miss.length} words added to the reviews`)); location.hash='revisions'; };
  B.querySelector('#sdmenu').onclick=()=>{ dlg.close(); location.hash='menu'; setTimeout(()=>{ const mt=document.getElementById('mtype'); if(mt){ mt.value=k; genMenu(); } },60); };
  if(!dlg.open) dlg.showModal(); dlg.scrollTop=0; }
document.getElementById('stampbtn').onclick=()=>{ if(dlg.open) dlg.close(); location.hash='carnet'; };
document.getElementById('credbtn').onclick=()=>{ document.getElementById('dlgslot').innerHTML=''; const rd=reviewDays(); let rr=0, rs=0; Object.values(S.days||{}).forEach(v=>{ rr+=v[0]; rs+=v[1]; });
  const nw=WORDS.filter(w=>knownWord(w[0])).length, nst=Object.keys(S.stamps||{}).length, nfav=Object.values(S.favorites||{}).filter(f=>f.on).length;
  const row=(ico,t,sub,id,tag='button',chev='→')=>`<${tag} class="row2"${id?` id="${id}"`:''}><span class="ico" lang="ja">${ico}</span><span class="tx"><b>${t}</b>${sub?`<small>${sub}</small>`:''}</span>${chev?`<span class="chev" aria-hidden="true">${chev}</span>`:''}</${tag}>`;
  const sw=(ico,t,sub,id,on)=>`<label class="row2"><span class="ico" lang="ja">${ico}</span><span class="tx"><b>${t}</b>${sub?`<small>${sub}</small>`:''}</span><input type="checkbox" class="swi" id="${id}"${on?' checked':''}></label>`;
  document.getElementById('dlgbody').innerHTML=`<div class="ipan">
  <div class="card2"><div class="stats3"><div><b>${rd.size}<small>${tr('j','d')}</small></b><span><em lang="ja">日</em>${tr('révisés','reviewed')}</span></div><div><b>${nw}</b><span><em lang="ja">語</em>${tr('mots','words')}</span></div><div><b>${rs?Math.round(100*rr/rs):'–'}${rs?'<small>%</small>':''}</b><span><em lang="ja">正</em>${tr('justes','right')}</span></div></div>
   <button class="row2" id="icarnet"><span class="mini"></span><span class="tx"><b>${tr('Carnet de tampons','Stamp book')}</b><small>${nst} ${nst>1?tr('boutiques','shops'):tr('boutique','shop')} · ${rd.size} ${rd.size>1?tr('jours','days'):tr('jour','day')}</small></span><span class="chev" aria-hidden="true">→</span></button>
   ${row('星',tr('Mes favoris','Saved words'),nfav?`${nfav} ${nfav>1?tr('mots','words'):tr('mot','word')}`:'','settings-favorites')}</div>
  <div class="lab2">${tr('Sauvegarde','Backup')}</div>
  <div class="card2"><div id="synchost"></div>
   <details class="xfer"><summary class="row2"><span class="ico" lang="ja">移</span><span class="tx"><b>${tr('Transférer par code','Transfer with a code')}</b><small>${tr('sans compte','no account needed')}</small></span><span class="chev" aria-hidden="true">›</span></summary><div class="moreb">
   <p style="margin:0">${tr('Sans compte, la progression reste dans ce navigateur. Pour la passer à un autre appareil, copiez le code ici et collez-le là-bas.','Without an account progress stays in this browser. To move it to another device, copy the code here and paste it there.')}</p>
   <div class="row"><button class="btn k" id="pcopy">${tr('Copier le code','Copy the code')}</button><button class="btn" id="pdl"${document.querySelector('link[rel=manifest]')?'':' hidden'}>${tr('Télécharger','Download')}</button></div>
   <textarea class="field" id="pcode" rows="3" readonly hidden style="width:100%;font-family:var(--f-mono);font-size:14px"></textarea>
   <textarea class="field" id="ppaste" rows="3" placeholder="${tr('Collez un code ici…','Paste a code here…')}" style="width:100%;font-family:var(--f-mono);font-size:14px"></textarea>
   <div class="row"><button class="btn" id="pimp">${tr('Importer','Import')}</button><label class="btn ghost" style="cursor:pointer">${tr('ou un fichier…','or a file…')}<input type="file" id="pfile" accept=".json,.txt,application/json" hidden></label></div>
   <p class="hint" id="pmsg" style="margin:0;padding:0" aria-live="polite"></p></div></details></div>
  <div class="lab2">${tr('Application','App')}</div>
  <div class="card2"><div id="insthost"></div>${row('案',tr('Rejouer le tutoriel','Replay the tutorial'),'','otour')}</div>
  <div class="lab2">${tr('Réglages','Settings')}</div>
  <div class="card2">${sw('鈴',tr('Sons','Sounds'),'','sndcb',SOUND_ON())}
   <div class="vol"><span lang="ja" aria-hidden="true">音</span><input type="range" id="volr" min="0" max="1" step="0.05" value="${VOL()}" aria-label="${tr('Volume','Volume')}"><span id="volv">${Math.round(VOL()*100)}</span></div>
   ${'<label class="row2"><span class="ico" lang="ja">休</span><span class="tx"><b>'+tr('Veille visuelle','Rest screen')+'</b><small>'+tr('après une période sans interaction','after inactivity')+'</small></span><select id="idledelay" aria-label="'+tr('Délai de veille','Rest timeout')+'">'+[[0,tr('Désactivée','Off')],[60000,tr('1 minute','1 minute')],[180000,tr('3 minutes','3 minutes')]].map(([v,t])=>'<option value="'+v+'"'+(Rest.delay(lsGet('menyomi.idle'))===v?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'}
   ${sw('絵',tr('Dessins à l’encre','Ink drawings'),tr('pendant la veille de l’écran','while the screen rests'),'drawcb',DRAW_ON())}
   ${'wakeLock' in navigator?sw('灯',tr('Écran toujours allumé','Keep screen on'),'','awakecb',KEEP_ON()):''}
   ${'vibrate' in navigator?sw('振',tr('Vibrations','Vibrations'),tr('bonne et mauvaise réponse','right and wrong answers'),'vibcb',VIB_ON()):''}<div id="remhost"></div></div>
  <div class="foot"><div class="who"><b>MENYOMI</b><span class="jp" lang="ja">めん読み</span><span>${tr('Fait par','Made by')} <u>${tr('Charles « istallri »','Charles “istallri”')}</u></span></div>
   <details><summary>${tr('Crédits','Credits')}</summary><ul>
   <li>${tr('Tracés','Strokes')} : <a href="https://kanjivg.tagaini.net" target="_blank" rel="noopener">KanjiVG</a> © Ulrich Apel, CC BY-SA 3.0</li><li>${tr('Sens et lectures','Meanings and readings')} : KANJIDIC2 (EDRDG), CC BY-SA 4.0</li>
   <li>Plamondon, Sigma-Lognormal ; Berio, Fol Leymarie, Plamondon, IGS 2017</li><li>${tr('Lumière inspirée de','Light inspired by')} sunlit (Jacky Zhao)</li><li>${tr('Voix','Voices')} : VOICEVOX:No.7, VOICEVOX Nemo</li><li>${tr('Photos des plats','Dish photos')} : Wikimedia Commons, <button type="button" class="linkbtn" id="phcredbtn">${tr('auteurs et licences','authors and licences')}</button></li><li>Archivo, IBM Plex Mono, Zen Kaku Gothic New, Klee One, Yomogi (OFL)</li></ul></details>
   <span class="mono" style="font-size:14px">Version __BUILD__</span></div></div>`;
  const B=document.getElementById('dlgbody'); { const mm=B.querySelector('.mini'), got=SHOPS.filter(s=>(S.stamps||{})[s[0]]).sort((a,b)=>S.stamps[b[0]]-S.stamps[a[0]]).slice(0,3);
    if(got.length) got.forEach(s=>mm.appendChild(shopStamp(s,44))); else mm.innerHTML='<span class="e" lang="ja">帳</span>'; }
  B.querySelector('#icarnet').onclick=()=>{ dlg.close(); location.hash='carnet'; };
  B.querySelector('#settings-favorites').onclick=()=>{dlg.close();vTab='favorites';location.hash='vocab';renderVocab();}; bindProgress(B); renderInstall(B.querySelector('#insthost')); renderReminder(B.querySelector('#remhost'));
  { const vr=B.querySelector('#volr'); vr.oninput=()=>{ lsSet('menyomi.vol',vr.value); B.querySelector('#volv').textContent=Math.round(vr.value*100); }; vr.onchange=()=>playFx(true); }
  B.querySelector('#idledelay').onchange=e=>{lsSet('menyomi.idle',e.target.value);dispatchEvent(new Event('menyomi:restchange'));};
  B.querySelector('#drawcb').onchange=e=>lsSet('menyomi.dessins',e.target.checked?'1':'0');
  { const ak=B.querySelector('#awakecb'); if(ak) ak.onchange=e=>{ lsSet('menyomi.eveil',e.target.checked?'1':'0'); dispatchEvent(new Event('menyomi:restchange')); }; }
  B.querySelector('#sndcb').onchange=e=>{ lsSet('menyomi.snd',e.target.checked?'1':'0'); if(e.target.checked) playFx(true); };
  { const vb=B.querySelector('#vibcb'); if(vb) vb.onchange=e=>{ lsSet('menyomi.vib',e.target.checked?'1':'0'); if(e.target.checked) try{ navigator.vibrate(18); }catch(err){} }; }
  { const h=B.querySelector('#synchost'); renderSync(h); const un=SYNC.sub(()=>renderSync(h)); dlg.addEventListener('close',un,{once:true}); } B.querySelector('#otour').onclick=()=>{ dlg.close(); openTour(); }; { const pb=B.querySelector('#phcredbtn'); if(pb) pb.onclick=photoCredits; } dlg.showModal(); };

