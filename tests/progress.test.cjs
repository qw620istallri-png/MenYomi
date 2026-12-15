const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../src/progress.js');
const ids=['r:焼鳥','m:焼鳥','r:ライス','m:ライス'],words=['焼鳥','ライス'];
const card=(at,extra={})=>({due:at+86400000,ivl:1,ease:2.5,reps:1,lapses:0,at,...extra});
const day=t=>new Date(t).toISOString().slice(0,10);
const read=s=>P.validate(JSON.parse(s),ids,words);
test('legacy progress migrates without losing its cards',()=>{
  const old={cards:{'r:焼鳥':card(1)},day:'2026-11-25',newToday:1,newPer:20};
  const result=P.validate(old,ids,words);assert.deepEqual(result.cards,old.cards);assert.equal(result.newPer,20);assert.deepEqual(result.queue,[]);
});
test('invalid imports never yield an applicable state',()=>{
  for(const bad of [null,{}, {cards:null},{cards:[]},{cards:{'r:焼鳥':{due:'wrong'}}},{cards:{'r:焼鳥':card(NaN)}},{cards:{'r:unknown':card(1)}},{cards:{},newPer:0},{cards:{},todayIds:['bad']},{cards:{},favorites:{'ライス':{on:'true',at:1}}}]) assert.equal(P.validate(bad,ids,words),null);
});
test('merge keeps newer ratings and counts distinct introductions across devices',()=>{
  const t=Date.UTC(2026,10,25,12),a=P.fresh(),b=P.fresh();a.day=b.day=day(t);a.newToday=b.newToday=1;
  a.cards['r:焼鳥']=card(t,{introduced:t});b.cards['r:ライス']=card(t+1,{introduced:t+1});
  b.cards['r:焼鳥']=card(t+2,{introduced:t});
  const merged=P.merge(a,b,day);assert.equal(merged.cards['r:焼鳥'].at,t+2);assert.equal(merged.newToday,2);assert.equal(Object.keys(merged.cards).length,2);
});
test('undo tombstones survive merging an old cloud snapshot',()=>{
  const old=P.fresh(),undone=P.fresh();old.cards['r:焼鳥']=card(10);undone.removed['r:焼鳥']=11;
  assert.equal(P.merge(undone,old,day).cards['r:焼鳥'],undefined);
  undone.cards['r:焼鳥']=card(12);assert.equal(P.merge(undone,old,day).cards['r:焼鳥'].at,12);
});
test('undo restores the daily budget and removes its first-attempt result after sync',()=>{
  const at=Date.UTC(2026,10,25,12),old=P.fresh(),undone=P.fresh(),d=day(at);
  old.day=undone.day=d;old.cards['r:焼鳥']=card(at,{introduced:at});old.newToday=1;old.activity[d]={'r:焼鳥':{ok:false,at}};old.days[d]=[0,1];
  undone.removed['r:焼鳥']=at+1;undone.activityRemoved[d]={'r:焼鳥':at+1};
  const merged=P.merge(undone,old,day);assert.equal(merged.newToday,0);assert.deepEqual(merged.days[d],[0,0]);
  undone.activity[d]={'r:焼鳥':{ok:true,at:at+2}};
  assert.deepEqual(P.merge(undone,old,day).days[d],[1,1]);
});
test('removed favourites stay removed and study records deduplicate',()=>{
  const a=P.fresh(),b=P.fresh();a.favorites['ライス']={on:true,at:1};b.favorites['ライス']={on:false,at:2};
  a.activity['2026-11-25']={'r:焼鳥':{ok:false,at:1}};b.activity['2026-11-25']={'r:焼鳥':{ok:true,at:2},'m:ライス':{ok:true,at:3}};
  const merged=P.merge(a,b,day);assert.equal(merged.favorites['ライス'].on,false);assert.deepEqual(merged.days['2026-11-25'],[1,2]);
  assert.deepEqual(P.merge(merged,merged,day),merged);
});
test('transaction retry preserves two concurrent devices and never mutates their local state',async()=>{
  let value=null,version=0,retries=0;
  const F={async runTransaction(db,fn){for(let i=0;i<5;i++){const v=version;let write;const snapshot=value;
    const result=await fn({async get(){await new Promise(r=>setImmediate(r));return {exists:()=>snapshot!==null,data:()=>snapshot};},set(ref,data){write=data;}});
    if(v!==version){retries++;continue;}value=write;version++;return result;
  }throw Error('too many retries');}};
  const a=P.fresh(),b=P.fresh();a.cards['r:焼鳥']=card(10);b.cards['r:ライス']=card(11);
  await Promise.all([P.commit(F,{},'users/test',a,read,day),P.commit(F,{},'users/test',b,read,day)]);
  assert.ok(retries>0);assert.equal(Object.keys(read(value.s).cards).length,2);assert.equal(Object.keys(a.cards).length,1);
});
test('invalid remote data aborts before any write',async()=>{
  let wrote=false;const F={runTransaction:(_,fn)=>fn({get:async()=>({exists:()=>true,data:()=>({s:'{"cards":null}'})}),set(){wrote=true;}})};
  await assert.rejects(P.commit(F,{},'test',P.fresh(),read,day),/invalid-remote/);assert.equal(wrote,false);
});
test('review days, shop stamps and counters survive the 90-day trim and merge',()=>{
  const a=P.fresh(),b=P.fresh();a.rdays=['2025-01-02'];a.days={'2026-11-20':[1,2]};a.stamps={ramen:5,sushi:9};a.firsts=3;delete a.nrev;
  b.rdays=['2025-01-03','2025-01-02'];b.stamps={ramen:4};b.firsts=7;b.nrev=40;
  const v=P.validate(a,ids,words);assert.deepEqual(v.rdays,['2025-01-02','2026-11-20']);assert.equal(v.nrev,2);
  const m=P.merge(v,P.validate(b,ids,words),day);assert.deepEqual(m.rdays,['2025-01-02','2025-01-03','2026-11-20']);
  assert.deepEqual({...m.stamps},{ramen:4,sushi:9});assert.equal(m.firsts,7);assert.equal(m.nrev,40);
  for(const bad of [{cards:{},rdays:'x'},{cards:{},rdays:['2025-1-2']},{cards:{},stamps:{'Bad!':1}},{cards:{},firsts:-1}]) assert.equal(P.validate(bad,ids,words),null);
});

