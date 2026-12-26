// ───────────────────────── 天色与浮出水面（找到岛鲸之后才有） ─────────────────────────
// Sky：白天 / 日落 / 夜晚 / 日出之间慢慢过渡。水上的颜色在 AIR_LOOK，水下由 uNight 调和
const Sky = { a: 'day', b: 'day', t: 1, d: 1, aur: 0, aurT: 0 };
Sky.snap = function (n) { this.a = this.b = n; this.t = 1; Air.look(n); };
Sky.go = function (n, secs = 12) { if (this.b == n) return; if (this.t < 1 && this.t < .5) this.b = this.a; this.a = this.b; this.b = n; this.t = 0; this.d = secs; };
Sky.update = function (dt) { if (this.t < 1) { this.t = min(1, this.t + dt / this.d); Air.look(this.a, this.b, smooth(0, 1, this.t)); if (this.sk < 1) U.uAirS.value.multiplyScalar(mix(1, this.sk, smooth(.2, .9, this.t))); } this.aur = damp(this.aur, this.aurT, .5, dt); U.uAur.value = this.aur * smooth(.7, 1, U.uNight.value + (this.aurF || 0)); };
Sky.dark = () => U.uNight.value > .6;

// Surf：在水面附近继续往上开，船就浮出来，镜头也跟着穿过水面；往下一压又潜回去
const Surf = { on: false, k: 0, t: 0, ok: false };
Surf.can = function () { return this.ok && App.state == 'play' && !Cine.on && !Tour.on; };
Surf.rise = function () { if (this.on) return; this.on = true; this.t = this.dn = 0; Col.fly = 1; P.vel.y *= .3; Snd.sfx('plop'); Air.ring(P.pos.x, P.pos.z, 1.2, .7); Air.spray.emit(P.pos.x, P.pos.z, 22, 1.7, 3.0, .7); this.onrise && this.onrise(); };
Surf.dive = function (soft) { if (!this.on) return; this.on = false; this.t = 0; Col.fly = 0; P.pos.y = min(P.pos.y, -1.0); if (!soft) { P.vel.y = -5.5; P.pit = min(P.pit, -.34); this.dn = 1; Col.fly = 1; } Snd.sfx('plop'); Air.ring(P.pos.x, P.pos.z, 1.2, .6); App.bub.emit(P.pos, 26, { spread: 1.5, size: .2, life: 4, vel: 1 }); };
Surf.off = function () { this.on = false; this.k = 0; this.t = this.dn = 0; Col.fly = 0; Air.line.x = 9; PU.uWob.value = 0; App.post.dropAir(); };
// 接在 P.step 后面：返回 true 表示正浮着，深度由海浪说了算
// 水面像一层天花板，把船压在 -2.3（见 Col.dist）：顶到那儿还继续往上，就让它浮出去；潜下去的时候，等过了这个深度再把天花板盖回来
Surf.step = function (dt, i) {
  if (!this.on) { if (this.dn > 0) { this.dn = P.pos.y < -2.4 ? 0 : this.dn - dt; Col.fly = this.dn > 0 ? 1 : 0; } const up = i.lift > .3 || i.climb > .3 || P.pit > .14 && P.thrust > .2; this.t = this.can() && up && P.pos.y > -2.7 && !(this.dn > 0) ? this.t + dt : 0; if (this.t > .22) this.rise(); else return false; }
  const dn = i.lift < -.3 || i.climb < -.52 && !i.soft; this.t = dn && !Cine.on ? this.t + dt : 0; if (this.t > .24) { this.dive(); return false; }
  const t = U.uT.value, y = waveY(P.pos.x, P.pos.z), f = .9, a = waveY(P.pos.x + sin(P.yaw) * f, P.pos.z + cos(P.yaw) * f) - waveY(P.pos.x - sin(P.yaw) * f, P.pos.z - cos(P.yaw) * f); P.vel.y = damp(P.vel.y, 0, 7, dt); P.pos.y = damp(P.pos.y, y * .9 - .60 + .10 * P.boostK, 6, dt); P.pit = damp(P.pit, a / f * .45 + P.thrust * (.035 + .075 * P.boostK) + sin(t * .8) * .015, 5, dt); this.wake(dt); return true;
};
// 船尾的浪花。夜里的浪会发蓝光（夜光藻）
Surf.wake = function (dt) { const v = P.sp; if (v < 1.5) return; this.w = (this.w || 0) + dt * (4 + v * 2.2 + P.boostK * 40); const s = sin(P.yaw), c = cos(P.yaw); while (this.w > 1) { this.w--; const k = R0() < .5 ? -1 : 1, b = -1.5 - R0() * 1.4; Air.spray.emit(P.pos.x + s * b + c * k * (.7 + R0() * .5), P.pos.z + c * b - s * k * (.7 + R0() * .5), 1, .25, 1.4 + v * .13 + P.boostK * 2, .55 + .5 * P.boostK); } if ((this.wr = (this.wr || 0) - dt * v) < 0) { this.wr = 9; Air.ring(P.pos.x - s * 2.2, P.pos.z - c * 2.2, .6, .35 + .25 * P.boostK); } };
// 镜头：k 从 0（水下）到 1（水上）。穿过水面时两边都画，水线从画面上扫过
Surf.cam = function (dt, e) { this.k = damp(this.k, this.on ? 1 : 0, this.on ? 2.6 : 4.2, dt); if (this.k < .002) this.k = 0; if (!this.k && !this.on) return; const w = waveY(e.x, e.z), up = max(e.y - .9, w + 1.9), dn = min(e.y, w - .75); e.y = mix(dn, up, smooth(0, 1, this.k)); };
Surf.line = function (cam) {
  if (Cine.on || Title.on || Finale.on) return; if (!this.k) { if (this.air) { this.air = 0; Air.line.x = 9; App.post.dropAir(); } return; } this.air = 1;
  const h = cam.position.y - waveY(cam.position.x, cam.position.z); Air.line.x = Title.lineAt(cam) - clamp(h / .42, -1.8, 1.8); Air.line.amp = .015; Air.line.tilt = sin(U.uT.value * .8) * .02;
};
