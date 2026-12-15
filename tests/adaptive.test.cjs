const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../src/adaptive.js'),P=require('../src/progress.js'),F=require('../src/scheduler.js');
const day=86400000,t=Date.UTC(2026,11,15,12);
const card={reps:3,lr:t-7*day,due:t,s:7,d:5,lapses:0,ivl:7,ease:2.5,at:t};
const row=(i,ok=1,other={})=>A.event({...card,lr:t+(i-7)*day},{mode:'r',ok,...other},t+i*day);
test('first-try evidence excludes hints from unaided retention and keeps media distinct',()=>{
 const rows=[row(0,1,{media:0}),row(1,1,{media:2}),row(2,0,{hints:1}),row(3,1,{mode:'wall'})];
 const s=A.summary({'r:牛丼':{trace:rows}});
 assert.equal(s.varied,1);assert.deepEqual(s.bands[1],[2,2]);assert.deepEqual(s.assisted,[0,1]);
 assert.equal(s.fits[0].n,2);assert.equal(rows[0][7],900);assert.equal(rows[0][8],168);
});
test('recent mistakes boost one pair and independent successes reduce it',()=>{
 const trace=[row(0,0,{wrong:'豚丼'}),row(1,0,{wrong:'豚丼'})],cards={'r:牛丼':{trace}};
 const score=()=>A.pairs(cards,'牛丼',t+2*day).get('豚丼');
 const first=score();assert.ok(first>1.8);trace.push(row(2,1,{hints:2}));assert.equal(score(),first);
 trace.push(row(2));assert.ok(score()<first);assert.ok(A.pairs(cards,'牛丼',t+32*day).get('豚丼')<first/2);
});
test('priorities respect overdue days and support variation avoids an immediate repeat',()=>{
 const cards={a:{due:t-day},b:{due:t,trace:[row(0,0,{media:2})]},c:{due:t}};
 assert.deepEqual(A.priority(['c','b','a'],cards,t),['a','b','c']);
 assert.notEqual(A.medium(cards.b,11,()=>.5),2);
 assert.equal(A.variant({trace:[row(0,0,{mode:'hunt'}),row(1,1,{mode:'m'})]},'m',['hunt','m']),'hunt');
});
test('calibration requires a long history and out-of-sample benefit',()=>{
 const misses=Array.from({length:200},(_,i)=>row(i,+(i%3!==0)));
 assert.equal(A.calibrate(misses.slice(0,159)).factor,1);
 assert.equal(A.calibrate(misses.map(e=>[t,...e.slice(1)])).factor,1);
 assert.equal(A.calibrate(misses).factor,.9);
 assert.equal(A.calibrate(misses.map((e,i)=>i<150?e:row(i))).factor,1);
 assert.equal(F.review(card,2,false,t,.9).ivl,23);
 assert.equal(F.review(card,2,false,t,1.3).ivl,25);
 assert.equal(F.review(card,0,false,t,.9).due,t+600000);
 assert.equal(F.review(card,2,true,t,.9).confirm,true);
});
test('bounded traces validate and sync with their owner, without free text',()=>{
 const id='r:牛丼',s=P.fresh();let c=s.cards[id]={...card};
 for(let i=0;i<10;i++){let old=c;c=s.cards[id]={...old,at:t+i*day};A.record(c,old,{mode:'r',ok:true,input:'not stored'});}
 assert.equal(c.trace.length,8);assert.ok(!JSON.stringify(c).includes('not stored'));
 const valid=P.validate(s,[id],['牛丼']);assert.deepEqual(valid.cards[id].trace,c.trace);
 c.trace.push(row(12,0,{wrong:'not a word'}));assert.equal(P.validate(s,[id],['牛丼']).cards[id].trace.length,7);
 const newer=P.fresh();newer.cards[id]={...card,at:t+20*day};
 assert.equal(P.merge(valid,newer,F.dayKey).cards[id].trace,undefined);
 const large=P.fresh();for(let i=0;i<200;i++)large.cards[i]={...card,trace:Array.from({length:8},(_,j)=>row(j))};
 P.trimTrace(large);assert.equal(A.summary(large.cards).total,1200);
});
