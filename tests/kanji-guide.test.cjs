const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('index.html','utf8');
const read=name=>JSON.parse(source.split('const '+name+' = ')[1].split('\n')[0].trim().slice(0,-1));
const {words,kvg}=read('DATA'),CUES=read('CUES');
const context={KANJI_FACTS:read('KANJI_FACTS'),GUIDE_PARTS:read("GUIDE_PARTS"),KVG:kvg,CUES,COLS:Array(5),tr:(fr,en)=>fr,compMean:e=>e,esc:s=>s,
  isKanji:vm.runInNewContext(source.split('const isKanji = ')[1].split(';')[0]),sayBtn:()=>'',kInfo:()=>({note:''})};
vm.createContext(context);
vm.runInContext(fs.readFileSync('src/kanji-guide.js','utf8'),context);
test('each menu kanji has bilingual guidance and a matching example',()=>{
  const chars=new Set(words.flatMap(w=>[...w[0]].filter(context.isKanji)));
  for(const ch of chars){
    assert.ok(CUES[ch]?.[0]&&CUES[ch]?.[1],ch);
    const examples=words.filter(w=>w[0].includes(ch));
    const html=context.guideIntro(ch,examples);
    assert.ok(examples.some(w=>html.includes('>'+w[0]+'</strong>')),ch);
  }
});
test('visual cues cover each stroke once and split components share a colour',()=>{
  for(const ch of new Set(words.flatMap(w=>[...w[0]].filter(context.isKanji)))){
    assert.ok(context.GUIDE_PARTS[ch],ch);
    if(typeof context.GUIDE_PARTS[ch]==='string'){
      assert.match(context.guideColors(ch,[]).base,/^#[0-9a-f]{6}$/);
      continue;
    }
    const parts=context.topComps(ch);
    assert.deepEqual(Array.from(parts.flatMap(p=>p.strokes)).sort((a,b)=>a-b),kvg[ch].d.map((_,i)=>i),ch);
  }
  assert.equal(context.topComps('氷').length,2);
  assert.equal(context.topComps('林').length,2);
  assert.equal(context.topComps('鯖')[0].ink,context.topComps('鮭')[0].ink);
  assert.equal(context.topComps('酒')[0].ink,context.topComps('氷')[0].ink);
  assert.equal(context.topComps('卵')[1].strokes.join(','),'2,5');
});
test('correction favours the differing kanji and starts collapsed',()=>{
  const hint=context.correctionCue('生卵','生姜');
  assert.match(hint,/卵<\/strong>/);
  assert.doesNotMatch(hint,/ open/);
  assert.equal(context.correctionCue('カレー','ラーメン'),'');
});

test('menu sources, dictionary spellings and historical notes are auditable in both languages',()=>{
  const chars=new Set(words.flatMap(w=>[...w[0]].filter(context.isKanji)));
  assert.deepEqual(new Set(Object.keys(context.KANJI_FACTS)),chars);
  for(const ch of chars){
    const fact=context.KANJI_FACTS[ch];
    assert.match(fact.id,/^[0-9]{10}$/,ch);
    if(fact.head)assert.equal([...fact.head].length,1,ch);
    if(fact.text){
      assert.ok(['origin','formation'].includes(fact.kind),ch);
      assert.equal(fact.text.length,2,ch);
      assert.ok(fact.text.every(t=>t.trim()),ch);
    }
    const html=context.guideIntro(ch,[]);
    assert.ok(html.includes('https://www.kanjipedia.jp/kanji/'+fact.id),ch);
    assert.ok(html.includes(ch.codePointAt(0).toString(16).padStart(5,'0')+'.svg'),ch);
    if(fact.omitCue)assert.doesNotMatch(html,/guide-memory/,ch);
    assert.doesNotMatch(html,/undefined|\[object Object\]/,ch);
  }
  for(const [ch,head] of Object.entries({燒:'焼',龍:'竜',醤:'醬',鯵:'鰺'}))assert.equal(context.KANJI_FACTS[ch].head,head);
});
test('historical, graphical and invented explanations remain separate',()=>{
  const rows=c=>context.topComps(c).map(p=>p.label).join(' ');
  assert.match(rows('魚'),/Queue/);
  assert.doesNotMatch(rows('魚')+context.correctionCue('魚'),/feu|nageoire|écaille/i);
  assert.match(rows('煮'),/Feu/);
  assert.doesNotMatch(rows('無'),/feu|flamme/i);
  assert.match(context.guideIntro('卵',[]),/guide-fact.*poisson.*\s+.*guide-memory.*coquilles/);
  assert.doesNotMatch(rows('卵'),/jaune|coquille|卯/);
  assert.doesNotMatch(rows('焼'),/gril/i);
  assert.match(rows('鮭'),/phonétique · 圭/);
  assert.doesNotMatch(rows('鮭'),/pavés|terre/i);
  assert.equal(context.topComps('鮭')[1].sound,true);
  assert.match(context.guideSources('魚',context.KANJI_FACTS['魚']),/kanjibunka/);
});
