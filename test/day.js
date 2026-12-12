// Deterministic clock, cyclic colour curves, and fixed-step migration.
'use strict';
const assert=require('node:assert/strict');
const SeaTime=require('../js/day.js');
require('../js/sim.js');
require('../js/shoal.js');
const day=SeaTime.create();
assert.equal(SeaTime.text(day.minutes),'12:00');
for(let i=0;i<21600;i++)day.step(1/60);
assert.equal(SeaTime.text(day.minutes),'12:00');
day.set(1439);day.step(10);
assert.equal(SeaTime.text(day.minutes),'23:59');
day.rate('fast');day.step(1/60);
assert.equal(SeaTime.text(day.minutes),'00:00');
day.step(24);
assert.equal(SeaTime.text(day.minutes),'00:00');
assert.deepEqual(SeaTime.presets.map(SeaTime.period),[0,1,2,3]);
day.set(1080);day.rate('classic');day.step(60);
assert.equal(day.minutes,1080);
assert.deepEqual(day.light,SeaTime.sample(720,false));
day.rate('auto');day.enable(false);day.step(30);assert.equal(day.minutes,1080);
day.enable(true);assert.equal(day.light.dusk,1);
assert.deepEqual(SeaTime.sample(0),SeaTime.sample(1440));
const params=m=>Object.values(SeaTime.sample(m)).flat().map(Number);
for(let i=0;i<1440;i++){
  const x=params(i),y=params(i+1);
  assert(x.every((v,j)=>Number.isFinite(v)&&Math.abs(v-y[j])<.04));
}
const mean=fish=>fish.reduce((sum,f)=>sum+f.y,0)/fish.length;
const Z=DiveSim,hero={x:1210,y:-832};
const sim=[Z.create(),Z.create()],models=[shoalModel(Z),shoalModel(Z)];
for(let i=0;i<360;i++){
  for(const night of [0,1]){
    Z.step(sim[night],{},night);
    models[night].step(hero,null,null,night);
    if(i%30===0)for(const f of models[night].fish)assert(!Z.solid(f.x,f.y));
  }
}
const shoal=models.map(m=>mean(m.fish)),reef=sim.map(s=>mean(s.fish.filter(f=>f.k===0)));
console.log('Rise in world units',shoal[1]-shoal[0],reef[1]-reef[0]);
assert(shoal[1]-shoal[0]>12);
assert(reef[1]-reef[0]>10);
assert.deepEqual(sim[0].p,sim[1].p);
console.log('Clock, interpolation, comparison mode, migration and player motion OK');
