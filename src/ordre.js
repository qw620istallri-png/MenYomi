// Ordering card (« remettre en ordre »): the « Comment s'écrit » card, asked another way.
// Only the romaji, the sound and the meaning are given; the word is rebuilt from ten brushed tiles,
// its own kana and kanji plus look-alikes (dakuten, small kana, ね/れ/わ, ン/ソ/シ/ツ, kanji sharing a part),
// so each kana has to be recognised on its own and not just the shape of the whole word.
// It takes turns with the four-choice version on the same k: card (odd reps), for words of 2 to ORD_MAX characters.
var ORD_MAX=6, ORD_TILES=10;
const ORD_LOOK={'あ':'おめぬ','い':'りこ','う':'らつ','え':'ん','お':'あむ','か':'や','き':'さち','く':'へ','け':'は','こ':'いに','さ':'ちき','し':'も','す':'む','せ':'さ','そ':'ろて','た':'な','ち':'さら','つ':'う','て':'そ','な':'た','に':'こ','ぬ':'めあ','ね':'れわ','の':'め','は':'ほけ','ひ':'ふ','ふ':'ひ','へ':'く','ほ':'は','ま':'よ','み':'な','む':'すお','め':'ぬの','も':'し','や':'か','よ':'ま','ら':'うち','り':'い','る':'ろ','れ':'ねわ','ろ':'る','わ':'ねれ','を':'ち','ん':'え',
  'ア':'マ','イ':'ィ','ウ':'ワ','キ':'チ','ク':'ケタ','ケ':'ク','コ':'ユ','サ':'セ','シ':'ツ','ス':'ヌ','セ':'サ','ソ':'ンリ','タ':'ク','チ':'テ','ツ':'シ','テ':'チ','ナ':'メ','ヌ':'ス','ネ':'ホ','ノ':'ソ','ハ':'八','ヒ':'ビ','フ':'ラ','ヘ':'へ','ホ':'ネ','マ':'ア','メ':'ナ','ヤ':'セ','ユ':'コ','ヨ':'ヲ','ラ':'フ','リ':'ソ','ル':'レ','レ':'ル','ロ':'口','ワ':'ウ','ヲ':'ヨ','ン':'ソシ','ー':'一'};
const ORD_SMALL='ぁあぃいぅうぇえぉおっつゃやゅゆょよァアィイゥウェエォオッツャヤュユョヨ';
const ordScript=c=>/[぀-ゟ]/.test(c)?'h':/[゠-ヿ]/.test(c)?'k':'j';
function ordFits(w){ const u=[...w[0]]; return !isPhrase(w[0])&&u.length>=2&&u.length<=ORD_MAX&&u.every(c=>KVG[c]); }
function ordTurn(id){ const c=S.cards[id]; return !!c&&(c.reps||0)%2===1; }
// close look-alikes of one character: the table, the same kana with or without (han)dakuten, its small or big twin, kanji sharing a part
function ordAlike(c){ const out=[...(ORD_LOOK[c]||'')];
  const base=c.normalize('NFD')[0]; [base,base+'゙',base+'゚'].map(x=>x.normalize('NFC')).forEach(x=>{ if([...x].length===1&&x!==c) out.push(x); });
  const i=ORD_SMALL.indexOf(c); if(i>=0) out.push(ORD_SMALL[i^1]);
  if(ordScript(c)==='j'&&K[c]){ const parts=new Set((K[c][3]||[]).map(p=>p[0])); for(const k in K){ if(k!==c&&(K[k][3]||[]).some(p=>parts.has(p[0]))) out.push(k); } }
  return out.filter(x=>KVG[x]); }
