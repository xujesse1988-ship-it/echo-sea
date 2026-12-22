// 第三级细节：给数量最多的植物与岩石再做一份极简模型（约 32 米以外使用）。node bake/lod2.mjs
import path from 'path'; import { Pack, ROOT, simplify, tris, log } from './lib.mjs'; import { open } from './unpack.mjs';
const T = { flora: 84, glow: 100, rocks: 110, props: 420 }, SHEET = new Set(['tableA', 'tableB', 'leather', 'lettuce', 'barrel', 'anem', 'fanA', 'fanB', 'tubes', 'stagA', 'stagB', 'brain', 'shroom', 'finger', 'carnation', 'urchin']), O = { tableA: 110, tableB: 110, leather: 100, lettuce: 96, anem: 120, fanA: 90, fanB: 90, crinoid: 56, bell: 150, willow: 300, riftia: 90, archA: 190, archB: 190, cliff: 150, basalt: 260, stal: 90, rockA: 44, rockB: 44, rockC: 44 }, p = new Pack(); let n = 0;
for (const part of ['flora', 'glow', 'rocks', 'props']) {
  const F = open(path.join(ROOT, 'assets/parts', part)), M = F.man.mesh; for (const k in M) {
    if (part == 'props') { if (k != 'mono0') continue; const m = simplify(F.mesh(k), 420, .1); p.mesh('mono1', m); continue; }
    if (!k.endsWith('1')) continue; const b = k.slice(0, -1), t = O[b] || T[part], s = F.mesh(k); if (tris(s) < t * 1.5) continue; let m = part == 'rocks' || SHEET.has(b) ? simplify(s, t, .5, { cw: .02, nw: .05 }) : simplify(s, t, .6, { sloppy: true }); if (tris(m) < t * .35) m = simplify(s, t, .5, { cw: .02, nw: .02 }); if (tris(m) > tris(s) * .75) { console.log('  跳过', b, tris(s), '→', tris(m)); continue; } p.mesh(b + '2', m); n++; process.stdout.write(b + ' ' + tris(s) + '→' + tris(m) + '  ');
  } }
p.save(path.join(ROOT, 'assets/parts/lod2')); console.log('\n', n, (p.n / 1024).toFixed(0) + 'KB');
