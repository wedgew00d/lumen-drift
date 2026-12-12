const assert=require('node:assert/strict');
const W=require('../js/weather.js');
const w=W.create('???');
const advance=(w,n)=>{
  const thunder=[];
  for(let i=1;i<=n;i++)if(w.step())thunder.push(i);
  return thunder;
};
const sunny={cloud:0,rain:0,wind:0,flash:0,kind:0};
assert.deepEqual(w.state,sunny);
assert.equal(w.mode,'clear');
for(let i=0;i<4;i++){
  w.set(W.names[i]);
  assert.equal(w.title,W.labels[i]);
  assert.equal(w.state.kind,i);
  assert.equal(w.state.rain>0,i>1);
}
assert.deepEqual(advance(w,150),[]);
assert.equal(w.state.flash,1);
assert.deepEqual(advance(w,151),[37]);
assert.equal(w.state.flash,0);
assert.equal(w.strike(),false);
w.set('clear');w.set('storm');
advance(w,105);
assert.equal(w.strike(),true);
assert.equal(w.state.flash,1);
assert.deepEqual(advance(w,38),[37]);
w.lightning(false);
assert.equal(w.state.flash,0);
assert.deepEqual(advance(w,5000),[]);
assert.equal(w.strike(),false);
w.lightning(true);
assert.equal(w.strike(),true);
w.set('rain');
assert.deepEqual(advance(w,500),[]);
assert.equal(w.state.flash,0);
w.set('auto');
let last={...w.state},strikes=0,sounds=0;
const kinds=new Set();
for(let i=0;i<3600;i++){
  if(w.step())sounds++;
  if(w.state.flash>0&&!last.flash)strikes++;
  kinds.add(w.state.kind);
  for(const k of ['cloud','rain','wind','flash']){
    const v=w.state[k];
    assert(v>=0&&v<=1&&Math.abs(last[k]-v)<(k==='flash'?.11:.01));
  }
  last={...w.state};
}
assert.equal(kinds.size,4);
assert(strikes>=1&&sounds===strikes);
assert.equal(w.progress,0);
assert.deepEqual(w.state,sunny);
advance(w,1600);
const progress=w.progress,before={...w.state};
w.enable(false);
assert.deepEqual(w.state,sunny);
assert(!w.strike());
assert.deepEqual(advance(w,300),[]);
assert.equal(w.progress,progress);
w.enable(true);
assert.deepEqual(w.state,before);
console.log('Weather presets, 60 s loop, classic suspension, flash pacing, thunder and opt-out OK');
