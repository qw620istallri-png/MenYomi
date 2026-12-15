// ---------- dish photos: one hand-picked Wikimedia Commons photo per dish, stored as small WebP files in photos/
// PHO: word -> [file id, author, licence, Commons file name]. Words sharing a dish share the photo.
const PHO=__PHOTODATA__;
function photo(w){ return PHO[w]||null; }
function photoHTML(w,o={}){ const p=PHO[w]; if(!p) return '';
  return `<figure class="dph${o.cls?' '+o.cls:''}" style="--r:${(o.r||0).toFixed(1)}deg"><img src="photos/${p[0]}.webp" alt="" loading="${o.eager?'eager':'lazy'}" decoding="async" draggable="false"></figure>`; }
// a photo that cannot load (offline before it was ever seen) leaves no empty frame
document.addEventListener('error',e=>{ const i=e.target; if(i&&i.tagName==='IMG'&&i.parentNode&&i.parentNode.classList&&i.parentNode.classList.contains('dph')) i.parentNode.classList.add('gone'); },true);
const photoTilt=r=>(r()-.5)*4;

// Familiar words get plausible neighbours. Keep random ties and avoid duplicate dishes.
function distractors(key,pool,r,id){
  const c=S.cards[id], level=c?.reps>=3&&c.ivl>=7?2:c?.reps>=1?1:0;
  const personal=Adaptive.pairs(S.cards,key);
  const chars=new Set([...key].filter(isKanji)), w=WMAP[key];
  const scored=[...new Set(pool)].filter(x=>x!==key&&WMAP[x]&&WMAP[x][2]!==w[2]&&WMAP[x][1]!==w[1]&&
    (!photo(key)||photo(x)?.[0]!==photo(key)[0])).map(x=>{
    const shared=[...x].filter(ch=>chars.has(ch)).length;
    const similarity=shared*2+(x.endsWith(key.slice(-1))?2:0)+(x.length===key.length ? .5 : 0);
    const familiar=S.cards[firstId(x)]?.reps>0;
    const boost=familiar&&level&&Study.clear('m:'+x)?Math.min(10,6*(personal.get(x)||0)):0;
    return [x,r()*5+level*similarity+(familiar?1:0),boost];
  });
  const used=new Set();
  // Reinforce one observed confusion at a time, keeping other alternatives varied.
  const target=scored.filter(x=>x[2]>0).sort((a,b)=>b[2]-a[2])[0];
  if(target)target[1]+=target[2];
  return scored.sort((a,b)=>b[1]-a[1]).map(([x])=>x).filter(x=>{
    const token=photo(x)?.[0]||x;
    if(used.has(token))return false;
    used.add(token);return true;
  });
}
function confusion(key,choice){
  if(!choice||choice===key||!WMAP[choice])return '';
  Study.mistake(choice);
  const different=(a,b)=>[...new Set([...a].filter(ch=>isKanji(ch)&&!b.includes(ch)))].slice(0,2);
  const marked=(a,b)=>[...a].map(ch=>different(a,b).includes(ch)?'<u>'+esc(ch)+'</u>':esc(ch)).join('');
  const clues=[...different(key,choice),...different(choice,key)].map(ch=>[ch,kInfo(ch).mean])
    .filter(([,m])=>m).map(([ch,m])=>`<b lang="ja">${esc(ch)}</b> ${esc(m)}`);
  return `<aside class="confusion" data-right="${esc(key)}" data-picked="${esc(choice)}"><div class="prior">${tr('Ton choix','Your choice')} · <b lang="ja">${marked(choice,key)}</b> · ${esc(WMAP[choice][2])}</div>
    ${clues.length?'<p>'+clues.join(' · ')+'</p>':''}</aside>`;
}
// Do not score a photo question until every image is available.
function requirePhotos(el,fallback){
  const grid=el.querySelector('.phgrid'), buttons=grid.querySelectorAll('#mch button');
  buttons.forEach(b=>b.disabled=true);
  grid.setAttribute('aria-busy','true');
  let settled=false;
  const finish=ok=>{
    if(settled)return;
    settled=true;clearTimeout(timer);
    if(!grid.isConnected||!el.contains(grid))return;
    if(!ok){fallback();return;}
    grid.removeAttribute('aria-busy');
    buttons.forEach(b=>b.disabled=false);
  };
  const timer=setTimeout(()=>finish(false),6000);
  Promise.all([...grid.querySelectorAll('img')].map(img=>img.decode())).then(()=>finish(true),()=>finish(false));
}

// « Quel plat ? »: the photo and the kana, pick how the menu writes it among look-alikes. Takes some turns of the 字 card.
function photoPickTurn(id,key){ if(!photo(key)||!hasKanji(key)) return false; const c=S.cards[id]; if(!c) return false; const n=c.reps||0;
  return ordFits(WMAP[key])? n%4===2 : n%2===1; }
