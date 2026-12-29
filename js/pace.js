// Decides how sharp and how often to draw, from nothing but the time between frames.
// Auto: full refresh rate first, then a little less resolution, then a steady half rate on fast screens.
// A chosen rate (30, 60, 120) is a goal: resolution may drop to hold it, the rate does not.
const WINDOW = 1000, FAST = 9.5; // ms of play per verdict; frame time of a 110 Hz or faster screen
export class Pace {
  constructor(dpr, goal = 0) { this.max = dpr; this.best = 1000 / 60; this.known = false; this.aim(goal); }
  aim(goal) { this.goal = goal; this.dpr = this.max; this.locked = this.done = false; this.from = this.late = 0; this.clear(); } // goal in fps, 0 = auto
  clear() { this.win = []; this.sum = 0; this.skip = 4; }
  get hz() { return this.known ? Math.round(1000 / this.best) : 0; }
  // Draw on every nth refresh. Whole numbers only, uneven frames look worse than fewer frames.
  get every() { return this.goal ? Math.max(1, Math.round(1000 / this.best / this.goal)) : this.locked ? 2 : 1; }
  get target() { return this.best * this.every; }
  get fast() { return this.target < 12; }
  wait(ms) { return ms < this.best * (this.every - .5); }
  // Feed one frame time. Returns true when the resolution changed.
  tick(ms, playing) {
    if (ms > 100) { this.clear(); return false; } // tab switch or loading, says nothing about speed
    if (this.skip) { this.skip--; return false; }
    this.win.push(ms); if ((this.sum += ms) < WINDOW) return false;
    const mean = this.sum / this.win.length, mid = this.win.sort((a, b) => a - b)[this.win.length >> 1]; this.clear(); this.skip = 0;
    // The refresh rate is the best pace ever held for a whole window.
    if (this.every === 1 && (!this.known || mid < this.best)) { this.best = Math.max(4, mid); this.known = true; }
    if (!playing || this.done) return false;
    this.late = mean > this.target * 1.2 ? this.late + 1 : 0; if (this.late < 2) return false;
    this.late = 0; const half = !this.goal && this.target < FAST, floor = Math.min(this.max, half ? 1.5 : 1), was = this.dpr; this.from ||= mean;
    if (this.dpr > floor) this.dpr = Math.max(floor, this.dpr - .25);
    else {
      // As low as we want to go. A sharp 60 beats a blurry 90, so fast screens start over at half rate.
      if (half) { this.locked = true; this.dpr = this.max; }
      // If fewer pixels did not help, pixels were never the problem: give them back.
      else { this.done = true; if (mean > this.from * .9) this.dpr = this.max; }
      this.from = 0;
    }
    this.clear(); return this.dpr !== was;
  }
}
