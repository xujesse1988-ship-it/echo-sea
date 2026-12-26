// ───────────────────────── 外婆的旧相册 ─────────────────────────
// 泡泡屋墙上的八张旧照片。找到当年停船的地方，开进旧船影里鸣一声笛，在同一个角度再拍一张。
// p、yaw：船停在哪儿、朝哪儿；c、l：相机的位置和看着的点；air：在海面上拍的；sd、bd：噗噜挤进来的时候偏多少、离多远。
// 旧照片是事先从游戏里拍好的（bake/photos.mjs），挪动了 p、yaw、c、l 要重拍；s.pho 里记的是下标，不要调换顺序
const PHOTOS = [
  { k: 'robot', n: '给小铁上发条', r: 'coral', p: [55, -13.7, 77.2], yaw: -1.75, c: [45.5, -12.6, 73.5], l: [56.6, -14.4, 80], t: '我请小铁留在这儿数鱼。它做事很认真，认真到现在也没回来交过差。' },
  { k: 'bones', n: '新搬来的邻居', r: 'kelp', p: [-170.4, -37.2, 21], yaw: 1.9, c: [-158.5, -35.8, 16.5], l: [-171, -38.4, 27], t: '一头很老的鲸睡在这里，小鱼们搬进去住了。我轻轻地按快门，怕打扰它们吃晚饭。' },
  { k: 'octo', n: '他非要站中间', r: 'wreck', p: [156.4, -50.7, 56], yaw: -2.35, c: [144, -51.4, 52], l: [153.6, -52.4, 57.4], t: '我说，往边上靠一点。他听懂了，然后把八条胳膊都伸了进来。' },
  { k: 'city', n: '敲了敲窗户', r: 'city', p: [89.6, -61.4, -131.5], yaw: -.25, c: [79, -60.2, -117], l: [86, -59.4, -142], t: '敲了敲窗户，没有人应。可是窗台上的花盆摆得整整齐齐，像是说好了要回来的。' },
  { k: 'glow', n: '没带闪光灯', r: 'glow', p: [-121.5, -80.4, -132.6], yaw: .55, c: [-112.5, -78.2, -121.6], l: [-125.5, -80.2, -137], t: '到了才想起来，闪光灯落在厨房里了。水母们说没关系，它们自己来。' },
  { k: 'hole', n: '转了三圈', r: 'hole', p: [-10, -11.4, -6], yaw: .95, c: [-5, -9.2, 3.2], l: [-15.5, -13.2, -20], sd: 1.18, t: '在洞口转了三圈，又回家了。胆子这种东西，我是一点一点攒的。' },
  { k: 'ice', n: '三盒火柴', r: 'ice', p: [-26.3, -28.6, -234], yaw: .9, c: [-20.2, -26.2, -224.6], l: [-23.4, -28.4, -239], sd: -.12, t: '带了三盒火柴来点灯。一盒湿了，一盒冻住了，最后一盒我留着回家煮汤。' },
  { k: 'isle', n: '刷油漆的那天', r: 'isle', p: [-10.8, -.25, 146.2], yaw: .35, c: [-3, 3.3, 156], l: [-20.5, 2.5, 138.6], air: 1, sd: 1.75, bd: 12.5, t: '灯塔有一半是我刷的。歪的那一半。' }];
