// Matching rounds (« relier »): four learned words that look alike, linked by their handwritten form, romaji and meaning.
// Two gestures take turns: trios of chits to tap (A) and paper tags to hang under the strips of a wooden wall menu (C).
// A round slips into the reviews every REL_EVERY graded cards once four words with kanji have been learned.
var REL_EVERY=12, RELN=0;
const relRo=w=>toRomaji(w[1]);
function relLearned(){ return WORDS.filter(w=>hasKanji(w[0])&&!isPhrase(w[0])&&CARDS.includes('r:'+w[0])&&S.cards['r:'+w[0]]&&S.cards['r:'+w[0]].reps>0); }
function relDue(w){ return Math.min(...['r:','m:'].map(p=>S.cards[p+w[0]]?S.cards[p+w[0]].due:Infinity)); }
// a due word anchors the round; the others share a kanji, a length or an ending with it, so each link has to be known
function relierWords(r,now=Date.now()){ const L=relLearned(); if(L.length<4) return null;
  const due=L.filter(w=>relDue(w)<=now), anchor=(due.length?due:L)[Math.floor(r()*(due.length||L.length))];
  const ks=new Set([...anchor[0]].filter(isKanji)), ar=relRo(anchor), n=[...anchor[0]].length, sc=new Map();
  L.forEach(w=>sc.set(w,[...w[0]].filter(c=>ks.has(c)).length*3+([...w[0]].length===n?1:0)+(relRo(w).slice(-3)===ar.slice(-3)?2:0)+(relDue(w)<=now?1:0)+r()*1.5));
  const out=[anchor];
  for(const w of L.filter(w=>w!==anchor).sort((a,b)=>sc.get(b)-sc.get(a))){ if(out.some(o=>o[2]===w[2]||o[1]===w[1]||relRo(o)===relRo(w))) continue; out.push(w); if(out.length===4) break; }
  return out.length===4? out : null; }
// a word matched without a slip counts as a good review of its due cards; a word confused twice comes back to be relearned
function relierResult(words,errs,now=Date.now()){ const done=[];
  words.forEach((w,i)=>{ const ids=['r:'+w[0],'m:'+w[0]].filter(id=>S.cards[id]);
    if(errs[i]>=2){ const id=S.cards['m:'+w[0]]?'m:'+w[0]:'r:'+w[0]; S.cards[id]={...schedule(S.cards[id],0),introduced:S.cards[id].introduced}; done.push([id,false]); }
    else if(!errs[i]) ids.filter(id=>S.cards[id].due<=now).forEach(id=>{ S.cards[id]={...schedule(S.cards[id],2),introduced:S.cards[id].introduced}; done.push([id,true]); }); });
  done.forEach(([id,ok])=>{ if(S.cards[id].introduced===undefined) delete S.cards[id].introduced; if(!S.todayIds.includes(id)){ S.todayIds.push(id); logDay(ok,id); } });
  store.set(SKEY,S); return done; }
