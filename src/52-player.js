// ───────────────────────── 输入与驾驶 ─────────────────────────
const In = { keys: {}, ptr: V2(), down: false, go: false, cruise: false, ping: false, boost: false, wheel: 0, zoom: 1, on: false, pad: null };
In.bind = function (cv) {
  const set = e => { const r = cv.getBoundingClientRect(); this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)); };
  addEventListener('keydown', e => { if (e.isComposing) return; const k = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k) && this.on && !/INPUT|SELECT/.test(e.target.tagName) && !(k == 'Space' && e.target.tagName == 'BUTTON')) e.preventDefault(); if (e.repeat) return; this.keys[k] = 1; this.onkey && this.onkey(k, e); if (k == 'Space' && this.on && e.target.tagName != 'BUTTON') this.ping = true; if (this.on) this.used = 1; });
  addEventListener('keyup', e => { delete this.keys[e.code]; }); addEventListener('blur', () => { this.keys = {}; this.halt(); });
  cv.addEventListener('pointerdown', e => { if (e.button > 0) { if (e.button == 2) this.ping = true; return; } this.down = true; this.id = e.pointerId; set(e); this.t0 = performance.now(); this.p0 = this.ptr.clone(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 指针可能已经松开 */ } this.ontap0 && this.ontap0(e); });
  cv.addEventListener('pointermove', e => { if (this.down && e.pointerId != this.id) return; set(e); }); const up = e => { if (e.pointerId != this.id) return; this.down = false; if (performance.now() - this.t0 < 220 && this.p0.distanceTo(this.ptr) < .03) this.ontap && this.ontap(e); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { this.zoom = clamp(this.zoom * exp(e.deltaY * .0011), .55, 1.9); e.preventDefault(); }, { passive: false });
};
// 松开一切按键（切到别的窗口、打开日志时）
In.halt = function () { this.down = this.ping = this.boost = this.go = this.cruise = false; };
// 汇总为：turn/climb ∈[-1,1]，thrust ∈[-.5,1]，boost。只有按住鼠标时才朝光标开，W 只管直走
In.read = function () {
  const K = this.keys, o = { turn: 0, climb: 0, thrust: 0, lift: 0, boost: false }; Tilt.tick(); if (!this.on) return o; const inv = Set_.invert ? -1 : 1;
  if (K.KeyA || K.ArrowLeft) o.turn -= 1; if (K.KeyD || K.ArrowRight) o.turn += 1; if (K.KeyW) o.thrust += 1; if (K.KeyS) o.thrust -= .55; if (K.ArrowUp) o.climb += inv; if (K.ArrowDown) o.climb -= inv; if (K.KeyE || K.KeyR) o.lift += 1; if (K.KeyQ || K.KeyF) o.lift -= 1; if ((K.ArrowUp || K.ArrowDown) && !K.KeyW && !K.KeyS) o.thrust += .45; o.boost = !!(K.ShiftLeft || K.ShiftRight || this.boost);
  const curve = v => sign(v) * pow(smooth(.05, 1, abs(v)), 1.0); if (this.down) { const x = this.ptr.x, y = this.ptr.y; o.turn += curve(x) * 1.15; o.climb += curve(y) * 1.1 * inv; o.thrust = max(o.thrust, mix(.62, 1, clamp(hypot(x, y) * 1.4))); }
  const go = this.go || this.cruise; if (go || Tilt.on && this.boost) o.thrust = 1; if (Tilt.on && !this.down && (go || !Tour.on)) { const y = Tilt.y * inv; o.turn += Tilt.x; if (y || !P.ride) o.climb += clamp((y * 1.05 - P.pit) * 2.2, -1, 1); } // 手机仰多少，船就抬多少；拿平了，船也放平（在洋流里不放平，免得和水流较劲）
  const gs = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of gs) if (g && g.connected && g.axes.length > 1) { const d = v => abs(v) < .15 ? 0 : v, lx = d(g.axes[0]), ly = d(g.axes[1]), rt = g.buttons[7] ? g.buttons[7].value : 0, lt = g.buttons[6] ? g.buttons[6].value : 0; o.turn += lx + d(g.axes[2] || 0) * .8; o.climb -= (ly + d(g.axes[3] || 0) * .8) * inv; o.thrust += rt - lt * .5; if (g.buttons[1] && g.buttons[1].pressed) o.boost = true; if (g.buttons[5] && g.buttons[5].pressed) o.lift += 1; if (g.buttons[4] && g.buttons[4].pressed) o.lift -= 1; const a = g.buttons[0] && g.buttons[0].pressed; if (a && !this.pa) this.ping = true; this.pa = a; }
  o.turn = clamp(o.turn, -1, 1); o.climb = clamp(o.climb, -1, 1); o.thrust = clamp(o.thrust, -.55, 1); return o;
};
const Set_ = Object.assign({ vol: .8, q: 'auto', invert: false, skin: 0, lang: 'en' }, store.get('set', {})); // 设置项