const Album = { i: -1, kg: 0, lk: 0, rdy: -1, tg: -1, F0: 40 * DEG };
Album.on = () => !!(Story.s && Story.s.rd > 2);
Album.has = i => Story.s.pho.includes(i);
Album.img = function (k) { this.old ||= JSON.parse($('#pho-old').textContent || '{}'); return this.old[k] || ''; };
Album.now = function () { return this.sh ||= store.get('pho', {}); };
Album.where = f => ({ hole: '蓝洞', isle: '灯塔小岛' })[f.r] || REG_NAME[f.r];
Album.build = function (scene) {
  const g = this.g = new THREE.Group(), u = this.u = { uKg: { value: 0 }, uLk: { value: 0 } }, m = SM({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, ...u }, vertexShader: `varying vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `varying vec3 vP,vN;uniform float uKg,uLk;${GLSL.pars}${GLSL.fog}void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(normalize(vN),V)),1.7),s=.72+.28*sin(vP.y*4.2-uT*1.7);vec3 c=mix(vec3(.22,.95,.86),vec3(1.,.80,.38),uLk),T=uAbove>.5?vec3(1.):exp(-uFogK*distance(vP,cameraPosition));gl_FragColor=vec4(c*(f*.95+.10)*s*uKg*T,1.);}` });
  for (const [k, p] of [['sub'], ['subFrame'], ['subProp', [0, .22, -2.52]]]) { const q = new THREE.Mesh(A.mesh(k), m); if (p) q.position.set(...p); q.frustumCulled = false; q.renderOrder = 24; q.name = 'ghost'; g.add(q); } g.visible = false; scene.add(g);
};
// 泡泡屋里看过墙上的照片以后，日志里多一页
Album.unlock = function () { UI.icons(); Story.after(13, () => { Story.say('米拉', '墙上这些照片，都是外婆年轻的时候拍的。', '米拉', '要是在同一个地方再拍一张，她一定高兴。'); Story.after(7.5, () => { UI.hint(TOUCH ? '海图旁边多了一页：外婆的旧相册' : '按 P 翻开外婆的旧相册', 9); cls($('#tools [data-open=pho]'), 'dot', true); }); }); };
Album.update = function (dt) {
  const s = Story.s; let i = -1, b = 66; if (this.on() && !Cine.on && !this.wt) PHOTOS.forEach((f, j) => { if (s.pho.includes(j)) return; const d = hypot(P.pos.x - f.p[0], f.air ? 0 : P.pos.y - f.p[1], P.pos.z - f.p[2]); if (d < b) { b = d; i = j; } });
  if (this.i != i && (this.kg < .03 || i >= 0)) { if (i >= 0 && this.i >= 0) this.kg = 0; this.i = i; this.t = 0; } const f = PHOTOS[this.i], g = this.g; this.rdy = -1; if (!f) { g.visible = false; return; }
  const dy = angDiff(P.yaw, f.yaw), ok = i >= 0 && b < 5.2 && abs(dy) < .75 && (!f.air || Surf.on); this.kg = damp(this.kg, i < 0 ? 0 : smooth(66, 34, b) * (ok ? 1.15 : .80) * (1 - .45 * U.uNight.value), 2.6, dt); this.lk = damp(this.lk, ok ? 1 : 0, 5, dt); this.u.uKg.value = this.kg; this.u.uLk.value = this.lk; g.visible = this.kg > .01 && (f.air ? Air.line.x < 1.06 : true); g.position.set(f.p[0], f.air ? f.p[1] + waveY(f.p[0], f.p[2]) * .85 : f.p[1] + sin(U.uT.value * .8) * .08, f.p[2]); g.rotation.set(0, f.yaw, 0); if (g.ly != (f.air || 0)) { g.ly = f.air || 0; for (const q of g.children) q.layers.set(g.ly); }
  if (i < 0) return; if (b < 40 && !s.tips.ghost) { s.tips.ghost = 1; Story.say('米拉', '那儿有个影子……是外婆的船！', '米拉', '当年她就停在那儿。我们开进去试试。'); }
  if (ok) { this.rdy = i; if (!(this.t > 0)) UI.hint(TOUCH ? '对上了！点喇叭，拍一张' : '对上了！按空格，拍一张', 6, 'ping'); this.t = 6; } else { this.t -= dt; if (b < 7 && this.t < -1.6) { this.t = 9; UI.hint(f.air && !Surf.on ? (TOUCH ? '一直往上开，浮出海面' : '按住 E，浮出海面') : '把船头转到和旧船影一样的方向', 5); } }
};
// 鸣笛：对上了就拍
Album.honk = function () { if (this.rdy < 0 || Cine.on || this.wt) return false; const i = this.rdy; this.wt = 1; UI.hT = min(UI.hT, .2); Story.after(.55, () => { this.wt = 0; if (!Cine.on) this.shoot(i); }); return true; };
// 旧照片举在真实的海前面，严丝合缝；慢慢褪掉，露出现在的样子，噗噜挤进来，咔嚓
Album.fit = () => min(.70 * App.cssH, .88 * App.cssW / 1.5);
Album.shoot = function (i) {
  const f = PHOTOS[i], to = V3(...f.p), look = V3(...f.c), e = $('#oldp'), im = e.firstElementChild; let a = 0; im.src = this.img(f.k); const air = f.air ? 1 : 0, d = V3(...f.l).sub(look).normalize(), side = V3(d.z, 0, -d.x);
  Road.cine([{ d: 8.2, cut: 1, f: (k, cam, dt, t) => {
    if (!a) { a = 1; Road.air(air); Surf.on = !!air; UI.dip(); Snd.cue('photo'); e.hidden = false; Calf.mode = 'script'; Calf.pos.copy(look).addScaledVector(d, 7).addScaledVector(side, 9); if (!air) Calf.pos.y -= 2; }
    const h = this.fit(); e.style.height = h + 'px'; e.style.width = h * 1.5 + 'px'; im.style.opacity = 1 - smooth(1.5, 3.6, t); P.pos.lerp(_u.copy(to).setY(air ? to.y + waveY(to.x, to.z) * .85 : to.y), 1 - exp(-dt * 7)); P.yaw += angDiff(P.yaw, f.yaw) * (1 - exp(-dt * 7)); P.pit = damp(P.pit, 0, 5, dt); P.vel.set(0, 0, 0); P.look = cam.position;
    // 噗噜从旁边游进来，停在镜头前
    const q = smooth(2.6, 5, t), c = V3().copy(look).addScaledVector(d, mix(7, f.bd || 6.2, q)).addScaledVector(side, mix(9, 2.1 * (f.sd || 1), q)); c.y = air ? -.12 + waveY(c.x, c.z) * .7 : look.y + d.y * 6 - mix(2, .95, q) + sin(U.uT.value * 1.6) * .10; Road.calfAt(c.x, c.y, c.z, t > 3.6 ? cam.position : null, dt, 3.2); if (t > 4.6 && a < 2) { a = 2; Calf.call = 1.4; Snd.sfx('calf', { p: Calf.pos }); }
    cam.fov = 2 * atan2(tan(this.F0 / 2) * App.cssH, h) / DEG; cam.updateProjectionMatrix(); cam.position.copy(look); cam.lookAt(...f.l); if (t > 6.2 && a < 3) { a = 3; cam.updateMatrixWorld(); this.snap(f); }
  } }], () => { e.hidden = true; if (a < 3) { App.cam.position.copy(look); App.cam.lookAt(...f.l); App.cam.updateMatrixWorld(); this.snap(f, 1); } Calf.mode = 'follow'; Cam.snap(); Cam.h = null; this.done(i); });
};
// 把画面中间那一块存成照片。画布画完当场就读，不用另外保留缓冲
Album.snap = function (f, quiet) { const c = document.createElement('canvas'), cv = App.r.domElement; c.width = 480; c.height = 320; try { App.draw(); const h = cv.height * this.fit() / App.cssH, w = h * 1.5; c.getContext('2d').drawImage(cv, (cv.width - w) / 2, (cv.height - h) / 2, w, h, 0, 0, 480, 320); this.now()[f.k] = c.toDataURL('image/jpeg', .84); if (!Story.nosave) store.set('pho', this.sh); } catch (e) { console.warn('photo', e); } if (quiet) return; Snd.sfx('shutter'); const q = $('#flash'); q.classList.remove('on'); void q.offsetWidth; q.classList.add('on'); };
Album.done = function (i) {
  const s = Story.s, f = PHOTOS[i]; if (!s.pho.includes(i)) s.pho.push(i); if (this.tg == i) this.tg = -1; this.i = -1; this.kg = 0; const n = s.pho.length; if (!Story.nosave) Stat.ev('photo', { n, photo: f.k, play_s: Story.playS() }); Story.save(); UI.ph = i; setTimeout(() => { if (App.state == 'play' && !Cine.on && !UI.tab) UI.open('pho'); }, 350);
  if (f.k == 'robot') Story.after(1.2, () => { Snd.sfx('good', { i: 1 }); Story.say('米拉', '小铁醒了！它递过来一张纸。', '小铁', tr('鱼：四百一十二万零六条。珍珠：还剩{0}颗。瓶子：还剩{1}个。', 50 - s.pearls.length, 8 - s.letters.length), '米拉', '它一直在数……还把每一个的位置都画下来了！'); Story.after(9, () => UI.toast('海图更新了', '没找到的珍珠和瓶子，都标在上面了')); });
  if (n == PHOTOS.length) Story.after(f.k == 'robot' ? 16 : 1.6, () => { Story.say('米拉', '八张都拍齐了！走，拿给外婆看。'); UI.toast('新的涂装', tr('{0}，可在设置里更换', tr('外婆的蓝绿色'))); });
};
Album.target = function () { const f = PHOTOS[this.tg]; return f && !this.has(this.tg) ? { p: _tp.set(f.p[0], f.air && Surf.on ? 1 : f.p[1], f.p[2]), t: '旧照片' } : null; };
// ── 日志里的相册页 ──
UI.album = function () {
  const s = Story.s; cls($('#tools [data-open=pho]'), 'dot', false); $('#phon').textContent = tr('重拍了 {0} / 8', s.pho.length); $('#phos').innerHTML = PHOTOS.map((f, i) => `<button data-p="${i}" class="${Album.has(i) ? 'on' : ''}" aria-pressed="false" aria-label="${tr(f.n)}"><img alt="" src="${Album.img(f.k)}"><span>${tr(f.n)}</span></button>`).join(''); $('#phos').querySelectorAll('button').forEach(b => b.onclick = () => this.photo(+b.dataset.p)); let i = this.ph ?? PHOTOS.findIndex((f, j) => !Album.has(j)); this.photo(max(0, i));
};
UI.photo = function (i) {
  this.ph = i; document.querySelectorAll('#phos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p == i)); const f = PHOTOS[i], on = Album.has(i), im = on && Album.now()[f.k], fig = (src, t) => `<figure><img alt="" src="${src}"><figcaption>${tr(t)}</figcaption></figure>`;
  cls($('#shot'), 'one', !im); $('#shot').innerHTML = `<div class="two${im ? ' b' : ''}">${fig(Album.img(f.k), '那时候')}${im ? fig(im, '现在') : ''}</div><h3>${tr(f.n)}</h3><small>${tr(Album.where(f))}</small><p>${tr(on ? f.t : '找到她当年停船的地方，开进旧船影里，鸣一声笛。')}</p>${on ? '' : `<button class="go">${tr('指路')}</button>`}`; const b = $('#shot .go'); if (b) b.onclick = () => { Album.tg = i; Road.tr_ = -1; this.shut(); this.toast('已设好航向', '跟着金色标记走'); };
};
