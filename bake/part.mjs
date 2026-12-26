// 单独烘焙一个部件包：node bake/part.mjs flora|rocks|... [输出名]
import path from 'path'; import { Pack, ROOT } from './lib.mjs';
const k = process.argv[2], t = Date.now(), p = new Pack(); const M = await import('./' + k + '.mjs'); await M['bake' + k[0].toUpperCase() + k.slice(1)](p); p.save(path.join(ROOT, 'assets/parts', process.argv[3] || k)); console.log(k, 'done', Date.now() - t, 'ms', (p.n / 1024).toFixed(0) + 'KB');
