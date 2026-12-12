// 音（最小限）。水の中のこもった低い音のループと、息の泡、ライトのスイッチ。最初の操作で鳴りはじめる。M で入切。
(function (G) {
'use strict';
let bed=null,lastQuiet=-1;
let c = null, master = null, on = true, volume = 20;
const key = 'lumen-drift.audio.v1';
try {
  const state = JSON.parse(localStorage.getItem(key));
  if (Number.isInteger(state?.volume) && state.volume >= 0 && state.volume <= 100) volume = state.volume;
  if (typeof state?.on === 'boolean') on = state.on;
} catch (_) {}
function update() {
  if (master && c) master.gain.setTargetAtTime(on ? volume / 100 : 0, c.currentTime, .015);
  try { localStorage.setItem(key, JSON.stringify({volume,on})); } catch (_) {}
}
// Keep quiet detail linear. A WaveShaper clamps its input to [-1,1],
// so reserve four times the range before gently rounding loud peaks.
function output(){
  const pad=c.createGain(),limit=c.createWaveShaper(),curve=new Float32Array(4097);
  pad.gain.value=.25;
  for(let i=0;i<curve.length;i++){
    const x=(i-2048)/512,a=Math.abs(x);
    curve[i]=a<=.65?x:Math.sign(x)*(.65+.31*Math.tanh((a-.65)/.31));
  }
  limit.curve=curve;
  master.connect(pad);pad.connect(limit);limit.connect(c.destination);
}
function start() { if (c) { if (c.state === 'suspended') c.resume(); return; }
  try { c = new (window.AudioContext || window.webkitAudioContext)(); master = c.createGain(); master.gain.value = on ? volume / 100 : 0; output();
    const n = c.sampleRate * 3, buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < n; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) * 0.995; d[i] = b * 6; } for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[n - 1 - i] *= k; } }
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.5, c.currentTime + 2);
    bed=c.createGain();s.connect(lp);lp.connect(g);g.connect(bed);bed.connect(master); s.start(); } catch (_) { c = null; } }
