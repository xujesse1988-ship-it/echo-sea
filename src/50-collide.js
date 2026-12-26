// ───────────────────────── 碰撞：地形高度 + 岩石/建筑的距离场 + 洞窟上下表面 ─────────────────────────
const Col = { F: {}, L: [], g: new Map(), C: 14, dyn: [] };
Col.build = function () {
  for (const k in A.man.bin) if (k.startsWith('sdf_')) { const b = A.bin(k); this.F[k.slice(4)] = { ...b, v: new Int8Array(A.u8.buffer, A.u8.byteOffset + b.o, b.l) }; }
  const S = A.man.solids; for (const k in S) { const f = this.F[k]; if (!f) continue; for (const t of S[k]) { _e.set(t[3], t[4], t[5]); const q = new THREE.Quaternion().setFromEuler(_e), s = t[6], c = V3(...f.lo).add(V3(f.d[0] - 1, f.d[1] - 1, f.d[2] - 1).multiplyScalar(f.s * .5)), R = V3(f.d[0] - 1, f.d[1] - 1, f.d[2] - 1).multiplyScalar(f.s * .5).length() * s, w = c.clone().multiplyScalar(s).applyQuaternion(q).add(V3(t[0], t[1], t[2])), o = { f, k, p: V3(t[0], t[1], t[2]), q, iq: q.clone().invert(), s, w, R, i: this.L.length }; this.L.push(o); const C = this.C; for (let i = floor((w.x - R) / C); i <= floor((w.x + R) / C); i++) for (let j = floor((w.z - R) / C); j <= floor((w.z + R) / C); j++) { const key = i * 4096 + j; let a = this.g.get(key); if (!a) this.g.set(key, a = []); a.push(o); } } }
};
const _c0 = V3(), _c1 = V3(), _cn = V3();
// 单个物体的距离与法线（世界空间）；远于 lim 返回 null
Col.one = function (o, p, lim) {
  if (o.w.distanceToSquared(p) > (o.R + lim) ** 2) return 9; const f = o.f, d = f.d, l = _c0.copy(p).sub(o.p).applyQuaternion(o.iq).multiplyScalar(1 / o.s), S = f.s; let x = (l.x - f.lo[0]) / S, y = (l.y - f.lo[1]) / S, z = (l.z - f.lo[2]) / S, ex = 0; const cx = clamp(x, 0, d[0] - 1.001), cy = clamp(y, 0, d[1] - 1.001), cz = clamp(z, 0, d[2] - 1.001); ex = hypot(x - cx, y - cy, z - cz) * S; x = cx; y = cy; z = cz; const i = x | 0, j = y | 0, k = z | 0, a = x - i, b = y - j, c = z - k, W = d[0], H = d[0] * d[1], n = k * H + j * W + i, v = f.v, k0 = v[n], k1 = v[n + 1], k2 = v[n + W], k3 = v[n + W + 1], k4 = v[n + H], k5 = v[n + H + 1], k6 = v[n + H + W], k7 = v[n + H + W + 1];
  const x0 = mix(k0, k1, a), x1 = mix(k2, k3, a), x2 = mix(k4, k5, a), x3 = mix(k6, k7, a), y0 = mix(x0, x1, b), y1 = mix(x2, x3, b), q = f.r / 127; const D = (mix(y0, y1, c) * q + ex) * o.s;
  _cn.set(mix(mix(k1 - k0, k3 - k2, b), mix(k5 - k4, k7 - k6, b), c), mix(x1 - x0, x3 - x2, c), y1 - y0); if (_cn.lengthSq() < 1e-6) _cn.copy(l).sub(_c1.set(f.lo[0] + d[0] * S * .5, f.lo[1] + d[1] * S * .5, f.lo[2] + d[2] * S * .5)); _cn.applyQuaternion(o.q).normalize(); return D;
};
Col.below = (x, z) => { const h = U.uHole.value; return hypot(x - h.x, z - h.y); };
// 到最近障碍的距离；n 写入法线
Col.dist = function (p, n, lim = 4) {
  let D = -.55 - p.y + (this.fly ? 99 : 0), hd = this.below(p.x, p.z), R = U.uHole.value.z; n && n.set(0, -1, 0); const put = (d, x, y, z) => { if (d < D) { D = d; n && n.set(x, y, z); } };
  if (p.y < -60 && hd < 112 && (p.y < -92 || hd < R + 4) && (p.y < -99 || hd < R + 3)) { // 竖井与洞窟内部
    if (p.y > -101) { const w = R - 1.5 - hd; put(w, -(p.x - U.uHole.value.x) / max(hd, .1), 0, -(p.z - U.uHole.value.y) / max(hd, .1)); }
    if (p.y < -97) { const [f, c] = Deep.floor(p.x, p.z), e = 2.5; if (p.y < -112) { const [a] = Deep.floor(p.x + e, p.z), [b] = Deep.floor(p.x, p.z + e); _c1.set(f - a, e, f - b).normalize(); put((p.y - f) * _c1.y, _c1.x, _c1.y, _c1.z); } if (!(hd < R + 3 && p.y > -118)) { const [, a] = Deep.floor(p.x + e, p.z), [, b] = Deep.floor(p.x, p.z + e); _c1.set(a - c, -e, b - c).normalize(); put((c - p.y) * abs(_c1.y), _c1.x, _c1.y, _c1.z); } put(103 - hd, -(p.x - U.uHole.value.x) / hd, 0, -(p.z - U.uHole.value.y) / hd); }
  } else if (hd < R - .5) { if (p.y < -24) { const w = R - 1.5 - hd; put(w, -(p.x - U.uHole.value.x) / max(hd, .1), 0, -(p.z - U.uHole.value.y) / max(hd, .1)); } }
  else { const h = T.H(p.x, p.z), N = T.N(p.x, p.z, _c1); put((p.y - h) * N.y, N.x, N.y, N.z); }
  const a = this.g.get(floor(p.x / this.C) * 4096 + floor(p.z / this.C)); if (a) for (const o of a) { if (o.off) continue; const d = this.one(o, p, lim); if (d < D) put(d, _cn.x, _cn.y, _cn.z); }
  for (const o of this.dyn) { if (o.on != null && !o.on) continue; const d = o.fn(p, _cn); if (d < D) put(d, _cn.x, _cn.y, _cn.z); }
  return D;
};
// 把半径 r 的球推出障碍，返回最大嵌入深度
Col.push = function (p, r, n) { let m = 0; for (let i = 0; i < 3; i++) { const d = this.dist(p, _w, r + 1) - r; if (d >= 0) break; m = max(m, -d); p.addScaledVector(_w, -d + .002); n && n.copy(_w); } return m; };
// 从 a 朝 b 探路，返回可到达的比例
Col.trace = function (a, b, r = .5) { const L = a.distanceTo(b); let t = 0; for (let i = 0; i < 14 && t < L; i++) { _u.copy(b).sub(a).multiplyScalar(t / L).add(a); const d = this.dist(_u, null, 4) - r; if (d < .06) return clamp((t - .2) / L); t += max(d, .25); } return min(1, t / L); };
