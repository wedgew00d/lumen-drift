// node test/terrain.js — exercise the same movement and collision code as play.
'use strict';
const assert = require('node:assert/strict');
require('../js/sim.js');
const Z = globalThis.DiveSim;
const upper = [[310, -873], [901, -873]];
const lower = [[310, -873], [550, -873], [580, -955], [784, -958],
  [806, -948], [825, -930], [838, -886], [901, -861]];
function swim(route) {
  const s = Z.create(), p = s.p;
  [p.x, p.y] = route[0];
  for (const [x, y] of route.slice(1)) {
    for (let k=0; Math.hypot(p.x-x, p.y-y)>1.4; k++) {
      assert(k<450, 'Blocked at '+[p.x, p.y]+' en route to '+[x, y]);
      Z.step(s, {ax:(x-p.x)*.14-p.vx*.9, ay:(y-p.y)*.14-p.vy*.9, boost:true});
      assert(!Z.hitBody(p.x, p.y));
    }
  }
  const target=route[route.length-1][0];
  assert.equal(Z.inCave(p),target===901);
  assert.equal(Z.inBasin(p),target===1750);
  assert.equal(Z.inVents(p),target===2510);
  assert.equal(Z.inGeode(p),target===3290);
  assert.equal(Z.inWreck(p),target>=3410&&target<4360);
  assert.equal(Z.inAbyss(p),target>=4360);
}
assert(Z.solid(734,-912));
assert(!Z.hitBody(734,-873) && !Z.hitBody(734,-958));
// Across two decks, out via the fracture, and back along the upper edge.
const cabin=[[3290,-854],[3776,-854],[3865,-854],[4030,-833],[4190,-797]];
const breach=[[3776,-854],[3860,-854],[3860,-698],[4070,-675],[4190,-695],[4190,-797]];
for(const [x,to,y,m,h] of Z.decks){
  assert(Z.solid((x+to)/2,y+m*(to-x)/2-h/2));
}
for (const route of [[[4190,-797],[4290,-854],[4650,-854],[4912,-854],[5300,-854],[5700,-854]],cabin,breach,upper, lower, [[2510,-854],[2920,-854],[3290,-854]], [[1750,-854],[2222,-854],[2510,-854]], [[901,-861],[1450,-861],[1750,-861]]]) {
  swim(route);
  swim([...route].reverse());
}
console.log('All routes swimmable in both directions');

// Flood the deep region at the mesh resolution, taking body size into account.
const w=Z.WORLD/Z.STEP+1, h=(-Z.SEABED-Z.DEEP)/Z.STEP+1;
const water = new Uint8Array(w*h);
for(let i=0;i<water.length;i++) {
  const x=(i%w)*Z.STEP, d=Z.DEEP+Math.floor(i/w)*Z.STEP;
  water[i]=!Z.hitBody(x,-d);
}
const stack=[320/Z.STEP];
assert(water[stack[0]]);
while(stack.length) {
  const i=stack.pop();
  if(!water[i]) continue;
  water[i]=0;
  for(const j of [i-1,i+1,i-w,i+w]) if(water[j]) stack.push(j);
}
assert.equal(water.indexOf(1),-1,'Isolated water pocket');
console.log('Deep region connected');
