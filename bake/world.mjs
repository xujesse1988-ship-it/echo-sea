// 世界烘焙：地形高度场 → 摆放岩石与建筑 → 珊瑚按规则长在表面 → 地形光照图
// 坐标：x 东、z 南、y 上（海面 y=0），单位米。世界约 640×640
import fs from 'fs'; import path from 'path';
import { ROOT, V, TAU, rng, clamp, mix, smooth, fbm, noise3, ridged, worley, hex, cmix, BVH, hemi, eul, mv, basis, Pack, curve } from './lib.mjs';
import { open } from './unpack.mjs';
const { sin, cos, abs, max, min, PI, hypot, floor, sqrt, pow, round, exp, atan2 } = Math;

export const SIZE = 640, HN = 321, HALF = 320, CELL = SIZE / (HN - 1);
export const REG = [
  { id: 'coral', c: [2, 76], r: 78 }, { id: 'kelp', c: [-160, 22], r: 74 }, { id: 'wreck', c: [152, 48], r: 78 },
  { id: 'city', c: [84, -152], r: 84 }, { id: 'glow', c: [-130, -146], r: 84 }, { id: 'hole', c: [-14, -34], r: 29 },
];
const HOLE = [-14, -34, 29], ISLE = [-50, 132];
// 珊瑚花园里的主沙道（从出生点通到蓝洞边缘）
const LANE = [[8, 126], [2, 100], [-10, 82], [6, 58], [10, 36], [-6, 14], [-13, -4]];
const segD = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)); d = min(d, hypot(x - ax - ux * t, z - az - uz * t)); } return d; };
// 荧光谷里的追逐峡谷
export const RAVINE = [[-150, -176], [-172, -196], [-198, -190], [-214, -166], [-210, -138], [-190, -122], [-164, -128]];

const f2 = (x, z, f, o = 4, s = 0) => fbm(x * f + s, s * 1.7, z * f - s, o);
export function height(x, z) {
  const wx = x + 13 * f2(x, z, .011, 3, 5), wz = z + 13 * f2(x, z, .011, 3, 50), R = hypot(x, z);
  let h = -66 + 11 * f2(x, z, .012, 4, 1) + 4 * (ridged(x * .02, 2, z * .02, 3) - .5);
  // 中央高台
  const dp = hypot(wx + 4, (wz - 24) * .90), tp = smooth(132, 82, dp); h = mix(h, -21 + 1.8 * f2(x, z, .03, 3, 9), tp);
  // 珊瑚花园：礁丘 + 沙沟
  { const d = hypot(wx - 2, wz - 76), w = smooth(92, 46, d); let g = -17.2 + 2.6 * f2(x, z, .045, 3, 13); const lane = segD(x, z, LANE), ch = smooth(.42, .72, ridged(x * .021 + 3, 7, z * .021, 2)); g += 2.4 * smooth(9, 20, lane) * (1 - ch) - 1.7 * ch; g = mix(-19.2 + .5 * f2(x, z, .06, 2, 3), g, smooth(5, 15, lane)); h = mix(h, g, w); }
  // 小岛：只在 60 米范围内抬升海床
  { const d = hypot(x - ISLE[0], z - ISLE[1]) + 5 * f2(x, z, .05, 3, 77); if (d < 64) { const q = mix(-19, 3.6, smooth(46, 17, d)) + 2.6 * smooth(15, 3, d) - smooth(24, 46, d) * 1.5 + (d > 17 && d < 46 ? 1.6 * f2(x, z, .12, 3, 8) : 0); h = mix(h, max(h, q), smooth(64, 44, d)); } }
  const reg = (i, r0, r1) => { const [cx, cz] = REG[i].c; return smooth(r0, r1, hypot(wx - cx, wz - cz)); };
  h = mix(h, -41.5 + 4.2 * f2(x, z, .028, 4, 21) + 1.2 * f2(x, z, .11, 3, 5), reg(1, 98, 46));
  { const w = reg(2, 100, 44), sl = -53 - (x - 152) * .13 - (z - 48) * .05; h = mix(h, sl + 2.6 * f2(x, z, .03, 3, 31) + .5 * f2(x, z, .12, 2, 3), w); }
  { const d = hypot(x - 84, z + 152), w = reg(3, 104, 58); let g = -76 + 2.2 * f2(x, z, .035, 3, 41); g = mix(g, -76, smooth(66, 48, d)); h = mix(h, g, w); }
  { const w = reg(4, 106, 48), d = hypot(wx + 130, wz + 146); let g = -98 - 8 * smooth(58, 10, d) + 5 * f2(x, z, .04, 4, 51); const rv = segD(x + 3 * f2(x, z, .06, 2, 3), z, RAVINE); h = mix(h, g, w); h = mix(-114 + 1.2 * f2(x, z, .1, 2, 9), h + 10 * smooth(34, 14, rv), smooth(6.5, 14, rv)); }
  // 蓝洞口沿：微微隆起，向内骤降
  { const d = hypot(x - HOLE[0], z - HOLE[1]) + 1.6 * f2(x, z, .16, 3, 61); const rim = -21.4 + 2.6 * exp(-pow((d - 37) / 6.5, 2)) + 1.0 * f2(x, z, .14, 3, 6); h = mix(rim, h, smooth(38, 56, d)); if (d < 33) h = max(-60, h - pow(33 - d, 1.5) * .55); }
  // 世界边缘：跌入大洋
  h = mix(h, -165, smooth(258, 312, R + 12 * f2(x, z, .02, 3, 71)));
  return h;
}

