// ───────────────────────── 环境：水色随深度与区域变化、背景、水面 ─────────────────────────
// 每个关键深度的雾色（顶 / 平视 / 底）、能见度系数、太阳光晕
const FOG_KEYS = [ // 深度, 顶, 强, 平, 强, 底, 强, 消光(rgb), 光晕, 焦散, 光束
  [0, '#6fe6ff', 1.05, '#0c9ede', .56, '#04538f', .26, [.034, .0118, .0082], .80, 1.0, 1.0],
  [14, '#52dcff', .96, '#068ad0', .47, '#034583', .21, [.036, .0124, .0086], .80, 1.0, 1.0],
  [30, '#38c4f6', .74, '#0a72bf', .35, '#04356f', .155, [.039, .0142, .0100], .75, .85, 1.0],
  [50, '#3fbdea', .62, '#0f72b4', .31, '#07356a', .14, [.040, .0160, .0118], .75, .62, 1.0],
  [76, '#2fa3e0', .46, '#0e62a6', .23, '#06306a', .11, [.038, .0162, .0120], .7, .46, 1.1],
  [104, '#2f74dc', .25, '#1a3492', .125, '#101858', .070, [.036, .0205, .0150], .3, .12, .6],
  [140, '#2458ae', .13, '#122a70', .078, '#0a1240', .048, [.032, .0205, .0160], .1, .0, .4],
  [200, '#2358a6', .095, '#0e2456', .060, '#070f2c', .036, [.028, .0185, .0150], .0, .0, .7]];
const FOG_NIGHT = [ // 同样的几个深度，夜里的水色
  [0, '#3f86e0', .40, '#123f8c', .225, '#071e55', .125, [.026, .0128, .0088], .42, .30, .62],
  [14, '#3a7fd8', .37, '#113c88', .210, '#071d52', .118, [.027, .0130, .0090], .42, .30, .62],
  [30, '#3474cc', .33, '#103a86', .190, '#071c50', .108, [.029, .0138, .0098], .40, .26, .60],
  [50, '#2f6cc2', .29, '#10397f', .172, '#081b4c', .100, [.030, .0148, .0108], .38, .20, .55],
  [76, '#2c66ba', .25, '#11367a', .155, '#0a1a4a', .092, [.031, .0156, .0116], .32, .14, .50],
  [104, '#2c68c8', .21, '#173180', .122, '#0f1856', .070, [.034, .0198, .0146], .24, .06, .45],
  [140, '#2458ae', .13, '#122a70', .078, '#0a1240', .048, [.032, .0205, .0160], .1, .0, .4],
  [200, '#2358a6', .095, '#0e2456', .060, '#070f2c', .036, [.028, .0185, .0150], .0, .0, .7]];
