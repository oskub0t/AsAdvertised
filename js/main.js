import { Sim, CLAUSES, POWERS, BOSSES, FOES } from './sim.js';
import { LEVELS, WORLDS, newClauses, infiniteScroll, COSTS, starsFor, coinsFor } from './levels.js';
import { View } from './render.js';
import { audio, unlock, suspend, sfx } from './audio.js';

const $ = q => document.querySelector(q), KEY = 'as-advertised-v1';
const save = { stars: [], coins: 0, ups: { barrels: 0, rate: 0, battery: 0, energy: 0 }, best: 0, offer: false, fps: 0, sfx: true, music: true };
try { const old = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(save, old, { ups: { ...save.ups, ...old.ups } }); } catch { /* fresh start */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on */ } };
audio.sfx = save.sfx; audio.music = save.music;

const UPS = {
  barrels: { name: 'Megaphones', text: 'Start each stage with one more.', icon: 'mega', cost: COSTS.barrels },
  rate:    { name: 'Louder Pitch', text: 'Recruit Gullibles 10% faster.', icon: 'gullible', cost: COSTS.rate },
  battery: { name: 'Bigger Battery', text: '+15% battery capacity.', icon: 'charger', cost: COSTS.battery },
  energy:  { name: 'Strong Coffee', text: 'Energy refills 10% faster.', icon: 'espresso', cost: COSTS.energy },
};
const FOE_INFO = {
  grumble: ['Grumble', 'Comes in crowds. Weak to flammable mobs.'],
  pushy: ['Pushy', 'An unread notification. Very fast. Have mobs already out.'],
  captcha: ['Captcha', 'Tiny mobs barely scratch it. Big ones hit hard.'],
  kevin: ['Big Kevin', 'Regional Grumble Manager. Smashes whatever is in front of him.'],
  cookie: ['Cookie Consent', 'Crumbles into Grumbles every time you hurt it.'],
  skip: ['The Unskippable', 'Takes no damage while its countdown runs. Your mob waits in front, then charges.'],
  terms: ['Terms McConditions', 'Halves the gates on the road. Reserves the right to do it again.'],
};
const LOSE = ['87% of players also failed here.*', 'Battery at 0%. Somewhere, a Grumble is smiling.', 'Your mob has unsubscribed.', 'This offer has expired.'];
const LOSE_TIP = ['Read both gates before the line lights up.', 'Parcels with megaphones are worth the detour.', 'Spend your coins on upgrades, then try again.', 'Save energy for when the horde gets close.'];
const WIN = ['Exactly as advertised.', 'You read the fine print. Rare.', 'Five stars. Would recruit again.', 'Only 1% can do this.*'];
const SAY = ['I clicked it!', 'is it free?', 'wheee', 'I won a phone!', 'hot deals!', 'who is Kevin', 'I accept!', 'mum said no'], MOAN = ['no refunds', 'ugh. people.', 'read the terms', 'rate us!', 'unsubscribe'];

const view = new View($('#game'), $('#labels')); view.pace.aim(save.fps);
const APPLE = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let sim = null, stage = 0, mode = 'home', paused = false, world = 0, acc = 0, prev = 0, slowmo = 0, seenStars = 0, earned = 0, icons = {};
const unlocked = () => Math.min(LEVELS.length - 1, save.stars.filter(x => x > 0).length);
const starRow = n => [0, 1, 2].map(i => `<svg class="star${i < n ? ' on' : ''}" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>`).join('');
const img = (k, cls = '') => `<img src="${icons[k]}" alt="" class="${cls}">`;
const coin = '<i class="coin"></i>';

function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); document.body.dataset.mode = mode; }
function sheet(html, cls = '') { const s = $('#sheet'); s.className = 'on ' + cls; s.querySelector('.card').innerHTML = html; s.querySelector('.card').scrollTop = 0; }
const closeSheet = () => { $('#sheet').className = ''; };

