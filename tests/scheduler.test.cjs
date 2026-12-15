const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/scheduler.js');
const minute=60000,day=86400000;
const now=new Date(2026,11,1,14).getTime();
test('new cards take short steps before graduating, without mutating their input',()=>{
  assert.equal(S.schedule(null,0,now).due,now+minute);
  assert.equal(S.schedule(null,1,now).due,now+6*minute);
  const c=S.schedule(null,0,now),copy=structuredClone(c),good=S.schedule(c,2,now+minute);
  assert.deepEqual(c,copy);assert.equal(good.reps,1);assert.equal(good.due,S.dueIn(1,now+minute));
  assert.ok(S.schedule(null,3,now).due>good.due);
});
test('legacy cards acquire FSRS state and ratings keep ordered intervals',()=>{
  const c={due:now,ivl:20,ease:2.5,reps:5,lapses:0};
  const grades=[0,1,2,3].map(g=>S.schedule(c,g,now));
  for(const x of grades){assert.ok(Number.isFinite(x.s)&&x.s>0);assert.ok(x.d>=1&&x.d<=10);assert.ok(x.due>now);}
  assert.equal(grades[0].reps,0);assert.equal(grades[0].lapses,1);assert.equal(grades[0].due,now+10*minute);
  assert.ok(grades[1].due<=grades[2].due);assert.ok(grades[2].due<grades[3].due);assert.equal(c.s,undefined);
  const relearn=S.schedule(grades[0],2,now+10*minute);assert.equal(relearn.reps,1);assert.ok(relearn.due>now);
});
test('repeated reviews stay finite through success and lapse cycles',()=>{
  let c=null,t=now;
  for(let i=0;i<200;i++){c=S.schedule(c,i%9===0?0:2,t);assert.ok(c.s>0&&Number.isFinite(c.s));assert.ok(c.d>=1&&c.d<=10);assert.ok(c.due>t);t=c.due;}
});
test('study day changes at 4 AM and calendar intervals survive DST',()=>{
  const old=process.env.TZ;process.env.TZ='Europe/Paris';
  try{
    assert.equal(S.dayKey(new Date(2026,11,1,3,59).getTime()),'2026-11-30');
    assert.equal(S.dayKey(new Date(2026,11,1,4,0).getTime()),'2026-12-01');
    for(const [month,date,hours] of [[2,28,23],[9,24,25]]){
      const t=new Date(2026,month,date,4).getTime(),next=S.dayStart(1,t);
      assert.equal(S.dayKey(next),`2026-${String(month+1).padStart(2,'0')}-${date+1}`);assert.ok(S.dayStart(1,next)>next);assert.equal(new Date(next).getHours(),4);assert.equal(new Date(next).getDate(),date+1);assert.equal((next-t)/3600000,hours);
    }
  }finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}
});

test('guided success requires confirmation before granting a long interval',()=>{
  const c={reps:3,ivl:7,s:7,d:5,lr:now-7*day,due:now,lapses:0,ease:2.5};
  const pending=S.review(c,2,true,now);
  assert.equal(S.review(c,2,false,now).ivl,25);
  assert.equal(pending.confirm,true);assert.equal(pending.due,S.dueIn(7,now));
  assert.equal(pending.lr,c.lr);assert.equal(pending.s,c.s);
  const next=S.review(pending,2,false,pending.due);
  assert.equal(next.confirm,undefined);assert.equal(next.reps,4);
  assert.equal(S.review(c,0,true,now).due,now+10*minute);
});

test('due production precedes hints for the same word and future steps stay pending',()=>{
  const vm=require('node:vm'),src=require('node:fs').readFileSync('src/template.html','utf8');
  const c={REPLAY_ID:null,SESSION:null,RECENT:[],S:{cards:{'r:牛丼':{due:now+60000}},newToday:10},CARDS:['r:牛丼'],revCap:()=>40,revsToday:()=>0,newQuota:()=>10,MIN:60000,Date:{now:()=>now},fresh:()=>true};
  vm.runInNewContext(src.slice(src.indexOf('function recallFirst'),src.indexOf('function schedule(c,g')),c);
  assert.deepEqual([...c.recallFirst(['m:牛丼','k:牛丼','r:牛丼','m:天丼'])],['r:牛丼','m:天丼']);
  assert.equal(c.nextCard(),null);assert.equal(c.pendingStep(now),now+60000);
});