// ── 摆放 ──
export class World {
  constructor(files) { this.src = files.map(open); this.solids = []; this.kits = []; this.inst = {}; this.geo = {}; }
  mesh(k) { if (this.geo[k]) return this.geo[k]; for (const s of this.src) if (s.man.mesh[k]) return this.geo[k] = s.mesh(k); throw new Error('no mesh ' + k); }
  H(x, z) { const u = clamp((x + HALF) / CELL, 0, HN - 1.001), v = clamp((z + HALF) / CELL, 0, HN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = this.h; return mix(mix(h[j * HN + i], h[j * HN + i + 1], a), mix(h[(j + 1) * HN + i], h[(j + 1) * HN + i + 1], a), b); }
  N(x, z) { const e = 1.2; return V.norm([this.H(x - e, z) - this.H(x + e, z), 2 * e, this.H(x, z - e) - this.H(x, z + e)]); }
  // 岩石 / 建筑：s 可为数；r=[俯仰,偏航,翻滚]
  put(k, x, z, o = {}) { const s = o.s || 1, r = [o.p || 0, o.yaw || 0, o.r || 0], y = o.y ?? this.H(x, z) + (o.dy || 0); this.solids.push({ k, p: [x, y, z], r, s, c: o.c || [1, 1, 1], g: o.g || 0 }); return y; }
  freeze() { // 汇总三角形，建 BVH
    const P = [], I = [], own = []; let n = 0; const add = (p, ix, id, f) => { for (let i = 0; i < p.length; i += 3) { const q = f ? f([p[i], p[i + 1], p[i + 2]]) : [p[i], p[i + 1], p[i + 2]]; P.push(q[0], q[1], q[2]); } for (let i = 0; i < ix.length; i++) I.push(ix[i] + n); for (let i = 0; i < ix.length / 3; i++) own.push(id); n = P.length / 3; };
    { const p = [], ix = []; for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) p.push(i * CELL - HALF, this.h[j * HN + i], j * CELL - HALF); for (let j = 0; j < HN - 1; j++) for (let i = 0; i < HN - 1; i++) { const a = j * HN + i, x = (i + .5) * CELL - HALF - HOLE[0], z = (j + .5) * CELL - HALF - HOLE[1]; if (hypot(x, z) < HOLE[2] - 1) continue; ix.push(a, a + HN, a + 1, a + 1, a + HN, a + HN + 1); } add(p, ix, -1); }
    this.solids.forEach((s, i) => { const m = this.mesh(s.hide ? s.k : s.k + '0'), R = eul(...s.r); add(m.position, m.index, i, q => V.add(mv(R, V.mul(q, s.s)), s.p)); });
    this.P = Float32Array.from(P); this.I = Uint32Array.from(I); this.own = Int32Array.from(own); this.bvh = new BVH(this.P, this.I); console.log('  world tris', own.length, 'solids', this.solids.length);
  }
  tri(t) { const g = k => { const v = this.I[t * 3 + k] * 3; return [this.P[v], this.P[v + 1], this.P[v + 2]]; }; return [g(0), g(1), g(2)]; }
  // 环境遮蔽：p 处朝 n 半球的开阔度
  open(p, n, R = 6, k = 10) { if (!this.H12) this.H12 = {}; const D = this.H12[k] || (this.H12[k] = hemi(k)), T = V.norm(V.cross(abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)), B = V.cross(n, T); let s = 0; for (const d of D) { const h = this.bvh.hit(p[0], p[1], p[2], T[0] * d[0] + B[0] * d[1] + n[0] * d[2], T[1] * d[0] + B[1] * d[1] + n[1] * d[2], T[2] * d[0] + B[2] * d[1] + n[2] * d[2], R, true); if (h) s += 1 - h / R; } return 1 - s / k; }
  // 记录一株植物
  add(k, p, up, yaw, s, c, ys = 1) { (this.inst[k] || (this.inst[k] = [])).push({ p, up, yaw, s, c, ys }); }
}
// 泊松式间距检查
class Grid { constructor(c) { this.c = c; this.m = new Map(); } ok(p, r) { const c = this.c, X = floor(p[0] / c), Y = floor(p[1] / c), Z = floor(p[2] / c), n = Math.ceil(r / c) + 1; for (let k = -n; k <= n; k++) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const L = this.m.get((X + i) * 73856093 ^ (Y + j) * 19349663 ^ (Z + k) * 83492791); if (L) for (const q of L) { const R = (q[3] + r) * .72; if ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 < R * R) return false; } } return true; } add(p, r) { const c = this.c, k = floor(p[0] / c) * 73856093 ^ floor(p[1] / c) * 19349663 ^ floor(p[2] / c) * 83492791; let L = this.m.get(k); if (!L) this.m.set(k, L = []); L.push([p[0], p[1], p[2], r]); } }