function home() {
  mode = 'home'; sim = null; paused = false; view.reset(); closeSheet(); show('home'); renderHome();
}
function renderHome() {
  const u = unlocked(); view.theme(world);
  $('#coins').textContent = save.coins; $('#worldname').textContent = WORLDS[world].name; $('#worldno').textContent = `World ${world + 1} of 4`;
  $('#prev').disabled = world === 0; $('#nextw').disabled = world === 3;
  $('#nodes').innerHTML = [0, 1, 2, 3].map(k => { const i = world * 4 + k, l = LEVELS[i], st = save.stars[i] || 0, locked = i > u; return `<button class="node ${locked ? 'locked' : ''} ${i === stage ? 'cur' : ''} ${l.boss ? 'bossn' : ''}" data-stage="${i}" ${locked ? 'disabled' : ''} aria-label="Stage ${i + 1}: ${l.name}${locked ? ', locked' : ''}"><b>${l.boss ? img(l.boss) : locked ? '<svg viewBox="0 0 24 24" class="lock"><path d="M6 10V7a6 6 0 0112 0v3h1a1 1 0 011 1v10a1 1 0 01-1 1H5a1 1 0 01-1-1V11a1 1 0 011-1zm3 0h6V7a3 3 0 00-6 0z"/></svg>' : i + 1}</b><span>${starRow(st)}</span></button>`; }).join('');
  $('#play').innerHTML = `PLAY<small>Stage ${stage + 1}: ${LEVELS[stage].name}</small>`; $('#endless').hidden = !(save.stars[3] > 0);
  $('#endless small').textContent = save.best ? `Best ${save.best} m` : 'Endless mode';
  $('#shopdot').hidden = !Object.entries(UPS).some(([k, v]) => save.ups[k] < v.cost.length && v.cost[save.ups[k]] <= save.coins);
}
function brief(i) {
  stage = i; const l = LEVELS[i], kinds = [...new Set(l.items.filter(x => x.k === 'horde').map(x => x.kind))]; if (l.boss) kinds.push(l.boss);
  const isNew = k => !LEVELS.slice(0, i).some(p => p.boss === k || p.items.some(x => x.kind === k)), nc = newClauses(i), np = Object.entries(POWERS).find(([, p]) => p.stage === i);
  sheet(`<p class="eyebrow">Stage ${i + 1}${l.boss ? ' · Boss' : ''}</p><h2>${l.name}</h2><p class="tip">${l.tip}</p>
    ${np ? `<div class="news power">${np[0] === 'buffer' ? '<span class="spin"></span>' : img(np[0])}<div><em>New power</em><b>${np[1].name}</b><p>${np[1].text}</p></div></div>` : ''}
    ${nc.map(c => `<div class="news"><span class="fine">*${CLAUSES[c].tag}</span><div><em>New fine print</em><b>${CLAUSES[c].name}</b><p>${CLAUSES[c].text}</p></div></div>`).join('')}
    <div class="foes">${kinds.map(k => `<div class="foe">${img(k)}<div><b>${FOE_INFO[k][0]}${isNew(k) ? '<em class="new">NEW</em>' : ''}</b><p>${FOE_INFO[k][1]}</p></div></div>`).join('')}</div>
    <div class="row"><button class="btn grey" data-act="close">Back</button><button class="btn go" data-act="start">START</button></div>`);
}
function start(endless) {
  const l = endless ? infiniteScroll((Math.random() * 1e9) | 0) : LEVELS[stage]; view.reset(); view.theme(endless ? Math.floor(Math.random() * 4) : Math.floor(stage / 4));
  sim = new Sim(l, save.ups, (Math.random() * 1e9) | 0); mode = 'play'; paused = false; acc = 0; slowmo = 0; closeSheet(); show('hud');
  $('#stagename').textContent = endless ? 'Infinite Scroll' : `Stage ${stage + 1}`; $('#hint').classList.toggle('on', stage === 0 && !endless && !save.stars[0]);
  const have = Object.entries(POWERS).filter(([, p]) => endless || p.stage <= Math.max(stage, unlocked()));
  $('#powers').innerHTML = have.map(([k, p]) => `<button class="pw" data-power="${k}" aria-label="${p.name}, costs ${p.cost} energy"><i></i>${k === 'buffer' ? '<span class="spin"></span>' : img(k)}<b>${p.cost}</b><small>${p.name}</small></button>`).join('');
}
function finish() {
  mode = 'end'; const won = sim.over === 'win', endless = sim.level.endless; const pick = a => a[Math.floor(Math.random() * a.length)];
  if (endless) {
    const m = Math.round(sim.track), rec = m > save.best; earned = Math.round(m / 3); save.best = Math.max(save.best, m); save.coins += earned; store();
    sheet(`<p class="eyebrow">The Infinite Scroll</p><h2>${m} m scrolled</h2><p class="tip">${rec ? 'New personal best. Your thumb must be tired.' : `Best: ${save.best} m`}</p><p class="earn">${coin}+${earned}</p><div class="row"><button class="btn grey" data-act="home">Home</button><button class="btn go" data-act="endless">AGAIN</button></div>`, 'end'); return;
  }
  const st = starsFor(sim), before = save.stars[stage] || 0;
  earned = coinsFor(sim, stage, before);
  save.coins += earned; if (st > before) save.stars[stage] = st; store(); sfx(won ? 'win' : 'lose');
  const done = won && stage === LEVELS.length - 1;
  sheet(won ? `<p class="eyebrow">Stage ${stage + 1} complete</p><div class="stars big">${starRow(st)}</div><h2>${done ? 'You finished the ad.' : pick(WIN)}</h2><p class="tip">${done ? 'All 16 stages. The Infinite Scroll awaits.' : st === 3 ? `Biggest mob: ${sim.peak.toLocaleString('en')}` : `Finish with ${st === 1 ? 50 : 90}% battery for ${st === 1 ? 'two' : 'three'} stars.`}</p><p class="earn">${coin}+${earned}</p>
    <div class="row"><button class="btn grey" data-act="home">Home</button><button class="btn go" data-act="${done ? 'endless' : 'next'}">${done ? 'ENDLESS' : 'NEXT'}</button></div>`
    : `<p class="eyebrow">Stage ${stage + 1} failed</p><h2>${pick(LOSE)}</h2><p class="tip">${pick(LOSE_TIP)}</p><p class="earn">${coin}+${earned}</p><div class="row three"><button class="btn grey" data-act="home">Home</button><button class="btn blue" data-act="shop">Upgrade</button><button class="btn go" data-act="retry">RETRY</button></div>`, 'end ' + (won ? 'win' : 'lose'));
}
function shop() {
  sheet(`<button class="x" data-act="closeshop" aria-label="Close"></button><h2>Upgrades</h2><p class="wallet">${coin}<b>${save.coins}</b></p>
    ${save.offer ? '' : `<button class="offer" data-act="offer"><span>99.99% OFF</span><b>Mega Starter Bundle</b><small><s>$99.99</s> $0.00. Really. There is no way to pay us.</small></button>`}
    ${Object.entries(UPS).map(([k, u]) => { const lv = save.ups[k], max = lv >= u.cost.length, c = u.cost[lv]; return `<div class="up">${img(u.icon)}<div><b>${u.name}</b><p>${u.text}</p><span class="pips">${u.cost.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></div><button class="btn ${max ? 'grey' : 'go'} sm" data-up="${k}" ${max || c > save.coins ? 'disabled' : ''}>${max ? 'MAX' : coin + c}</button></div>`; }).join('')}`);
}
function book() {
  const seen = new Set(); LEVELS.slice(0, unlocked() + 1).forEach(l => l.items.forEach(x => x.clause && seen.add(x.clause)));
  sheet(`<button class="x" data-act="close" aria-label="Close"></button><h2>The Fine Print</h2><p class="tip">Every catch you have met so far.</p>${Object.entries(CLAUSES).map(([k, c]) => seen.has(k) ? `<div class="news"><span class="fine${k === 'all' ? ' bad' : ''}">*${c.tag}</span><div><b>${c.name}</b><p>${c.text}</p></div></div>` : '<div class="news hid"><span class="fine">*???</span><div><b>Not discovered yet</b></div></div>').join('')}`);
}
function fpsNote() {
  const hz = view.pace.hz;
  if (save.fps === 30 || save.fps === 60) return 'Runs cooler and saves battery.';
  if (!hz || hz > 100) return save.fps ? 'Holds 120 even if the picture gets softer.' : 'As smooth as your phone can hold.';
  if (APPLE) return `Safari is running this page at ${hz} Hz. For 120 on a Pro iPhone or iPad: Settings, Apps, Safari, Advanced, Feature Flags, turn off “Prefer Page Rendering Updates near 60fps”.`;
  return save.fps ? `Your screen is running this page at ${hz} Hz, so that is the limit.` : 'As smooth as your phone can hold.';
}
function settings() {
  sheet(`<button class="x" data-act="${mode === 'play' ? 'resume' : 'close'}" aria-label="Close"></button><h2>${mode === 'play' ? 'Paused' : 'Settings'}</h2><div class="col"><button class="btn blue" data-act="sfx" aria-pressed="${audio.sfx}">Sound: ${audio.sfx ? 'on' : 'off'}</button><button class="btn blue" data-act="music" aria-pressed="${audio.music}">Music: ${audio.music ? 'on' : 'off'}</button><div class="seg" role="group" aria-label="Frame rate"><span>Frame rate</span>${[0, 30, 60, 120].map(f => `<button data-act="fps" data-fps="${f}" aria-pressed="${save.fps === f}">${f || 'Auto'}</button>`).join('')}</div><p class="tip">${fpsNote()}</p>${mode === 'play' ? '<button class="btn grey" data-act="home">Quit stage</button><button class="btn go" data-act="resume">RESUME</button>' : '<p class="tip">No ads, no purchases, no tracking. Progress is saved on this device only.</p>'}</div>`);
}
const pause = () => { if (mode === 'play' && !paused && !sim.over) { paused = true; settings(); } };

const ACT = {
  close: () => closeSheet(), closeshop: () => (mode === 'end' ? home() : (closeSheet(), renderHome())), start: () => start(), retry: () => start(), endless: () => start(true), home: () => { if (mode === 'end' && sim?.over === 'win') { stage = Math.min(unlocked(), stage + 1); world = Math.floor(stage / 4); } home(); },
  next: () => { stage = Math.min(LEVELS.length - 1, stage + 1); world = Math.floor(stage / 4); home(); brief(stage); }, shop, book, settings, resume: () => { paused = false; closeSheet(); }, pause,
  sfx: () => { save.sfx = audio.sfx = !audio.sfx; store(); settings(); }, music: () => { save.music = audio.music = !audio.music; store(); settings(); },
  fps: b => { save.fps = +b.dataset.fps; view.pace.aim(save.fps); view.resize(); store(); settings(); },
  offer: () => { save.offer = true; save.coins += 150; store(); sfx('reward'); shop(); }, play: () => brief(stage), prev: () => { world--; renderHome(); }, nextw: () => { world++; renderHome(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; unlock();
  if (b.dataset.power) return; sfx('tap');
  if (b.dataset.stage) { stage = +b.dataset.stage; renderHome(); brief(stage); }
  else if (b.dataset.up) { const k = b.dataset.up, c = UPS[k].cost[save.ups[k]]; if (c <= save.coins) { save.coins -= c; save.ups[k]++; store(); sfx('coin'); shop(); } }
  else ACT[b.dataset.act || b.id]?.(b);
});
const cast = k => { if (sim && !paused && mode === 'play') { if (sim.cast(k)) navigator.vibrate?.(20); else sfx('no'); } };
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-power]'); if (b) { unlock(); cast(b.dataset.power); } });

// Relative drag: the thumb never has to cover the megaphone.
let drag = null; const cv = $('#game');
cv.addEventListener('pointerdown', e => { unlock(); if (sim) { drag = { id: e.pointerId, x: e.clientX, from: sim.tx }; cv.setPointerCapture(e.pointerId); $('#hint').classList.remove('on'); } });
cv.addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId && sim && !paused) { const span = Math.min(innerWidth, innerHeight * .62); sim.aim(drag.from + (e.clientX - drag.x) / span * 13); if (Math.abs(sim.tx) >= 4.39) { drag.x = e.clientX; drag.from = sim.tx; } } });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (drag?.id === e.pointerId) drag = null; });
const keys = new Set();
addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ')) return; keys.add(e.key.toLowerCase()); if (mode === 'play') { const i = '123'.indexOf(e.key); if (i >= 0) { const b = document.querySelectorAll('[data-power]')[i]; if (b) cast(b.dataset.power); } if (e.key === 'Escape') paused ? ACT.resume() : pause(); $('#hint').classList.remove('on'); } });
// iOS only lets a finished tap or drag start audio, not the first touch.
for (const t of ['pointerup', 'touchend']) document.addEventListener(t, () => { if (audio.sfx || audio.music) unlock(); }, { passive: true });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); suspend(); } else if (sim || mode === 'home') { prev = 0; if (audio.sfx || audio.music) try { unlock(); } catch { /* needs a tap first */ } } });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

