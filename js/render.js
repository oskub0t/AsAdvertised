import * as T from '../vendor/three.min.js';
import * as M from './models.js';
import { Pace } from './pace.js';
import { rng, CLAUSES, FORMATION, OPEN_AT, BOSSES, FIELD } from './sim.js';

const MAXB = 440, MAXR = 480, MAXP = 260, FAR = 14;
const mix = (a, b, k) => a + (b - a) * k;
const SWING = `
 float ph=aData.x*6.283, run=aData.y; float sw=sin(uTime*15.+ph)*run;
 vec3 tp=position;
 if(part>.5&&part<1.5){float a=sw*.9;float y=tp.y-.25;tp.y=.25+y*cos(a)-tp.z*sin(a);tp.z=y*sin(a)+tp.z*cos(a);}
 else if(part>1.5&&part<2.5){float a=-sw*.9;float y=tp.y-.25;tp.y=.25+y*cos(a)-tp.z*sin(a);tp.z=y*sin(a)+tp.z*cos(a);}
 else if(part>2.5&&part<3.5){float a=sin(uTime*17.+ph)*.55*run+(run<.5?1.5:0.);vec2 q=tp.xy-vec2(-.34,.66);tp.xy=vec2(-.34,.66)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));}
 else if(part>3.5&&part<4.5){float a=-sin(uTime*19.+ph)*.55*run-(run<.5?1.5:0.);vec2 q=tp.xy-vec2(.34,.66);tp.xy=vec2(.34,.66)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));}
 else if(part>4.5){float a=uTime*22.*(run*.95+.05)+ph;tp.xz=vec2(tp.x*cos(a)-tp.z*sin(a),tp.x*sin(a)+tp.z*cos(a));}
 vec3 transformed=tp;`;

