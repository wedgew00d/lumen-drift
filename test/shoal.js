// Deterministic fixed-step responses, independent of WebGL and render cadence.
'use strict';
const assert=require('node:assert/strict');
require('../js/sim.js');
require('../js/shoal.js');
const Z=DiveSim,model=shoalModel(Z),fish=model.fish;
const p={x:1450,y:-854},view={x:1550,y:-837},events=[];
const audio={event:e=>events.push([model.time,e])};
function advance(n,body=null){
  for(let i=0;i<n;i++){
    model.step(p,body,audio);
    if(i%10===0)for(const f of fish){
      assert(Number.isFinite(f.x+f.y+f.z+f.vx+f.vy+f.vz));
      assert(!Z.solid(f.x,f.y));
    }
  }
}
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
const offset=f=>f.y-f.home;
const spread=()=>mean(fish.map(f=>Math.abs(offset(f))));
assert.equal(fish.length,384);
advance(90);
const before=spread();
model.pulse(1550,-853,view);
advance(15);
const early=model.reached;
assert(early>0&&early<120);
advance(105);
assert(model.reached>360);
const high=mean(fish.filter(f=>f.side===1).map(offset));
const low=mean(fish.filter(f=>f.side===-1).map(offset));
const open=spread();
assert(high>20&&low< -20&&open>3*before);
advance(240);
const returned=spread();
assert(returned<before+3);
assert.deepEqual(events.map(v=>v[1].closing),[false,true]);
assert(events[1][0]-events[0][0]>2);
console.log({early,hit:model.reached,before,high,low,open,returned});
// The light only reaches 225 world units. Blips for distant clicks are silent.
model.pulse(1130,-800,view);advance(255);
assert.equal(model.reached,0);
assert.equal(events.length,2);
const snapshot=()=>fish.map(f=>[f.x,f.y,f.z]);
model.start();advance(90);
const original=snapshot();
model.start();advance(90);
assert.deepEqual(snapshot(),original);
// Compare trajectories at the same instant, with and without an obstruction.
const b={x:fish[5].x+3,y:fish[5].y,z:fish[5].z,r:28};
advance(20,[b]);
assert(fish.every(f=>Math.hypot(f.x-b.x,f.y-b.y,f.z-b.z)>=31.999));
assert(fish[5].alert>.2);
const displaced=snapshot()[5];
model.start();advance(110);
assert(Math.hypot(...displaced.map((v,i)=>v-snapshot()[5][i]))>10);
// A nearby swimmer displaces neighbours without waiting for a light pulse.
const diver={x:fish[0].x,y:fish[0].y};
const withDiver=shoalModel(Z);
advance(25);
for(let i=0;i<135;i++)withDiver.step(i<110?p:diver,null);
assert(Math.hypot(fish[0].x-withDiver.fish[0].x,fish[0].y-withDiver.fish[0].y)>1);
// Rapid re-triggers replace the front. The audio gate prevents stacked attacks.
model.start();events.length=0;
for(let j=0;j<10;j++){model.pulse(1550,-853,view);advance(10);}
assert(events.length<=2);
advance(2100);
assert(spread()<12);
console.log('Reset, obstacle, diver, retrigger and full circuit OK');
