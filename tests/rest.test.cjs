const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/rest.js');
test('disabling drawings while a lock is pending releases the eventual lock',async()=>{
  let enabled=true,resolve,released=0;
  const c=R.wakeLock({request:()=>new Promise(r=>resolve=r),allowed:()=>enabled,hidden:()=>false});
  const work=c.awake();await Promise.resolve();enabled=false;c.release();
  resolve({release:async()=>released++,addEventListener(){}});await work;assert.equal(released,1);
});
test('a stale request cannot steal a newer lock; rest releases the active lock',async()=>{
  let resolve1,resolve2,release1=0,release2=0,n=0,fire;
  const c=R.wakeLock({request:()=>new Promise(r=>{if(n++)resolve2=r;else resolve1=r;}),allowed:()=>true,hidden:()=>false,setTimer:f=>(fire=f,1),clearTimer(){}});
  const a=c.awake();await Promise.resolve();c.release();const b=c.awake();await Promise.resolve();
  resolve2({release:async()=>release2++,addEventListener(){}});await b;
  resolve1({release:async()=>release1++,addEventListener(){}});await a;
  assert.equal(release1,1);assert.equal(release2,0);c.rest();fire();assert.equal(release2,1);
});
test('idle timeout accepts only its explicit options',()=>{
  assert.equal(R.delay(null),60000);assert.equal(R.delay('0'),0);assert.equal(R.delay('180000'),180000);assert.equal(R.delay('-1'),60000);
});
test('mobile drawing buffers follow displayed size and preserve the original data',()=>{
  const d={w:1400,h:1400,wk:.5,strokes:[[[100,200,4],[200,300,5]]],wash:[{R:5,polys:[[[1,2],[3,4]]],rows:[[1,2,3,4]]}]},copy=structuredClone(d);
  const out=R.scaleDrawing(d,355,700,2);assert.ok(out.w<=640);assert.ok(out.w/out.h===1);assert.deepEqual(d,copy);
  assert.equal(out.strokes[0][0][2],4*out.renderScale);assert.equal(out.wash[0].rows[0][3],4*out.renderScale);
  assert.equal(R.scaleDrawing(d,1600,1000,2).w,1400);
});
test('keep-screen-on setting holds the lock through the rest screen',async()=>{
  let keep=true,released=0,timers=0;
  const c=R.wakeLock({request:async()=>({release:async()=>released++,addEventListener(){}}),allowed:()=>true,hidden:()=>false,keep:()=>keep,setTimer:f=>(timers++,f(),1),clearTimer(){}});
  await c.awake();c.rest();assert.equal(timers,0);assert.equal(released,0);
  keep=false;c.rest();assert.equal(timers,1);assert.equal(released,1);
});
test('dense fill rows become a few broad back-and-forth passes; other strokes are kept',()=>{
  const line=[[0,0,2],[5,5,2],[9,3,1]],rows=[];for(let y=10;y<60;y+=4.2)rows.push([[20,y,6],[120,y,6]]);
  const out=R.fillPasses([line,...rows,line]);
  assert.equal(out[0],line);assert.equal(out[out.length-1],line);
  const fills=out.filter(s=>s.broad);assert.equal(fills.length,1);assert.ok(fills[0][0][2]>6);
  const ys=fills[0].map(p=>p[1]),hw=fills[0][0][2];assert.ok(Math.min(...ys)-hw<=10&&Math.max(...ys)+hw>=56);
});