function relierKind(){ const k=lsGet('menyomi.relk')==='A'?'C':'A'; lsSet('menyomi.relk',k); return k; }
function showRelier(el,words,kind=relierKind()){
  const r=rng(newSeed()), shuf=a=>shuffle(r,a.slice()), errs=[0,0,0,0]; let found=0;
  const COL={w:'字',r:'読',m:'意'}, txt=(k,i)=>k==='r'?relRo(words[i]):words[i][2], rot=()=>((r()-.5)*2.4).toFixed(2)+'deg';
  el.innerHTML=`<div class="cardhead"><span class="pill">${tr('Relier','Match')}</span><span class="reldots" aria-hidden="true">${words.map(()=>'<i></i>').join('')}</span></div><div class="rel rel-${kind}" id="relb"></div><div class="relend" id="relend" hidden></div>`;
  const box=el.querySelector('#relb'), dots=[...el.querySelectorAll('.reldots i')], paper=`url(${surfaceURL('washi')})`;
  const stamp=(host,i)=>{ const s=stampCanvas('正',{size:PHONE()?32:38,seed:77+i*13,rot:-.3+r()*.25,font:1,kf:.58}); s.classList.add('relst','stland'); host.appendChild(s); };
  const hit=i=>{ dots[found].classList.add('on'); dots[found].textContent='正'; found++; buzz(true);
    if(found<4) return; relierResult(words,errs); const n=errs.filter(Boolean).length, end=el.querySelector('#relend');
    end.hidden=false; end.innerHTML=`<p>4 / 4<small>${n?tr(`${n} mot${n>1?'s':''} confondu${n>1?'s':''}`,`${n} word${n>1?'s':''} mixed up`):tr('sans erreur','no mistakes')}</small></p><button class="btn k" id="relgo">${tr('Suivant','Next')} <span aria-hidden="true">→</span></button>`;
    const go=end.querySelector('#relgo'); go.onclick=()=>swapCard(); go.focus({preventScroll:true}); };
  const miss=(els,idx)=>{ new Set(idx).forEach(i=>errs[i]++); els.forEach(e=>{ e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); setTimeout(()=>e.classList.remove('no'),700); }); buzz(false); };
  const ink=(cv,i,o)=>{ const W=o.W, H=o.H, n=[...words[i][0]].length, v=o.v; const size=Math.floor(v? Math.min(W*.74,H*.86/(n*.95+.3)) : Math.min(H*.7,W*.88/(n*.95+.3)));
    textCanvas(cv,words[i][0],{seed:newSeed(),writer:makeWriter(rng(newSeed()),pick(r,['kaisho','hurry','gyosho']),'brush'),size:Math.max(18,size),vertical:v,surface:o.surface||'washi',transparent:!o.surface,pad:.12,minW:o.minW,minH:o.minH,valign:o.surface?'start':undefined}); };
  if(kind==='A'){
    const ords=[['w','r','m'],['m','w','r'],['r','m','w']], ord=ords[Math.floor(r()*3)], wd={w:'.72fr',r:'1.1fr',m:'1.2fr'};
    box.innerHTML=`<div class="relcols" style="grid-template-columns:${ord.map(k=>`minmax(0,${wd[k]})`).join(' ')}">${ord.map(k=>`<div class="relcol"><b class="relhd" lang="ja">${COL[k]}</b>${shuf([0,1,2,3]).map(i=>`<button class="reltile ${k}" data-c="${k}" data-i="${i}" style="--rot:${rot()};background-image:${paper}"${k==='w'?` lang="ja" aria-label="${esc(words[i][0])}"`:''}>${k==='w'?'<canvas></canvas>':esc(txt(k,i))}</button>`).join('')}</div>`).join('')}</div>`;
    requestAnimationFrame(()=>box.querySelectorAll('.reltile.w').forEach(t=>ink(t.querySelector('canvas'),+t.dataset.i,{W:t.clientWidth-8,H:t.clientHeight-8,v:PHONE()||t.clientHeight>t.clientWidth*1.1})));
    const pickd={};
    box.onclick=e=>{ const t=e.target.closest('.reltile'); if(!t||t.classList.contains('done')) return; const k=t.dataset.c;
      if(pickd[k]===t){ t.classList.remove('sel'); delete pickd[k]; return; }
      if(pickd[k]) pickd[k].classList.remove('sel'); pickd[k]=t; t.classList.add('sel'); if(Object.keys(pickd).length<3) return;
      const sel=Object.values(pickd), idx=sel.map(x=>+x.dataset.i); sel.forEach(x=>x.classList.remove('sel'));
      if(idx.every(i=>i===idx[0])){ sel.forEach(x=>{ x.classList.add('done'); x.style.setProperty('--tint',`var(--rl${found})`); }); stamp(pickd.m,found); hit(idx[0]); }
      else miss(sel,idx);
      Object.keys(pickd).forEach(k=>delete pickd[k]); };
    return; }
  // C · the wall: strips are written on paper pinned to a wooden board, tags wait on the counter below
  const order=shuf([0,1,2,3]), tags=shuf([0,1,2,3].flatMap(i=>[['r',i],['m',i]]));
  box.innerHTML=`<div class="relwall"><canvas class="relwood" aria-hidden="true"></canvas>${order.map(i=>`<div class="relstrip" data-i="${i}"><div class="reltz" style="--rot:${rot()}" lang="ja" aria-label="${esc(words[i][0])}"><canvas></canvas></div><div class="relslot" data-c="r" data-i="${i}" lang="ja">読</div><div class="relslot" data-c="m" data-i="${i}" lang="ja">意</div></div>`).join('')}</div>
    <div class="reltray">${tags.map(([k,i])=>`<button class="reltag ${k}" data-c="${k}" data-i="${i}" style="--rot:${rot()};background-image:${paper}">${esc(txt(k,i))}</button>`).join('')}</div>`;
  requestAnimationFrame(()=>{ const wall=box.querySelector('.relwall'), wc=box.querySelector('.relwood'); wc.width=wall.clientWidth*DPR; wc.height=wall.clientHeight*DPR; fillSurface(wc.getContext('2d'),'wood',wc.width,wc.height);
    box.querySelectorAll('.reltz').forEach(z=>ink(z.querySelector('canvas'),+z.parentElement.dataset.i,{W:z.clientWidth,H:z.clientHeight-26,v:true,surface:'kinari',minW:z.clientWidth,minH:z.clientHeight})); });
  let drag=null, sel=null, ghost=null, hot=null;
  const slotAt=(x,y)=>{ const e=document.elementFromPoint(x,y); return e&&e.closest('#relb .relslot'); };
  const place=(tag,slot)=>{ if(!slot||slot.querySelector('.reltag')) return; if(slot.dataset.c!==tag.dataset.c){ tag.classList.remove('no'); void tag.offsetWidth; tag.classList.add('no'); return; }
    if(slot.dataset.i!==tag.dataset.i){ miss([tag],[+tag.dataset.i,+slot.dataset.i]); return; }
    slot.textContent=''; slot.classList.add('full'); slot.appendChild(tag); tag.classList.remove('sel'); tag.classList.add('on'); tag.tabIndex=-1;
    const st=slot.parentElement; if(st.querySelectorAll('.reltag').length===2){ const z=st.querySelector('.reltz'); z.classList.add('done'); z.style.setProperty('--tint',`var(--rl${found})`); stamp(z,found); hit(+st.dataset.i); } };
  box.onpointerdown=e=>{ const t=e.target.closest('.reltray .reltag'); if(!t) return; drag={t,x:e.clientX,y:e.clientY,moved:false}; t.setPointerCapture(e.pointerId); };
  box.onpointermove=e=>{ if(!drag) return; if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){ drag.moved=true; ghost=drag.t.cloneNode(true); ghost.classList.add('relghost'); document.body.appendChild(ghost); drag.t.style.opacity='.25'; }
    if(!drag.moved) return; ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; const s=slotAt(e.clientX,e.clientY); if(s!==hot){ if(hot) hot.classList.remove('hot'); hot=s&&!s.querySelector('.reltag')?s:null; if(hot) hot.classList.add('hot'); } };
  const stop=()=>{ if(ghost) ghost.remove(); ghost=null; if(hot) hot.classList.remove('hot'); hot=null; if(drag) drag.t.style.opacity=''; };
  box.onpointerup=e=>{ const sl=e.target.closest('.relslot');
    if(!drag){ if(sl&&sel){ const t=sel; sel=null; place(t,sl); } return; }
    const d=drag; stop(); drag=null; const moved=d.moved; if(moved){ place(d.t,slotAt(e.clientX,e.clientY)); return; }
    if(sel===d.t){ sel=null; d.t.classList.remove('sel'); } else { if(sel) sel.classList.remove('sel'); sel=d.t; d.t.classList.add('sel'); } };
  box.onpointercancel=()=>{ stop(); drag=null; };
}