// ── 生态规则：t 种类，w 权重，s 尺寸范围，c 配色，r 占地半径，up 0=垂直表面 1=朝天，n 表面朝向范围
const C = a => a.map(hex);
const PAL = {
  stag: C(['#ff9a6e', '#ffd05a', '#c39bff', '#7fd0ff', '#ff86b0', '#f7e3b0', '#8fe07c']), table: C(['#f0b45c', '#cf86dc', '#6fc7a4', '#ef8a74', '#e9d27a']), brain: C(['#b9da5e', '#eab84e', '#86d49a', '#e08a58']), fan: C(['#c23be0', '#ff3f86', '#ff7433', '#ffcd30', '#7d3bff']), tubes: C(['#ffd22e', '#b57ef5', '#ff8452', '#5fd3ea']), barrel: C(['#c9563c', '#b04c94', '#d8844a']),
  finger: C(['#ffb03a', '#ff6489', '#9fe470', '#8a74f2', '#fae45e']), anem: C(['#ffe79a', '#7ff2c4', '#ff94c0', '#c4f56e', '#b49cff']), lettuce: C(['#ff9a62', '#82d473', '#c873ff', '#ffcb4e', '#4fcabf']), leather: C(['#f0dca0', '#dba2cc', '#9fd4a0']), carnation: C(['#ff2f66', '#ff5630', '#d92ffb', '#ffae00']), whip: C(['#ff4141', '#ff8a42', '#bf40ff', '#ffe040']), crinoid: C(['#ffd400', '#e8333f', '#ff8432', '#5e3bd6']), star: C(['#ff5a3c', '#ff9f1c', '#3f7bff', '#e33e8d']), urchin: C(['#2c1f4a', '#4a1f3a', '#1e2a4a']), grass: C(['#5fbf4a', '#8bd24e', '#3f9f62']), kelplow: C(['#a8892e', '#8a9a34', '#b8622e']),
  glowA: C(['#38f0ff', '#7a5cff', '#ff5cf0', '#4dffb8', '#58a6ff']), glowB: C(['#8f6bff', '#ff62d6', '#38d9ff', '#66ffcc']),
};
const CORAL_TOP = [
  { t: 'stagA', w: 1.5, s: [.8, 1.9], c: 'stag', r: .6 }, { t: 'stagB', w: 1.2, s: [.9, 2.1], c: 'stag', r: .62 }, { t: 'stagC', w: .9, s: [.6, 1.4], c: 'stag', r: .42 }, { t: 'tableA', w: .55, s: [.9, 2.0], c: 'table', r: .85, up: .8 }, { t: 'tableB', w: .6, s: [.9, 2.3], c: 'table', r: .85, up: .8 }, { t: 'brain', w: .9, s: [.5, 1.7], c: 'brain', r: .7 },
  { t: 'finger', w: 1.2, s: [.7, 1.6], c: 'finger', r: .42 }, { t: 'lettuce', w: 1.0, s: [.7, 1.7], c: 'lettuce', r: .7 }, { t: 'leather', w: .6, s: [.7, 1.5], c: 'leather', r: .55 }, { t: 'carnation', w: .9, s: [.6, 1.3], c: 'carnation', r: .45 }, { t: 'anem', w: .8, s: [.7, 1.5], c: 'anem', r: .45 }, { t: 'tubes', w: .8, s: [.7, 1.6], c: 'tubes', r: .36, up: .7 }, { t: 'crinoid', w: .45, s: [.6, 1.0], c: 'crinoid', r: .35 }, { t: 'whip', w: .4, s: [.7, 1.3], c: 'whip', r: .3, up: .6 }];