const ENV = { dep: 8, biome: { coral: 1, kelp: 0, wreck: 0, city: 0, glow: 0, organ: 0, star: 0, ice: 0, abyss: 0 }, reg: 'coral' };
// 区域染色：在深度色基础上再乘
const TINT = { coral: { m: [1, 1, 1], t: [1, 1, 1], k: 1 }, kelp: { m: [1.0, 1.18, .62], t: [1.18, 1.12, .62], k: 1.12 }, wreck: { m: [.92, 1.0, 1.02], t: [.95, 1, 1], k: 1.0 }, city: { m: [.80, 1.16, 1.02], t: [1.0, 1.14, 1.0], k: .78 }, glow: { m: [1.5, .82, 1.22], t: [1.4, .8, 1.15], k: .80 }, organ: { m: [.92, 1.06, 1.10], t: [.96, 1.04, 1.06], k: .74 }, star: { m: [1.0, .94, 1.16], t: [1.02, .96, 1.10], k: .62 }, ice: { m: [1.02, 1.20, 1.14], t: [1.06, 1.16, 1.12], k: .60 }, abyss: { m: [1, 1, 1], t: [1, 1, 1], k: .72 } };
const [_fk, _fn] = [FOG_KEYS, FOG_NIGHT].map(L => L.map(k => ({ d: k[0], T: LV(k[1], k[2]), M: LV(k[3], k[4]), B: LV(k[5], k[6]), K: V3(...k[7]), g: k[8], c: k[9], s: k[10] })));
ENV.update = function (cam, dt, snap) {
  const y = cam.position.y, d = clamp(-y, 0, 250), F = _fk; let j = 0; while (j < F.length - 2 && F[j + 1].d < d) j++; const a = F[j], b = F[j + 1], t = clamp((d - a.d) / (b.d - a.d));
  // 区域权重
  const under = d > 92 && hypot(cam.position.x - U.uHole.value.x, cam.position.z - U.uHole.value.y) < 118 ? 1 : 0, B = this.biome, w = {}; let best = 'open', bw = .25; for (const q of REGIONS) { const v = under || q.far && !Places.on ? 0 : smooth(q.r * 1.35, q.r * .62, hypot(cam.position.x - q.c[0], cam.position.z - q.c[1])); w[q.id] = v; if (v > bw) { bw = v; best = q.id; } } w.abyss = under; if (under) best = 'abyss'; this.reg = best;
  const k = snap ? 1 : 1 - exp(-dt * 1.2); for (const q in B) B[q] = mix(B[q], w[q] || 0, k);
  const m = V3(1, 1, 1), tt = V3(1, 1, 1); let kk = 1; for (const q in TINT) { const v = B[q] || 0, T = TINT[q]; m.x *= mix(1, T.m[0], v); m.y *= mix(1, T.m[1], v); m.z *= mix(1, T.m[2], v); tt.x *= mix(1, T.t[0], v); tt.y *= mix(1, T.t[1], v); tt.z *= mix(1, T.t[2], v); kk *= mix(1, T.k, v); }
  U.uFogT.value.copy(a.T).lerp(b.T, t); U.uFogM.value.copy(a.M).lerp(b.M, t); U.uFogB.value.copy(a.B).lerp(b.B, t); U.uFogK.value.copy(a.K).lerp(b.K, t); let g = mix(a.g, b.g, t), c = mix(a.c, b.c, t), s = mix(a.s, b.s, t); const N = U.uNight.value;
  if (N > 0) { const p = _fn[j], q = _fn[j + 1]; U.uFogT.value.lerp(_v.copy(p.T).lerp(q.T, t), N); U.uFogM.value.lerp(_v.copy(p.M).lerp(q.M, t), N); U.uFogB.value.lerp(_v.copy(p.B).lerp(q.B, t), N); U.uFogK.value.lerp(_v.copy(p.K).lerp(q.K, t), N); g = mix(g, mix(p.g, q.g, t), N); c = mix(c, mix(p.c, q.c, t), N); s = mix(s, mix(p.s, q.s, t), N); }
  U.uFogT.value.multiply(tt); U.uFogM.value.multiply(m); U.uFogB.value.multiply(m); U.uFogK.value.multiplyScalar(kk); U.uGlow.value = g; U.uCauK.value = c; PU.uShaft.value = s * (1 + .35 * B.kelp); U.uGloA.value = B.glow * .95 + B.abyss * .42; this.dep = d;
};
let REGIONS = [
  { id: 'coral', name: '珊瑚花园', c: [2, 76], r: 78 }, { id: 'kelp', name: '巨藻森林', c: [-160, 22], r: 74 }, { id: 'wreck', name: '沉船湾', c: [152, 48], r: 78 }, { id: 'city', name: '沉没之城', c: [84, -152], r: 84 }, { id: 'glow', name: '荧光谷', c: [-130, -146], r: 84 },
  { id: 'organ', name: '风琴崖', c: [140, 184], r: 70, far: 1 }, { id: 'star', name: '星砂原', c: [-150, 178], r: 62, far: 1 }, { id: 'ice', name: '冰檐', c: [-20, -240], r: 62, far: 1 }]; // 后三处是「鲸路」的歌灯，第一章结束后才看得见
