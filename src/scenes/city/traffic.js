// Cars, their light on the wet road, and the elevated train. World = metres as in offline/city.page.js (+x right, +z away from the viewer).
import * as THREE from 'three';
import { CAM, ROAD, VIA } from './common.js';
const rad = Math.PI / 180, p = CAM.pitch * rad, w = CAM.yaw * rad, F = [Math.sin(w) * Math.cos(p), -Math.sin(p), Math.cos(w) * Math.cos(p)], R = (() => { const l = Math.hypot(F[2], F[0]); return [F[2] / l, 0, -F[0] / l]; })(), U = [F[1] * R[2] - F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]], TH = Math.tan(CAM.fov / 2 * rad), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const project = (x, y, z) => { const q = [x - CAM.pos[0], y - CAM.pos[1], z - CAM.pos[2]], d = dot(q, F); return [.5 + dot(q, R) / d / TH / (16 / 9) / 2, .5 + dot(q, U) / d / TH / 2, d]; }; // uv, y up
const v3 = a => `vec3(${a.map(x => x.toFixed(6)).join(',')})`;
export const VIEW = `const vec3 CO=${v3(CAM.pos)},CF=${v3(F)},CR=${v3(R)},CU=${v3(U)}; vec4 view(vec3 w){ vec3 q=w-CO; float d=dot(q,CF); return vec4(dot(q,CR)/${(TH * 16 / 9).toFixed(6)},dot(q,CU)/${TH.toFixed(6)},d*(1.0006)-2.*40.,d); }
vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(16./9.,1.)*${TH.toFixed(6)}; return normalize(CF+q.x*CR+q.y*CU); }`;
const LAMPS = `vec3 lampAt(vec3 p,vec3 n,vec3 l,vec3 c,float I){ vec3 q=l-p; float d2=dot(q,q); q*=inversesqrt(d2); float cd=q.y; return c*I*sat(dot(n,q))*smoothstep(.02,.45,cd)*(1.+1.6*(1.-cd)*cd)/(d2+2.); }
vec3 lamps(vec3 p,vec3 n){ vec3 c=vec3(0.); float k=floor((p.z-12.)/25.+.5); for(int j=0;j<4;j++){ float i=float(j>>1)-.5+(p.z-12.>k*25.?.5:-.5), s=float(j&1)*2.-1.; c+=lampAt(p,n,vec3(s*14.6,8.35,(k+i)*25.+12.),vec3(1.,.70,.41),143.); } return c; }`;
const OCC = `uniform sampler2D tDepth; uniform vec2 uRes; float occ(vec3 w,float tol){ float d=texture(tDepth,gl_FragCoord.xy/uRes).r; float m=log(length(w-CO)/20.)/log(160.); return smoothstep(m-tol-.02,m-tol,d); }
float deck(vec3 w){ if(w.z<185.6) return 1.; float s=(w.y-CO.y)/(w.z-CO.z), a=CO.y+s*(185.6-CO.z), b=CO.y+s*(min(w.z,194.4)-CO.z); return (b<14.05&&a>11.65)?0.:1.; }`;

function carGeometry() { // closed body, cabin, wheels, lamps; part: 0 paint 1 glass 2 dark 3 head 4 tail
  const P = [], N = [], K = [], hex = (a, part) => { // a: 8 corners, bottom 4 then top 4 (counter-clockwise from above)
    const f = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]; const c = [0, 1, 2].map(i => a.reduce((s, v) => s + v[i], 0) / 8);
    for (const q of f) { const [A, B, C, D] = q.map(i => a[i]), u = B.map((v, i) => v - A[i]), v = D.map((x, i) => x - A[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l); const m = [0, 1, 2].map(i => (A[i] + B[i] + C[i] + D[i]) / 4 - c[i]); if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0) n = n.map(x => -x); for (const t of [A, B, C, A, C, D]) { P.push(...t); N.push(...n); K.push(part); } } };
  const box = (x0, x1, y0, y1, z0, z1, part, tx = 0, tz0 = 0, tz1 = 0) => hex([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0 + tx, y1, z0 + tz0], [x1 - tx, y1, z0 + tz0], [x1 - tx, y1, z1 - tz1], [x0 + tx, y1, z1 - tz1]], part);
  box(-.86, .86, .22, .56, -2.2, 2.2, 0); box(-.88, .88, .56, .84, -2.16, 2.12, 0, .07, .10, .16); box(-.80, .80, .84, .93, -2.02, 1.86, 0, .06, .1, .55); box(-.78, .78, .90, 1.36, -1.62, 1.02, 1, .15, .52, .74); box(-.62, .62, 1.36, 1.42, -1.08, .26, 0, .06, .1, .12);
  for (const x of [-.80, .62]) for (const z of [-1.40, 1.36]) box(x, x + .20, 0, .62, z - .31, z + .31, 2, 0, .08, .08);
  for (const x of [-.80, .44]) { box(x, x + .36, .56, .72, 2.02, 2.16, 3); box(x, x + .36, .60, .76, -2.24, -2.12, 4); } box(-.3, .3, .44, .56, -2.24, -2.18, 4);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); return g;
}

