// ───────────────────────── 统计：同域原生漏斗上报（仅线上域名生效，离线/测试模式静默） ─────────────────────────
const Stat = {
  log: [],
  ev(name, data) {
    if (QS.has('dev') || QS.has('still')) return;
    if (this.log.length < 64) this.log.push([name, data]);
    try { if (window.__stat) window.__stat(name, data); } catch (e) { /* 统计失败不影响游玩 */ }
  }
};
