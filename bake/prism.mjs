// 冰檐的谜题：给三块冰棱找位置。node bake/prism.mjs
// 每块冰棱喊一声转 60 度，六个朝向里只能有一个照到下一站（甲→乙→丙→灯），别的朝向既不能擦到另一块冰棱，也不能擦到灯，不然会提前解开或看着像错的。
// 输出按余量从大到小排：余量（米），三块的角度，三块离灯的距离。选中的填进 src/36-places.js 的 A3
const D = Math.PI / 180, gap = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180), dir = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / D, len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]), out = [];
const at = (t, r) => [Math.cos(t * D) * r, Math.sin(t * D) * r], O = [0, 0], PRISM = 1.6, LAMP = 3.6; // 光束离冰棱、离灯多近就算碰到
// 从 p 出发的六个朝向（其中一个是 n），离 q 最近的那条差多少米
const miss = (n, p, q) => { let m = 99; for (let k = 0; k < 6; k++) { const e = gap(n + 60 * k, dir(p, q)); if (e < 90) m = Math.min(m, Math.sin(e * D) * len(p, q)); } return m; };
// 正确的光路从灯旁边经过时离灯多远
const off = (p, q) => Math.abs(p[0] * q[1] - p[1] * q[0]) / len(p, q);
for (let a = 8; a <= 40; a += 4) for (let b = 128; b <= 172; b += 4) for (let c = 236; c <= 292; c += 4) for (const ra of [11, 12, 13]) for (const rb of [11, 12, 13]) for (const rc of [11, 12]) {
  const A = at(a, ra), B = at(b, rb), C = at(c, rc), x = dir(A, B), y = dir(B, C), z = dir(C, O);
  const m = Math.min(miss(x, A, C) - PRISM, miss(x, A, O) - LAMP, miss(y, B, A) - PRISM, miss(y, B, O) - LAMP, miss(z, C, A) - PRISM, miss(z, C, B) - PRISM), g = Math.min(off(A, B), off(B, C)) - LAMP;
  out.push([Math.min(m, g * 1.5), a, b, c, ra, rb, rc]);
}
out.sort((p, q) => q[0] - p[0]); for (const [m, a, b, c, ra, rb, rc] of out.slice(0, 8)) console.log(`余量 ${m.toFixed(2)} 米　[[${a}, ${ra}], [${b}, ${rb}], [${c}, ${rc}]]`);
