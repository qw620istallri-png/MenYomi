// ---------- dish photos: one hand-picked Wikimedia Commons photo per dish, stored as small WebP files in photos/
// PHO: word -> [file id, author, licence, Commons file name]. Words sharing a dish share the photo.
const PHO=__PHOTODATA__;
function photo(w){ return PHO[w]||null; }
function photoHTML(w,o={}){ const p=PHO[w]; if(!p) return '';
  return `<figure class="dph${o.cls?' '+o.cls:''}" style="--r:${(o.r||0).toFixed(1)}deg"><img src="photos/${p[0]}.webp" alt="" loading="${o.eager?'eager':'lazy'}" decoding="async" draggable="false"></figure>`; }
// a photo that cannot load (offline before it was ever seen) leaves no empty frame
document.addEventListener('error',e=>{ const i=e.target; if(i&&i.tagName==='IMG'&&i.parentNode&&i.parentNode.classList&&i.parentNode.classList.contains('dph')) i.parentNode.classList.add('gone'); },true);
const photoTilt=r=>(r()-.5)*4;

// « Quel plat ? »: the photo and the kana, pick how the menu writes it among look-alikes. Takes some turns of the 字 card.
function photoPickTurn(id,key){ if(!photo(key)||!hasKanji(key)) return false; const c=S.cards[id]; if(!c) return false; const n=c.reps||0;
  return ordFits(WMAP[key])? n%4===2 : n%2===1; }
function showPhotoPick(el,id,key,isNew){ const w=WMAP[key]; const r=rng(newSeed()); const kk=[...key].filter(c=>isKanji(c)), n=[...key].length;
  const cand=WORDS.filter(x=>x[0]!==key&&/[一-鿿]/.test(x[0])&&x[1]!==w[1]&&!isPhrase(x[0])).map(x=>{ const cs=[...x[0]]; return [x[0], cs.filter(c=>kk.includes(c)).length*3+(cs.length===n?1:0)+(x[0][0]===key[0]?1:0)+r()*1.5]; }).sort((a,b)=>b[1]-a[1]);
  const ds=[]; for(const [x] of cand){ if(!ds.includes(x)) ds.push(x); if(ds.length>=8) break; } const opts=shuffle(r,[key,...shuffle(r,ds).slice(0,3)]);
  el.innerHTML=`<div class="cardhead"><span class="pill${isNew?' y':''}">${isNew?tr('Nouveau · ','New · '):''}${tr('Quel plat ?','Which dish?')}</span></div>
    <div class="phgrid"><div class="phl">${photoHTML(key,{r:photoTilt(r),eager:true,cls:'big'})}</div><div class="phr"><div class="phk"><canvas id="phk"></canvas>${sayBtn(w[0],w[1])}</div>
    <div class="phch" id="mch">${opts.map((x,i)=>`<button type="button" data-i="${i}" aria-label="${i+1}" style="--r:${(photoTilt(r)/2).toFixed(1)}deg"><kbd class="k">${i+1}</kbd><canvas></canvas></button>`).join('')}</div><div id="mans" style="margin-top:16px"></div></div></div>`;
  const kn=[...w[1]].length; textCanvas(el.querySelector('#phk'),w[1],{seed:newSeed(),writer:makeWriter(r,pick(r,['kaisho','hurry']),'brush'),size:Math.round(clamp(260/(kn*0.95+0.6),30,52)),surface:'kinari',pad:0.28});
  const wr=makeWriter(r,pick(r,['kaisho','hurry','gyosho']),pick(r,['brush','brush','chisel'])); const surf=pick(r,['washi','kinari','wood']);
  const m=Math.max(...opts.map(o=>[...o].length)); const bw=Math.min(el.querySelector('#mch').clientWidth||340,520)/2-14;
  el.querySelectorAll('#mch button').forEach((b,i)=>textCanvas(b.querySelector('canvas'),opts[i],{seed:newSeed(),writer:wr,size:Math.round(clamp(bw/(m*0.95+0.6),22,52)),surface:surf,pad:0.22,minW:bw}));
  let tries=0, done=false;
  const finish=ok=>{ done=true; el.querySelectorAll('#mch button').forEach(b=>b.disabled=true);
    el.querySelector('#mans').innerHTML=`<p class="feedback ${ok?'ok':'ko'}" style="margin:0 0 10px">${ok?tr('Juste !','Correct!'):tr('C’était celui-ci.','It was this one.')}</p><div class="answer"><div class="w">${esc(key)}</div>${roDiv(w)}<div class="mn">${esc(w[2])}</div></div>${xp(key)}<div style="height:14px"></div>${wordChips(key)}<div style="height:16px"></div>${gradeButtons(id,ok?2:0)}`;
    el.querySelectorAll('#mans .grades button').forEach(b=>b.onclick=()=>grade(id,+b.dataset.g)); toGrades(); };
  el.querySelectorAll('#mch button').forEach(b=>b.onclick=()=>{ if(done) return; tries++; const ok=opts[+b.dataset.i]===key;
    if(ok){ b.classList.add('good'); finish(tries===1); } else { b.classList.add('bad'); b.disabled=true; if(tries>=2){ el.querySelector(`#mch button[data-i="${opts.indexOf(key)}"]`).classList.add('good'); finish(false); } } }); }