export function createTraffic(env, depth, res) {
  const r = env.rng('traffic'), Z0 = 100, LEN = 1500, cars = [], lanes = [];
  for (let L = 0; L < 6; L++) { const away = L < 3, i = L % 3, x = (away ? -1 : 1) * (ROAD.med + ROAD.lane * (i + .5)), v = [15.5, 13, 10.5][i] * (.94 + .12 * r()), list = []; let z = 30 * r(); while (z < LEN - 24) { const big = r() < .055; list.push({ z, v, v0: v * (.90 + .2 * r()), x: x + (r() - .5) * .5, k: r(), len: big ? 2.35 : .93 + .2 * r(), tall: big ? 2.05 : r() < .3 ? 1.22 : 1, c: r(), h: r(), away }); z += (big ? 26 : 15) + 30 * r() * r() + (r() < .12 ? 50 * r() : 0); } lanes.push(list); cars.push(...list); }
  const n = cars.length, at = (g, name, k, m) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(m * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
  const cg = carGeometry(), cA = at(cg, 'aA', 4, n), cB = at(cg, 'aB', 4, n);
  const U0 = { tDepth: { value: depth }, uRes: { value: res }, uT: { value: 0 }, uDim: { value: 1 } }, H = 'precision highp float; precision highp int;\n' + env.glsl + VIEW;
  const body = new THREE.Mesh(cg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: U0,
    vertexShader: H + `in vec3 position,normal; in float part; in vec4 aA,aB; out vec3 vW,vN; out float vP; out vec4 vB; void main(){ vec3 p=position; p.y*=aA.w>1.9&&p.y>.84?aA.w*.95+.0:mix(1.,aA.w,step(.84,p.y)); p.z*=aA.z; float s=aB.w; p.xz*=s; vW=p+vec3(aA.x,0.,aA.y); vN=vec3(normal.x*s,normal.y,normal.z*s); vP=part; vB=aB; gl_Position=view(vW); }`,
    fragmentShader: H + OCC + LAMPS + `in vec3 vW,vN; in float vP; in vec4 vB; out vec4 o; uniform float uDim; vec3 paint(float c){ return c<.30?vec3(.40,.40,.39):c<.52?vec3(.022,.023,.026):c<.70?vec3(.15,.155,.16):c<.82?vec3(.05,.055,.065):c<.90?vec3(.04,.07,.13):c<.96?vec3(.20,.035,.03):vec3(.25,.20,.10); }
    void main(){ if(vB.y<.004) discard; vec3 n=normalize(vN), v=normalize(vW-CO); vec3 al=vP<.5?paint(vB.x):vP<1.5?vec3(.008):vec3(.012); vec3 l=lamps(vW,n); vec3 c=al*(l+vec3(.030,.042,.075)*(.5+.5*n.y)+vec3(.035,.024,.015)); float fr=(vP<1.5?.05:.02)+.6*pow(1.-sat(-dot(n,v)),5.); vec3 rf=reflect(v,n); vec3 h=normalize(vec3(0.,1.,.0)-v); c+=fr*(vec3(.07,.075,.11)*sat(rf.y+.3)*2.+l*2.2*pow(sat(dot(n,h)),24.)); 
      if(vP>2.5) c=vP<3.5?vec3(1.,.90,.74)*(vN.z*v.z<0.?7.:.5):vec3(1.,.045,.02)*(vN.z*v.z<0.?1.7:.3); float t=length(vW-CO); float tr=exp(-pow(t/1500.,1.15)); c=mix(vec3(.055,.045,.05),c,tr); float a=vB.y*occ(vW,.03)*deck(vW); o=vec4(c*a,a); }`,
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: true, depthWrite: true })); body.frustumCulled = false;
  // light on the road and lamp glare. aA = x,z,dir,type  aB = seed,alpha,-,level
  const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); fg.setIndex([0, 1, 2, 0, 2, 3]); const M = n * 5, fA = at(fg, 'aA', 4, M), fB = at(fg, 'aB', 4, M);
  const fx = new THREE.Mesh(fg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: U0,
    vertexShader: H + `in vec3 position; in vec4 aA,aB; uniform vec2 uRes; out vec2 vU; out vec3 vW; flat out vec4 vA,vB; void main(){ vU=vec2(position.x*2.,position.y); vA=aA; vB=aB; float ty=aA.w; vec3 w; 
      if(ty<.5) w=vec3(aA.x+position.x*7.,.04,aA.y+aA.z*(1.8+position.y*30.)); // beam pool ahead
      else if(ty<1.5) w=vec3(aA.x+position.x*5.,.04,aA.y-aA.z*(1.8+position.y*9.)); // tail glow behind
      else if(ty<2.5) w=vec3(aA.x+position.x*1.5+(aA.x-CO.x)*0.,.05,aA.y-1.2-position.y*mix(14.,30.,aB.x)); // mirror streak on the wet road, toward the viewer
      else { float s=aB.z; vec3 c=vec3(aA.x,.68,aA.y+aA.z*2.2); w=c; vec4 q=view(c); float px=max(s,q.w*TANPX*(aB.x>.5?2.5:2.0)); vec2 e=vec2(vU.x,vU.y*2.-1.); vW=c; gl_Position=view(c+(CR*e.x+CU*e.y)*px); return; }
      vW=w; gl_Position=view(w); }`.replace('TANPX', (TH / 540).toFixed(7)),
    fragmentShader: H + OCC + `in vec2 vU; in vec3 vW; flat in vec4 vA,vB; out vec4 o; uniform float uT,uDim; void main(){ float ty=vA.w, a; vec3 c; vec3 HL=mix(vec3(1.,.93,.80),vec3(1.,.78,.52),step(.7,fract(vB.x*7.3))), TL=vec3(1.,.055,.025);
      float gr=.85+.3*snoise(vW.xz*vec2(.55,.22)); float dist=length(vW-CO); float tr=exp(-pow(dist/1400.,1.15));
      if(ty<.5){ float y=vU.y*30.; float w=.22+.045*y; float x=vU.x*3.5; a=(exp(-pow((x-.65)/(w*2.),2.))+exp(-pow((x+.65)/(w*2.),2.)))*smoothstep(0.,1.2,y)*exp(-y*.15)*smoothstep(1.,.75,vU.y); c=HL*.26*a*gr; }
      else if(ty<1.5){ float y=vU.y*9.; a=exp(-pow(vU.x*2.5/(.8+.12*y),2.))*exp(-y*.42)*smoothstep(0.,.5,y)*smoothstep(1.,.7,vU.y); c=TL*.15*a*gr; }
      else if(ty<2.5){ float rip=.55+.45*sin(vW.z*2.1+vnoise(vW.xz*.9)*5.); a=exp(-vU.x*vU.x*5.)*exp(-vU.y*2.0)*smoothstep(0.,.06,vU.y)*mix(1.,rip,.55)*(.5+.8*smoothstep(.3,.75,vnoise(vW.xz*vec2(.16,.10)))); c=(vA.z<0.?HL*1.5:TL*.62)*a; }
      else { vec2 e=vec2(vU.x,vU.y*2.-1.); float d=length(e); if(d>=1.) discard; float core=exp(-d*d*16.), halo=pow(1.-d,3.)*.14; float two=0.; c=(vA.z<0.?HL*6.:TL*3.2)*(core+halo); }
      o=vec4(c*vB.y*uDim*tr*occ(vW,ty>2.5?.035:.03)*deck(vW),0.); }`,
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false })); fx.frustumCulled = false; fx.renderOrder = 2;
  const scene = new THREE.Scene(); scene.add(body, fx); env.track(scene);
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return {
    scene, uniforms: U0,
    step(dt, level, ease) { // ease 1 = normal flow, lower while the train passes
      for (const L of lanes) { const m = L.length; for (let i = 0; i < m; i++) { const c = L[i], a = L[(i + 1) % m]; let gap = a.z - c.z; if (gap <= 0) gap += LEN; gap -= 4.6 * (a.len + c.len) / 2; const want = Math.min(c.v0 * ease, Math.max(0, (gap - 4) * .55)); c.v += Math.max(-3, Math.min(1.2, (want - c.v) * .6)) * dt; } for (const c of L) c.z = (c.z + c.v * dt) % LEN; }
      let i = 0, j = 0; const a = cA.array, b = cB.array, q = fA.array, e = fB.array, put = (x, z, d, t, s, al, sz) => { q.set([x, z, d, t], j * 4); e.set([s, al, sz, 0], j * 4); j++; };
      for (const c of cars) { const al = smooth((level * .98 + .30 - c.k) * 6) * Math.min(1, c.z / 12, (LEN - c.z) / 260); if (al <= .003) continue; const d = c.away ? 1 : -1, z = Z0 + (c.away ? c.z : LEN - c.z), far = z > 620; if (!far) { a.set([c.x, z, c.len, c.tall], i * 4); b.set([c.c, al, c.h, d], i * 4); i++; }
        const ends = c.len * 2.2 - 2.2; if (z < 900) { put(c.x, z + d * ends, d, 0, c.h, al * (c.away ? .8 : 1)); if (z < 420) put(c.x, z - d * ends, d, 1, c.h, al); } if (z < 700) put(c.x, z - ends, c.away ? 1 : -1, 2, c.h, al);
        const lit = c.away ? -1 : -1; for (const s of [-.62, .62]) { if (j >= M) break; const zz = z - 2.2 - ends; q.set([c.x + s, zz + (c.away ? -2.2 : 2.2) , c.away ? 1 : -1, 3], j * 4); e.set([c.h, al, c.away ? .62 : 1.05, 0], j * 4); j++; } }
      cg.instanceCount = i; fg.instanceCount = j; for (const [x, k] of [[cA, i], [cB, i], [fA, j], [fB, j]]) { x.clearUpdateRanges(); x.addUpdateRange(0, k * 4); x.needsUpdate = true; } },
  };
}

