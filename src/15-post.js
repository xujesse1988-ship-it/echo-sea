// ───────────────────────── 后期：体积光 → 泛光 → 合成调色；以及程序化贴图 ─────────────────────────
const FS = { cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene: new THREE.Scene() };
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); FS.mesh = new THREE.Mesh(g); FS.mesh.frustumCulled = false; FS.scene.add(FS.mesh); }
const fsMat = (fs, uni = {}, defs = {}, bad = null) => SM({ bad, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;' + fs, uniforms: uni, defines: defs, depthTest: false, depthWrite: false });
const blit = (r, m, t) => { FS.mesh.material = m; r.setRenderTarget(t || null); r.render(FS.scene, FS.cam); };

// 无缝噪声：R 大块明暗 / G 笔触 / B 胞格距离 / A 细颗粒
function makeNoise(r, n = 512) {
  const t = new THREE.WebGLRenderTarget(n, n, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  blit(r, fsMat(`float h(vec2 p){p=fract(p*vec2(.1031,.1130)+.071);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13+p.y*3.7);}
  vec2 h2(vec2 p){return vec2(h(p),h(p+17.7));}
  float vn(vec2 p,float k){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,k),b=mod(i+1.,k);return mix(mix(h(a),h(vec2(b.x,a.y)),f.x),mix(h(vec2(a.x,b.y)),h(b),f.x),f.y);}
  float fb(vec2 u,float k){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(u*k+float(i)*3.,k);a*=.5;k*=2.;}return s/.97;}
  float wo(vec2 p,float k){vec2 i=floor(p),f=fract(p);float m=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=h2(mod(i+g,k));m=min(m,length(g+o-f));}return m;}
  void main(){vec2 u=vUv;float a=fb(u,4.);vec2 w=vec2(fb(u+.31,5.),fb(u+.77,5.))-.5;
   /* 笔触：沿扰动方向拉长的条状噪声 */float b=vn(vec2(u.x*10.+w.x*5.,u.y*46.+w.y*9.),1e4);{float k1=vn(vec2(u.x*12.,u.y*40.)+floor(w*4.)*vec2(12.,40.),1e4);b=mix(fb(u+w*.22,9.),fb(vec2(u.x,u.y)+w.yx*.35,16.),.5);b=smoothstep(.28,.72,b);}
   gl_FragColor=vec4(smoothstep(.22,.78,a),b,wo(u*14.,14.),h(floor(u*512.)));}`), t); r.setRenderTarget(null); t.texture.anisotropy = 4; return t.texture;
}

const PU = { // 后期统一变量
  tS: { value: null }, tD: { value: null }, tV: { value: null }, tB: { value: null }, tAir: { value: null }, uIVP: { value: new THREE.Matrix4() }, uCam: { value: V3() }, uFwd: { value: V3() }, uNF: { value: V2(.12, 900) }, uLow: { value: V2() }, uRes: { value: V2() }, uJit: { value: 0 },
  uShaft: { value: 1 }, uBloom: { value: .46 }, uExp: { value: 1 }, uSat: { value: 1.14 }, uVig: { value: .34 }, uAber: { value: 0 }, uFade: { value: 1 }, uFadeC: { value: V3(0, .02, .04) }, uWob: { value: 0 }, uLine: { value: V4(0, 0, 0, 0) }, uFlash: { value: 0 }, uAsp: { value: 1.7 }, uDrops: { value: 0 }, uBreath: { value: 0 },
};
const DEPTH = `uniform sampler2D tD;uniform mat4 uIVP;uniform vec3 uCam;uniform vec2 uNF;
 vec3 wAt(vec2 u,float d){vec4 c=uIVP*vec4(u*2.-1.,d*2.-1.,1.);return c.xyz/c.w;}float linD(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
 float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
class Post {
  constructor(r) {
    this.r = r; this.q = { msaa: 4, steps: 14, low: 4, bloom: 5 }; const pick = (...k) => Object.fromEntries(k.map(n => [n, PU[n]]));
    // 体积光：沿视线积分“焦散 × 该深度阳光”，再加艇灯光锥与各处光源的光晕
    this.mVol = fsMat(`${DEPTH}${GLSL.pars}${GLSL.lut}uniform sampler2D tCau;uniform vec3 uFogT,uFogK,uLampC,uPLc[${NPL}],uHole;uniform vec4 uLamp,uLampD,uPL[${NPL}];uniform float uShaft,uHoleL,uJit;uniform vec4 uPing[${NPING}],uPingC[${NPING}];
     float shaft(vec3 p){vec2 q=p.xz-uSun.xz/uSun.y*p.y;float a=textureLod(tCau,q*.0140+uT*vec2(.0042,.0021),2.2).g,b=textureLod(tCau,q*.0098+vec2(.31,.72)-uT*vec2(.0025,.0036),1.6).g;return pow(a*b*7.8,2.0)*1.15;}
     void main(){float d=texture2D(tD,vUv).x;vec3 w=wAt(vUv,d),r=w-uCam;float L=length(r);vec3 rd=r/L;if(d>=.99999)L=130.;float t1=min(L,115.);if(rd.y>0.)t1=min(t1,-uCam.y/rd.y);t1=max(t1,0.);
      vec3 S=vec3(0.);float N=float(STEPS),j=fract(ign(gl_FragCoord.xy)+uJit),K=.020,E=1.-exp(-K*t1);float c=max(dot(rd,uSun),0.),ph=.17+.42*pow(c,3.)+.75*pow(c,12.);
      for(float i=0.;i<N;i++){float q=1.-E*(i+j)/N,t=-log(q)/K,ds=E/(K*q*N);vec3 p=uCam+rd*t;float dep=max(-p.y,0.);vec3 T=exp(-uFogK*t);
       float s=shaft(p);vec3 sl=lut(dep,0.);if(dep>60.&&uHoleL>0.){float hr=distance(p.xz,uHole.xy);float in_=smoothstep(118.,106.,hr)*smoothstep(-88.,-100.,p.y);sl=mix(sl,vec3(.16,.62,.78)*uHoleL*smoothstep(uHole.z+1.,uHole.z-11.,hr)*2.2,in_);s=mix(s,s*.7+.35,in_);}
       S+=sl*vec3(.20,.78,1.)*s*T*ph*uShaft*.0150*ds;
       if(uLamp.w>0.){vec3 l=p-uLamp.xyz;float D=max(length(l),1e-3);float k=smoothstep(uLampD.w-.01,uLampD.w+.10,dot(l/D,uLampD.xyz));S+=uLampC*k*uLamp.w*exp(-D*.05)/(1.+D*D*.03)*T*.0095*ds;}
      }
      for(int i=0;i<${NPL};i++){vec4 p=uPL[i];if(uPLc[i].r+uPLc[i].g+uPLc[i].b<=0.)continue;vec3 o=p.xyz-uCam;float b=dot(o,rd),h=sqrt(max(dot(o,o)-b*b,.02)+.12);float a=(atan((L-b)/h)-atan(-b/h))/h;float e=1.-smoothstep(p.w*.2,p.w*1.1,h);S+=uPLc[i]*a*e*.030*exp(-uFogK*max(b,0.));}
      gl_FragColor=vec4(min(S,vec3(12.)),1.);}`, { ...U, ...pick('tD', 'uIVP', 'uCam', 'uNF', 'uShaft', 'uJit') }, { STEPS: 14 }, 'vec4(0.,0.,0.,1.)');
    this.mVB = fsMat(`uniform sampler2D tV;${DEPTH}uniform vec2 uLow,uDir;void main(){float d0=linD(texture2D(tD,vUv).x);vec3 c=vec3(0.);float w=0.;for(int i=-3;i<=3;i++){vec2 u=vUv+uDir*float(i)/uLow;float d=linD(texture2D(tD,u).x),k=exp(-float(i*i)*.16)/(1.+abs(d-d0)*2.5/(1.+d0*.12));c+=texture2D(tV,u).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`, { ...pick('tD', 'uNF', 'uLow', 'uIVP', 'uCam'), tV: { value: null }, uDir: { value: V2(1, 0) } });
    this.mPre = fsMat(`uniform sampler2D tS,tV,tAir;uniform vec2 uLow;uniform vec4 uLine;/* 坏像素到这里为止：不挡住，它会被一级级放大成黑方块 */vec3 tap(vec2 u,float ab){vec3 c=ab>.5?texture2D(tAir,u).rgb:texture2D(tS,u).rgb;return bad_(c)?vec3(0.):clamp(c,0.,40.);}
     void main(){float ab=uLine.w>0.?step(uLine.x+uLine.z*(vUv.x-.5),vUv.y):0.;vec3 s=vec3(0.);float w=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 u=vUv+(vec2(x,y)-.5)/uLow*.5;vec3 c=tap(u,ab);float k=1./(1.+max(c.r,max(c.g,c.b)));s+=c*k;w+=k;}s=s/w+texture2D(tV,vUv).rgb*(1.-ab);float l=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s*smoothstep(1.05,3.0,l),1.);}`, { ...pick('tS', 'tAir', 'uLine'), tV: { value: null }, uLow: { value: V2() } }, {}, 'vec4(0.,0.,0.,1.)');
    this.mDn = fsMat(`uniform sampler2D tB;uniform vec2 uPx;void main(){vec3 c=texture2D(tB,vUv).rgb*.25;c+=(texture2D(tB,vUv+uPx*vec2(1,1)).rgb+texture2D(tB,vUv+uPx*vec2(-1,1)).rgb+texture2D(tB,vUv+uPx*vec2(1,-1)).rgb+texture2D(tB,vUv+uPx*vec2(-1,-1)).rgb)*.1875;gl_FragColor=vec4(c,1.);}`, { tB: { value: null }, uPx: { value: V2() } });
    this.mUp = fsMat(`uniform sampler2D tB,tA;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0.);c+=texture2D(tB,vUv+uPx*vec2(-1,1)).rgb+texture2D(tB,vUv+uPx*vec2(1,1)).rgb+texture2D(tB,vUv+uPx*vec2(-1,-1)).rgb+texture2D(tB,vUv+uPx*vec2(1,-1)).rgb;c+=2.*(texture2D(tB,vUv+uPx*vec2(0,1)).rgb+texture2D(tB,vUv+uPx*vec2(0,-1)).rgb+texture2D(tB,vUv+uPx*vec2(1,0)).rgb+texture2D(tB,vUv+uPx*vec2(-1,0)).rgb);c+=4.*texture2D(tB,vUv).rgb;gl_FragColor=vec4(texture2D(tA,vUv).rgb+c/16.*uK,1.);}`, { tB: { value: null }, tA: { value: null }, uPx: { value: V2() }, uK: { value: 1 } });
    this.mFin = fsMat(`uniform sampler2D tS,tV,tB,tAir,tNoi;uniform float uT,uBloom,uExp,uSat,uVig,uAber,uFade,uWob,uFlash,uAsp,uDrops;uniform vec3 uFadeC;uniform vec4 uLine;uniform vec2 uRes;
     vec3 ok(vec3 c){return bad_(c)?vec3(0.):c;}
     vec3 tone(vec3 x){x*=uExp;/* 保色的肩部压缩：先按亮度压，再轻微按通道压 */float l=max(max(x.r,x.g),x.b);vec3 a=x/(1.+l*.62)*1.10,b=1.-exp(-x*1.05);vec3 c=mix(a,b,.62);return clamp(c,0.,1.);}
     float line(float x){return uLine.x+uLine.z*(x-.5)+uLine.y*(.55*sin(x*uAsp*5.1+uT*1.3)+.30*sin(x*uAsp*11.7-uT*1.9)+.15*sin(x*uAsp*23.+uT*2.7));}
     void main(){vec2 u=vUv,q=u-.5;float under=1.;float ln=9.;if(uLine.w>0.){ln=line(u.x)-u.y;under=smoothstep(-.0012,.0012,ln);}
      vec2 wb=uWob*vec2(sin(u.y*17.+uT*2.1),cos(u.x*15.+uT*1.7))*.0035;
      vec2 us=u+wb;if(uLine.w>0.){us=vec2(u.x,u.y)+vec2(0.,.05*exp(-max(ln,0.)*26.))*step(0.,ln);}
      vec3 c;if(uAber>0.){vec2 o=q*dot(q,q)*uAber;c=vec3(texture2D(tS,us-o).r,texture2D(tS,us).g,texture2D(tS,us+o).b);}else c=texture2D(tS,us).rgb;
      c=ok(c)+ok(texture2D(tV,us).rgb);
      if(uLine.w>0.){vec2 ua=u;float up=max(-ln,0.);ua.y+=.018*exp(-up*60.);vec3 a=ok(texture2D(tAir,ua).rgb);c*=mix(1.,.72,exp(-max(ln,0.)*70.));c+=vec3(.55,.95,1.)*.35*exp(-max(ln,0.)*160.)*step(0.,ln);c=mix(a,c,under);c+=vec3(.85,1.,1.)*exp(-ln*ln*90000.)*.55;}
      c+=ok(texture2D(tB,us).rgb)*uBloom;
      c=mix(c,vec3(.75,.97,1.)*1.6,uFlash);
      float v=1.-uVig*smoothstep(.25,1.05,length(q*vec2(1.,.92))*1.5);c*=v;c=tone(c);
      float l=dot(c,vec3(.25,.62,.13));c=mix(vec3(l),c,uSat);/* 暗部偏靛、亮部偏暖，拉开冷暖 */c+=vec3(-.006,.000,.016)*(1.-smoothstep(.0,.45,l));c*=mix(vec3(1.),vec3(1.025,1.,.965),smoothstep(.5,1.,l));
      c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));c+=(texture2D(tNoi,gl_FragCoord.xy/512.+fract(uT*vec2(7.3,3.1))).a-.5)/170.;
      gl_FragColor=vec4(mix(c,uFadeC,uFade),1.);}`, { ...pick('tS', 'tV', 'tB', 'tAir', 'uBloom', 'uExp', 'uSat', 'uVig', 'uAber', 'uFade', 'uFadeC', 'uWob', 'uLine', 'uFlash', 'uAsp', 'uRes', 'uDrops'), uT: U.uT, tNoi: U.tNoi });
  }
  // 显卡支持的抗锯齿倍数：够 n 的最小一档（不少安卓显卡只有 4 倍，没有 2 倍）；完全不支持就是 0，硬要会黑屏
  ms(n) { if (!this.sm) { const g = this.r.getContext(); try { this.sm = [...g.getInternalformatParameter(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES)]; } catch (e) { this.sm = [4]; } } const up = this.sm.filter(k => k >= n); return n ? up.length ? min(...up) : max(0, ...this.sm) : 0; }
  size(w, h) { // 像素尺寸（已乘分辨率系数）
    w = max(2, w | 0); h = max(2, h | 0); const key = [w, h, this.q.msaa, this.q.low, this.q.bloom].join(); if (key == this.key) return; this.key = key; this.free();
    const H = THREE.HalfFloatType, T = (a, b, o = {}) => new THREE.WebGLRenderTarget(max(1, a | 0), max(1, b | 0), { type: H, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; this.S = T(w, h, { samples: this.ms(this.q.msaa), depthBuffer: true, depthTexture: dt });
    const lw = ceil(w / this.q.low), lh = ceil(h / this.q.low); this.V1 = T(lw, lh); this.V2 = T(lw, lh); this.B = []; let bw = w >> 1, bh = h >> 1; for (let i = 0; i < this.q.bloom; i++) { this.B.push([T(bw, bh), T(bw, bh)]); bw >>= 1; bh >>= 1; if (bw < 4 || bh < 4) break; }
    this.w = w; this.h = h; this.lw = lw; this.lh = lh; PU.uRes.value.set(w, h); PU.uAsp.value = w / h;
  }
  air() { if (!this.A) this.A = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: this.ms(this.q.msaa), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); return this.A; }
  dropAir() { if (this.A) { this.A.dispose(); this.A = null; } }
  free() { for (const t of [this.S, this.V1, this.V2, this.A, ...(this.B || []).flat()]) if (t) { t.depthTexture && t.depthTexture.dispose(); t.dispose(); } this.S = this.A = null; }
  // 场景已渲染到 this.S（以及可选的 this.A = 水面以上）
  run(cam, { water = 1, out = null } = {}) {
    const r = this.r, P = PU; P.uCam.value.copy(cam.position); P.uIVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); P.uNF.value.set(cam.near, cam.far); P.tS.value = this.S.texture; P.tD.value = this.S.depthTexture; P.uLow.value.set(this.lw, this.lh); P.uJit.value = 0;
    if (water) { this.mVol.defines.STEPS != this.q.steps && (this.mVol.defines.STEPS = this.q.steps, this.mVol.needsUpdate = true); blit(r, this.mVol, this.V1); const b = this.mVB.uniforms; b.tV.value = this.V1.texture; b.uDir.value.set(1, 0); blit(r, this.mVB, this.V2); b.tV.value = this.V2.texture; b.uDir.value.set(0, 1); blit(r, this.mVB, this.V1); } else { r.setRenderTarget(this.V1); r.setClearColor(0, 1); r.clear(); }
    P.tV.value = this.V1.texture; P.tAir.value = this.A ? this.A.texture : null; this.mPre.uniforms.tV.value = this.V1.texture; this.mPre.uniforms.uLow.value.set(this.B[0][0].width, this.B[0][0].height); blit(r, this.mPre, this.B[0][0]);
    const n = this.B.length; for (let i = 1; i < n; i++) { const s = this.B[i - 1][0]; this.mDn.uniforms.tB.value = s.texture; this.mDn.uniforms.uPx.value.set(1 / s.width, 1 / s.height); blit(r, this.mDn, this.B[i][0]); }
    let last = this.B[n - 1][0]; for (let i = n - 2; i >= 0; i--) { const u = this.mUp.uniforms; u.tB.value = last.texture; u.tA.value = this.B[i][0].texture; u.uPx.value.set(1 / last.width, 1 / last.height); u.uK.value = i > 0 ? .95 : .8; blit(r, this.mUp, this.B[i][1]); last = this.B[i][1]; }
    P.tB.value = last.texture; P.tAir.value = this.A ? this.A.texture : null; blit(r, this.mFin, out);
  }
}