function blip(f0, f1, dur, vol, delay) { if (!c) return; const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02); }
// Diffuse rain, then a few entrained bubbles per second. One stereo bed
// per context, filtered by depth. Thunder taps that bed through its own filter.
let rainBed=null;
function weather(rain,wind,depth){
  if(!c||(!rainBed&&rain===0))return;
  if(!rainBed){
    const rate=c.sampleRate,length=rate*4,b=c.createBuffer(2,length,rate);
    for(let i=0;i<2;i++){
      const d=b.getChannelData(i);
      for(let j=0;j<length;j++)d[j]=Math.random()-.5;
      for(let j=0;j<156;j++){
        const start=Math.floor(Math.random()*(length-rate*.07)),hz=540+1350*Math.random();
        for(let k=0;k<.06*rate;k++){
          const t=k/rate;
          d[start+k]+=.41*Math.exp(-80*t)*Math.sin(6.283*hz*t*(1.-4*t));
        }
      }
    }
    const src=c.createBufferSource(),lp=c.createBiquadFilter(),level=c.createGain();
    src.buffer=b;src.loop=true;level.gain.value=0;lp.Q.value=-3;
    src.connect(lp);lp.connect(level);level.connect(master);src.start();
    rainBed={src,lp,level,last:-1,cut:-1};
  }
  const k=Math.exp(-.017*Math.max(0,depth));
  const amount=rain*(.035+.092*k+.031*wind),hz=245+2350*k;
  const bed=rainBed;
  if(Math.abs(amount-bed.last)>.001||(!amount&&bed.last)){
    bed.level.gain.setTargetAtTime(amount,c.currentTime,.16);
    bed.last=amount;
  }
  if(rain&&Math.abs(hz-bed.cut)>12){
    bed.lp.frequency.setTargetAtTime(hz,c.currentTime,.13);bed.cut=hz;
  }
}
function thunder(depth){
  if(!rainBed||!on||!volume)return;
  const t=c.currentTime,lp=c.createBiquadFilter(),g=c.createGain();
  lp.frequency.setValueAtTime(240,t);
  lp.frequency.exponentialRampToValueAtTime(72,t+1.94);
  lp.Q.value=3;
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(.32+.26*Math.exp(-depth*.009),t+.24);
  g.gain.exponentialRampToValueAtTime(.0001,t+3.1);
  rainBed.src.connect(lp);lp.connect(g);g.connect(master);
  setTimeout(()=>{rainBed.src.disconnect(lp);lp.disconnect();g.disconnect();},3600);
}
function event(e) { if (!c) return;
  if(e.t==='chorus'){
    blip(e.hz*1.013,e.hz,2,.009);
    blip(e.hz*1.51,e.hz*1.5,1.62,.004,.16);
    return;
  }
  if(e.t==='visitor'){
    if(e.at===8){
      blip(74,39,5.4,.022);
      blip(111,58,4.9,.009,.38);
    }else blip(e.at===22?198:297,e.at===22?220:330,2.3,.008);
    return;
  }
  if(e.t==='tide'){
    if(e.at===5||e.at===36){
      blip(86,54,4.2,.019);
      blip(129,81,3.7,.009,.19);
    }else{
      const hz=({12:196,26:293.66,29:440,42:392,45:587.33})[e.at];
      blip(hz,hz*.994,2.9,.009);
      blip(hz*1.5,hz*1.49,2.2,.005,.23);
    }
    return;
  }
  if(e.t==='astral'){
    // Slow beating partials. Schedule the next phrase on a simulation tick.
    for(const [ratio,gain] of [[1,.038],[1.008,.014],[2,.016],[3.01,.006]]){
      const hz=e.hz*ratio,t=c.currentTime,o=c.createOscillator(),g=c.createGain();
      o.frequency.setValueAtTime(hz*.87,t);
      o.frequency.exponentialRampToValueAtTime(hz*1.02,t+.71);
      o.frequency.exponentialRampToValueAtTime(hz*.93,t+3.1);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.46);
      g.gain.exponentialRampToValueAtTime(.00001,t+3.8);
      o.connect(g);g.connect(master);o.start(t);o.stop(t+3.9);
    }
    return;
  }
  if(e.t==='wreck'){
    for(const [ratio,gain] of [[1,.029],[2.03,.012],[3.81,.004],[5.16,.002]])
      blip(e.hz*ratio*1.011,e.hz*ratio,2.28,gain);
    return;
  }
  if(e.t==='thunder')return thunder(e.depth);
  if (e.t === 'answer') {
    blip(246,196,1.36,.022);
    blip(369,294,1.13,.012,.065);
    blip(588,392,.92,.007,.21);
  }
  else if (e.t === 'weave') {
    // A single pitch opens into a fifth. The return folds it back together.
    for(const [end,gain] of [[440,.023],[659.25,.018]]){
      const t=c.currentTime,o=c.createOscillator(),g=c.createGain();
      o.frequency.setValueAtTime(e.closing?end:523.25,t);
      o.frequency.exponentialRampToValueAtTime(e.closing?523.25:end,t+.69);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(gain,t+.19);
      g.gain.exponentialRampToValueAtTime(.0001,t+1.63);
      o.connect(g);g.connect(master);o.start(t);o.stop(t+1.65);
    }
  }
  else if (e.t === 'prism') {
    // A short attack and inharmonic partial give the crystals a glassy decay.
    for(const [ratio,gain] of [[1,.018],[2.014,.005],[3.97,.0025]])
      blip(e.hz*ratio*1.008,e.hz*ratio,1.54,gain);
  }
  else if (e.t === 'vent') {
    // The pressure pulse reaches the listener before the higher bubbles.
    blip(112,48,1.3,.042);
    blip(166,79,.93,.019,.09);
    for(let i=0;i<6;i++)blip(245+19*i,532+i*37,.22,.009,.17+i*.073);
  }
  else if (e.t === 'whale') {
    // Gentle onset and a falling fifth, routed through the saved master gain.
    for(const [hz,gain,delay] of [[98,.063,0],[196,.037,.07],[294,.016,.15],[399,.006,.44],[147,.017,.75]]){
      const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();
      o.frequency.setValueAtTime(hz*.86,t);
      o.frequency.exponentialRampToValueAtTime(hz*1.04,t+.53);
      o.frequency.exponentialRampToValueAtTime(hz*.69,t+2.94);
      g.gain.setValueAtTime(.0001,t);
      g.gain.linearRampToValueAtTime(gain,t+.48);
      g.gain.exponentialRampToValueAtTime(.0001,t+3.15);
      o.connect(g);g.connect(master);o.start(t);o.stop(t+3.2);
    }
  }
  else if (e.t === 'coral') {
    blip(392,392,1.2,.016);
    blip(587,587,1.5,.012,.12);
    blip(784,784,1.45,.007,.27);
  }
  else if (e.t === 'exhale') for (let i = 0; i < 7; i++) blip(260 + Math.random() * 240, 620 + Math.random() * 500, 0.07 + Math.random() * 0.05, 0.035, i * 0.05 + Math.random() * 0.03);
  else if (e.t === 'lamp') { blip(e.on ? 900 : 600, e.on ? 1400 : 380, 0.05, 0.05); blip(180, 120, 0.04, 0.06); }
  else if (e.t === 'boost') blip(e.on ? 300 : 460, e.on ? 620 : 240, 0.09, 0.05);
  else if (e.t === 'zone') { blip(520, 520, 0.18, 0.04); blip(780, 780, 0.3, 0.035, 0.12); } }
G.DiveAudio = {
  start, event, weather,
  hush(amount){
    if(!bed||Math.abs(amount-lastQuiet)<.012)return;
    lastQuiet=amount;
    bed.gain.setTargetAtTime(1-.86*amount,c.currentTime,.12);
  },
  toggle() { if (!volume) { volume = 20; on = true; } else on = !on; update(); return on; },
  setVolume(v) {
    if (!Number.isFinite(v)) return;
    volume = Math.max(0, Math.min(100, Math.round(v)));
    on = volume > 0;
    update();
  },
  get volume() { return volume; },
  get muted() { return !on || !volume; },
  get ready() { return !!c; }
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
