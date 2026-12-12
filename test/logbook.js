// Exercise the same trail bitset and save/load paths used in the game.
'use strict';
const assert=require('node:assert/strict');
require('../js/sim.js');
require('../js/logbook.js');
const Z=DiveSim,{survey,key}=DiveLog;
const db=new Map();
const storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
// v0.11.0 had a 660 m wide sea. Keep the previous 1 m map, first
// sighting, and no invented cells in the newly opened eastern region.
const compact=survey({...Z,WORLD:2640},storage);
compact.visit({x:2222,y:-854});compact.record(7,{x:2222,y:-854});compact.flush();
assert.equal(compact.visited.length,21533);
const expanded=survey({...Z,WORLD:3480},storage);
assert.equal(expanded.found.shrimp,213.5);
assert.equal(expanded.regions,32);
const k=expanded.cols*213+555;
assert(expanded.visited[k>>3]&(1<<(k&7)));
expanded.visit({x:2920,y:-854});expanded.record(8,{x:2920,y:-854});expanded.flush();
assert.equal(survey(Z,storage).regions,96);
assert.deepEqual(survey(Z,storage).found,{shrimp:213.5,nautilus:213.5});
const east=survey({...Z,WORLD:4380},storage);
assert.equal(east.cols,1095);
const ix=east.cols*213+730;
assert(east.visited[ix>>3]&(1<<(ix&7)));
east.visit({x:3776,y:-854});east.record(10,{x:3776,y:-854});east.flush();
const after=survey(Z,storage);
assert.equal(after.regions,224);
assert.deepEqual(after.found,{shrimp:213.5,nautilus:213.5,lantern:213.5});
assert.equal(after.cols,1455);
const savedShip=213*1455+944;
assert(after.visited[savedShip>>3]&(1<<(savedShip&7)));
after.visit({x:4912,y:-854});after.record(11,{x:4912,y:-854});after.flush();
east.visit({x:3776,y:-860});east.flush();
assert.equal(east.saved,false);
assert.equal(survey(Z,storage).regions,480);
assert.equal(survey(Z,storage).found.astral,213.5);
db.clear();
const news=[];
const log=survey(Z,storage,i=>news.push(i));
const other=survey(Z,storage);
const touched=(book,x,y)=>{
  const i=Math.floor(x/Z.STEP)+Math.floor(-y/Z.STEP)*book.cols;
  return !!(book.visited[i>>3]&(1<<(i&7)));
};
assert.equal(log.visited.length,Math.ceil(1455*261/8));
const a={x:300,y:-48},b={x:1450,y:-854};
log.visit(a);log.record(0,a);log.record(1,a);
log.visit(b);log.record(4,b);log.record(4,{...b,y:-860});
assert.deepEqual(news,[0,4]);
log.flush();
const saved=survey(Z,storage);
assert.deepEqual(saved.found,{shoal:12,whale:213.5});
assert.equal(saved.regions,17);
assert(touched(saved,300,-48)&&touched(saved,1450,-854));
assert.equal(touched(saved,875,-451),false);
assert.equal(touched(saved,1600,-854),false);
assert.equal(saved.visited.reduce((s,v)=>s+v.toString(2).replace(/0/g,'').length,0),2);
const game=Z.create();
Object.assign(game.p,b);
for(let i=0;i<320;i++){
  Z.step(game,{right:true,boost:true});log.visit(game.p);
}
assert(game.p.x>2200);
log.flush();
// A second, previously open tab must merge prior work before writing.
other.visit({x:901,y:-861});other.record(3,{x:901,y:-861});other.flush();
const joined=survey(Z,storage);
assert.equal(joined.regions,57);
assert.deepEqual(joined.found,{shoal:12,whale:213.5,fan:215.3});
assert(touched(joined,1600,-854));
assert.deepEqual(joined.visited.length,log.visited.length);
for(const raw of ['{','null','{}','{"cols":660,"rows":261,"track":"AA=="}']){
  const fresh=survey(Z,{getItem:()=>raw});
  assert.equal(fresh.regions,0);assert.deepEqual(fresh.found,{});
}
// Expanding east and down changes row stride, including partial bytes.
const large=survey({...Z,WORLD:Z.WORLD+100,SEABED:Z.SEABED-20},storage);
assert(touched(large,300,-48)&&touched(large,1600,-854));
assert.deepEqual(large.found,joined.found);
large.visit({x:4440,y:-870});large.flush();
const future=db.get(key);
joined.visit({x:302,y:-52});joined.flush();
assert(!joined.saved);
assert.equal(db.get(key),future);
assert(touched(survey({...Z,WORLD:Z.WORLD+100,SEABED:Z.SEABED-20},storage),4440,-870));
const bad=JSON.parse(future);
bad.cols=log.cols;bad.rows=log.rows;
bad.track=btoa(String.fromCharCode(...joined.visited));
bad.found={shoal:-1,whale:1000,fan:'1',polyp:220,alien:90};
assert.deepEqual(survey(Z,{getItem:()=>JSON.stringify(bad)}).found,{polyp:220});
const blocked=survey(Z,{getItem(){throw Error('blocked');},setItem(){throw Error('quota');}});
blocked.visit(a);blocked.record(0,a);blocked.flush();
assert(!blocked.saved&&touched(blocked,a.x,a.y)&&blocked.found.shoal===12);
console.log('Trail, teleport gaps, encounters, cross-tab merge, expansion, invalid and blocked storage OK');
