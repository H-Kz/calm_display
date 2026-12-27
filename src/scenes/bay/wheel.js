// Ferris wheel: rims, truss, spokes and legs as thin screen-space ribbons, upright cabins, warm white lamps. All in metres, one projection with the traced picture.
import * as THREE from 'three';
import { CAM, WHEEL } from './common.js';
export const TX = CAM.th * 16 / 9;
export const project = (x, y, z) => [.5 + x / z / TX / 2, CAM.hz + (y - CAM.h) / z / CAM.th / 2];
const N = 30, R = WHEEL.r, D = 3.4;
const PROJ = `vec2 ndc(vec3 w){ return vec2(w.x/w.z/${TX.toFixed(6)},${(2 * CAM.hz - 1).toFixed(4)}+(w.y-${CAM.h.toFixed(1)})/w.z/${CAM.th.toFixed(6)}); }
uniform float uA; uniform vec2 uRes; vec3 wheel(vec3 p,float rot){ float a=rot*uA,c=cos(a),s=sin(a); p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y); float cy=${Math.cos(WHEEL.yaw).toFixed(5)},sy=${Math.sin(WHEEL.yaw).toFixed(5)}; return vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z)+vec3(${WHEEL.x.toFixed(1)},${WHEEL.y.toFixed(1)},${WHEEL.z.toFixed(1)}); }`;
export function createWheel(env) {
  const A = [], B = [], K = [], pol = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z], line = (a, b, w, rot, e) => { A.push(...a); B.push(...b); K.push(w, rot, e); }, TAU = Math.PI * 2;
  for (const s of [1, -1]) { const z = s * D, M = N * 4; for (let i = 0; i < M; i++) { const a = i / M * TAU, b = (i + 1) / M * TAU; line(pol(R, a, z), pol(R, b, z), .42, 1, .9); line(pol(R - 5, a, z), pol(R - 5, b, z), .30, 1, .7); line(pol(i % 2 ? R : R - 5, a, z), pol(i % 2 ? R - 5 : R, b, z), .16, 1, .6); }
    for (let i = 0; i < N; i++) { const a = i / N * TAU; line(pol(2.2, a + (i % 2 ? .5 : -.5), s * 4.6), pol(R - 5, a, z), .13, 1, .55); } }
  for (let i = 0; i < N * 2; i++) { const a = i / N / 2 * TAU; line(pol(R, a, D), pol(R, a, -D), .2, 1, .7); line(pol(R - 5, a, D), pol(R - 5, a, -D), .16, 1, .5); }
  for (const s of [1, -1]) { for (const x of [-1, 1]) { line([0, 0, s * 6], [x * 25, -63.6, s * 12], 1.5, 0, .75); line([x * 12.5, -31.8, s * 9], [x * 12.5, -31.8, -s * 9], .5, 0, .4); } line([-12.5, -31.8, s * 9], [12.5, -31.8, s * 9], .7, 0, .5); } line([0, 0, -7], [0, 0, 7], 3.2, 0, .9);
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }, ia = (g, n, a, k) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k));
  const U = { uA: { value: 0 }, uRes: { value: new THREE.Vector2(1920, 1080) }, uL: { value: 1 } }, H = 'precision highp float; precision highp int;\n' + env.glsl + PROJ, scene = env.track(new THREE.Scene());
  const add = (g, vs, fs) => { const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide, vertexShader: H + vs, fragmentShader: H + 'uniform float uL; out vec4 o;' + fs, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = scene.children.length; scene.add(m); };
  let g = quad(); ia(g, 'aA', A, 3); ia(g, 'aB', B, 3); ia(g, 'aK', K, 3);
  add(g, `in vec3 position,aA,aB,aK; out vec4 vC; out float vX; out vec3 vP; void main(){ vec3 a=wheel(aA,aK.y),b=wheel(aB,aK.y); vec2 p=ndc(a),q=ndc(b),d=(q-p)*uRes; float l=length(d); d/=max(l,1e-4); vec2 n=vec2(-d.y,d.x); float t=position.y*.5+.5; float px=aK.x/a.z/${CAM.th.toFixed(6)}*uRes.y*.5, w=max(px,1.1); vP=mix(a,b,t); vX=position.x; vC=vec4(aK.z,min(px/1.1,1.),aK.x,aK.y); gl_Position=vec4(mix(p,q,t)+(n*position.x*w*.5*2.+d*position.y*.0)/uRes,0.,1.); }`,
    `in vec4 vC; in float vX; in vec3 vP; void main(){ float h=vP.y; float up=vC.w>.5?1.:.35+.9*exp(-h/16.); vec3 c=vec3(1.,.83,.62)*.30*vC.x*up*uL+vec3(.02,.026,.04); float a=vC.y*.95; o=vec4(c*(1.-.45*vX*vX)*a,a); }`);
  g = quad(); ia(g, 'aI', Array.from({ length: N }, (_, i) => i), 1);
  add(g, `in vec3 position; in float aI; out vec2 vU; out float vI; void main(){ float a=(aI+.5)/${N}.*6.2831853; vec3 c=wheel(vec3(cos(a),sin(a),0.)*${R + .2},1.); vU=position.xy; vI=aI; gl_Position=vec4(ndc(c+vec3(position.x*2.2,position.y*2.0-1.6,0.)),0.,1.); }`,
    `in vec2 vU; in float vI; void main(){ vec2 p=vU*vec2(2.2,2.); float d=length(max(abs(p+vec2(0.,.2))-vec2(1.05,.75),0.))-.7; float aa=fwidth(d)+1e-4, a=smoothstep(aa,-aa,d); float gl=smoothstep(.95,.75,abs(p.y-.05))*smoothstep(1.6,1.4,abs(p.x))*smoothstep(.04,.12,abs(p.x)); vec3 c=mix(vec3(.10,.10,.105),vec3(1.,.80,.54)*(.55+.35*hash21(vec2(vI,3.)))*uL,gl); o=vec4(c*a,a); }`);
  const L = []; for (const s of [1, -1]) for (let i = 0; i < N * 4; i++) L.push(...pol(R + .3, i / N / 4 * TAU, s * (D + .3)), s > 0 ? .75 : 1); for (let i = 0; i < N; i++) for (let k = 1; k < 9; k++) L.push(...pol(5 + k * 5, i / N * TAU, -(4.6 - .13 * k)), .42 - .012 * k);
  g = quad(); ia(g, 'aL', L, 4);
  add(g, `in vec3 position; in vec4 aL; out vec2 vU; out float vK; void main(){ vec3 c=wheel(aL.xyz,1.); float px=.42/c.z/${CAM.th.toFixed(6)}*uRes.y*.5, w=max(px,1.25); vK=aL.w*min(1.,px*px/(w*w)*4.); vU=position.xy; gl_Position=vec4(ndc(c)+position.xy*w*2.*1.3/uRes,0.,1.); }`,
    `in vec2 vU; in float vK; void main(){ float a=exp(-dot(vU,vU)*2.6)*smoothstep(1.,.6,length(vU)); o=vec4(vec3(1.,.74,.44)*5.6*vK*uL*a,a*.6*vK); }`);
  return { scene, uniforms: U };
}