export const TRAIN = { cars: 5, len: 18.6, gap: .7, z: 188.4, y: 13.25 };
export function createTrain(env, depth, res) {
  const g = new THREE.BufferGeometry(), P = [], N = [], C = [], T = TRAIN, W = 1.45, Hh = 3.35;
  for (let c = 0; c < T.cars; c++) { const x0 = -c * (T.len + T.gap) - T.len, x1 = x0 + T.len, q = (a, b, cc, d, n) => { for (const v of [a, b, cc, a, cc, d]) { P.push(...v); N.push(...n); C.push(c); } }, R = .42;
    q([x0, 0, -W], [x1, 0, -W], [x1, Hh - R, -W], [x0, Hh - R, -W], [0, 0, -1]); q([x0, Hh - R, -W], [x1, Hh - R, -W], [x1, Hh, -W + R], [x0, Hh, -W + R], [0, .7, -.7]); q([x0, Hh, -W + R], [x1, Hh, -W + R], [x1, Hh, W], [x0, Hh, W], [0, 1, 0]); q([x1, 0, -W], [x1, 0, W], [x1, Hh, W], [x1, Hh - R, -W], [1, 0, 0]); q([x0, 0, -W], [x0, 0, W], [x0, Hh, W], [x0, Hh - R, -W], [-1, 0, 0]);
    for (const k of [.27, .73]) { const a = x0 + T.len * k - 1.6, b = a + 3.2; q([a, Hh, -.7], [b, Hh, -.7], [b, Hh + .34, -.62], [a, Hh + .34, -.62], [0, .2, -1]); q([a, Hh + .34, -.62], [b, Hh + .34, -.62], [b, Hh + .34, .7], [a, Hh + .34, .7], [0, 1, 0]); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('car', new THREE.Float32BufferAttribute(C, 1));
  const H = 'precision highp float; precision highp int;\n' + env.glsl + VIEW, U0 = { tDepth: { value: depth }, uRes: { value: res }, uX: { value: -999 }, uDir: { value: 1 }, uA: { value: 0 } }, clip = `float yf=CO.y+(vW.y-CO.y)*(185.85-CO.z)/(vW.z-CO.z), xf=CO.x+(vW.x-CO.x)*(186.-CO.z)/(vW.z-CO.z); float k=smoothstep(14.06,14.16,yf)*(1.-smoothstep(.16,.09,abs(mod(xf,27.)-13.5))*step(yf,19.2));`;
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: U0, vertexShader: H + `in vec3 position,normal; in float car; uniform float uX,uDir; out vec3 vL,vW,vN; flat out float vC; void main(){ vL=position; vC=car; vec3 p=position; p.x=uX+uDir*p.x; vW=p+vec3(0.,${T.y.toFixed(2)},${T.z.toFixed(2)}); vN=vec3(normal.x*uDir,normal.yz); gl_Position=view(vW); }`,
    fragmentShader: H + OCC + `in vec3 vL,vW,vN; flat in float vC; out vec4 o; uniform float uA; void main(){ ${clip} float x=vL.x+vC*${(T.len + T.gap).toFixed(2)}+${T.len.toFixed(2)}, y=vL.y; vec3 n=normalize(vN); vec3 c;
      vec3 amb=vec3(.045,.055,.085)*(.5+.5*n.y)+vec3(.040,.028,.018); float fw=fwidth(x)+fwidth(y);
      if(n.z<-.9){ float d=${(T.len / 4).toFixed(3)}; float u=mod(x-d*.5,d)-d*.5; bool door=abs(u)<.68; vec3 al=vec3(.34,.35,.36); al=mix(al,vec3(.05,.13,.17),smoothstep(.02,.0,abs(y-.72)-.10)); c=al*(amb*1.6); float seam=smoothstep(.05,.0,abs(abs(u)-.70)); c*=1.-.5*seam;
        float wx=door?abs(abs(u)-.33)-.235:abs(abs(u)-(.80+d*.5)*.5-.0)-(d*.5-.80)*.5+.10, wy=abs(y-1.86)-(door?.52:.46); float win=smoothstep(.04,-.02,max(wx,wy)); float cell=floor(x*1.9), h=hash21(vec2(cell,vC)); float ppl=smoothstep(.03,-.03,length(vec2((fract(x*1.9)-.5)*.52,max(0.,y-1.70)*.9+max(0.,1.70-y)*0.))-.13-.10*step(y,1.62))*step(h,.36)*step(y,1.98); vec3 inn=vec3(1.,.90,.74)*(.60+.38*smoothstep(1.5,2.4,y)); inn*=1.-.72*ppl; c=mix(c,inn*1.15,win); }
      else if(n.y>.5){ c=vec3(.20,.205,.21)*(.75+.2*vnoise(vL.xz*2.))*amb*1.5; if(n.z<-.4) c=vec3(.33)*amb*1.5; }
      else { c=vec3(.2)*amb; if(vL.y<1.2&&vL.y>.8&&abs(abs(vL.z)-.95)<.2) c=(vN.x*vW.x!=0.&&vC<.5)?vec3(1.,.93,.8)*3.:vec3(1.,.05,.03)*1.2; }
      float a=uA*k*occ(vW,.035); o=vec4(c*a,a); }`, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: true, depthWrite: true })); m.frustumCulled = false;
  // window light spilling on the parapet and the air around the train
  const tl = T.cars * (T.len + T.gap), gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([-tl - 6, -4, -3, 6, -4, -3, 6, 7, -3, -tl - 6, 7, -3], 3)); gg.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new THREE.Mesh(gg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: U0, vertexShader: H + `in vec3 position; uniform float uX,uDir; out vec3 vL,vW; void main(){ vL=position; vW=vec3(uX+uDir*position.x,position.y+${T.y.toFixed(2)},position.z+${T.z.toFixed(2)}); gl_Position=view(vW); }`,
    fragmentShader: H + OCC + `in vec3 vL,vW; out vec4 o; uniform float uA; void main(){ float ex=smoothstep(6.,-5.,vL.x)*smoothstep(${(-tl - 6).toFixed(1)},${(-tl + 5).toFixed(1)},vL.x); float d=abs(vL.y-1.8); o=vec4(vec3(1.,.84,.62)*.075*uA*ex*exp(-d*.62)*occ(vW,.03),0.); }`, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false })); s.frustumCulled = false; s.renderOrder = 3;
  const scene = new THREE.Scene(); scene.add(m, s); env.track(scene);
  return { scene, uniforms: U0, span: tl };
}
