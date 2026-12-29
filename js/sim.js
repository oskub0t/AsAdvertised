// Pure game simulation: no DOM, no rendering, deterministic for a given seed.
// World space: x is across the road (-HALF..HALF), d is distance up the road from the megaphone.
export const FIELD = 56, HALF = 5, SCROLL = 2.4;
const BLUE_V = 11, BLUE_CAP = 420, RED_CAP = 460, ROWS = FIELD + 14, COLS = 12;

export const CLAUSES = {
  tiny:    { tag: 'TRAVEL SIZE',    name: 'Travel size',          text: 'Half the strength, but quicker. Parcels count heads, so they still hit those at full value.' },
  chonk:   { tag: 'BIG BONED',      name: 'Big boned',            text: 'Everyone who walks through comes out huge: triple strength, but slow.' },
  stock:   { tag: 'LIMITED STOCK',  name: 'While stocks last',    text: 'The gate only works a set number of times. Then it sells out.' },
  nap:     { tag: 'SLEEPY',         name: 'May cause drowsiness', text: 'Everyone takes a short nap on the other side. Use it before the horde arrives, not during.' },
  boom:    { tag: 'FLAMMABLE',      name: 'Highly flammable',     text: 'They explode on contact and take nearby Grumbles with them. They seem fine with it.' },
  moves:   { tag: 'LOCATION VARIES', name: 'Location may vary',   text: 'The gate wanders across the road. Follow it.' },
  short:   { tag: 'FREE TRIAL',     name: 'Free trial',           text: 'They leave after two seconds. Only worth it when trouble is close.' },
  all:     { tag: 'OPEN TO ALL',    name: 'Open to everyone',     text: 'Grumbles get multiplied too. Never let them reach the back of this gate.' },
  vary:    { tag: 'RESULTS VARY',   name: 'Results may vary',     text: 'The number keeps changing. Time your shots.' },
  spy:     { tag: '1 IN 6 IS A SPY', name: 'May contain spies',   text: 'One in six turns out to be a Grumble in a wig.' },
};
export const OPEN_AT = 32;      // gates can be read from far away but only work once this close
const BOSS_AT = 48;             // bosses can be hurt as soon as they are properly on screen
const COMMIT = 1;               // seconds of traffic before the rival gate of a pair shuts
export const POWERS = {
  goose:  { name: 'Gerald',     cost: 5, stage: 0,  text: 'A goose. Runs up your lane and flattens nearly everything in it.' },
  wall:   { name: 'Ad Blocker', cost: 4, stage: 3,  text: 'A wall that holds the horde back for 5 seconds.' },
  buffer: { name: 'Buffering',  cost: 6, stage: 7,  text: 'Every enemy freezes for 4 seconds while it loads. Even bosses.' },
};
const VARY = [4, 1, 7, 2, 9, 1];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Where extra megaphones park around the first one.
export const FORMATION = [[0, 0], [-1.05, -.5], [1.05, -.5], [-.55, -1.5], [.55, -1.5], [-1.6, -1.6], [1.6, -1.6], [0, -2.5]];
export const FOES = {
  grumble: { hp: 1, v: 1.1, r: .42, drain: 4 },
  pushy:   { hp: 1, v: 4.6, r: .42, drain: 4 },
  captcha: { hp: 22, v: .7, r: 1.0, drain: 20 },
};
export const BOSSES = {
  kevin:  { name: 'Big Kevin',          r: 2.0 },
  cookie: { name: 'Cookie Consent',     r: 2.1 },
  skip:   { name: 'The Unskippable',    r: 2.1 },
  terms:  { name: 'Terms McConditions', r: 2.0 },
};

