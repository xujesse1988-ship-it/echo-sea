// ───────────────────────────────────────────────────────────────
// 烘焙工具库（只在 Node 里离线运行）：数学、噪声、参数化建模、SDF 雕刻、AO、减面、打包
// 网格统一格式：{position, normal, color(线性 rgb), ao, w, e, index}
//   w = 摆动权重 / 部件权重，e = 发光权重 / 第二权重，都是 0..1
// ───────────────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; MeshoptSimplifier.useExperimentalFeatures = true;

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { sin, cos, sqrt, abs, max, min, PI, floor, hypot, pow, exp } = Math;
export const TAU = PI * 2;

// ── 标量与向量 ──
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => hypot(a[0], a[1], a[2]),
  norm: a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
};
export function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (lo, hi) => lo + (hi - lo) * f(); f.i = n => floor(f() * n); f.pick = a => a[floor(f() * a.length)]; f.n = () => { let u = 0, v = 0; while (!u) u = f(); v = f(); return sqrt(-2 * Math.log(u)) * cos(TAU * v); }; return f; }
// #rrggbb → 线性 rgb
export const hex = h => { const n = parseInt(h.slice(1), 16), f = c => { c /= 255; return c <= .04045 ? c / 12.92 : pow((c + .055) / 1.055, 2.4); }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; };
export const cmix = (a, b, t) => V.lerp(a, b, clamp(t));

// ── 噪声 ──
const P = (() => { const r = rng(77), p = new Uint8Array(512); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0, t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; return p; })();
const G = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h == 12 || h == 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
const F5 = t => t * t * t * (t * (t * 6 - 15) + 10);
export function noise3(x, y, z) { // 约 -1..1
  const X = floor(x), Y = floor(y), Z = floor(z); x -= X; y -= Y; z -= Z;
  const u = F5(x), v = F5(y), w = F5(z), a = X & 255, b = Y & 255, c = Z & 255;
  const A = P[a] + b, AA = P[A & 255] + c, AB = P[A + 1 & 255] + c, B = P[a + 1 & 255] + b, BA = P[B & 255] + c, BB = P[B + 1 & 255] + c;
  const l = (t, a, b) => a + t * (b - a);
  return l(w, l(v, l(u, G(P[AA & 255], x, y, z), G(P[BA & 255], x - 1, y, z)), l(u, G(P[AB & 255], x, y - 1, z), G(P[BB & 255], x - 1, y - 1, z))),
    l(v, l(u, G(P[AA + 1 & 255], x, y, z - 1), G(P[BA + 1 & 255], x - 1, y, z - 1)), l(u, G(P[AB + 1 & 255], x, y - 1, z - 1), G(P[BB + 1 & 255], x - 1, y - 1, z - 1))));
}
export const fbm = (x, y, z, o = 4, g = .5) => { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * noise3(x * f, y * f, z * f); n += a; a *= g; f *= 2.03; } return s / n; };
export const ridged = (x, y, z, o = 4) => { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { const v = 1 - abs(noise3(x * f, y * f, z * f)) * 1.6; s += a * v * v; n += a; a *= .5; f *= 2.05; } return s / n; };
const H3 = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function worley(x, y, z) { // 返回 [F1, F2, 单元随机数]
  const X = floor(x), Y = floor(y), Z = floor(z); let a = 9, b = 9, id = 0;
  for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = X + i, q = Y + j, r = Z + k, h = H3(p, q, r), dx = p + H3(p + 57, q, r) - x, dy = q + H3(p, q + 113, r) - y, dz = r + H3(p, q, r + 29) - z, d = dx * dx + dy * dy + dz * dz; if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
  return [sqrt(a), sqrt(b), id];
}