function showPhotoPick(el,id,key,isNew){ const w=WMAP[key]; const r=rng(newSeed()); const kk=[...key].filter(c=>isKanji(c)), n=[...key].length;
  const cand=WORDS.filter(x=>x[0]!==key&&/[一-鿿]/.test(x[0])&&x[1]!==w[1]&&!isPhrase(x[0])).map(x=>{ const cs=[...x[0]]; return [x[0], cs.filter(c=>kk.includes(c)).length*3+(cs.length===n?1:0)+(x[0][0]===key[0]?1:0)+r()*1.5]; }).sort((a,b)=>b[1]-a[1]);
  const ds=[]; for(const [x] of cand){ if(!ds.includes(x)) ds.push(x); if(ds.length>=8) break; } const opts=shuffle(r,[key,...distractors(key,ds,r,id).slice(0,3)]);
  if(opts.length<4)return showKanjiPick(el,id,key,isNew,true);
  el.innerHTML=`<div class="cardhead"><span class="pill${isNew?' y':''}">${isNew?tr('Nouveau · ','New · '):''}${tr('Quel plat ?','Which dish?')}</span></div>
    <div class="phgrid"><div class="phl">${photoHTML(key,{r:photoTilt(r),eager:true,cls:'big'})}</div><div class="phr"><div class="phk"><canvas id="phk"></canvas>${sayBtn(w[0],w[1])}</div>
    <div class="phch" id="mch">${opts.map((x,i)=>`<button type="button" data-i="${i}" aria-label="${esc(x)}" style="--r:${(photoTilt(r)/2).toFixed(1)}deg"><kbd class="k">${i+1}</kbd><canvas></canvas></button>`).join('')}</div><div id="mans" style="margin-top:16px"></div></div></div>`;
  const kn=[...w[1]].length; textCanvas(el.querySelector('#phk'),w[1],{seed:newSeed(),writer:makeWriter(r,pick(r,['kaisho','hurry']),'brush'),size:Math.round(clamp(260/(kn*0.95+0.6),30,52)),surface:'kinari',pad:0.28});
  const wr=makeWriter(r,pick(r,['kaisho','hurry','gyosho']),pick(r,['brush','brush','chisel'])); const surf=pick(r,['washi','kinari','wood']);
  const m=Math.max(...opts.map(o=>[...o].length)); const bw=Math.min(el.querySelector('#mch').clientWidth||340,520)/2-14;
  el.querySelectorAll('#mch button').forEach((b,i)=>textCanvas(b.querySelector('canvas'),opts[i],{seed:newSeed(),writer:wr,size:Math.round(clamp(bw/(m*0.95+0.6),22,52)),surface:surf,pad:0.22,minW:bw}));
  Study.show(id,'pick',opts);Study.revealChoices(el,id);
  requirePhotos(el,()=>showKanjiPick(el,id,key,isNew,true));
  let tries=0, done=false, wrong=null;
  const finish=ok=>{ done=true; el.querySelectorAll('#mch button').forEach(b=>b.disabled=true);
    el.querySelector('#mans').innerHTML=`<p class="feedback ${ok?'ok':'ko'}" style="margin:0 0 10px">${ok?tr('Juste !','Correct!'):tr('C’était celui-ci.','It was this one.')}</p><div class="answer"><div class="w">${esc(key)}</div>${roDiv(w)}<div class="mn">${esc(w[2])}</div></div>${confusion(key,wrong)}${xp(key)}<div style="height:14px"></div>${wordChips(key)}<div style="height:16px"></div>${gradeButtons(id,ok?2:0,true)}`;
    el.querySelectorAll('#mans .grades button').forEach(b=>b.onclick=()=>grade(id,+b.dataset.g,true)); toGrades(); };
  el.querySelectorAll('#mch button').forEach(b=>b.onclick=()=>{ if(done) return; tries++; const ok=opts[+b.dataset.i]===key;
    if(ok){ b.classList.add('good'); finish(tries===1); } else { wrong??=opts[+b.dataset.i]; b.classList.add('bad'); b.disabled=true; if(tries>=2){ el.querySelector(`#mch button[data-i="${opts.indexOf(key)}"]`).classList.add('good'); finish(false); } } }); }

// Prefer photos for early recognition and after a lapse. Once stable, alternate
// contextual practice with direct text questions instead of rolling on each render.
function wallPractice(c){
  if(c.confirm)return false;
  if(!c.reps)return true;
  return c.ivl>=7&&c.reps>=3 ? c.reps%4===0 : c.reps%2===1;
}

// « Le mur »: the word brushed on a wooden plank, four photos taped to the wall, touch the dish. Takes some turns of the 意 card.
function wallPool(key){ const p=photo(key); if(!p) return []; const near=new Set(huntPool(key));
  const ok=x=>x!==key&&PHO[x]&&PHO[x][0]!==p[0]&&WMAP[x]&&WMAP[x][2]!==WMAP[key][2]&&!isPhrase(x);
  const a=[...near].filter(ok), b=Object.keys(PHO).filter(x=>ok(x)&&!near.has(x)); return [a,b]; }
