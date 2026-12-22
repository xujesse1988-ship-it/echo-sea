// ───────────────────────── 资源包解码 ─────────────────────────
// 页面里嵌着一段 base64（deflate 压缩），里面是网格、地形、贴图和乐器采样
const A = { man: null, u8: null, geo: {}, tex: {} };
A.p16 = (o, n, s) => { const u = A.u8, a = new Uint16Array(n * s); for (let c = 0; c < s; c++) { let q = 0; const lo = o + c * n * 2, hi = lo + n; for (let i = 0; i < n; i++) { const d = u[lo + i] | u[hi + i] << 8; q = q + (d & 1 ? -(d + 1 >> 1) : d >> 1) & 0xffff; a[i * s + c] = q; } } return a; };
A.p8 = (o, n, s, S = s) => { const u = A.u8, a = new Uint8Array(n * S); for (let c = 0; c < s; c++) { let q = 0; for (let i = 0, k = o + c * n; i < n; i++) { q = q + u[k + i] & 255; a[i * S + c] = q; } } return a; };
A.bin = k => { const b = A.man.bin[k]; if (!b) throw new Error('缺少资源 ' + k); return b; };
A.raw = k => { const b = A.bin(k); return A.u8.subarray(b.o, b.o + b.l); };
A.load = async (onp) => {
  A.man = JSON.parse($('#pack-man').textContent); const s = $('#pack').textContent.trim(), n = s.length, raw = new Uint8Array(floor(n / 4) * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0)), step = 1 << 20;
  for (let i = 0, o = 0; i < n; i += step) { const b = atob(s.slice(i, i + step)); for (let j = 0; j < b.length; j++) raw[o++] = b.charCodeAt(j); onp && onp(i / n * .5); await new Promise(r => setTimeout(r)); }
  const out = new Uint8Array(A.man.size); let o = 0; const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; out.set(value, o); o += value.length; onp && onp(.5 + .5 * o / out.length); }
  A.u8 = out; $('#pack').remove();
};
// 网格 → BufferGeometry。属性：position / normal / aC(颜色开方编码+AO) / aX(w,e)
A.mesh = k => {
  if (A.geo[k]) return A.geo[k]; const m = A.man.mesh[k]; if (!m) throw new Error('缺少网格 ' + k); const n = m.n, q = A.p16(m.o, n, 3), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = m.lo[0] + q[i * 3] * m.sc[0]; p[i * 3 + 1] = m.lo[1] + q[i * 3 + 1] * m.sc[1]; p[i * 3 + 2] = m.lo[2] + q[i * 3 + 2] * m.sc[2]; }
  let o = m.o + n * 6; const nr = new Int8Array(A.p8(o, n, 3, 4).buffer); o += n * 3; const c = A.p8(o, n, 4); o += n * 4; const e = A.p8(o, n, 2, 4); o += n * 2; const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aX', new THREE.BufferAttribute(e, 4, true)); g.setIndex(new THREE.BufferAttribute(A.p16(o, m.t, 1), 1));
  const lo = V3(...m.lo), hi = V3(m.lo[0] + 65535 * m.sc[0], m.lo[1] + 65535 * m.sc[1], m.lo[2] + 65535 * m.sc[2]); g.boundingBox = new THREE.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return A.geo[k] = g;
};
// 图片贴图（WebP）
A.image = async (k, { rep = true, mip = true } = {}) => { const b = A.bin(k), url = URL.createObjectURL(new Blob([A.raw(k)], { type: b.mime || 'image/webp' })), im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; URL.revokeObjectURL(url); return A.tex[k] = t; };
