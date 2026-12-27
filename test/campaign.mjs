// Progression check: play the whole campaign like a distracted human, spending coins on upgrades
// along the way, and count the attempts each stage takes. Run with: node test/campaign.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { rng } from '../js/sim.js';
import { LEVELS, COSTS, coinsFor, starsFor } from '../js/levels.js';
import { smart, play } from './bot.mjs';
function campaign(seed) {
  const R = rng(seed), ups = { barrels: 0, rate: 0, battery: 0, energy: 0 }, tries = []; let coins = 150;
  for (let i = 0; i < LEVELS.length; i++) {
    let n = 0, won = false;
    while (!won && n < 15) {
      for (;;) { const k = Object.keys(COSTS).filter(u => ups[u] < COSTS[u].length).sort((a, b) => COSTS[a][ups[a]] / (a === 'barrels' ? 2 : 1) - COSTS[b][ups[b]] / (b === 'barrels' ? 2 : 1))[0]; if (!k || COSTS[k][ups[k]] > coins) break; coins -= COSTS[k][ups[k]++]; }
      let hold = 0, at = 0; // decides about once a second, and picks a random lane a quarter of the time
      const s = play(LEVELS[i], s => { if (s.t >= hold) { hold = s.t + .7 + R() * .7; at = R() < .25 ? [-3, 0, 3][Math.floor(R() * 3)] : smart(s); } return at; }, ups, Math.floor(R() * 1e9), i, 150);
      n++; won = s.over === 'win'; coins += coinsFor(s, i, 0); if (won) tries.push(n + '★'.repeat(starsFor(s)));
    }
    if (!won) { tries.push('stuck'); break; }
  }
  return { tries, ups, coins };
}
if (!isMainThread) parentPort.postMessage(campaign(workerData));
else {
  const all = await Promise.all([1, 2, 3, 4].map(s => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: s }).on('message', ok).on('error', no))));
  all.forEach(r => console.log(r.tries.join('  '), JSON.stringify(r.ups), r.coins));
  if (all.some(r => r.tries.includes('stuck'))) { console.error('a campaign got stuck'); process.exit(1); }
}