const P = { pos: V3(8, -2, 122), vel: V3(), yaw: PI, pit: 0, tr: 0, cl: 0, sp: 0, thrust: 0, look: null, bump: 0, cool: 0, boostK: 0, energy: 1, on: true, auto: null, dark: 0, drift: V3(), flow: V3(), ride: 0, aid: V2(), in: { turn: 0, climb: 0, thrust: 0 } }; // flow：洋流带来的速度；ride ∈[0,1]：被洋流带着的程度；aid：洋流帮忙打的方向
P.step = function (dt, i) {
  if (this.auto) i = this.auto(dt, i) || i; this.in = i; const cb = clamp(i.climb + this.aid.y, -1, 1); this.tr = damp(this.tr, clamp(i.turn + this.aid.x, -1, 1), 5, dt); this.cl = damp(this.cl, cb, 5, dt); this.yaw -= this.tr * dt * 1.45; const lim = 1.12; if (abs(cb) > .02) this.pit = clamp(this.pit + this.cl * dt * 1.25, -lim, lim); else this.pit = damp(this.pit, 0, i.thrust ? .55 : 1.1, dt); const lf = this.lift = damp(this.lift || 0, i.lift || 0, 4, dt);
  const bo = i.boost && i.thrust > 0; this.boostK = damp(this.boostK, bo ? 1 : 0, 3, dt); const top = mix(9.5, 19, this.boostK); this.thrust = damp(this.thrust, i.thrust, 3.2, dt); fwd(this.yaw, this.pit, _v).multiplyScalar(this.thrust * top); _v.y += lf * mix(6.5, 11, this.boostK); this.vel.lerp(_v, 1 - exp(-dt * (i.thrust || i.lift ? 2.1 : 1.15)));
  if (this.drift.lengthSq() > .001) { this.pos.addScaledVector(this.drift, dt); }
  this.pos.addScaledVector(this.vel, dt);
  // 世界边缘：洋流把人温柔地推回来
  const R = hypot(this.pos.x, this.pos.z); this.edge = smooth(280, 302, R); if (R > 282) { const k = (R - 282) * .75 * dt; this.pos.x -= this.pos.x / R * k; this.pos.z -= this.pos.z / R * k; } if (R > 304) { this.pos.x *= 304 / R; this.pos.z *= 304 / R; }
  const m = Col.push(this.pos, 1.75, _u); if (m > 0) { const vn = this.vel.dot(_u); if (vn < 0) { this.vel.addScaledVector(_u, -vn * 1.25); if (vn < -4.5 && this.cool <= 0) { this.bump = clamp(-vn / 12, .25, 1); this.cool = .5; this.onbump && this.onbump(this.bump, _u); } } } this.cool -= dt; this.bump = damp(this.bump, 0, 5, dt); this.sp = this.vel.length();
  if (!Surf.step(dt, i) && this.pos.y > -1.0 && !Col.fly) this.pos.y = min(this.pos.y, waveY(this.pos.x, this.pos.z) * .5 - .75);
};
P.apply = function (dt) { const s = App.sub; s.root.position.copy(this.pos); s.root.rotation.set(-this.pit, this.yaw, 0, 'YXZ'); this.dark = max(smooth(38, 88, -this.pos.y), .72 * U.uNight.value); s.animate(dt, { speed: this.sp, turn: -this.tr, climb: this.cl, thrust: this.thrust * (1 + this.boostK), dark: this.dark, look: this.look }); U.uSubP.value.copy(this.pos); U.uSubV.value.copy(this.vel); };

