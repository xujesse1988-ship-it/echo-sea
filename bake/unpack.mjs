// 读回打包好的网格（Node 端），格式与 src/10-assets.js 的解码一致
import fs from 'fs';
export function open(file) {
  const man = JSON.parse(fs.readFileSync(file + '.json')), b = fs.readFileSync(file + '.bin'), u8 = new Uint8Array(b.buffer, b.byteOffset, b.length);
  const p16 = (o, n, s) => { const a = new Uint16Array(n * s); for (let c = 0; c < s; c++) { let q = 0; const lo = o + c * n * 2, hi = lo + n; for (let i = 0; i < n; i++) { const d = u8[lo + i] | u8[hi + i] << 8; q = q + (d & 1 ? -(d + 1 >> 1) : d >> 1) & 0xffff; a[i * s + c] = q; } } return a; };
  const p8 = (o, n, s) => { const a = new Uint8Array(n * s); for (let c = 0; c < s; c++) { let q = 0; for (let i = 0, k = o + c * n; i < n; i++) { q = q + u8[k + i] & 255; a[i * s + c] = q; } } return a; };
  return { man, u8, mesh(k) { const m = man.mesh[k], q = p16(m.o, m.n, 3), position = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let j = 0; j < 3; j++) position[i * 3 + j] = m.lo[j] + q[i * 3 + j] * m.sc[j]; let o = m.o + m.n * 6; const nn = p8(o, m.n, 3), cc = p8(o + m.n * 3, m.n, 4), ee = p8(o + m.n * 7, m.n, 2), r = { position, normal: new Float32Array(m.n * 3), color: new Float32Array(m.n * 3), ao: new Float32Array(m.n), w: new Float32Array(m.n), e: new Float32Array(m.n), index: Uint32Array.from(p16(m.o + m.n * 15, m.t, 1)) };
    for (let i = 0; i < m.n; i++) { for (let j = 0; j < 3; j++) { r.normal[i * 3 + j] = (nn[i * 3 + j] << 24 >> 24) / 127; r.color[i * 3 + j] = (cc[i * 4 + j] / 255) ** 2; } r.ao[i] = cc[i * 4 + 3] / 255; r.w[i] = ee[i * 2] / 255; r.e[i] = ee[i * 2 + 1] / 255; } return r; } };
}
