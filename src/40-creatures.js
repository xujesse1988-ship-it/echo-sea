// ───────────────────────── 大型生物：游动形变 + 行为 ─────────────────────────
// uS: x 相位, y 幅度, z 额外（开合/张嘴/点亮…）, w 随机
const HERO_FILL = `c+=alb*vAmT*.30*ao;`;
const KIND = {
  calf: { local: `float k=smoothstep(.55,-1.55,p.z);float a_=uS.x-(.9-p.z)*1.15;p.y+=sin(a_)*k*k*.42*uS.y;p.z+=.0;if(aX.x>0.){float f=sin(uS.x*.9+.6)*.55*uS.y+.12;p.y+=aX.x*aX.x*f*.55;p.z-=aX.x*.10*f;}p.x+=uS.w*k*k*.5;`, surf: `sss=.18;spec=.30;gl=26.;tq=vL.zy*.6+vL.x*.4;`, post: `c+=alb*vec3(.34,.33,.34)*uFillC*(.4+.6*ao);{float e_=step(.8,vX.y),h_=step(.3,vX.y)*step(vX.y,.7);c+=mix(vec3(.22,.95,1.),vec3(1.,.70,.22),uGold)*e_*(uS.z*(1.2+.7*sin(uT*2.2+vL.z*5.))+pg.a*3.);c=mix(c,vec3(1.15),h_);}`, uni: () => ({ uGold: { value: 0 }, uFillC: { value: 1 } }), fp: 'uniform float uGold,uFillC;' },
  turtle: { local: `if(aX.x>0.){float w=aX.x;if(aX.y<.5){p.y+=(sin(uS.x)*.52+.05)*w*uS.y;p.z+=cos(uS.x)*.26*w*uS.y;}else{p.y+=sin(uS.x+2.)*.10*w;p.z+=cos(uS.x+2.)*.10*w;}}`, surf: `spec=.35;gl=30.;sss=.1;tq=vL.xz*.8+vL.y;`, post: HERO_FILL },
  manta: { local: `float w=aX.x;float a_=uS.x-w*1.5;p.y+=(sin(a_)*1.05*w*w+.12*w)*uS.y;p.z-=.10*w*w*cos(a_);if(p.z<-1.05){float k=(-1.05-p.z);p.y+=sin(uS.x-k*1.4)*.10*k;p.x+=sin(uS.x*.5-k)*.08*k;}`, surf: `spec=.25;gl=20.;sss=.35;tq=vL.xz*.3;`, post: HERO_FILL },
  mantaL: { same: 'manta' },
  hammer: { local: `float k=smoothstep(1.7,-1.9,p.z);p.x+=sin(uS.x+p.z*1.25)*.36*k*k*uS.y+uS.w*k*k*.5;`, surf: `spec=.3;gl=22.;tq=vL.zy*.4;`, post: HERO_FILL },
  dolphin: { local: `float k=smoothstep(.7,-1.2,p.z);p.y+=sin(uS.x+p.z*1.6)*.26*k*k*uS.y;`, surf: `spec=.6;gl=34.;tq=vL.zy*.5;`, post: HERO_FILL },
  mola: { local: `if(aX.x>0.)p.x+=sin(uS.x)*.42*aX.x*aX.x;`, surf: `spec=.3;tq=vL.zy*.7;`, post: HERO_FILL },
  whaleshark: { local: `float k=smoothstep(2.6,-4.6,p.z);p.x+=sin(uS.x+p.z*.62)*.62*k*k*uS.y;`, surf: `spec=.25;tq=vL.zy*.2;if(vX.y>.5&&N.y>-.4){vec2 q=vec2(vL.z*1.55,(abs(N.x)>.55?vL.y*1.7:vL.x*1.7));vec2 c_=floor(q)+.5;float h=h11(c_.x*7.1+c_.y*13.7);float r_=length(q-c_-(vec2(h,h11(h*91.))-.5)*.35);alb=mix(alb,vec3(.86,.93,.97),smoothstep(.24+.06*h,.17,r_)*.85*vX.y);}`, post: HERO_FILL },
  octopus: { local: `if(aX.x>0.){float a=aX.y*6.28318,w=aX.x;vec2 d=vec2(sin(a),cos(a)),t_=vec2(d.y,-d.x);float cu=uS.z;float r_=dot(p.xz,d);float wv=sin(uS.x+a*2.3-w*5.);p.y+=wv*.16*w*(1.-cu*.5)+cu*w*w*.9;p.xz+=t_*(sin(uS.x*.7+a*3.1-w*4.)*.30*w+w*w*.35*sin(a*5.));p.xz-=d*r_*w*cu*.55;p.y-=(1.-cu)*0.02;}else{float b=1.+.035*sin(uS.x*.8)*smoothstep(.4,1.1,p.y);p*=vec3(b,1./b,b);}`, surf: `sss=.25;spec=.45;gl=26.;tq=vL.xz*1.1+vL.y*.8;alb=mix(alb,alb*vec3(.45,.35,.75)*1.3,uS.w);`, post: HERO_FILL },
  angler: { local: `if(aX.x>.5){float a=uS.z*.55;vec2 q=p.yz-vec2(-.12,-.30);p.yz=vec2(-.12,-.30)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));}float k=smoothstep(.2,-1.8,p.z);p.x+=sin(uS.x+p.z*1.6)*.30*k*k*uS.y;if(p.y>.9){p.x+=sin(uS.x*.4+p.z)*.12*(p.y-.9);}`, surf: `spec=.55;gl=16.;tq=vL.zy*.9+vL.x;`, post: `c+=mix(vec3(1.,.72,.25),vec3(1.,.25,.12),uS.w)*step(.9,vX.y)*7.;c+=alb*.10*vec3(.5,.7,1.);` },
  clam: { local: `{float s=aX.x>.5?1.:-.35;float a=-uS.z*.62*s;vec2 q=p.yz-vec2(0.,-.60);p.yz=vec2(0.,-.60)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));if(aX.y>.5)p.y+=sin(uT*1.3+p.x*4.)*.03;}`, surf: `spec=.2;tq=vL.xz*.6;if(vX.y>.5){sss=.35;spec=.7;gl=18.;emi=alb*.10;}else{alb*=.82+.3*texture2D(tNoi,vL.xz*.7).g;}`, post: `c+=vec3(1.,.72,.3)*uS.w*smoothstep(1.2,.1,length(vL.xz))*(vX.y>.5?.9:.5);` + HERO_FILL },
  nautilus: { local: `if(aX.x>0.)p.xy+=vec2(sin(uS.x*2.+p.x*30.),cos(uS.x*1.7+p.y*30.))*.05*aX.x;`, surf: `spec=.7;gl=36.;sss=.2;tq=vL.zy*2.;`, post: HERO_FILL },
  seahorse: { local: `if(aX.x>0.)p.z+=sin(uT*22.+p.y*30.)*.02*aX.x;p.x+=sin(uS.x+p.y*2.)*.02;`, surf: `spec=.35;tq=vL.zy*2.;`, post: HERO_FILL },
  dumbo: { local: `if(aX.x>0.){if(aX.y>.5)p.y+=sin(uS.x)*.26*aX.x;else p.y+=sin(uS.x*.8-aX.x*2.+atan(p.x,p.z)*2.)*.09*aX.x;}`, surf: `sss=.6;spec=.3;tq=vL.xz*1.4+vL.y;`, post: `c+=alb*.10;` },
  crab: { local: `if(aX.x>0.)p.y+=max(0.,sin(uS.x*3.+aX.y*18.+sign(p.x)*1.5))*.07*aX.x*uS.y;`, surf: `spec=.5;gl=30.;tq=vL.xz*3.;`, post: HERO_FILL },
};
function creature(k, scene, s = 1) {
  const K0 = KIND[k], K = K0.same ? KIND[K0.same] : K0, u = { value: V4(R0() * 20, 1, 0, 0) }, uni = { uS: u, ...(K.uni ? K.uni() : {}) }, m = mat({ name: k, side: THREE.DoubleSide, noflip: 0, uni, vp: 'uniform vec4 uS;', fp: 'uniform vec4 uS;' + (K.fp || ''), local: K.local, surf: K.surf, post: K.post, ...(K.o || {}) }), M = new THREE.Mesh(A.mesh(K.mesh || k), m); M.scale.setScalar(s); M.S = u.value; M.uni = uni; M.kind = k; M.frustumCulled = false; M.rotation.order = 'YXZ'; M.name = k; scene.add(M); return M;
}
// 沿闭合路线巡游的动物
const Animals = [];
class Rover {
  constructor(scene, k, path, o = {}) { Object.assign(this, { spd: 2, beat: 3, size: 1, amp: 1, bank: 1, phase: R0(), avoid: 0, far: 130 }, o); this.k = k; this.m = creature(k, scene, this.size); this.cv = new THREE.CatmullRomCurve3(path.map(p => V3(...p)), true, 'catmullrom', .5); this.L = this.cv.getLength(); this.u = this.phase; this.pos = V3(); this.yaw = 0; this.pit = 0; this.roll = 0; this.fear = 0; this.off = V3(); this.cv.getPointAt(this.u % 1, this.pos); this.m.position.copy(this.pos); Animals.push(this); }
  update(dt, cam, G) {
    const sp = this.spd * (1 + this.fear * 1.6) * (this.pause ? 0 : 1); this.u = (this.u + dt * sp / this.L) % 1; this.cv.getPointAt(this.u, _v); this.cv.getTangentAt(this.u, _w); const p = G ? G.pos : null; this.fear = damp(this.fear, 0, .7, dt);
    if (p && this.shy) { _u.copy(_v).add(this.off).sub(p); const d = _u.length(); if (d < this.shy) { this.off.addScaledVector(_u.normalize(), dt * (this.shy - d) * 1.4); this.fear = max(this.fear, .5); } } this.off.multiplyScalar(exp(-dt * .35)); _v.add(this.off); _v.y = min(_v.y, -.5);
    this.vel = this.vel || V3(); _u.copy(_v).sub(this.pos).multiplyScalar(1 / max(dt, 1e-3)); this.vel.lerp(_u, 1 - exp(-dt * 3)); this.pos.copy(_v); const v = this.vel.lengthSq() > .01 ? this.vel : _w; const y = atan2(v.x, v.z), pt = atan2(v.y, hypot(v.x, v.z)), dy = angDiff(this.yaw, y); this.yaw += dy * (1 - exp(-dt * 2.5)); this.pit = damp(this.pit, clamp(pt, -.9, .9), 2.5, dt); this.roll = damp(this.roll, clamp(-dy * 1.6 * this.bank, -.7, .7), 2, dt);
    const m = this.m, d = this.pos.distanceTo(cam.position); m.visible = d < this.far && this.vis !== false; this.dist = d; m.position.copy(this.pos); m.rotation.set(-this.pit, this.yaw, this.roll); m.S.x += dt * this.beat * (1 + this.fear); m.S.y = this.amp * (1 + this.fear * .5); m.S.w = this.steerW ? clamp(-dy, -1, 1) : m.S.w;
  }
}