const CORAL_SIDE = [{ t: 'fanA', w: 1.4, s: [1.0, 2.6], c: 'fan', r: .7, up: .55 }, { t: 'fanB', w: 1.2, s: [1.0, 2.4], c: 'fan', r: .7, up: .55 }, { t: 'carnation', w: 1.2, s: [.6, 1.2], c: 'carnation', r: .42, up: .2 }, { t: 'tubes', w: .9, s: [.6, 1.3], c: 'tubes', r: .36, up: .6 }, { t: 'whip', w: .8, s: [.8, 1.5], c: 'whip', r: .3, up: .4 }, { t: 'lettuce', w: .5, s: [.5, 1.1], c: 'lettuce', r: .6, up: .3 }, { t: 'crinoid', w: .6, s: [.6, 1.0], c: 'crinoid', r: .35, up: .3 }, { t: 'finger', w: .4, s: [.5, 1.0], c: 'finger', r: .4, up: .3 }];
const SAND = [{ t: 'grass', w: 2.2, s: [.7, 1.3], c: 'grass', r: .24, up: 1 }, { t: 'star', w: .25, s: [.5, 1.0], c: 'star', r: .4 }, { t: 'urchin', w: .2, s: [.8, 1.3], c: 'urchin', r: .4 }, { t: 'finger', w: .3, s: [.5, .9], c: 'finger', r: .4 }, { t: 'barrel', w: .22, s: [.7, 1.6], c: 'barrel', r: .7, up: .9 }, { t: 'brain', w: .3, s: [.4, 1.1], c: 'brain', r: .7 }, { t: 'whip', w: .25, s: [.8, 1.4], c: 'whip', r: .3, up: .9 }];
export const RULES = { CORAL_TOP, CORAL_SIDE, SAND, PAL };