// ── 网格基础 ──
export function make(pos, idx, o = {}) {
  const n = pos.length / 3, m = { position: Float32Array.from(pos), index: Uint32Array.from(idx) };
  m.normal = o.normal ? Float32Array.from(o.normal) : normals(m.position, m.index);
  m.color = o.color ? Float32Array.from(o.color) : new Float32Array(n * 3).fill(1);
  m.ao = o.ao ? Float32Array.from(o.ao) : new Float32Array(n).fill(1);
  m.w = o.w ? Float32Array.from(o.w) : new Float32Array(n);
  m.e = o.e ? Float32Array.from(o.e) : new Float32Array(n);
  return m;
}
export const count = m => m.position.length / 3;
export const tris = m => m.index.length / 3;
export function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
export const renormal = m => { m.normal = normals(m.position, m.index); return m; };
export function merge(...ms) {
  ms = ms.flat(9).filter(Boolean); let n = 0, t = 0; for (const m of ms) { n += count(m); t += m.index.length; }
  const o = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), ao: new Float32Array(n), w: new Float32Array(n), e: new Float32Array(n), index: new Uint32Array(t) };
  let a = 0, b = 0; for (const m of ms) { for (const k of ['position', 'normal', 'color']) o[k].set(m[k], a * 3); for (const k of ['ao', 'w', 'e']) o[k].set(m[k], a); for (let i = 0; i < m.index.length; i++) o.index[b + i] = m.index[i] + a; a += count(m); b += m.index.length; }
  return o;
}
export const clone = m => { const o = {}; for (const k in m) o[k] = m[k].slice(); return o; };
// 变换：t 平移，r 欧拉角（先 y 再 x 再 z 的常用次序：R = Ry·Rx·Rz），s 缩放（数或三元组）
export const eul = (x, y, z) => { const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [c * e + d * b * f, -c * f + d * b * e, d * a, a * f, a * e, -b, -d * e + c * b * f, d * f + c * b * e, c * a]; };
export const mv = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
export const basis = (z, up = [0, 1, 0]) => { z = V.norm(z); let x = V.cross(up, z); if (V.len(x) < 1e-4) x = V.cross([1, 0, 0], z); x = V.norm(x); const y = V.cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }; // 列为 x y z
export function xf(m, { t = [0, 0, 0], r = [0, 0, 0], s = 1, m: R } = {}) {
  const S = typeof s == 'number' ? [s, s, s] : s, q = R || eul(...r), o = clone(m), n = count(m), fl = S[0] * S[1] * S[2] < 0;
  for (let i = 0; i < n; i++) {
    const p = mv(q, [m.position[i * 3] * S[0], m.position[i * 3 + 1] * S[1], m.position[i * 3 + 2] * S[2]]), k = V.norm(mv(q, [m.normal[i * 3] / S[0], m.normal[i * 3 + 1] / S[1], m.normal[i * 3 + 2] / S[2]]));
    for (let j = 0; j < 3; j++) { o.position[i * 3 + j] = p[j] + t[j]; o.normal[i * 3 + j] = k[j]; }
  }
  if (fl) for (let i = 0; i < o.index.length; i += 3) { const a = o.index[i + 1]; o.index[i + 1] = o.index[i + 2]; o.index[i + 2] = a; }
  return o;
}
export const flip = m => xf(m, { s: [-1, 1, 1] });
export const reverse = m => { const o = clone(m); for (let i = 0; i < o.index.length; i += 3) { const a = o.index[i + 1]; o.index[i + 1] = o.index[i + 2]; o.index[i + 2] = a; } for (let i = 0; i < o.normal.length; i++) o.normal[i] = -o.normal[i]; return o; };
export function warp(m, f, keep) { for (let i = 0; i < count(m); i++) { const p = f([m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]], [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]], i); m.position.set(p, i * 3); } return keep ? m : renormal(m); }
export function paint(m, f) { if (typeof f != 'function') { const k = f; f = () => k; } for (let i = 0; i < count(m); i++) { const c = f([m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]], [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]], m.ao[i], [m.color[i * 3], m.color[i * 3 + 1], m.color[i * 3 + 2]], i); if (c) m.color.set(c, i * 3); } return m; }
export function attr(m, k, f) { for (let i = 0; i < count(m); i++) m[k][i] = typeof f == 'number' ? f : f([m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]], [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]], i); return m; }
export const tint = (m, c) => paint(m, () => c);
export function bounds(m) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.position.length; i += 3) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], m.position[i + j]); hi[j] = max(hi[j], m.position[i + j]); } return { lo, hi }; }