test('renamed words keep their cards and history',()=>{
  const old={cards:{'r:焼き':card(1),'m:焼き':card(2)},todayIds:['r:焼き'],favorites:{'焼き':{on:true,at:1}},activity:{'2026-11-25':{'r:焼き':{ok:true,at:1}}}};
  const moved=P.rename(old,{'焼き':'焼鳥'});const result=P.validate(moved,ids,words);
  assert.deepEqual(Object.keys(result.cards).sort(),['m:焼鳥','r:焼鳥']);assert.deepEqual(result.todayIds,['r:焼鳥']);assert.equal(result.favorites['焼鳥'].on,true);assert.ok(result.activity['2026-11-25']['r:焼鳥']);
});
test('FSRS memory state survives validation',()=>{
  const result=P.validate({cards:{'r:焼鳥':card(1,{s:3.7,d:5.2,lr:1})}},ids,words);
  assert.equal(result.cards['r:焼鳥'].s,3.7);assert.equal(result.cards['r:焼鳥'].d,5.2);assert.equal(result.cards['r:焼鳥'].lr,1);
});


test('concurrent counters add work, deduplicate sync and retain undo',()=>{
  const legacy={...P.fresh(),nrev:100,firsts:10},a=P.validate(legacy,ids,words),b=P.validate(legacy,ids,words);
  P.bump(a,'phone','reviews');P.bump(b,'desktop','reviews');P.bump(a,'phone','firsts');P.bump(b,'desktop','firsts');
  const m=P.merge(a,b,day);assert.equal(m.nrev,102);assert.equal(m.firsts,12);
  assert.deepEqual(P.merge(m,m,day),m);assert.deepEqual(P.merge(b,a,day).totals,m.totals);
  const stale=structuredClone(m);P.bump(m,'phone','undone');assert.equal(P.merge(m,stale,day).nrev,101);
  assert.equal(P.validate(m,ids,words).nrev,101);
});
test('an undone only review removes the day even after an old snapshot merges',()=>{
  const a=P.fresh(),d='2026-12-01';a.rdays=[d];a.rdaysAt={[d]:10};a.days[d]=[1,1];a.activity[d]={'r:焼鳥':{ok:true,at:10}};
  const b=structuredClone(a);b.rdaysRemoved={[d]:11};b.activityRemoved[d]={'r:焼鳥':11};b.days[d]=[0,0];b.activity[d]={};b.rdays=P.reviewDays(b);
  const m=P.merge(a,b,day);assert.deepEqual(m.rdays,[]);
  m.rdaysAt[d]=12;m.days[d]=[1,1];assert.deepEqual(P.reviewDays(m),[d]);
});
test('counter validation rejects malformed components',()=>{
  for(const d of [{reviews:1,undone:2,firsts:0},{reviews:-1,undone:0,firsts:0},{reviews:1.5,undone:0,firsts:0}])assert.equal(P.validate({...P.fresh(),totals:{baseReviews:0,baseFirsts:0,devices:{phone:d}}},ids,words),null);
});
test('the actual undo handler reverses totals and days without erasing another card',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync('src/template.html','utf8');
  const d='2026-12-01',before=P.validate({...P.fresh(),day:d},ids,words),s=structuredClone(before);
  s.cards['r:焼鳥']=card(10,{introduced:Date.UTC(2026,11,1,10)});s.cards['r:ライス']=card(11,{introduced:Date.UTC(2026,11,1,11)});s.todayIds=['r:焼鳥','r:ライス'];s.newToday=2;
  s.activity[d]={'r:焼鳥':{ok:true,at:10},'r:ライス':{ok:true,at:11}};s.days[d]=[2,2];s.rdays=[d];s.rdaysAt[d]=11;
  P.bump(s,'phone','reviews');P.bump(s,'phone','reviews');
  const c={S:s,Progress:P,COUNTER_DEVICE:'phone',LAST_GRADE:{id:'r:焼鳥',state:before,session:null,counted:true},cancelAuto(){},dayKey:day,today:()=>d,copySession:x=>x,store:{set(){}},SKEY:'test',showCard(){},toast(){},tr:f=>f};
  vm.createContext(c);const a=source.indexOf('function undoGrade(){'),b=source.indexOf('// meaning and recall cards',a);vm.runInContext(source.slice(a,b)+'undoGrade();',c);
  assert.equal(c.S.nrev,1);assert.equal(c.S.newToday,1);assert.equal(c.S.activity[d]['r:焼鳥'],undefined);assert.ok(c.S.activity[d]['r:ライス']);assert.deepEqual(Array.from(c.S.days[d]),[1,1]);assert.deepEqual(Array.from(P.reviewDays(c.S)),[d]);
});

