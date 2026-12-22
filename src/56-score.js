// ───────────────────────── 配乐：岛鲸之歌 ─────────────────────────
// D 大调，6/8 拍的船歌，一小节两秒。歌有五句，每句两小节；每找回一段回声，漫游时的旋律就多出一句。
// 这里只写“谱”，发声在 57-audio.js。音高用 MIDI 编号，时间单位是秒，旋律里的位置和时值以八分音符计
const Mus = { E8: 1 / 3 };
Mus.song = [
  [[0, 69, 2], [2, 74, 1], [3, 78, 3], [6, 76, 2], [8, 73, 1], [9, 76, 3]],
  [[0, 74, 2], [2, 76, 1], [3, 78, 2], [5, 81, 1], [6, 78, 2], [8, 76, 1], [9, 73, 3]],
  [[0, 71, 2], [2, 74, 1], [3, 78, 2], [5, 76, 1], [6, 74, 2], [8, 69, 4]],
  [[0, 67, 2], [2, 71, 1], [3, 74, 2], [5, 78, 1], [6, 76, 4], [10, 78, 1], [11, 79, 1]],
  [[0, 83, 2], [2, 81, 1], [3, 78, 2], [5, 76, 1], [6, 78, 2], [8, 76, 1], [9, 74, 3]]];
