// ───────────────────────── 地形：高度场、碰撞查询、网格 ─────────────────────────
const T = { chunks: [], n: 0, h: null, S: 640, half: 320 };
T.H = (x, z) => { const n = T.n, c = (n - 1) / T.S, u = clamp((x + T.half) * c, 0, n - 1.001), v = clamp((z + T.half) * c, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = T.h, k = j * n + i; return mix(mix(h[k], h[k + 1], a), mix(h[k + n], h[k + n + 1], a), b); };
T.N = (x, z, o = V3()) => { const e = 1.4; return o.set(T.H(x - e, z) - T.H(x + e, z), 2 * e, T.H(x, z - e) - T.H(x, z + e)).normalize(); };
T.lod = function (cam, q) { const c = cam.position; for (const M of this.chunks) { const b = M.geometry.boundingSphere, d = b.center.distanceTo(c) - b.radius; M.visible = d < 175 * q.far; M.geometry.index = d > 62 * q.lod ? M.i1 : M.i0; } };
const inHole = (x, z, m = 0) => hypot(x - U.uHole.value.x, z - U.uHole.value.y) < U.uHole.value.z - m;
T.build = function (scene) {
  const b = A.bin('height'), n = this.n = b.n, q = A.p16(b.o, n * n, 1), h = this.h = new Float32Array(n * n); for (let i = 0; i < h.length; i++) h[i] = q[i] / 200 - 200;
  const col = A.p8(A.bin('gcol').o, n * n, 4), ex = A.p8(A.bin('gex').o, n * n, 2, 4), cs = this.S / (n - 1), lm = A.bin('lm'), lt = new THREE.DataTexture(A.p8(lm.o, lm.n * lm.n, 2, 4), lm.n, lm.n, THREE.RGBAFormat); lt.minFilter = lt.magFilter = THREE.LinearFilter; lt.needsUpdate = true;
  this.mat = mat({ name: 'terrain', uni: { tLM: { value: lt } }, fp: 'uniform sampler2D tLM;', vend: '',
    surf: `if(distance(P.xz,uHole.xy)<uHole.z)discard;
     vec2 lu=P.xz/640.+.5;vec4 lm=texture2D(tLM,lu);ao=lm.r;sun=lm.g;float sand=vX.x;float gw=vX.y;
     tq=P.xz*.043;vec3 b1=texture2D(tNoi,P.xz*.11).rgb;vec3 b2=texture2D(tNoi,P.xz*.37+.3).rgb;
     /* 沙纹：沿水流方向的波脊，远处淡出 */
     float D=distance(P,cameraPosition),nf=smoothstep(60.,8.,D);vec2 dir=vec2(.83,.56);float wv=dot(P.xz,dir)*3.6+b1.r*5.+sin(dot(P.xz,vec2(-dir.y,dir.x))*.7)*1.3;float rp=sin(wv),rd_=cos(wv);float rk=sand*nf*(.35+.65*b1.g);
     N=normalize(N-vec3(dir.x,0.,dir.y)*rd_*.30*rk);alb*=1.+rp*.075*rk;
     /* 岩石：棱角与凹凸 */
     float rock=1.-sand;vec2 g=vec2(texture2D(tNoi,P.xz*.16+vec2(.012,0.)).b-texture2D(tNoi,P.xz*.16-vec2(.012,0.)).b,texture2D(tNoi,P.xz*.16+vec2(0.,.012)).b-texture2D(tNoi,P.xz*.16-vec2(0.,.012)).b);N=normalize(N-vec3(g.x,0.,g.y)*1.5*rock);alb*=mix(1.,.62+.62*b2.g,rock*.8);
     alb*=mix(1.,.80+.34*b2.b,sand*nf);spec=.10*sand;gl=18.;
     /* 沉没之城的广场与八条大街：环形铺石 + 波浪马赛克 */
     {vec2 pc=P.xz-vec2(84.,-152.);float pr=length(pc);if(pr<104.){float pa=atan(pc.x,pc.y);float av=abs(fract(pa/6.28318*8.+.5)-.5)/8.*6.28318*pr;float zone=max(smoothstep(47.,45.5,pr),smoothstep(3.6,3.1,av)*smoothstep(100.,90.,pr));float ringN=floor(pr/2.3);float nT=max(6.,floor(ringN*2.3*6.28318/2.6));vec2 tc=vec2(fract(pr/2.3),fract(pa/6.28318*nT+.5*mod(ringN,2.)));float id=h11(ringN*13.7+floor(pa/6.28318*nT+.5*mod(ringN,2.))*3.1);vec2 ed=min(tc,1.-tc)*vec2(2.3,2.6);float gr_=smoothstep(.04,.13,min(ed.x,ed.y));vec3 st=mix(vec3(.44,.50,.47),vec3(.62,.62,.52),id);float wv2=sin(pa*24.+sin(pr*.7)*1.2)*1.1;float band=smoothstep(.55,.35,abs(pr-31.-wv2))+smoothstep(.5,.3,abs(pr-33.4-wv2));st=mix(st,vec3(.06,.36,.40),clamp(band,0.,1.)*step(pr,46.)*.9);float bd=smoothstep(.35,.2,abs(pr-24.))+smoothstep(.35,.2,abs(pr-44.3));st=mix(st,vec3(.72,.50,.16),clamp(bd,0.,1.)*.9);st*=.35+.65*gr_;float cov=smoothstep(.62,.42,texture2D(tNoi,P.xz*.021).r*.7+b2.r*.35-.05);zone*=cov;alb=mix(alb,st*(.8+.35*b2.g),zone);sand*=1.-zone;N=normalize(mix(N,vec3(0.,1.,0.),zone*.8));spec=mix(spec,.22,zone);}}
     if(uAbove>.5){float gk=smoothstep(1.7,2.9,P.y+(b1.r-.5)*2.6+(b2.g-.5)*.8);alb=mix(mix(vec3(.66,.57,.41),vec3(.77,.69,.52),b2.g),mix(vec3(.17,.34,.07),vec3(.36,.52,.12),b1.g),gk);alb*=mix(1.,.55,smoothstep(.5,-.1,P.y));N=normalize(vN);sun=1.;ao=mix(ao,1.,.5);}
     else if(P.y>-15.){float is_=smoothstep(38.,26.,distance(P.xz,vec2(-50.,132.)))*smoothstep(-15.,-9.,P.y)*(.35+.65*smoothstep(.35,.75,b1.r*.6+b2.g*.5));alb=mix(alb,vec3(.66,.60,.48)*(.72+.45*b2.g),is_*.72);sand=mix(sand,1.,is_*.6);}
     float gv=gw*smoothstep(.34,.02,abs(texture2D(tNoi,P.xz*.050+.13).r-.5+.12*(b1.g-.5)))*(.55+.45*sin(uT*.7+P.x*.21+P.z*.17));vec3 gc=mix(vec3(.05,.75,1.),vec3(.62,.20,1.),smoothstep(.3,.7,texture2D(tNoi,P.xz*.013).r));`,
    post: `float gd=gw*smoothstep(.62,.88,N.y)*smoothstep(.80,.93,texture2D(tNoi,P.xz*.61+.17).g)*smoothstep(42.,10.,D)*(.55+.45*sin(uT*1.3+P.x*1.7+P.z*2.1));emi=gc*(gv*gv*(.70+3.2*pg.a)+gd*(.55+1.6*pg.a));c+=emi;` });
  // 分块，便于视锥剔除
  const C = 32; for (let cj = 0; cj < n - 1; cj += C) for (let ci = 0; ci < n - 1; ci += C) {
    const w = min(C, n - 1 - ci), d = min(C, n - 1 - cj), N = (w + 1) * (d + 1), p = new Float32Array(N * 3), nr = new Float32Array(N * 3), c = new Uint8Array(N * 4), e = new Uint8Array(N * 4), ix = []; let k = 0, lo = 1e9, hi = -1e9;
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++, k++) { const I = ci + i, J = cj + j, o = J * n + I, x = I * cs - this.half, z = J * cs - this.half, y = h[o]; p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z; lo = min(lo, y); hi = max(hi, y); const L = h[J * n + max(0, I - 1)], Rr = h[J * n + min(n - 1, I + 1)], Uu = h[max(0, J - 1) * n + I], Dd = h[min(n - 1, J + 1) * n + I]; _v.set(L - Rr, 2 * cs, Uu - Dd).normalize(); nr[k * 3] = _v.x; nr[k * 3 + 1] = _v.y; nr[k * 3 + 2] = _v.z; for (let q = 0; q < 4; q++) c[k * 4 + q] = col[o * 4 + q]; e[k * 4] = ex[o * 4]; e[k * 4 + 1] = ex[o * 4 + 1]; }
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, f = a + w + 1, x = (ci + i + .5) * cs - this.half, z = (cj + j + .5) * cs - this.half; if (hypot(x - U.uHole.value.x, z - U.uHole.value.y) < U.uHole.value.z - 3) continue; (i + j) & 1 ? ix.push(a, f, a + 1, a + 1, f, f + 1) : ix.push(a, f, f + 1, a, f + 1, a + 1); }
    if (!ix.length) continue; const lx = []; let full = !(w & 1) && !(d & 1); for (let j = 0; j < d && full; j += 2) for (let i = 0; i < w; i += 2) { const a = j * (w + 1) + i, f = a + 2 * (w + 1), x = (ci + i + 1) * cs - this.half, z = (cj + j + 1) * cs - this.half; if (hypot(x - U.uHole.value.x, z - U.uHole.value.y) < U.uHole.value.z + 6) { full = false; break; } lx.push(a, f, a + 2, a + 2, f, f + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aX', new THREE.BufferAttribute(e, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); const M = new THREE.Mesh(g, this.mat); M.matrixAutoUpdate = false; M.updateMatrixWorld(); M.name = 'terrain'; scene.add(M); M.i0 = g.index; M.i1 = full ? new THREE.BufferAttribute(new Uint16Array(lx), 1) : g.index; this.chunks.push(M);
  }
};
