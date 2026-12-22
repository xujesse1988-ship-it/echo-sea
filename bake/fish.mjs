// 小鱼：统一的“鱼身放样 + 鳍”生成器。体长归一化为 1（z: -0.5 尾柄 … +0.5 吻），花纹在着色器里画
// w=鳍摆动权重，e=1 表示鳍
import { V, TAU, rng, clamp, mix, smooth, hex, cmix, make, merge, surf, lathe, ico, curve, paint, attr, warp, bakeAO, count, tris, log, renormal, reverse, tube, xf, tint, simplify } from './lib.mjs';
const { sin, cos, abs, max, min, PI, pow, sqrt } = Math, g = v => [v, v, v];
const solid = m => merge(m, warp(reverse(m), p => [-p[0], p[1], p[2]]));
// h: [[z,半高]], w: 半宽/半高比, up/dn: 背鳍/腹鳍 [z前,z后,高,形状], tail:[长,张开,凹]
let LOD = 0; // 1 = 远景简模
function fish({ h, wr = .36, cy = [[0, 0]], dor, anal, tail = [.24, .22, .4], pec = .16, seg = 10, rings = 14, eye = .032, ez = .36, ey = .03 }) {
  if (LOD) { seg = 5; rings = 4; pec = 0; eye = 0; } else { seg = min(seg, 8); rings = min(rings, 9); }
  const H = curve(h), C = curve(cy), z0 = h[0][0], z1 = h[h.length - 1][0], W = curve([[z0, .55], [mix(z0, z1, .35), .9], [mix(z0, z1, .72), 1.12], [z1, .9]]);
  const B = surf(seg, rings, (u, v) => { const a = u * TAU, z = mix(z0, z1, v), r = max(.004, H(z)); return [cos(a) * r * wr * W(z), C(z) + sin(a) * r, z]; }, { cu: true, color: (u, v) => g(1) }); const P = [renormal(reverse(B))]; if (P[0].normal[1 + 3 * (seg * (rings >> 1) + (seg >> 2))] < 0) P[0] = renormal(B);
  const fin = (z2, z3, ht, sw, s) => solid(surf(LOD ? 2 : max(3, rings >> 1), LOD ? 1 : 2, (u, v) => { const z = mix(z2, z3, u), base = C(z) + s * H(z) * .93, k = ht * pow(sin(PI * clamp(u * .86 + .12)), .6) * (1 - .35 * u); return [.003 * (1 - v), base + s * k * v, z - sw * v * (.4 + u * .6)]; }, { e: 1, w: (u, v) => v * .3 }));
  if (dor) P.push(fin(dor[0], dor[1], dor[2], dor[3] ?? .10, 1)); if (anal) P.push(fin(anal[0], anal[1], anal[2], anal[3] ?? .10, -1));
  { const [L, S, cv] = tail, hz = H(z0) * .95, c = C(z0); P.push(solid(surf(LOD ? 2 : 5, LOD ? 1 : 2, (u, v) => { const s = u * 2 - 1, y = s * mix(hz, S, pow(v, .8)), bk = L * v * mix(1 - cv, 1, pow(abs(s), 1.5)); return [.003 * (1 - v), c + y, z0 + .01 - bk]; }, { e: 1, w: (u, v) => v }))); }
  if (pec) for (const s of [-1, 1]) { const z = .16, r = H(z) * wr * W(z); P.push(...[0, 1].map(b => { const m = surf(3, 2, (u, v) => [s * (r * .9 + .07 * v), C(z) - H(z) * .25 + (u - .5) * pec * (.3 + .7 * v) - .02 * v, z - pec * v * .9], { e: 1, w: (u, v) => v * .5 }); return b ? renormal(reverse(m)) : m; })); }
  if (eye) for (const s of [-1, 1]) { const r = H(ez) * wr * W(ez); P.push(attr(tint(xf(ico(eye, 1), { t: [s * r * .90, C(ez) + ey, ez], s: [.5, 1, 1] }), [.99, .99, .99]), 'e', .5)); }
  return merge(P);
}
export const FISH = {
  anthias: q => fish({ h: [[-.36, .035], [-.2, .10], [.05, .155], [.28, .135], [.42, .075], [.5, .012]], dor: [.26, -.26, .10, .08], anal: [-.02, -.24, .07], tail: [.26, .20, .72] }),
  clown: q => fish({ h: [[-.36, .065], [-.2, .125], [.05, .185], [.28, .165], [.42, .105], [.5, .02]], wr: .46, dor: [.26, -.28, .085, .04], anal: [-.02, -.26, .07, .04], tail: [.17, .15, .02], pec: .18, eye: .036 }),
  tang: q => fish({ h: [[-.36, .035], [-.24, .13], [.0, .27], [.22, .26], [.40, .13], [.5, .02]], wr: .24, dor: [.24, -.32, .085, .03], anal: [.10, -.32, .075, .03], tail: [.18, .19, .30], ey: .07, ez: .34 }),
  idol: q => { const m = fish({ h: [[-.34, .035], [-.22, .16], [.02, .33], [.20, .30], [.36, .12], [.5, .018]], wr: .20, dor: [.16, -.30, .16, .10], anal: [.10, -.30, .16, .10], tail: [.16, .17, .18], ey: .06, ez: .33 }); const fil = solid(surf(1, 7, (u, v) => [.002, .40 + .42 * sin(v * 1.35), .02 - .62 * pow(v, 1.3) - .05 * u * (1 - v)], { e: 1, w: (u, v) => v })); return merge(m, fil); },
  angel: q => fish({ h: [[-.36, .05], [-.22, .17], [.02, .28], [.22, .25], [.38, .13], [.5, .02]], wr: .26, dor: [.18, -.36, .09, .10], anal: [.04, -.36, .09, .10], tail: [.17, .16, .04], ey: .05, ez: .36 }),
  parrot: q => fish({ h: [[-.38, .06], [-.22, .115], [.05, .165], [.28, .155], [.42, .115], [.5, .055]], wr: .52, dor: [.24, -.30, .055, .03], anal: [-.04, -.30, .05, .03], tail: [.18, .14, .25], pec: .15, eye: .026, ez: .38, ey: .05 }),
  sardine: q => fish({ h: [[-.40, .022], [-.15, .075], [.15, .098], [.36, .065], [.5, .010]], wr: .48, dor: [.02, -.10, .06], tail: [.17, .12, .66], pec: 0, seg: 6, rings: 6, eye: 0 }),
  jack: q => fish({ h: [[-.40, .022], [-.22, .09], [.05, .185], [.28, .17], [.42, .10], [.5, .03]], wr: .32, dor: [.06, -.34, .10, .12], anal: [.0, -.34, .09, .12], tail: [.22, .23, .74], seg: 9, rings: 10 }),
  lantern: q => fish({ h: [[-.38, .03], [-.15, .08], [.12, .125], [.32, .12], [.44, .08], [.5, .04]], wr: .50, dor: [.04, -.12, .08], tail: [.18, .13, .6], pec: 0, seg: 7, rings: 8, eye: .048, ez: .34, ey: .035 }),
  puffer: q => { const r = rng(5), m = fish({ h: [[-.36, .05], [-.2, .15], [.08, .22], [.30, .19], [.43, .11], [.5, .045]], wr: .88, tail: [.17, .10, .0], dor: [-.14, -.28, .10, .06], anal: [-.14, -.28, .08, .06], pec: .16, eye: .052, ez: .30, ey: .10 }), sp = []; for (let i = 0; i < 70; i++) { const y = 1 - (i + .5) / 70 * 2, k = sqrt(1 - y * y), a = i * 2.4, d = [cos(a) * k, y, sin(a) * k], z = .05 + d[2] * .28; if (z > .34) continue; const p = [d[0] * .185, d[1] * .20, z]; sp.push(tube([p, V.add(p, V.mul(d, .055))], t => .010 * (1 - t) + .001, { seg: 3, color: g(.95), w: 0, e: .25, cap1: false })); } return merge(m, sp); },
  lion: q => { const m = fish({ h: [[-.36, .05], [-.2, .10], [.05, .15], [.28, .15], [.42, .10], [.5, .03]], wr: .5, tail: [.22, .13, .0], anal: [-.12, -.30, .12, .05], pec: 0, eye: .030, ey: .05 }), P = [m]; for (let i = 0; i < 12; i++) { const z = mix(.24, -.18, i / 11), L = mix(.26, .40, sin(i / 11 * PI)); P.push(solid(surf(1, 4, (u, v) => [.004, .13 + L * v, z - .10 * v - (u - .5) * .055 * (1 - v * .5)], { e: 1, w: (u, v) => v * .3 }))); } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = mix(-.75, 1.15, i / 8), L = .46; const q0 = surf(1, 4, (u, v) => [s * (.07 + L * v * cos(a) * .82), -.03 + L * v * sin(a) - .06 * v * v, .16 - .26 * v - (u - .5) * .085 * (.5 + v * .4)], { e: 1, w: (u, v) => v * .4 }); P.push(q0, renormal(reverse(q0))); } return merge(P); },
};
export function bakeFish(pack) { for (const k in FISH) { LOD = 0; log(k, pack.mesh('f_' + k, FISH[k](0))); LOD = 1; const lite = { lion: 'lion', puffer: 'puffer' }[k]; let m = FISH[k](0); if (tris(m) > 200) m = simplify(m, 180, .2, { sloppy: false }); log(k + '.1', pack.mesh('f_' + k + '1', m)); } }
