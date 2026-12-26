// 核对翻译：src/ 里每一条会显示的中文都要有英文，英文表（59-en.js）里也不该有用不到的键。构建时自动运行
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), han = /[\u4e00-\u9fff？]/;
// 玩家看不到的（控制台信息、参数），以及语言自己的名字
const SKIP = new Set(['缺少资源 ', '缺少网格 ', '采样解码失败', '没有声音设备', '音效', '预编译', '零一两三四', '零一两三四五六七', '键', '中文']);
// 从代码里取出所有字符串；模板字符串里的 ${} 会继续往里找，直接写在模板里的中文单独记下
function strings(s, out) {
  let i = 0, last = ''; const n = s.length, line = p => s.slice(0, p).split('\n').length;
  while (i < n) {
    const c = s[i]; if (/\s/.test(c)) { if (c == '\n') last = '\n'; i++; continue; }
    if (c == '/' && s[i + 1] == '/') { i = s.indexOf('\n', i); if (i < 0) break; continue; }
    if (c == '/' && s[i + 1] == '*') { i = s.indexOf('*/', i) + 2; continue; }
    if (c == '\'' || c == '"') { let j = i + 1; while (s[j] != c) j += s[j] == '\\' ? 2 : 1; out.lit.push([new Function('return ' + s.slice(i, j + 1))(), line(i)]); i = j + 1; last = c; continue; }
    if (c == '`') { let j = i + 1, txt = ''; while (s[j] != '`') { if (s[j] == '\\') { txt += s[j + 1]; j += 2; } else if (s[j] == '$' && s[j + 1] == '{') { const k = close(s, j + 2), sub = { lit: [], raw: [] }; strings(s.slice(j + 2, k), sub); for (const t of ['lit', 'raw']) for (const [v, l] of sub[t]) out[t].push([v, l + line(j) - 1]); j = k + 1; } else txt += s[j++]; } if (han.test(txt.replace(/>中文</g, '')) && !/vec[234]\b/.test(txt)) out.raw.push([txt, line(i)]); i = j + 1; last = c; continue; }
    if (c == '/' && (!last || '(,=:[!&|?{};+\n'.includes(last))) { let j = i + 1, b = 0; while (s[j] != '/' || b) { if (s[j] == '\\') j++; else if (s[j] == '[') b = 1; else if (s[j] == ']') b = 0; j++; } i = j + 1; last = '/'; continue; }
    last = c; i++;
  }
  return out;
}
// 找到与 ${ 配对的 }
function close(s, i) { for (let d = 1; ; i++) { const c = s[i]; if (c == '\'' || c == '"') { i++; while (s[i] != c) i += s[i] == '\\' ? 2 : 1; } else if (c == '`') { i++; while (s[i] != '`') if (s[i] == '\\') i += 2; else if (s[i] == '$' && s[i + 1] == '{') i = close(s, i + 2) + 1; else i++; } else if (c == '{') d++; else if (c == '}' && !--d) return i; } }
export function check() {
  const { EN, EN_AT } = new Function(fs.readFileSync(D + '/src/59-en.js', 'utf8') + ';return{EN,EN_AT}')(), used = new Set(), bad = [];
  const see = (v, at) => { used.add(v); if (han.test(v) && !SKIP.has(v) && EN[v] == null && EN_AT[v] == null) bad.push(`缺英文  ${at}  ${JSON.stringify(v)}`); };
  for (const f of fs.readdirSync(D + '/src').filter(f => /^\d\d-.*\.js$/.test(f) && f != '59-en.js')) { const o = strings(fs.readFileSync(`${D}/src/${f}`, 'utf8'), { lit: [], raw: [] }); for (const [v, l] of o.lit) see(v, `${f}:${l}`); for (const [v, l] of o.raw) bad.push(`模板里直接写了中文  ${f}:${l}  ${JSON.stringify(v.slice(0, 60))}`); }
  // tr 是全局的翻译函数，局部变量再叫这个名字，走到那一行就会崩
  for (const f of fs.readdirSync(D + '/src').filter(f => /\.js$/.test(f) && f != '02-lang.js')) fs.readFileSync(`${D}/src/${f}`, 'utf8').split('\n').forEach((l, i) => { if (/\b(const|let|var)\s+tr\b|\btr\s*=>|[(,]\s*tr\s*[,)][^()]*=>|(^|[^.\w])tr\s*=[^=>]/.test(l)) bad.push(`和翻译函数 tr 重名  ${f}:${i + 1}`); });
  const h = fs.readFileSync(D + '/src/index.tpl.html', 'utf8').replace(/<head>[^]*?<\/head>|<script>[^]*?<\/script>|<!--[^]*?-->/g, ''); for (const m of h.matchAll(/>([^<]*[\u4e00-\u9fff][^<]*)<|aria-label="([^"]*)"/g)) see((m[1] || m[2]).trim(), 'index.tpl.html');
  for (const k of [...Object.keys(EN), ...Object.keys(EN_AT)]) if (!used.has(k)) bad.push(`用不到的英文  ${JSON.stringify(k)}`);
  // 英文里不该混进中文，也不该漏掉参数
  for (const [k, v] of Object.entries(EN)) if (typeof v == 'string') { if (han.test(v)) bad.push(`英文里有中文  ${JSON.stringify(v)}`); const p = s => (s.match(/\{\d\}/g) || []).sort().join(); if (p(k) != p(v)) bad.push(`参数对不上  ${JSON.stringify(k)}`); }
  return { bad, n: Object.keys(EN).length };
}
if (process.argv[1] == fileURLToPath(import.meta.url)) { const r = check(); console.log(r.bad.join('\n') || `${r.n} 条文案，中英文齐全`); process.exit(r.bad.length ? 1 : 0); }