const RED = [0xf0323c, 0xff7a5c, 0xb5172b], CONF = [0xffc928, 0xff7fb0, 0x2f9bff, 0x3fae49, 0xffffff], NAMES = { cannon: '+1 MEGAPHONE', espresso: 'ESPRESSO! x2 SPEED', charger: '+30% BATTERY', brenda: 'IT IS BRENDA. x3.' };
function react(e) {
  const v = view;
  switch (e.type) {
    case 'shot': sfx('shot'); for (let i = 0; i < sim.cannons; i++) v.pop[i] = 1; if (Math.random() < .035 && sim.blues.length > 6) { const m = sim.blues[Math.floor(Math.random() * sim.blues.length)]; if (m.d < 20) v.float(SAY[Math.floor(Math.random() * SAY.length)], m.x, m.d, 'say', 1.3, 1.5); } break;
    case 'kill': sfx('kill'); v.puff(e.x, .6, e.d, e.kind === 'pushy' ? [0xff8a1f, 0xffc928] : e.kind === 'captcha' ? [0xf3f5fb, 0x5b6b95, 0xf0323c] : RED, e.kind === 'captcha' ? 22 : 3, 3); if (Math.random() < .012) v.float(MOAN[Math.floor(Math.random() * MOAN.length)], e.x, e.d, 'say red', 1.3, 1.5); break;
    case 'gate': sfx('gate'); if (Math.random() < .25) v.puff(e.x, .8, e.d, [0xffffff, 0x8fd0ff], 2, 2, .7); break;
    case 'badgate': v.puff(e.x, 1, e.d, RED, 3, 3); if (Math.random() < .2) v.float('THEY USED YOUR GATE!', e.x, e.d, 'bad'); break;
    case 'thud': sfx('thud'); break;
    case 'boom': sfx('boom'); v.puff(e.x, .5, e.d, [0xffc928, 0xff8a1f, 0xffffff], 7, 5, 1.4); v.shake = Math.max(v.shake, .22); break;
    case 'poof': v.puff(e.x, .6, e.d, 0xffffff, 1, 1); break;
    case 'soldout': v.float('SOLD OUT!', e.x, e.d, 'bad'); break; case 'shut': sfx('shut'); v.puff(e.x, 1, e.d, [0xaab4c8, 0xffffff], 14, 4); v.shake = Math.max(v.shake, .2); break;
    case 'expired': v.float('OFFER EXPIRED', e.x, 4, 'bad'); break;
    case 'reward': sfx('reward'); v.puff(e.x, 1.2, e.d, CONF, 30, 6, 1.2); v.float(NAMES[e.reward], e.x, e.d, 'good', 1.6, 2.5); v.shake = Math.max(v.shake, .35); navigator.vibrate?.(30); break;
    case 'leak': sfx('leak'); if (e.n < 1000) v.float(`-${e.n}%`, e.x, 1, 'bad'); v.puff(e.x, .6, 0, RED, 6, 4); v.shake = Math.max(v.shake, .5); $('#batt').classList.remove('hurt'); void $('#batt').offsetWidth; $('#batt').classList.add('hurt'); break;
    case 'power': sfx(e.power); if (e.power === 'goose') v.float('HONK!', sim.x, 4, 'honk', 1.2, 3); if (e.power === 'buffer') v.float('Buffering...', 0, 18, 'honk', 1.5, 3); break;
    case 'smash': sfx('smash'); v.shake = Math.max(v.shake, .7); v.puff(e.x, .3, e.d, [0xffffff, 0xe7cf9b], 22, 7, 1.3); break; case 'amend': v.float('TERMS AMENDED: GATES HALVED', 0, 16, 'bad', 1.6); break;
    case 'boss': v.float(`${BOSSES[e.boss].name.toUpperCase()}!`, 0, 30, 'bad', 2.2, 4); break; case 'bonk': sfx('bonk'); break; case 'crumbs': v.puff(e.x, 2, e.d, [0xe3a45c, 0x4a2514], 16, 5, 1.3); break;
    case 'bosshit': if (Math.random() < .3) v.puff(e.x, 1.5, e.d, 0xffffff, 1, 3); break; case 'goosehit': sfx('smash'); v.puff(e.x, 2, e.d, 0xffffff, 30, 7, 1.5); v.float('HONK.', e.x, e.d, 'honk', 1.2, 4); break;
    case 'bossdead': sfx('bossdead'); v.puff(e.x, 2, e.d, CONF, 90, 11, 2); v.shake = 1; slowmo = 1.1; navigator.vibrate?.([40, 40, 90]); break;
    case 'win': for (let i = 0; i < 6; i++) v.puff((i - 2.5) * 1.8, 1, 5, CONF, 14, 9, 1.4); break;
  }
}
let hudT = 0;
function hud() {
  const p = Math.max(0, Math.round(sim.battery)); $('#batt u').style.width = Math.min(100, sim.battery / sim.maxBattery * 100) + '%'; $('#batt b').textContent = p + '%'; $('#batt').dataset.low = sim.battery < sim.maxBattery * .3;
  $('#prog u').style.width = Math.min(100, sim.level.endless ? sim.track % 100 : sim.track / Math.max(1, sim.length - 26) * 100) + '%'; $('#dist').textContent = sim.level.endless ? Math.round(sim.track) + ' m' : '';
  $('#mob b').textContent = Math.round(sim.blues.reduce((a, m) => a + m.hp, 0)).toLocaleString('en');
  $('#energy u').style.width = sim.energy * 10 + '%'; $('#energy b').textContent = Math.floor(sim.energy);
  document.querySelectorAll('[data-power]').forEach(b => { const c = POWERS[b.dataset.power].cost, ok = sim.energy >= c; b.classList.toggle('ready', ok); b.firstChild.style.height = Math.max(0, 1 - sim.energy / c) * 100 + '%'; });
  document.body.classList.toggle('danger', sim.reds.some(r => r.d < 6) && !sim.over);
}
function frame(now) {
  requestAnimationFrame(frame); if (prev && view.pace.wait(now - prev)) return;
  const dt = Math.min(.05, prev ? (now - prev) / 1000 : .016); if (prev && view.pace.tick(now - prev, !!sim && !paused)) view.resize(); prev = now;
  if (!sim) { view.title(dt); return; }
  let gone = 0;
  if (!paused) {
    const k = slowmo > 0 ? .3 : 1; slowmo = Math.max(0, slowmo - dt); acc += gone = dt * k;
    const l = keys.has('arrowleft') || keys.has('a'), r = keys.has('arrowright') || keys.has('d'); if (l || r) sim.aim(sim.tx + (r - l) * dt * 13);
    // Rules run at a fixed 60 steps a second; the view blends between steps, so faster screens get real extra frames.
    while (acc >= 1 / 60) { sim.snap(); sim.step(1 / 60); acc -= 1 / 60; for (const e of sim.events) react(e); sim.events.length = 0; }
    if (mode === 'play' && sim.over && sim.endT > (sim.over === 'win' ? 1.6 : 1.1)) finish();
  }
  if ((hudT += dt) > .08) { hudT = 0; hud(); }
  if (!paused || view.dirty) { view.dirty = false; view.draw(sim, gone, !!sim.over && sim.endT > 3, acc * 60); } // paused: keep the last picture
}
// Rounded UI fonts are baked into gate textures, so wait for them.
Promise.race([Promise.all([document.fonts.load('88px "Lilita One"', '×10'), document.fonts.load('600 14px Fredoka')]), new Promise(r => setTimeout(r, 2500))]).then(() => {
  icons = view.thumbs(); stage = unlocked(); if (save.stars[stage] > 0 && stage < 15) stage++; world = Math.floor(stage / 4); home(); $('#boot').remove(); requestAnimationFrame(frame);
  if (location.hostname === 'localhost') window.__game = { get sim() { return sim; }, save, brief, start, home, view, react, hud, set stage(v) { stage = v; }, renderHome };
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