function wallTurn(key){ if(!photo(key)||isPhrase(key)) return false; const [a,b]=wallPool(key); return a.length+b.length>=3; }
function showWall(el,id,key){ const w=WMAP[key]; const r=rng(newSeed()); const [a,b]=wallPool(key);
  const ds=[], ids=new Set([PHO[key][0]]), meanings=new Set([w[2]]); for(const x of [...distractors(key,a,r,id),...distractors(key,b,r,id)]){ if(ids.has(PHO[x][0])||meanings.has(WMAP[x][2])) continue; ids.add(PHO[x][0]); meanings.add(WMAP[x][2]); ds.push(x); if(ds.length>=3) break; }
  if(ds.length<3)return showMeaning(el,id,key,false);
  const opts=shuffle(r,[key,...ds]);
  el.innerHTML=`<div class="cardhead"><span class="pill b">${tr('Le mur','The wall')}</span></div>
    <div class="phgrid wallg"><div class="phr"><div class="plank"><canvas id="plk"></canvas>${sayBtn(w[0],w[1])}</div><div id="mans" style="margin-top:16px"></div></div>
    <div class="phl"><div class="wall" id="mch">${opts.map((x,i)=>`<button type="button" data-i="${i}" aria-label="${esc(WMAP[x][2])}"><kbd class="k">${i+1}</kbd>${photoHTML(x,{r:photoTilt(r),eager:true})}<span class="lbl" lang="ja">${esc(x)}</span></button>`).join('')}</div></div></div>`;
  const n=[...key].length; textCanvas(el.querySelector('#plk'),key,{seed:newSeed(),writer:makeWriter(r,pick(r,['kaisho','hurry','gyosho']),'brush'),size:Math.round(clamp(300/(n*0.95+0.6),34,72)),surface:'wood',pad:0.26});
  Study.show(id,'wall',opts);Study.revealChoices(el,id);
  requirePhotos(el,()=>showMeaning(el,id,key,false));
  let tries=0, done=false, wrong=null;
  const finish=ok=>{ done=true; el.querySelector('#mch').classList.add('done'); if(!ok)el.querySelector('.wallg').classList.add('corrected'); el.querySelectorAll('#mch button').forEach(b=>b.disabled=true);
    el.querySelector('#mans').innerHTML=`<p class="feedback ${ok?'ok':'ko'}" style="margin:0 0 10px">${ok?tr('Juste !','Correct!'):tr('Voici le bon plat.','Here is the correct dish.')}</p>${ok?'':photoHTML(key,{cls:'solution',eager:true})}<div class="answer"><div class="rd">${hasKanji(key)?esc(w[1]):''}${sayBtn(w[0],w[1])}</div>${roDiv(w)}<div class="mn">${esc(w[2])}</div></div>${confusion(key,wrong)}${xp(key)}<div style="height:14px"></div>${wordChips(key)}<div style="height:16px"></div>${gradeButtons(id,ok?2:0,true)}`;
    el.querySelectorAll('#mans .grades button').forEach(b=>b.onclick=()=>grade(id,+b.dataset.g,true)); toGrades(); };
  el.querySelectorAll('#mch button').forEach(b=>b.onclick=()=>{ if(done) return; tries++; const ok=opts[+b.dataset.i]===key;
    if(ok){ b.classList.add('good'); finish(tries===1); } else { wrong??=opts[+b.dataset.i]; b.classList.add('bad'); b.disabled=true; if(tries>=2){ el.querySelector(`#mch button[data-i="${opts.indexOf(key)}"]`).classList.add('good'); finish(false); } } }); }

// who took each photo, with its licence and a link to its Commons page
function photoCredits(){ const by={}; Object.entries(PHO).forEach(([w,p])=>{ (by[p[3]]=by[p[3]]||{p,ws:[]}).ws.push(w); });
  const rows=Object.values(by).sort((x,y)=>x.ws[0].localeCompare(y.ws[0],'ja')).map(({p,ws})=>`<li><span lang="ja">${esc(ws.join('・'))}</span> · ${esc(p[1]||tr('auteur inconnu','unknown author'))} · ${esc(p[2])} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p[3])}" target="_blank" rel="noopener">Commons</a></li>`).join('');
  document.getElementById('dlgslot').innerHTML=''; document.getElementById('dlgbody').innerHTML=`<div class="phcred"><h2>${tr('Photos des plats','Dish photos')}</h2><p>${tr('Photos de Wikimedia Commons, recadrées et réduites. Chaque photo garde sa licence.','Photos from Wikimedia Commons, cropped and resized. Each photo keeps its licence.')}</p><ul>${rows}</ul></div>`;
  if(!dlg.open) dlg.showModal(); dlg.scrollTop=0; }
