// Stroke indexes are zero-based in the bundled KanjiVG data.
// Only reviewed entries have historical notes. KanjiVG groups describe the modern drawing.
const GUIDE_WORD={卵:'生卵',串:'串焼',焼:'焼き鳥',鯖:'鯖寿司',酒:'日本酒',茶:'お茶',休:'定休日',魚:'焼魚',飯:'ご飯',生:'生ビール',鮭:'鮭',汁:'味噌汁',丼:'牛丼',火:'鉄火巻',味:'味玉',枝:'枝豆',明:'明太子',氷:'かき氷'};
function guideColors(ch,parts){
  const single=GUIDE_PARTS[ch];
  const colors={base:typeof single==='string'?single:'#1a1611'};
  parts.forEach((part,i)=>{for(const j of part.strokes) colors[j]=part.ink||COLS[i];});
  return colors;
}
function topComps(ch){
  const g=KVG[ch];
  if(!g)return [];
  const guide=GUIDE_PARTS[ch];
  if(typeof guide==='string')return [];
  if(guide)return guide.map(([e,strokes,fr,en,ink,sound])=>({e,strokes,ink,sound,label:tr(fr,en)}));
  const parts=new Map();
  function visit(nodes){
    for(const n of nodes||[]){
      const e=n.e||n.o;
      if(!e||e===ch||!n.n){visit(n.c);continue;}
      // Split groups (pt) and repeated shapes share one colour and one row.
      const id=n.pt?(n.o||e):e;
      if(!parts.has(id))parts.set(id,{e,strokes:[],count:0,pos:n.p});
      const part=parts.get(id);
      if(!n.pt||n.pt===1)part.count++;
      if(part.strokes.length)part.pos=null;
      for(let j=n.s;j<n.s+n.n;j++)part.strokes.push(j);
    }
  }
  visit(g.c);
  const items=[...parts.values()];
  if(items.length>COLS.length)return [];
  return items.filter(p=>{
    const name=tr('Forme ','Shape ')+p.e;
    if(!name||name.length>32||name==='?')return false;
    p.label=name+(p.count>1?' × '+p.count:'');
    return true;
  });
}
function guideComponents(ch,parts,links){
  if(!parts.length)return '';
  const visual=!!GUIDE_PARTS[ch];
  const roles=parts.some(part=>part.sound);
  return `<div><h3>${roles?tr('Sens et son','Meaning and sound'):visual?tr('Dans le tracé','In the strokes'):tr('Formes visibles','Visible shapes')}</h3><div class="comps">${parts.map((p,i)=>{
    const shape=visual? `<svg viewBox="0 0 109 109" aria-hidden="true">${p.strokes.map(j=>`<path d="${esc(KVG[ch].d[j])}"/>`).join('')}</svg>`:esc(p.e);
    const ink=p.ink||COLS[i];
    const dark=visual&&!['#e69a10','#419fc2','#db654a'].includes(ink);
    const see=links&&p.e&&KD[p.e]&&p.e!==ch?`<button class="btn" data-k="${esc(p.e)}" aria-label="${tr('Voir','See')} ${esc(p.e)}">${tr('voir','see')}</button>`:'';
    return `<div class="comp"><span class="k" style="background:${ink};color:${dark?"white":"#14120f"}">${shape}</span><span><b>${esc(p.label)}</b>${p.pos&&POSFR[p.pos]?' · '+POSFR[p.pos]:''}</span>${see}</div>`;
  }).join('')}</div>${roles?`<details class="guide-refs"><summary>${tr('Pourquoi cet indice ?','Why this clue?')}</summary><p>${tr('L’indice renvoie au son du mot en chinois ancien. La lecture japonaise peut être différente.','The clue concerns the sound of the word in early Chinese. Japanese readings may differ.')}</p></details>`:''}</div>`;
}
function guideCue(ch){
  const entry=KANJI_FACTS[ch];
  if(entry?.omitCue)return tr(...entry.text);
  return CUES[ch]?tr(...CUES[ch]):'';
}
function guideSources(ch,entry){
  if(!entry)return '';
  const row=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const refs=[row('https://www.kanjipedia.jp/kanji/'+entry.id,'Kanjipedia · '+(entry.head||ch))];
  if(entry.extra==='wiki')refs.push(row('https://ja.wiktionary.org/wiki/'+encodeURIComponent(ch),tr('Wiktionnaire','Wiktionary')+' · '+ch));
  if(entry.extra==='cuhk')refs.push(row('https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word='+encodeURIComponent(ch),'CUHK · '+ch));
  if(ch==='魚')refs.push(row('https://kanjibunka.com/kanji-faq/jitai/q0473/',tr('La queue du poisson','The fish tail')));
  refs.push(row('https://github.com/KanjiVG/kanjivg/blob/master/kanji/'+ch.codePointAt(0).toString(16).padStart(5,'0')+'.svg','KanjiVG · '+tr('tracé','strokes')));
  return `<details class="guide-refs"><summary>Sources</summary><div>${refs.join('')}</div></details>`;
}
function guideIntro(ch,words){
  const entry=KANJI_FACTS[ch], cue=guideCue(ch);
  const title=entry?.kind==='origin'?tr('Origine','Origin'):tr('Formation','Formation');
  const fact=entry?.text?tr(...entry.text):'';
  const example=words.find(w=>w[0]===GUIDE_WORD[ch])||words.reduce((a,b)=>!a||b[0].length<a[0].length?b:a,null);
  if(!cue&&!example&&!fact&&!entry)return '';
  const hint=entry?.usage?tr('En contexte','In context'):tr('Astuce mémo','Memory trick');
  return `<div class="guide">${fact?`<p class="guide-fact"><b>${title}</b> ${esc(fact)}</p>`:''}
    ${cue&&!entry?.omitCue?`<p class="guide-memory"><b>${hint}</b> ${esc(cue)}</p>`:''}
    ${example?`<div class="guide-example"><strong lang="ja">${esc(example[0])}</strong> <span lang="ja">${esc(example[1])}</span> ${sayBtn(example[0],example[1])}<span>${esc(example[2])}</span></div>`:''}
    ${guideSources(ch,entry)}</div>`;
}
function correctionCue(key,picked){
  const chars=[...key].filter(c=>isKanji(c)&&guideCue(c));
  const different=chars.filter(c=>!picked?.includes(c));
  const candidates=different.length?different:chars;
  const ch=candidates.find(c=>GUIDE_WORD[c]===key)||candidates.find(c=>Array.isArray(GUIDE_PARTS[c]))||candidates[0];
  const entry=KANJI_FACTS[ch];
  const title=entry?.omitCue?tr('Repère','Clue'):entry?.usage?tr('En contexte','In context'):tr('Astuce mémo','Memory trick');
  return ch?`<details class="guide-hint"><summary>${title} <strong lang="ja">${esc(ch)}</strong></summary><p>${esc(guideCue(ch))}</p></details>`:'';
}