export function grow(W, r, gd, { on, area, rules, dens, ny = [-1, 1], y = [-999, 0], mask, zone = .06, bright = [1, 1], deepOK = false }) {
  const pal = k => (typeof k == 'string' ? PAL[k] : k), L = rules.map((q, i) => ({ ...q, i }));
  const pick = p => { let s = 0; const w = L.map(q => { const v = q.w * pow(max(.02, .5 + 1.5 * noise3(p[0] * zone + q.i * 9.7, p[1] * zone, p[2] * zone + q.i * 3.1)), 2.2); s += v; return v; }); let a = r() * s; for (let i = 0; i < L.length; i++) { a -= w[i]; if (a <= 0) return L[i]; } return L[0]; };
  let made = 0; const place = (p, n) => { if (n[1] < ny[0] || n[1] > ny[1] || p[1] < y[0] || p[1] > y[1]) return; if (mask && r() > mask(p, n)) return; const q = pick(p), s = mix(q.s[0], q.s[1], pow(r(), 1.5)), R = (q.r || .4) * s; if (!gd.ok(p, R)) return; const up = V.norm(V.lerp(n, [0, 1, 0], q.up ?? .35)); const c0 = pal(q.c), zc = floor((.5 + .5 * noise3(p[0] * .09 + q.i * 5, p[1] * .09, p[2] * .09)) * c0.length * .999), c = r() < .72 ? c0[clamp(zc, 0, c0.length - 1)] : r.pick(c0), b = mix(bright[0], bright[1], r()) * mix(.86, 1.12, r()); gd.add(p, R); W.add(q.t, V.sub(p, V.mul(up, .04 * s)), up, r() * TAU, s, V.mul(c, b), q.ys ? mix(q.ys[0], q.ys[1], r()) : 1); made++; };
  if (on) { // 在实体表面按面积撒点
    const T = []; let A = 0; for (let t = 0; t < W.own.length; t++) { const o = W.own[t]; if (o < 0 || !on(W.solids[o])) continue; const [a, b, c] = W.tri(t), x = V.cross(V.sub(b, a), V.sub(c, a)), l = V.len(x); if (l < 1e-5) continue; const n = V.mul(x, 1 / l); if (n[1] < ny[0] - .15 || n[1] > ny[1] + .15) continue; A += l / 2; T.push([t, A, n]); }
    const N = round(A * dens); for (let i = 0; i < N; i++) { const a = r() * A; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (T[m][1] < a) lo = m + 1; else hi = m; } const [t, , n] = T[lo], [p, q, s] = W.tri(t); let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const pt = V.add(p, V.add(V.mul(V.sub(q, p), u), V.mul(V.sub(s, p), v))); if (!deepOK && pt[1] < W.H(pt[0], pt[2]) - .1) continue; place(pt, n); }
  } else { const [cx, cz, R] = area, N = round(PI * R * R * dens); for (let i = 0; i < N; i++) { const a = r() * TAU, d = sqrt(r()) * R, x = cx + cos(a) * d, z = cz + sin(a) * d; if (hypot(x - HOLE[0], z - HOLE[1]) < HOLE[2] + 2) continue; const h = W.bvh.hit(x, W.H(x, z) + 40 > 0 ? min(-.2, W.H(x, z) + 40) : W.H(x, z) + 40, z, 0, -1, 0, 80, true), tt = W.bvh.last; if (!h || W.own[tt] >= 0) continue; place([x, W.H(x, z), z], W.N(x, z)); } }
  return made;
}

