// Every character and prop is built from primitives here. No external art.
import * as T from '../vendor/three.min.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const C = { blue: 0x2f9bff, blueD: 0x1668d8, white: 0xffffff, black: 0x1b1530, red: 0xf0323c, redD: 0xb5172b, green: 0x3fae49, yellow: 0xffc928, orange: 0xff8a1f, tan: 0xe3a45c, brown: 0x7a4a2b, pink: 0xff7fb0, grey: 0xaab4c8, dark: 0x3a3357 };

// Merge parts into one vertex-coloured geometry. `part` tells the crowd shader which limb to swing.
export function merge(parts) {
  let n = 0, ni = 0; const gs = parts.map(([geo, color, o = {}]) => {
    const s = o.s || 1, m = new T.Matrix4().compose(V(...(o.p || [])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), Array.isArray(s) ? V(...s) : V(s, s, s));
    const g = geo.clone().applyMatrix4(m); n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; return [g, new T.Color(color), o.part || 0];
  });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), part = new Float32Array(n), idx = new Uint32Array(ni); let v = 0, i = 0;
  for (const [g, c, p] of gs) {
    const k = g.attributes.position.count; pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
    for (let j = 0; j < k; j++) { c.toArray(col, (v + j) * 3); part[v + j] = p; }
    if (g.index) for (let j = 0; j < g.index.count; j++) idx[i++] = g.index.array[j] + v; else for (let j = 0; j < k; j++) idx[i++] = v + j;
    v += k; g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3)); out.setAttribute('part', new T.BufferAttribute(part, 1)); out.setIndex(new T.BufferAttribute(idx, 1));
  return out;
}
const sph = (w = 10, h = 8) => new T.SphereGeometry(1, w, h), box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, h, n = 10, open) => new T.CylinderGeometry(a, b, h, n, 1, !!open), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n);
const lo = sph(6, 5), mid = sph(9, 7), hi = sph(16, 12);

// Crowds use a lighter copy of the same mob once it is far up the road.
const NEAR = { lo, mid, n: k => k }, FAR = { lo: sph(4, 3), mid: sph(6, 4), n: k => Math.max(3, Math.round(k * .7)) };

