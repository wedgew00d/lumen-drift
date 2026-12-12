// 音（最小限）。水の中のこもった低い音のループと、息の泡、ライトのスイッチ。最初の操作で鳴りはじめる。M で入切。
(function (G) {
'use strict';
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
function start() { if (c) { if (c.state === 'suspended') c.resume(); return; }
  try { c = new (window.AudioContext || window.webkitAudioContext)(); master = c.createGain(); master.gain.value = on ? volume / 100 : 0; master.connect(c.destination);
    const n = c.sampleRate * 3, buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < n; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) * 0.995; d[i] = b * 6; } for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[n - 1 - i] *= k; } }
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.5, c.currentTime + 2);
    s.connect(lp); lp.connect(g); g.connect(master); s.start(); } catch (_) { c = null; } }
function blip(f0, f1, dur, vol, delay) { if (!c) return; const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02); }
function event(e) { if (!c) return;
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
  start, event,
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
