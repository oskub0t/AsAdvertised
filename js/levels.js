import { rng } from './sim.js';
// Stage scripts. d = distance up the road when the stage starts; everything scrolls towards the player.
const X = { L: -3.3, C: 0, R: 3.3, l: -2.95, r: 2.95, F: 0 }, W = { L: 3, C: 3, R: 3, l: 3.7, r: 3.7, F: 9.6 };
let pairId = 1;
const g = (d, lane, mul, clause, stock = 40) => ({ k: 'gate', d, x: X[lane], w: W[lane], mul, clause, stock });
// A pick-one decision: [mul, clause, stock] on the left versus the right.
const p = (d, a, b) => { const pair = pairId++; return [{ ...g(d, 'l', ...a), pair }, { ...g(d, 'r', ...b), pair }]; };
const c = (d, lane, hp, reward) => ({ k: 'crate', d, x: X[lane], hp, reward });
const h = (d, lane, n, kind = 'grumble') => ({ k: 'horde', d, x: X[lane], w: lane === 'F' ? 8.6 : W[lane] - .3, n, kind });
const boss = (d, b, hp) => ({ k: 'boss', d, boss: b, hp });
const S = (name, tough, tip, items, extra) => ({ name, tough, tip, items: items.flat(), ...extra });

export const WORLDS = [
  { id: 'meadow', name: 'Scrolling Meadows' }, { id: 'beach', name: 'Banner Beach' },
  { id: 'peaks', name: 'Pop-Up Peaks' }, { id: 'canyon', name: 'Clickbait Canyon' },
];