// Gullible: believes every ad. Propeller beanie, wonky eyes, white underpants.
export function gullible(far) {
  const { lo, mid, n } = far ? FAR : NEAR;
  return merge([
    [sph(n(11), n(9)), C.blue, { p: [0, .56, 0], s: [.38, .44, .34] }],
    [new T.SphereGeometry(1, n(11), n(4), 0, 6.29, 1.72, .85), C.white, { p: [0, .56, 0], s: [.405, .46, .365] }],
    [lo, C.red, { p: [-.05, .4, -.34], s: [.06, .06, .03] }], [lo, C.red, { p: [.05, .4, -.34], s: [.06, .06, .03] }], [cone(.1, .11, 4), C.red, { p: [0, .345, -.335], r: [Math.PI, 0, 0], s: [1, 1, .4] }],
    [mid, C.white, { p: [-.15, .74, .25], s: .15 }], [lo, C.white, { p: [.16, .71, .27], s: .115 }],
    [lo, C.black, { p: [-.12, .78, .375], s: .06 }], [lo, C.black, { p: [.2, .68, .36], s: .05 }],
    [lo, 0x7a1836, { p: [.01, .55, .31], s: [.12, .075, .05] }], [box(.07, .06, .03), C.white, { p: [.03, .595, .36] }],
    [new T.SphereGeometry(1, n(9), n(4), 0, 6.29, 0, 1.45), C.yellow, { p: [0, .84, -.01], s: [.27, .22, .25] }], [cyl(.28, .28, .04, n(10)), C.red, { p: [0, .86, -.01] }],
    [cyl(.02, .02, .12, 4), C.dark, { p: [0, 1.1, 0] }], [box(.52, .025, .1), C.red, { p: [0, 1.15, 0], part: 5 }], [lo, C.yellow, { p: [0, 1.16, 0], s: .05 }],
    [cyl(.07, .08, .24, n(6)), C.blueD, { p: [-.15, .12, 0], part: 1 }], [cyl(.07, .08, .24, n(6)), C.blueD, { p: [.15, .12, 0], part: 2 }],
    [cyl(.05, .075, .34, n(5)), C.blue, { p: [-.45, .78, 0], r: [0, 0, .75], part: 3 }], [cyl(.05, .075, .34, n(5)), C.blue, { p: [.45, .78, 0], r: [0, 0, -.75], part: 4 }],
  ]);
}
// Grumble: a pepper with a monobrow and an underbite. Hates offers.
export function grumble(far) {
  const { lo, mid, n } = far ? FAR : NEAR;
  return merge([
    [sph(n(10), n(8)), C.red, { p: [0, .56, 0], s: [.4, .4, .36] }], [mid, C.red, { p: [0, .32, 0], s: [.3, .26, .28] }],
    [mid, 0xff5a4f, { p: [-.2, .72, .02], s: [.2, .2, .24] }], [mid, 0xff5a4f, { p: [.2, .72, .02], s: [.2, .2, .24] }],
    [cone(.24, .16, 5), C.green, { p: [0, .93, 0], r: [Math.PI, .3, 0] }], [cyl(.05, .075, .26, n(5)), 0x2c7d36, { p: [.03, 1.04, 0], r: [0, 0, -.35] }],
    [lo, C.white, { p: [-.14, .6, .31], s: [.11, .1, .07] }], [lo, C.white, { p: [.14, .6, .31], s: [.11, .1, .07] }],
    [lo, C.black, { p: [-.11, .58, .37], s: .042 }], [lo, C.black, { p: [.11, .58, .37], s: .042 }],
    [box(.24, .07, .07), C.black, { p: [-.12, .7, .35], r: [0, 0, -.38] }], [box(.24, .07, .07), C.black, { p: [.12, .7, .35], r: [0, 0, .38] }],
    [lo, 0x5c0d1c, { p: [0, .4, .3], s: [.17, .06, .05] }], [cone(.04, .1, 4), C.white, { p: [-.08, .44, .345] }], [cone(.04, .1, 4), C.white, { p: [.08, .44, .345] }],
    [cyl(.07, .09, .2, n(5)), C.redD, { p: [-.14, .1, 0], part: 1 }], [cyl(.07, .09, .2, n(5)), C.redD, { p: [.14, .1, 0], part: 2 }],
    [cyl(.05, .07, .28, n(5)), C.redD, { p: [-.42, .45, .1], r: [.6, 0, -.6], part: 1 }], [cyl(.05, .07, .28, n(5)), C.redD, { p: [.42, .45, .1], r: [.6, 0, .6], part: 2 }],
  ]);
}
// Pushy: an unread notification with legs.
export function pushy() {
  const bell = new T.LatheGeometry([[0, .5], [.14, .48], [.24, .36], [.28, .12], [.42, -.08], [.42, -.16], [0, -.16]].map(p => new T.Vector2(...p)).reverse(), 12);
  return merge([
    [bell, C.orange, { p: [0, .48, 0] }], [lo, C.brown, { p: [0, .3, 0], s: [.13, .12, .13] }], [new T.TorusGeometry(.09, .035, 5, 8), C.orange, { p: [0, 1.02, 0] }],
    [mid, C.red, { p: [.26, .92, .12], s: .17 }], [box(.045, .17, .03), C.white, { p: [.26, .92, .29] }],
    [lo, C.white, { p: [-.12, .64, .27], s: [.1, .12, .07] }], [lo, C.white, { p: [.12, .64, .27], s: [.1, .12, .07] }], [lo, C.black, { p: [-.1, .62, .335], s: .045 }], [lo, C.black, { p: [.1, .62, .335], s: .045 }],
    [box(.18, .05, .05), C.black, { p: [-.12, .76, .3], r: [0, 0, -.35] }], [box(.18, .05, .05), C.black, { p: [.12, .76, .3], r: [0, 0, .35] }], [lo, 0x5c1d0d, { p: [0, .46, .36], s: [.11, .07, .04] }],
    [cyl(.05, .07, .28, 5), C.dark, { p: [-.13, .14, 0], part: 1 }], [cyl(.05, .07, .28, 5), C.dark, { p: [.13, .14, 0], part: 2 }],
  ]);
}
// Captcha: insists it is not a robot.
export function captcha() {
  return merge([
    [box(1.9, 1.35, .9), 0xf3f5fb, { p: [0, 1.0, 0] }], [box(2.02, .16, 1.0), 0x5b6b95, { p: [0, 1.7, 0] }], [box(2.02, .16, 1.0), 0x5b6b95, { p: [0, .34, 0] }],
    [box(.5, .5, .1), 0x5b6b95, { p: [-.55, .78, .45] }], [box(.4, .4, .1), C.white, { p: [-.55, .78, .48] }], [box(.1, .24, .08), C.green, { p: [-.64, .75, .54], r: [0, 0, .7] }], [box(.1, .44, .08), C.green, { p: [-.48, .83, .54], r: [0, 0, -.6] }],
    [box(.85, .08, .06), C.grey, { p: [.32, .88, .45] }], [box(.6, .08, .06), C.grey, { p: [.2, .7, .45] }],
    [mid, C.red, { p: [-.32, 1.3, .44], s: [.17, .17, .09] }], [mid, C.red, { p: [.32, 1.3, .44], s: [.17, .17, .09] }], [lo, C.white, { p: [-.29, 1.33, .53], s: .05 }], [lo, C.white, { p: [.35, 1.33, .53], s: .05 }],
    [cyl(.04, .04, .4, 5), C.dark, { p: [0, 1.95, 0] }], [lo, C.red, { p: [0, 2.2, 0], s: .13 }],
    [box(.34, .34, .5), C.dark, { p: [-.5, .16, 0], part: 1 }], [box(.34, .34, .5), C.dark, { p: [.5, .16, 0], part: 2 }],
    [box(.24, .7, .3), 0x5b6b95, { p: [-1.12, .95, .12], r: [-.5, 0, -.15] }], [box(.24, .7, .3), 0x5b6b95, { p: [1.12, .95, .12], r: [-.5, 0, .15] }],
  ]);
}
const eyes = (x, y, z, s, look = 0) => [-1, 1].flatMap(k => [[mid, C.white, { p: [k * x, y, z], s: [s, s, s * .6] }], [lo, C.black, { p: [k * x + look, y - s * .1, z + s * .5], s: s * .42 }]]);
const brow = (x, y, z, w) => [-1, 1].map(k => [box(w, w * .28, w * .28), C.black, { p: [k * x, y, z], r: [0, 0, k * .35] }]);
export const bossGeo = {
  kevin: () => merge([
    [hi, C.red, { p: [0, 2.3, 0], s: [1.65, 1.5, 1.35] }], [hi, C.red, { p: [0, 1.35, 0], s: [1.3, 1.1, 1.1] }], [mid, 0xff5a4f, { p: [-.8, 3.0, 0], s: [.8, .8, .9] }], [mid, 0xff5a4f, { p: [.8, 3.0, 0], s: [.8, .8, .9] }],
    [cone(1, .6, 5), C.green, { p: [0, 3.9, 0], r: [Math.PI, .3, 0] }], [cyl(.18, .28, .9, 7), 0x2c7d36, { p: [.12, 4.25, 0], r: [0, 0, -.35] }],
    ...eyes(.5, 2.75, 1.15, .38), [box(1.7, .28, .3), C.black, { p: [0, 3.15, 1.3] }],
    [lo, C.brown, { p: [-.35, 2.18, 1.35], s: [.45, .17, .15], r: [0, 0, .25] }], [lo, C.brown, { p: [.35, 2.18, 1.35], s: [.45, .17, .15], r: [0, 0, -.25] }],
    [box(1.9, .3, .2), C.white, { p: [0, 1.75, 1.12] }], [cone(.2, .3, 4), 0x2450c8, { p: [0, 1.62, 1.32], r: [Math.PI, 0, 0] }], [box(.36, 1.0, .1), 0x2450c8, { p: [0, 1.05, 1.24], r: [-.12, 0, 0] }], [cone(.26, .3, 4), 0x2450c8, { p: [0, .48, 1.17], r: [Math.PI, .78, 0], s: [1, 1, .4] }],
    [mid, C.redD, { p: [-1.85, 1.5, .5], s: [.42, .85, .42], r: [-.3, 0, -.35] }], [mid, C.redD, { p: [1.85, 1.5, .5], s: [.42, .85, .42], r: [-.3, 0, .35] }],
    [box(1.1, .8, .34), C.brown, { p: [2.15, .6, .85] }], [box(1.14, .1, .38), C.yellow, { p: [2.15, .72, .85] }], [new T.TorusGeometry(.18, .06, 5, 8), C.black, { p: [2.15, 1.05, .85] }],
    [mid, C.black, { p: [-.6, .2, .25], s: [.42, .24, .62] }], [mid, C.black, { p: [.6, .2, .25], s: [.42, .24, .62] }],
  ]),
  cookie: () => merge([
    [cyl(1.95, 1.95, .75, 22), C.tan, { p: [0, 2.4, 0], r: [Math.PI / 2, 0, 0] }], [cyl(1.75, 1.95, .16, 22), 0xf0bb78, { p: [0, 2.4, .43], r: [Math.PI / 2, 0, 0] }], [mid, 0xfff4e0, { p: [1.75, 3.6, 0], s: [.75, .75, .8] }],
    ...[[-1.2, 3.1], [-.2, 3.95], [.9, 1.4], [-1.05, 1.5], [1.35, 2.3], [0, .85], [-1.6, 2.2]].map(([x, y]) => [lo, 0x4a2514, { p: [x, y, .45], s: [.24, .24, .15] }]),
    ...eyes(.48, 2.85, .5, .42, .06), ...brow(.5, 3.42, .68, .7), [mid, 0x4a1712, { p: [0, 1.95, .5], s: [.75, .4, .16] }], [box(.26, .24, .1), C.white, { p: [-.25, 2.2, .63] }], [box(.26, .24, .1), C.white, { p: [.1, 2.2, .63] }],
    [box(1.5, .5, .1), C.green, { p: [-1.7, 1.15, .95], r: [0, .3, .1] }], [box(.9, .1, .04), C.white, { p: [-1.69, 1.15, 1.02], r: [0, .3, .1] }], [cyl(.12, .12, 1.1, 6), C.brown, { p: [-1.95, 1.65, .5], r: [.7, 0, -.4] }], [cyl(.12, .12, 1.2, 6), C.brown, { p: [2.1, 1.8, .3], r: [.4, 0, .6] }], [mid, C.white, { p: [2.4, 1.25, .5], s: .28 }],
    [cyl(.14, .14, .7, 6), C.brown, { p: [-.6, .4, 0] }], [cyl(.14, .14, .7, 6), C.brown, { p: [.6, .4, 0] }], [mid, C.red, { p: [-.6, .16, .15], s: [.34, .2, .5] }], [mid, C.red, { p: [.6, .16, .15], s: [.34, .2, .5] }],
  ]),
  skip: () => merge([
    [box(3.7, 2.7, 1.3), 0x7b3ff2, { p: [0, 2.3, 0] }], [box(3.9, .25, 1.45), 0x5a22c4, { p: [0, 3.65, 0] }], [box(3.9, .25, 1.45), 0x5a22c4, { p: [0, .95, 0] }], [box(3.1, 2.05, .1), 0x1a1338, { p: [0, 2.32, .64] }],
    ...eyes(.6, 2.7, .7, .4), ...brow(.6, 3.2, .85, .7), [box(1.7, .4, .08), C.red, { p: [0, 1.75, .7] }], ...[-.6, -.2, .2, .6].map(x => [cone(.13, .26, 4), C.white, { p: [x, 1.85, .77], r: [Math.PI, 0, 0] }]), ...[-.4, 0, .4].map(x => [cone(.13, .26, 4), C.white, { p: [x, 1.63, .77] }]),
    [cyl(.05, .05, 1.3, 5), C.grey, { p: [-.5, 4.3, 0], r: [0, 0, .5] }], [cyl(.05, .05, 1.3, 5), C.grey, { p: [.5, 4.3, 0], r: [0, 0, -.5] }], [lo, C.yellow, { p: [-.82, 4.9, 0], s: .17 }], [lo, C.yellow, { p: [.82, 4.9, 0], s: .17 }],
    [cyl(.17, .17, 1.2, 6), 0x5a22c4, { p: [-2.15, 2.0, .3], r: [.4, 0, -.5] }], [cyl(.17, .17, 1.2, 6), 0x5a22c4, { p: [2.15, 2.0, .3], r: [.4, 0, .5] }], [mid, C.white, { p: [-2.45, 1.4, .55], s: .36 }], [mid, C.white, { p: [2.45, 1.4, .55], s: .36 }],
    [cyl(.2, .2, .8, 6), 0x5a22c4, { p: [-.9, .45, 0] }], [cyl(.2, .2, .8, 6), 0x5a22c4, { p: [.9, .45, 0] }], [mid, C.yellow, { p: [-.9, .16, .2], s: [.42, .22, .6] }], [mid, C.yellow, { p: [.9, .16, .2], s: [.42, .22, .6] }],
  ]),
  terms: () => merge([
    [box(2.9, 3.4, .3), 0xfff3d1, { p: [0, 2.4, 0] }], [cyl(.38, .38, 3.5, 12), 0xeed7a0, { p: [0, 4.15, 0], r: [0, 0, Math.PI / 2] }], [cyl(.38, .38, 3.5, 12), 0xeed7a0, { p: [0, .72, 0], r: [0, 0, Math.PI / 2] }], ...[-1.8, 1.8].flatMap(x => [4.15, .72].map(y => [lo, C.yellow, { p: [x, y, 0], s: .28 }])),
    ...[1.75, 1.5, 1.25].map((y, i) => [box(2.2 - i * .3, .1, .04), 0xb9a680, { p: [-.05 * i, y, .17] }]), [cyl(.4, .4, .14, 12), C.red, { p: [.95, 1.35, .22], r: [Math.PI / 2, 0, 0] }],
    ...eyes(.55, 3.15, .2, .36), [new T.TorusGeometry(.5, .07, 6, 16), C.yellow, { p: [.55, 3.15, .36] }], [cyl(.02, .02, .9, 4), C.yellow, { p: [1.05, 2.6, .3], r: [0, 0, .3] }], ...brow(.55, 3.75, .3, .7),
    [lo, C.black, { p: [-.3, 2.4, .22], s: [.4, .11, .1], r: [0, 0, .3] }], [lo, C.black, { p: [.3, 2.4, .22], s: [.4, .11, .1], r: [0, 0, -.3] }], [box(.5, .07, .05), 0x7a1836, { p: [0, 2.13, .18] }],
    [cyl(1.0, 1.0, .12, 14), C.black, { p: [0, 4.55, 0] }], [cyl(.68, .62, 1.0, 14), C.black, { p: [0, 5.1, 0] }], [cyl(.7, .7, .2, 14), C.red, { p: [0, 4.75, 0] }],
    [cyl(.13, .13, 1.3, 6), C.black, { p: [-1.9, 2.4, .4], r: [.6, 0, -.6] }], [cyl(.13, .13, 1.3, 6), C.black, { p: [1.9, 2.4, .4], r: [.6, 0, .6] }], [mid, C.white, { p: [-2.3, 1.95, .8], s: .3 }], [mid, C.white, { p: [2.3, 1.95, .8], s: .3 }], [cyl(.06, .16, 2.2, 6), 0x2450c8, { p: [2.35, 2.5, 1.0], r: [.2, 0, .3] }],
    [mid, C.black, { p: [-.6, .18, .2], s: [.36, .22, .55] }], [mid, C.black, { p: [.6, .18, .2], s: [.36, .22, .55] }],
  ]),
};
// Gerald. Do not make eye contact.
export function goose() {
  return merge([
    [hi, C.white, { p: [0, 1.1, 0], s: [.75, .68, 1.05] }], [cone(.4, .8, 8), C.white, { p: [0, 1.45, -1.1], r: [-1.1, 0, 0] }], [cyl(.2, .3, 1.3, 9), C.white, { p: [0, 2.0, .75], r: [.18, 0, 0] }], [mid, C.white, { p: [0, 2.75, .92], s: [.36, .34, .42] }],
    [cone(.2, .62, 8), C.orange, { p: [0, 2.68, 1.48], r: [Math.PI / 2, 0, 0] }], [box(.78, .2, .16), C.black, { p: [0, 2.88, 1.22] }], [box(.08, .08, .6), C.black, { p: [-.36, 2.9, .95] }], [box(.08, .08, .6), C.black, { p: [.36, 2.9, .95] }],
    [cyl(.33, .33, .12, 10), C.red, { p: [0, 1.75, .72], r: [.18, 0, 0] }], [mid, 0xe6ecf7, { p: [-.75, 1.35, -.1], s: [.16, .5, .85], r: [0, 0, -.7] }], [mid, 0xe6ecf7, { p: [.75, 1.35, -.1], s: [.16, .5, .85], r: [0, 0, .7] }],
    [cyl(.07, .07, .55, 5), C.orange, { p: [-.3, .3, 0] }], [cyl(.07, .07, .55, 5), C.orange, { p: [.3, .3, 0] }], [box(.36, .08, .5), C.orange, { p: [-.3, .05, .14] }], [box(.36, .08, .5), C.orange, { p: [.3, .05, .14] }],
  ]);
}
export function megaphone() {
  const w = (x, z) => [[cyl(.36, .36, .26, 14), C.black, { p: [x, .36, z], r: [0, 0, Math.PI / 2] }], [cyl(.17, .17, .3, 8), C.pink, { p: [x, .36, z], r: [0, 0, Math.PI / 2] }]];
  const tilt = 1.16;
  return merge([
    ...w(-.55, .4), ...w(.55, .4), ...w(-.5, -.45), ...w(.5, -.45), [box(.78, .24, 1.25), C.pink, { p: [0, .48, 0] }],
    [cyl(.72, .3, 1.5, 18, true), C.yellow, { p: [0, 1.05, -.35], r: [-tilt, 0, 0] }], [cyl(.6, .24, 1.45, 18), 0x7a3b0a, { p: [0, 1.045, -.33], r: [-tilt, 0, 0] }], [new T.TorusGeometry(.72, .1, 8, 20), C.white, { p: [0, 1.35, -1.04], r: [-tilt + Math.PI / 2, 0, 0] }],
    [cyl(.34, .34, .42, 12), C.orange, { p: [0, .73, .42], r: [-tilt, 0, 0] }], [mid, C.white, { p: [0, .65, .66], s: [.3, .3, .2] }], [box(.14, .5, .2), C.dark, { p: [0, .62, .16] }],
  ]);
}
export const parcel = () => merge([
  [box(2.6, 1.5, 1.9), 0xd99a55, { p: [0, .75, 0] }], [box(.5, 1.53, 1.93), 0xffe3ae, { p: [0, .75, 0] }], [box(2.66, .1, 1.96), 0xb87a3a, { p: [0, 1.46, 0] }], [box(.52, .12, 1.98), 0xffe3ae, { p: [0, 1.47, 0] }], [box(.7, .5, .04), C.white, { p: [.85, 1.05, .96] }], [box(.45, .06, .05), C.dark, { p: [.8, 1.12, .97] }], [box(.3, .06, .05), C.dark, { p: [.73, .98, .97] }],
]);
export const rewards = {
  cannon: () => megaphone(),
  espresso: () => merge([[cyl(.55, .38, .85, 14), C.white, { p: [0, .5, 0] }], [cyl(.49, .49, .04, 14), 0x5a2d14, { p: [0, .91, 0] }], [new T.TorusGeometry(.24, .08, 6, 12), C.white, { p: [.6, .5, 0] }], [cyl(.75, .6, .1, 14), C.pink, { p: [0, .05, 0] }], [box(.5, .2, .06), C.red, { p: [0, .5, .46] }]]),
  charger: () => merge([[box(.8, 1.2, .5), C.green, { p: [0, .65, 0] }], [box(.34, .2, .3), C.grey, { p: [0, 1.33, 0] }], [box(.2, .55, .06), C.yellow, { p: [.08, .78, .28], r: [0, 0, -.5] }], [box(.2, .55, .06), C.yellow, { p: [-.08, .52, .28], r: [0, 0, -.5] }]]),
  brenda: () => { const g = gullible(); g.scale(1.6, 1.4, 1.6); return g; },
};
export const wall = () => merge(Array.from({ length: 9 }, (_, i) => [[box(1.12, 1.6, .5), i % 2 ? 0xffffff : 0xf0323c, { p: [(i - 4) * 1.16, .8, 0] }], [box(1.2, .2, .62), 0x3a3357, { p: [(i - 4) * 1.16, 1.65, 0] }]]).flat());

