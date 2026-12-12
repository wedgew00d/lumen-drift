const assert=require('node:assert/strict');
const Sea=require('../js/tide.js');
const advance=(sea,n,audio,enabled=true)=>{
  for(let i=0;i<n;i++)sea.step(audio,enabled);
};
const tide=Sea.create(),silent=Sea.create(null,true),mirror=Sea.create();
const cues=[],audio={event:e=>cues.push(e.at)};
advance(silent,20000,audio);
assert.equal(silent.active,false);
assert.equal(silent.quiet,true);
silent.choose('shadow');
assert.equal(silent.seconds,8);
silent.choose('off');
advance(silent,20000,audio);
assert.deepEqual(cues,[]);
advance(tide,16*60-1);
assert.equal(tide.active,false);
tide.step(audio,true);
assert.equal(tide.phase,'shadow');
advance(tide,38*60,audio,false);
assert.equal(tide.seconds,0);
advance(tide,38*60,audio);
assert.equal(tide.active,false);
assert.deepEqual(cues,[5,12,26,29]);
advance(mirror,54*60);
const passages=[];
for(let i=0;i<330*60;i++){
  tide.step(audio,true);mirror.step(null,true);
  assert.equal(tide.phase,mirror.phase);
  assert.equal(tide.dir,mirror.dir);
  if(tide.active&&tide.serial!==passages.at(-1)?.serial)
    passages.push({serial:tide.serial,rare:tide.rare,alone:tide.alone});
}
assert.deepEqual(passages.slice(0,3).map(s=>s.rare),[false,false,true]);
assert.equal(passages[0].alone,true);
assert.equal(cues.filter(x=>x===42).length,1);
for(const phase of Object.keys(Sea.names)){
  tide.choose(phase);
  assert.equal(tide.title,Sea.names[phase]);
}
tide.choose('stars');
advance(tide,11*60);
assert.equal(tide.active,false);
assert.equal(tide.quiet,false);
tide.choose('invalid');
assert.equal(tide.active,false);
console.log('Tide timing, drift-free replay, automatic starfall, rest and audio cues OK');