export class Sim {
  constructor(level, mods = {}, seed = 1) {
    this.level = level; this.rand = rng(seed);
    this.t = 0; this.track = 0; this.items = [...level.items].sort((a, b) => a.d - b.d); this.next = 0;
    this.length = this.items.length ? this.items[this.items.length - 1].d : 0;
    this.x = 0; this.tx = 0;
    this.cannons = 1 + (mods.barrels || 0);
    this.rate = 6.5 * (1 + .1 * (mods.rate || 0));
    this.maxBattery = this.battery = 100 + 15 * (mods.battery || 0);
    this.energy = 4; this.regen = .3 * (1 + .1 * (mods.energy || 0)); this.goose = null; this.wall = 0; this.wallD = 8; this.freeze = 0;
    this.tough = level.tough || 1; this.pairs = new Map();
    this.espresso = 0; this.acc = 0; this.shot = 0;
    this.blues = []; this.reds = []; this.gates = []; this.crates = []; this.boss = null;
    this.kills = 0; this.peak = 0; this.over = null; this.endT = 0; this.events = []; this.id = 1; this.bossDrop = 3; this.dropN = 0;
    this.bg = Array.from({ length: ROWS * COLS }, () => []); this.rg = Array.from({ length: ROWS * COLS }, () => []);
    this.tick = 0;
  }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  cell(x, d) {
    const c = Math.max(0, Math.min(COLS - 1, Math.floor(x + 6))), r = Math.max(0, Math.min(ROWS - 1, Math.floor(d + 2)));
    return r * COLS + c;
  }
  blue(x, d, o) {
    const m = { x, d, px: x, qd: d, pd: d, hp: 1, size: 1, v: BLUE_V, nap: 0, life: 0, boom: false, vx: 0, phase: this.rand(), born: this.t, look: null, ...o };
    this.blues.push(m); return m;
  }
  red(x, d, kind, o) {
    const f = FOES[kind], hp = o && o.hp || f.hp * this.tough;
    // A full field folds newcomers into an existing Grumble, so numbers stay honest and phones stay cool.
    if (this.reds.length >= RED_CAP) { const h = this.reds[Math.floor(this.rand() * this.reds.length)]; h.hp += hp; h.max += hp; return h; }
    const m = { x, d, px: x, qd: d, pd: d, kind, hp, max: hp, v: f.v, r: f.r, phase: this.rand(), hit: 0, born: this.t, ...o };
    this.reds.push(m); return m;
  }
  spawn(it) {
    const d = it.d - this.track;
    if (it.k === 'gate') this.gate(it, d);
    else if (it.k === 'crate') this.crates.push({ id: this.id++, x: it.x, d, w: it.w || 2.8, hp: it.hp, max: it.hp, reward: it.reward, hit: 0 });
    else if (it.k === 'boss') { this.boss = { kind: it.boss, x: 0, d, hp: it.hp, max: it.hp, r: BOSSES[it.boss].r, hit: 0, atk: 5, cd: 5, shield: false, shed: it.hp, swing: 0, bonk: 0 }; this.emit('boss', { boss: it.boss }); }
    else {
      const gap = it.kind === 'captcha' ? 2.4 : .86, cols = Math.max(1, Math.floor(it.w / gap));
      for (let i = 0; i < it.n; i++) {
        const row = Math.floor(i / cols), inRow = Math.min(cols, it.n - row * cols), c = i % cols;
        this.red(it.x + (c - (inRow - 1) / 2) * gap + (row % 2 ? .2 : -.2) * (cols > 1 ? 1 : 0) + (this.rand() - .5) * .14, d + row * gap * .92, it.kind, it.tough ? { hp: FOES[it.kind].hp * it.tough, max: FOES[it.kind].hp * it.tough } : null);
      }
    }
  }
  gate(it, d, drop) {
    const g = { id: this.id++, x: it.x, x0: it.x, w: it.w, d, pd: d, mul: it.mul, clause: it.clause || null, stock: it.stock || 0, stock0: it.stock || 0, pair: it.pair || 0, dwell: 0, last: 0, shut: false, pulse: 0, born: this.t, drop: !!drop };
    this.gates.push(g); return g;
  }
  aim(x) { this.tx = Math.max(-HALF + .6, Math.min(HALF - .6, x)); }
  cast(k) {
    const p = POWERS[k];
    if (!p || this.over || this.energy < p.cost || (k === 'goose' && this.goose)) return false;
    this.energy -= p.cost;
    if (k === 'goose') this.goose = { x: this.x, d: 0, bossHit: false };
    else if (k === 'wall') this.wall = 5;
    else this.freeze = 4;
    this.emit('power', { power: k }); return true;
  }
  // Counters: Captchas shrug off weak hits, so tiny mobs bounce and big ones crunch.
  power(q, m) { return m.kind === 'captcha' ? (q.size > 1.3 ? 1.6 : q.size < .8 ? .25 : .7) : 1; }
  hurtRed(m, dmg) {
    m.hp -= dmg; m.hit = 1;
    if (m.hp <= .001 && !m.dead) {
      m.dead = true; this.kills++; this.energy = Math.min(10, this.energy + (m.kind === 'captcha' ? .4 : .012));
      this.emit('kill', { x: m.x, d: m.d, kind: m.kind });
    }
  }
  hurtBoss(dmg) {
    const b = this.boss; if (!b || b.dead) return;
    if (b.shield) { b.bonk = 1; return; }
    b.hp -= dmg; b.hit = 1;
    if (b.kind === 'cookie' && b.shed - b.hp > b.max / 14) {
      b.shed = b.hp;
      for (let i = 0; i < 7; i++) this.red(b.x + (this.rand() - .5) * 5, b.d - 1 - this.rand() * 2, 'grumble');
      this.emit('crumbs', { x: b.x, d: b.d });
    }
    if (b.hp <= 0) {
      b.hp = 0; b.dead = true; this.kills += 50; this.emit('bossdead', { x: b.x, d: b.d, boss: b.kind });
      for (const r of this.reds) this.hurtRed(r, 1e6);
    }
  }
  explode(m) {
    this.emit('boom', { x: m.x, d: m.d });
    let left = 5 * m.hp;
    for (const r of this.reds) if (!r.dead && left > 0 && Math.hypot(r.x - m.x, r.d - m.d) < 1.7) { const k = Math.min(left, r.hp, 3 * m.hp); left -= k; this.hurtRed(r, k); }
  }
  // Walk one mob through a gate.
  pass(m, g) {
    const mul = g.mul; g.pulse = 1; m.via = g.id; // never twice through the same gate
    if (g.pair && !g.won) {
      g.dwell += Math.min(.25, this.t - g.last); g.last = this.t;
      if (g.dwell > COMMIT) { g.won = true; for (const o of this.gates) if (o !== g && o.pair === g.pair) { o.shut = true; this.emit('shut', { x: o.x, d: o.d }); } }
    }
    if (g.clause === 'stock' && --g.stock <= 0) { g.dead = true; this.emit('soldout', { x: g.x, d: g.d }); }
    switch (g.clause) {
      case 'tiny': m.hp *= .5; m.size = .62; m.v = BLUE_V * 1.3; break;
      case 'chonk': m.hp *= 3; m.size = Math.min(2.1, m.size * 1.5); m.v = BLUE_V * .62; break;
      case 'nap': m.nap = 2.2; break;
      case 'boom': m.boom = true; break;
      case 'short': m.life = 2; break;
    }
    if (mul < 1) { m.dead = true; return; }
    const extra = mul - 1;
    if (extra > 0) {
      const bodies = Math.max(0, Math.min(extra, BLUE_CAP - this.blues.length, 16)), each = m.hp * mul / (bodies + 1);
      const base = m.hp; m.hp = each;
      const spread = Math.min(g.w * .46, .35 + bodies * .13);
      for (let i = 0; i < bodies; i++) {
        const x = Math.max(g.x - g.w / 2, Math.min(g.x + g.w / 2, m.x + (this.rand() - .5) * 2 * spread));
        if (g.clause === 'spy' && this.rand() < 1 / 6) { this.red(x, g.d + .8, 'grumble', { spy: true, hp: each, max: each }); continue; }
        this.blue(x, g.d + .1 + this.rand() * 1.1, { hp: each, size: m.size, v: m.v, nap: m.nap ? m.nap + this.rand() * .4 : 0, life: m.life ? m.life + this.rand() * .3 : 0, boom: m.boom, via: g.id });
      }
      if (base !== each) m.size = Math.min(2.1, Math.max(m.size, .9 + .14 * Math.log2(each)));
    }
    this.emit('gate', { x: m.x, d: g.d, mul, id: g.id });
  }
  // Remember where everything is before a step, so the view can draw the moments in between.
  snap() {
    this.px = this.x;
    for (const l of [this.blues, this.reds, this.gates, this.crates]) for (const m of l) { m.px = m.x; m.qd = m.d; }
    for (const m of [this.boss, this.goose]) if (m) { m.px = m.x; m.qd = m.d; }
  }
  step(dt) {
    if (this.over && this.endT > 3) return;
    this.t += dt; this.tick++;
    if (this.over) this.endT += dt;
    const b = this.boss, R = this.rand;
    const s = SCROLL * dt; this.scroll = s;
    this.track += s;
    while (this.next < this.items.length && this.items[this.next].d - this.track < FIELD - 4) this.spawn(this.items[this.next++]);

    // Aim and fire
    this.x += (this.tx - this.x) * Math.min(1, dt * 16);
    this.espresso = Math.max(0, this.espresso - dt);
    this.wall = Math.max(0, this.wall - dt); this.freeze = Math.max(0, this.freeze - dt); this.energy = Math.min(10, this.energy + this.regen * dt);
    if (!this.over) {
      this.acc += dt * this.rate * (this.espresso ? 2 : 1);
      while (this.acc >= 1) {
        this.acc--;
        for (let i = 0; i < this.cannons; i++) {
          const f = FORMATION[i % FORMATION.length];
          if (this.blues.length < BLUE_CAP) this.blue(Math.max(-HALF + .3, Math.min(HALF - .3, this.x + f[0] + (R() - .5) * .3)), 1.4 + f[1] + R() * .4);
          else this.blues[Math.floor(R() * this.blues.length)].hp++; // crowd limit reached: make someone stronger instead
        }
        this.shot++; this.emit('shot');
      }
    }

    // Gates
    for (const g of this.gates) {
      g.pd = g.d; g.d -= s; g.pulse = Math.max(0, g.pulse - dt * 6);
      if (g.clause === 'moves') g.x = Math.sin(this.t * .9 + g.id) * (HALF - g.w / 2);
      if (g.clause === 'vary') g.mul = VARY[Math.floor(this.t / .9 + g.id) % VARY.length];
      if (g.d < 1) g.dead = true;
    }
    // Rebuild the lookup grid
    for (const c of this.bg) if (c.length) c.length = 0; for (const c of this.rg) if (c.length) c.length = 0; // emptying an array is not free, even an empty one
    for (const m of this.blues) this.bg[this.cell(m.x, m.d)].push(m);
    for (const m of this.reds) this.rg[this.cell(m.x, m.d)].push(m);

    // Gullibles
    const nBlue = this.blues.length;
    for (let i = 0; i < nBlue; i++) {
      const m = this.blues[i]; m.pd = m.d;
      if (m.life) { m.life -= dt; if (m.life <= 0) { m.dead = true; this.emit('poof', { x: m.x, d: m.d }); continue; } }
      if (m.nap > 0) { m.nap -= dt; m.d -= s; } else {
        if ((i + this.tick) % 8 === 0) m.look = this.seek(m);
        m.vx += ((m.look !== null ? Math.max(-5, Math.min(5, (m.look - m.x) * 3)) : 0) - m.vx) * dt * 8;
        m.x += m.vx * dt; m.d += m.v * dt;
        // Nobody runs past a boss: they stop level with it and pile in from the side.
        if (b && !b.dead && b.d < BOSS_AT && m.d > b.d) m.d = m.pd <= b.d ? b.d : Math.max(b.d, m.pd - m.v * dt);
      }
      this.spread(m, this.bg, dt, .62 * m.size);
      for (const g of this.gates) if (!g.dead && !g.shut && m.via !== g.id && g.d < OPEN_AT && m.pd < g.pd && m.d >= g.d && Math.abs(m.x - g.x) < g.w / 2) this.pass(m, g);
      if (m.d > FIELD - 1) { m.dead = true; continue; }
      for (const c of this.crates) if (!c.dead && Math.abs(m.x - c.x) < c.w / 2 + .2 && m.d > c.d - 1.1 && m.d < c.d + 1.4) {
        const hit = Math.min(c.hp, Math.max(1, m.hp)); c.hp -= hit; c.hit = 1; m.hp -= hit;
        this.emit('thud', { x: m.x, d: c.d - 1 });
        if (m.hp <= .001) m.dead = true;
        if (c.hp <= .001) { c.dead = true; this.reward(c); }
        if (m.dead) break;
      }
      if (!m.dead && b && !b.dead && b.d < BOSS_AT && Math.hypot(m.x - b.x, m.d - b.d) < b.r) {
        // A shielded boss holds the mob at the door instead of eating it. They all go in when it drops.
        if (b.shield) { m.d = b.d - Math.sqrt(Math.max(0, b.r * b.r - (m.x - b.x) ** 2)) - .05; b.bonk = 1; if (this.tick % 9 === 0) this.emit('bonk'); continue; } this.hurtBoss(m.hp); m.dead = true; this.emit('bosshit', { x: m.x, d: m.d }); }
    }

    // Grumbles
    const nRed = this.reds.length;
    for (let i = 0; i < nRed; i++) {
      const m = this.reds[i]; if (m.dead) continue;
      m.pd = m.d; m.hit = Math.max(0, m.hit - dt * 6);
      if (!this.freeze) {
        let nd = m.d - s - m.v * dt; if (this.wall && m.d > this.wallD - .4 && nd < this.wallD + m.r) nd = Math.max(m.d - 0, this.wallD + m.r * .6);
        m.d = nd;
      }
      if (m.kind === 'pushy' && !this.freeze) m.x += Math.sin(this.t * 5 + m.phase * 9) * dt * 2.2;
      this.spread(m, this.rg, dt, m.r * 1.8);
      for (const g of this.gates) if (!g.dead && !g.shut && g.d < OPEN_AT && g.clause === 'all' && m.via !== g.id && m.pd > g.pd && m.d <= g.d && Math.abs(m.x - g.x) < g.w / 2) {
        g.pulse = 1; m.via = g.id; this.emit('badgate', { x: m.x, d: g.d });
        for (let k = 1; k < g.mul; k++) this.red(g.x + (R() - .5) * g.w * .9, g.d - .1 - R(), m.kind, { hp: m.hp, max: m.hp, via: g.id });
      }
      const reach = Math.ceil(m.r), cx = Math.floor(m.x + 6), cr = Math.floor(m.d + 2);
      hit: for (let r = cr - reach; r <= cr + reach; r++) for (let c = cx - reach; c <= cx + reach; c++) {
        if (r < 0 || c < 0 || r >= ROWS || c >= COLS) continue;
        for (const q of this.bg[r * COLS + c]) {
          if (q.dead) continue;
          const dx = q.x - m.x, dd = q.d - m.d, rr = m.r + .42 * q.size;
          if (dx * dx + dd * dd > rr * rr) continue;
          if (q.boom) { q.dead = true; this.explode(q); if (m.dead) break hit; continue; }
          const f = this.power(q, m), k = Math.min(q.hp, m.hp / f); q.hp -= k; this.hurtRed(m, k * f);
          if (q.hp <= .001) q.dead = true;
          if (m.dead) break hit;
        }
      }
      if (!m.dead && m.d < .3) {
        m.dead = true;
        if (!this.over) this.drain(FOES[m.kind].drain, m);
      }
    }

    if (b && !b.dead && !this.freeze) this.bossStep(b, dt, s);
    if (b && b.dead) b.fall = (b.fall || 0) + dt;

    for (const c of this.crates) {
      c.d -= s; c.hit = Math.max(0, c.hit - dt * 7);
      if (c.d < 1.5 && !c.dead) { c.dead = true; this.emit('expired', { x: c.x, d: c.d }); }
    }
    const G = this.goose;
    if (G) {
      G.d += 13 * dt; G.x += Math.sin(this.t * 6) * dt * 3;
      for (const r of this.reds) if (!r.dead && Math.abs(r.x - G.x) < 3 && Math.abs(r.d - G.d) < 1.6) this.hurtRed(r, 40);
      if (b && !b.dead && !G.bossHit && Math.abs(b.d - G.d) < 2) { G.bossHit = true; const sh = b.shield; b.shield = false; this.hurtBoss(b.max * .12); if (!b.dead) b.shield = sh; this.emit('goosehit', { x: b.x, d: b.d }); }
      if (G.d > FIELD) this.goose = null;
    }

    const live = a => { let j = 0; for (let i = 0; i < a.length; i++) if (!a[i].dead) a[j++] = a[i]; a.length = j; };
    live(this.blues); live(this.reds); live(this.gates); live(this.crates);
    this.peak = Math.max(this.peak, Math.round(this.blues.reduce((n, m) => n + m.hp, 0)));

    if (!this.over && this.next >= this.items.length && !this.reds.length && (!this.boss || this.boss.dead)) { this.over = 'win'; this.emit('win'); }
  }
  spread(m, grid, dt, want) {
    // Two nearest rows are enough to keep crowds from collapsing into one mob.
    const cx = Math.floor(m.x + 6), cr = Math.floor(m.d + 2); let n = 0;
    for (let r = cr; r <= cr + 1 && r < ROWS; r++) for (let c = cx - 1; c <= cx + 1; c++) {
      if (r < 0 || c < 0 || c >= COLS) continue;
      for (const q of grid[r * COLS + c]) {
        if (q === m) continue; if (++n > 7) break;
        const dx = m.x - q.x, dd = m.d - q.d, l = dx * dx + dd * dd;
        if (l < want * want) { const L = Math.sqrt(l) || .01, k = (want - L) * dt * 7; const ux = l > 1e-6 ? dx / L : (m.phase - .5) * 2; m.x += ux * k; q.x -= ux * k; const uy = dd / L * k * .5; m.d += uy; }
      }
    }
    const e = HALF - .35; if (m.x > e) m.x = e; else if (m.x < -e) m.x = -e;
  }
  seek(m) {
    const b = this.boss; if (b && !b.dead && b.d < BOSS_AT && b.d - m.d < 14) return b.x + (m.phase - .5) * b.r;
    const cx = Math.floor(m.x + 6), cr = Math.floor(m.d + 2); let best = null, bs = 1e9;
    for (let r = cr; r < cr + 6 && r < ROWS; r++) { for (let c = cx - 3; c <= cx + 3; c++) {
      if (r < 0 || c < 0 || c >= COLS) continue;
      const l = this.rg[r * COLS + c]; if (!l.length) continue;
      const sc = (r - cr) + Math.abs(c - cx) * 1.2; if (sc < bs) { bs = sc; best = l[0].x; }
    } if (best !== null) break; }
    return best;
  }
  drain(n, m) {
    this.battery -= n; this.emit('leak', { x: m.x, d: 0, n });
    if (this.battery <= 0) { this.battery = 0; this.over = 'lose'; this.emit('lose'); }
  }
  reward(c) {
    this.emit('reward', { x: c.x, d: c.d, reward: c.reward });
    if (c.reward === 'cannon') this.cannons = Math.min(FORMATION.length, this.cannons + 1);
    else if (c.reward === 'espresso') this.espresso = 9;
    else if (c.reward === 'charger') this.battery = Math.min(this.maxBattery, this.battery + 30);
    else if (c.reward === 'brenda') for (let i = 0; i < 3; i++) this.blue(c.x + (i - 1) * 1.3, c.d + 1.5, { hp: 30, size: 2.6, v: 5.5 });
  }
  bossStep(b, dt, s) {
    b.hit = Math.max(0, b.hit - dt * 6); b.bonk = Math.max(0, b.bonk - dt * 5); b.swing = Math.max(0, b.swing - dt * 1.6);
    if (b.d > 32) b.d -= s; else b.d -= dt * .46;
    b.x = Math.sin(this.t * .5) * 1.6;
    if (b.d < 2.2) { this.drain(1e6, b); return; }
    if (b.d > 40) return;
    b.atk -= dt;
    if (b.atk <= 0) {
      b.atk = b.kind === 'kevin' ? 3.6 : 5; b.swing = 1; this.emit('smash', { x: b.x, d: b.d - 2 });
      for (const m of this.blues) if (Math.hypot(m.x - b.x, m.d - (b.d - 2)) < 4) { m.hp -= 5; if (m.hp <= 0) m.dead = true; }
      const n = b.kind === 'terms' ? 14 : b.kind === 'skip' ? 10 : 8;
      for (let i = 0; i < n; i++) this.red((this.rand() - .5) * 9, b.d - 1 + this.rand() * 3, b.kind === 'skip' && i % 2 ? 'pushy' : 'grumble');
      if (b.kind === 'terms') { for (const g of this.gates) if (g.mul > 2 && g.clause !== 'vary') { g.mul = Math.ceil(g.mul / 2); g.pulse = 1; } this.emit('amend'); }
    }
    if (b.kind === 'skip') { b.cd -= dt; if (b.cd <= 0) { b.shield = !b.shield; b.cd = b.shield ? 4 : 6; this.emit('shield', { on: b.shield }); } }
    // Fresh gates keep dropping in during a boss fight.
    this.bossDrop -= dt;
    if (this.bossDrop <= 0) {
      this.bossDrop = 7.5; const pool = this.level.drops || [[2, null], [3, 'tiny']], d = Math.min(20, b.d - 5);
      const pair = 9000 + this.id;
      if (d > 5) for (const side of [-1, 1]) { const [mul, clause] = pool[this.dropN++ % pool.length]; this.gate({ x: side * 2.95, w: 3.7, mul, clause, stock: 40, pair }, d, true); }
    }
  }
}
