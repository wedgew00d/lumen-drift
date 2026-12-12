// node test/ecology.js — shared visitor, movement, song and automatic cadence.
'use strict';
const assert=require('node:assert/strict');
const Sea=require('../js/tide.js'),Life=require('../js/ecology.js');
require('../js/sim.js');
require('../js/shoal.js');
const Z=DiveSim;
for(const deep of [false,true]){
  const tide=Sea.create(),starts=[],sounds=[];
  for(let n=1;n<=224*60;n++){
    const last=tide.serial;
    tide.step({event:e=>sounds.push(e)},true,deep);
    if(last!==tide.serial)starts.push([n/60,tide.hunt,tide.rare]);
    if(n===223*60)assert.equal(tide.phase,'stars');
  }
  assert.deepEqual(starts,[[16,false,false],[75,false,false],[133,deep,false],[189,false,true]]);
  assert.deepEqual(sounds.filter(e=>e.t==='visitor').map(e=>e.at),deep?[8,22,25]:[]);
}
const tide=Sea.create('hunt'),l=Life.create(tide),cam={x:310,y:-797};
function run(n){
  for(let i=0;i<n;i++){
    tide.step(null,true,true);
    l.sample(true,cam,400,212);
  }
}
run(216);
assert(l.danger(440,-780)>l.danger(180,-780));
assert.equal(l.shade,0);
cam.x+=180;
run(100);
assert.equal(l.origin.x,310);
const sim=Z.create(),control=Z.create();
for(const s of [sim,control]){
  const pair=s.fish.filter(f=>f.k===1).slice(0,2);
  pair.forEach((f,i)=>Object.assign(f,{x:i?395:225,y:-770,vx:0,vy:.8}));
}
Z.step(sim,{},0,l);Z.step(control,{});
const pair=s=>s.fish.filter(f=>f.k===1).map(f=>f.vx);
assert(pair(sim)[0]<pair(control)[0] && pair(sim)[1]>pair(control)[1]);
run(104);
assert.equal(l.hush(420,-831),1);
assert.equal(l.hush(900,-845),0);
assert.equal(l.shade,0);
run(300);
assert.equal(l.head.x,310);
assert.equal(l.shade,1);
run(660);
assert(l.revive(400,-827)>.99 && l.revive(200,-900)<.01);
run(900);
assert(!l.hunt&&!l.shade&&!l.quiet);
tide.choose('hush');cam.x=1550;run(1);
const school=shoalModel(Z),calm=shoalModel(Z),p={x:1450,y:-854};
for(let i=0;i<18;i++){
  school.step(p,null,null,0,l);calm.step(p,null,null,0);
}
const spread=m=>m.fish.reduce((sum,f)=>sum+Math.abs(f.x-1550),0);
assert(spread(school)>spread(calm));
l.sample(false,cam,400,212);
assert.equal(l.hush(1550,-800),0);
assert.equal(l.danger(1550,-800),0);
tide.choose('off');l.sample(true,cam,400,212);
const notes=[],audio={event:e=>notes.push(e.hz)};
l.call(1500,-800);
for(let n=1;n<=720;n++){
  l.tick(audio);
  if(n===86)assert(l.answer(1587,-800)>.65 && l.answer(1674,-800)<.01);
  if(n===146)assert(l.answer(1674,-800)>.99);
}
assert.deepEqual(notes,[293.66,440,587.33]);
assert.equal(l.answer(1674,-800),0);
l.call(1550,-825);l.reset();
assert.equal(l.enabled,false);
assert(!l.hunt && !l.answer(1724,-825));
console.log('Deep passage, local hush, two school models, revival, chorus and reset OK');