// ── 地形颜色与类别：rgb + 沙权重 + 发光权重 ──
function ground(W) {
  const col = new Uint8Array(HN * HN * 4), ex = new Uint8Array(HN * HN * 2), G = x => round(sqrt(clamp(x)) * 255); const sand = hex('#f3e2bd'), sandD = hex('#9fb0a8'), rock = hex('#8c7f86'), dark = hex('#4a4658'), moss = hex('#6d8a55'), algae = hex('#7c6a34'), pink = hex('#b9789a'), slate = hex('#5b6f86'), indigo = hex('#3a3560'), grassC = hex('#6fae3e');
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, h = W.h[j * HN + i], n = W.N(x, z), sl = 1 - n[1], nz = f2(x, z, .06, 4, 3), n2 = f2(x, z, .02, 3, 17); const wr = k => { const q = REG[k]; return smooth(q.r * 1.35, q.r * .7, hypot(x - q.c[0], z - q.c[1])); };
    let s = smooth(.20, .06, sl + nz * .07), c = cmix(sand, sandD, smooth(30, 75, -h)); const w = [0, 1, 2, 3, 4].map(wr); let rk = cmix(rock, dark, .5 + .6 * nz); rk = cmix(rk, pink, w[0] * smooth(-.1, .5, n2 + nz) * .7); rk = cmix(rk, algae, w[1] * .55 * smooth(-.4, .4, nz)); rk = cmix(rk, moss, w[3] * .5 * smooth(-.2, .5, nz)); rk = cmix(rk, indigo, w[4] * .85);
    s *= mix(1, smooth(.10, -.28, nz + n2 * .4), w[1] * .9); s *= 1 - w[4] * .92; s = mix(s, s * smooth(.2, -.2, n2), w[3] * .5); if (w[3] > 0) c = cmix(c, slate, w[3] * .35);
    if (h > .4) { const g = smooth(1.4, 2.6, h + nz * 1.5) * smooth(.45, .2, sl); c = cmix(c, V.mul(grassC, mix(.8, 1.15, .5 + nz)), g); s = 1 - g * .9; rk = cmix(rock, sand, .4); }
    const o = (j * HN + i), q = cmix(rk, c, s); for (let k = 0; k < 3; k++) col[o * 4 + k] = G(q[k]); col[o * 4 + 3] = 255; ex[o * 2] = round(s * 255); const vein = smooth(.12, .02, abs(f2(x, z, .055, 3, 88))); ex[o * 2 + 1] = round(clamp(w[4] * smooth(-80, -96, h) * (.35 + .65 * vein)) * 255); }
  return { col, ex };
}

// ── 光照图：R=AO，G=阳光可见度 ──
function lightmap(W, n = 640) {
  const o = new Uint8Array(n * n * 2).fill(255), SUN = V.norm([.34, .90, .28]), D = hemi(10); let rays = 0; const stat = Date.now();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) / n * SIZE - HALF, z = (j + .5) / n * SIZE - HALF; if (hypot(x, z) > 285 || hypot(x - HOLE[0], z - HOLE[1]) < HOLE[2] - 3) continue; const h = W.H(x, z), N = W.N(x, z), p = [x + N[0] * .25, h + N[1] * .25, z + N[2] * .25]; const T = V.norm(V.cross([0, 0, 1], N)), B = V.cross(N, T), a0 = ((i * 7 + j * 13) % 16) / 16 * TAU, ca = cos(a0), sa = sin(a0); let s = 0; for (const d of D) { const u = d[0] * ca - d[1] * sa, v = d[0] * sa + d[1] * ca, H = W.bvh.hit(p[0], p[1], p[2], T[0] * u + B[0] * v + N[0] * d[2], T[1] * u + B[1] * v + N[1] * d[2], T[2] * u + B[2] * v + N[2] * d[2], 9, true); if (H) s += 1 - H / 9; } rays += 11; const k = (j * n + i) * 2; o[k] = round(clamp(1 - s / D.length * 1.15) * 255); const sh = W.bvh.hit(p[0], p[1], p[2], ...SUN, 40, true); o[k + 1] = sh ? round(255 * smooth(4, 40, sh) * .7) : 255; }
  // 轻微模糊去噪
  const b = o.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) for (let q = 0; q < 2; q++) { let s = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) s += b[((j + v) * n + i + u) * 2 + q] * (u ? 1 : 2) * (v ? 1 : 2); o[(j * n + i) * 2 + q] = s / 16; }
  // 植株脚下压暗
  for (const k in W.inst) for (const t of W.inst[k]) { const [x, y, z] = t.p; if (abs(y - W.H(x, z)) > .8) continue; const R = max(.7, t.s * .8), cx = (x + HALF) / SIZE * n, cz = (z + HALF) / SIZE * n, q = R / SIZE * n * 1.6; for (let v = floor(cz - q); v <= cz + q; v++) for (let u = floor(cx - q); u <= cx + q; u++) { if (u < 0 || v < 0 || u >= n || v >= n) continue; const d = hypot(u + .5 - cx, v + .5 - cz) / q; if (d < 1) { const i = (v * n + u) * 2; o[i] = round(o[i] * (1 - .38 * (1 - d * d))); } } }
  console.log('  lightmap', n, (rays / 1e6).toFixed(1) + 'M rays', Date.now() - stat, 'ms'); return o;
}

