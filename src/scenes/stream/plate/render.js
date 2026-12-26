// Browser half of the offline plate renderer. Direct light from many jittered directions = soft sun + full sky occlusion.
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { GLSL } from '../../../core/glsl.js'; import { rng } from '../../../core/rng.js';
export { THREE, GLSL };
const V = /* glsl */`

varying vec3 vW,vNw; varying vec2 vU; varying float vId; uniform mat4 uVP; 
#ifdef TWO_UV
#endif
uniform sampler2D tTop; uniform mat4 uTopM; uniform float uIsShadow;
VDECL
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vU=uv; vId=0.;
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vId=float(gl_InstanceID);
#endif
 p=modelMatrix*p; n=mat3(modelMatrix)*n; VMAIN
 vW=p.xyz; vNw=n; gl_Position=uVP*p; }`;
const FH = /* glsl */`
varying vec3 vW,vNw; varying vec2 vU; varying float vId; uniform vec3 uCam; uniform sampler2D tMap,tNor,tAlpha,tRough,tShadow,tTop; uniform mat4 uShM,uTopM; uniform vec3 uLD,uLC,uTint; uniform float uNorS,uTrans,uMode,uBias,uRoughK,uTexel; uniform vec2 uUvS; uniform bool uHasA,uHasN,uHasM;
struct S{ vec3 alb; float rough; vec3 n; float a; float trans; float spec; };
float topH(vec2 xz){ vec4 q=uTopM*vec4(xz.x,0.,xz.y,1.); return texture2D(tTop,q.xy*.5+.5).r; }
vec3 bumpN(vec3 N,vec3 t){ vec3 dp1=dFdx(vW),dp2=dFdy(vW); vec2 d1=dFdx(vU*uUvS),d2=dFdy(vU*uUvS); vec3 p2=cross(dp2,N),p1=cross(N,dp1); vec3 T=p2*d1.x+p1*d2.x,B=p2*d1.y+p1*d2.y; float m=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); return normalize(T*m*t.x+B*m*t.y+N*t.z); }
float shadow(vec3 w,vec3 n){ vec4 q=uShM*vec4(w+n*uBias*1.5,1.); vec2 u=q.xy*.5+.5; float z=q.z*.5+.5-uBias*.02; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 1.; vec2 f=fract(u/uTexel-.5); vec2 b=(floor(u/uTexel-.5)+.5)*uTexel;
 float a=step(z,texture2D(tShadow,b).r),c=step(z,texture2D(tShadow,b+vec2(uTexel,0)).r),d=step(z,texture2D(tShadow,b+vec2(0,uTexel)).r),e=step(z,texture2D(tShadow,b+vec2(uTexel)).r); return mix(mix(a,c,f.x),mix(d,e,f.x),f.y); }
`;
const FM = /* glsl */`
void main(){ S s; s.alb=uHasM?toLinear(texture2D(tMap,vU*uUvS).rgb)*uTint:uTint; s.rough=.8; s.a=uHasA?texture2D(tAlpha,vU).r:1.; s.trans=uTrans; s.spec=.04; if(s.a<.5) discard;
 vec3 g=normalize(vNw); if(!gl_FrontFacing) g=-g; s.n=g; if(uHasN&&uMode>.5){ vec3 t=texture2D(tNor,vU*uUvS).xyz*2.-1.; t.xy*=uNorS; s.n=bumpN(g,normalize(t)); }
 SURF
 if(uMode<.5){ gl_FragColor=vec4(gl_FragCoord.z,vW.y,0,1); return; }
 if(uMode>1.5){ if(uMode<2.5) gl_FragColor=vec4(length(vW-uCam),s.n); else if(uMode<3.5) gl_FragColor=vec4(vW,1.); else gl_FragColor=vec4(s.alb,1.); return; }
 vec3 Vv=normalize(uCam-vW); float nl=dot(s.n,uLD); float dif=max(nl,0.); float back=max(-nl,0.)*s.trans; 
 float sh=(uLC.r<0.)?1.:shadow(vW,g*sign(dot(g,uLD)+1e-4)); vec3 L=abs(uLC);
 vec3 H=normalize(Vv+uLD); float a=max(s.rough*s.rough,.004),nh=max(dot(s.n,H),0.),d=a*a/(3.14159*pow(nh*nh*(a*a-1.)+1.,2.)),k=a*.5,nv=max(dot(s.n,Vv),.02); float G=1./((nv*(1.-k)+k)*(dif*(1.-k)+k)*4.+1e-3); float F=s.spec+(1.-s.spec)*pow(1.-max(dot(H,Vv),0.),5.);
 vec3 c=s.alb*(dif+back)/3.14159+min(d*G*F,30.)*dif; gl_FragColor=vec4(c*L*sh,1.); }`;

