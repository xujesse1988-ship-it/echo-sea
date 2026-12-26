// ───────────────────────── 站在外面的人：米拉和外婆（灯塔上、鲸背上） ─────────────────────────
// 身体是烘焙好的整件，头单独一组，可以转头、眨眼；warm：旁边那盏灯照过来的暖光
class Folk {
  constructor(scene, body, old, hy, hz) {
    const g = this.g = new THREE.Group(), u = this.u = { uWarm: { value: 0 }, uWd: { value: V3(0, .3, 1) } }, soft = `spec=.10;gl=18.;tq=vL.xy*2.1+vL.z*1.3;sss=.15;`, fp = 'uniform float uWarm;uniform vec3 uWd;', post = `c+=alb*vec3(1.,.64,.34)*uWarm*(.35+.85*max(dot(N,normalize(uWd)),0.))*(.4+.6*ao);c+=alb*vec3(.12,.16,.26)*uNight*(.5+.5*N.y);`;
    const M = (k, o = {}) => { const m = new THREE.Mesh(A.mesh(k), mat({ name: 'folk_' + k, side: THREE.DoubleSide, noflip: 0, surf: soft, fp, post, ...o, uni: { ...u, ...(o.uni || {}) } })); m.frustumCulled = false; return m; };
    this.body = M(body, { world: `P+=vec3(sin(uT*2.1+p.y*9.)*.022,0.,cos(uT*1.7+p.y*8.)*.016)*aX.x;` }); this.head = new THREE.Group(); this.head.position.set(0, hy, hz); this.bk = { value: 0 }; const tex = old ? Folk.old ||= faceTexture(1) : SUBU.tFace.value;
    this.face = M('girlHead', { uni: { tFc: { value: tex }, uBk: this.bk }, vp: 'varying vec3 nL2;', world: 'nL2=n;', fp: fp + 'uniform sampler2D tFc;uniform float uBk;varying vec3 nL2;', surf: soft + `if(vX.x>.5){vec2 fu=vec2(vL.x/.26+.5,vL.y/.26);if(fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.){vec4 f=texture2D(tFc,vec2(fu.x*.5+step(.5,uBk)*.5,fu.y));vec3 fc=f.rgb/max(f.a,.001);alb=mix(alb,fc*fc,f.a*smoothstep(.05,.3,nL2.z));}}` });
    this.hair = M(old ? 'granH' : 'girlHair', { world: old ? '' : `P+=vec3(sin(uT*1.6+p.y*14.),0.,cos(uT*1.3+p.y*12.))*aX.x*.02;`, surf: soft + 'spec=.35;gl=14.;' }); this.head.add(this.face, this.hair); g.add(this.body, this.head); g.rotation.order = 'YXZ'; scene.add(g); g.visible = false; g.traverse(o => o.layers.set(1)); this.t = R0() * 9; this.bl = 2; this.h = V3(); this.to = V3();
  }
  // look：世界坐标里看向哪里；nod：低头多少；shut：闭着眼
  update(dt, { look = null, nod = 0, shut = false } = {}) { this.t += dt; if (look) { this.g.updateWorldMatrix(true, false); _v.copy(look); this.g.worldToLocal(_v).sub(this.head.position); this.to.set(clamp(-atan2(_v.y, hypot(_v.x, _v.z)), -.55, .5), clamp(atan2(_v.x, _v.z), -1.2, 1.2), 0); } else this.to.set(0, 0, 0); this.h.x = damp(this.h.x, this.to.x + nod, 3, dt); this.h.y = damp(this.h.y, this.to.y, 3, dt); this.head.rotation.set(this.h.x + sin(this.t * 1.1) * .015, this.h.y, sin(this.t * .9) * .025, 'YXZ'); this.bl -= dt; this.bk.value = shut || this.bl < .13 ? 1 : 0; if (this.bl < 0) this.bl = 2 + R0() * 3.5; }
}
