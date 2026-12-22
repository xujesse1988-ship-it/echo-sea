// ───────────────────────── 鱼群：整群位置由顶点着色器推算，会绕开潜艇、被声呐惊起 ─────────────────────────
// 模式 0 = 在礁石周围徘徊；1 = 沿闭合路线成队游动；2 = 沙丁鱼风暴（漩涡）
const PATN = 28;
const FISHP = { // 花纹：z 尾→头 -0.5..0.5，y 高度；fin=1 为鳍
  anthias: `alb=mix(vec3(1.,.30,.10),vec3(1.,.16,.34),smoothstep(-.05,.1,y));alb=mix(alb,vec3(.70,.18,.75),smoothstep(.30,.48,z)*.6);if(fin>.5)alb=mix(vec3(1.,.42,.12),vec3(.75,.2,.9),vS.y);`,
  clown: `alb=vec3(1.,.24,.02);float b=min(min(abs(z-.24-.05*cos(y*9.)),abs(z+.02-.06*smoothstep(-.1,.1,y))),abs(z+.31))-vec3(.036).x;alb=mix(vec3(.95),mix(vec3(.02),alb,smoothstep(.006,.020,b)),smoothstep(-.004,.004,b));if(fin>.5){float e=smoothstep(.55,.9,vX.x/.3);alb=mix(vec3(1.,.28,.02),vec3(.03),e*step(.01,vX.x));}`,
  tang: `if(vS.y<.5){alb=vec3(.02,.13,.85);float k=smoothstep(.020,.035,abs(length(vec2((z+.02)*.75,y-.06))-.15));k=min(k,smoothstep(.015,.03,abs(y-.16+z*.12)+step(.2,z)*.02));alb=mix(vec3(.01,.012,.05),alb,k);alb=mix(alb,vec3(1.,.80,.02),smoothstep(-.33,-.40,z));if(fin>.5)alb=mix(alb,vec3(.01,.02,.15),.4);}else{alb=mix(vec3(1.,.78,.03),vec3(1.,.90,.25),smoothstep(-.1,.2,y));alb=mix(alb,vec3(1.),smoothstep(.02,.008,abs(y))*step(z,-.2)*.8);}`,
  idol: `alb=vec3(.98,.95,.85);alb=mix(alb,vec3(1.,.82,.12),smoothstep(.05,-.12,z)*step(-.24,z));float b=min(abs(z-.24)-.062,abs(z+.17)-.055);alb=mix(vec3(.02),alb,smoothstep(-.006,.006,b));if(z<-.34)alb=vec3(.03);if(z>.40)alb=mix(alb,vec3(1.,.55,.1),.8);if(fin>.5&&y>.38)alb=vec3(1.);`,
  angel: `float s=sin((y-z*.35)*88.);alb=mix(vec3(.03,.10,.62),vec3(1.,.82,.10),smoothstep(-.1,.35,s));alb=mix(alb,vec3(.02,.03,.12),smoothstep(.055,.035,abs(z-.35)));alb=mix(alb,vec3(.55,.78,.95),smoothstep(.40,.43,z));if(z<-.36)alb=vec3(1.,.80,.05);`,
  parrot: `alb=mix(vec3(.05,.70,.62),vec3(.10,.42,.85),smoothstep(-.1,.14,y));float sc=smoothstep(.2,.5,texture2D(tNoi,vec2(z,y)*3.2).b);alb=mix(alb,vec3(1.,.36,.55),(1.-sc)*.75);alb=mix(alb,vec3(1.,.62,.2),smoothstep(.36,.46,z)*.8);if(fin>.5)alb=mix(vec3(.1,.8,.9),vec3(1.,.3,.55),smoothstep(.3,.7,fract(vX.x*1.7)));`,
  sardine: `alb=mix(vec3(.86,.93,.97),vec3(.10,.28,.42),smoothstep(.015,.05,y));alb=mix(alb,vec3(.1,.2,.3),.6*smoothstep(.012,.006,abs(fract(z*9.)-.5)*.1)*step(abs(y-.012),.012));spec=2.2;gl=26.;`,
  jack: `alb=mix(vec3(.90,.94,.93),vec3(.22,.42,.50),smoothstep(.02,.14,y));alb=mix(alb,vec3(.95,.85,.3),smoothstep(.02,.008,abs(y-.02))*.6);if(fin>.5)alb=vec3(.85,.78,.30);spec=1.6;gl=30.;`,
  lantern: `alb=mix(vec3(.10,.12,.20),vec3(.03,.04,.09),smoothstep(-.05,.08,y));spec=.6;vec2 q=vec2(z*13.,(y+.055)*24.);float dt=length((fract(q)-.5)*vec2(1.,.9));float on=smoothstep(.30,.12,dt)*step(abs(y+.045),.048)*step(-.34,z)*step(z,.36);emi=vec3(.25,.85,1.)*on*(1.6+.9*sin(uT*3.+vS.x*40.));if(z>.27&&y>.0&&fin>.4&&fin<.6)emi+=vec3(.1,.35,.3);`,
  puffer: `alb=mix(vec3(1.,.94,.80),vec3(.85,.58,.20),smoothstep(-.02,.09,y+.02*sin(z*20.)));float sp=smoothstep(.30,.18,texture2D(tNoi,vec2(z,y+vL.x)*1.9).b);alb=mix(alb,vec3(.18,.09,.04),sp*smoothstep(.0,.08,y)*.85);if(fin>.6)alb=vec3(1.,.80,.35);`,
  lion: `float s=sin(z*70.+sin(y*30.)*1.2);alb=mix(vec3(.55,.05,.03),vec3(1.,.93,.86),smoothstep(-.1,.3,s));if(fin>.6){float r=sin(vX.x*62.);alb=mix(vec3(.62,.07,.04),vec3(1.,.90,.80),smoothstep(-.1,.3,r));}`,
};
const Schools = [];
class School {
  // o: {kind, n, mode, c, R, size, spd, path, len, alt, flee}
  constructor(scene, o) {
    Object.assign(this, { mode: 0, spd: 1, size: .3, flee: 3.2, len: .22, alt: 0, far: 95, sz: .25 }, o); const G2 = ['', '1'].map(l => { const s = A.mesh('f_' + o.kind + l), g = new THREE.InstancedBufferGeometry(); for (const q of ['position', 'normal', 'aC', 'aX']) g.setAttribute(q, s.attributes[q]); g.setIndex(s.index); return g; }); const r = rng(o.seed || (o.n * 31 + o.kind.length)), a = new Float32Array(o.n * 4), b = new Float32Array(o.n * 2); for (let i = 0; i < o.n; i++) { a.set([r(), r(), r(), r()], i * 4); b.set([r(), o.alt ? (r() < o.alt ? 1 : 0) : r()], i * 2); } const iA = new THREE.InstancedBufferAttribute(a, 4), iB = new THREE.InstancedBufferAttribute(b, 2); for (const g of G2) { g.setAttribute('sA', iA); g.setAttribute('sB', iB); g.instanceCount = o.n; } this.G2 = G2; this.c = V3(...(o.c || [0, 0, 0])); this.Rv = V3(...(o.R || [4, 2, 4])); this.head = o.phase || 0;
    const u = this.u = { uC: { value: this.c }, uR: { value: this.Rv }, uK: { value: V4(this.spd, this.size, this.flee, this.sz) }, uPath: { value: arr(PATN, () => V3()) }, uHead: { value: V4(0, this.len, 1, 0) }, uPuff: { value: 0 } };
    if (o.path) { const cv = new THREE.CatmullRomCurve3(o.path.map(p => V3(...p)), true, 'catmullrom', .5), P = cv.getSpacedPoints(PATN); for (let i = 0; i < PATN; i++) u.uPath.value[i].copy(P[i]); this.L = cv.getLength(); u.uHead.value.z = this.L; this.cv = cv; }
    const m = mat({ name: 'fish-' + o.kind, defs: { MODE: this.mode }, uni: u, vNeedPing: 1, vp: `attribute vec4 sA;attribute vec2 sB;uniform vec3 uC,uR,uPath[${PATN}];uniform vec4 uK,uHead;uniform float uPuff;varying vec2 vS;
      vec3 pathAt(float u){u=fract(u)*${PATN}.;int i=int(u);float f=u-float(i);int n=${PATN};vec3 a=uPath[(i+n-1)%n],b=uPath[i%n],c=uPath[(i+1)%n],d=uPath[(i+2)%n];return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);}
      vec3 fpos(float t){
      #if MODE==3
       /* 图鉴标本：原地悬停，头朝同一边 */return uC+uR*(sA.xyz-.5)*2.+vec3(0.,.03*sin(t*1.3+sA.w*6.),0.);
      #endif
       vec3 a=sA.xyz*6.2832;float s=uK.x*(.65+.7*sA.w);vec3 q;
      #if MODE==0
       q=uC+uR*vec3(sin(t*s*.31+a.x)*.72+sin(t*s*.83+a.y)*.28,sin(t*s*.23+a.z)*.62+sin(t*s*.61+a.x)*.22,cos(t*s*.29+a.y)*.72+cos(t*s*.71+a.z)*.28);
      #elif MODE==1
       float h=uHead.x+(t-uT)*uK.x/uHead.z-sA.x*uHead.y;vec3 c=pathAt(h);vec3 w=vec3(sin(t*.5+a.y)+.5*sin(t*1.1+a.x*2.),sin(t*.43+a.z)*.8+.3*sin(t*1.3+a.y),cos(t*.47+a.x+a.y)+.5*cos(t*.97+a.z*2.));vec3 e=vec3(sA.y-.5,sA.z-.5,sA.w-.5)*2.;e*=inversesqrt(max(dot(e,e),.3));float tp=.35+.65*sin(3.14*clamp(sA.x*.9+.06,0.,1.));q=c+(e*.8+w*.22)*uR*tp;
      #elif MODE==2
       float h=sA.y*2.-1.,br=.5+.5*sin(t*.23);float pf=mix(1.-.55*h*h,.45+.55*abs(sin(h*2.4+t*.31)),br);float rr=uR.x*pf*(.42+.58*sqrt(sA.z));float an=a.x+t*s*2.6/max(rr*.30+.9,.6)+h*1.4;q=uC+vec3(cos(an)*rr,h*uR.y+sin(an*2.+t*.4+a.y)*.5+.4*sin(t*.7+a.z),sin(an)*rr);q.xz+=vec2(sin(t*.21+h*1.7),cos(t*.17+h*1.9))*uR.x*.22;
      #else
       q=uC;
      #endif
       vec3 d=q-uSubP;float D=length(d);q+=d/max(D,.01)*uK.z*exp(-D*D/(uK.z*uK.z)*.9)*(1.+.5*sin(a.x*3.));
       {vec3 e=q-cameraPosition;float L=length(e);q+=e/max(L,.01)*(2.6+3.*uK.y)*exp(-L*L/(9.+10.*uK.y));}
       for(int i=0;i<${NPING};i++){float k=uPingC[i].a;if(k>0.){vec3 e=q-uPing[i].xyz;float x=uPing[i].w-length(e);if(x>0.)q+=normalize(e)*k*1.8*exp(-x*.18)*smoothstep(0.,2.5,x)*(.5+sA.w);}}
       return q;}`,
      local: `vS=sB;float sz=uK.y*(1.-uK.w+2.*uK.w*sB.x);${o.kind == 'puffer' ? 'float pf_=0.;{vec3 q0=fpos(uT);pf_=smoothstep(6.5,3.,distance(q0,uSubP));for(int i=0;i<' + NPING + ';i++){float x=uPing[i].w-distance(q0,uPing[i].xyz);if(x>0.)pf_=max(pf_,uPingC[i].a*smoothstep(0.,2.,x));}}float bd=smoothstep(-.34,-.1,p.z)*smoothstep(.50,.30,p.z)*step(aX.y,.45);p.xy*=1.+pf_*.95*bd;if(aX.y>.2&&aX.y<.3)p+=n*.05*pf_-n*.05*(1.-pf_);' : ''}
       float ph=uT*(7.+5.*uK.x)*(.8+.5*sA.w)/(.6+uK.y)+sA.x*50.;float tw=smoothstep(.35,-.7,p.z);p.x+=sin(ph+p.z*5.5)*.085*tw*tw+cos(ph)*.03*aX.x*tw;`,
      world: `vec3 P0=fpos(uT),P1=fpos(uT+.12),F=P1-P0;F.y*=.55;
      #if MODE==3
       F=vec3(.10*sin(uT*.6+sA.x*6.),.02,1.);
      #endif
       F=normalize(F+vec3(0.,0.,1e-5));vec3 R_=normalize(cross(vec3(0.,1.,0.),F)),U_=cross(F,R_);P=P0+(R_*p.x+U_*p.y+F*p.z)*sz;P.y=min(P.y,-.3);N=R_*n.x+U_*n.y+F*n.z;`,
      fp: 'varying vec2 vS;', surf: `float z=vL.z,y=vL.y,fin=vX.y;${FISHP[o.kind]}if(fin>.4&&fin<.6&&vC.r>.98){float k=length(vL.zy-vec2(0.));alb=vec3(.02);spec=2.;}sss=fin>.6?.7:.12;tq=vL.zy*.5+vS.x;float q_=dot(alb,vec3(.33));alb*=.92+.25*vS.x;spec+=.25;`,
      post: `c+=alb*vAmT*.35;` });
    this.m = new THREE.Mesh(G2[0], m); this.m.frustumCulled = false; this.m.name = 'fish'; scene.add(this.m); Schools.push(this);
  }
  update(dt, cam) { if (this.mode == 1) { this.head = (this.head + dt * this.spd / this.L) % 1; this.u.uHead.value.x = this.head; } const p = this.mode == 1 ? this.at(.5) : this.c, R = this.mode == 1 ? this.L * this.len * .5 + this.Rv.x : max(this.Rv.x, this.Rv.y, this.Rv.z), d = p.distanceTo(cam.position); this.m.visible = d < this.far + R && this.vis !== false; this.dist = d; const near = d - R < 2.5 + this.size * 6; this.m.geometry = this.G2[near ? 0 : 1]; const n = max(1, round(this.n * School.q)); this.G2[0].instanceCount = this.G2[1].instanceCount = n; }
  at(k, o = V3()) { return this.cv.getPointAt(((this.head - k * this.len) % 1 + 1) % 1, o); }
}
School.q = 1;