// ── 转动手机来开船 ── 只看重力在屏幕上的方向（三个角先换算成“上”在屏幕坐标里的指向），所以横拿竖拿、坐着躺着都一样用。
// 打开的那一刻、以及每次从菜单和过场回来，当时的拿法就是正中；之后手慢慢垂下去，正中也会慢慢跟过去
const Tilt = { can: TOUCH && 'DeviceOrientationEvent' in window, on: false, x: 0, y: 0, z: null, zt: 0 };
Tilt.read = function (beta, gamma, ang, now) { // 角度制；ang：屏幕相对机身转了多少度
  const b = beta * DEG, g = gamma * DEG, a = ang * DEG, x = -cos(b) * sin(g), y = sin(b), z = cos(b) * cos(g), k = this.u ? 1 - exp(-min(.2, max(0, now - this.tm) / 1000) * 14) : 1; this.tm = now; const u = this.u ||= V3(); _tl.set(x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z); u.lerp(_tl, k);
  const roll = -asin(clamp(u.x / (u.length() || 1), -1, 1)), pit = atan2(u.z, u.y); if (!this.z || now < this.zt) { this.z ||= { r: 0, p: 0 }; this.z.r = clamp(roll, -.6, .6); this.z.p = pit; this.x = this.y = 0; return; }
  const Z = this.z, dr = roll - Z.r, dp = angDiff(Z.p, pit), f = (v, d, m) => sign(v) * pow(clamp((abs(v) - d) / (m - d)), 1.25); this.x = f(dr, 3 * DEG, 21 * DEG); this.y = -f(dp, 4 * DEG, 24 * DEG); const c = 1 - exp(-min(.2, max(0, now - (this.tc || now)) / 1000) / 20); this.tc = now; if (abs(dr) < 5 * DEG && abs(dp) < 6 * DEG) { Z.r += dr * c; Z.p += dp * c; }
}; const _tl = V3();
Tilt.zero = function () { this.zt = performance.now() + 300; this.x = this.y = 0; };
Tilt.h = e => { if (e.beta == null || e.gamma == null) return; const s = screen.orientation; Tilt.raw = [e.beta, e.gamma, s && s.angle != null ? s.angle : window.orientation || 0]; Tilt.got && Tilt.got(); };
Tilt.tick = function () { if (this.on && this.raw) this.read(...this.raw, performance.now()); }; // 每帧算一次，不跟着事件走：手机拿稳了系统就不再发事件，平滑会停在半路
// iPhone 要在点按的那一下里申请许可，每次打开网页都得重来。返回 ''（成功）、'no'（没给许可）、'http'（网页不是 https，浏览器不给读）、'none'（没有传感器）
Tilt.start = async function () {
  if (this.on || this.busy) return ''; this.busy = true; const E = window.DeviceOrientationEvent; try { if (E.requestPermission && await E.requestPermission() != 'granted') return isSecureContext ? 'no' : 'http'; } catch (e) { return isSecureContext ? 'no' : 'http'; } finally { this.busy = false; }
  this.busy = true; this.u = this.z = this.raw = null; addEventListener('deviceorientation', this.h); const ok = await new Promise(r => { this.got = () => r(true); setTimeout(r, 1500, false); }); this.busy = false; this.got = null; if (!ok) { removeEventListener('deviceorientation', this.h); return isSecureContext ? 'none' : 'http'; }
  this.on = true; this.zero(); this.lock(true); cls(document.documentElement, 'tilt', true); return '';
};
Tilt.stop = function () { if (!this.on) return; this.on = false; this.x = this.y = 0; In.go = In.cruise = false; removeEventListener('deviceorientation', this.h); this.lock(false); cls(document.documentElement, 'tilt', false); };
Tilt.lock = function (on) { try { const o = screen.orientation; if (on) { const p = o.lock(o.type); p && p.catch && p.catch(() => { }); } else o.unlock(); } catch (e) { /* 只有安卓全屏时才锁得住 */ } }; // 别让画面跟着手机翻
// 不碰屏幕也别让手机自己黑屏：转着手机开船、看结局过场时，几分钟都不会有触摸
const Awake = { t: 0 };
Awake.tick = function (dt) { if (!TOUCH || !navigator.wakeLock) return; const act = In.down || In.go || In.cruise || In.boost || Cine.on || Tour.on || Tilt.x || Tilt.y; this.t = act ? 0 : this.t + dt; const want = App.state == 'play' && this.t < 120; if (want && !this.l && !this.w) { this.w = 1; navigator.wakeLock.request('screen').then(l => { this.l = l; l.addEventListener('release', () => { this.l = null; }); }, () => { }).finally(() => setTimeout(() => { this.w = 0; }, 5000)); } else if (!want && this.l) { this.l.release(); this.l = null; } };