export const LEVELS = [
  // Scrolling Meadows: learn to aim, choose, read and counter.
  S('It Plays Like The Ad', 1.0, 'Drag to aim. Shoot through a gate to multiply your mob.', [
    h(24, 'C', 8), g(26, 'L', 3), h(40, 'F', 24), c(46, 'R', 15, 'cannon'), p(56, [2], [4]), h(72, 'F', 60), g(86, 'F', 10), h(96, 'F', 130)]),
  S('Small But Many', 1.0, 'Paired gates: pick one and the other shuts. Read the fine print first.', [
    p(20, [2], [6, 'tiny']), h(38, 'F', 45), c(46, 'R', 40, 'cannon'), p(56, [3], [4, 'tiny']), h(70, 'F', 80), c(82, 'L', 70, 'cannon'), p(90, [8, 'tiny'], [3]), h(106, 'F', 120), h(122, 'F', 80)]),
  S('Prove You Are Human', 1.0, 'Captchas shrug off small mobs. Big ones crunch them.', [
    p(20, [3], [1, 'chonk']), h(38, 'C', 3, 'captcha'), c(46, 'L', 25, 'cannon'), h(54, 'F', 70), p(62, [6, 'tiny'], [2, 'chonk']), h(80, 'F', 5, 'captcha'), c(90, 'R', 45, 'espresso'), p(98, [2, 'chonk'], [8, 'tiny']), h(114, 'F', 130), h(122, 'F', 4, 'captcha')]),
  S('Meet Big Kevin', 1.1, 'Bosses keep walking. Gates keep dropping. Pick quickly.', [
    p(20, [3], [5, 'tiny']), c(28, 'L', 25, 'cannon'), h(40, 'F', 60), c(50, 'R', 45, 'cannon'), p(58, [2, 'chonk'], [4]), h(72, 'F', 90), boss(92, 'kevin', 1300)],
    { boss: 'kevin', drops: [[2], [5, 'tiny'], [2, 'chonk'], [3], [1, 'chonk'], [4]] }),
  // Banner Beach: timing and scarcity.
  S('Everything Must Go', 1.7, 'Limited stock is strongest when your mob is already big.', [
    p(20, [6, 'stock', 30], [3]), h(38, 'F', 80), c(46, 'L', 50, 'cannon'), p(58, [3], [12, 'stock', 35]), h(72, 'F', 130), h(84, 'l', 20, 'pushy'), c(92, 'R', 80, 'cannon'), p(100, [4], [30, 'stock', 15]), h(112, 'F', 210), h(130, 'F', 90)]),
  S('Five More Minutes', 1.8, 'Pushies are fast. Sleepy mobs are not.', [
    p(20, [2], [6, 'nap']), h(42, 'F', 90), c(46, 'R', 50, 'cannon'), p(58, [6, 'nap'], [3]), h(66, 'F', 40, 'pushy'), h(78, 'F', 120), c(88, 'L', 90, 'cannon'), p(96, [4, 'tiny'], [9, 'nap']), h(118, 'F', 4, 'captcha'), h(124, 'F', 200)]),
  S('This Is Fine', 3.7, 'Flammable mobs eat crowds and waste themselves on single targets.', [
    p(20, [2, 'boom'], [3]), h(38, 'F', 130), c(48, 'L', 60, 'cannon'), p(60, [2, 'chonk'], [3, 'boom']), h(76, 'F', 5, 'captcha'), c(86, 'R', 70, 'brenda'), p(94, [5, 'tiny'], [3, 'boom']), h(110, 'F', 240), h(130, 'F', 40, 'pushy')]),
  S('Accept All Cookies', 2.4, 'Hit the cookie and it crumbles. Into more enemies.', [
    p(20, [3], [6, 'stock', 40]), c(28, 'R', 45, 'cannon'), h(42, 'F', 110), p(54, [5, 'nap'], [2, 'boom']), c(62, 'L', 80, 'cannon'), h(74, 'F', 140), c(86, 'R', 70, 'charger'), boss(102, 'cookie', 3600)],
    { boss: 'cookie', drops: [[3], [2, 'boom'], [6, 'stock'], [3, 'nap'], [2, 'chonk'], [8, 'tiny']] }),
  // Pop-Up Peaks: moving targets and gates that help the enemy.
  S('Location May Vary', 4.6, 'Track the moving gate, or take the boring one.', [
    g(22, 'C', 4, 'moves'), h(42, 'F', 120), c(48, 'L', 70, 'cannon'), g(58, 'R', 6, 'moves'), h(74, 'F', 170), h(88, 'r', 35, 'pushy'), c(92, 'R', 110, 'cannon'), p(100, [3], [5, 'tiny']), g(108, 'C', 5, 'moves'), h(120, 'F', 6, 'captcha'), h(128, 'F', 260)]),
  S('Cancel Any Time', 4.0, 'Free trials end after two seconds. Great up close, useless far away.', [
    p(20, [7, 'short'], [3]), h(36, 'F', 110), c(48, 'R', 80, 'cannon'), p(58, [3], [9, 'short']), h(74, 'F', 180), c(86, 'L', 120, 'cannon'), h(92, 'F', 45, 'pushy'), p(100, [2, 'chonk'], [12, 'short']), h(116, 'F', 7, 'captcha'), g(120, 'F', 6, 'stock', 60), h(130, 'F', 280)]),
  S('Everyone Is Welcome', 5.8, 'Open gates multiply enemies too. Hold the line in front of them.', [
    p(20, [3], [6, 'all']), h(40, 'F', 120), c(50, 'L', 90, 'cannon'), p(60, [9, 'all'], [4]), h(78, 'F', 160), c(90, 'R', 130, 'cannon'), h(94, 'l', 45, 'pushy'), g(104, 'F', 20, 'all'), p(118, [3, 'boom'], [5, 'stock', 60]), h(132, 'F', 300)]),
  S('You Can Skip In 5', 4.7, 'Shielded while the countdown runs. Build a crowd, then watch it charge.', [
    p(20, [4], [6, 'nap']), c(28, 'L', 60, 'cannon'), h(42, 'F', 140), g(52, 'C', 5, 'moves'), c(62, 'R', 110, 'cannon'), h(74, 'F', 200), c(88, 'L', 130, 'cannon'), boss(104, 'skip', 5500)],
    { boss: 'skip', drops: [[4], [8, 'short'], [6, 'all'], [3], [2, 'chonk'], [9, 'tiny']] }),
  // Clickbait Canyon: everything at once.
  S('Results May Vary', 6.1, 'The number keeps changing. Fire on the big ones.', [
    p(20, [4, 'vary'], [3]), h(38, 'F', 160), c(48, 'R', 100, 'cannon'), p(60, [2, 'boom'], [4, 'vary']), h(76, 'F', 240), h(90, 'F', 50, 'pushy'), c(98, 'L', 150, 'cannon'), g(106, 'F', 4, 'vary'), h(120, 'F', 7, 'captcha'), p(124, [2, 'chonk'], [8, 'nap']), h(140, 'F', 330)]),
  S('Definitely Real People', 6.4, 'One in six is a spy. Do the maths, quickly.', [
    p(20, [7, 'spy'], [4]), h(38, 'F', 170), c(48, 'L', 110, 'cannon'), p(60, [4], [9, 'spy']), h(76, 'F', 250), c(88, 'R', 130, 'brenda'), h(94, 'F', 60, 'pushy'), p(104, [2, 'chonk'], [12, 'spy']), h(120, 'F', 9, 'captcha'), c(128, 'L', 120, 'cannon'), p(136, [3, 'boom'], [9, 'short']), h(152, 'F', 360)]),
  S('Only 1% Can Beat This', 6.3, 'Actually about the same as everyone else, if you read.', [
    g(22, 'C', 5, 'moves'), h(40, 'F', 180), c(50, 'R', 120, 'cannon'), p(60, [8, 'all'], [3, 'boom']), h(76, 'F', 280), h(90, 'F', 65, 'pushy'), c(98, 'L', 160, 'cannon'), p(106, [10, 'nap'], [4, 'vary']), h(126, 'F', 9, 'captcha'), c(134, 'C', 140, 'espresso'), g(142, 'F', 30, 'stock', 25), h(154, 'F', 420)]),
  S('Terms & Conditions Apply', 9.2, 'He halves your gates whenever he likes. Use them before he does.', [
    p(20, [4], [7, 'spy']), c(28, 'R', 90, 'cannon'), h(42, 'F', 180), p(54, [7, 'nap'], [3, 'boom']), c(64, 'L', 130, 'cannon'), h(76, 'F', 260), c(88, 'R', 150, 'cannon'), p(94, [2, 'chonk'], [10, 'stock', 50]), boss(112, 'terms', 34000)],
    { boss: 'terms', drops: [[6], [8, 'spy'], [10, 'stock'], [4, 'boom'], [8, 'all'], [3, 'chonk']] }),
];

