// 合成单文件：node build.mjs [输出路径]。源码原样嵌入（不压缩），three.js 为精简版
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { check } from './bake/lang.mjs';
const D = path.dirname(fileURLToPath(import.meta.url)), R = p => fs.readFileSync(path.join(D, p), 'utf8'), esc = s => s.replace(/<\/script/gi, '<\\/script');
let h = R('src/index.tpl.html'); const put = (k, v) => { if (!h.includes(k)) throw new Error('模板里找不到 ' + k); h = h.split(k).join(v); };
put('/*CSS*/', R('src/style.css')); put('/*FONT*/', fs.existsSync(D + '/assets/font.css') ? R('assets/font.css') : '');
const src = fs.readdirSync(D + '/src').filter(f => /^\d\d-.*\.js$/.test(f)).sort();
// 着色器一律经 05-shader.js 里的 SM 创建，否则手机上可能闪黑方块（原因见那里的注释）
for (const f of src) if (f != '05-shader.js' && /new THREE\.\w*ShaderMaterial/.test(R('src/' + f))) throw new Error(`src/${f} 直接创建了 ShaderMaterial，请改用 SM`);
// 用 IIFE 包住源码而非裸块 { ... }：Safari / iOS < 17.4 会把全局裸块里的 function 声明提升到全局作用域，访问不到块内的 const
put('<!--SRC-->', `<script>\n(() => {\n${src.map(f => esc(R('src/' + f))).join('\n')}\n})();\n</script>`);
put('<!--THREE-->', `<script>/* three.js r170 | MIT License | Copyright 2010-2024 Three.js Authors */\n${esc(R('vendor/three.iife.js'))}</script>`);
put('<!--PACK-->', `<script type="application/json" id="pho-old">${fs.existsSync(D + '/assets/photos.json') ? R('assets/photos.json') : '{}'}</script>\n<script type="application/json" id="pack-man">${R('assets/pack.json').replace(/</g, '\\u003c')}</script>\n<script type="text/plain" id="pack">${fs.readFileSync(D + '/assets/pack.bin').toString('base64')}</script>`);
const out = process.argv[2] || path.join(D, 'index.html'); fs.writeFileSync(out, h); const lang = check(); if (lang.bad.length) console.warn(`翻译有 ${lang.bad.length} 处要补：\n${lang.bad.join('\n')}`); console.log(path.relative(process.cwd(), out), (Buffer.byteLength(h) / 1048576).toFixed(2) + 'MB', src.length, '个源文件');
