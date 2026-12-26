// ───────────────────────── 实例化植物与岩石：逐株剔除 + 两级细节 ─────────────────────────
// 每株 14 个浮点：iA 位置+缩放 / iB 四元数 / iC 颜色+随机种子 / iD 高度拉伸+环境遮蔽
class Field {
  constructor(name, n, o) {
    Object.assign(this, { name, n, far: 95, lod: 15, fade: 10, ...o }); this.a = new Float32Array(n * 4); this.b = new Float32Array(n * 4); this.c = new Float32Array(n * 4); this.d = new Float32Array(n * 2); this.on = true; this.hide = null; this.L = [];
    const M_ = A.man.mesh, names = [name + '0', M_[name + '1'] ? name + '1' : name + '0']; if (M_[name + '2']) names.push(name + '2');
    names.forEach((k, l) => { const s = A.mesh(k), g = new THREE.InstancedBufferGeometry(); for (const q of ['position', 'normal', 'aC', 'aX']) g.setAttribute(q, s.attributes[q]); g.setIndex(s.index); if (!l) this.R = s.boundingSphere.radius, this.cy = s.boundingSphere.center.y; const at = {}; for (const [q, w] of [['iA', 4], ['iB', 4], ['iC', 4], ['iD', 2]]) { at[q] = new THREE.InstancedBufferAttribute(new Float32Array(n * w), w); at[q].setUsage(THREE.DynamicDrawUsage); g.setAttribute(q, at[q]); } g.instanceCount = 0; const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.name = name; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; this.L.push({ g, m, at, k: 0 }); });
  }
  set(i, x, y, z, s, q, c, seed, ys = 1, ao = 1) { this.a.set([x, y, z, s], i * 4); this.b.set(q, i * 4); this.c.set([c[0], c[1], c[2], seed], i * 4); this.d.set([ys, ao], i * 2); return this; }
  add(scene) { for (const l of this.L) scene.add(l.m); return this; }
  update(cam, pl, q, above = 0) { // pl：视锥六个平面；q：质量系数（缩短细节距离）；above < 0：顶端在水下的跳过
    const L0 = this.L[0], L1 = this.L[1], L2 = this.L[2]; for (const l of this.L) l.k = 0; if (this.on) {
      const { a, b, c, d, n, R, cy } = this, cx = cam.x, cY = cam.y, cz = cam.z, far = this.far * q.far, f2 = far * far, fade = this.fade, H = this.hide;
      for (let i = 0; i < n; i++) {
        const o = i * 4, s = a[o + 3]; if (s <= 0 || (H && H[i]) || above < 0 && a[o + 1] < -.7) continue; const x = a[o], ys = this.ys ? d[i * 2] : 1, y = a[o + 1] + cy * s * ys, z = a[o + 2], dx = x - cx, dy = y - cY, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz, r = R * s * max(1, ys); if (d2 > (far + r) * (far + r)) continue;
        let out = false; for (let k = 0; k < 24; k += 4) if (pl[k] * x + pl[k + 1] * y + pl[k + 2] * z + pl[k + 3] < -r) { out = true; break; } if (out) continue;
        const D = sqrt(d2); if (!this.big && D > 34 + 62 * r) continue; const e = (D - r) / (this.lod * q.lod * (this.big ? 1 : .55 + .45 * s)), l = e < 1 ? L0 : L2 && e > 2.5 ? L2 : L1, k = l.k++, k4 = k * 4, A_ = l.at.iA.array, B_ = l.at.iB.array, C_ = l.at.iC.array, D_ = l.at.iD.array; A_[k4] = x; A_[k4 + 1] = a[o + 1]; A_[k4 + 2] = z; A_[k4 + 3] = s * min(1, (far + r - D) / fade, this.big ? 1 : (34 + 62 * r - D) / 6); for (let j = 0; j < 4; j++) { B_[k4 + j] = b[o + j]; C_[k4 + j] = c[o + j]; } D_[k * 2] = d[i * 2]; D_[k * 2 + 1] = d[i * 2 + 1];
      }
    }
    for (const l of this.L) { l.g.instanceCount = l.k; l.m.visible = l.k > 0; if (l.k) for (const q in l.at) { const t = l.at[q]; t.clearUpdateRanges(); t.addUpdateRange(0, l.k * t.itemSize); t.needsUpdate = true; } }
  }
}
const Fields = []; const plane6 = new Float32Array(24), _fr = new THREE.Frustum();
// air：水面以上那一遍，只有伸出水面的石柱和浮冰要更新
Fields.air = cam => { _fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); _fr.planes.forEach((p, i) => plane6.set([p.normal.x, p.normal.y, p.normal.z, p.constant], i * 4)); for (const f of Fields) if (f.air) f.update(cam.position, plane6, { far: 5, lod: 1.4 }, f.air); };
Fields.update = (cam, q) => { _fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); _fr.planes.forEach((p, i) => plane6.set([p.normal.x, p.normal.y, p.normal.z, p.constant], i * 4)); for (const f of Fields) f.update(cam.position, plane6, q); };

