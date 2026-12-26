// ───────────────────────── 另外三头岛鲸，以及她们背上的灯火 ─────────────────────────
// 身体、皮肤和眼睛用噗噜妈妈那一套着色器（Deep.kit），模型是轻量版；每头有自己的颜色和小岛
const PODS = [
  { id: 'mill', isle: 'isleB', tint: [1.22, 1.03, .80], s: .92, smoke: [[-1.75, 13.6, -.9]] },
  { id: 'cedar', isle: 'isleC', tint: [.66, 1.16, .96], s: .98, smoke: [[1.1, 14.7, .75]] },
  { id: 'town', isle: 'isleD', tint: [1.42, 1.36, 1.52], s: 1.06, smoke: [[.5, 15.6, -3.9], [-2.9, 14.9, -5.0], [1.5, 14.6, .4], [2.5, 14.0, 3.7]] }];
const Pod = { L: [], on: false, col: [] };
// 游动时身体上下的起伏（和着色器里的 swim 同式），给背上单独摆的东西用
Pod.sway = (S, z) => { const k = smooth(26, -50, z); return sin(S.x - (30 - z) * .034) * k * k * 11 * S.y; };
// 炊烟：软软的一缕，只在水面以上画
const smokeMesh = pts => { const N = 9, n = pts.length * N, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < n; i++) a.set([...pts[i / N | 0], (i % N) / N + (i / N | 0) * .37], i * 4); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, SM({ transparent: true, depthWrite: false, uniforms: { ...U }, vertexShader: `attribute vec4 iA;varying vec2 vU;varying float vK;uniform float uT;void main(){float k=fract(iA.w+uT*.055);vK=k;vU=position.xy*2.;vec3 c=iA.xyz+vec3(sin(k*5.+iA.w*30.+uT*.2)*.5*k,k*6.5,-k*k*4.2);vec4 v=modelViewMatrix*vec4(c,1.);float a=iA.w*40.+uT*.15;v.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*(.5+k*3.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 vU;varying float vK;uniform sampler2D tNoi;uniform vec3 uAirS,uAirA;uniform float uNight;void main(){float r=length(vU),n=texture2D(tNoi,vU*.2+vK*.6).r;float a=smoothstep(1.,.2,r+n*.5-.2)*smoothstep(0.,.10,vK)*smoothstep(1.,.3,vK)*.34;gl_FragColor=vec4(uAirS*.95+uAirA*.55+vec3(.10,.08,.06)*uNight*(1.-vK),a);}` })); m.frustumCulled = false; m.renderOrder = 27; m.layers.set(1); return m; };
// 鲸的碰撞体：沿身体的一根胶囊，尾巴渐细
const whaleCol = (W, s) => (p, n) => { n.copy(p).sub(W.position); if (n.lengthSq() > 4900) return 99; const c = cos(W.rotation.y), q = sin(W.rotation.y), x = n.x * c - n.z * q, z = n.x * q + n.z * c, y = n.y - 1.5 * s, a = clamp(z, -44 * s, 38 * s), r = s * mix(3, 12.2, smooth(-46 * s, -12 * s, a)), dz = z - a, d = max(.01, hypot(x, y, dz)); n.set((x * c + dz * q) / d, y / d, (-x * q + dz * c) / d); return d - r; };
Pod.build = function (scene) {
  const kit = Deep.kit, im = uni => mat({ name: 'isle2', uni, vp: kit.vp, fp: kit.fp, side: THREE.DoubleSide, noflip: 0, local: `if(aX.x>0.&&aX.y<.9)p.x+=sin(uT*1.2+p.y*.8+p.z*.6)*.05*aX.x*max(p.y-11.,0.);${kit.swim}`, surf: `float li=step(.93,vX.y),me=smoothstep(.40,.46,vX.y)*(1.-li);sss=.32;spec=mix(.06,.9,me);gl=mix(12.,30.,me);tq=vL.xz*.4+vL.y*.3;alb*=.84+.30*texture2D(tNoi,vL.xz*.31+vL.y*.27).g;`,
    post: `{float f_=.92+.08*sin(uT*2.6+vL.x*9.+vL.z*7.);c=mix(c,alb*vec3(1.05,.84,.60)*(.95+2.1*uNight)*f_,li);c+=alb*vec3(1.,.72,.40)*uNight*.10*(1.-li);c+=alb*uFillW*.8*vec3(.6,.85,1.)*(1.-.5*uAbove);c+=alb*pg.a*.5;}` });
  this.L = PODS.map((o, i) => {
    const W = new THREE.Group(), u = kit.uni(o.tint), w = { ...o, i, W, u, mode: 'off', beat: .5, y: -6.9 * o.s, uu: 0 }; W.rotation.order = 'YXZ'; W.scale.setScalar(o.s); u.uAwake.value = .72; u.uFillW.value = .40;
    w.body = new THREE.Mesh(A.mesh('whaleL'), kit.body(u)); w.isle = new THREE.Mesh(A.mesh(o.isle), im(u)); W.add(w.body, w.isle); w.eyes = kit.eyes(W, u, 'wEyeL'); w.eyes.forEach(e => e.lid.value = .8);
    if (i == 0) { const [x, y, z] = A.man.mill; w.mill = new THREE.Group(); w.mill.position.set(x, y, z); w.mill.add(prop('mblade', scene, 1, { surf: 'alb*=1.05;', post: 'c+=alb*uNight*.06;' })); w.millY = y; W.add(w.mill); }
    w.smoke = smokeMesh(o.smoke); W.add(w.smoke); W.visible = false; scene.add(W); w.col = { fn: whaleCol(W, o.s), on: false }; Col.dyn.push(w.col); return w;
  });
  this.mom = { fn: whaleCol(Deep.whale, 1), on: false }; Col.dyn.push(this.mom); this.L.forEach(w => { Air.both(w.W); w.smoke.layers.set(1); });
};
// 沿一圈闭合的路慢慢游，背上的岛一直露在水面上
Pod.loop = function (w, P_, spd = 3.4, u = 0) { w.mode = 'loop'; w.cv = new THREE.CatmullRomCurve3(P_.map(p => V3(p[0], 0, p[1])), true); w.len = w.cv.getLength(); w.spd = spd; w.uu = u; w.W.visible = true; };
Pod.off = function () { for (const w of this.L) { w.mode = 'off'; w.W.visible = false; w.col.on = false; } };
Pod.pose = function (w, x, z, yaw, dive = 0) { const t = U.uT.value + w.i * 7.3; w.W.position.set(x, w.y + sin(t * .47) * .4 - dive, z); w.W.rotation.set(-.025 + sin(t * .39) * .014, yaw, sin(t * .31) * .02); };
Pod.update = function (dt, cam) {
  const live = !!Story.s.done && !Cine.on && !Finale.on; this.mom.on = !!(live && Deep.free);
  for (const w of this.L) {
    w.u.uS.value.x += dt * w.beat; if (w.mode == 'loop') { w.uu = (w.uu + dt * w.spd / w.len) % 1; w.cv.getPointAt(w.uu, _v); w.cv.getTangentAt(w.uu, _w); this.pose(w, _v.x, _v.z, atan2(_w.x, _w.z), w.dive || 0); w.u.uS.value.y = damp(w.u.uS.value.y, .15, 1, dt); }
    const d = w.W.position.distanceTo(cam.position); w.vis = w.mode != 'off'; w.W.visible = w.vis && (cam.position.y > -.5 || Surf.k > 0 || Cine.on || d < 190); w.col.on = live && w.vis; if (!w.W.visible) continue; if (w.mill) { w.mill.position.y = w.millY + this.sway(w.u.uS.value, -7); w.mill.rotation.z += dt * .7; }
    // 眨眼
    w.bl = (w.bl ?? 3 + w.i) - dt; const b = w.bl < .3 ? sin(w.bl / .3 * PI) : 0; if (w.bl < 0) w.bl = 5 + R0() * 7; w.eyes.forEach(e => e.lid.value = (w.lid ?? .8) * (1 - .85 * b));
  }
};
