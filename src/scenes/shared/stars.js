import * as THREE from 'three';
// Real star positions, brightness and colours (NASA SVS Deep Star Maps, from Hipparcos/Tycho), drawn as pixel-sharp points.
// buf: uint16 x,y (screen, +-1.11), sqrt brightness, colour (blue<<8|red)
const V = `precision highp float; in vec3 position; in vec4 aCol; uniform float uPx,uT,uGain,uHor,uExt; uniform vec2 uOff; out vec4 vC; out float vS;
void main(){ vec2 p=position.xy+uOff; float k=position.z, e=smoothstep(uHor,uHor+uExt,p.y); float tw=1.+(.10+.30*(1.-e))*sin(uT*(1.1+2.3*fract(k*7.7))+k*50.)*sin(uT*.53+k*91.);
  float m=aCol.a*uGain*tw*mix(.12,1.,e); vS=(1.35+1.15*pow(aCol.a,.7))*uPx; gl_Position=vec4(p,0.,1.); gl_PointSize=vS*2.+1.; vC=vec4(aCol.rgb*vec3(1.,mix(.72,1.,e),mix(.45,1.,e))*m,1.); if(p.y<uHor-.02) gl_Position=vec4(3.); }`;
const F = `precision highp float; in vec4 vC; in float vS; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*(vS*2.+1.)/vS; o=vec4(vC.rgb*exp(-d*d*4.5),0.); }`;
export function createStars(buf, { gain = 6, horizon = -1, extinction = .5, max = 6000 } = {}) {
  const u = new Uint16Array(buf), n = Math.min(max, u.length >> 2), pos = new Float32Array(n * 3), col = new Float32Array(n * 4), lin = v => Math.pow(v / 255, 1.6);
  for (let i = 0; i < n; i++) { const k = i * 4, c = u[k + 3], r = lin(c & 255), b = lin(c >> 8), m = u[k + 2] / 65535; pos.set([(u[k] / 65535 - .5) / .45, (u[k + 1] / 65535 - .5) / .45, (i * .6180339) % 1], i * 3); col.set([r, (r + b) * .5 + .04, b, Math.min(1.6, Math.pow(m * m * 4, 1.35))], k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: F, uniforms: { uPx: { value: 1 }, uT: { value: 0 }, uGain: { value: gain }, uHor: { value: horizon }, uExt: { value: extinction }, uOff: { value: new THREE.Vector2() } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const p = new THREE.Points(g, mat); p.frustumCulled = false; return p;
}