// ── 跟随镜头 ──
const Cam = { p: V3(), t: V3(), yaw: PI, pit: 0, d: 10, fov: 60, sh: 0, k: 1, mode: 'chase', orb: 0, idle: 0, roll: 0, clip: 1 };
Cam.snap = function () { this.yaw = P.yaw; this.pit = P.pit; this.first = true; };
Cam.step = function (dt, cam) {
  const calm = CALM ? .3 : 1; this.yaw += angDiff(this.yaw, P.yaw) * (1 - exp(-dt * 2.6)); this.pit = damp(this.pit, P.pit * .72, 2.4, dt); this.idle = (P.sp < .8 && P.ride < .1 && !In.down && !Tilt.x && !Tilt.y) ? this.idle + dt : 0; const orbK = CALM ? 0 : smooth(14, 22, this.idle); this.orb = orbK > 0 ? this.orb + dt * .10 * orbK : damp(this.orb, 0, 2, dt);
  const asp = cam.aspect, D = (asp < .8 ? 13.5 : 10.2) * In.zoom * mix(1, 1.12, P.boostK) * (1 + P.ride * .08), a = this.yaw + this.orb, up = mix(2.5, 3.1, clamp(In.zoom - .6)); fwd(a, this.pit, _v); const hx = P.pos.x, hy = P.pos.y + 1.0, hz = P.pos.z; this.t.set(hx + _v.x * 3.2, hy + _v.y * 3.2 + .35, hz + _v.z * 3.2); const e = V3(hx - _v.x * D, hy - _v.y * D + up, hz - _v.z * D); const lo = V3(hx, hy + .8, hz); const fl = Col.fly; if (!fl) { lo.y = min(lo.y, -.9); e.y = min(e.y, -.9); Col.fly = 1; } /* 贴着水面开的时候镜头就压在水下；探路时不能把水面也当成障碍，不然镜头会一路缩到船尾上 */ const c = Col.trace(lo, e, .55); Col.fly = fl; this.clip = c < this.clip ? c : damp(this.clip, c, 1.6, dt); e.sub(lo).multiplyScalar(max(.16, this.clip)).add(lo); if (Surf.on || Surf.k) { Surf.cam(dt, e); this.t.y += 1.5 * Surf.k; } else if (!Col.fly) e.y = min(e.y, -.55);
  if (this.first) { this.p.copy(e); this.first = false; } else this.p.lerp(e, 1 - exp(-dt * 9)); this.sh = damp(this.sh, 0, 3.5, dt); const t = U.uT.value, s = (this.sh + P.bump * .35) * calm; cam.position.copy(this.p); cam.position.x += n1(t * 9, 1) * s * .5; cam.position.y += n1(t * 9, 2) * s * .5; cam.up.set(0, 1, 0); cam.lookAt(this.t.x + n1(t * 7, 3) * s * .4, this.t.y + n1(t * 7, 4) * s * .4, this.t.z); this.roll = damp(this.roll, -P.tr * .07 * calm, 2.5, dt); cam.rotateZ(this.roll); const f = (asp < .8 ? 70 : 60) + (P.boostK * 9 + P.ride * 11) * calm; this.fov = damp(this.fov, f, 3, dt); if (abs(cam.fov - this.fov) > .02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
};