// 参数曲面：f(u,v) → 点；cu / cv 表示该方向首尾相接
export function surf(nu, nv, f, { cu, cv, color, w, e, back } = {}) {
  const U = cu ? nu : nu + 1, Vn = cv ? nv : nv + 1, pos = [], idx = [], col = [], ww = [], ee = [];
  for (let j = 0; j < Vn; j++) for (let i = 0; i < U; i++) { const u = i / nu, v = j / nv, p = f(u, v); pos.push(...p); col.push(...(color ? (typeof color == 'function' ? color(u, v, p) : color) : [1, 1, 1])); ww.push(w ? (typeof w == 'function' ? w(u, v, p) : w) : 0); ee.push(e ? (typeof e == 'function' ? e(u, v, p) : e) : 0); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * U, b = (i + 1) % U + j * U, c = i + (j + 1) % Vn * U, d = (i + 1) % U + (j + 1) % Vn * U; back ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  return make(pos, idx, { color: col, w: ww, e: ee });
}
// 沿路径扫掠的管子。pts 路径点；rad(t,角)→半径；尖端自动收口
export function tube(pts, rad, { seg = 7, color, w, e, cap0 = false, cap1 = true, sx = 1, sy = 1, up } = {}) {
  const n = pts.length, R = typeof rad == 'function' ? rad : () => rad, T = pts.map((p, i) => V.norm(V.sub(pts[min(n - 1, i + 1)], pts[max(0, i - 1)])));
  let N = up ? V.norm(V.sub(up, V.mul(T[0], V.dot(up, T[0])))) : V.norm(V.cross(T[0], abs(T[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
  const pos = [], idx = [], col = [], ww = [], ee = [], C = (t, a, p) => { col.push(...(color ? (typeof color == 'function' ? color(t, a, p) : color) : [1, 1, 1])); ww.push(w ? (typeof w == 'function' ? w(t, a, p) : w) : 0); ee.push(e ? (typeof e == 'function' ? e(t, a, p) : e) : 0); };
  for (let i = 0; i < n; i++) {
    N = V.norm(V.sub(N, V.mul(T[i], V.dot(N, T[i])))); const B = V.cross(T[i], N), t = i / (n - 1);
    for (let k = 0; k < seg; k++) { const a = k / seg * TAU, r = R(t, a), c = cos(a) * r * sx, s = sin(a) * r * sy, p = [pts[i][0] + N[0] * c + B[0] * s, pts[i][1] + N[1] * c + B[1] * s, pts[i][2] + N[2] * c + B[2] * s]; pos.push(...p); C(t, a, p); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const cap = (i, t, s) => { const q = pos.length / 3, r = R(t, 0) * .55 * s, p = V.add(pts[i], V.mul(T[i], r)); pos.push(...p); C(t, 0, p); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; s > 0 ? idx.push(a, b, q) : idx.push(b, a, q); } };
  if (cap0) cap(0, 0, -1); if (cap1) cap(n - 1, 1, 1);
  return make(pos, idx, { color: col, w: ww, e: ee });
}
// Catmull-Rom 采样
export const catmull = (P, n = 24, closed) => { const o = [], m = closed ? P.length : P.length - 1, g = i => closed ? P[(i + P.length) % P.length] : P[clamp(i, 0, P.length - 1)]; for (let i = 0; i <= n; i++) { const u = i / n * m, k = min(m - 1, floor(u)), t = u - k, a = g(k - 1), b = g(k), c = g(k + 1), d = g(k + 2); o.push(b.map((_, q) => .5 * (2 * b[q] + (-a[q] + c[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * t * t * t))); } return o; };
// 关键帧曲线：keys = [[t,v],...]，单调平滑
export const curve = keys => t => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i], k = (t - a) / (b - a), m0 = i > 1 ? (y - keys[i - 2][1]) / (b - keys[i - 2][0]) : (y - x) / (b - a), m1 = i < keys.length - 1 ? (keys[i + 1][1] - x) / (keys[i + 1][0] - a) : (y - x) / (b - a), k2 = k * k, k3 = k2 * k, h = b - a; return (2 * k3 - 3 * k2 + 1) * x + (k3 - 2 * k2 + k) * h * m0 + (-2 * k3 + 3 * k2) * y + (k3 - k2) * h * m1; } return keys[keys.length - 1][1]; };
// 旋转体：prof = [[r,y],...] 自下而上
export function lathe(prof, seg = 24, { color, w, e, wob } = {}) { const n = prof.length - 1; return surf(seg, n, (u, v) => { const i = Math.round(v * n), a = -u * TAU, k = wob ? wob(a, i / n) : 1, r = prof[i][0] * k; return [cos(a) * r, prof[i][1], sin(a) * r]; }, { cu: true, color, w, e }); }
export function ico(r = 1, d = 2, c = [0, 0, 0]) {
  const t = (1 + sqrt(5)) / 2; let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm), f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  while (d-- > 0) { const M = new Map(), g = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; if (!M.has(k)) { M.set(k, v.length); v.push(V.norm(V.add(v[a], v[b]))); } return M.get(k); }; f = f.flatMap(([a, b, c]) => { const x = g(a, b), y = g(b, c), z = g(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
  return make(v.flatMap(p => [p[0] * r + c[0], p[1] * r + c[1], p[2] * r + c[2]]), f.flat());
}
// 倒角方块（中心在原点）
export function rbox(w, h, d, b = .05, sub = 1) {
  const H = [w / 2, h / 2, d / 2], pos = [], idx = []; b = min(b, ...H.map(x => x * .98));
  const cu = [-1, -1 + 1e-6], S = []; for (let i = 0; i <= sub; i++) S.push(i / sub);
  const face = (a, s) => { const u = (a + 1) % 3, v = (a + 2) % 3, L = (k) => [[-H[k], -1], ...S.map(t => [mix(-H[k] + b, H[k] - b, t), 0]), [H[k], 1]], A = L(u), B = L(v), o = pos.length / 3; for (const [y, j] of B) for (const [x, i] of A) { const p = [0, 0, 0]; p[u] = x; p[v] = y; p[a] = s * H[a]; if (i || j) { const q = [0, 0, 0]; q[u] = i ? i * (H[u] - b) : x; q[v] = j ? j * (H[v] - b) : y; q[a] = s * (H[a] - b); const n = [0, 0, 0]; n[u] = i; n[v] = j; n[a] = s; const l = hypot(...n); for (let k = 0; k < 3; k++) p[k] = q[k] + n[k] / l * b; } pos.push(...p); } const W = A.length; for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < W - 1; i++) { const p = o + i + j * W; s > 0 ? idx.push(p, p + 1, p + W, p + 1, p + W + 1, p + W) : idx.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); } };
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) face(a, s);
  return crease(make(pos, idx), 30);
}
// 按折角拆分法线
export function crease(m, deg = 40) {
  const n = count(m), t = tris(m), cs = cos(deg * PI / 180), fn = new Float32Array(t * 3), key = new Map(), rep = new Int32Array(n), adj = [];
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(j => Math.round(m.position[i * 3 + j] * 2e4)).join(); if (!key.has(k)) { key.set(k, adj.length); adj.push([]); } rep[i] = key.get(k); }
  for (let f = 0; f < t; f++) { const [a, b, c] = [0, 1, 2].map(j => { const v = m.index[f * 3 + j] * 3; return [m.position[v], m.position[v + 1], m.position[v + 2]]; }), x = V.cross(V.sub(b, a), V.sub(c, a)); fn.set(x, f * 3); for (let j = 0; j < 3; j++) adj[rep[m.index[f * 3 + j]]].push(f); }
  const out = { position: [], normal: [], color: [], ao: [], w: [], e: [] }, idx = [], seen = new Map();
  for (let f = 0; f < t; f++) { const N = V.norm([fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]]); for (let j = 0; j < 3; j++) { const v = m.index[f * 3 + j]; let s = [0, 0, 0]; for (const g of adj[rep[v]]) { const q = [fn[g * 3], fn[g * 3 + 1], fn[g * 3 + 2]], l = V.len(q); if (l > 1e-12 && V.dot(q, N) / l >= cs) s = V.add(s, q); } s = V.norm(s); const k = v + '|' + s.map(x => Math.round(x * 60)).join(); if (!seen.has(k)) { seen.set(k, out.position.length / 3); for (let q = 0; q < 3; q++) { out.position.push(m.position[v * 3 + q]); out.normal.push(s[q]); out.color.push(m.color[v * 3 + q]); } out.ao.push(m.ao[v]); out.w.push(m.w[v]); out.e.push(m.e[v]); } idx.push(seen.get(k)); } }
  return make(out.position, idx, out);
}

// ── SDF 雕刻 ──
export const S = {
  sph: (c, r) => (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r,
  ell: (c, r, q) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; if (q) [x, y, z] = [q[0] * x + q[3] * y + q[6] * z, q[1] * x + q[4] * y + q[7] * z, q[2] * x + q[5] * y + q[8] * z]; const k0 = hypot(x / r[0], y / r[1], z / r[2]), k1 = hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2])); return k1 < 1e-9 ? -min(...r) : k0 * (k0 - 1) / k1; },
  cone: (a, b, r1, r2) => { const ba = V.sub(b, a), l2 = V.dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il = 1 / l2; return (x, y, z) => { const pa = [x - a[0], y - a[1], z - a[2]], Y = V.dot(pa, ba), Z = Y - l2, q = [pa[0] * l2 - ba[0] * Y, pa[1] * l2 - ba[1] * Y, pa[2] * l2 - ba[2] * Y], x2 = V.dot(q, q), y2 = Y * Y * l2, z2 = Z * Z * l2, k = Math.sign(rr) * rr * rr * x2; if (Math.sign(Z) * a2 * z2 > k) return sqrt(x2 + z2) * il - r2; if (Math.sign(Y) * a2 * y2 < k) return sqrt(x2 + y2) * il - r1; return (sqrt(x2 * a2 * il) + Y * rr) * il - r1; }; },
  tube: (pts, rs) => { const s = []; for (let i = 0; i < pts.length - 1; i++) s.push(S.cone(pts[i], pts[i + 1], rs[i], rs[i + 1] * 1.0001 + 1e-6)); return (x, y, z) => { let d = 1e9; for (const f of s) { const e = f(x, y, z); if (e < d) d = e; } return d; }; },
  curve: (pts, rs, n = 14) => { const q = catmull(pts.map((p, i) => [...p, rs[i]]), n); return S.tube(q.map(p => p.slice(0, 3)), q.map(p => max(1e-4, p[3]))); },
  box: (c, h, r = 0, q) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; if (q) [x, y, z] = [q[0] * x + q[3] * y + q[6] * z, q[1] * x + q[4] * y + q[7] * z, q[2] * x + q[5] * y + q[8] * z]; const a = abs(x) - h[0] + r, b = abs(y) - h[1] + r, d = abs(z) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; },
  cyl: (c, r, h, rd = 0) => (x, y, z) => { const a = hypot(x - c[0], z - c[2]) - r + rd, b = abs(y - c[1]) - h + rd; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - rd; },
  torus: (c, R, r, q) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; if (q) [x, y, z] = [q[0] * x + q[3] * y + q[6] * z, q[1] * x + q[4] * y + q[7] * z, q[2] * x + q[5] * y + q[8] * z]; return hypot(hypot(x, z) - R, y) - r; },
  smin: (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; },
  U: (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = S.smin(d, f[i](x, y, z), k); return d; },
  sub: (k, a, b) => (x, y, z) => -S.smin(-a(x, y, z), b(x, y, z), k),
  and: (k, a, b) => (x, y, z) => -S.smin(-a(x, y, z), -b(x, y, z), k),
  mir: f => (x, y, z) => f(abs(x), y, z),
  add: (f, g) => (x, y, z) => f(x, y, z) + g(x, y, z),
};
// surface nets 网格化后投影回表面
export function march(f, lo, hi, cell) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, B = 6, g = new Float32Array(nx * ny * nz).fill(1e3), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) { const c = f(lo[0] + (i0 + B / 2) * cell, lo[1] + (j0 + B / 2) * cell, lo[2] + (k0 + B / 2) * cell), R = (B / 2 + 1) * cell * 1.7321, far = abs(c) > R * 1.9; if (far && c > 0) continue; for (let k = k0; k < min(nz, k0 + B); k++) for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++) g[id(i, j, k)] = far ? c : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell); }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0; for (let c = 0; c < 8; c++) { v[c] = g[id(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) m |= 1 << c; } if (m == 0 || m == 255) continue; let s0 = 0, s1 = 0, s2 = 0, n = 0; for (const [a, b] of E) if ((v[a] < 0) != (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); s0 += C[a][0] + (C[b][0] - C[a][0]) * t; s1 += C[a][1] + (C[b][1] - C[a][1]) * t; s2 += C[a][2] + (C[b][2] - C[a][2]) * t; n++; } vid[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + s0 / n) * cell, lo[1] + (j + s1 / n) * cell, lo[2] + (k + s2 / n) * cell); }
  const idx = [], q = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = g[id(i, j, k)] < 0; if (a != (g[id(i + 1, j, k)] < 0)) q(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], a); if (a != (g[id(i, j + 1, k)] < 0)) q(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], a); if (a != (g[id(i, j, k + 1)] < 0)) q(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], a); }
  const p = Float32Array.from(pos), h = cell * .2;
  for (let it = 0; it < 2; it++) for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], d = f(x, y, z), gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h), l = hypot(gx, gy, gz) || 1, s = clamp(d * 2 * h / l, -cell * .6, cell * .6) / l; p[i] -= gx * s; p[i + 1] -= gy * s; p[i + 2] -= gz * s; }
  return { position: p, index: Uint32Array.from(idx) };
}
export function sculpt(f, lo, hi, cell, { t = 6000, color, w, e, err = .01, ao, rays = 40, nh, ground } = {}) {
  let m = march(f, lo, hi, cell); const full = m.index.length / 3; m = make(m.position, m.index); if (full > t) m = simplify(m, t, err);
  const h = nh || cell * .7; for (let i = 0; i < m.position.length; i += 3) { const [x, y, z] = [m.position[i], m.position[i + 1], m.position[i + 2]]; m.normal.set(V.norm([f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)]), i); }
  if (ao) bakeAO(m, { dist: ao, rays, bias: cell * .3, ground }); if (color) paint(m, color); if (w) attr(m, 'w', w); if (e) attr(m, 'e', e);
  return m;
}