// 背景穹顶：直接取“无穷远水色”
const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), SM({ bad: 'vec4(uFogM,1.)', side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U }, vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.99999;}`, fragmentShader: `varying vec3 vD;${GLSL.pars}${GLSL.fog}void main(){gl_FragColor=vec4(waterCol(normalize(vD)),1.);}` }));
dome.frustumCulled = false; dome.renderOrder = -1000;

// 波浪高度（CPU / GPU 同式）
const WAVES = [[.21, .11, 1.05, .16], [-.13, .26, 1.32, .12], [.37, -.29, 1.9, .06], [.62, .51, 2.6, .035]];
const waveY = (x, z, t = U.uT.value) => { let y = 0; for (const [a, b, w, h] of WAVES) y += h * sin(a * x + b * z + w * t); return y; };
GLSL.wave = `float waveY(vec2 p){return ${WAVES.map(([a, b, w, h]) => `${h.toFixed(3)}*sin(${a.toFixed(3)}*p.x+${b.toFixed(3)}*p.y+${w.toFixed(3)}*uT)`).join('+').replace(/\+-/g, '-')};}`;
// 从水下看水面：斯涅尔窗（透过去是天光）+ 窗外全反射（映出深水色）
const surfUnder = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 92, 92); g.rotateX(PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2, r = hypot(x, z), k = pow(max(abs(x), abs(z)), 1.8) * 320; const m = max(abs(x), abs(z)) || 1; p.setXYZ(i, x / m * k, 0, z / m * k); }
  const m = SM({ bad: 'vec4(uFogT,1.)', side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `varying vec3 vP;${GLSL.pars}${GLSL.wave}void main(){vec3 P=position+vec3(cameraPosition.x,0.,cameraPosition.z);P.xz=floor(P.xz*2.+.5)*.5;P.y=waveY(P.xz);vP=P;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader: `varying vec3 vP;uniform sampler2D tCau,tNoi;${GLSL.pars}${GLSL.ping}${GLSL.fog}
    vec2 slope(vec2 p){vec2 s=vec2(0.);
      for(int i=0;i<5;i++){float f=float(i);float a=f*2.4+.6;vec2 d=vec2(cos(a),sin(a));float k=.42*pow(1.72,f);vec2 w=(texture2D(tNoi,p*.017*(1.+f*.6)+f*.19).rg-.5)*4.2;float ph=dot(p+w,d)*k+uT*sqrt(k*9.8)*.55;s+=d*cos(ph)*(.115-.012*f);}
      s+=(texture2D(tNoi,p*.23+uT*vec2(-.02,.017)).rg-.5)*.16;return s;}
    void main(){vec3 r=vP-cameraPosition;float d=length(r);vec3 rd=r/d;vec2 s=slope(vP.xz)*mix(1.,.45,smoothstep(20.,120.,d));vec3 n=normalize(vec3(s.x,-1.,s.y));
     float c=dot(-rd,n);vec3 t=refract(rd,n,1.333);vec3 refl=reflect(rd,n);vec3 below=waterCol(vec3(refl.x,-abs(refl.y)*.35,refl.z))*vec3(.50,.98,1.16);vec3 col;
     float F=1.;vec3 sky=vec3(0.);if(dot(t,t)>.0){float ct=abs(t.y);F=.02+.98*pow(1.-ct,4.);float s1=max(dot(normalize(t),normalize(vec3(.42,.80,.36))),0.);vec3 ld=mix(vec3(1.,.94,.78),vec3(.42,.56,.86),uNight);sky=mix(mix(vec3(.55,.95,1.10),vec3(.25,.70,1.05),smoothstep(.1,.9,ct))*1.25,mix(vec3(.10,.24,.52),vec3(.05,.13,.36),smoothstep(.1,.9,ct)),uNight)+ld*(5.*pow(s1,mix(70.,140.,uNight))+1.1*pow(s1,9.)*(1.-.62*uNight));}
     col=mix(sky,below,clamp(F,0.,1.));
     vec3 k=min(texture2D(tCau,vP.xz*.030+uT*vec2(.008,.004)).rgb,texture2D(tCau,vP.xz*.023-uT*vec2(.005,.009)).rgb);col+=k*vec3(.45,.95,1.)*1.25*(.30+.70*(1.-F))*(1.-.70*uNight);
     col+=pingAt(vP).rgb*1.5;gl_FragColor=vec4(fogIt(col,vP),1.);}` });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 5; return M;
})();
