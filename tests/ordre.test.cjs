const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync('src/ordre.js','utf8');
const page=fs.readFileSync('index.html','utf8');
const data=JSON.parse(page.split(/\r?\n/).find(l=>l.startsWith('const DATA = ')).slice(13).replace(/;\s*$/,''));
const K=JSON.parse(fs.readFileSync('src/kanji.json','utf8'));
const rand=()=>{let s=7;return()=>(s=s*16807%2147483647)/2147483647;};
// Ordering cards run without a browser for their word picking, tiles and checking.
function ctx(cards={}){
  const c={WORDS:data.words,WMAP:Object.fromEntries(data.words.map(w=>[w[0],w])),KVG:data.kvg,K,S:{cards},isPhrase:w=>/ください|ます/.test(w),
    pick:(r,a)=>a[Math.floor(r()*a.length)],shuffle:(r,a)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}};
  vm.createContext(c);vm.runInContext(code,c);return c;
}
test('words of 2 to 6 characters fit, phrases and long words do not',()=>{
  const c=ctx();const w=k=>c.WMAP[k];
  assert.ok(c.ordFits(w('唐揚げ')));assert.ok(c.ordFits(w('親子丼')));
  assert.ok(!c.ordFits(w('本日のおすすめ')));assert.ok(!c.ordFits(['ください','ください','']));
});
test('ten tiles hold every character of the word, each once, and look-alikes of its kana',()=>{
  const c=ctx();
  for(const k of ['唐揚げ','焼おにぎり','塩ラーメン','親子丼']){const t=c.ordTiles(k,rand());
    assert.equal(t.length,10,k);assert.equal(new Set(t).size,10,k);for(const ch of k)assert.ok(t.includes(ch),k+ch);for(const ch of t)assert.ok(data.kvg[ch],ch);}
  const t=c.ordTiles('唐揚げ',rand());assert.ok(t.includes('け')||t.includes('ぺ'),t.join(''));
});
test('look-alikes include dakuten twins and small kana',()=>{
  const c=ctx();assert.ok(c.ordAlike('ば').includes('は'));assert.ok(c.ordAlike('ば').includes('ぱ'));assert.ok(c.ordAlike('ょ').includes('よ'));assert.ok(c.ordAlike('ッ').includes('ツ'));
});
test('the ordering version takes turns with the four choices',()=>{
  const c=ctx({'k:唐揚げ':{reps:1},'k:親子丼':{reps:2}});
  assert.ok(c.ordTurn('k:唐揚げ'));assert.ok(!c.ordTurn('k:親子丼'));assert.ok(!c.ordTurn('k:焼鳥'));
});
test('another spelling with the same reading is accepted',()=>{
  const c=ctx();assert.ok(c.ordRight('唐揚げ','唐揚げ'));assert.ok(!c.ordRight('唐揚げ','唐場げ'));
  const alt=data.words.find(w=>w[0]!=='唐揚げ'&&w[1]==='からあげ'&&[...w[0]].length===3);if(alt)assert.ok(c.ordRight('唐揚げ',alt[0]));
});
