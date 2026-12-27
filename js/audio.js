// Tiny synth: every sound is generated, nothing is downloaded.
let ac, master, mus, last = {}, step = 0, nextT = 0, timer;
export const audio = { sfx: true, music: true };
export function unlock() {
  // Without this, iPhones mute web audio whenever the silent switch is on.
  try { if (navigator.audioSession) navigator.audioSession.type = audio.sfx || audio.music ? 'playback' : 'auto'; } catch { /* older Safari */ }
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = .95; const c = ac.createDynamicsCompressor(); master.connect(c); c.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .5; mus.connect(master); }
  if (ac.state !== 'running') ac.resume(); if (!timer) { nextT = ac.currentTime + .1; timer = setInterval(sched, 60); }
}
export const suspend = () => ac && ac.suspend();
function tone(f, f2, dur, type = 'sine', vol = .3, at = 0, out = master) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
}
let nb; function noise(dur, freq, vol, at = 0, out = master) {
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5, dur);
}
const S = {
  shot: [.07, () => tone(420 + Math.random() * 120, 760, .06, 'sine', .13)],
  kill: [.045, () => tone(330 + Math.random() * 260, 110, .08, 'triangle', .13)],
  gate: [.07, () => { const n = [523, 587, 659, 784, 880][Math.floor(Math.random() * 5)]; tone(n, n * 1.01, .11, 'triangle', .11); }],
  thud: [.06, () => tone(170, 80, .08, 'square', .06)],
  reward: [0, () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .18, 'triangle', .22, i * .07))],
  boom: [.09, () => { noise(.28, 700, .3); tone(130, 40, .25, 'sine', .3); }],
  leak: [.08, () => tone(240, 90, .22, 'sawtooth', .15)],
  shut: [0, () => { noise(.1, 1500, .3); tone(200, 90, .16, 'square', .16); }],
  goose: [0, () => [0, .2, .36].forEach(a => { tone(410, 300, .15, 'sawtooth', .24, a); tone(620, 450, .15, 'square', .1, a); })],
  wall: [0, () => { noise(.2, 500, .5); tone(90, 60, .3, 'square', .2); }], buffer: [0, () => [880, 740, 622, 523].forEach((f, i) => tone(f, f * .98, .25, 'sine', .18, i * .09))],
  smash: [0, () => { noise(.4, 350, .6); tone(80, 32, .45, 'sine', .5); }], bossdead: [0, () => { noise(.9, 900, .6); [392, 330, 262, 131].forEach((f, i) => tone(f, f * .7, .3, 'square', .16, i * .13)); }],
  win: [0, () => [523, 523, 523, 698, 880, 1047].forEach((f, i) => tone(f, f, .26, 'triangle', .25, i * .12))], lose: [0, () => [392, 370, 349, 262].forEach((f, i) => tone(f, f * .96, .36, 'sawtooth', .13, i * .24))],
  tap: [0, () => tone(600, 900, .06, 'sine', .16)], no: [.1, () => tone(180, 150, .12, 'square', .1)], bonk: [.09, () => tone(900, 700, .07, 'square', .05)], coin: [.05, () => tone(1200, 1600, .09, 'sine', .14)],
};
export function sfx(n) { if (!ac || !audio.sfx || ac.state !== 'running') return; const [gap, f] = S[n] || []; if (!f) return; const t = ac.currentTime; if (gap && t - (last[n] || 0) < gap) return; last[n] = t; f(); }
const BASS = [131, 0, 131, 196, 175, 0, 175, 220, 147, 0, 147, 220, 196, 0, 196, 247], LEAD = [523, 0, 659, 784, 0, 659, 0, 587, 698, 0, 880, 0, 784, 698, 0, 0, 587, 0, 698, 880, 0, 698, 0, 659, 784, 0, 988, 0, 880, 784, 587, 0];
function sched() {
  if (!ac || ac.state !== 'running') return; if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .15) { const at = nextT - ac.currentTime, b = BASS[(step >> 1) % 16], l = LEAD[step % 32]; if (audio.music) { if (step % 2 === 0 && b) { tone(b, b, .2, 'triangle', .4, at, mus); tone(b * 2, b * 2, .16, 'square', .07, at, mus); }; if (l && (step >> 5) % 4 !== 3) { tone(l, l, .17, 'square', .13, at, mus); tone(l, l, .22, 'triangle', .3, at, mus); }; if (step % 4 === 2) noise(.04, 7000, .2, at, mus); if (step % 8 === 0) tone(120, 45, .12, 'sine', .55, at, mus); } step++; nextT += .136; }
}