function ordTiles(word,r){ const u=[...word], out=u.slice(), have=new Set(u), add=c=>{ if(out.length<ORD_TILES&&!have.has(c)&&KVG[c]){ have.add(c); out.push(c); } };
  const alike=new Map(u.map(c=>[c,shuffle(r,ordAlike(c))]));
  for(let k=0;k<3&&out.length<ORD_TILES;k++) shuffle(r,u).forEach(c=>{ const a=alike.get(c); if(a[k]) add(a[k]); });
  const scripts=[...new Set(u.map(ordScript))], pool={h:[],k:[],j:[]};
  WORDS.forEach(w=>[...w[0]].forEach(c=>{ if(KVG[c]) pool[ordScript(c)].push(c); }));
  for(let n=0;out.length<ORD_TILES&&n<400;n++){ const p=pool[pick(r,scripts)]; if(p.length) add(pick(r,p)); }
  return shuffle(r,out); }
// a built word is right when it is the word, or another spelling with the same reading of the same length
function ordRight(key,built){ if(built===key) return true; const w=WMAP[key]; return WORDS.some(x=>x[0]===built&&x[1]===w[1]); }
function showKanaOrder(el,id,key,isNew){ Study.show(id,'order',[key]); const w=WMAP[key], r=rng(newSeed()), units=[...key], tiles=ordTiles(key,r), n=units.length;
  const writer=makeWriter(rng(newSeed()),pick(r,['kaisho','hurry']),'brush',{weight:1.25+r()*.15}), paper=`url(${surfaceURL('washi')})`, rot=()=>((r()-.5)*4).toFixed(1)+'deg';
  el.innerHTML=`<div class="cardhead"><span class="pill${isNew?' y':''}">${isNew?tr('Nouveau · ','New · '):''}${tr('Kanji','Kanji')}</span></div>
    <div class="quest kq oq" style="margin:0 0 16px"><span class="q">${tr('Comment s’écrit','How do you write')}</span><b>${esc(toRomaji(w[1]))}<small>${esc(w[2])}</small></b>${sayBtn(w[0],w[1])}</div>
    <div class="ord" id="ordb"><div class="ordslots" style="--n:${n}">${units.map((_,i)=>`<div class="ordslot" data-s="${i}"></div>`).join('')}</div>
    <div class="ordtray">${tiles.map((c,i)=>`<div class="ordcell"><button type="button" class="ordtile" data-i="${i}" lang="ja" aria-label="${esc(c)}" style="--rot:${rot()};background-image:${paper}"><canvas></canvas></button></div>`).join('')}</div></div>
    <div id="mans" style="margin-top:16px"></div>`;
  const box=el.querySelector('#ordb'), slots=[...box.querySelectorAll('.ordslot')], cells=[...box.querySelectorAll('.ordcell')], RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ink=t=>{ const cv=t.querySelector('canvas'), s=t.clientWidth-6; if(s>0) textCanvas(cv,tiles[+t.dataset.i],{seed:+t.dataset.i*31+7,writer,size:Math.round(s*.74),transparent:true,pad:.06,minW:s,minH:s}); };
  requestAnimationFrame(()=>box.querySelectorAll('.ordtile').forEach(ink));
  let done=false;
  // tiles glide from where they were to where they land
  const glide=(t,from)=>{ if(RM||!from) return; const to=t.getBoundingClientRect(); t.animate([{translate:`${from.left-to.left}px ${from.top-to.top}px`},{translate:'0 0'}],{duration:190,easing:'cubic-bezier(.2,.8,.3,1)'}); };
  const home=t=>cells[+t.dataset.i];
  const move=(t,host)=>{ const from=t.getBoundingClientRect(); host.appendChild(t); glide(t,from); };
  const toTray=t=>{ if(t.parentElement!==home(t)) move(t,home(t)); };
  const filled=()=>slots.every(s=>s.firstElementChild);
  const mark=()=>{ const nx=slots.find(s=>!s.firstElementChild); slots.forEach(s=>s.classList.toggle('next',s===nx)); if(filled()) setTimeout(()=>{ if(filled()&&!done) check(); },RM?0:260); };
  // into a slot: whatever was there goes back to the tray, or swaps places when the tile came from another slot
  const place=(t,s)=>{ const old=s.firstElementChild, from=t.parentElement; if(old===t) return; if(old){ if(from.classList.contains('ordslot')) move(old,from); else toTray(old); } move(t,s); mark(); };
  const check=()=>{ done=true; box.classList.add('checked'); const built=slots.map(s=>tiles[+s.firstElementChild.dataset.i]).join(''), ok=ordRight(key,built);
    slots.forEach((s,i)=>{ const good=ok||tiles[+s.firstElementChild.dataset.i]===units[i]; s.classList.add(good?'ok':'bad'); if(!good){ const t=s.firstElementChild; t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } });
    if(ok){ const st=stampCanvas('正',{size:PHONE()?34:40,seed:91,rot:-.3+r()*.25,font:1,kf:.58}); st.classList.add('ordst','stland'); box.querySelector('.ordslots').appendChild(st); }
    buzz(ok);
    el.querySelector('#mans').innerHTML=`<p class="feedback ${ok?'ok':'ko'}" style="margin:0 0 10px">${ok?tr('Juste !','Correct!'):tr('C’était celui-ci.','It was this one.')}</p><div class="answer"><div class="w">${esc(key)}</div><div class="rd">${esc(w[1])}</div><div class="mn">${esc(w[2])}</div></div>${!ok&&WMAP[built]?confusion(key,built):''}${xp(key)}<div style="height:14px"></div>${wordChips(key)}<div style="height:16px"></div>${gradeButtons(id,ok?2:0)}`;
    el.querySelectorAll('#mans .grades button').forEach(b=>b.onclick=()=>grade(id,+b.dataset.g)); toGrades(); };
  // tap: tray → first empty slot, slot → back to the tray; drag: drop on any slot, or anywhere else to take it back
  let drag=null, ghost=null, hot=null;
  const slotAt=(x,y)=>{ const e=document.elementFromPoint(x,y); return e&&e.closest('#ordb .ordslot'); };
  const stop=()=>{ if(ghost) ghost.remove(); ghost=null; if(hot) hot.classList.remove('hot'); hot=null; if(drag) drag.t.classList.remove('lift'); };
  box.onpointerdown=e=>{ const t=e.target.closest('.ordtile'); if(!t||done) return; e.preventDefault(); drag={t,x:e.clientX,y:e.clientY,moved:false}; t.setPointerCapture(e.pointerId); };
  box.onpointermove=e=>{ if(!drag) return; if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){ drag.moved=true; const b=drag.t.getBoundingClientRect(); ghost=drag.t.cloneNode(true); ghost.classList.add('ordghost'); ghost.style.width=b.width+'px'; ghost.style.height=b.height+'px';
      const g=ghost.querySelector('canvas'), c=drag.t.querySelector('canvas'); g.width=c.width; g.height=c.height; g.getContext('2d').drawImage(c,0,0); document.body.appendChild(ghost); drag.t.classList.add('lift'); }
    if(!drag.moved) return; ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; const s=slotAt(e.clientX,e.clientY); if(s!==hot){ if(hot) hot.classList.remove('hot'); hot=s; if(hot) hot.classList.add('hot'); } };
  box.onpointerup=e=>{ if(!drag||done){ stop(); drag=null; return; } const d=drag, inSlot=d.t.parentElement.classList.contains('ordslot'); stop(); drag=null;
    if(d.moved){ const s=slotAt(e.clientX,e.clientY); if(s) place(d.t,s); else if(inSlot){ toTray(d.t); mark(); } return; }
    if(inSlot){ toTray(d.t); mark(); return; } const s=slots.find(x=>!x.firstElementChild); if(s) place(d.t,s); };
  box.onclick=e=>{
    const t=e.target.closest('.ordtile');
    if(!t||done||e.detail)return;
    if(t.parentElement.classList.contains('ordslot')){toTray(t);mark();t.focus();return;}
    const s=slots.find(x=>!x.firstElementChild);
    if(s){place(t,s);(box.querySelector('.ordtray .ordtile')||t).focus();}
  };
  box.onpointercancel=()=>{ stop(); drag=null; };
  mark(); }