// ── BVH 与环境光遮蔽 ──
export class BVH {
  constructor(pos, idx) {
    this.p = pos; this.x = idx; const n = idx.length / 3; this.t = new Uint32Array(n); this.c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.t[i] = i; for (let k = 0; k < 3; k++) this.c[i * 3 + k] = (pos[idx[i * 3] * 3 + k] + pos[idx[i * 3 + 1] * 3 + k] + pos[idx[i * 3 + 2] * 3 + k]) / 3; }
    this.F = []; this.I = []; this.build(0, n); this.F = Float32Array.from(this.F); this.I = Int32Array.from(this.I); this.st = new Int32Array(128);
  }
  build(s, e) {
    const id = this.I.length / 4; this.I.push(s, e, -1, -1); const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (let i = s; i < e; i++) { const t = this.t[i]; for (let k = 0; k < 3; k++) { const c = this.c[t * 3 + k]; if (c < cl[k]) cl[k] = c; if (c > ch[k]) ch[k] = c; for (let j = 0; j < 3; j++) { const v = this.p[this.x[t * 3 + j] * 3 + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; } } }
    this.F.push(...b);
    if (e - s > 5) { let a = 0; for (let k = 1; k < 3; k++) if (ch[k] - cl[k] > ch[a] - cl[a]) a = k; const m = (cl[a] + ch[a]) / 2; let i = s, j = e - 1; while (i <= j) { if (this.c[this.t[i] * 3 + a] < m) i++; else { const q = this.t[i]; this.t[i] = this.t[j]; this.t[j] = q; j--; } } if (i == s || i == e) i = s + e >> 1; const l = this.build(s, i), r = this.build(i, e); this.I[id * 4 + 2] = l; this.I[id * 4 + 3] = r; }
    return id;
  }
  // 返回命中距离（0 = 无）；nearest=false 时任意命中即返回；back=1 时把命中三角形编号写入 this.last
  hit(ox, oy, oz, dx, dy, dz, tm, nearest) {
    dx = dx || 1e-9; dy = dy || 1e-9; dz = dz || 1e-9; const F = this.F, I = this.I, p = this.p, x = this.x, st = this.st, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = 0, sp = 0; st[sp++] = 0; this.last = -1;
    while (sp) {
      const i = st[--sp], f = i * 6; let a = (F[f] - ox) * ix, b = (F[f + 3] - ox) * ix, t0 = min(a, b), t1 = max(a, b); a = (F[f + 1] - oy) * iy; b = (F[f + 4] - oy) * iy; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); a = (F[f + 2] - oz) * iz; b = (F[f + 5] - oz) * iz; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); if (t1 < max(t0, 0) || t0 > tm) continue;
      const l = I[i * 4 + 2]; if (l >= 0) { st[sp++] = l; st[sp++] = I[i * 4 + 3]; continue; }
      for (let k = I[i * 4]; k < I[i * 4 + 1]; k++) { const t = this.t[k] * 3, A = x[t] * 3, B = x[t + 1] * 3, C = x[t + 2] * 3, ex = p[B] - p[A], ey = p[B + 1] - p[A + 1], ez = p[B + 2] - p[A + 2], fx = p[C] - p[A], fy = p[C + 1] - p[A + 1], fz = p[C + 2] - p[A + 2], px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (abs(det) < 1e-14) continue; const v = 1 / det, tx = ox - p[A], ty = oy - p[A + 1], tz = oz - p[A + 2], u = (tx * px + ty * py + tz * pz) * v; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, w = (dx * qx + dy * qy + dz * qz) * v; if (w < 0 || u + w > 1) continue; const h = (fx * qx + fy * qy + fz * qz) * v; if (h > 1e-5 && h < tm) { this.last = t / 3; if (!nearest) return h; best = h; tm = h; } }
    }
    return best;
  }
  // 最近表面距离
  near(x, y, z, lim = 1e9) {
    const F = this.F, I = this.I, p = this.p, ix = this.x, st = this.st; let b2 = lim * lim, sp = 0; st[sp++] = 0;
    while (sp) {
      const i = st[--sp], f = i * 6, dx = max(F[f] - x, 0, x - F[f + 3]), dy = max(F[f + 1] - y, 0, y - F[f + 4]), dz = max(F[f + 2] - z, 0, z - F[f + 5]); if (dx * dx + dy * dy + dz * dz >= b2) continue; const l = I[i * 4 + 2]; if (l >= 0) { const r = I[i * 4 + 3], D = q => { const g = q * 6; return hypot((F[g] + F[g + 3]) / 2 - x, (F[g + 1] + F[g + 4]) / 2 - y, (F[g + 2] + F[g + 5]) / 2 - z); }; if (D(l) < D(r)) { st[sp++] = r; st[sp++] = l; } else { st[sp++] = l; st[sp++] = r; } continue; }
      for (let k = I[i * 4]; k < I[i * 4 + 1]; k++) { const t = this.t[k] * 3; b2 = min(b2, ptTri2(x, y, z, p, ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3)); }
    }
    return sqrt(b2);
  }
}
function ptTri2(x, y, z, P, a, b, c) { // 点到三角形距离平方
  const abx = P[b] - P[a], aby = P[b + 1] - P[a + 1], abz = P[b + 2] - P[a + 2], acx = P[c] - P[a], acy = P[c + 1] - P[a + 1], acz = P[c + 2] - P[a + 2], apx = x - P[a], apy = y - P[a + 1], apz = z - P[a + 2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz, R = (u, v) => { const qx = apx - abx * u - acx * v, qy = apy - aby * u - acy * v, qz = apz - abz * u - acz * v; return qx * qx + qy * qy + qz * qz; };
  if (d1 <= 0 && d2 <= 0) return R(0, 0); const bpx = x - P[b], bpy = y - P[b + 1], bpz = z - P[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) return R(1, 0); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return R(d1 / (d1 - d3), 0); const cpx = x - P[c], cpy = y - P[c + 1], cpz = z - P[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) return R(0, 1); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return R(0, d2 / (d2 - d6)); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return R(1 - w, w); } const dn = 1 / (va + vb + vc); return R(vb * dn, vc * dn);
}
export const hemi = n => { const o = [], g = PI * (3 - sqrt(5)); for (let i = 0; i < n; i++) { const z = sqrt((i + .5) / n), r = sqrt(1 - z * z); o.push([cos(i * g) * r, sin(i * g) * r, z]); } return o; };
// 顶点 AO。ground：把 y<ground 的方向当作部分遮挡（物体坐在地上时用）
export function bakeAO(m, { rays = 48, dist = 1, bias = .004, pw = 1, ground, two, bvh } = {}) {
  const b = bvh || new BVH(m.position, m.index), D = hemi(rays), n = count(m), ao = m.ao;
  const one = (o, N) => { const T = V.norm(V.cross(abs(N[1]) < .9 ? [0, 1, 0] : [1, 0, 0], N)), B = V.cross(N, T); let s = 0; for (const d of D) { const x = T[0] * d[0] + B[0] * d[1] + N[0] * d[2], y = T[1] * d[0] + B[1] * d[1] + N[1] * d[2], z = T[2] * d[0] + B[2] * d[1] + N[2] * d[2], h = b.hit(o[0] + N[0] * bias, o[1] + N[1] * bias, o[2] + N[2] * bias, x, y, z, dist, true); let q = h ? 1 - h / dist : 0; if (ground !== undefined && y < 0) { const g = (o[1] - ground) / -y; if (g < dist) q = max(q, (1 - g / dist) * .8); } s += q; } return 1 - s / rays; };
  for (let i = 0; i < n; i++) { const o = [m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]], N = [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]]; let a = one(o, N); if (two) a = (a + one(o, V.mul(N, -1))) / 2; ao[i] = pow(clamp(a), pw); }
  return m;
}

