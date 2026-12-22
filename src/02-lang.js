// ───────────────────────── 语言：默认英文，可切换中文 ─────────────────────────
// 代码里的文案一律写中文，它同时是查英文用的键（59-en.js）。只在显示的那一刻翻译，所以切换立即生效
const LANG = { cur: QS.get('lang') || store.get('set', {}).lang, nodes: [] }; if (LANG.cur != 'zh') LANG.cur = 'en';
// tr('金币 {0} / 3', n)：{0} 是参数；英文要随数量变化时，表里可以写成函数
const tr = (s, ...a) => { const e = LANG.cur == 'en' ? EN[s] : null; return (e == null ? s : typeof e == 'function' ? e(...a) : e).replace(/\{(\d)\}/g, (m, i) => a[i]); };
LANG.the = s => LANG.cur == 'en' && !/Bay$/.test(tr(s)) ? 'the ' + tr(s) : tr(s); // 句子里的地名：英文多数要带冠词
LANG.at = s => LANG.cur == 'en' && EN_AT[s] || s;                                    // 图鉴里的“在哪儿”
// 页面骨架里的文字和无障碍标签：先记下原文，之后每次按当前语言填回去
LANG.scan = function () {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), han = /[\u4e00-\u9fff]/; for (let n; n = w.nextNode();) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.tagName) && han.test(n.data)) this.nodes.push([n, n.data.trim()]);
  document.querySelectorAll('[aria-label]').forEach(e => this.nodes.push([e, e.getAttribute('aria-label')]));
};
LANG.apply = function () { document.documentElement.lang = this.cur == 'zh' ? 'zh-CN' : 'en'; document.title = tr('回声之海'); for (const [n, s] of this.nodes) if (n.nodeType == 3) n.data = tr(s); else n.setAttribute('aria-label', tr(s)); };
