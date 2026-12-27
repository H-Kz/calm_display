// Offline path-like rasteriser: many passes, each with one shadowed light (sun disc or one sky direction), sub-pixel jitter, all accumulated.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLSL } from 'calm:glsl';
export { THREE };
export const loadGltf = url => new Promise((res, rej) => new GLTFLoader().load(url, res, undefined, rej));
const VERT = `precision highp float; precision highp int; uniform mat4 modelMatrix,uVP; uniform vec3 uOff; in vec3 position,normal; in vec2 uv; 
#ifdef USE_INSTANCING
in mat4 instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
in vec3 instanceColor;
#endif
#ifdef USE_COLOR
in vec3 color;
#endif
out vec3 vW,vN,vC,vL; out vec2 vU;
void main(){ mat4 m=modelMatrix; vC=vec3(1);
#ifdef USE_INSTANCING
m=modelMatrix*instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
vC*=instanceColor;
#endif
#ifdef USE_COLOR
vC*=color;
#endif
vL=position; vec4 w=m*vec4(position,1.); vW=w.xyz; vN=mat3(m)*normal; vU=uv; gl_Position=uVP*w; }`;
const U = { uVP: { value: new THREE.Matrix4() }, uSun: { value: 0 }, uLDir: { value: new THREE.Vector3() }, uLCol: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uSM: { value: [] }, uSMat: { value: [] }, uSeed: { value: 0 }, uTexel: { value: [] }, uClipY: { value: -1e9 } };
export const shared = U;
export function material(o = {}) { // o: map, color, cut, trans, gloss, surf (GLSL), uniforms, haze GLSL set globally by setHaze
  const NC = CFG.cascades.length;
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexColors: !!o.vertexColors, vertexShader: VERT, uniforms: { ...U, tMap: { value: o.map || null }, uCol: { value: new THREE.Vector3(...(o.color || [1, 1, 1])) }, ...(o.uniforms || {}) },
    fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; in vec3 vW,vN,vC,vL; in vec2 vU; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${GLSL}
uniform sampler2D tMap; uniform sampler2D uSM[${NC}]; uniform mat4 uSMat[${NC}]; uniform float uTexel[${NC}]; uniform vec3 uCol,uLDir,uLCol,uCam; uniform float uSeed,uClipY,uSun;
${o.pars || ''}
${CFG.haze || 'vec3 haze(vec3 c,vec3 p,float t){ return c; }'}
${CFG.aux || 'vec4 aux(vec3 p,float t){ return vec4(t/1000.,0,0,1); }'}
float sh1(sampler2D s,vec3 q){ vec2 r=(hash22(gl_FragCoord.xy+uSeed*17.3)-.5)*2.2; vec2 z=q.xy*vec2(textureSize(s,0))+r; return texelFetch(s,ivec2(z),0).r<q.z?0.:1.; }
float shadow(vec3 p,vec3 n){ ${Array.from({ length: NC }, (_, i) => `{ vec3 q=(uSMat[${i}]*vec4(p+n*uTexel[${i}]*1.6+uLDir*uTexel[${i}]*1.2,1.)).xyz*.5+.5; if(q.x>.003&&q.x<.997&&q.y>.003&&q.y<.997&&q.z<1.) return sh1(uSM[${i}],q); }`).join('\n')} return 1.; }
void main(){ if(vW.y<uClipY) discard; vec3 alb=uCol*vC; float gloss=${(o.gloss || 0).toFixed(3)}, trans=${(o.trans || 0).toFixed(3)}, emi=0.; vec3 emc=vec3(0); ${o.map ? `vec4 tx=texture(tMap,vU); if(tx.a<${(o.cut ?? .4).toFixed(2)}) discard; alb*=tx.rgb;` : ''}
 vec3 V=normalize(uCam-vW), n=normalize(vN); vec3 p=vW; ${o.surf || ''} if(dot(n,V)<0.) n=-n; float nl=dot(n,uLDir); float s=shadow(vW,n); 
 vec3 c=alb*uLCol*(max(nl,0.)+trans*max(-nl,0.))*s; if(gloss>0.){ vec3 h=normalize(V+uLDir); c+=uLCol*s*gloss*max(nl,0.)*pow(max(dot(n,h),0.),40.)*(.04+.96*pow(1.-max(dot(V,h),0.),5.))*8.; } c+=emc*(1.-uSun);
 float t=length(vW-uCam); o0=vec4(haze(c,vW,t),1.); o1=aux(vW,t); }` });
  m.userData.cut = o.map ? (o.cut ?? .4) : 0; return m;
}
const DEPTH = () => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERT, uniforms: { ...U }, fragmentShader: 'precision highp float; in vec2 vU; in vec3 vW,vN,vC,vL; out vec4 o; void main(){ o=vec4(1); }' });
const DEPTHA = (map, cut) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERT, uniforms: { ...U, tMap: { value: map } }, fragmentShader: `precision highp float; uniform sampler2D tMap; in vec2 vU; in vec3 vW,vN,vC,vL; out vec4 o; void main(){ if(texture(tMap,vU).a<${cut.toFixed(2)}) discard; o=vec4(1); }` });
export const CFG = { cascades: [], smap: 4096 };
const rngOf = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rand = rngOf;
// view: {tw,hz,cam:[x,y,z],w,h,region}; lights: sun {dir,col,disc}, sky(dir)->[r,g,b]
export async function render(scene, view, { sun, sky, nSun = 32, nSky = 64, clipY = -1e9 }) {
  const R = window.R ||= new THREE.WebGLRenderer({ antialias: false }), gl = R.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear'); R.autoClear = false;
  const { tw, hz, cam, w, h } = view, reg = view.region || [0, 0, 1, 1]; U.uCam.value.set(...cam); U.uClipY.value = clipY;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const mk = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const aSun = mk(), aSky = mk(), aAux = mk(); R.setClearColor(0, 0); for (const t of [aSun, aSky, aAux]) { R.setRenderTarget(t); R.clear(); }
  const sms = CFG.cascades.map(() => { const d = new THREE.DepthTexture(CFG.smap, CFG.smap, THREE.FloatType); return new THREE.WebGLRenderTarget(CFG.smap, CFG.smap, { depthTexture: d, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); });
  U.uSM.value = sms.map(s => s.depthTexture); U.uSMat.value = CFG.cascades.map(() => new THREE.Matrix4());
  const cp = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: null } }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0,1); }', fragmentShader: 'precision highp float; uniform sampler2D t; out vec4 o; void main(){ o=texelFetch(t,ivec2(gl_FragCoord.xy),0); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const qs = new THREE.Scene(), qm = new THREE.Mesh(g, cp); qm.frustumCulled = false; qs.add(qm); const C0 = new THREE.Camera();
  const add = (src, dst) => { cp.uniforms.t.value = src; R.setRenderTarget(dst); R.render(qs, C0); };
  const rnd = rngOf(7), deps = {}, meshes = []; scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.matrixAutoUpdate && o.updateMatrix(); meshes.push(o); const m = o.material; o.userData.m = m; const map = m.uniforms?.tMap?.value; const D = {}; if (o.isInstancedMesh) { D.USE_INSTANCING = 1; if (o.instanceColor) D.USE_INSTANCING_COLOR = 1; } if (m.vertexColors && o.geometry.attributes.color) D.USE_COLOR = 1; const key = JSON.stringify(D);
    if (m.userData.key && m.userData.key !== key) console.log('material shared between kinds!'); m.userData.key = key; m.defines = { ...D }; const a = map && m.userData.cut > 0; const kk = key + (a ? map.uuid : ''); deps[kk] ||= a ? DEPTHA(map, m.userData.cut) : DEPTH(); deps[kk].defines = { ...D }; o.userData.d = deps[kk]; } }); scene.updateMatrixWorld(true);
  const N = nSun + nSky, V3 = (...a) => new THREE.Vector3(...a);
  for (let i = 0; i < N; i++) {
    const isSun = i < nSun; let d, col;
    if (isSun) { const k = sun.disc ?? .012; d = V3(...sun.dir).normalize().add(V3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(2 * k)).normalize(); col = sun.col; }
    else { const k = i - nSun, y = (k + rnd()) / nSky, a = 6.2831853 * ((k * .61803398875 + rnd() * .15) % 1), r = Math.sqrt(1 - y * y); d = V3(Math.cos(a) * r, Math.max(.03, y), Math.sin(a) * r).normalize(); col = sky(d).map(v => v * 2); }
    U.uLDir.value.copy(d); U.uLCol.value.set(...col); U.uSeed.value = i; U.uSun.value = isSun ? 1 : 0;
    const X = V3(0, 1, 0).cross(d); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); const Y = d.clone().cross(X);
    U.uTexel.value = CFG.cascades.map(c => 2 * c.r / CFG.smap); meshes.forEach(o => { o.material = o.userData.d; });
    CFG.cascades.forEach((c, k) => { const q = V3(...c.c), T = 2 * c.r / CFG.smap, D = c.d || c.r * 3; let cx = q.dot(X), cy = q.dot(Y), cz = q.dot(d); cx = Math.round(cx / T) * T; cy = Math.round(cy / T) * T;
      const M = U.uSMat.value[k]; M.set(X.x / c.r, X.y / c.r, X.z / c.r, -cx / c.r, Y.x / c.r, Y.y / c.r, Y.z / c.r, -cy / c.r, -d.x / D, -d.y / D, -d.z / D, cz / D, 0, 0, 0, 1); U.uVP.value.copy(M); R.setRenderTarget(sms[k]); R.clear(); R.render(scene, C0); });
    meshes.forEach(o => { o.material = o.userData.m; });
    const jx = (rnd() + rnd() - 1) * 1.1 / w * 2, jy = (rnd() + rnd() - 1) * 1.1 / h * 2, sx = 1 / (reg[2] - reg[0]), sy = 1 / (reg[3] - reg[1]), n = view.near || 2, f = view.far || 12000, th = tw * .5625;
    // uv.x = .5 + x/(z*tw); ndc = 2*(uv-reg0)*s-1
    const ax = 2 * sx / tw, bx = 2 * sx * (.5 - reg[0]) - 1 + jx, ay = 2 * sy / th, by = 2 * sy * (hz - reg[1]) - 1 + jy, za = (f + n) / (f - n), zb = -2 * f * n / (f - n);
    U.uVP.value.set(ax, 0, bx, -ax * cam[0] - bx * cam[2], 0, ay, by, -ay * cam[1] - by * cam[2], 0, 0, za, zb - za * cam[2], 0, 0, 1, -cam[2]);
    R.setRenderTarget(rt); R.clear(); R.render(scene, C0); if (i === 0) console.log('tris', R.info.render.triangles); add(rt.textures[0], isSun ? aSun : aSky); add(rt.textures[1], aAux);
    if (i % 2 === 1) { const p = new Uint8Array(4); gl.finish(); await new Promise(r => setTimeout(r, 0)); } 
  }
  const out = {}; for (const [k, t, m] of [['sun', aSun, nSun], ['sky', aSky, nSky], ['aux', aAux, N]]) { const b = new Float32Array(w * h * 4); if (m) { R.readRenderTargetPixels(t, 0, 0, w, h, b); for (let i = 0; i < b.length; i++) b[i] /= m; } out[k] = new Uint8Array(b.buffer); t.dispose(); }
  rt.dispose(); sms.forEach(s => s.dispose()); meshes.forEach(o => { o.material = o.userData.m; }); if (gl.getError()) console.log('gl error'); return out;
}
export const merge = list => { // [{geo (non-indexed or indexed), matrix, color}] -> single BufferGeometry with vertex colours
  let nv = 0, ni = 0; for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, k = 0; const a = new THREE.Vector3(), nm = new THREE.Matrix3(), E = new THREE.Matrix4();
  for (const { geo, matrix = E, color = [1, 1, 1] } of list) { const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, c = geo.attributes.color; nm.getNormalMatrix(matrix); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).applyMatrix4(matrix); P.set([a.x, a.y, a.z], (v + i) * 3); a.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.set([a.x, a.y, a.z], (v + i) * 3); C.set(c ? [c.getX(i) * color[0], c.getY(i) * color[1], c.getZ(i) * color[2]] : color, (v + i) * 3); if (u) UV.set([u.getX(i), u.getY(i)], (v + i) * 2); }
    const ix = geo.index; const m = ix ? ix.count : p.count; for (let i = 0; i < m; i++) I[k++] = v + (ix ? ix.getX(i) : i); v += p.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
};
export const inst = (geo, mat, list) => { const M = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); list.forEach((o, i) => { e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); q.setFromEuler(e); const s = o.s ?? 1; m.compose(new THREE.Vector3(...o.p), q, Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); M.setMatrixAt(i, m); if (o.c) M.setColorAt(i, c.setRGB(...o.c)); }); return M; };
