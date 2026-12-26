// ───────────────────────── 共享着色：分层水色 / 焦散 / 声呐波 / 灯光 / 手绘感 ─────────────────────────
const NPL = 6, NPING = 3, NBLOB = 4;
const arr = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const U = {
  uT: { value: 0 }, uSun: { value: V3(.34, .90, .28).normalize() },
  tLUT: { value: null }, tCau: { value: null }, tNoi: { value: null },
  uFogT: { value: V3() }, uFogM: { value: V3() }, uFogB: { value: V3() }, uFogK: { value: V3(.03, .016, .013) }, uGlow: { value: 1 },
  uCauK: { value: 1 }, uTintA: { value: V3(1, 1, 1) }, uRim: { value: 1 },
  uPing: { value: arr(NPING, () => V4()) }, uPingC: { value: arr(NPING, () => V4()) },
  uLamp: { value: V4() }, uLampD: { value: V4(0, 0, 1, .82) }, uLampC: { value: V3(1, .9, .7) },
  uPL: { value: arr(NPL, () => V4(0, 0, 0, 1)) }, uPLc: { value: arr(NPL, () => V3()) },
  uBlob: { value: arr(NBLOB, () => V4(0, -999, 0, 0)) },
  uSubP: { value: V3(0, -1e3, 0) }, uSubV: { value: V3() },
  uAbove: { value: 0 }, uHole: { value: V3(-14, -34, 29) }, uHoleL: { value: 0 },
  uAirS: { value: V3(1, .95, .85) }, uAirA: { value: V3(.5, .7, .95) }, uAirG: { value: V3(.3, .4, .4) }, uAirH: { value: V3(.7, .85, .95) }, uGloA: { value: 0 }, uSil: { value: 0 }, uNight: { value: 0 },
};
const GLSL = {};
// ── 防黑块 ── GLSL 里负数的 pow、零向量的 normalize、atan(0,0) 都是“结果未定义”。电脑上多半没事，手机显卡会算出 NaN（坏值），
// 只要一个坏像素，经过泛光放大就是一大块黑方块。例如 1.-abs(dot(N,V))，两个单位向量的点积会因为舍入略大于 1，底数就成了负数。
// 所以着色器一律用 SM 创建：自动换成下面的安全版本，输出前再检查一次。坏值按位判断，因为手机的编译器可能把 isnan 优化掉。
GLSL.safe = `
float pow_(float x,float y){return pow(max(x,1e-5),y);}vec3 pow_(vec3 x,vec3 y){return pow(max(x,vec3(1e-5)),y);}
vec2 norm_(vec2 v){return v*inversesqrt(max(dot(v,v),1e-12));}vec3 norm_(vec3 v){return v*inversesqrt(max(dot(v,v),1e-12));}
float atan_(float k){return atan(k);}float atan_(float y,float x){return atan(y,abs(x)+abs(y)<1e-6?1e-6:x);}
bool bad_(vec3 c){float s=c.r+c.g+c.b;return isnan(s)||(floatBitsToUint(s)&0x7f800000u)==0x7f800000u;}
`;
// bad：算出坏值时改用的颜色，透明材质用全透明；传 null 则不检查输出
const SM = ({ bad = 'vec4(0.)', ...o }) => {
  const fix = s => GLSL.safe + s.replace(/\b(pow|atan)\(/g, '$1_(').replace(/\bnormalize\(/g, 'norm_('); let f = fix(o.fragmentShader);
  if (bad) { if (!f.includes('void main(){')) throw new Error('SM: no "void main(){" in the fragment shader'); f = f.replace('void main(){', 'void main_(){') + `void main(){main_();vec4 c=gl_FragColor;gl_FragColor=bad_(c.rgb+c.a)?${bad}:vec4(min(vec3(60.),max(vec3(0.),c.rgb)),min(1.,max(0.,c.a)));}`; }
  return new THREE.ShaderMaterial({ ...o, vertexShader: fix(o.vertexShader), fragmentShader: f });
};
GLSL.pars = `
uniform float uT,uAbove,uNight;uniform vec3 uSun;
vec3 rotQ(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`;
// 顶点阶段：按所在深度查表取阳光与环境色
GLSL.lut = `uniform sampler2D tLUT;vec3 lut(float d,float r){vec3 t=textureLod(tLUT,vec2(clamp(d/256.,0.,1.)*.9921875+.00390625,(r+.5)*.25),0.).rgb;return t*t*4.;}`;
GLSL.ping = `
uniform vec4 uPing[${NPING}],uPingC[${NPING}];
/* rgb：波前光圈；a：扫过之后的余辉 */
vec4 pingAt(vec3 P){vec3 c=vec3(0.);float g=0.;for(int i=0;i<${NPING};i++){float s=uPingC[i].a;if(s<=0.)continue;float d=distance(P,uPing[i].xyz),x=uPing[i].w-d;float on=step(0.,x),y=max(x,0.);
 float f=smoothstep(-.7,0.,x)*exp(-y*1.5)*1.5+on*exp(-y*.15)*pow(.5+.5*cos(y*1.9),7.)*.42;float k=s*exp(-d*.016);c+=uPingC[i].rgb*f*k;g=max(g,on*exp(-y*.050)*s);}return vec4(c,g);}
`;
GLSL.fog = `
uniform vec3 uFogT,uFogM,uFogB,uFogK,uAirH,uAirS;uniform float uGlow;
/* 无穷远处的水色：上亮下暗，朝太阳方向有一团光 */
vec3 waterCol(vec3 rd){float u=rd.y;vec3 c=mix(uFogM,uFogT,smoothstep(.02,1.,u)*.85+.15*smoothstep(-.1,.35,u));c=mix(c,uFogB,smoothstep(.10,-.75,u));float s=max(dot(rd,uSun),0.);return c+uFogT*uGlow*(.22*pow(s,3.)+.55*pow(s,14.));}
vec3 fogIt(vec3 c,vec3 P){vec3 r=P-cameraPosition;float d=max(length(r),1e-3);r/=d;if(uAbove>.5){float f=1.-exp(-d*.00055);return mix(c,uAirH+uAirS*.18*pow(max(dot(r,uSun),0.),6.),f*.9);}vec3 T=exp(-uFogK*d);return c*T+waterCol(r)*(1.-T);}
`;
GLSL.lit = `
uniform sampler2D tCau,tNoi;uniform float uCauK,uRim;uniform vec3 uTintA,uLampC,uAirA,uAirG;uniform vec4 uLamp,uLampD,uPL[${NPL}],uBlob[${NBLOB}];uniform vec3 uPLc[${NPL}],uHole;uniform float uHoleL,uGloA;
varying vec3 vSunC,vAmT,vAmB;
/* 焦散：两层贴图取小，RGB 自带色散 */
vec3 caustic(vec3 P){vec2 q=(P.xz-uSun.xz/uSun.y*P.y);float l=clamp(-P.y*.035,0.,2.6);vec3 a=textureLod(tCau,q*.092+uT*vec2(.017,.010),l).rgb,b=textureLod(tCau,q*.071+vec2(.37,.61)-uT*vec2(.012,.019),l).rgb;return min(a,b)*3.0;}
float shadowBlob(vec3 P){float s=1.;for(int i=0;i<${NBLOB};i++){vec4 b=uBlob[i];if(b.w<=0.||P.y>b.y-.05)continue;float h=b.y-P.y;vec2 c=b.xz+uSun.xz/uSun.y*-h;float r=b.w*(1.+h*.05);s*=1.-smoothstep(r*1.25,r*.25,distance(P.xz,c))*.62*exp(-h*.045);}return s;}
/* tq：手绘感用的贴图坐标 */
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 alb,float ao,float sun,float sss,float spec,float gl,vec2 tq){
 vec3 br=texture2D(tNoi,tq).rgb;float nl=dot(N,uSun);
 alb*=.86+.30*br.g;alb=mix(alb,alb*vec3(1.10,.97,.86),(br.r-.35)*.8);
 float d=smoothstep(-.18,.62,nl+(br.g-.5)*.34);vec3 col;
 if(uAbove>.5){vec3 am=mix(uAirG,uAirA,N.y*.5+.5);col=alb*(uAirS*3.1*d*sun+am*ao*1.05)+uAirS*spec*pow(max(dot(N,normalize(uSun+V)),0.),gl)*d*2.;col+=pow(clamp(1.-dot(N,V),0.,1.),4.)*uAirA*.35*ao;return col;}
 float sh=shadowBlob(P)*sun;vec3 sn=vSunC*sh;
 vec3 ca=caustic(P)*uCauK*smoothstep(-.1,.75,N.y);
 col=alb*sn*d*(.40+ca*1.35)*mix(.5,1.,ao);
 col+=alb*sn*sss*smoothstep(.25,-.9,nl)*(.75+ca*.6);
 col+=alb*mix(vAmB,vAmT,N.y*.5+.5)*(ao*ao*.75+.25*ao);
 vec3 H=normalize(uSun+V);col+=sn*spec*pow(max(dot(N,H),0.),gl)*(.35+ca)*d;
 float f=pow(clamp(1.-dot(N,V),0.,1.),3.);col+=f*vAmT*uRim*(.30+.70*max(N.y,0.))*ao*.8;
 /* 荧光区：成片的发光生物从下往上把石头染亮，青与紫随位置变化 */
 if(uGloA>.01){float h=textureLod(tNoi,P.xz*.013,0.).r;col+=alb*mix(vec3(.04,.60,.80),vec3(.52,.20,.95),smoothstep(.34,.66,h))*uGloA*(.62-.38*N.y)*(.3+.7*ao);}
 /* 艇灯 */
 if(uLamp.w>0.){vec3 l=P-uLamp.xyz;float D=max(length(l),1e-3);l/=D;float c=smoothstep(uLampD.w-.04,uLampD.w+.16,dot(l,uLampD.xyz));if(c>0.){float a=c*c*uLamp.w/(1.+D*D*.0065)*exp(-D*.018);col+=(alb+spec*.4*pow(max(dot(reflect(l,N),V),0.),gl*.5+4.))*uLampC*a*(.25+.75*max(dot(N,-l),0.))*mix(.5,1.,ao);}}
 for(int i=0;i<${NPL};i++){vec4 p=uPL[i];vec3 l=p.xyz-P;float r2=dot(l,l),k=max(1.-r2/(p.w*p.w),0.);if(k>0.){k*=k;col+=alb*uPLc[i]*k*(.30+.70*max(dot(N,l*inversesqrt(r2+1e-4)),0.))*mix(.5,1.,ao);}}
 return col*uTintA;}
`;
// ── 材质工厂。钩子：local（模型空间形变，改 p,n）/ world（世界空间，改 P）/ surf（设 alb,ao,emi,sss,spec,gl）/ post（改 c）
function mat(o = {}) {
  const inst = o.inst ? 1 : 0, lit = o.unlit ? 0 : 1;
  const vs = `
attribute vec4 aC,aX;${inst ? 'attribute vec4 iA,iB,iC;attribute vec2 iD;' : ''}
varying vec3 vP,vN,vL;varying vec4 vC;varying vec2 vX;varying vec4 vI;${lit ? 'varying vec3 vSunC,vAmT,vAmB;' : ''}
${GLSL.pars}${GLSL.lut}${o.vNeedPing ? GLSL.ping : ''}uniform vec3 uSubP,uSubV;uniform vec3 uHole;uniform float uHoleL;${o.vp || ''}
void main(){vec3 p=position,n=normal;vC=aC;vX=aX.xy;vI=vec4(1.);vL=p;
${inst ? `float seed=iC.w,scl=iA.w;vI=iC;${o.rawD ? '' : 'p.y*=iD.x;'}vC.a*=iD.y;` : 'float seed=0.,scl=1.;'}
${o.local || ''}
${inst ? 'vec3 P=rotQ(iB,p*scl)+iA.xyz;vec3 N=rotQ(iB,n);' : 'vec3 P=(modelMatrix*vec4(p,1.)).xyz;vec3 N=mat3(modelMatrix)*n;'}
${o.world || ''}
vP=P;vN=N;
${lit ? 'if(uAbove<.5){float d=max(-P.y,0.);vSunC=lut(d,0.);vAmT=lut(d,1.);vAmB=lut(d,2.);if(P.y<-60.&&uHoleL>0.){float r=distance(P.xz,uHole.xy);float in_=smoothstep(116.,104.,r)*smoothstep(-92.,-104.,P.y);vSunC=mix(vSunC,vec3(.20,.62,.74)*uHoleL*smoothstep(uHole.z+6.,uHole.z-13.,r),in_);}}else{vSunC=vec3(1.);vAmT=vec3(1.);vAmB=vec3(1.);}' : ''}
gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);${o.vend || ''}}`;
  const fs = `
varying vec3 vP,vN,vL;varying vec4 vC;varying vec2 vX;varying vec4 vI;
${GLSL.pars}${GLSL.ping}${GLSL.fog}${lit ? GLSL.lit : 'uniform sampler2D tNoi,tCau;'}uniform vec3 uSubP;uniform float uSil;${o.fp || ''}
void main(){vec3 P=vP,N=vN*inversesqrt(max(dot(vN,vN),1e-6))${o.side == THREE.DoubleSide && !o.noflip ? '*(gl_FrontFacing?1.:-1.)' : ''},V=normalize(cameraPosition-P);
vec3 alb=vC.rgb*vC.rgb,emi=vec3(0.);float ao=vC.a,sun=1.,sss=0.,spec=0.,gl=24.,A=1.;vec2 tq=vL.xz*.31+vL.y*vec2(.23,.37);
${o.surf || ''}
vec4 pg=pingAt(P);
${lit ? 'vec3 c=lit(P,N,V,alb,ao,sun,sss,spec,gl,tq);' : 'vec3 c=alb;'}
if(uAbove<.5)c+=pg.rgb*(.35+alb*1.2);c+=emi;
${o.post || ''}
${o.nofog ? '' : 'c=fogIt(c,P);'}
if(uSil>.5)c=mix(vec3(.010,.050,.085),vec3(.05,.20,.27),pow(clamp(1.-abs(dot(N,V)),0.,1.),3.));if(bad_(c))c=waterCol(-V);gl_FragColor=vec4(c,A);${o.end || ''}}`;
  const m = SM({ bad: o.transparent ? 'vec4(0.)' : 'vec4(uFogM,1.)', vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...(o.uni || {}) }, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, depthTest: true, blending: o.blending ?? THREE.NormalBlending, defines: o.defs || {} });
  if (o.a2c) m.alphaToCoverage = true; if (o.premul) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; }
  m.name = o.name || 'mat'; return m;
}
// ── 深度分层光照表：每个深度的阳光 / 环境顶 / 环境底，手工调色 ──
const LIGHT_KEYS = [ // 深度, 阳光, 强度, 顶光, 强度, 底光, 强度
  [0, '#fff2d6', 3.0, '#6fdcff', .80, '#2f7f8a', .50], [8, '#fff3d8', 2.7, '#58d2f6', .72, '#33747e', .46], [18, '#f6f6da', 2.3, '#40bfee', .62, '#275f7c', .40], [32, '#bff2de', 1.7, '#36b3e0', .60, '#175a7c', .40],
  [48, '#8fe6df', 1.30, '#2f9fd2', .56, '#17527a', .38], [66, '#86dce0', 1.16, '#2f90cc', .54, '#18507c', .38], [84, '#6cc4e6', .92, '#2f86cc', .50, '#1b4586', .36], [104, '#4486dc', .46, '#3a76cf', .47, '#2b2f8a', .36], [130, '#2f58b8', .20, '#2f62b6', .42, '#20287a', .33], [170, '#1c3a80', .05, '#2a5a9e', .38, '#182a66', .31], [256, '#101c40', .0, '#24508e', .34, '#142456', .28]];