// Scenery is built from the debris of a thousand ads.
const shape = pts => { const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); return s; };
const ext = (pts, depth = .5, bevel = .08) => { const g = new T.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -depth / 2); return g; };
const cursorPts = [[0, 0], [0, -2.6], [.62, -2.05], [1.05, -3.0], [1.5, -2.8], [1.1, -1.85], [1.9, -1.8]], starPts = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .5 : 1.1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const cursorG = ext(cursorPts), cursorB = ext(cursorPts, .3, .24), starG = ext(starPts, .35, .1), playG = ext([[-.5, .7], [-.5, -.7], [.75, 0]], .3, .06);
export const THEMES = {
  meadow: { sky: 0x9fe3ff, fog: 0xbdeeff, ground: 0x7ed957, ground2: 0x62c244, road: 0xf2dfb4, road2: 0xe7cf9b, curb: 0xffffff, curb2: 0xff7fb0, rock: 0xb9bfd6, sea: 0 },
  beach: { sky: 0x7fdcff, fog: 0xa9ecff, ground: 0xffe2a3, ground2: 0xf9cf7f, road: 0xf6b98e, road2: 0xeea877, curb: 0xffffff, curb2: 0x25c4c0, rock: 0xffb39a, sea: 0x28c7dc },
  peaks: { sky: 0xb7cbff, fog: 0xd5e0ff, ground: 0xf4f8ff, ground2: 0xd9e6ff, road: 0x9fb2e6, road2: 0x90a4dd, curb: 0xffffff, curb2: 0x6b7ff0, rock: 0x8f9fd8, sea: 0 },
  canyon: { sky: 0xff9f8a, fog: 0xffb79c, ground: 0xb8579f, ground2: 0x9a4391, road: 0xffc89a, road2: 0xf8b684, curb: 0xfff0d0, curb2: 0x5e2a84, rock: 0x7a3691, sea: 0 },
};
export const CHUNK = 44;
export function chunk(theme, rand) {
  const t = THEMES[theme], P = [], add = (g, c, o) => P.push([g, c, o]);
  const flat = (w, x, y, c) => add(box(w, .5, CHUNK), c, { p: [x, y - .25, 0] });
  flat(10.4, 0, 0, t.road); for (let i = 0; i < CHUNK / 4; i++) if (i % 2) add(box(10.4, .02, 4), t.road2, { p: [0, .005, -CHUNK / 2 + 2 + i * 4] });
  for (const s of [-1, 1]) {
    for (let i = 0; i < CHUNK / 2; i++) add(box(.55, .5, 1.92), i % 2 ? t.curb : t.curb2, { p: [s * 5.45, .1, -CHUNK / 2 + 1 + i * 2] });
    if (t.sea) { flat(5.6, s * 8.5, -.05, t.ground); add(box(2, .3, CHUNK), 0xffffff, { p: [s * 11.4, -.42, 0] }); flat(40, s * 32, -.35, t.sea); for (let i = 0; i < 9; i++) add(box(1.5 + rand() * 2, .06, .18), 0xffffff, { p: [s * (14 + rand() * 16), -.33, (rand() - .5) * CHUNK] }); }
    else { flat(46, s * 28.6, -.05, t.ground); for (let i = 0; i < 9; i++) add(sph(12, 6), i % 2 ? t.ground2 : t.ground, { p: [s * (15 + rand() * 14), -1.2, (i / 9 - .45) * CHUNK], s: [5 + rand() * 4, 2.4 + rand() * 2.6, 4 + rand() * 4] }); }
  }
  const tree = (x, z, k) => {
    if (theme === 'beach') { for (let i = 0; i < 4; i++) add(cyl(.16, .2, 1, 6), 0xc98a4b, { p: [x + i * i * .06, .45 + i * .9, z], r: [0, 0, -.12 * i] }); for (let i = 0; i < 6; i++) { const a = i * 1.05; add(mid, i % 2 ? 0x39c06a : 0x2aa65a, { p: [x + .55 + Math.cos(a) * .95, 3.65, z + Math.sin(a) * .95], s: [1.05, .13, .34], r: [0, -a, -.3] }); } add(lo, C.brown, { p: [x + .6, 3.4, z + .2], s: .2 }); }
    else if (theme === 'canyon') { const h = 2.4 * k; add(cyl(.9 * k, 1.35 * k, h, 7), t.rock, { p: [x, h / 2, z] }); add(cyl(1.0 * k, .95 * k, .5, 7), 0xff8fa0, { p: [x, h + .1, z] }); add(cyl(1.12 * k, 1.17 * k, .35, 7), 0xffc89a, { p: [x, h * .5, z] }); }
    else { const w = theme === 'peaks', a = w ? 0x2fa3a0 : 0x37b34a; add(cyl(.2, .28, .9, 6), C.brown, { p: [x, .4, z] }); if (w) for (let i = 0; i < 3; i++) { add(cone(1.25 - i * .3, 1.3, 9), a, { p: [x, 1.3 + i * .75, z] }); add(cone(.75 - i * .2, .6, 9), 0xffffff, { p: [x, 1.7 + i * .75, z] }); } else { add(mid, a, { p: [x, 1.9 * k, z], s: 1.15 * k }); add(mid, 0x57cc52, { p: [x + .35, 2.6 * k, z + .2], s: .75 * k }); add(mid, 0x2c9c42, { p: [x - .6, 1.6 * k, z + .3], s: .65 * k }); } }
  };
  const rock = (x, z, k) => { add(new T.IcosahedronGeometry(.8 * k, 0), t.rock, { p: [x, .25 * k, z], r: [rand() * 3, rand() * 3, 0], s: [1.2, .8, 1] }); };
  const props = [
    (x, z) => { add(cursorB, C.black, { p: [x - .5, 3.0, z], r: [0, 0, .12] }); add(cursorG, C.white, { p: [x - .5, 3.0, z + .16], r: [0, 0, .12] }); },
    (x, z) => { add(cyl(1.15, 1.15, .5, 18), C.red, { p: [x, 1.2, z], r: [Math.PI / 2, 0, 0] }); for (const a of [.785, -.785]) add(box(1.35, .3, .2), C.white, { p: [x, 1.2, z + .24], r: [0, 0, a] }); },
    (x, z) => { add(starG, C.yellow, { p: [x, 1.0, z], r: [0, .2, .15] }); add(starG, C.yellow, { p: [x + 1.6, .65, z + .8], r: [0, -.3, -.3], s: .65 }); },
    (x, z) => { add(box(1.9, 3.2, .3), C.dark, { p: [x, 1.1, z], r: [-.3, .2, .3] }); add(box(1.65, 2.8, .1), 0x67e0ff, { p: [x + .03, 1.15, z + .16], r: [-.3, .2, .3] }); add(playG, C.white, { p: [x + .1, 1.4, z + .25], r: [-.3, .2, .3], s: .7 }); },
    (x, z) => { add(box(2.5, 1.5, .2), C.white, { p: [x, 1.5, z] }); add(box(2.5, .35, .24), 0x4c7dff, { p: [x, 2.1, z] }); add(box(.22, .22, .3), C.red, { p: [x + 1.05, 2.1, z] }); add(box(1.4, .35, .24), C.green, { p: [x, 1.1, z] }); add(cyl(.08, .08, 1.4, 5), C.dark, { p: [x - .9, .4, z] }); add(cyl(.08, .08, 1.4, 5), C.dark, { p: [x + .9, .4, z] }); },
  ];
  let k = Math.floor(rand() * 5);
  for (const s of [-1, 1]) for (let z = -CHUNK / 2 + 2; z < CHUNK / 2 - 1; z += 3.6) {
    const x = s * (7.3 + rand() * 1.6), zz = z + rand(); if (rand() < .36) props[k++ % 5](x + s * .5, zz); else if (rand() < .72) tree(x + s * .4, zz, .8 + rand() * .5); else rock(x, zz, .7 + rand() * .7);
    if (!t.sea || rand() < .25) { tree(s * (11 + rand() * 6), z + rand() * 2, 1 + rand() * .7); } if (rand() < .5) rock(s * (6.5 + rand() * .6), z + 1.8, .28 + rand() * .3);
  }
  return merge(P);
}
