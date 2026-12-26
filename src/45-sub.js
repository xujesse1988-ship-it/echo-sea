// ───────────────────────── 潜艇「海螺号」与驾驶员米拉（外观与小动作） ─────────────────────────
const SUBU = { uCab: { value: 1 }, uLens: { value: 1 }, uFlap: { value: 0 }, tFace: { value: null }, uBlink: { value: 0 }, uHair: { value: V3() }, uPingK: { value: 0 }, uFill: { value: 1 }, uPa: { value: V3(.80, .082, .026) }, uPb: { value: V3(.955, .80, .56) } };
// 脸：画布手绘两份（睁眼 / 闭眼），按正面投影贴到头部。old：外婆，同一双眼睛，多几道笑纹
function faceTexture(old) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < 2; k++) {
    g.save(); g.translate(k * 512 + 256, 512); g.scale(1, -1); const ell = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); };
    for (const s of [-1, 1]) {
      const X = s * 98, Y = 250; if (old) { g.strokeStyle = 'rgba(170,96,70,.62)'; g.lineWidth = 4.5; for (const [a, b, c, d] of [[56, 26, 78, 40], [58, 10, 82, 12], [54, -8, 76, -18]]) { g.beginPath(); g.moveTo(X + s * a, Y + b); g.lineTo(X + s * c, Y + d); g.stroke(); } g.beginPath(); g.moveTo(s * 44, 186); g.quadraticCurveTo(s * 72, 158, s * 58, 118); g.stroke(); g.beginPath(); g.moveTo(X - 30, Y - 58); g.quadraticCurveTo(X, Y - 70, X + 32, Y - 56); g.stroke(); } let q = g.createRadialGradient(s * 128, 188, 2, s * 128, 188, 46); q.addColorStop(0, 'rgba(240,110,90,.55)'); q.addColorStop(1, 'rgba(240,110,90,0)'); g.fillStyle = q; ell(s * 128, 188, 48, 34); g.fill();
      if (!k) {
        g.save(); ell(X, Y, 43, 50); g.clip(); g.fillStyle = '#fffdf6'; g.fillRect(X - 60, Y - 60, 120, 120); q = g.createLinearGradient(0, Y + 46, 0, Y - 46); q.addColorStop(0, '#2a1710'); q.addColorStop(.45, '#5b3018'); q.addColorStop(1, '#c07a35'); g.fillStyle = q; ell(X - s * 4, Y - 1, 34, 45); g.fill(); if (old) { g.fillStyle = 'rgba(120,150,170,.30)'; ell(X - s * 4, Y - 1, 34, 45); g.fill(); } g.fillStyle = '#150b08'; ell(X - s * 4, Y + 4, 17, 25); g.fill(); g.fillStyle = 'rgba(40,20,20,.30)'; g.fillRect(X - 60, Y + 26, 120, 40); g.restore();
        g.fillStyle = '#fff'; ell(X - 14, Y + 20, 11.5, 14); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; ell(X + 13, Y - 20, 6, 8); g.fill();
        g.strokeStyle = '#2b1610'; g.lineWidth = 11; g.beginPath(); g.moveTo(X - 46, Y + 20); g.quadraticCurveTo(X - s * 4, Y + 74, X + 46, Y + 20); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(X + s * 44, Y + 24); g.lineTo(X + s * 58, Y + 34); g.stroke(); g.lineWidth = 3.5; g.strokeStyle = 'rgba(80,40,30,.6)'; g.beginPath(); g.moveTo(X - 26, Y - 47); g.quadraticCurveTo(X, Y - 55, X + 26, Y - 47); g.stroke();
      } else { g.strokeStyle = '#2b1610'; g.lineWidth = 10; g.beginPath(); g.moveTo(X - 42, Y + 4); g.quadraticCurveTo(X, Y - 26, X + 42, Y + 4); g.stroke(); }
      if (old && !k) { g.fillStyle = '#f0bd9c'; g.beginPath(); g.moveTo(X - 60, Y + 70); g.lineTo(X + 60, Y + 70); g.lineTo(X + 48, Y + 22); g.quadraticCurveTo(X, Y + 44, X - 48, Y + 22); g.closePath(); g.fill(); g.strokeStyle = '#4a3026'; g.lineWidth = 9; g.beginPath(); g.moveTo(X - 47, Y + 18); g.quadraticCurveTo(X, Y + 46, X + 47, Y + 18); g.stroke(); }
      g.strokeStyle = old ? '#c9c3bd' : '#6b3a24'; g.lineWidth = 9; g.beginPath(); g.moveTo(X - s * 34, Y + 90); g.quadraticCurveTo(X + s * 4, Y + 106, X + s * 40, Y + 88); g.stroke();
    }
    g.strokeStyle = '#a8432f'; g.lineWidth = 6.5; g.beginPath(); if (old) { g.moveTo(-38, 128); g.quadraticCurveTo(0, 96, 38, 128); } else { g.moveTo(-25, 122); g.quadraticCurveTo(0, 102, 25, 122); } g.stroke(); g.strokeStyle = 'rgba(214,120,90,.7)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-6, 176); g.quadraticCurveTo(2, 169, 8, 176); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t;
}
// 舱内暖光：只照亮驾驶舱里的东西
// 主角补光：让红漆在蓝水里依然鲜亮；金属再叠一层环境反射
const HERO = `if(uAbove<.5){c+=alb*vec3(.42,.36,.32)*uFill*(.35+.65*ao)*(.7+.3*N.y);}{vec3 r_=reflect(-V,N);vec3 e_=uAbove>.5?mix(uAirH,vec3(.35,.62,1.),clamp(r_.y,0.,1.)):waterCol(r_)*1.5;float fr_=.05+.5*pow(clamp(1.-dot(N,V),0.,1.),4.);
#ifdef METAL
c+=e_*mix(vec3(fr_*.5),alb*1.1,mt)*mix(.4,1.,ao);
#endif
}`;
const CABIN = `{vec3 l_=vL_-vec3(0.,1.45,.55);float k_=exp(-dot(l_,l_)*.9)*uCab;c+=alb*vec3(1.,.74,.42)*k_*(.45+.55*max(dot(nL_,normalize(-l_)),0.))*ao;}`;
const CABV = 'varying vec3 vL_,nL_;uniform mat4 uTo;', CABW = 'vL_=(uTo*vec4(p,1.)).xyz;nL_=mat3(uTo)*n;';
class Sub {
  constructor(scene) {
    SUBU.tFace.value = faceTexture(); const root = this.root = new THREE.Group(), body = this.body = new THREE.Group(); root.add(body); scene.add(root); this.t = 0; this.blink = 2; this.head = V3(); this.lights = 0; this.kick = 0;
    const base = { uni: { ...SUBU }, fp: 'uniform float uCab,uLens,uPingK,uFill;uniform vec3 uPa,uPb;varying vec3 vL_,nL_;' }, uTo = () => ({ value: new THREE.Matrix4() });
    const metal = `float em=smoothstep(.9,.94,vX.y);float lum=dot(alb,vec3(.33));float br_=smoothstep(.12,.30,alb.r-alb.b)*step(alb.b,.20)*step(.22,alb.r)*step(alb.g,alb.r*.80)*step(.38,alb.g/max(alb.r,.01));spec=mix(.25,.55,br_);gl=mix(30.,38.,br_);float mt=br_;tq=vL.xy*.9+vL.z*vec2(.7,.5);`;
    const paintZone = `float ck=length((vL-vec3(0.,.86,.46))/vec3(.76,.80,.80));if(vX.x>.02&&ck>1.035){mt=0.;float z=vL.z,ln=-.16+.42*pow(smoothstep(.2,-2.2,z),1.4)+.045*sin(z*1.7+.4)+.10*smoothstep(.9,1.6,z);float y=vL.y-ln,fw=fwidth(vL.y)*.8+.0015;vec3 rd=uPa,cr=uPb,wh=vec3(1.,.94,.84);alb=mix(cr,rd,smoothstep(-fw,fw,y));alb=mix(alb,wh,smoothstep(.055+fw,.055-fw,abs(y-.02)));alb=mix(alb,vec3(.10,.42,.44),smoothstep(.013+fw,.013-fw,abs(y+.075)));float ch=texture2D(tNoi,vL.zy*.55+vL.x*.2).b;alb*=.90+.16*smoothstep(.1,.4,ch);float pn=smoothstep(.010,.004,abs(vL.z-.42))*step(vL.y,.2)+smoothstep(.010,.004,abs(vL.z+1.12));alb*=1.-.35*clamp(pn,0.,1.);spec=.42;gl=52.;}else if(vX.x>.02){alb=vec3(.245,.095,.038);mt=0.;}`;
    const M = (k, o) => { const u = uTo(), m = mat({ name: k, ...base, ...o, defs: o.surf.includes('float mt=') ? { METAL: 1 } : {}, uni: { ...base.uni, uTo: u, ...(o.uni || {}) }, vp: CABV + (o.vp || ''), world: CABW + (o.world || ''), post: HERO + CABIN + (o.post || '') }), q = new THREE.Mesh(A.mesh(o.geo || k), m); q.frustumCulled = false; q.toB = u.value; return q; };
    const emis = `c=mix(c,alb*(1.1+2.6*uLens*step(.99,vX.y)+.6*uCab),em);`;
    this.hull = M('sub', { surf: metal + paintZone, post: emis }); this.frameM = M('subFrame', { surf: metal, post: emis }); this.prop = M('subProp', { surf: metal, side: THREE.DoubleSide }); this.prop.position.set(0, .22, -2.52);
    this.finL = M('subFin', { surf: metal, side: THREE.DoubleSide }); this.finR = M('subFin', { surf: metal, side: THREE.DoubleSide }); this.finL.position.set(.98, -.16, .22); this.finR.position.set(-.98, -.16, .22); this.finR.scale.x = -1;
    this.horn = M('subHorn', { surf: metal, post: `c=mix(c,vec3(.6,.95,1.)*(1.+5.*uPingK),em);` }); this.horn.position.set(.40, .90, -.66); this.horn.rotation.set(-.10, .16, -.12); this.mast = M('subMast', { surf: metal, side: THREE.DoubleSide, post: emis, world: `P+=vec3(sin(uT*3.1+p.z*9.),.25*cos(uT*2.6+p.z*8.),0.)*aX.x*.16;` }); this.mast.position.set(-.10, .88, -1.32);
    this.wheel = M('subWheel', { surf: metal }); this.wheel.position.set(0, .66, .53); this.wheel.rotation.x = -.45;
    const soft = `spec=.12;gl=20.;tq=vL.xy*2.1+vL.z*1.3;sss=.15;`, girlU = 'uniform sampler2D tFace;uniform float uBlink;';
    this.girl = M('girl', { surf: soft, side: THREE.DoubleSide, world: `P+=vec3(sin(uT*3.7+p.z*22.)*.05,sin(uT*3.1+p.z*17.)*.03,0.)*aX.x;` }); this.girl.position.set(0, .34, .10);
    const H = this.headG = new THREE.Group(); H.position.set(0, .34 + .515, .115); this.face = M('girlHead', { fp: base.fp + girlU, surf: soft + `if(vX.x>.5){vec2 fu=vec2(vL.x/.26+.5,vL.y/.26);if(fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.){vec4 f=texture2D(tFace,vec2(fu.x*.5+step(.5,uBlink)*.5,fu.y));vec3 fc=f.rgb/max(f.a,.001);alb=mix(alb,fc*fc,f.a*smoothstep(.05,.3,nL2.z));}}`, vp: 'varying vec3 nL2;', world: 'nL2=n;' }); this.face.material.fragmentShader = this.face.material.fragmentShader.replace('uniform vec3 uSubP;', 'uniform vec3 uSubP;varying vec3 nL2;');
    this.hair = M('girlHair', { surf: soft + 'spec=.35;gl=14.;', world: `P+=vec3(sin(uT*2.3+p.x*20.),0.,cos(uT*1.9+p.z*18.))*aX.x*.012;`, post: `c=mix(c,alb*1.6+vec3(.1,.35,.4),step(.2,vX.y)*.35);` }); H.add(this.face, this.hair);
    body.add(this.hull, this.frameM, this.prop, this.finL, this.finR, this.horn, this.mast, this.wheel, this.girl, H); this.parts = [this.hull, this.frameM, this.prop, this.finL, this.finR, this.horn, this.mast, this.wheel, this.girl, this.face, this.hair];
    // 玻璃：边缘反光 + 两道窗形高光
    this.glass = new THREE.Mesh(A.mesh('subGlass'), SM({ transparent: true, depthWrite: false, uniforms: { ...U, ...SUBU }, vertexShader: `varying vec3 vP,vN,vL;void main(){vL=normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `varying vec3 vP,vN,vL;uniform sampler2D tNoi,tCau;uniform float uCab;${GLSL.pars}${GLSL.ping}${GLSL.fog}void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float nv=clamp(dot(N,V),0.,1.),f=pow(1.-nv,3.2);vec3 r=reflect(-V,N);vec3 e=uAbove>.5?mix(uAirH,vec3(.35,.62,1.),clamp(r.y,0.,1.)):waterCol(r)*1.6;vec3 c=e*(.05+.95*f);float s=max(dot(r,uSun),0.);c+=vec3(1.,.97,.9)*(pow(s,90.)*2.2+pow(s,12.)*.12)*(uAbove>.5?1.4:.8);
      float w1=smoothstep(.02,.0,abs(vL.x*.8+vL.y*.6-.70)-.045)*smoothstep(.1,.35,vL.y)*step(0.,vL.x);c+=vec3(.9,1.,1.)*w1*.22;c+=vec3(1.,.72,.38)*uCab*.05*f;float a=clamp(.06+f*.62+w1*.2,0.,.9);gl_FragColor=vec4(fogIt(c/max(a,.05),vP),a);}` })); this.glass.renderOrder = 20; this.glass.frustumCulled = false; body.add(this.glass);
    root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  }
  // s：{speed, turn, climb, thrust, look:世界坐标注视点, dark}
  animate(dt, s) {
    this.t += dt; const t = this.t; this.prop.rotation.z -= dt * (2.5 + s.thrust * 26); const fl = sin(t * (1.7 + abs(s.thrust) * 1.6)) * (.16 + .10 * abs(s.thrust)); this.finL.rotation.set(0, .28 + s.turn * .30, -.30 + fl - s.climb * .35); this.finR.rotation.set(0, -.28 + s.turn * .30, .30 - fl + s.climb * .35);
    this.wheel.rotation.z = damp(this.wheel.rotation.z, -s.turn * 1.1, 6, dt); this.kick = damp(this.kick, 0, 4.5, dt); const k = 1 + this.kick * .28; this.horn.scale.set(k, 1 + this.kick * .12, k); SUBU.uPingK.value = this.kick;
    this.body.position.y = sin(t * .9) * .05; this.body.rotation.z = damp(this.body.rotation.z, s.turn * .38 + sin(t * .7) * .02, 3, dt); this.body.rotation.x = sin(t * .8 + 1) * .015;
    // 视线：看向目标，否则随转向
    let hy = -(-s.turn) * .55, hp = -s.climb * .25; if (s.look) { this.body.updateWorldMatrix(true, false); _v.copy(s.look); this.body.worldToLocal(_v).sub(this.headG.position); hy = clamp(atan2(_v.x, _v.z), -1.25, 1.25); hp = clamp(-atan2(_v.y, hypot(_v.x, _v.z)), -.5, .5); } this.head.x = damp(this.head.x, hp, 4, dt); this.head.y = damp(this.head.y, hy, 4, dt); this.headG.rotation.set(this.head.x, this.head.y, sin(t * 1.1) * .03 + this.head.y * -.08, 'YXZ');
    this.blink -= dt; SUBU.uBlink.value = this.blink < .13 ? 1 : 0; if (this.blink < 0) this.blink = 1.6 + R0() * 3.5;
    this.lights = damp(this.lights, s.dark, 2, dt); SUBU.uLens.value = .25 + this.lights; SUBU.uCab.value = .45 + .85 * this.lights; SUBU.uFill.value = 1.05 - .72 * this.lights;
    for (const p of this.parts) { p.toB.identity(); let q = p; while (q && q !== this.body) { q.updateMatrix(); p.toB.premultiply(q.matrix); q = q.parent; } }
  }
}