export class View {
  constructor(canvas, layer) {
    this.canvas = canvas; this.layer = layer; this.uTime = { value: 0 };
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.r.shadowMap.autoUpdate = false; this.frameNo = 0;
    this.pace = new Pace(Math.min(devicePixelRatio || 1, 2));
    const s = this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(48, 1, .5, 120);
    s.add(this.hemi = new T.HemisphereLight(0xffffff, 0xb9a0d8, 1.75));
    const sun = this.sun = new T.DirectionalLight(0xfff2d8, 2.1); sun.position.set(-9, 20, 4); sun.target.position.set(0, 0, -16); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 34, bottom: -22, near: 1, far: 60 }); sun.shadow.mapSize.set(1024, 2048); sun.shadow.bias = -.002; sun.shadow.normalBias = .05; s.add(sun, sun.target);
    this.mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x2a2a35 }); this.ground = new T.MeshLambertMaterial({ vertexColors: true });
    this.blues = this.crowd(M.gullible(), MAXB); this.reds = { grumble: this.crowd(M.grumble(), MAXR), pushy: this.crowd(M.pushy(), 160), captcha: this.crowd(M.captcha(), 24) };
    this.bluesFar = this.crowd(M.gullible(true), MAXB, this.blues.material); this.redsFar = this.crowd(M.grumble(true), MAXR, this.reds.grumble.material);
    this.shadow = new T.InstancedMesh(new T.CircleGeometry(.44, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x2a1650, transparent: true, opacity: .26, depthWrite: false }), MAXB + MAXR); this.shadow.frustumCulled = false; this.shadow.renderOrder = 1; s.add(this.shadow);
    this.pMesh = new T.InstancedMesh(new T.IcosahedronGeometry(.2, 0), new T.MeshLambertMaterial(), MAXP); this.pMesh.frustumCulled = false; s.add(this.pMesh); this.parts = []; this.col = new T.Color();
    for (let i = 0; i < MAXP; i++) this.pMesh.setColorAt(i, this.col);
    const mega = M.megaphone(); this.carts = FORMATION.map(() => { const m = new T.Mesh(mega, this.mat); m.castShadow = true; m.visible = false; s.add(m); return m; });
    this.goose = new T.Mesh(M.goose(), this.mat); this.goose.castShadow = true; this.goose.visible = false; this.goose.scale.setScalar(1.5); s.add(this.goose);
    this.wall = new T.Mesh(M.wall(), this.mat); this.wall.visible = false; this.wall.castShadow = true; s.add(this.wall);
    this.parcelG = M.parcel(); this.rewardG = Object.fromEntries(Object.entries(M.rewards).map(([k, f]) => [k, f()]));
    const tr = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false });
    this.aim = new T.Mesh(new T.PlaneGeometry(.3, 1).rotateX(-Math.PI / 2).translate(0, .06, -.5), tr(0xffffff, .3)); s.add(this.aim);
    this.line = new T.Mesh(new T.PlaneGeometry(10, .35).rotateX(-Math.PI / 2), tr(0xffffff, .55)); s.add(this.line);
    this.gateO = new Map(); this.crateO = new Map(); this.bossO = null; this.labels = new Map(); this.floats = []; this.tex = new Map();
    this.shake = 0; this.scrollZ = 0; this.mx = new T.Matrix4(); this.v = new T.Vector3(); this.w3 = new T.Vector3(); this.pop = FORMATION.map(() => 0); this.theme(0); this.resize();
    addEventListener('resize', () => this.resize());
  }
  crowd(geo, max, shared) {
    const g = geo, data = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); data.setUsage(T.DynamicDrawUsage); g.setAttribute('aData', data);
    const mat = shared || new T.MeshPhongMaterial({ vertexColors: true, shininess: 55, specular: 0x333340 });
    if (!shared) mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;attribute vec3 aData;uniform float uTime;varying float vHit;').replace('#include <begin_vertex>', SWING + 'vHit=aData.z;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHit;')
        .replace('#include <opaque_fragment>', 'float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=rim*.28;outgoingLight=mix(outgoingLight,vec3(1.),clamp(vHit,0.,1.)*.75);if(vHit<-1.5)outgoingLight=mix(outgoingLight,vec3(.6,.85,1.),.35);else if(vHit<-.5)outgoingLight+=vec3(1.,.32,0.)*(rim*2.2+.22);\n#include <opaque_fragment>');
    };
    const m = new T.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.data = data; this.scene.add(m); return m;
  }
  theme(i) {
    const id = ['meadow', 'beach', 'peaks', 'canyon'][i]; if (this.themeId === id) return; this.themeId = id;
    const t = M.THEMES[id]; this.scene.background = new T.Color(t.sky); this.scene.fog = new T.Fog(t.fog, 66, 112);
    this.chunks?.forEach(c => this.scene.remove(c)); this.chunks?.[0].geometry.dispose();
    const g = M.chunk(id, rng(77 + i * 13)); this.chunks = [0, 1, 2].map(() => { const m = new T.Mesh(g, this.ground); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; this.scene.add(m); return m; });
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.dirty = true; this.w = w; this.h = h; this.r.setPixelRatio(this.pace.dpr); this.r.setSize(w, h, false);
    const a = w / h; this.cam.aspect = a;
    // Keep the whole road in frame whatever the screen shape.
    this.cam.fov = Math.max(38, 2 * Math.atan(.217 / Math.max(a, .4)) * 180 / Math.PI);
    this.lift = 0; this.cam.updateProjectionMatrix();
  }
  // Slide the whole picture up so UI at the bottom never covers the action.
  offset(px) { if (this.lift === px) return; this.lift = px; this.cam.setViewOffset(this.w, this.h, 0, px, this.w, this.h); }
  // Colour codes: green = honest, purple = has fine print, gold = huge, red = dangerous.
  gateColor(g) { return g.clause === 'all' ? '#f04a3e' : g.mul >= 20 ? '#ffb300' : g.clause ? '#9a4dff' : '#19b86b'; }
  gateTex(mul) {
    const k = mul; if (this.tex.has(k)) return this.tex.get(k);
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
        x.font = '104px "Lilita One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 18; x.strokeStyle = '#1b1530'; x.strokeText('×' + mul, 128, 70); x.fillStyle = '#fff'; x.fillText('×' + mul, 128, 66);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; this.tex.set(k, t); return t;
  }
  makeGate(g) {
    const G = new T.Group(), w = g.w, post = M.merge([-1, 1].flatMap(s => [[new T.CylinderGeometry(.17, .2, 2.3, 10), s < 0 ? 0xffffff : 0xffffff, { p: [s * w / 2, 1.15, 0] }], [new T.CylinderGeometry(.21, .21, .3, 10), 0x3a3357, { p: [s * w / 2, .55, 0] }], [new T.CylinderGeometry(.21, .21, .3, 10), 0x3a3357, { p: [s * w / 2, 1.3, 0] }], [new T.SphereGeometry(.28, 10, 8), 0xffc928, { p: [s * w / 2, 2.4, 0] }]]));
    const posts = new T.Mesh(post, this.mat); posts.castShadow = true;
    const panel = new T.Mesh(new T.PlaneGeometry(w - .3, 1.75), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })); panel.position.y = 1.2; panel.renderOrder = 3;
    const frame = new T.Mesh(M.merge([[new T.BoxGeometry(w - .3, .12, .12), 0xffffff, { p: [0, 2.05, 0] }], [new T.BoxGeometry(w - .3, .12, .12), 0xffffff, { p: [0, .36, 0] }]]), this.mat);
    const num = new T.Mesh(new T.PlaneGeometry(3.3, 1.65), new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false })); num.position.set(0, 1.25, .1); num.renderOrder = 8;
    const glow = new T.Mesh(new T.PlaneGeometry(w - .2, 1.1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: this.gateColor(g), transparent: true, opacity: .35, depthWrite: false })); glow.position.y = .04;
    G.add(posts, panel, glow, frame, num); G.panel = panel; G.num = num; G.glow = glow; this.scene.add(G); return G;
  }
  label(key, text, cls, x, y, z, minScale = .45) {
    let l = this.labels.get(key);
    if (!l) { const e = document.createElement('div'); this.layer.append(e); l = { e, text: null, cls: null }; this.labels.set(key, l); }
    if (l.text !== text) { l.e.innerHTML = text; l.text = text; } if (l.cls !== cls) { l.e.className = 'lb ' + cls; l.cls = cls; }
    this.v.set(x, y, z).project(this.cam); const s = Math.max(minScale, Math.min(1.25, 27 / this.cam.position.distanceTo(this.w3.set(x, y, z)) * Math.min(1.2, this.w / 390 + .1)));
    l.e.style.transform = `translate(${((this.v.x + 1) / 2 * this.w).toFixed(1)}px,${((1 - this.v.y) / 2 * this.h).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)})`; l.used = true;
  }
  float(text, x, d, cls = '', life = 1, y = 2) { if (this.floats.length > 22) return; const e = document.createElement('div'); this.layer.append(e); e.className = 'lb fl ' + cls; e.textContent = text; this.floats.push({ e, x, d, y, t: 0, life }); }
  puff(x, y, d, color, n = 5, v = 3, size = 1) { for (let i = 0; i < n && this.parts.length < MAXP; i++) { const a = Math.random() * 6.28, u = Math.random(); this.parts.push({ x, y, z: -d, vx: Math.cos(a) * v * u, vy: 1.5 + Math.random() * v, vz: Math.sin(a) * v * u, t: 0, life: .35 + Math.random() * .4, s: size * (.6 + Math.random() * .8), c: Array.isArray(color) ? color[i % color.length] : color }); } }
  reset() {
    for (const m of [this.gateO, this.crateO]) { for (const o of m.values()) this.drop(o); m.clear(); }
    if (this.bossO) { this.scene.remove(this.bossO); this.bossO = null; } this.floats.forEach(f => f.e.remove()); this.floats = []; this.parts = [];
    this.labels.forEach(l => l.e.remove()); this.labels.clear(); this.shake = 0;
  }
  drop(o) { this.scene.remove(o); o.traverse(m => { if (m.isMesh && m.geometry !== this.parcelG && !Object.values(this.rewardG).includes(m.geometry)) { m.geometry.dispose(); if (m.material !== this.mat) m.material.dispose(); } }); }
  put(mesh, i, x, y, z, s, ry, tilt, squash, phase, run, hit) {
    const a = mesh.instanceMatrix.array, o = i * 16, c = Math.cos(ry), n = Math.sin(ry), sy = s * squash, sx = s * (2 - squash), ct = Math.cos(tilt), st = Math.sin(tilt);
    a[o] = c * sx; a[o + 1] = 0; a[o + 2] = -n * sx; a[o + 3] = 0; a[o + 4] = n * st * sy; a[o + 5] = ct * sy; a[o + 6] = c * st * sy; a[o + 7] = 0; a[o + 8] = n * ct * sx; a[o + 9] = -st * sx; a[o + 10] = c * ct * sx; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    const d = mesh.data.array; d[i * 3] = phase; d[i * 3 + 1] = run; d[i * 3 + 2] = hit;
  }
  flat(i, x, z, s) { const a = this.shadow.instanceMatrix.array, o = i * 16; a.fill(0, o, o + 16); a[o] = s; a[o + 5] = 1; a[o + 10] = s; a[o + 12] = x; a[o + 13] = .03; a[o + 14] = z; a[o + 15] = 1; }
  // Show the first n of an instanced mesh, and send only those to the graphics chip.
  fill(m, n) {
    m.count = n; if (!n) return;
    for (const a of [m.instanceMatrix, m.data, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  roll(S) { this.chunks.forEach((c, i) => { c.position.z = -(i - .35) * M.CHUNK + S; c.visible = c.position.z - M.CHUNK / 2 < 26; }); } // skip what is behind the camera
  render() { // At 120 Hz the shadows only need every other frame.
    this.r.shadowMap.needsUpdate = !this.pace.fast || this.frameNo++ % 2 === 0; this.r.render(this.scene, this.cam);
  }
  // k is how far we are between the previous game step (0) and the latest one (1).
  draw(sim, dt, frozen, k = 1) {
    this.offset(Math.round(this.h * .121)); const t = this.uTime.value += dt; this.scrollZ += frozen ? 0 : (sim.scroll || 0) * dt * 60; this.roll(this.scrollZ % M.CHUNK);
    const back = (1 - k) / 60, now = sim.t - back, sx = mix(sim.px ?? sim.x, sim.x, k), X = m => mix(m.px ?? m.x, m.x, k), D = m => mix(m.qd ?? m.d, m.d, k);
    this.shake = Math.max(0, this.shake - dt * 2.2); const sk = this.shake * this.shake;
    this.cam.position.set(sx * .1 + (Math.random() - .5) * sk, 21 + (Math.random() - .5) * sk, 18); this.cam.lookAt(sx * .06, 0, -18);
    let n = 0, nf = 0, sh = 0;
    for (const m of sim.blues) {
      if (n + nf >= MAXB) break; const x = X(m), d = D(m), far = d > FAR; if (m.boom && dt && this.parts.length < MAXP * .6 && Math.random() < 4.2 * dt) this.puff(x, 1.1, d, Math.random() < .5 ? 0xff8a1f : 0xffd23e, 1, 1, .8); const nap = m.nap > 0, age = Math.min(1, Math.max(0, now - m.born) * 7), hop = nap ? 0 : Math.abs(Math.sin(t * 15 + m.phase * 6.28)) * .16, s = m.size * (.55 + .45 * age);
      this.put(far ? this.bluesFar : this.blues, far ? nf++ : n++, x, hop, -d, s * 1.12, Math.PI - m.vx * .1, nap ? -1.35 : .18, nap ? 1 : .94 + hop * .7, m.phase, nap ? 0 : 1, m.boom ? -1 : 0); this.flat(sh++, x, -d, s);
    }
    this.fill(this.blues, n); this.fill(this.bluesFar, nf); nf = 0; const cn = { grumble: 0, pushy: 0, captcha: 0 }, cap = { grumble: MAXR, pushy: 160, captcha: 24 }, ice = sim.freeze > 0;
    for (const m of sim.reds) {
      if (cn[m.kind] >= cap[m.kind]) continue; const x = X(m), d = D(m), far = m.kind === 'grumble' && d > FAR, big = m.kind === 'captcha', hop = ice ? 0 : Math.abs(Math.sin(t * (big ? 6 : 11) + m.phase * 6.28)) * .12;
      this.put(far ? this.redsFar : this.reds[m.kind], far ? nf++ : cn[m.kind]++, x, hop, -d, big ? 1 : 1.12, Math.sin(t * 3 + m.phase * 6) * .15, big ? 0 : .12, .95 + hop, m.phase, ice ? 0 : big ? .35 : .8, ice ? -2 : m.hit); if (sh < MAXB + MAXR) this.flat(sh++, x, -d, big ? 2.4 : 1);
      if (big && m.d < 34) this.label('r' + (m.lid ||= Math.random()), Math.ceil(m.hp), 'hp', x, 2.5, -d);
    }
    this.fill(this.shadow, sh); this.fill(this.redsFar, nf); for (const kind in this.reds) this.fill(this.reds[kind], cn[kind]);

    this.carts.forEach((c, i) => { c.visible = i < sim.cannons && !sim.hideCarts; if (!c.visible) return; const f = FORMATION[i]; this.pop[i] = Math.max(0, this.pop[i] - dt * 7); const p = this.pop[i]; c.position.set(sx + f[0], 0, -f[1] + p * .16); c.scale.set(1 + p * .1, 1 - p * .12, 1 + p * .06).multiplyScalar(i ? .8 : 1.15); c.rotation.y = (sx - sim.tx) * .12; });
    this.aim.visible = !sim.over && !sim.hideCarts; this.aim.position.x = sx; this.aim.scale.z = 34; this.aim.material.opacity = .16 + Math.sin(t * 5) * .04;
    this.line.position.set(0, .05, -OPEN_AT); this.line.visible = !sim.hideCarts && sim.gates.some(g => g.d > OPEN_AT - 6);

    for (const g of sim.gates) {
      let o = this.gateO.get(g.id); if (!o) { o = this.makeGate(g); this.gateO.set(g.id, o); }
      const gx = X(g), gd = D(g);
      const open = g.d < OPEN_AT && !g.shut, col = g.shut ? '#777c92' : this.gateColor(g), fall = g.drop ? Math.max(0, 1 - (now - g.born) * 2.4) : 0;
      o.num.material.map = this.gateTex(g.mul); o.num.material.opacity = g.shut ? .35 : 1; o.panel.material.color.set(col); o.panel.material.opacity = g.shut ? .5 : open ? .82 : .62; o.glow.material.opacity = open ? .3 + g.pulse * .4 : .08;
      o.sh = Math.min(1, (o.sh || 0) + (g.shut ? dt * 4 : 0)); o.position.set(gx, fall * fall * 12, -gd); o.scale.set(1 + g.pulse * .05, (1 + g.pulse * .12) * (1 - o.sh * .62), 1);
      const y = 2.45 * (1 - o.sh * .5) + fall * fall * 12, tag = g.shut ? 'OFFER CLOSED' : g.clause ? (g.clause === 'stock' ? `${g.stock} LEFT` : CLAUSES[g.clause].tag) : 'NO CATCH';
      if (g.d > 2.5) this.label('g' + g.id, (g.clause || g.shut ? (g.shut ? '' : '*') : '') + tag, 'fine' + (g.shut ? ' off' : g.clause ? (g.clause === 'all' ? ' bad' : '') : ' ok'), gx, y - 2.45, -gd + .4, .62);
    }
    for (const [id, o] of this.gateO) if (!sim.gates.some(g => g.id === id)) { this.drop(o); this.gateO.delete(id); }
    for (const c of sim.crates) {
      let o = this.crateO.get(c.id); if (!o) { o = new T.Group(); const a = new T.Mesh(this.parcelG, this.mat), b = new T.Mesh(this.rewardG[c.reward], this.mat); a.castShadow = b.castShadow = true; b.position.y = 1.55; o.add(a, b); o.b = b; this.scene.add(o); this.crateO.set(c.id, o); }
      const cd = D(c); o.position.set(c.x, 0, -cd); o.scale.set(1 + c.hit * .06, 1 - c.hit * .08, 1); o.b.rotation.y = Math.sin(t * 1.6) * .5 + (c.reward === 'cannon' ? 0 : 0); o.b.position.y = 1.55 + Math.abs(Math.sin(t * 3)) * .15; o.b.scale.setScalar(.95);
      this.label('c' + c.id, Math.ceil(c.hp), 'num', c.x, .75, -cd + 1);
    }
    for (const [id, o] of this.crateO) if (!sim.crates.some(c => c.id === id)) { this.drop(o); this.crateO.delete(id); }
    const b = sim.boss;
    if (b) {
      if (!this.bossO) { this.bossO = new T.Mesh(M.bossGeo[b.kind](), this.mat.clone()); this.bossO.castShadow = true; this.scene.add(this.bossO); }
      const o = this.bossO, bx = X(b), bd = D(b), f = Math.max(0, (b.fall || 0) - back), w = ice || b.dead ? 0 : Math.sin(t * 5); o.position.set(bx, Math.abs(w) * .25 + (f ? Math.max(0, f * 5 - f * f * 6) : 0), -bd); o.rotation.set(b.swing * .5 - Math.min(1.5, f * 3), Math.sin(t * 1.3) * .12, w * .05); o.scale.setScalar(1.12 * (1 + b.hit * .03) * Math.max(.01, 1 - Math.max(0, f - .6) * 1.6)); o.visible = f < 1.2;
      o.material.emissive.setHex(b.hit > .5 ? 0x553333 : b.shield ? 0x2233aa : ice ? 0x224466 : 0);
      if (!b.dead && b.d < 50) this.label('boss', `<b>${BOSSES[b.kind].name}</b><i><u style="width:${b.hp / b.max * 100}%"></u><s>${Math.ceil(b.hp)}</s></i>${b.shield ? `<em>Shielded. Skip in ${Math.ceil(b.cd)}</em>` : b.kind === 'skip' ? '<em class="go">Skip ad ▸ HIT IT!</em>' : ''}`, 'boss', bx * .4, 6.6, -bd, .8);
    }
    const G = sim.goose; this.goose.visible = !!G; if (G) { this.goose.scale.setScalar(1.6); this.goose.position.set(X(G), Math.abs(Math.sin(t * 16)) * .35, -D(G)); this.goose.rotation.set(0, Math.PI, Math.sin(t * 16) * .22); }
    this.wall.visible = sim.wall > 0; if (sim.wall) { const u = Math.min(1, (5 - sim.wall) * 5, sim.wall * 4); this.wall.position.set(0, -2 + u * 2, -sim.wallD); this.label('wall', 'AD BLOCKED', 'fine ok', 0, .8, -sim.wallD + .4); }

    let np = 0; const ma = this.pMesh.instanceMatrix.array;
    for (let i = 0; i < this.parts.length; i++) { const p = this.parts[i]; p.t += dt; if (p.t > p.life) continue; p.vy -= 12 * dt; p.x += p.vx * dt; p.y = Math.max(.1, p.y + p.vy * dt); p.z += p.vz * dt; const s = p.s * (1 - p.t / p.life), o = np * 16; ma.fill(0, o, o + 16); ma[o] = ma[o + 5] = ma[o + 10] = s; ma[o + 12] = p.x; ma[o + 13] = p.y; ma[o + 14] = p.z; ma[o + 15] = 1; this.pMesh.setColorAt(np, this.col.set(p.c)); this.parts[np++] = p; }
    this.parts.length = np; this.fill(this.pMesh, np);
    for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.t += dt; if (f.t > f.life) { f.e.remove(); this.floats.splice(i, 1); continue; } const u = f.t / f.life; this.v.set(f.x, f.y + u * 1.6, -f.d).project(this.cam); f.e.style.transform = `translate(${(this.v.x + 1) / 2 * this.w}px,${(1 - this.v.y) / 2 * this.h}px) translate(-50%,-50%) scale(${Math.min(1, f.t * 9) * (1 + Math.max(0, .15 - f.t) * 2)})`; f.e.style.opacity = u > .7 ? (1 - u) / .3 : 1; }
    for (const [key, l] of this.labels) { if (!l.used) { l.e.remove(); this.labels.delete(key); } l.used = false; }
    this.render();
  }
  // Title screen: the cast lined up, facing the player.
  title(dt) {
    this.offset(Math.round(this.h * .17)); const t = this.uTime.value += dt; this.scrollZ += dt * 1.2; this.roll(this.scrollZ % M.CHUNK);
    this.cam.position.set(Math.sin(t * .3) * .5, 3.6, 8.6); this.cam.lookAt(0, 1.3, -4);
    let n = 0, sh = 0, r = 0; const jump = i => Math.abs(Math.sin(t * 5 + i * 1.7));
    [[-1.15, -.6, 1.45], [1.3, -.4, 1.25], [.1, .3, 1.7], [-2.1, -3.2, 1.2], [2.3, -3.4, 1.2], [-.8, -3.8, 1.2], [.9, -4, 1.2]].forEach(([x, z, s], i) => { this.put(this.blues, n++, x, jump(i) * .35, z, s, Math.sin(t * 1.4 + i) * .35, 0, .92 + jump(i) * .12, i * .27, .8, 0); this.flat(sh++, x, z, s * (1.1 - jump(i) * .3)); });
    for (let i = 0; i < 44; i++) { const x = (i % 11 - 5) * .92 + (i % 2) * .2, z = -11.5 - Math.floor(i / 11) * 1.1, j = Math.abs(Math.sin(t * 4 + i * 2.3)) * .15; this.put(this.reds.grumble, r++, x, j, z, 1.25, Math.sin(t + i) * .2, .1, 1, i * .13, .5, 0); this.flat(sh++, x, z, 1.1); }
    this.fill(this.blues, n); this.fill(this.reds.grumble, r); this.fill(this.shadow, sh); for (const m of [this.bluesFar, this.redsFar, this.reds.pushy, this.reds.captcha, this.pMesh]) m.count = 0;
    this.carts.forEach(c => (c.visible = false)); this.aim.visible = this.line.visible = this.wall.visible = false;
    this.goose.visible = true; this.goose.position.set(3.4 + Math.sin(t * .8) * .2, Math.abs(Math.sin(t * 6)) * .1, -7.2); this.goose.rotation.set(0, -.45, Math.sin(t * 6) * .08); this.goose.scale.setScalar(.95);
    this.render();
  }
  // Little portraits for the UI, shot with the same models the game uses.
  thumbs() {
    const c = this.r, scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60), out = {}; scene.add(new T.HemisphereLight(0xffffff, 0xb9a0d8, 1.9)); const l = new T.DirectionalLight(0xfff2d8, 2.2); l.position.set(-3, 6, 6); scene.add(l);
    c.setPixelRatio(1); c.setSize(160, 160, false); cam.aspect = 1; cam.updateProjectionMatrix(); const alpha = c.getClearAlpha();
    const list = { gullible: [this.blues.geometry, .62, 1.25], grumble: [this.reds.grumble.geometry, .56, 1.2], pushy: [this.reds.pushy.geometry, .56, 1.2], captcha: [this.reds.captcha.geometry, 1.1, 2.4], goose: [this.goose.geometry, 1.6, 3.2, .6], wall: [M.wall(), .8, 4], mega: [M.megaphone(), .85, 1.9, 2.5], ...Object.fromEntries(Object.entries(M.bossGeo).map(([k, f]) => [k, [f(), 2.6, 5.4]])), ...Object.fromEntries(Object.entries(this.rewardG).filter(([k]) => k !== 'cannon').map(([k, g]) => [k, [g, .65, 1.6]])) };
    const cv = document.createElement('canvas'); cv.width = cv.height = 160; const x = cv.getContext('2d', { willReadFrequently: true });
    scene.background = new T.Color(0x00ff00);
    for (const [k, [g, y, size, ry = .3]] of Object.entries(list)) {
      const m = new T.Mesh(g, this.mat); m.rotation.y = ry; scene.add(m); const d = size / Math.tan(.262) * .62; cam.position.set(0, y + d * .16, d); cam.lookAt(0, y, 0); c.render(scene, cam); scene.remove(m);
      x.drawImage(c.domElement, 0, 0, 160, 160); const im = x.getImageData(0, 0, 160, 160), a = im.data;
      for (let i = 0; i < a.length; i += 4) { const over = a[i + 1] - Math.max(a[i], a[i + 2]); if (over > 90 && a[i] < 40 && a[i + 2] < 40 && a[i + 1] > 200) a[i + 3] = 0; }
      x.putImageData(im, 0, 0); out[k] = cv.toDataURL();
    }
    this.resize(); return out;
  }
}
