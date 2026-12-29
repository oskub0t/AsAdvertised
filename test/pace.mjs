// Frame pacing check: fake phones with a refresh rate and a cost per frame that depends on resolution.
import assert from 'node:assert/strict';
import { Pace } from '../js/pace.js';
function phone(hz, cost, goal = 0, secs = 60) {
  const p = new Pace(2, goal), v = 1000 / hz; let t = 0, last = 0, busy = 0;
  while ((t += v) < secs * 1000) {
    if (t < busy - .01 || p.wait(t - last)) continue;
    const play = t > 3000, ms = t - last; last = t; busy = t + (play ? cost(p.dpr, t) : 1); p.tick(ms, play);
  }
  return p;
}
const is = (p, dpr, locked, hz) => { assert.equal(p.dpr, dpr); assert.equal(p.locked, locked); assert.ok(Math.abs(1000 / p.target - hz) < 1, `${1000 / p.target} Hz`); };
is(phone(120, () => 6), 2, false, 120);                 // pro phone: full rate, full resolution
is(phone(60, () => 6), 2, false, 60);                   // ordinary phone
is(phone(120, d => 2.6 * d * d), 1.75, false, 120);     // slightly too many pixels for 120
is(phone(120, () => 12), 2, true, 60);                  // cannot reach 120 at all: sharp, steady 60
is(phone(60, d => 6 * d * d), 1.5, false, 60);          // slow graphics chip
is(phone(90, d => 4 * d * d), 1.5, false, 90);          // 90 Hz is never halved to 45
is(phone(60, () => 25), 2, false, 60);                  // slow for another reason: keep it sharp
is(phone(120, (d, t) => (t > 9000 && t < 9500 ? 40 : 5)), 2, false, 120); // one hiccup changes nothing
is(phone(120, () => 6, 30), 2, false, 30);              // chosen rates
is(phone(120, () => 6, 60), 2, false, 60);
is(phone(120, () => 6, 120), 2, false, 120);
is(phone(60, () => 6, 120), 2, false, 60);              // a 60 Hz screen stays 60
is(phone(60, () => 6, 30), 2, false, 30);
is(phone(120, d => 5 * d * d, 120), 1.25, false, 120);  // 120 on request: blurrier, never halved
console.log('pace ok');
