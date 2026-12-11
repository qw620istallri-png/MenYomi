const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync('index.html','utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const PHO=JSON.parse(script.match(/const PHO=(\{.*?\});\n/)[1]);
const table=JSON.parse(fs.readFileSync('src/photos.json','utf8'));

test('every photo listed has its file, an author or a link, and a licence',()=>{
  assert.ok(Object.keys(table).length>0);
  for(const [w,p] of Object.entries(table)){
    assert.match(p.id,/^[0-9a-f]{12}$/,w);assert.ok(fs.existsSync(path.join('photos',p.id+'.webp')),w);
    assert.ok(p.licence,w);assert.ok(p.file,w);
  }
  for(const f of fs.readdirSync('photos'))assert.ok(Object.values(table).some(p=>p.id+'.webp'===f),'unused file '+f);
});

test('the built app carries the photo table, and other spellings share the dish photo',()=>{
  for(const [w,p] of Object.entries(table))assert.equal(PHO[w][0],p.id,w);
  if(table['たこ焼き'])assert.equal(PHO['蛸焼'][0],table['たこ焼き'].id);
  assert.doesNotMatch(html,/__PHOTO(DATA|S_JS)__/);
});

test('photos are cached on first view and kept across app updates',async()=>{
  const sw=fs.readFileSync('sw.js','utf8');assert.ok(sw.includes("PHOTO_CACHE='menyomi-photos'"));
  const handlers={},opened=[],deleted=[];let response,fetches=0,work;
  vm.runInNewContext(sw,{self:{addEventListener:(k,fn)=>handlers[k]=fn,clients:{claim:async()=>{}}},URL,location:{origin:'https://example.test'},
    caches:{open:async name=>{opened.push(name);return{match:async()=>undefined,put:async()=>{}};},keys:async()=>['menyomi-photos','menyomi-old'],delete:async k=>deleted.push(k)},
    fetch:async()=>{fetches++;return new Response('photo');}});
  handlers.fetch({request:{url:'https://example.test/MenYomi/photos/abc.webp',method:'GET',mode:'no-cors'},respondWith:p=>response=p});
  assert.equal(await (await response).text(),'photo');assert.equal(fetches,1);assert.deepEqual(opened,['menyomi-photos']);
  handlers.activate({waitUntil(p){work=p;}});await work;assert.deepEqual(deleted,['menyomi-old']);
});
