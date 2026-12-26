// ───────────────────────── 过场：逐镜头脚本，可跳过；进出时与跟随镜头平滑衔接 ─────────────────────────
// 镜头：{d 秒数, f(k,cam,dt,t), cut 直接切, fov, hold 等字幕说完再切}
const Cine = { on: false, L: [], i: 0, t: 0 };
Cine.play = function (shots, end, { bars = 1, keep = false, name = '' } = {}) { this.L = shots; this.i = 0; this.t = 0; this.end = end; this.on = true; this.name = name; this.keep = keep; this.fast = false; In.ping = false; In.down = false; UI.bars(bars); this.bl = null; const c = App.cam, a = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov }; this.from = a; this.b = 0; this.first = true; };
Cine.step = function (dt, cam) {
  const s = this.L[this.i]; if (this.fast) dt = max(dt, s.d / 24); this.t += dt; const k = clamp(this.t / s.d); cam.up.set(0, 1, 0); if (s.fov) cam.fov = min(86, s.fov * (cam.aspect < 1 ? 1.36 : 1)); s.f(k, cam, dt, this.t); if (s.fov) cam.updateProjectionMatrix();
  // 开头一秒从原机位滑过来；相距太远就直接切
  if (this.from && !this.i && !s.cut) { if (this.first) { this.first = false; this.b = this.from.p.distanceTo(cam.position) > 34 ? 1 : 0; if (this.b) UI.dip(); } this.b = min(1, this.b + dt / 1.1); if (this.b < 1) { const e = smooth(0, 1, this.b); cam.position.lerpVectors(this.from.p, _u.copy(cam.position), e); _q.copy(this.from.q).slerp(cam.quaternion, e); cam.quaternion.copy(_q); } }
  if (this.t >= s.d && !(s.hold && !this.fast && (UI.capOn || UI.q.length))) { this.i++; this.t = 0; this.from = null; if (this.i >= this.L.length) this.stop(); }
};
Cine.stop = function () { if (!this.on) return; this.on = false; if (this.fast) App.fade = 0; UI.bars(0); Tilt.zero(); Cam.hand(App.cam); const e = this.end; this.end = null; e && e(); };
// 跳过：画面先暗下来，剩下的镜头在暗处快进，各个镜头里要办的事一件也不会少；字幕、诗句和片尾字都收掉
Cine.skip = function () { if (this.on && !this.keep && !this.fast) { this.fast = true; App.fade = 1; UI.q.length = 0; UI.capT = min(UI.capT, .12); UI.verse(''); } };
// 过场结束后把镜头交还给跟随镜头
Cam.hand = function (cam) { this.h = { p: cam.position.clone(), q: cam.quaternion.clone(), t: 0, d: 1.5 }; };
Cam.blend = function (dt, cam) { const h = this.h; if (!h) return; h.t += dt / h.d; if (h.t >= 1 || h.p.distanceTo(cam.position) > 46) { if (h.t < .2) UI.dip(); this.h = null; return; } const e = smooth(0, 1, h.t); cam.position.lerpVectors(h.p, _u.copy(cam.position), e); _q.copy(h.q).slerp(cam.quaternion, e); cam.quaternion.copy(_q); };
