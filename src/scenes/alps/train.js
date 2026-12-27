// Red mountain railway set: two driving cars with sloping cabs and three coaches. Real geometry (body, roof gear, bogies, wheels,
// pantograph); paint, windows and doors are drawn in the shader at any distance. x along the car, y up from the rail head, z across.
import * as THREE from 'three';
export const LEN = 17.4, GAP = 18.2, CARS = 5;
const PAINT = 0, ROOF = 1, UNDER = 2, STEEL = 3, RUBBER = 4, FRONT = 5;
export function carGeometry(nose, last) { // nose +1 / -1: driving end; last: no gangway behind
  const P = [], N = [], K = [], I = [], hl = LEN / 2;
  const add = (g, k) => { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(k); } for (const i of g.index.array) I.push(i + b); g.dispose(); };
  const box = (w, h, d, x, y, z, k) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); add(g, k); };
  const rod = (a, b, r, k) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); add(g, k); };
  // body shell: straight sides leaning in slightly above the window sill, round eaves, low arched roof
  const half = [[1.22, .78], [1.32, .92], [1.34, 1.3], [1.34, 1.75], [1.31, 2.3], [1.27, 2.85], [1.22, 3.04], [1.11, 3.24], [.92, 3.40], [.62, 3.52], [.3, 3.58], [0, 3.6]], ring = [...half, ...half.slice(0, -1).reverse().map(([z, y]) => [-z, y])], n = ring.length;
  const xs = [-hl, -hl + .08, -hl + 1, 0, hl - 1, hl - .08, hl]; if (nose) for (const e of [.25, .5, .9, 1.4, 2, 2.6, 3.2]) xs.push(nose * (hl - e)); xs.sort((a, b) => a - b); const V = [];
  for (const x of xs) for (const [z, y] of ring) { let X = x, Y = y, Z = z; const d = nose ? hl - x * nose : 9, e = hl - Math.abs(x); if (d < 3.2) { const k = 1 - d / 3.2; Z *= 1 - .20 * k ** 4 - .04 * k; Y -= .34 * k ** 2.2 * Math.max(0, (y - 2.6) / 1); X -= nose * k ** 1.5 * (y > 1.75 ? 1.55 * ((y - 1.75) / 1.85) ** 1.15 : .25 * ((1.75 - y) / .97) ** 2); } else if (e < .05) { Z *= .97; Y = y > 2 ? y - .03 : y; } V.push([X, Y, Z]); }
  const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.Float32BufferAttribute(V.flat(), 3)); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } g.setIndex(ix); g.computeVertexNormals(); add(g, PAINT);
  for (const [e, s] of [[0, -1], [xs.length - 1, 1]]) { const c = new THREE.BufferGeometry(), q = V.slice(e * n, e * n + n), f = nose === s, m = []; // end wall: strips across, so the windscreen keeps its slope
    for (let j = 0; j < half.length; j++) { const a = q[j], b = q[n - 1 - j]; m.push(...a, ...(f ? [a[0] + s * .10, a[1], 0] : [a[0], a[1], 0]), ...b); } const t = []; for (let j = 0; j < half.length - 1; j++) for (const o of [0, 1]) { const u = j * 3 + o; t.push(u, u + 1, u + 3, u + 1, u + 4, u + 3); } c.setAttribute('position', new THREE.Float32BufferAttribute(m, 3)); c.setIndex(t); c.computeVertexNormals(); add(c, f ? FRONT : PAINT); }
  // running gear
  box(LEN - 8.2, .38, 2.2, 0, .62, 0, UNDER); box(2.6, .5, 2.3, -1.2, .5, 0, UNDER); box(1.5, .46, 2.3, 1.7, .52, 0, UNDER);
  for (const s of [-1, 1]) { const c = s * 5.75; for (const z of [-1, 1]) { box(2.9, .20, .12, c, .62, z * 1.02, UNDER); box(.5, .34, .18, c, .55, z * 1.06, UNDER); }
    for (const q of [-1, 1]) for (const z of [-1, 1]) { const w = new THREE.CylinderGeometry(.42, .42, .12, 20); w.rotateX(Math.PI / 2); w.translate(c + q, .42, z * .86); add(w, STEEL); const u = new THREE.CylinderGeometry(.16, .16, .16, 10); u.rotateX(Math.PI / 2); u.translate(c + q, .42, z * 1.02); add(u, UNDER); } }
  if (nose) { box(.5, .5, 2.0, nose * (hl - .45), .52, 0, UNDER); box(.5, .16, .3, nose * (hl + .02), .82, 0, UNDER); }
  if (!last) box(GAP - LEN + .1, 2.35, 1.7, -hl - (GAP - LEN) / 2, 2.05, 0, RUBBER);
  // roof
  if (nose) { const p = -nose * 2.2; box(2.6, .24, 1.5, nose * 2.6, 3.66, 0, ROOF); box(1.7, .18, 1.3, nose * -5.2, 3.64, 0, ROOF); for (const a of [-.55, .55]) for (const z of [-.45, .45]) box(.12, .22, .12, p + a, 3.66, z, STEEL); box(1.5, .07, 1.1, p, 3.80, 0, STEEL);
    rod([p - .6, 3.84, 0], [p + .75, 4.55, 0], .055, STEEL); rod([p + .75, 4.55, 0], [p - .25, 5.28, 0], .042, STEEL); for (const x of [-.16, .16]) rod([p - .25 + x, 5.30, -.75], [p - .25 + x, 5.30, .75], .035, STEEL); }
  else { box(3.2, .16, 1.4, 2.8, 3.62, 0, ROOF); box(3.2, .16, 1.4, -3.4, 3.62, 0, ROOF); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); o.setIndex(I); return o;
}
export const trainMat = (env, LIGHT, { HZ, TW, CAM, TH }) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uL: { value: .5 }, tN: { value: null }, uNose: { value: 0 }, uId: { value: 0 } },
  vertexShader: `precision highp float; in vec3 position,normal; in float aK; uniform mat4 modelMatrix; out vec3 vL,vN,vW,vM; flat out int vK; void main(){ vK=int(aK+.5); vL=position; vM=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; float z=w.z; vec2 u=vec2(.5+w.x/(z*${TW}), ${HZ}+(w.y-${CAM}.)/(z*${TH})); gl_Position=vec4((u.x*2.-1.)*z,((u.y-.26)/.17*2.-1.)*z,(z-160.)/120.*z-z*.5,z); }`,
  fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; in vec3 vL,vN,vW,vM; flat in int vK; out vec4 fragColor; ${env.glsl} ${LIGHT} uniform float uNose,uId;
  vec2 fw;
  float on(float d,float e){ return clamp(.5-d/max(e,1e-3),0.,1.); }                                              // coverage of a shape from its distance
  float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }           // rounded rectangle
  void main(){ vec3 V=normalize(vec3(0,${CAM}.,0)-vW), n=normalize(vN); if(dot(n,V)<0.) n=-n; vec3 L=normalize(vec3(-.80,.52,-.36)); fw=vec2(fwidth(vL.x),fwidth(vL.y)); float e=max(fw.x,fw.y)*.9;
    const vec3 RED=vec3(.270,.017,.014), CREAM=vec3(.62,.59,.52); vec3 a=RED; float win=0.,gl=0.,occ=1.,spec=.05; float lit=0.;
    if(vK==${PAINT}||vK==${FRONT}){ a=mix(a,vec3(.20,.205,.21),on(3.07-vL.y,fw.y)); a=mix(a,vec3(.10,.10,.105),on(vL.y-.96,fw.y)); float ln=on(abs(vL.y-1.52)-.045,fw.y); 
      if(vK==${PAINT}&&abs(vL.z)>.9&&vL.y<3.1){ float d=uNose!=0.?${(LEN / 2).toFixed(2)}-vL.x*uNose:99., x=vL.x; a=mix(a,CREAM,ln*step(.9,d));
        float dx=uNose!=0.?abs(x+uNose*1.0)-5.6:abs(x)-6.95; float door=rr(vec2(uNose!=0.?(x*uNose>0.?x*uNose-4.15:x*uNose+7.35):abs(x)-7.35,vL.y-1.93),vec2(.46,1.0),.10); a=mix(a,a*.45,on(abs(door)-.025,e)); win=max(win,on(rr(vec2(uNose!=0.?(x*uNose>0.?x*uNose-4.15:x*uNose+7.35):abs(x)-7.35,vL.y-2.27),vec2(.27,.47),.09),e));
        float lim=uNose!=0.?step(x*uNose,3.3)*step(-6.6,x*uNose):step(abs(x),6.6); float p=1.65, c=(fract(x/p+(uNose!=0.?0.:.0))-.5)*p; float w=rr(vec2(c,vL.y-2.24),vec2(.66,.50),.10); win=max(win,on(w,e)*lim); a=mix(a,vec3(.42,.41,.39),on(abs(w)-.03,e)*lim*.55); lit=step(.62,hash11(floor(x/p)+uId*7.3));
        if(uNose!=0.) { win=max(win,on(rr(vec2(d-2.32,vL.y-2.30),vec2(.40,.40),.10),e)); float fx=1.55*pow(max(vL.y-1.75,0.)/1.85,1.15); win=max(win,on(rr(vec2(d-fx-.16,vL.y-2.36),vec2(.24,.46),.10),e)); } }
      if(vK==${FRONT}){ win=max(win,on(rr(vec2(vL.z,vL.y-2.42),vec2(.98,.50),.16),e)); a=mix(a,CREAM,ln); for(float s=-1.;s<2.;s+=2.) gl+=on(length(vec2(vL.z-s*.72,vL.y-1.28))-.12,e); gl+=.8*on(length(vec2(vL.z,vL.y-3.02))-.09,e); } }
    else if(vK==${ROOF}) a=vec3(.24,.245,.25); else if(vK==${UNDER}){ a=vec3(.040,.038,.036); occ=.45; } else if(vK==${STEEL}){ a=vec3(.13,.125,.12); spec=.25; if(vL.y<1.) occ=.6; } else { a=vec3(.030,.030,.032); occ=.6; a*=.8+.4*step(.5,fract(vL.x*9.)); }
    float s=cloudSh(vW.xz), nl=max(dot(n,L),0.)*occ, up=.5+.5*n.y; vec3 amb=mix(vec3(.20,.21,.17),vec3(.42,.50,.64),up)*occ*skyC(), sun=vec3(2.7,2.43,2.0)*sunC()*s; float dirt=.90+.16*texture(tN,vec2(vW.x*0.+vL.x*.05+uId*.3,vL.y*.21)).a; vec3 c=a*dirt*(amb+sun*nl); vec3 H=normalize(V+L); c+=sun*spec*pow(max(dot(n,H),0.),50.)*(1.-win)*occ;
    vec3 R=reflect(-V,n); float bank=.10*(vnoise(vec2(vW.x*.23,2.))-.5); vec3 envc=mix(vec3(.050,.075,.045),mix(vec3(.50,.58,.70),vec3(.22,.34,.58),sat(R.y*1.5)),smoothstep(-.02,.22,R.y+bank))*skyC(); float F=fresnel(max(dot(n,V),0.),.05); if(vK==${PAINT}||vK==${FRONT}) c+=envc*F*.35; vec3 g=vec3(.012,.015,.018)+envc*(.10+F*.9)+vec3(.30,.19,.09)*.16*lit*smoothstep(1.7,2.5,vL.y); c=mix(c,g,win); c+=gl*vec3(1.6,1.5,1.25);
    float t=length(vW-vec3(0,${CAM}.,0)); c=mix(c,vec3(.44,.50,.58),1.-exp(-t/9000.)); fragColor=vec4(c,1.); }` });