export async function run(recipe, o) {
  const W = o.w || 1920, H = o.h || 1080, N = o.n || 160, r = rng('plate');
  const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.autoClear = false; R.setClearColor(0, 0); R.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.debug.onShaderError = (gl, p, v, f) => { console.log(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)); };
  const TL = new THREE.TextureLoader(), tex = async (f, rep = true) => { const t = await TL.loadAsync('/' + f); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 16; t.colorSpace = THREE.NoColorSpace; return t; };
  const ft = (w, h, f = THREE.LinearFilter, mips) => new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, minFilter: f, magFilter: f, depthBuffer: true, format: THREE.RGBAFormat, generateMipmaps: !!mips });
  const SM = o.sm || 4096, sh = new THREE.WebGLRenderTarget(SM, SM, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const shared = { uVP: { value: new THREE.Matrix4() }, uShM: { value: new THREE.Matrix4() }, uTopM: { value: new THREE.Matrix4() }, tShadow: { value: null }, tTop: { value: null }, uLD: { value: new THREE.Vector3() }, uLC: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uMode: { value: 1 }, uBias: { value: .03 }, uTexel: { value: 1 / SM }, uIsShadow: { value: 0 } };
  const white = shared.tShadow.value = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const mats = [];
  function material({ map, nor, alpha, tint = [1, 1, 1], norS = 1, trans = 0, uvS = [1, 1], surf = '', decl = '', vdecl = '', vmain = '', uniforms = {}, side = THREE.DoubleSide }) {
    const m = new THREE.ShaderMaterial({ side, vertexShader: V.replace('VDECL', () => GLSL + vdecl).replace('VMAIN', () => vmain), fragmentShader: GLSL + FH + decl + FM.replace('SURF', () => surf),
      uniforms: { ...shared, tMap: { value: map || white }, tNor: { value: nor || white }, tAlpha: { value: alpha || white }, tRough: { value: white }, uTint: { value: new THREE.Vector3(...tint) }, uNorS: { value: norS }, uTrans: { value: trans }, uRoughK: { value: 1 }, uUvS: { value: new THREE.Vector2(...uvS) }, uHasA: { value: !!alpha }, uHasN: { value: !!nor }, uHasM: { value: !!map }, ...uniforms } });
    mats.push(m); return m; }
  // glTF -> [{geometry, name, map, nor}] per node, transforms baked, centred on x/z of the node origin
  async function model(dir) { const g = await new GLTFLoader().loadAsync(`/${dir}/${dir.split('/').pop()}.gltf`); g.scene.updateMatrixWorld(true); const out = [];
    for (const n of g.scene.children) { const parts = []; n.traverse(m => { if (!m.isMesh) return; const G = m.geometry.clone(), M = m.matrixWorld.clone(); M.elements[12] -= n.position.x; M.elements[13] -= n.position.y; M.elements[14] -= n.position.z; G.applyMatrix4(M); if (!G.index) G.setIndex([...Array(G.attributes.position.count).keys()]);
      const mm = m.material, T = t => { if (!t) return null; if (t.userData.d) return t; const c = t; c.userData.d = 1; c.colorSpace = THREE.NoColorSpace; c.anisotropy = 16; c.needsUpdate = true; return c; }; if (mm.map && G.attributes.uv) { mm.map.updateMatrix(); const e = mm.map.matrix, uv = G.attributes.uv.clone(); uv.applyMatrix3(e); G.setAttribute('uv', uv); }
      for (const k of ['tangent','color','color_1']) G.deleteAttribute(k); G.computeBoundingBox(); parts.push({ geometry: G, name: mm.name, map: T(mm.map), nor: T(mm.normalMap), box: G.boundingBox }); }); out.push({ name: n.name, parts }); }
    return out; }
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
  const ctx = { THREE, R, scene, rng, tex, model, material, shared, o, W, H, ft, quad, orthoMap, white };
  function quad(frag, uniforms, target) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: GLSL + 'varying vec2 vUv;' + frag, uniforms, depthTest: false, depthWrite: false })); const s = new THREE.Scene(); s.add(m); R.setRenderTarget(target); R.render(s, new THREE.Camera()); m.geometry.dispose(); m.material.dispose(); }
  const dummy = new THREE.Camera(); const draw = t => { R.setRenderTarget(t); R.clear(); R.render(scene, dummy); };
  scene.traverse(() => { });
  // orthographic map from direction d over box (center c, half size e, half depth z): shadow matrix -> VP
  function ortho(c, d, e, z) { const cam = new THREE.OrthographicCamera(-e, e, e, -e, 0, 2 * z); cam.position.copy(c).addScaledVector(d, z); cam.up.set(0, 1, 0); if (Math.abs(d.y) > .98) cam.up.set(0, 0, -1); cam.lookAt(c); cam.updateMatrixWorld(true); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }
  function orthoMap(c, d, e, z, size) { const t = ft(size, size, THREE.LinearFilter); const M = ortho(c, d, e, z); shared.uVP.value.copy(M); shared.uMode.value = 0; draw(t); shared.uMode.value = 1; return { t, M }; }
  const cfg = await recipe(ctx); scene.traverse(m => { m.frustumCulled = false; });
  const cam = cfg.camera; cam.updateMatrixWorld(true); shared.uCam.value.setFromMatrixPosition(cam.matrixWorld);
  const jit = (x, y) => { cam.setViewOffset(W, H, x, y, W, H); if (cfg.shift) { cam.view.offsetY += cfg.shift * H; } cam.updateProjectionMatrix(); return new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); };
  const img = ft(W, H, THREE.NearestFilter); let acc = ft(W, H, THREE.NearestFilter), ac2 = ft(W, H, THREE.NearestFilter); R.setRenderTarget(acc); R.clear();
  const add = w => { quad('uniform sampler2D a,b; uniform float w; void main(){ gl_FragColor=texture2D(a,vUv)+w*texture2D(b,vUv); }', { a: { value: acc.texture }, b: { value: img.texture }, w: { value: w } }, ac2);[acc, ac2] = [ac2, acc]; };
  const save = async (t, name) => { const d = new Float32Array(W * H * 4); R.readRenderTargetPixels(t, 0, 0, W, H, d); await fetch('/' + name, { method: 'POST', body: d }); };
  const halton = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
  const passes = async (lights, name) => { R.setRenderTarget(acc); R.clear(); const n = lights.length; for (let i = 0; i < n; i++) { const l = lights[i], q = cfg.regions || [[cfg.center, cfg.extent, cfg.depth]], [c, e, z] = q[0];
      if (l.shadow !== false) { shared.uShM.value.copy(ortho(c, l.d, e, z)); shared.uVP.value.copy(shared.uShM.value); shared.uMode.value = 0; shared.tShadow.value = white; R.setRenderTarget(sh); R.setClearColor(0xffffff, 1); R.clear(); R.render(scene, dummy); R.setClearColor(0, 0); shared.tShadow.value = sh.texture; }
      shared.uVP.value.copy(jit(halton(i + 1, 2) - .5, halton(i + 1, 3) - .5)); shared.uMode.value = 1; shared.uLD.value.copy(l.d); shared.uLC.value.set(...l.c); if (l.shadow === false) shared.uLC.value.multiplyScalar(-1); draw(img); add(1);
      if (i % 8 === 7) { R.getContext().finish(); await new Promise(r => setTimeout(r, 0)); } } await save(acc, name); };
  const t0 = performance.now();
  for (const [name, lights] of Object.entries(cfg.lights(N))) { await passes(lights, name + '.f32'); console.log(name, lights.length, 'passes', ((performance.now() - t0) / 1000).toFixed(1) + 's'); }
  for (const [mode, name] of [[2, 'geo'], [4, 'alb']]) { const K = mode === 2 ? 1 : 16; R.setRenderTarget(acc); R.clear(); for (let i = 0; i < K; i++) { shared.uVP.value.copy(jit(K > 1 ? halton(i + 1, 2) - .5 : 0, K > 1 ? halton(i + 1, 3) - .5 : 0)); shared.uMode.value = mode; draw(img); add(1 / K); } await save(acc, name + '.f32'); }
  return { ok: 1, s: (performance.now() - t0) / 1000, tris: R.info.render.triangles };
}
// helpers for recipes: cone around d, and cosine-free uniform sky dome with radiance fn -> irradiance weights
export function cone(d, half, n, c, r) { const a = new THREE.Vector3(1, 0, 0).cross(d).normalize(), b = d.clone().cross(a); return Array.from({ length: n }, (_, i) => { const q = Math.sqrt((i + .5) / n) * Math.tan(half), p = i * 2.399963 + r; return { d: d.clone().addScaledVector(a, q * Math.cos(p)).addScaledVector(b, q * Math.sin(p)).normalize(), c: c.map(x => x / n) }; }); }
export function dome(n, sky, { min = .03, r = 0 } = {}) { return Array.from({ length: n }, (_, i) => { const y = min + (1 - min) * (i + .5) / n, q = Math.sqrt(1 - y * y), p = i * 2.399963 + r, d = new THREE.Vector3(q * Math.cos(p), y, q * Math.sin(p)); return { d, c: sky(d).map(x => x * 2 * Math.PI / n) }; }); }