// 外婆的主题：漫游的第二段，十二小节
Mus.gran = [[[0, 66, 3], [3, 71, 3]], [[0, 73, 5], [5, 74, 1]], [[0, 74, 2], [2, 73, 1], [3, 71, 3]], [[0, 69, 6]], [[0, 69, 3], [3, 74, 3]], [[0, 76, 5], [5, 78, 1]], [[0, 76, 2], [2, 73, 1], [3, 69, 3]], [[0, 71, 6]], [[0, 67, 2], [2, 69, 1], [3, 71, 2], [5, 74, 1]], [[0, 76, 3], [3, 74, 3]], [[0, 74, 2], [2, 76, 1], [3, 69, 3]], [[0, 71, 3], [3, 73, 3]]];
// 和弦：b 低音，v 铺底，a 分解
Mus.ch = {
  D: { b: 38, v: [57, 62, 64, 66], a: [50, 57, 62, 64, 66, 69] }, Ac: { b: 37, v: [57, 61, 64, 69], a: [49, 57, 61, 64, 69, 73] }, Bm: { b: 35, v: [57, 62, 66, 69], a: [47, 54, 57, 62, 66, 69] }, Fa: { b: 45, v: [57, 61, 64, 66], a: [45, 52, 57, 61, 64, 66] }, G: { b: 43, v: [59, 62, 66, 71], a: [43, 50, 59, 62, 66, 71] }, Df: { b: 42, v: [57, 62, 66, 69], a: [42, 50, 57, 62, 66, 69] },
  Em: { b: 40, v: [59, 62, 66, 67], a: [40, 47, 55, 59, 62, 66] }, As: { b: 45, v: [57, 62, 64, 67], a: [45, 52, 57, 62, 64, 67] }, A7: { b: 45, v: [57, 61, 64, 67], a: [45, 52, 57, 61, 64, 67] }, Gl: { b: 43, v: [59, 61, 66, 71], a: [43, 50, 59, 61, 66, 71] }, Gm: { b: 38, v: [58, 62, 64, 67], a: [50, 55, 58, 62, 64, 67] }, B9: { b: 35, v: [57, 61, 62, 66], a: [47, 54, 57, 61, 62, 66] }, Ea: { b: 45, v: [59, 62, 66, 67], a: [45, 52, 59, 62, 66, 67] }, Fm: { b: 42, v: [57, 61, 64, 66], a: [42, 49, 57, 61, 64, 66] }, GD: { b: 38, v: [59, 62, 66, 67], a: [50, 55, 59, 62, 66, 67] },
};
Mus.form = { A: ['D', 'Ac', 'Bm', 'Fa', 'G', 'Df', 'Em', 'As', 'Gl', 'As D', 'D', 'Gm'], B: ['B9', 'B9', 'G', 'G', 'Df', 'Em', 'Fm', 'Gl', 'Em', 'Ea', 'As', 'A7'], R: ['D', 'GD', 'D', 'Gm'], X: ['B9', 'Gl', 'B9', 'Gm'] };
// 各海域的配器。mel 旋律乐器（轮流），arp 分解和弦，off 后半拍，hi 高处的点缀，den 疏密
Mus.reg = {
  title: { mel: ['pn', 'fl'], arp: 'hp', bass: 'st', pad: 'sp', hi: 'ce', den: 1 },
  coral: { mel: ['fl', 'cl'], arp: 'hp', bass: 'pz', off: 'pz', pad: 'sp', hi: 'ce', den: 1 },
  kelp: { mel: ['ob', 'cl'], arp: 'hp', bass: 'st', pad: 'sp', hi: 'fl', den: .8 },
  wreck: { mel: ['ac', 'cl'], arp: 'pn', bass: 'pz', off: 'ac', pad: 'sp', hi: 'ce', den: .8 },
  city: { mel: ['fl', 'ob'], arp: 'hp', bass: 'st', pad: 'ch', hi: 'bl', den: .8 },
  glow: { mel: ['ce', 'fl'], arp: 'ce', bass: 'st', pad: 'ch', hi: 'ce', den: .34, dark: 1 },
  open: { mel: ['pn', 'ob'], arp: 'pn', bass: 'st', pad: 'sp', hi: 'hp', den: .7 },
  abyss: { mel: ['hn', 'ce'], arp: 'pn', bass: 'st', pad: 'ch', hi: 'ce', den: .22, dark: 1 },
};
Mus.pat = [[0, 1, 2, 3, 4, 3], [0, 2, 3, 4, 3, 2], [0, 1, 3, 2, 4, 3], [0, 2, 1, 3, 4, 5], [0, 3, 2, 4, 3, 5]];
const _mr = rng(77);
// 一小节漫游音乐。s：{form,i,reg,known[5],n,mel}
Mus.bar = function (s, N) {
  const E = this.E8, r = _mr, R = this.reg[s.reg] || this.reg.open, cs = this.form[s.form][s.i % this.form[s.form].length].split(' ').map(k => this.ch[k]), half = cs.length > 1, d = R.den * (s.form == 'R' ? .55 : 1), lift = .86 + .05 * s.n, up = s.i % 2;
  const pat = r.pick(this.pat); for (let e = 0; e < 6; e++) { const c = cs[half && e > 2 ? 1 : 0], str = e % 3 == 0; if (r() > (str ? min(1, d * 1.25) : d)) continue; N(e * E + r() * .012, R.arp, c.a[pat[e]] + (R.dark || R.arp == 'ce' ? 12 : 0), E * (R.arp == 'pn' ? 2.6 : 2), (str ? .40 : .29) * lift * (.92 + r() * .16)); }
  for (let h = 0; h < cs.length; h++) { const c = cs[h], t = h * 3 * E, L = (half ? 3 : 6) * E; N(t, R.bass, c.b - (R.bass == 'st' && c.b > 40 ? 12 : 0), R.bass == 'pz' ? E * 2 : L * 1.02, R.bass == 'pz' ? .55 : .34 * lift); if (R.bass == 'pz' && !half && r() < .7) N(3 * E, 'pz', c.b + 7, E * 2, .40); c.v.forEach((n, j) => N(t + j * .02, R.pad, n, L * 1.08, (R.pad == 'ch' ? .30 : .34) * lift * (s.form == 'R' ? .9 : 1))); if (R.pad == 'ch' && !R.dark) c.v.slice(0, 3).forEach(n => N(t, 'sp', n - 12 < 50 ? n : n - 12, L * 1.05, .24)); }
  if (R.off && s.form != 'R') for (const e of [1, 2, 4, 5]) { const c = cs[half && e > 2 ? 1 : 0]; for (const n of c.v.slice(1, 3)) N(e * E, R.off, n + (R.off == 'pz' ? 0 : 0), E * .55, e % 3 == 1 ? .26 : .20); }
  // 旋律
  const mel = R.mel[s.mel % R.mel.length], low = { cl: -12, hn: -12, ac: 0, pn: 0, ce: 12 }[mel] || 0, sing = (L, off, oct = 0, v = .60, i = mel) => { for (const [p, n, l] of L) { const q = p - off; if (q >= 0 && q < 6) N(q * E, i, n + oct, l * E * (l > 2 ? .98 : .94), v * (p % 3 ? .92 : 1) * (n > 78 ? 1.06 : 1)); } };
  if (s.form == 'A' && s.i < 10) { const p = floor(s.i / 2), L = this.song[p]; if (s.known[p]) { sing(L, up * 6, low, R.dark ? .46 : .60); if (s.n >= 3) for (const [q, n, l] of L) { const u = q - up * 6; if (u < 0 || u > 5 || l < 2) continue; const c = cs[half && u > 2 ? 1 : 0]; let b = 0; for (const x of c.v) if (n - x >= 3 && n - x <= 10) b = x; if (b) N(u * E, s.reg == 'city' ? 'ch' : 'hn', b, l * E, .34); } } else if (!up) { N(0, 'ce', L[0][1] + 12, E * 5, .30); N(E * 2, 'ce', L[1][1] + 12, E * 4, .18); } }
  if (s.form == 'B' && !(R.dark && r() < .4)) sing(this.gran[s.i], 0, { cl: 0, hn: -12, ac: 0, ce: 12 }[mel] || 0, R.dark ? .42 : .54);
  if (s.form == 'R' && s.known[0] && s.i == 1 && r() < .5) sing(this.song[0], 0, 12, .20, 'ce');
  if (r() < (s.form == 'R' ? .45 : .24)) { const c = cs[cs.length - 1], e = floor(r() * 3) + 1, k = R.hi == 'bl' ? 12 : 24; for (let j = 0; j < (R.hi == 'bl' ? 1 : 3); j++) N((e + j) * E, R.hi, min(R.hi == 'fl' ? 93 : 98, c.v[(j + 1) % 4] + k), E * 3, .24); }
  return 6 * E;
};
// 追逐：每小节 0.92 秒，八小节一轮
Mus.chase = function (i, N, stun) {
  const B = .92, E = B / 6, k = i % 8, root = [38, 38, 39, 38, 43, 45, 34, 33][k], T_ = [[[0, 62, 3], [3, 65, 2], [5, 64, 1]], [[0, 62, 3], [3, 57, 3]], [[0, 63, 3], [3, 67, 2], [5, 65, 1]], [[0, 62, 6]], [[0, 70, 2], [2, 69, 1], [3, 67, 3]], [[0, 69, 2], [2, 65, 1], [3, 62, 3]], [[0, 65, 2], [2, 62, 1], [3, 58, 3]], [[0, 61, 3], [3, 64, 3]]][k], v = stun ? .55 : 1; const o = [0, 0, 7, 0, k % 2 ? 6 : 8, 7]; for (let e = 0; e < 6; e++) { N(e * E, 'ss', root + o[e], E * .9, (e % 3 ? .42 : .62) * v); if (!stun) N(e * E, 'pz', root + 12 + o[e], E, .34); }
  N(0, 'tm', root < 36 ? root + 12 : root, .6, .62 * v); if (k % 2) N(4.5 * E, 'tm', 45, .3, .42 * v); if (stun) { for (let e = 0; e < 6; e++) N(e * E, 'cl', 74 + (e % 2), E, .40); return B; } for (const [p, n, l] of T_) { N(p * E, 'hn', n, l * E * .96, .58); N(p * E, 'cl', n + 12, l * E * .9, .42); } if (k == 0 || k == 4) for (const n of [root, root + 7, root + 12]) N(0, 'tb', n, E * 2, .50); if (k == 7) for (let e = 0; e < 6; e++) N(e * E, 'fl', 73 + [0, 1, 4, 5, 7, 9][e], E, .42); return B;
};
// 常用小手势
Mus.gliss = (N, t, a, b, len, v = .34, i = 'hp') => { const S = [62, 64, 66, 69, 71], L = []; for (let o = -3; o < 4; o++) for (const n of S) { const m = n + o * 12; if (m >= min(a, b) && m <= max(a, b)) L.push(m); } L.sort((x, y) => a < b ? x - y : y - x); L.forEach((n, j) => N(t + len * j / L.length, i, n, .9, v * (.6 + .5 * j / L.length))); };
Mus.phrase = (N, t, p, E, i, oct = 0, v = .6) => { for (const [q, n, l] of Mus.song[p]) N(t + q * E, i, n + oct, l * E * .98, v * (q % 3 ? .93 : 1)); };
Mus.chord = (N, t, k, L, P_) => { const c = Mus.ch[k]; for (const [i, v, oct = 0, m = 4] of P_) { if (i == 'bass') { N(t, 'st', c.b > 40 ? c.b - 12 : c.b, L, v); N(t, 'hp', c.b, L, v * .8); } else c.v.slice(0, m).forEach((n, j) => N(t + j * .015, i, n + oct, L, v)); } };
Mus.run = (N, t, k, E, i, v = .34, oct = 0, len = 6) => { const c = Mus.ch[k], p = [0, 1, 2, 3, 4, 3]; for (let e = 0; e < len; e++) N(t + e * E, i, c.a[p[e % 6]] + oct, E * 2, v * (e % 3 ? .82 : 1)); };
// 过场短句
Mus.cue = {
  echo(N, i) { const E = 1 / 3, b = i * 2, F = Mus.form.A, lead = ['fl', 'ob', 'ac', 'ch', 'ce'][i], t = .45; Mus.gliss(N, 0, 62, 90, .5); Mus.phrase(N, t, i, E, lead, lead == 'ce' ? 12 : 0, .72); Mus.phrase(N, t, i, E, 'st', -12, .44); for (let k = 0; k < 2; k++) { const c = F[b + k].split(' ')[0]; Mus.chord(N, t + k * 2, c, 2.1, [['bass', .42], ['sp', .40], ['ch', .26]]); Mus.run(N, t + k * 2, c, E, 'hp', .38); } Mus.chord(N, t + 4, 'D', 3.2, [['bass', .45], ['sp', .42], ['hn', .30, 0, 3], ['ch', .30]]); [74, 78, 81, 86, 90].forEach((n, j) => N(t + 4 + j * .16, 'ce', n, 1.4, .40)); return 6.6; },
  free(N) { const E = .27; [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81].forEach((n, j) => N(j * .075, j % 2 ? 'cl' : 'fl', n, .12, .46)); const t = 1.0; Mus.phrase(N, t, 0, E, 'fl', 0, .74); Mus.phrase(N, t, 0, E, 'st', 0, .50); Mus.phrase(N, t + 12 * E, 4, E, 'fl', 0, .74); Mus.phrase(N, t + 12 * E, 4, E, 'st', -12, .52); ['D', 'Ac', 'Gl', 'As'].forEach((c, k) => { const q = t + k * 6 * E; Mus.chord(N, q, c, 6 * E, [['bass', .42], ['sp', .34]]); Mus.run(N, q, c, E, 'hp', .36); for (const e of [1, 2, 4, 5]) for (const n of Mus.ch[c].v.slice(1, 3)) N(q + e * E, 'pz', n, .2, .30); }); Mus.chord(N, t + 24 * E, 'D', 2.6, [['bass', .42], ['sp', .40], ['pz', .4]]); Mus.gliss(N, t + 24 * E, 69, 93, .7, .30); return 9; },
  reveal(N) { Mus.gliss(N, 0, 57, 88, .9, .32); Mus.chord(N, .5, 'Gl', 2.6, [['bass', .36], ['sp', .40], ['ch', .30]]); Mus.chord(N, 3.0, 'Df', 3.0, [['bass', .38], ['sp', .42], ['hn', .28, 0, 3]]); [78, 83, 85, 90].forEach((n, j) => N(1.0 + j * .33, 'ce', n, 1.4, .34)); [81, 86, 90].forEach((n, j) => N(3.2 + j * .2, 'ce', n, 1.4, .36)); return 5.6; },
  open(N) { [69, 74, 71, 67, 83].forEach((n, j) => { N(.15 + j * 1.05, 'bl', n, 2.4, .52); N(.15 + j * 1.05, 'ce', n + 12 > 96 ? n : n + 12, 1.6, .34); N(.15 + j * 1.05, 'hp', n - 12, 1.6, .40); }); for (const n of [38, 45]) N(0, 'st', n, 5.4, .34); Mus.chord(N, 1.2, 'GD', 2.2, [['sp', .28]]); Mus.chord(N, 3.4, 'Gl', 2.0, [['sp', .34], ['ch', .24]]); for (let j = 0; j < 9; j++) N(4.4 + j * .1, 'tm', 45, .2, .16 + j * .05); const t = 5.35; N(t, 'tm', 38, 1.2, .72); Mus.chord(N, t, 'D', 4.6, [['bass', .56], ['st', .46, 0], ['st', .36, 12], ['ch', .44], ['hn', .46, -12 + 12, 3]]); for (const n of [38, 45, 50]) N(t, 'tb', n, 3.8, .44); Mus.phrase(N, t + .5, 0, .30, 'hn', -12, .5); return 10; },
  city(N) { const E = .38, t = .3; Mus.gliss(N, 0, 50, 86, .7, .32); Mus.phrase(N, t, 3, E, 'ch', 0, .56); Mus.phrase(N, t, 3, E, 'st', 0, .54); Mus.phrase(N, t, 3, E, 'hn', -12, .46);['Em', 'As', 'Gl', 'D'].forEach((c, k) => { const q = t + k * 6 * E; Mus.chord(N, q, c, k > 2 ? 4.4 : 6.2 * E, [['bass', .48], ['sp', .42], ['ch', .34]]); Mus.run(N, q, c, E, 'hp', .40); Mus.run(N, q, c, E / 2, 'ce', .22, 12, 12); }); [81, 78, 83, 81, 86].forEach((n, j) => N(t + 12 * E + j * 3 * E * (j > 3 ? 1.33 : 1), 'fl', n, 3 * E, .56)); N(t + 18 * E, 'bl', 74, 3, .5); N(t + 18 * E, 'cy', 60, 2.4, .30); N(t + 18 * E, 'tm', 38, 1, .5); return 13; },
  chase(N) { for (let j = 0; j < 7; j++) N(j * .19, 'ss', 38 + j, .3, .22 + j * .05); const t = 1.36; for (const n of [38, 39, 45]) N(t, 'tb', n, 1.1, .70); for (const n of [50, 51, 57, 62]) N(t, 'st', n, 1.3, .56); N(t, 'tm', 38, .8, .85); N(t, 'cy', 60, 1.2, .34); for (let j = 0; j < 8; j++) N(2.6 + j * .125, 'ss', 45 + (j % 2), .1, .3 + j * .05); return 3.55; },
  calm(N) { [74, 73, 72, 71, 70, 69, 68, 67].forEach((n, j) => N(j * .13, 'pz', n - 12, .2, .5 - j * .03)); N(1.15, 'cl', 55, .8, .5); N(1.15, 'pz', 43, .4, .5); const t = 2.35; Mus.chord(N, t, 'G', 2.0, [['sp', .30], ['bass', .3]]); Mus.chord(N, t + 2.0, 'D', 2.8, [['sp', .34], ['bass', .32]]); [83, 90, 86, 81, 78, 86].forEach((n, j) => N(t + j * .33, 'ce', n, 1.2, .36)); Mus.phrase(N, t + 2.1, 4, .2, 'cl', -12, .42); return 7; },
  abyss(N) { for (const n of [26, 38, 45]) N(0, 'st', n < 33 ? n + 12 : n, 8, .36); N(0, 'tm', 38, 2, .40); Mus.chord(N, 1.5, 'D', 6, [['ch', .30]]); Mus.phrase(N, 3.0, 0, .55, 'hn', -12, .36); return 10.5; },
  title(N) { Mus.gliss(N, 0, 62, 86, .7, .26); return .6; },
};
// 结局：总长 116.5 秒，与 65-finale.js 的八个镜头对齐
Mus.finale = function () {
  const L = [], N = (t, i, n, l, v) => L.push([t, i, n, l, v]), F = this.form.A, E = 1 / 3, cr = (a, b, k) => mix(a, b, k);
  // 一 0–21 五段回声一句句唱起来，配器逐句加厚
  ['fl', 'ob', 'ac', 'ch', 'fl'].forEach((i, p) => { this.phrase(N, p * 4, p, E, i, 0, .64); if (p == 4) this.phrase(N, 16, 4, E, 'ce', 12, .40); if (p > 1) this.phrase(N, p * 4, p, E, 'st', -12, .40); for (let k = 0; k < 2; k++) { const t = p * 4 + k * 2, cs = F[p * 2 + k].split(' '); cs.forEach((c, h) => { const l = 2 / cs.length, q = t + h; this.chord(N, q, c, l * 1.06, [['sp', .24 + p * .04], ...(p > 0 ? [['bass', .26 + p * .05]] : []), ...(p > 2 ? [['ch', .20 + p * .03]] : []), ...(p > 3 ? [['hn', .30, 0, 3]] : [])]); this.run(N, q, c, E, 'hp', .28 + p * .03, 0, cs.length > 1 ? 3 : 6); }); } });
  this.chord(N, 20, 'D', 2.2, [['sp', .36], ['bass', .36], ['ch', .24]]);
  // 二 21–30 睁眼：离开 D 大调，像屏住呼吸
  for (const n of [46, 53, 58, 62, 65, 69]) N(21.6, n > 56 ? 'sp' : 'st', n, 4.2, .28); for (const n of [58, 62, 69, 76]) N(21.9, 'ch', n, 3.8, .20); [82, 86, 89, 93].forEach((n, j) => N(22.5 + j * .3, 'ce', n, 1.6, .28)); for (const n of [48, 55, 60, 64, 67, 74]) N(25.6, n > 58 ? 'sp' : 'st', n, 4.4, .34); for (const n of [60, 64, 74, 79]) N(25.8, 'ch', n, 4.0, .26); [84, 88, 91, 86].forEach((n, j) => N(26.0 + j * .3, 'ce', n, 1.6, .30)); for (let j = 0; j < 12; j++) N(28.9 + j * .1, 'tm', 38, .2, .10 + j * .04);
  // 三 30–41 她回应：铜管低八度、放慢地唱第一句，噗噜再接一次
  N(30.1, 'tm', 38, 2, .85); this.chord(N, 30.1, 'D', 3.2, [['bass', .60], ['st', .44], ['ch', .40]]); this.phrase(N, 30.3, 0, .5, 'hn', -12, .74); this.phrase(N, 30.3, 0, .5, 'tb', -24, .52); this.chord(N, 33.3, 'Ac', 3.2, [['bass', .56], ['st', .42], ['ch', .38]]); this.chord(N, 36.4, 'Bm', 2.4, [['bass', .42], ['sp', .40], ['ch', .26]]); this.phrase(N, 36.8, 0, .32, 'fl', 0, .56); this.chord(N, 38.8, 'G', 2.3, [['bass', .42], ['sp', .42]]); this.gliss(N, 40.0, 50, 88, 1.0, .30);
  // 四 41–51 起身：弦乐的波浪一层层往上
  ['Bm', 'G', 'Em', 'Fm', 'As'].forEach((c, k) => { const t = 41 + k * 2, v = .34 + k * .07; this.chord(N, t, c, 2.1, [['bass', v + .08], ['sp', v]]); for (let e = 0; e < 12; e++) N(t + e / 6, 'ss', this.ch[c].a[[1, 2, 3, 4, 3, 2][e % 6]], .17, (e % 3 ? .30 : .44) + k * .05); N(t, 'hn', [62, 64, 66, 69, 71][k], 1.95, .44 + k * .06); N(t, 'tm', 38 + (k % 2 ? 7 : 0), 1, .40 + k * .06); });
  // 五 51–63 穿过竖井：A 持续音，越升越高
  ['As', 'G', 'Em', 'Fa', 'G', 'As'].forEach((c, k) => { const t = 51 + k * 2, v = .42 + k * .05; for (const n of [33 + 12, 45, 57]) N(t, 'st', n, 2.05, v); this.chord(N, t, c, 2.1, [['ch', .26 + k * .05], ['sp', v]]); N(t, 'st', [78, 79, 81, 83, 85, 88][k], 2.0, .46 + k * .05); for (let e = 0; e < 12; e++) N(t + e / 6, 'hp', this.ch[c].a[e % 6] + (e > 5 ? 12 : 0), .6, .26 + k * .02); N(t, 'hn', [57, 59, 61, 62, 64, 67][k], 1.95, .5 + k * .04); }); for (let j = 0; j < 30; j++) N(60 + j * .1, 'tm', 45, .2, .10 + j * .02); N(60.6, 'cr', 60, 2.3, .55);
  // 六 63–74 城的上空：主题全奏前三句
  { const B = 11 / 6, e = B / 6; for (let p = 0; p < 3; p++) { const t = 63 + p * 2 * B; this.phrase(N, t, p, e, 'st', 0, .74); this.phrase(N, t, p, e, 'st', -12, .56); this.phrase(N, t, p, e, 'hn', -12, .62); this.phrase(N, t, p, e, 'fl', 0, .50); for (let k = 0; k < 2; k++) { const c = F[p * 2 + k]; this.chord(N, t + k * B, c, B * 1.05, [['bass', .58], ['ch', .40], ['sp', .34]]); this.run(N, t + k * B, c, e, 'hp', .44); this.run(N, t + k * B, c, e, 'pz', .28); } N(t, 'tm', 38, 1, .6); } N(63, 'cy', 60, 2.6, .42); N(63, 'bl', 74, 3, .42); }
  // 七 74–86.5 破水：第五句的最高音落在她冲出水面的那一刻
  for (const n of [45, 57, 62, 64, 67]) N(74, 'st', n, 2.2, .46); for (let j = 0; j < 22; j++) N(74 + j * .1, 'tm', 45, .2, .14 + j * .03); N(74.1, 'cr', 60, 2.1, .7); this.gliss(N, 75.1, 45, 93, 1.05, .42);
  { const t = 76.2, e = 2.05 / 6; N(t, 'cy', 60, 3.2, .62); N(t, 'tm', 43, 1.2, .95); for (const [i, o, v] of [['st', 0, .86], ['st', -12, .72], ['hn', -12, .84], ['fl', 0, .62], ['tb', -24, .56], ['ch', -12, .56]]) this.phrase(N, t, 4, e, i, o, v); this.chord(N, t, 'Gl', 2.1, [['bass', .74], ['ch', .52], ['st', .48]]); this.chord(N, t + 2.05, 'As', 1.05, [['bass', .70], ['ch', .50], ['st', .48]]); this.chord(N, t + 3.07, 'D', 1.1, [['bass', .70], ['ch', .50], ['st', .48]]); this.run(N, t, 'Gl', e / 2, 'hp', .5, 12, 12); N(80.3, 'cy', 60, 3.6, .55); N(80.3, 'tm', 38, 1.6, .95); N(80.3, 'bl', 74, 4, .5); this.chord(N, 80.3, 'D', 3.4, [['bass', .62], ['st', .52], ['ch', .46], ['hn', .46, 0, 3]]); this.gliss(N, 82.4, 93, 57, 2.6, .28); this.chord(N, 83.4, 'GD', 3.2, [['sp', .28], ['bass', .26]]); }
  // 八 86.5–116.5 日出：钢琴领，整首歌从头唱完
  { const B = 2.5, e = B / 6; F.forEach((q, k) => { const t = 86.5 + k * B, cs = q.split(' '), v = .26 + .10 * smooth(2, 8, k) - .10 * smooth(9, 11, k); cs.forEach((c, h) => { const l = B / cs.length; this.chord(N, t + h * l, c, l * 1.08, [['sp', v], ['bass', v]]); this.run(N, t + h * l, c, e, k % 2 ? 'hp' : 'pn', .30, 0, cs.length > 1 ? 3 : 6); if (k > 5 && k < 10) this.chord(N, t + h * l, c, l, [['ch', .24]]); }); }); [['pn', 0, .62], ['fl', 0, .56], ['cl', -12, .60], ['st', 0, .56], ['fl', 0, .62]].forEach(([i, o, v], p) => this.phrase(N, 86.5 + p * 2 * B, p, e, i, o, v)); this.phrase(N, 86.5 + 8 * B, 4, e, 'st', -12, .46); this.phrase(N, 86.5 + 8 * B, 4, e, 'ce', 12, .30); [74, 78, 81, 86, 90, 93].forEach((n, j) => N(86.5 + 11 * B + .3 + j * .22, 'ce', n, 2, .30)); this.chord(N, 116.4, 'D', 4, [['sp', .28], ['bass', .28], ['pn', .34]]); }
  return L.sort((a, b) => a[0] - b[0]);
};
