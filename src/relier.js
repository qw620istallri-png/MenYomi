// Matching rounds (« relier »): four learned words that look alike, linked by their handwritten form, romaji and meaning.
// Two gestures take turns: trios of chits to tap (A) and paper tags to hang under the strips of a wooden wall menu (C).
// A round slips into the reviews every REL_EVERY graded cards once four words with kanji have been learned.
var REL_EVERY=12, RELN=0;
const relRo=w=>toRomaji(w[1]);
function relLearned(){ return WORDS.filter(w=>hasKanji(w[0])&&!isPhrase(w[0])&&CARDS.includes('r:'+w[0])&&S.cards['r:'+w[0]]&&S.cards['r:'+w[0]].reps>0); }
function relDue(w){ return Math.min(...['r:','m:'].map(p=>S.cards[p+w[0]]?S.cards[p+w[0]].due:Infinity)); }
// a due word anchors the round; the others share a kanji, a length or an ending with it, so each link has to be known
function relierWords(r,now=Date.now(),nextId='',unseen=()=>true){
  // Protect upcoming unaided retrieval from answer cues.
  const L=relLearned().filter(w=>!nextId||(w[0]!==nextId.slice(2)&&unseen('r:'+w[0])&&
    !RECENT.some(id=>id.slice(2)===w[0])&&
    !['r:','p:','k:'].some(p=>S.cards[p+w[0]]?.due<=now+20*MIN)&&!S.cards['m:'+w[0]]?.confirm)); if(L.length<4) return null;
  const due=L.filter(w=>relDue(w)<=now), anchor=(due.length?due:L)[Math.floor(r()*(due.length||L.length))];
  const ks=new Set([...anchor[0]].filter(isKanji)), ar=relRo(anchor), n=[...anchor[0]].length, sc=new Map();
  L.forEach(w=>sc.set(w,[...w[0]].filter(c=>ks.has(c)).length*3+([...w[0]].length===n?1:0)+(relRo(w).slice(-3)===ar.slice(-3)?2:0)+(relDue(w)<=now?1:0)+r()*1.5));
  const out=[anchor];
  for(const w of L.filter(w=>w!==anchor).sort((a,b)=>sc.get(b)-sc.get(a))){ if(out.some(o=>o[2]===w[2]||o[1]===w[1]||relRo(o)===relRo(w))) continue; out.push(w); if(out.length===4) break; }
  return out.length===4? out : null; }