test('round undo restores multiple cards, keeps prior activity and survives a stale merge',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync('src/template.html','utf8');
  const d='2026-12-01',before=P.fresh();before.day=d;
  const keys=['r:焼鳥','r:ライス'];
  for(const id of keys)before.cards[id]=card(10,{confirm:true});
  assert.equal(P.validate(before,ids,words).cards[keys[0]].confirm,true);
  before.todayIds=[keys[0]];before.activity[d]={[keys[0]]:{ok:true,at:1}};before.days[d]=[1,1];before.rdays=[d];
  P.bump(before,'phone','reviews');
  const s=structuredClone(before);s.todayIds=keys.slice();s.days[d]=[1,2];s.activity[d][keys[1]]={ok:false,at:20};
  for(const id of keys)s.cards[id]=card(20);
  P.bump(s,'phone','reviews');const stale=structuredClone(s);
  const c={S:s,Progress:P,COUNTER_DEVICE:'phone',LAST_GRADE:{state:before,round:keys.map((id,i)=>({id,counted:!!i,at:20}))},cancelAuto(){},dayKey:day,today:()=>d,store:{set(){}},SKEY:'test',showCard(){},toast(){},tr:f=>f};
  vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function undoGrade(){'),source.indexOf('// meaning and recall cards'))+'undoGrade();',c);
  for(const state of [s,P.merge(s,stale,day)]){
    for(const id of keys)assert.equal(state.cards[id].confirm,true);
    assert.equal(state.nrev,1);assert.deepEqual([...state.days[d]],[1,1]);
  }
});