// ── 打包 ──
export function savePack(W, pack, lm) {
  const n = HN * HN, h = new Uint16Array(n); for (let i = 0; i < n; i++) h[i] = round((W.h[i] + 200) * 200); pack.bin('height', pack.p16(h, 1), { n: HN }); const g = ground(W); pack.bin('gcol', pack.p8(g.col, 4)); pack.bin('gex', pack.p8(g.ex, 2)); pack.bin('lm', pack.p8(lm.data, 2), { n: lm.n });
  const S = {}; for (const s of W.solids) (S[s.k] || (S[s.k] = [])).push(s); pack.man.solids = {}; for (const k in S) pack.man.solids[k] = S[k].map(s => [...s.p.map(v => +v.toFixed(2)), ...s.r.map(v => +v.toFixed(3)), +s.s.toFixed(3), ...s.c.map(v => +v.toFixed(3)), s.g > 6 ? 0 : s.g]);
  pack.man.flora = {}; let tot = 0; for (const k in W.inst) { const L = W.inst[k], m = L.length; tot += m; const a = new Uint16Array(m * 5), b = new Uint8Array(m * 8); L.forEach((t, i) => { t.p.forEach((v, j) => a[i * 5 + j] = round((v + 330) / 660 * 65535)); a[i * 5 + 3] = round(clamp(t.s / 16) * 65535); a[i * 5 + 4] = round(clamp(t.ys / 4) * 65535); const B = basis(t.up, [sin(t.yaw), 0, cos(t.yaw)]); /* 以 up 为 y 轴的四元数 */ const y = t.up; let x = V.norm(V.cross(y, [sin(t.yaw), .001, cos(t.yaw)])); const z = V.cross(x, y); const q = quat(x, y, z); for (let j = 0; j < 4; j++) b[i * 8 + j] = round(q[j] * 127) & 255; for (let j = 0; j < 3; j++) b[i * 8 + 4 + j] = round(sqrt(clamp(t.c[j] / 1.5)) * 255); const nn = V.norm(V.lerp(t.up, [0, 1, 0], .3)); b[i * 8 + 7] = round(clamp(t.ao ?? W.open(V.add(t.p, V.mul(nn, .35 * t.s)), nn, 7, 9)) * 255); }); pack.man.flora[k] = m; pack.bin('fl_' + k, Buffer.concat([pack.p16(a, 5), pack.p8(b, 8)])); }
  console.log('  flora instances', tot, JSON.stringify(pack.man.flora));
}
const quat = (x, y, z) => { const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2], t = m00 + m11 + m22; let q; if (t > 0) { const s = .5 / sqrt(t + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, .25 / s]; } else if (m00 > m11 && m00 > m22) { const s = 2 * sqrt(1 + m00 - m11 - m22); q = [.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; } else if (m11 > m22) { const s = 2 * sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, .25 * s, (m12 + m21) / s, (m02 - m20) / s]; } else { const s = 2 * sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, .25 * s, (m10 - m01) / s]; } return q; };
export { Grid, HOLE, ISLE, LANE, segD, f2, lightmap };