// ── 水母：伞盖收缩 + 触手飘带，加性发光。整群一次绘制 ──
function jellyGeo(q, o = {}) {
  const pos = [], nor = [], ax = [], idx = []; const add = (P, N, w, e, r) => { pos.push(...P); nor.push(...N); ax.push(w, e, r); return pos.length / 3 - 1; };
  const sg = q ? 12 : 24, rg = q ? 5 : 9; for (let j = 0; j <= rg; j++) for (let i = 0; i <= sg; i++) { const t = j / rg, a = i / sg * TAU, th = t * 1.72, R = sin(min(th, PI / 2)) * (th > PI / 2 ? 1 - (th - PI / 2) * .5 : 1), y = cos(th) * .72; add([cos(a) * R, y, sin(a) * R], [cos(a) * sin(th), cos(th), sin(a) * sin(th)], 0, t, a / TAU); if (i < sg && j < rg) { const k = j * (sg + 1) + i; idx.push(k, k + 1, k + sg + 1, k + 1, k + sg + 2, k + sg + 1); } }
  // 触手：窄条带。e=2+沿长度，r=角度
  const ten = o.ten || 14, sN = q ? 5 : 12, tn = q ? ceil(ten / 2) : ten; for (let i = 0; i < tn; i++) { const a = i / tn * TAU; let pr; for (let j = 0; j <= sN; j++) { const t = j / sN; const l = add([cos(a) * .88, -.12, sin(a) * .88], [cos(a), 0, sin(a)], -1, 2 + t, a / TAU), r = add([cos(a) * .88, -.12, sin(a) * .88], [cos(a), 0, sin(a)], 1, 2 + t, a / TAU); if (pr) idx.push(pr[0], pr[1], l, pr[1], r, l); pr = [l, r]; } }
  // 口腕：中央四条宽褶带。e=4+沿长度
  const oN = o.oral ?? 4, oS = q ? 5 : 12; for (let i = 0; i < oN; i++) { const a = (i + .5) / oN * TAU; let pr; for (let j = 0; j <= oS; j++) { const t = j / oS; const l = add([cos(a) * .16, .1, sin(a) * .16], [cos(a), 0, sin(a)], -1, 4 + t, a / TAU), r = add([cos(a) * .16, .1, sin(a) * .16], [cos(a), 0, sin(a)], 1, 4 + t, a / TAU); if (pr) idx.push(pr[0], pr[1], l, pr[1], r, l); pr = [l, r]; } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('jA', new THREE.Float32BufferAttribute(ax, 3)); g.setIndex(idx); return g;
}
class Jellies {
  // o:{n, c:[x,y,z], R:[..], size:[a,b], cols, len, oral, kind}
  constructor(scene, o) {
    Object.assign(this, { far: 110, len: 3.2, bright: 1 }, o); const g = jellyGeo(o.q, o), n = o.n, r = rng(o.seed || n * 13 + 5), a = new Float32Array(n * 4), b = new Float32Array(n * 4); this.P = []; for (let i = 0; i < n; i++) { let x, y, z; if (o.at) [x, y, z] = o.at[i]; else { const an = r() * TAU, d = sqrt(r()); x = o.c[0] + cos(an) * d * o.R[0]; z = o.c[2] + sin(an) * d * o.R[2]; y = o.c[1] + (r() * 2 - 1) * o.R[1]; } const s = mix(o.size[0], o.size[1], pow(r(), 2)), c = LV(o.cols[floor(r() * o.cols.length)]); a.set([x, y, z, s], i * 4); b.set([c.x, c.y, c.z, r()], i * 4); this.P.push(V3(x, y, z)); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; this.ctr = o.c ? V3(...o.c) : this.P[0].clone(); this.rad = o.R ? max(...o.R) : 8;
    const m = SM({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, uniforms: { ...U, uJ: { value: V4(this.len, this.bright, o.ruff ?? .22, o.tw ?? .018) } }, vertexShader: `attribute vec3 jA;attribute vec4 iA,iC;varying vec3 vP,vN,vJ;varying vec4 vI;uniform vec4 uJ;uniform vec3 uSubP;${GLSL.pars}${GLSL.ping}
      void main(){vI=iC;vJ=jA;float s=iC.w*6.2832,T=uT*(1.25+.5*iC.w)/(.6+.4*sqrt(iA.w));float pu=sin(T+s);float cn=.5+.5*pu;cn=cn*cn;vec3 p=position,n=normal;float t=jA.y;
       vec3 C=iA.xyz+vec3(sin(uT*.11+s)*2.2,sin(uT*.17+s*2.)*1.6+.10*sin(T+s-1.2),cos(uT*.13+s*1.4)*2.2);
       if(t<=1.){float k=t*t;p.xz*=1.-cn*.30*k;p.y+=cn*.16*(1.-k)-.10*k*cn;p.xz*=1.+.045*sin(atan(p.z,p.x)*8.)*smoothstep(.6,1.,t);}
       else{float L=t<4.?t-2.:t-4.;float ln=uJ.x*(t<4.?1.:.78)*(.75+.5*fract(iC.w*7.+jA.z*3.));float a=jA.z*6.2832;vec2 d=vec2(cos(a),sin(a));float w=(t<4.?uJ.w:uJ.z*(1.-L*.75)*(.6+.4*sin(L*26.+a*3.)))*jA.x;p.xz=d*((t<4.?.88:.15)*(1.-cn*.26)*(1.-L*(t<4.?.35:.0)));p.y=-.10-L*ln;float q=T+s-L*3.4;p.x+=(sin(q+a)*.22+sin(uT*.5+s+L*2.)*.35)*L;p.z+=(cos(q*.9+a)*.22+cos(uT*.43+s+L*2.2)*.35)*L;if(t>=4.)p.xz+=d*sin(L*20.+uT*1.5+a)*.07;p.xz+=vec2(-d.y,d.x)*w;}
       vec3 P=C+p*iA.w;vec3 e=P-uSubP;P+=normalize(e)*1.6*exp(-dot(e,e)*.05);vP=P;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader: `varying vec3 vP,vN,vJ;varying vec4 vI;uniform vec4 uJ;uniform float uSil;${GLSL.pars}${GLSL.ping}${GLSL.fog}
      void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float t=vJ.y,pg=pingAt(vP).a;vec3 c;float a;float nv=abs(dot(N,V));vec3 hot=mix(vI.rgb,vec3(1.),.45);
       if(t<=1.){float f=pow(1.-nv,1.7);float ra=pow(.5+.5*cos(vJ.z*6.2832*16.),10.)*smoothstep(.25,.9,t);float rg=smoothstep(.90,1.,t);float go=smoothstep(.10,.03,abs(length(vec2(cos(vJ.z*25.133)*.13+.0,t-.36))-.13))*step(t,.62);c=vI.rgb*(.10+.75*f+.30*ra)+hot*(rg*.9+go*.75);a=.10+.35*f+.2*rg+.15*go;}
       else if(t<4.){float L=t-2.;c=hot*(1.-L)*.85*(.6+.4*sin(L*60.-uT*3.));a=.3*(1.-L);}
       else{float L=t-4.;float e=abs(vJ.x);c=mix(vI.rgb,hot,smoothstep(.5,1.,e))*(1.-L*.85)*(.35+.45*smoothstep(.6,1.,e));a=.32*(1.-L);}
       float pu=.75+.35*sin(uT*1.4+vI.a*20.);c*=uJ.y*pu*(1.+2.2*pg);
       vec3 r=vP-cameraPosition;float d=length(r);vec3 T=exp(-uFogK*d);gl_FragColor=vec4(c*T+waterCol(r/d)*(1.-T)*a,a);if(uSil>.5){a=min(.92,a*6.);gl_FragColor=vec4(vec3(.010,.050,.085)*a,a);}}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 12; this.m.name = 'jelly'; scene.add(this.m);
  }
  update(dt, cam) { this.m.visible = this.vis !== false && this.ctr.distanceTo(cam.position) < this.far + this.rad; }
}