// « Le mur »: the word brushed on a wooden plank, four photos taped to the wall, touch the dish. Takes some turns of the 意 card.
function wallPool(key){ const p=photo(key); if(!p) return []; const near=new Set(huntPool(key));
  const ok=x=>x!==key&&PHO[x]&&PHO[x][0]!==p[0]&&WMAP[x]&&WMAP[x][2]!==WMAP[key][2]&&!isPhrase(x);
  const a=[...near].filter(ok), b=Object.keys(PHO).filter(x=>ok(x)&&!near.has(x)); return [a,b]; }
function wallTurn(key){ if(!photo(key)||isPhrase(key)) return false; const [a,b]=wallPool(key); return a.length+b.length>=3; }
function showWall(el,id,key){ const w=WMAP[key]; const r=rng(newSeed()); const [a,b]=wallPool(key);
  const ds=[], ids=new Set([PHO[key][0]]); for(const x of [...shuffle(r,a),...shuffle(r,b)]){ if(ids.has(PHO[x][0])) continue; ids.add(PHO[x][0]); ds.push(x); if(ds.length>=3) break; }
  const opts=shuffle(r,[key,...ds]);
  el.innerHTML=`<div class="cardhead"><span class="pill b">${tr('Le mur','The wall')}</span></div>
    <div class="phgrid wallg"><div class="phr"><div class="plank"><canvas id="plk"></canvas>${sayBtn(w[0],w[1])}</div><div id="mans" style="margin-top:16px"></div></div>
    <div class="phl"><div class="wall" id="mch">${opts.map((x,i)=>`<button type="button" data-i="${i}" aria-label="${tr('Photo ','Photo ')}${i+1}"><kbd class="k">${i+1}</kbd>${photoHTML(x,{r:photoTilt(r),eager:true})}<span class="lbl" lang="ja">${esc(x)}</span></button>`).join('')}</div></div></div>`;
  const n=[...key].length; textCanvas(el.querySelector('#plk'),key,{seed:newSeed(),writer:makeWriter(r,pick(r,['kaisho','hurry','gyosho']),'brush'),size:Math.round(clamp(300/(n*0.95+0.6),34,72)),surface:'wood',pad:0.26});
  let tries=0, done=false;
  const finish=ok=>{ done=true; el.querySelector('#mch').classList.add('done'); el.querySelectorAll('#mch button').forEach(b=>b.disabled=true);
    el.querySelector('#mans').innerHTML=`<p class="feedback ${ok?'ok':'ko'}" style="margin:0 0 10px">${ok?tr('Juste !','Correct!'):tr('C’était celle-ci.','It was this one.')}</p><div class="answer"><div class="rd">${hasKanji(key)?esc(w[1]):''}${sayBtn(w[0],w[1])}</div>${roDiv(w)}<div class="mn">${esc(w[2])}</div></div>${xp(key)}<div style="height:14px"></div>${wordChips(key)}<div style="height:16px"></div>${gradeButtons(id,ok?2:0)}`;
    el.querySelectorAll('#mans .grades button').forEach(b=>b.onclick=()=>grade(id,+b.dataset.g)); toGrades(); };
  el.querySelectorAll('#mch button').forEach(b=>b.onclick=()=>{ if(done) return; tries++; const ok=opts[+b.dataset.i]===key;
    if(ok){ b.classList.add('good'); finish(tries===1); } else { b.classList.add('bad'); b.disabled=true; if(tries>=2){ el.querySelector(`#mch button[data-i="${opts.indexOf(key)}"]`).classList.add('good'); finish(false); } } }); }

// who took each photo, with its licence and a link to its Commons page
function photoCredits(){ const by={}; Object.entries(PHO).forEach(([w,p])=>{ (by[p[3]]=by[p[3]]||{p,ws:[]}).ws.push(w); });
  const rows=Object.values(by).sort((x,y)=>x.ws[0].localeCompare(y.ws[0],'ja')).map(({p,ws})=>`<li><span lang="ja">${esc(ws.join('・'))}</span> · ${esc(p[1]||tr('auteur inconnu','unknown author'))} · ${esc(p[2])} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p[3])}" target="_blank" rel="noopener">Commons</a></li>`).join('');
  document.getElementById('dlgslot').innerHTML=''; document.getElementById('dlgbody').innerHTML=`<div class="phcred"><h2>${tr('Photos des plats','Dish photos')}</h2><p>${tr('Photos de Wikimedia Commons, recadrées et réduites. Chaque photo garde sa licence.','Photos from Wikimedia Commons, cropped and resized. Each photo keeps its licence.')}</p><ul>${rows}</ul></div>`;
  if(!dlg.open) dlg.showModal(); dlg.scrollTop=0; }
