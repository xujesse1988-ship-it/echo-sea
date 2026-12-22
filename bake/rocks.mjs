// 岩石、礁体、石拱、石柱。SDF 雕刻；顺带导出低分辨率距离场，运行时用来做碰撞
import { V, TAU, rng, clamp, mix, smooth, noise3, fbm, ridged, worley, make, merge, xf, sculpt, S, paint, attr, bakeAO, simplify, tris, count, log, bounds, eul, crease, tube, lathe, reverse } from './lib.mjs';
const { sin, cos, abs, max, min, PI, hypot, floor, pow, round } = Math;
const g = v => [v, v, v];

// 岩面细节：大起伏 + 层理 + 棱面 + 细碎
const rough = (f, { a = .5, fr = .4, st = .10, sf = 2.2, fac = .18, ff = .9, d = .05, df = 3, sd = 0 } = {}) => (x, y, z) => {
  let v = f(x, y, z); if (v > a * 2 + .8) return v - a * .5; const n = noise3(x * fr + sd, y * fr, z * fr); v += a * n + a * .45 * noise3(x * fr * 2.1, y * fr * 2.1 + sd, z * fr * 2.1);
  if (st) { const q = y * sf + n * 1.8 + sd; v += st * (abs(sin(q)) ** 1.6 - .5) * smooth(-1, 1, noise3(x * .3, y * .5 + 9, z * .3) + .5); }
  if (fac) { const w = worley(x * ff + sd, y * ff, z * ff); v += fac * (w[0] - .45); }
  return v + d * noise3(x * df, y * df, z * df);
};
const blobs = (seed, n, R, H, o = {}) => { const r = rng(seed), b = [S.ell([0, H * .40, 0], [R * .72, H * .62, R * .70])]; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .8, d = R * mix(.35, .72, r()), s = R * mix(.28, .52, r()); b.push(S.ell([cos(a) * d, H * mix(.12, .72, r()), sin(a) * d], [s, s * mix(.6, .95, r()) * (o.flat || 1), s])); } if (o.neck) return S.U(R * .25, S.U(R * .22, ...b), S.cone([0, -H * .4, 0], [0, H * .2, 0], R * .8, R * .6)); return S.U(R * .22, ...b); };