// ── 减面 / 整理 ──
export function compact(m, index) {
  const n = count(m), map = new Int32Array(n).fill(-1); let c = 0; const ix = new Uint32Array(index.length); for (let i = 0; i < index.length; i++) { const v = index[i]; if (map[v] < 0) map[v] = c++; ix[i] = map[v]; }
  const o = { index: ix }; for (const k in m) { if (k == 'index') continue; const s = m[k].length / n, a = new Float32Array(c * s); for (let i = 0; i < n; i++) if (map[i] >= 0) for (let j = 0; j < s; j++) a[map[i] * s + j] = m[k][i * s + j]; o[k] = a; } return o;
}
export function simplify(m, target, err = .02, { sloppy, lock, cw = .4, nw = .3 } = {}) {
  const t = min(m.index.length, floor(target) * 3); if (t >= m.index.length) return compact(m, m.index);
  if (sloppy) { const [ix] = MeshoptSimplifier.simplifySloppy(m.index, m.position, 3, null, t, err); return compact(m, ix); }
  const n = count(m), at = new Float32Array(n * 6); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { at[i * 6 + j] = m.normal[i * 3 + j]; at[i * 6 + 3 + j] = m.color[i * 3 + j]; } }
  const [ix] = MeshoptSimplifier.simplifyWithAttributes(m.index, m.position, 3, at, 6, [nw, nw, nw, cw, cw, cw], null, t, err, lock ? ['LockBorder'] : []); return compact(m, ix);
}
export function optimize(m) { // 顶点缓存优化 + 顶点重排（reorderMesh 会就地改写索引）
  const ix = Uint32Array.from(m.index), [rm, un] = MeshoptEncoder.reorderMesh(ix, true, true), n = count(m), o = { index: ix };
  for (const k in m) { if (k == 'index') continue; const s = m[k].length / n, a = new Float32Array(un * s); for (let i = 0; i < n; i++) if (rm[i] != 0xffffffff) for (let j = 0; j < s; j++) a[rm[i] * s + j] = m[k][i * s + j]; o[k] = a; }
  return o;
}

