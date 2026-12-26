import * as THREE from 'three';
import { GLSL, QUAD_VERT } from './glsl.js';

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
export const fullTri = tri;
const cam = new THREE.Camera();

export class Pass {
  constructor(frag, uniforms = {}, o = {}) {
    this.uniforms = { uZ: { value: o.z ?? (o.depth ? 1 : 0) }, ...uniforms };
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;\n' + QUAD_VERT,
      fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D;\nin vec2 vUv;\n'
        + (/layout\s*\(\s*location/.test(frag) ? '' : 'out vec4 fragColor;\n') + GLSL + '\n' + frag,
      uniforms: this.uniforms, depthTest: !!o.depth, depthWrite: !!o.depth,
      transparent: !!(o.transparent || o.blending !== undefined), blending: o.blending ?? (o.transparent ? THREE.NormalBlending : THREE.NoBlending),
      ...(o.material || {}),
    });
    this.material.name = o.name || 'quad';
    this.mesh = new THREE.Mesh(tri, this.material); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixAutoUpdate = false; this.scene.userData.engine = true;
    this.camera = cam;
  }
  render(renderer, target) { renderer.setRenderTarget(target); renderer.render(this.scene, cam); }
  dispose() { this.material.dispose(); }
}

const LEVELS = 5;
const DOWN = `uniform sampler2D tSrc; uniform vec2 uPx; uniform vec2 uKnee; uniform bool uFirst;
vec3 s(vec2 o){ vec3 c=texture(tSrc,vUv+o*uPx).rgb; if(uFirst){ c=min(max(c,0.),60.); float l=max(c.r,max(c.g,c.b)); float k=clamp(l-uKnee.x+uKnee.y,0.,2.*uKnee.y); k=k*k/(4.*uKnee.y+1e-4); c*=max(k,l-uKnee.x)/max(l,1e-4); c/=1.+.15*luma(c);} return c; }
void main(){ vec3 c=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25; if(uFirst) c/=max(1.-.15*luma(c),.05); fragColor=vec4(c,1); }`;
const UP = `uniform sampler2D tSrc; uniform vec2 uPx; uniform float uGain;
vec3 s(vec2 o){ return texture(tSrc,vUv+o*uPx).rgb; }
void main(){ vec3 c=s(vec2(0))*4.+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)); fragColor=vec4(c/16.*uGain,1); }`;

// Tone map: identity in the lower half, soft shoulder to a 14x white. Blend of per-channel (natural fire
// yellowing) and hue-preserving (sunset stays red, never neon), with highlights easing to white.
const FINAL = `uniform sampler2D tSrc,tBloom,tPrev; uniform float uExposure,uBloom,uVignette,uMix,uSeed; uniform int uMode;
const float A=.55, W=14.;
float cv(float x){ float k=(max(x,A)-A)/(1.-A), w=(W-A)/(1.-A); return x<A?x:A+(1.-A)*(k*(1.+k/(w*w))/(1.+k)); }
vec3 tone(vec3 c){ c=max(c,0.); c=min(c,vec3(W)); vec3 pc=vec3(cv(c.r),cv(c.g),cv(c.b)); float p=max(c.r,max(c.g,c.b)); if(p<A) return c;
  float tp=cv(p); vec3 hp=c*(tp/p); float d=1.-1./(.09*(p-tp)+1.); return sat(mix(mix(hp,pc,.4+.5*d),vec3(tp),d*.6)); }
void main(){ vec3 c;
  if(uMode==0){ c=texture(tSrc,vUv).rgb; if(!(c.r+c.g+c.b<1e6)) c=vec3(0); c+=texture(tBloom,vUv).rgb*uBloom;
    vec2 q=(vUv-.5)*vec2(1.15,1.); c*=uExposure*(1.-uVignette*smoothstep(.12,.62,dot(q,q)*1.6)); c=toSRGB(tone(c)); }
  else if(uMode==1) c=texture(tSrc,vUv).rgb; else c=vec3(.02,.025,.035);
  if(uMix<1.) c=mix(texture(tPrev,vUv).rgb,c,uMix);
  vec2 n=hash22(gl_FragCoord.xy+uSeed); c+=(n.x+n.y-1.)/255.; fragColor=vec4(c,1); }`;

