const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync('src/relier.js','utf8');
const page=fs.readFileSync('index.html','utf8');
const data=JSON.parse(page.split(/\r?\n/).find(l=>l.startsWith('const DATA = ')).slice(13).replace(/;\s*$/,''));
// Matching rounds are pure enough to run without a browser: the context stubs scheduling and storage.
function ctx(learned,due=[]){
  const now=1e12,cards={};learned.forEach(w=>{cards['r:'+w]={reps:2,due:due.includes(w)?now-1:now+864e5,introduced:1};});
  const logged=[];const c={Adaptive:require('../src/adaptive.js'),Progress:require('../src/progress.js'),rollDay(){},revCap:()=>40,revsToday:()=>c.S.todayIds.length,today:()=>1,dayKey:()=>0,rememberGrade(){c.LAST_GRADE={state:structuredClone(c.S)}},MIN:60000,RECENT:[],WORDS:data.words,S:{cards,todayIds:[]},CARDS:data.words.map(w=>'r:'+w[0]),hasKanji:w=>/[一-鿿]/.test(w),isPhrase:()=>false,isKanji:ch=>/[一-鿿〇]/.test(ch),toRomaji:s=>s,
    schedule:(card,g)=>({...card,at:now,due:g?now+3*864e5:now,g}),store:{set(){}},SKEY:'t',logDay:(ok,id)=>logged.push([id,ok]),lsGet:()=>null,lsSet(){},now,logged};
  vm.createContext(c);vm.runInContext(code,c);return c;
}
const rand=()=>{let s=7;return()=>(s=s*16807%2147483647)/2147483647;};
test('a round needs four learned words with kanji',()=>{
  const c=ctx(['焼物','揚物','飲物']);assert.equal(c.relierWords(rand(),c.now),null);
});
test('a due word anchors the round and look-alikes sharing its kanji join it',()=>{
  const c=ctx(['焼物','揚物','飲物','巻物','定食','軽食','刺身','甘味'],['揚物']);
  const ws=c.relierWords(rand(),c.now).map(w=>w[0]);
  assert.equal(ws.length,4);assert.equal(ws[0],'揚物');assert.equal(new Set(ws).size,4);
  assert.ok(ws.filter(w=>w.includes('物')).length>=3,ws.join());
});
test('right links protect free recall, a wrong reading or meaning sends that card back',()=>{
  const c=ctx(['焼物','揚物','飲物','巻物'],['焼物','揚物']);const ws=['焼物','揚物','飲物','巻物'].map(w=>data.words.find(x=>x[0]===w));
  c.S.cards['m:飲物']={reps:1,due:c.now+864e5,introduced:2};
  c.relierResult(ws,[0,1,0,0],[0,0,1,0],c.now);
  assert.equal(c.S.cards['r:焼物'].g,undefined);assert.equal(c.S.cards['r:揚物'].g,0);assert.equal(c.S.cards['m:飲物'].g,0);assert.equal(c.S.cards['r:飲物'].g,undefined);assert.equal(c.S.cards['r:巻物'].g,undefined);
  assert.deepEqual(c.logged,[['r:揚物',false],['m:飲物',false]]);assert.equal(c.S.cards['r:焼物'].introduced,1);
});

test('matching respects the final review slot and protects the reading when meaning is missing',()=>{
  const keys=['焼物','揚物','飲物','巻物'],c=ctx(keys,keys),ws=keys.map(k=>data.words.find(w=>w[0]===k));
  c.S.todayIds=Array.from({length:39},(_,i)=>'other'+i);
  for(const k of keys.slice(1))c.S.cards['m:'+k]={reps:3,due:c.now-1,introduced:3};
  c.relierResult(ws,[0,0,0,0],[1,0,0,0],c.now);
  assert.equal(c.S.todayIds.length,40);
  assert.deepEqual(c.logged,[['m:揚物',true]]);
  assert.equal(c.LAST_GRADE.round.length,1);
  assert.equal(c.S.cards['r:焼物'].g,undefined);
  c.relierResult(ws,[1,1,1,1],[0,0,0,0],c.now);
  assert.equal(c.S.todayIds.length,40);
  assert.equal(c.S.cards['r:焼物'].g,undefined);
});
test('a practice-only round clears stale undo and cannot answer a pending confirmation',()=>{
  const c=ctx(['焼物']);c.LAST_GRADE={id:'previous'};
  c.S.cards['m:焼物']={reps:3,due:0,confirm:true};
  c.relierResult([['焼物']],[0],[0],c.now);
  assert.equal(c.LAST_GRADE,null);assert.equal(c.logged.length,0);
});
test('a matching round cannot reveal an imminent recall',()=>{
  const c=ctx(['焼物','揚物','飲物','巻物'],['焼物']);
  assert.equal(c.relierWords(rand(),c.now,'m:定食'),null);
});