// ── 打包：量化 + 差分 + 按字节分平面，交给 deflate 压缩效果好 ──
const planes16 = (a, s) => { const n = a.length / s, o = Buffer.alloc(a.length * 2); let p = 0; for (let c = 0; c < s; c++) { let q = 0; const lo = p, hi = p + n; for (let i = 0; i < n; i++) { const v = a[i * s + c]; let d = v - q & 0xffff; d = d > 32767 ? (65536 - d) * 2 - 1 : d * 2; q = v; o[lo + i] = d & 255; o[hi + i] = d >> 8 & 255; } p += n * 2; } return o; };
const planes8 = (a, s) => { const n = a.length / s, o = Buffer.alloc(a.length); for (let c = 0; c < s; c++) { let q = 0; for (let i = 0; i < n; i++) { const v = a[i * s + c] & 255; o[c * n + i] = v - q & 255; q = v; } } return o; };
export class Pack {
  constructor() { this.man = { mesh: {}, bin: {} }; this.b = []; this.n = 0; }
  p16(a, s) { return planes16(a, s); }
  p8(a, s) { return planes8(a, s); }
  put(buf) { const o = this.n; this.b.push(buf); this.n += buf.length; return o; }
  mesh(name, m) {
    m = optimize(m); const n = count(m), { lo, hi } = bounds(m), sc = lo.map((l, j) => max(1e-7, (hi[j] - l) / 65535)), q = new Uint16Array(n * 3), nr = new Int8Array(n * 3), c = new Uint8Array(n * 4), e = new Uint8Array(n * 2), g = x => Math.round(sqrt(clamp(x)) * 255);
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { q[i * 3 + j] = Math.round((m.position[i * 3 + j] - lo[j]) / sc[j]); nr[i * 3 + j] = Math.round(clamp(m.normal[i * 3 + j], -1, 1) * 127); c[i * 4 + j] = g(m.color[i * 3 + j]); } c[i * 4 + 3] = Math.round(clamp(m.ao[i]) * 255); e[i * 2] = Math.round(clamp(m.w[i]) * 255); e[i * 2 + 1] = Math.round(clamp(m.e[i]) * 255); }
    const big = n > 65535, ix = big ? null : planes16(Uint16Array.from(m.index), 1); if (big) throw new Error(name + ' 顶点过多 ' + n);
    const f = x => +x.toPrecision(7); this.man.mesh[name] = { n, t: m.index.length, lo: lo.map(f), sc: sc.map(f), o: this.put(Buffer.concat([planes16(q, 3), planes8(nr, 3), planes8(c, 4), planes8(e, 2), ix])) };
    return m;
  }
  bin(name, buf, extra = {}) { this.man.bin[name] = { o: this.put(Buffer.from(buf.buffer ? Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength) : buf)), l: buf.byteLength ?? buf.length, ...extra }; }
  save(file) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.bin', Buffer.concat(this.b)); fs.writeFileSync(file + '.json', JSON.stringify(this.man)); }
}
export { planes16, planes8 };
export const log = (n, m) => console.log(`  ${n.padEnd(18)} ${count(m)}v ${tris(m)}t`);