export function newClauses(i) {
  const seen = new Set(); for (let k = 0; k < i; k++) LEVELS[k].items.forEach(x => x.clause && seen.add(x.clause));
  return [...new Set(LEVELS[i].items.map(x => x.clause).filter(x => x && !seen.has(x)))];
}

// Endless mode: one pick-one decision per segment, growing until the battery gives up.
export function infiniteScroll(seed, segments = 60) {
  const R = rng(seed), pick = a => a[Math.floor(R() * a.length)], items = [];
  const shady = () => pick([[6, 'tiny'], [2, 'chonk'], [8, 'stock'], [7, 'nap'], [3, 'boom'], [8, 'short'], [6, 'all'], [4, 'vary'], [7, 'spy']]);
  let d = 20;
  for (let s = 0; s < segments; s++) {
    const tough = 1 + s * .22, a = R() < .6 ? [2 + Math.floor(R() * 3)] : shady(), b = shady();
    items.push(...(R() < .5 ? p(d, a, b) : p(d, b, a)));
    const kind = s % 4;
    if (kind === 1) items.push({ ...h(d + 17, 'F', Math.min(9, 2 + Math.floor(s / 2)), 'captcha'), tough });
    if (kind === 2) items.push({ ...h(d + 24, pick(['l', 'r', 'F']), Math.min(70, 16 + s * 4), 'pushy'), tough });
    items.push({ ...h(d + 18, 'F', Math.min(420, 45 + s * 22)), tough });
    if (s % 2 === 0) items.push(c(d + 10, pick(['L', 'R']), 30 + s * 16, s < 12 ? 'cannon' : pick(['espresso', 'charger', 'brenda'])));
    if (s % 5 === 4) items.push(g(d + 13, 'C', 5, 'moves'));
    d += 34;
  }
  return { name: 'The Infinite Scroll', tip: 'Survive as long as you can.', tough: 1, endless: true, items };
}

// Economy, shared by the game and the balance tests.
export const COSTS = { barrels: [150, 400, 900], rate: [60, 110, 180, 280, 420], battery: [60, 110, 180, 280, 420], energy: [60, 110, 180, 280, 420] };
export const starsFor = sim => (sim.over === 'win' ? 1 + (sim.battery / sim.maxBattery >= .5) + (sim.battery / sim.maxBattery >= .9) : 0);
export function coinsFor(sim, stage, before) {
  const st = starsFor(sim);
  if (!st) return 15 + Math.round(Math.min(1, sim.track / sim.length) * (20 + stage * 5));
  return Math.round((90 + 25 * stage) * (before ? .35 : 1)) + 15 * Math.max(0, st - before);
}