// Matching tests recognition. A correct link never completes a free reading.
function relierResult(words,rBad,mBad,now=Date.now(),choices={}){
  rollDay();
  let budget=Math.max(0,revCap()-revsToday());
  const changes=[];
  words.forEach((w,i)=>{
    const reading='r:'+w[0],meaning='m:'+w[0];
    if(rBad[i]&&S.cards[reading]) changes.push([reading,false]);
    const m=S.cards[meaning];
    if(m&&mBad[i]) changes.push([meaning,false]);
    else if(m&&!m.confirm&&m.due<=now) changes.push([meaning,true]);
  });
  const done=changes.sort((a,b)=>Number(a[1])-Number(b[1])||S.cards[a[0]].due-S.cards[b[0]].due)
    .filter(([id])=>{
      if(S.todayIds.includes(id)||dayKey(S.cards[id].introduced||0)===today()) return true;
      if(!budget) return false;
      budget--;return true;
    });
  // Even a practice-only round supersedes the previous undo action.
  LAST_GRADE=null;
  if(!done.length) return done;
  rememberGrade(null);
  LAST_GRADE.round=done.map(([id])=>({id,counted:!S.todayIds.includes(id)}));
  for(const [id,ok] of done){
    const previous=S.cards[id];
    S.cards[id]=schedule(previous,ok?2:0);
    Adaptive.record(S.cards[id],previous,{mode:'match',ok,wrong:choices[id]});

    if(!S.todayIds.includes(id)){ S.todayIds.push(id); logDay(ok,id); }
  }
  for(const entry of LAST_GRADE.round) entry.at=S.cards[entry.id].at;
  Progress.trimTrace(S);store.set(SKEY,S);
  return done;
}
function relierKind(){ const k=lsGet('menyomi.relk')==='A'?'C':'A'; lsSet('menyomi.relk',k); return k; }
function showRelier(el,words,kind=relierKind()){
  const r=rng(newSeed()), shuf=a=>shuffle(r,a.slice()), rBad=[0,0,0,0], mBad=[0,0,0,0];
  const choices={};
  const COL={w:'字',r:'読',m:'意'}, txt=(k,i)=>k==='r'?relRo(words[i]):cueMeaning(words[i]), rot=()=>((r()-.5)*2.4).toFixed(2)+'deg';
  el.innerHTML=`<div class="rel rel-${kind}" id="relb"></div><div class="relend" id="relend" hidden></div>`;
  const box=el.querySelector('#relb'), end=el.querySelector('#relend'), paper=`url(${surfaceURL('washi')})`; let checked=false;
  const hintKey='menyomi.gesture.'+kind;
  if(!lsGet(hintKey)){
    const hint=document.createElement('p');hint.className='relhint';
    hint.textContent=kind==='A'?tr('Choisis un mot, sa lecture et son sens.','Pick a word, its reading and its meaning.'):
      tr('Choisis une étiquette puis son plat, ou glisse-la sur le bois.','Select a tag and its dish, or drag it onto the board.');
    el.prepend(hint);
  }
  const stamp=(host,i)=>{ const s=stampCanvas('正',{size:PHONE()?32:38,seed:77+i*13,rot:-.3+r()*.25,font:1,kf:.58}); s.classList.add('relst','stland'); host.appendChild(s); };
  const shake=e=>{ e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); setTimeout(()=>e.classList.remove('no'),700); };
  // nothing is checked before every link is placed, so the last word is never filled in by elimination alone
  // once every link is placed the round checks itself, after a short beat so the last link is seen landing
  const ready=on=>{ if(checked||!on) return; clearTimeout(box._chk); box._chk=setTimeout(()=>{ if(!checked&&complete()) check(); },matchMedia('(prefers-reduced-motion: reduce)').matches?0:350); };
  let complete=()=>false;
  // tiles glide to their new place (rows lined up by word after the check)
  const regroup=(cols,order)=>{ const still=matchMedia('(prefers-reduced-motion: reduce)').matches, all=cols.flatMap(c=>[...c.querySelectorAll('.reltile')]), before=new Map(all.map(t=>[t,t.getBoundingClientRect()]));
    cols.forEach(c=>order.forEach(i=>c.appendChild(c.querySelector(`.reltile[data-i="${i}"]`))));
    if(!still) all.forEach(t=>{ const a=before.get(t), b=t.getBoundingClientRect(); if(a.top!==b.top||a.left!==b.left) t.animate([{translate:`${a.left-b.left}px ${a.top-b.top}px`},{translate:'0 0'}],{duration:420,easing:'cubic-bezier(.2,.8,.3,1)'}); }); };
  const finish=()=>{ if(!box.isConnected||!el.contains(box)||!document.getElementById('v-revisions').classList.contains('on'))return; relierResult(words,rBad,mBad,Date.now(),choices); Study.expose(words.map(w=>w[0])); lsSet(hintKey,'1'); el.querySelector('.relhint')?.remove(); renderStats(); const ok=words.filter((_,i)=>!rBad[i]&&!mBad[i]).length; buzz(ok===4);
    end.hidden=false; end.innerHTML=`<p>${ok} / 4<small>${ok===4?tr('sans erreur','no mistakes'):tr(`${4-ok} à revoir`,`${4-ok} to review`)}</small></p><button class="btn k" id="relgo">${tr('Suivant','Next')} <span aria-hidden="true">→</span></button>`;
    box.querySelectorAll('.bad,.no').forEach(t=>t.classList.remove('bad','no'));
    const missed=words.filter((_,i)=>rBad[i]||mBad[i]);
    if(missed.length){
      const recap=document.createElement('aside');recap.className='ink-note rel-recap';
      recap.innerHTML='<small>'+tr('À retenir','Remember')+'</small>'+missed.map(w=>
        `<div><b lang="ja">${esc(w[0])}</b> <span>${esc(relRo(w))} · ${esc(w[2])}</span>${sayBtn(w[0],w[1])}</div>`).join('');
      end.before(recap);
    }
    const undo=document.getElementById('undo-grade');
    if(undo&&LAST_GRADE?.round)end.insertBefore(undo,end.lastElementChild);
    const go=end.querySelector('#relgo'); go.onclick=()=>{ cancelAuto(); swapCard(); }; go.focus({preventScroll:true});
    if(PHONE()||missed.length)end.scrollIntoView({block:'nearest'});
    // like the other cards, the next one comes by itself once the rows have lined up; longer when there is something to look at, a tap anywhere stops it
    const tok=cardShownAt; cancelAuto(); go.classList.add('gonext','auto'); go.style.setProperty('--automs',(ok===4?1900:4500)+'ms');
    autoT=setTimeout(()=>{ autoT=null; if(cardShownAt===tok&&document.body.contains(go)&&!document.getElementById('dlg').open) go.click(); },(ok===4?1900:4500)+450); };
  const ink=(cv,i,o)=>{ const W=o.W, H=o.H, n=[...words[i][0]].length, v=o.v; const size=Math.floor(v? Math.min(W*.74,H*.86/(n*.95+.3)) : Math.min(H*.7,W*.88/(n*.95+.3)));
    textCanvas(cv,words[i][0],{seed:newSeed(),writer:makeWriter(rng(newSeed()),pick(r,['kaisho','hurry','gyosho']),'brush'),size:Math.max(18,size),vertical:v,surface:o.surface||'washi',transparent:!o.surface,pad:.12,minW:o.minW,minH:o.minH,valign:o.surface?'start':undefined}); };
  let check;
  if(kind==='A'){
    const ords=[['w','r','m'],['m','w','r'],['r','m','w']], ord=ords[Math.floor(r()*3)], wd={w:'.72fr',r:'1.1fr',m:'1.2fr'};
    box.innerHTML=`<div class="relcols" style="grid-template-columns:${ord.map(k=>`minmax(0,${wd[k]})`).join(' ')}">${ord.map(k=>`<div class="relcol"><b class="relhd" lang="ja">${COL[k]}</b>${shuf([0,1,2,3]).map(i=>`<button class="reltile ${k}" data-c="${k}" data-i="${i}" style="--rot:${rot()};background-image:${paper}"${k==='w'?` lang="ja" aria-label="${esc(words[i][0])}"`:''}>${k==='w'?'<canvas></canvas>':esc(txt(k,i))}</button>`).join('')}</div>`).join('')}</div>`;
    requestAnimationFrame(()=>box.querySelectorAll('.reltile.w').forEach(t=>ink(t.querySelector('canvas'),+t.dataset.i,{W:t.clientWidth-8,H:t.clientHeight-8,v:PHONE()||t.clientHeight>t.clientWidth*1.1})));
    const pickd={}, trios=[null,null,null,null], tile=(k,i)=>box.querySelector(`.reltile[data-c="${k}"][data-i="${i}"]`);
    const updateTiles=()=>box.querySelectorAll('.reltile').forEach(t=>t.setAttribute('aria-pressed',String(t.classList.contains('sel')||t.classList.contains('linked'))));
    box.addEventListener('click',()=>queueMicrotask(updateTiles));
    const unlink=s=>{ Object.values(trios[s]).forEach(t=>{ t.classList.remove('linked'); t.style.removeProperty('--tint'); delete t.dataset.t; }); trios[s]=null; };
    box.onclick=e=>{ const t=e.target.closest('.reltile'); if(!t||checked) return; const k=t.dataset.c;
      if(t.dataset.t){ unlink(+t.dataset.t); ready(false); return; }
      if(pickd[k]===t){ t.classList.remove('sel'); delete pickd[k]; return; }
      if(pickd[k]) pickd[k].classList.remove('sel'); pickd[k]=t; t.classList.add('sel'); if(Object.keys(pickd).length<3) return;
      const s=trios.indexOf(null); trios[s]={...pickd}; Object.values(pickd).forEach(x=>{ x.classList.remove('sel'); x.classList.add('linked'); x.dataset.t=s; x.style.setProperty('--tint',`var(--rl${s})`); });
      Object.keys(pickd).forEach(k=>delete pickd[k]); ready(!trios.includes(null)); };
    complete=()=>!trios.includes(null);
    check=()=>{ checked=true; end.hidden=true;
      trios.forEach((tr3,s)=>{ const i=+tr3.w.dataset.i; rBad[i]=+(+tr3.r.dataset.i!==i); mBad[i]=+(+tr3.m.dataset.i!==i);
        if(rBad[i])choices['r:'+words[i][0]]=words[+tr3.r.dataset.i][0];
        if(mBad[i])choices['m:'+words[i][0]]=words[+tr3.m.dataset.i][0];
        if(!rBad[i]&&!mBad[i]){ Object.values(tr3).forEach(x=>x.classList.add('done')); stamp(tr3.m,s); }
        else [rBad[i]&&tr3.r,mBad[i]&&tr3.m].filter(Boolean).forEach(x=>{ x.classList.add('bad'); shake(x); }); });
      // then every tile takes the colour of its own word and the columns line up, one word per row
      setTimeout(()=>{ trios.forEach((tr3,s)=>{ const i=+tr3.w.dataset.i; ['r','m'].forEach(k=>tile(k,i).style.setProperty('--tint',`var(--rl${s})`)); }); box.classList.add('shown');
        const cols=[...box.querySelectorAll('.relcol')], wcol=cols.find(c=>c.querySelector('.reltile.w')); regroup(cols,[...wcol.querySelectorAll('.reltile')].map(t=>t.dataset.i)); finish(); },rBad.some(Boolean)||mBad.some(Boolean)?900:300); };
    return; }
  // C · the wall: strips are written on paper pinned to a wooden board, tags wait on the counter below
  const order=shuf([0,1,2,3]), tags=shuf([0,1,2,3].flatMap(i=>[['r',i],['m',i]]));
  box.innerHTML=`<div class="relwall"><canvas class="relwood" aria-hidden="true"></canvas>${order.map(i=>`<div class="relstrip" data-i="${i}"><button type="button" class="reltz" style="--rot:${rot()}" lang="ja" aria-label="${esc(words[i][0])}"><canvas></canvas></button><div class="relslot" data-c="r" data-i="${i}" lang="ja">読</div><div class="relslot" data-c="m" data-i="${i}" lang="ja">意</div></div>`).join('')}</div>
    <div class="reltray">${tags.map(([k,i])=>`<button class="reltag ${k}" data-c="${k}" data-i="${i}" style="--rot:${rot()};background-image:${paper}">${esc(txt(k,i))}</button>`).join('')}</div>`;
  box.querySelector('.relwall').classList.toggle('widewords',words.some(w=>relRo(w).length>10||cueMeaning(w).length>26));
  requestAnimationFrame(()=>{ const wall=box.querySelector('.relwall'), wc=box.querySelector('.relwood'); wc.width=wall.clientWidth*DPR; wc.height=wall.clientHeight*DPR; fillSurface(wc.getContext('2d'),'wood',wc.width,wc.height);
    box.querySelectorAll('.reltz').forEach(z=>ink(z.querySelector('canvas'),+z.parentElement.dataset.i,{W:z.clientWidth,H:z.clientHeight-26,v:true,surface:'kinari',minW:z.clientWidth,minH:z.clientHeight})); });
  const tray=box.querySelector('.reltray'), slots=[...box.querySelectorAll('.relslot')];
  let drag=null, sel=null, ghost=null, hot=null;
  const select=tag=>{
    if(sel){sel.classList.remove('sel');sel.setAttribute('aria-pressed','false');}
    sel=tag===sel?null:tag;
    if(sel){
      sel.classList.add('sel');sel.setAttribute('aria-pressed','true');
      if(PHONE()&&box.querySelector('.relwall').getBoundingClientRect().top<50)
        box.querySelector('.relwall').scrollIntoView({block:'center'});
    }
  };
  // dropping anywhere in a strip's column counts: the tag goes to that strip's slot of its own kind (reading or meaning)
  const slotAt=(x,y,tag)=>{ if(!tag) return null; const w=box.querySelector('.relwall').getBoundingClientRect(); if(y<w.top-16||y>w.bottom+12) return null;
    const st=[...box.querySelectorAll('.relstrip')].find(s=>{ const b=s.getBoundingClientRect(); return x>=b.left-5&&x<=b.right+5&&y>=b.top-16&&y<=b.bottom+12; }); return st&&st.querySelector(`.relslot[data-c="${tag.dataset.c}"]`); };
  const toTray=tag=>{ const sl=tag.parentElement; tray.appendChild(tag); tag.classList.remove('sel'); if(sl&&sl.classList.contains('relslot')){ sl.classList.remove('full'); sl.textContent=COL[sl.dataset.c]; } };
  complete=()=>slots.every(s=>s.querySelector('.reltag'));
  const placed=()=>ready(complete());
  const place=(tag,slot)=>{ if(!slot||slot===tag.parentElement) return; if(slot.dataset.c!==tag.dataset.c){ shake(tag); return; }
    const old=slot.querySelector('.reltag'); if(old) toTray(old); if(tag.parentElement.classList.contains('relslot')) toTray(tag);
    if(VIB_ON()&&navigator.vibrate&&matchMedia('(pointer:coarse)').matches)navigator.vibrate(8);
    select(null);slot.textContent=''; slot.classList.add('full'); slot.appendChild(tag); tag.classList.remove('sel'); placed(); };
  box.onpointerdown=e=>{ const t=e.target.closest('.reltag'); if(!t||checked) return; drag={t,x:e.clientX,y:e.clientY,moved:false}; t.setPointerCapture(e.pointerId); };
  box.onpointermove=e=>{ if(!drag) return; if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){ drag.moved=true; ghost=drag.t.cloneNode(true); ghost.classList.add('relghost'); document.body.appendChild(ghost); drag.t.style.opacity='.25'; }
    if(!drag.moved) return; ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; const s=slotAt(e.clientX,e.clientY,drag.t); if(s!==hot){ if(hot) hot.classList.remove('hot'); hot=s; if(hot) hot.classList.add('hot'); } };
  const stop=()=>{ if(ghost) ghost.remove(); ghost=null; if(hot) hot.classList.remove('hot'); hot=null; if(drag) drag.t.style.opacity=''; };
  box.onpointerup=e=>{ if(checked) return;
    if(!drag){ const sl=sel&&slotAt(e.clientX,e.clientY,sel); if(sl){ place(sel,sl); } return; }
    const d=drag; stop(); drag=null;
    if(d.moved){ select(null); const s=slotAt(e.clientX,e.clientY,d.t); if(s) place(d.t,s); else if(d.t.parentElement!==tray){ toTray(d.t); placed(); } return; }
    if(d.t.parentElement!==tray){ toTray(d.t); placed(); return; }
    select(d.t); };
  box.onclick=e=>{
    if(e.detail||checked)return;
    const tag=e.target.closest('.reltag'),dest=e.target.closest('.relstrip');
    if(tag&&tag.parentElement===tray){
      select(tag);
      if(sel)box.querySelector('.reltz').focus();
    }else if(dest&&sel){
      place(sel,dest.querySelector('.relslot[data-c="'+sel.dataset.c+'"]'));
      tray.querySelector('.reltag')?.focus();
    }else if(tag){toTray(tag);placed();tag.focus();}
  };
  box.onkeydown=e=>{if(e.key==='Escape'&&sel){sel.focus();select(null);}};
  box.onpointercancel=()=>{ stop(); drag=null; };
  check=()=>{ checked=true; end.hidden=true; const wrong=[];
    slots.forEach(s=>{ const t=s.querySelector('.reltag'), i=+s.dataset.i; t.classList.add('on'); if(+t.dataset.i!==i){ choices[s.dataset.c+':'+words[i][0]]=words[+t.dataset.i][0]; (s.dataset.c==='r'?rBad:mBad)[i]=1; t.classList.add('bad'); shake(t); wrong.push(t); } });
    box.querySelectorAll('.relstrip').forEach((st,s)=>{ const i=+st.dataset.i; if(!rBad[i]&&!mBad[i]){ const z=st.querySelector('.reltz'); z.classList.add('done'); z.style.setProperty('--tint',`var(--rl${s})`); stamp(z,s); } });
    // Move misplaced tags to their correct slots; remove error marks after settling.
    setTimeout(()=>{ wrong.forEach(t=>{ const s=box.querySelector(`.relslot[data-c="${t.dataset.c}"][data-i="${t.dataset.i}"]`); s.textContent=''; s.appendChild(t); }); finish(); },wrong.length?1000:300); };
}
