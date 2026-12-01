const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/template.html','utf8');
function fixture(english=false){
  const c={LANG:english?'en':'fr',RD_SPLIT:{},document:{addEventListener(){}},tr:(fr,en)=>english?en:fr};
  vm.createContext(c);const a=source.indexOf('const KR='),b=source.indexOf('const NUMK=',a);vm.runInContext(source.slice(a,b),c);return c;
}
test('long vowels are accepted with explicit feedback instead of a perfect answer',()=>{
  for(const english of [false,true]){
    const c=fixture(english);
    for(const answer of ['biiru','bīru','ビール']){assert.equal(c.checkAnswer(answer,'ビール','ビール'),true);assert.equal(c.readingNote(answer,'ビール','ビール'),'');}
    assert.equal(c.checkAnswer('biru','ビール','ビール'),true);assert.match(c.readingNote('biru','ビール','ビール'),english?/long vowel/:/voyelle longue/);
    assert.match(c.readingNote('kare','カレー','カレー'),english?/long vowel/:/voyelle longue/);
    assert.equal(c.checkAnswer('ramen','ビール','ビール'),false);assert.equal(c.readingNote('ramen','ビール','ビール'),'');
    assert.equal(c.readingNote('gyūdon','牛丼','ぎゅうどん'),'');assert.equal(c.readingNote('gyuudon','牛丼','ぎゅうどん'),'');
  }
});
test('menu meanings come first and dictionary senses remain in the kanji sheet',()=>{
  const a=source.indexOf('const MENU_MEANINGS='),b=source.indexOf('function compMean(',a);
  for(const english of [false,true]){
    const c={LANG:english?'en':'fr',K:{米:['grain de riz, Amérique, un mètre','ベイ','こめ',[],null],瓶:['pot de fleurs, fiole, pot','ビン','',[],null]},KD:{},KVG:{}};
    vm.createContext(c);vm.runInContext(source.slice(a,b),c);
    assert.equal(c.kInfo('米').mean,english?'rice':'riz');assert.equal(c.kInfo('瓶').mean,english?'bottle':'bouteille');assert.match(c.kInfo('米').dictionaryMean,/Amérique/);
  }
});
