// Balance check. A bot that reads the fine print must beat every stage with sensible upgrades,
// while standing still (no decisions at all) must stop being reliable after the first world.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { Sim, OPEN_AT, POWERS } from '../js/sim.js';
import { LEVELS, infiniteScroll } from '../js/levels.js';
const WORTH = { tiny: .55, chonk: 2.6, stock: .85, nap: .7, boom: 1.6, moves: 1, short: .6, all: .7, vary: 1, spy: .7 };
function value(s, g) {
  let w = WORTH[g.clause] || 1; const n = { captcha: 0, pushy: 0, grumble: 0 }; for (const r of s.reds) n[r.kind] += r.hp;
  if (n.captcha > n.grumble) w *= g.clause === 'tiny' ? .4 : g.clause === 'chonk' ? 2 : g.clause === 'boom' ? .4 : 1;
  if (n.grumble > 80 && g.clause === 'boom') w *= 1.6;
  return Math.max(1, Math.min(g.mul, 14) * w);
}
export function smart(s) {
  const near = s.reds.reduce((m, r) => (r.d < m.d ? r : m), { d: 99, x: 0 });
  if (near.d < 7) return near.x;
  let best = s.x, bs = -1;
  for (const x of [-3.2, 0, 3.2, ...s.gates.filter(g => g.clause === 'moves').map(g => g.x)]) {
    let v = 1; const crate = s.crates.filter(c => Math.abs(c.x - x) < 1.2 && c.d < 34).sort((a, b) => a.d - b.d)[0];
    for (const g of s.gates) if (!g.shut && g.d < OPEN_AT + 1 && Math.abs(g.x - x) < g.w / 2 - .3 && (!crate || g.d < crate.d)) v *= value(s, g);
    if (crate && near.d > 13) v = v * 1.6 + 3;
    if (Math.abs(x - s.x) < .5) v *= 1.1;
    if (v > bs) { bs = v; best = x; }
  }
  return best;
}
const still = () => 0;
export function play(level, policy, mods, seed, stage = 15, max = 200) {
  const s = new Sim(level, mods, seed); let tick = 0;
  while (!s.over && s.t < max) {
    if (tick++ % 18 === 0) {
      s.aim(policy(s));
      if (policy !== still) {
        const close = s.reds.filter(r => r.d < 14).length, bossy = s.boss && s.boss.d < 14;
        if (stage >= POWERS.buffer.stage && (close > 50 || bossy)) s.cast('buffer');
        if (stage >= POWERS.wall.stage && s.energy < 9 && close > 25 && !s.freeze) s.cast('wall');
        if (close > 15 || (s.boss && s.boss.d < 30 && s.energy > 6)) s.cast('goose');
      }
    }
    s.step(1 / 60); s.events.length = 0;
  }
  return s;
}
// Everything below runs one job per stage, spread over the available cores.
const N = 3, wins = r => r.filter(s => s.over === 'win').length;
export const modsFor = i => { const u = Math.min(5, Math.ceil(i / 2.5)); return { barrels: Math.min(3, Math.floor(i / 3)), rate: u, battery: u, energy: u }; };
function stage(i) {
  const l = LEVELS[i], run = (q, m) => Array.from({ length: N }, (_, k) => play(l, q, m, k + 1, i));
  const avg = (r, f) => Math.round(r.reduce((a, s) => a + f(s), 0) / N);
  const sum = r => `${wins(r)}/${N} ${String(avg(r, s => s.battery / s.maxBattery * 100)).padStart(3)}% ${avg(r, s => s.t)}s peak ${avg(r, s => s.peak)}`.padEnd(27);
  const a = run(smart, {}), b = run(smart, modsFor(i)), c = run(still, modsFor(i));
  const bad = [wins(b) < N - 1 && 'too hard', i > 3 && wins(c) > 1 && 'idle wins'].filter(Boolean).join(', ');
  return { i, bad, text: `${String(i + 1).padStart(2)} ${l.name.padEnd(25)} bare ${sum(a)}| upgraded ${sum(b)}| idle ${sum(c)}${bad}` };
}
if (!isMainThread && workerData === 'bot') { parentPort.on('message', i => parentPort.postMessage(stage(i))); }
else if (isMainThread && process.argv[1].endsWith('bot.mjs')) {
  const jobs = process.argv[2] ? process.argv.slice(2).map(x => x - 1) : LEVELS.map((_, i) => i), out = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'bot' }), next = () => (jobs.length ? w.postMessage(jobs.pop()) : (w.terminate(), ok()));
    w.on('message', r => { out.push(r); next(); }); w.on('error', no); next();
  })));
  out.sort((a, b) => a.i - b.i).forEach(r => console.log(r.text));
  if (!process.argv[2]) { const s = play(infiniteScroll(1), smart, {}, 1, 15, 400); console.log('endless', Math.round(s.track) + 'm', s.over || 'still going'); }
  if (out.some(r => r.bad)) process.exit(1);
}