export const ROCKS = {
  // 礁头：上大下小，适合长满珊瑚
  bomA: { f: rough(blobs(3, 7, 4.2, 4.6, { neck: 1 }), { a: .55, fr: .34, st: .22, sf: 1.7, fac: .5, ff: .55, sd: 3 }), b: [6.4, -1.8, 7.0], c: .30, t: [2600, 420] },
  bomB: { f: rough(blobs(9, 6, 3.4, 6.4, { neck: 1 }), { a: .6, fr: .36, st: .26, sf: 1.5, fac: .5, ff: .6, sd: 21 }), b: [5.6, -1.8, 9.0], c: .30, t: [2600, 420] },
  bomC: { f: rough(blobs(14, 9, 5.6, 3.6, { flat: .8 }), { a: .55, fr: .3, st: .2, sf: 2.0, fac: .5, ff: .5, sd: 40 }), b: [8.0, -1.6, 6.0], c: .34, t: [2600, 420] },
  // 普通石块
  rockA: { f: rough(S.ell([0, .35, 0], [1.25, .85, 1.0]), { a: .26, fr: .8, st: .07, sf: 5, fac: .34, ff: 1.3, d: .02, df: 5, sd: 5 }), b: [1.9, -.6, 1.7], c: .10, t: [900, 160] },
  rockB: { f: rough(S.U(.4, S.ell([-.3, .4, 0], [.9, .95, .8]), S.ell([.7, .2, .2], [.7, .55, .7])), { a: .22, fr: .9, st: .07, sf: 5, fac: .36, ff: 1.4, d: .02, df: 5, sd: 15 }), b: [1.9, -.6, 1.9], c: .10, t: [900, 160] },
  rockC: { f: rough(S.box([0, .3, 0], [1.2, .55, .85], .25, eul(.12, .3, .1)), { a: .20, fr: .8, st: .10, sf: 6, fac: .34, ff: 1.2, d: .02, df: 5, sd: 25 }), b: [1.9, -.6, 1.5], c: .10, t: [900, 160] },
  // 高石柱
  spireA: { f: rough(S.U(1.4, S.cone([0, -2, 0], [.6, 9, .3], 3.6, 1.7), S.cone([.5, 8, .2], [1.0, 15.5, -.4], 2.0, 1.0), S.ell([-2.0, 3.0, 1.4], [2.0, 2.6, 1.8])), { a: .8, fr: .22, st: .42, sf: 1.0, fac: .9, ff: .34, d: .08, df: 1.6, sd: 7 }), b: [6.0, -2, 18.4], c: .42, t: [2400, 420] },
  spireB: { f: rough(S.U(1.6, S.cone([0, -2, 0], [-.5, 6, .4], 4.0, 2.4), S.ell([-.6, 9.4, .4], [3.1, 2.3, 2.9])), { a: .8, fr: .24, st: .5, sf: .9, fac: .9, ff: .36, d: .08, df: 1.6, sd: 17 }), b: [6.6, -2, 13.4], c: .42, t: [2400, 420] },
  // 石拱
  archA: { f: rough(S.U(1.6, S.curve([[-8.4, -2.4, 0], [-7.6, 3.6, .3], [-3.6, 8.2, .6], [1.8, 8.8, .2], [6.8, 5.4, -.4], [8.4, -2.4, 0]], [3.0, 2.3, 1.9, 1.75, 2.2, 3.3], 20), S.ell([-8.2, 0, .8], [3.6, 2.6, 3.2]), S.ell([8.4, .2, -.6], [3.8, 3.0, 3.4])), { a: .75, fr: .24, st: .36, sf: 1.1, fac: .8, ff: .36, d: .08, df: 1.6, sd: 9 }), b: [13.4, -2.2, 13.0, 5.6], c: .44, t: [3600, 620] },
  archB: { f: rough(S.U(1.8, S.curve([[-6.2, -2.4, 0], [-5.6, 5.0, .6], [-1.0, 11.2, .8], [4.8, 10.2, 0], [6.6, 4.0, -.8], [5.6, -2.4, -.4]], [2.6, 1.9, 2.3, 2.6, 1.7, 2.7], 20), S.ell([1.4, 12.2, .4], [3.2, 1.6, 2.6])), { a: .75, fr: .24, st: .4, sf: 1.0, fac: .85, ff: .36, d: .08, df: 1.6, sd: 29 }), b: [10.6, -2.2, 16.0, 5.4], c: .44, t: [3600, 620] },
  // 崖壁片段（蓝洞口、峡谷）
  cliff: { f: rough(S.U(2.2, S.box([0, 3, 0], [8.4, 7.4, 2.4], 2.0), S.ell([-4.8, 1, 1.8], [4.4, 5.0, 2.8]), S.ell([4.4, 5, 1.6], [4.6, 3.6, 2.8])), { a: 1.0, fr: .2, st: .55, sf: .95, fac: 1.1, ff: .30, d: .10, df: 1.4, sd: 11 }), b: [12.2, -4.6, 13.4, 7.0], c: .50, t: [3200, 520] },
  // 钟乳石（倒挂，y 向下为尖）
  stal: { f: rough(S.U(.9, S.cone([0, 1, 0], [.2, -7.6, .1], 1.9, .26), S.cone([1.9, 1, .8], [2.1, -4.2, 1.0], 1.2, .18), S.cone([-1.5, 1, -1.2], [-1.5, -5.4, -1.0], 1.3, .18), S.cone([-.8, 1, 1.9], [-.9, -2.8, 2.0], .9, .16)), { a: .30, fr: .5, st: .16, sf: 2.6, fac: .32, ff: .8, d: .04, df: 3, sd: 13 }), b: [4.0, -8.4, 1.6], c: .26, t: [1700, 320] },
};
export function fieldOf(f, lo, hi, n = 22, rng_ = 4) { // 碰撞用距离场：int8，±rng_ 米
  const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / (n - 1), d = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / s) + 1), o = new Int8Array(d[0] * d[1] * d[2]); let q = 0;
  for (let k = 0; k < d[2]; k++) for (let j = 0; j < d[1]; j++) for (let i = 0; i < d[0]; i++) o[q++] = round(clamp(f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s) / rng_, -1, 1) * 127);
  return { data: o, d, lo, s, r: rng_ };
}
export function putField(pack, name, F) { pack.bin('sdf_' + name, F.data, { d: F.d, lo: F.lo.map(x => +x.toFixed(3)), s: +F.s.toFixed(4), r: F.r }); }
export function bakeRocks(pack, keep) {
  console.log('rocks'); for (const k in ROCKS) {
    const R = ROCKS[k], [bx, y0, y1, bz = bx] = R.b, lo = [-bx, y0, -bz], hi = [bx, y1, bz]; const open = (x, y, z) => max(R.f(x, y, z), y0 + R.c * 1.2 - y); // 底部切平
    const m = sculpt(open, lo, hi, R.c, { t: R.t[0], err: .02, ao: k.startsWith('rock') ? 1.6 : 4.5, rays: 40, ground: 0, nh: R.c * .9 });
    const H = y1 - y0; paint(m, (p, n, ao) => { const s = .5 + .5 * sin(p[1] * (k.startsWith('rock') ? 7 : 1.9) + 2.4 * noise3(p[0] * .3, p[1] * .3, p[2] * .3)); return g(clamp(.40 + .22 * s * (1 - abs(n[1])) + .22 * n[1] + .20 * fbm(p[0] * .9, p[1] * .9, p[2] * .9, 3))); });
    const q = k.startsWith('rock') ? 1.6 : .55; attr(m, 'w', (p, n) => clamp(.5 + .9 * fbm(p[0] * q, p[1] * q * 1.3, p[2] * q, 3) + .25 * n[1])); attr(m, 'e', (p, n) => clamp(.5 + .9 * fbm(p[0] * q + 40, p[1] * q, p[2] * q + 7, 3) + .1 * n[1]));
    log(k, pack.mesh(k + '0', m)); const l = simplify(m, R.t[1], .08, { cw: .1, nw: .15 }); log(k + '.1', pack.mesh(k + '1', l)); const F = fieldOf(R.f, lo, hi, k.startsWith('rock') ? 12 : 22, k.startsWith('rock') ? 1.5 : 4); putField(pack, k, F); if (keep) keep[k] = { m, l, F };
  }
  // 玄武岩柱群
  { const r = rng(5), ms = [[], []]; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = (i + (j & 1) * .5) * 1.16, z = j * 1.0, d = hypot(x, z); if (d > 4.3) continue; const h = max(.4, 6.5 - d * 1.15 + (r() - .5) * 2.6), R = .66; for (const q of [0, 1]) { const pf = q ? [[R, -1], [R, h], [.01, h]] : [[R, -1], [R, h * .5], [R, h - .09], [R - .09, h], [.01, h - .02]], m = crease(xf(lathe(pf, 6, { color: (u, v) => g(mix(.35, .62, v) * mix(.85, 1.1, r())) }), { t: [x, 0, z], r: [0, PI / 6, 0] }), 30); ms[q].push(m); } }
    for (const q of [0, 1]) { const m = merge(ms[q]); bakeAO(m, { dist: 2.5, rays: 32, ground: 0 }); attr(m, 'w', p => .5 + .6 * noise3(p[0] * .6, p[1] * .6, p[2] * .6)); attr(m, 'e', p => .5 + .6 * noise3(p[0] * .6 + 9, p[1] * .6, p[2] * .6)); log('basalt.' + q, pack.mesh('basalt' + q, m)); if (keep && !q) keep.basalt = { m, l: m }; }
    const f = (x, y, z) => max(hypot(x, z) - 4.3, y - (6.2 - hypot(x, z) * 1.15)) * .8, F = fieldOf(f, [-5, -1, -5], [5, 7.5, 5], 18, 3); putField(pack, 'basalt', F); if (keep) keep.basalt.F = F; }
}