// 夜里的光：月光只照得进上面几十米，再往下和白天一样，靠生物自己发光
const NIGHT_KEYS = [
  [0, '#b4ccff', 1.02, '#3f7ed6', .50, '#21417f', .36], [8, '#a2c2ff', .92, '#3a78d2', .48, '#203f7c', .35], [18, '#8bb4ff', .78, '#356fca', .46, '#1d3a78', .34], [32, '#74a2f4', .62, '#3168c2', .44, '#1b3674', .33],
  [48, '#5f92e6', .48, '#2d61ba', .43, '#1a3270', .33], [66, '#5080d2', .36, '#2a5bb0', .42, '#1a306e', .33], [84, '#4272c4', .26, '#2a5cb0', .42, '#1b3272', .33], [104, '#3566b0', .18, '#305fb4', .42, '#22307c', .33], [130, '#28509c', .09, '#2d5aa8', .40, '#1f2976', .32], [170, '#1c3a80', .04, '#2a5a9e', .38, '#182a66', .31], [256, '#101c40', .0, '#24508e', .34, '#142456', .28]];
// 查找表的白天、夜晚两份先算好，之后按时辰调和（setLUT）
const LUT = { n: 128, k: -1, A: null, B: null, t: null };
LUT.data = function (keys) { const n = this.n, d = new Float32Array(n * 9), K = keys.map(k => [k[0], [LV(k[1], k[2]), LV(k[3], k[4]), LV(k[5], k[6])]]); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 256; let j = 0; while (j < K.length - 2 && K[j + 1][0] < x) j++; const t = smooth(0, 1, clamp((x - K[j][0]) / (K[j + 1][0] - K[j][0]))) * .5 + clamp((x - K[j][0]) / (K[j + 1][0] - K[j][0])) * .5; for (let r = 0; r < 3; r++) { const c = K[j][1][r].clone().lerp(K[j + 1][1][r], t); d.set([c.x, c.y, c.z], (r * n + i) * 3); } } return d; };
LUT.set = function (k) { if (abs(k - this.k) < .004 && !(k != this.k && (k == 0 || k == 1))) return; this.k = k; const { A, B } = this, d = this.t.image.data; for (let i = 0; i < this.n * 3; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = round(sqrt(clamp(mix(A[i * 3 + c], B[i * 3 + c], k) / 4)) * 255); this.t.needsUpdate = true; };
function makeLUT() { LUT.A = LUT.data(LIGHT_KEYS); LUT.B = LUT.data(NIGHT_KEYS); const t = LUT.t = new THREE.DataTexture(new Uint8Array(LUT.n * 16).fill(255), LUT.n, 4, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; LUT.set(0); return t; }