export class Post {
  constructor(renderer) {
    this.r = renderer; this.w = this.h = 0;
    this.down = new Pass(DOWN, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uKnee: { value: new THREE.Vector2(1, .5) }, uFirst: { value: false } }, { name: 'bloom-down' });
    this.up = new Pass(UP, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uGain: { value: 1 } }, { name: 'bloom-up', blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation } });
    this.fin = new Pass(FINAL, { tSrc: { value: null }, tBloom: { value: null }, tPrev: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0 }, uVignette: { value: 0 }, uMix: { value: 1 }, uSeed: { value: 0 }, uMode: { value: 2 } }, { name: 'final' });
    this.hdr = null; this.mips = []; this.snaps = []; this.snapIx = 0;
  }
  compile() { return Promise.all([this.down, this.up, this.fin].map(p => this.r.compileAsync(p.scene, p.camera))); }
  resize(w, h, samples) {
    if (this.hdr && this.w === w && this.h === h && this.samples === samples) return;
    const sizeChanged = this.w !== w || this.h !== h;
    this.w = w; this.h = h; this.samples = samples;
    this.hdr?.dispose();
    this.hdr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, resolveDepthBuffer: false });
    if (!sizeChanged) return;
    this.mips.forEach(m => m.dispose()); this.mips = [];
    for (let i = 0, a = w >> 2, b = h >> 2; i < LEVELS; i++, a = Math.max(2, a >> 1), b = Math.max(2, b >> 1))
      this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false }));
    const old = this.snaps; this.snaps = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }));
    if (old.length) { // keep the picture alive through a resize
      const u = this.fin.uniforms; const s = [u.tSrc.value, u.uMode.value, u.uMix.value];
      u.tSrc.value = old[this.snapIx].texture; u.uMode.value = 1; u.uMix.value = 1; this.fin.render(this.r, this.snaps[this.snapIx]);
      [u.tSrc.value, u.uMode.value, u.uMix.value] = s; old.forEach(o => o.dispose());
    }
  }
  bloom(p) {
    const r = this.r, d = this.down.uniforms, u = this.up.uniforms, m = this.mips;
    const th = p.bloomThreshold ?? 1; d.uKnee.value.set(th, Math.max(.05, th * .5));
    let src = this.hdr;
    m.forEach((t, i) => { d.tSrc.value = src.texture; d.uFirst.value = i === 0; d.uPx.value.set(1 / src.width, 1 / src.height); this.down.render(r, t); src = t; });
    for (let i = m.length - 1; i > 0; i--) { u.tSrc.value = m[i].texture; u.uPx.value.set(1 / m[i].width, 1 / m[i].height); u.uGain.value = .85; this.up.render(r, m[i - 1]); }
  }
  // mode 0 live HDR, 1 display-ready image, 2 nothing yet
  final(p, mode, tex, mix, target = null, seed = 0) {
    const u = this.fin.uniforms, live = mode === 0;
    if (live && (p.bloom ?? .25) > 0) this.bloom(p);
    u.tSrc.value = live ? this.hdr.texture : tex; u.tBloom.value = this.mips[0].texture; u.tPrev.value = this.snaps[this.snapIx].texture;
    u.uMode.value = mode; u.uMix.value = mix; u.uExposure.value = p.exposure ?? 1; u.uBloom.value = (p.bloom ?? .25) * .5; u.uVignette.value = p.vignette ?? .25; u.uSeed.value = seed;
    this.fin.render(this.r, target);
  }
  snapshot(p, mode, tex, mix) { const n = 1 - this.snapIx; this.final(p, mode, tex, mix, this.snaps[n]); this.snapIx = n; }
}