// 摆动：水流 + 潜艇经过时的推挤 + 声呐波经过时的一颤
const SWAY = `float w_=aX.x;if(w_>0.){float ph=seed*6.283+iA.x*.21+iA.z*.17;P+=vec3(sin(uT*1.05+ph+p.y*uSway.y+p.x*uSway.w),.12*sin(uT*1.7+ph+p.z*uSway.w),cos(uT*.86+ph*1.3+p.y*uSway.y+p.z*uSway.w))*uSway.x*w_*scl;
 vec3 d_=P-uSubP;float q_=dot(d_,d_);P+=normalize(d_+vec3(0.,.001,0.))*exp(-q_*.10)*w_*uSway.z;for(int i=0;i<${NPING};i++){float s_=uPingC[i].a;if(s_>0.){vec3 e_=P-uPing[i].xyz;float x_=uPing[i].w-length(e_);P+=normalize(e_)*exp(-x_*x_*.12)*s_*w_*uSway.z*.8;}}}`;
const FLORA_FP = `uniform vec4 uSp;uniform vec4 uEm;uniform sampler2D tMaze;`;
const FLORA_SURF = `
 vec3 tc=vI.rgb;alb=mix(alb*tc,mix(tc,vec3(1.),uSp.x*.8),vX.y*uSp.x);sss=uSp.y;spec=uSp.z;tq=vL.xz*.55+vL.y*vec2(.41,.33)+vI.a;
 #if PAT==1
  vec3 an=abs(normalize(vL*vec3(1.,1.6,1.)+1e-4));an=pow(an,vec3(4.));an/=an.x+an.y+an.z;float mz=texture2D(tMaze,vL.zy*1.15).r*an.x+texture2D(tMaze,vL.xz*1.15).r*an.y+texture2D(tMaze,vL.xy*1.15).r*an.z;float g_=smoothstep(.25,.62,mz);alb*=mix(.36,1.18,g_);alb=mix(alb,alb*vec3(.8,1.1,.7),1.-g_);ao*=mix(.72,1.,g_);
 #elif PAT==2
  float pd=texture2D(tNoi,vec2(vL.x+vL.z*.6,vL.y+vL.z*.4)*1.7).b;float nd=smoothstep(9.,3.,distance(P,cameraPosition));alb*=1.+(smoothstep(.42,.16,pd)-.35)*.55*nd;
 #elif PAT==3
  float st=sin(vL.y*42.+sin(atan(vL.x,vL.z)*3.)*1.5);alb*=.90+.16*st;
 #endif
`;
const SPEC = { // sway:[幅度,沿高度相位,推挤,触手散乱] sp:[枝尖发白,透光,高光] em:[常亮,声呐余辉,呼吸,流动]
  stagA: { pat: 2, sp: [.75, .22, .10] }, stagB: { pat: 2, sp: [.75, .22, .10] }, stagC: { pat: 2, sp: [.8, .22, .10] }, tableA: { pat: 2, sp: [.8, .30, .08], far: 105 }, tableB: { pat: 2, sp: [.8, .30, .08], far: 110 }, brain: { pat: 1, sp: [0, .10, .10] }, finger: { pat: 2, sp: [.7, .3, .12] }, lettuce: { ds: 1, sp: [.85, .55, .10], pat: 2 }, leather: { sp: [.7, .35, .08], sway: [.05, 1, .10, 1] }, tubes: { ds: 1, sp: [.4, .35, .12], pat: 3 }, barrel: { ds: 1, sp: [.35, .15, .06], pat: 3 },
  carnation: { sp: [.75, .65, .15], sway: [.07, 1.2, .22, 1.5] }, anem: { sp: [.8, .7, .2], sway: [.085, 2, .30, 6], em: [.02, .25, 0, 0] }, fanA: { ds: 1, sp: [.35, .7, .05], sway: [.07, .8, .30, .5], far: 105 }, fanB: { ds: 1, sp: [.35, .7, .05], sway: [.07, .8, .30, .5], far: 105 }, whip: { sp: [.6, .5, .1], sway: [.14, 1, .5, 0] }, crinoid: { ds: 1, sp: [.3, .6, .05], sway: [.05, 2, .25, 5], far: 60 }, grass: { ds: 1, sp: [.5, .8, .1], sway: [.16, 1.5, .5, 1], far: 58 }, kelplow: { ds: 1, sp: [.4, .7, .25], sway: [.16, 1.2, .5, 1.5], far: 75 },
  star: { sp: [.6, .1, .1], far: 40 }, urchin: { sp: [.4, .1, .3], far: 45 }, gardeneel: { sp: [0, .2, .1], sway: [.05, 2, .0, 0], far: 55, eel: 1, lod: 9 },
  bell: { ds: 1, sp: [.3, .5, .1], sway: [.10, .8, .4, .3], em: [1.5, 3.4, .35, 0], far: 90, lod: 13, big: 1 }, willow: { ds: 1, sp: [0, .2, .1], sway: [.09, .35, .7, .4], em: [1.35, 3.2, .3, 1], far: 125, lod: 26, big: 1 }, shroom: { ds: 1, sp: [.3, .8, .15], sway: [.05, .5, .25, .3], em: [1.1, 2.8, .35, 0], far: 110, lod: 14 }, pen: { ds: 1, sp: [.3, .6, .1], sway: [.09, 1, .4, .3], em: [1.2, 3.0, .2, 1], far: 75, lod: 12 }, spiral: { ds: 1, sp: [.4, .6, .1], sway: [.02, 1, .0, .3], em: [1.0, 2.4, .2, 0], far: 70, lod: 11, shy: 1 }, riftia: { ds: 1, sp: [.2, .4, .1], sway: [.05, 1, .3, .6], em: [.10, .5, 0, 0], far: 70, shy: .5 },
};
function buildFlora(scene, maze) {
  const F = A.man.flora || {}; for (const k in F) {
    const S = SPEC[k] || {}, n = F[k], bin = A.bin('fl_' + k), sw = S.sway || [0, 0, 0, 0], em = S.em || [0, 0, 0, 0], kelp = k.startsWith('kelp') && k != 'kelplow'; let m;
    if (kelp) m = kelpMat(); else m = mat({ name: k, inst: 1, side: S.ds ? THREE.DoubleSide : THREE.FrontSide, defs: { PAT: S.pat || 0 }, uni: { uSway: { value: V4(...sw) }, uSp: { value: V4(...(S.sp || [0, 0, 0]), 0) }, uEm: { value: V4(...em) }, tMaze: { value: maze } }, vNeedPing: 1, vp: 'uniform vec4 uSway;',
      local: S.eel ? `float near_=distance(iA.xyz,uSubP);float hid=smoothstep(13.,6.5,near_+seed*2.5);for(int i=0;i<${NPING};i++)hid=max(hid,uPingC[i].a*step(distance(iA.xyz,uPing[i].xyz),uPing[i].w)*smoothstep(26.,16.,distance(iA.xyz,uPing[i].xyz)));p.y-=hid*.80;p.y=max(p.y,-.12);` : S.shy ? `float near_=distance(iA.xyz,uSubP);float hid=smoothstep(9.,4.,near_+seed*1.5)*${S.shy.toFixed(2)};float up_=smoothstep(.40,.50,p.y);p.xz*=1.-hid*.85*up_;p.y=mix(p.y,min(p.y,.42+(p.y-.42)*.12),hid*up_);` : '',
      world: sw[0] ? SWAY : '', fp: FLORA_FP, surf: FLORA_SURF, post: em[0] ? `float bz=.75+.25*sin(uT*1.3+vI.a*31.);float fl=mix(1.,.45+.9*pow(.5+.5*sin(vL.y*2.6-uT*2.2+vI.a*9.),3.),uEm.w*.8);c+=mix(vI.rgb,vec3(1.),smoothstep(.75,1.,vX.y)*.35)*vX.y*vX.y*(uEm.x*mix(1.,bz,uEm.z)*fl+uEm.y*pg.a);` : (S.sp && S.sp[0] ? `c+=vI.rgb*pg.a*.10*(.3+vX.y);c+=vI.rgb*(.05+.95*vX.y*vX.y)*uNight*${k == 'grass' || k == 'kelplow' ? '.10' : '.34'}*(.7+.3*sin(uT*.8+vI.a*31.));` : '') });
    const f = new Field(k, n, { mat: m, far: S.far || (kelp ? 135 : 92), lod: S.lod || (kelp ? 26 : 12), big: S.big || kelp, ys: kelp, order: em[0] ? 1 : 0 }), a = A.p16(bin.o, n, 5), b = A.p8(bin.o + n * 10, n, 8), I8 = new Int8Array(b.buffer), rr = rng(n * 7 + k.length);
    for (let i = 0; i < n; i++) { const q = [0, 1, 2, 3].map(j => I8[i * 8 + j] / 127), l = hypot(...q) || 1, c = [4, 5, 6].map(j => pow(b[i * 8 + j] / 255, 2) * 1.5), X = a[i * 5] / 65535 * 660 - 330, Z = a[i * 5 + 2] / 65535 * 660 - 330; f.set(i, X, a[i * 5 + 1] / 65535 * 660 - 330 + Places.dh(X, Z), Z, Places.clear(X, Z) ? 0 : a[i * 5 + 3] / 65535 * 16, q.map(v => v / l), c, rr(), a[i * 5 + 4] / 65535 * 4, mix(.30, 1, b[i * 8 + 7] / 255)); }
    f.add(scene); Fields.push(f); Fields[k] = f;
  }
}
// 巨藻：叶片透光发金绿，整株随涌浪摇曳
function kelpMat() {
  return mat({ name: 'kelp', inst: 1, side: THREE.DoubleSide, vNeedPing: 1, vp: 'uniform vec4 uSway;', uni: { uSway: { value: V4(1, 1, 1.6, 1) } },
    world: `float h_=p.y;float ph=seed*6.283+iA.x*.045+iA.z*.05;float k_=pow(clamp(h_/38.,0.,1.),1.25);P.x+=(sin(uT*.42+ph-h_*.045)*2.3+sin(uT*.95+ph*2.-h_*.11)*.5)*k_;P.z+=(cos(uT*.35+ph*1.4-h_*.05)*1.7+sin(uT*.8+ph*3.-h_*.13)*.4)*k_;float lf=aX.y;P+=vec3(sin(uT*1.4+h_*1.7+ph),sin(uT*1.1+h_*2.3)*.8,cos(uT*1.25+h_*1.9+ph))*.20*lf*lf;P.y=min(P.y,-.25-.25*lf);
     vec3 d_=P-uSubP;float q_=dot(d_,d_);P+=normalize(d_+vec3(0.,0.,.001))*exp(-q_*.06)*1.7;for(int i=0;i<${NPING};i++){float s_=uPingC[i].a;if(s_>0.){vec3 e_=P-uPing[i].xyz;float x_=uPing[i].w-length(e_);P+=normalize(e_)*exp(-x_*x_*.10)*s_*.7;}}`,
    surf: `sss=1.15;spec=.35;gl=20.;alb*=mix(vec3(1.),vI.rgb,.6)*1.15;tq=vL.xz*.8+vL.y*.23;`, post: `c+=alb*vSunC*pow(max(dot(-V,uSun),0.),5.)*1.6*vX.y;` });
}
// 岩石：底色 + 两种附着物 + 顶面沉积 + 棱角
const REGC = [['#5f5a66', '#9a4a68', '#5a4a86'], ['#5e5866', '#a84c70', '#5f4c92'], ['#75705a', '#8a7a2e', '#5f7f3a'], ['#6f7680', '#6d8a72', '#8a6a4a'], ['#7d8a90', '#4f9a86', '#7fa05a'], ['#4a4670', '#5a3fae', '#2f7a9a'], ['#3c4256', '#2f5f78', '#5a4a80']];
const rockUni = { uRk: { value: REGC.map(r => LV(r[0])) }, uPa: { value: REGC.map(r => LV(r[1])) }, uPb: { value: REGC.map(r => LV(r[2])) } };
function rockMat(o = {}) {
  return mat({ name: 'rock', inst: 1, rawD: 1, uni: rockUni, vp: 'varying float vRg;', world: 'vRg=iD.x;vL=p*scl;' + (o.world || ''), vend: '', fp: `varying float vRg;uniform vec3 uRk[7],uPa[7],uPb[7];`,
    surf: `int rg=int(vRg+.5);float v=alb.r*2.3;vec3 an=pow(abs(N),vec3(3.));an/=an.x+an.y+an.z;vec3 nx=texture2D(tNoi,vL.zy*.17).rgb,ny=texture2D(tNoi,vL.xz*.17).rgb,nz=texture2D(tNoi,vL.xy*.17).rgb;vec3 tx=nx*an.x+ny*an.y+nz*an.z;vec3 ty=texture2D(tNoi,(vL.xy+vL.z)*.52).rgb;
     alb=uRk[rg]*(.42+v*.62)*(.72+.56*tx.b)*(.80+.4*ty.g);float a1=smoothstep(.56,.70,vX.x+(tx.g-.5)*.42),a2=smoothstep(.58,.72,vX.y+(ty.r-.5)*.40);alb=mix(alb,uPa[rg]*(.55+.6*v),a1*.62);alb=mix(alb,uPb[rg]*(.5+.6*v),a2*.60);
     float tp=smoothstep(.55,.9,N.y+(tx.r-.5)*.4);alb=mix(alb,alb*1.25+vec3(.05,.05,.04),tp*.6);alb*=vI.rgb;
     vec2 e=vec2(.014,0.);vec3 g=vec3(texture2D(tNoi,vL.zy*.23+e.xy).b-texture2D(tNoi,vL.zy*.23-e.xy).b,texture2D(tNoi,vL.xz*.23+e.xy).b-texture2D(tNoi,vL.xz*.23-e.xy).b,texture2D(tNoi,vL.xy*.23+e.xy).b-texture2D(tNoi,vL.xy*.23-e.xy).b);N=normalize(N+g*.75);tq=vL.xz*.09+vL.y*vec2(.07,.11);spec=.06;` });
}
function buildSolids(scene) {
  const S = A.man.solids || {}, m = rockMat(); for (const k in S) { if (KIT_MAT[k]) continue; const L = S[k], n = L.length, small = k.startsWith('rock'), f = new Field(k, n, { mat: m, far: small ? 95 : 150, lod: small ? 16 : 38, big: !small, fade: small ? 8 : 6, order: -1 }); L.forEach((t, i) => { _e.set(t[3], t[4], t[5]); _q.setFromEuler(_e); f.set(i, t[0], t[1], t[2], t[6], [_q.x, _q.y, _q.z, _q.w], [t[7], t[8], t[9]], (i * .618) % 1, t[10], 1); }); f.add(scene); Fields.push(f); Fields[k] = f; }
}
const KIT_MAT = {};
