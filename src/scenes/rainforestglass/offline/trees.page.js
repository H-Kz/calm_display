// Renders the CC0 fir trees under an overcast sky (64 shadowed sky samples) and composes a layered forest:
// rgb = sky-lit tree colour without fog, a = optical distance (0 near .. 1 = open sky).
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { rng } from '../../../core/rng.js'; import { GLSL } from '../../../core/glsl.js';
const post = (name, px, w, h) => fetch(`/?name=${name}&w=${w}&h=${h}`, { method: 'POST', body: px });
window.main = async ({ N, TH }) => {
  const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false;
  const gl = await new GLTFLoader().loadAsync('/.dl/rainforestglass/fir/fir.gltf'); console.log('loaded');
  const TW = Math.round(TH * .5), views = [];
  const quad = (frag, u) => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0,1); }', fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; out vec4 fragColor;' + GLSL + frag, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending })); m.frustumCulled = false; s.add(m); return { s, m, u }; };
  const cam0 = new THREE.Camera();
  for (const [ti, root] of [...gl.scene.children].entries()) for (let k = 0; k < 3; k++) {
    const sc = new THREE.Scene(), g = new THREE.Group(); root.position.set(0, 0, 0); g.add(root.clone()); g.rotation.y = k * 2.2 + ti; sc.add(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = o.material.clone(); o.material.transparent = false; o.material.side = THREE.DoubleSide; o.material.metalness = 0; o.material.metalnessMap = null; o.material.normalMap = null; o.material.roughness = 1; o.material.roughnessMap = null; } });
    const H = [19.2, 14.3, 14.8][ti], cam = new THREE.OrthographicCamera(-H / 4, H / 4, H, 0, .1, 60); cam.position.set(0, 2.2, 25); cam.lookAt(0, 0, 0); cam.top = H * .995; cam.updateProjectionMatrix();
    const L = new THREE.DirectionalLight(0xffffff, 1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -H * .55, right: H * .55, top: H * .55, bottom: -H * .55, near: 1, far: 80 }); L.shadow.bias = -.002; L.shadow.normalBias = .02; L.target.position.set(0, H / 2, 0); sc.add(L, L.target);
    const rt = new THREE.WebGLRenderTarget(TW, TH, { type: THREE.HalfFloatType, samples: 8 }), acc = [0, 1].map(() => new THREE.WebGLRenderTarget(TW, TH, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const add = quad('uniform sampler2D a,b; void main(){ vec4 q=texture(b,vUv); fragColor=texture(a,vUv)+q; }', { a: { value: null }, b: { value: rt.texture } });
    r.setRenderTarget(acc[0]); r.setClearColor(0, 0); r.clear();
    for (let i = 0; i < N; i++) { const u = (i + .5) / N, ph = i * 2.399963, z = Math.sqrt(1 - u * .93), s = Math.sqrt(1 - z * z); // cosine-ish sky
      const w = (.45 + .55 * z); L.position.set(Math.cos(ph) * s * 35, H / 2 + z * 35, Math.sin(ph) * s * 35); L.intensity = Math.PI * w * (Math.sin(ph) > 0 ? .85 : 1.25); // brighter behind = soft back light
      r.setRenderTarget(rt); r.clear(); r.render(sc, cam); add.u.a.value = acc[0].texture; r.setRenderTarget(acc[1]); r.render(add.s, cam0); acc.reverse(); if (i % 8 === 7) { r.getContext().finish(); await new Promise(q => setTimeout(q, 0)); } }
    const out = new THREE.WebGLRenderTarget(TW, TH, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const div = quad(`uniform sampler2D a; void main(){ fragColor=texture(a,vUv)/${N}.; }`, { a: { value: acc[0].texture } }); r.setRenderTarget(out); r.render(div.s, cam0);
    out.texture.anisotropy = 8; views.push(out.texture); acc.forEach(a => a.dispose()); rt.dispose(); console.log('view', views.length);
    // preview
    const pv = new THREE.WebGLRenderTarget(TW, TH), q = quad('uniform sampler2D a; void main(){ vec4 c=texture(a,vUv); fragColor=vec4(toSRGB(c.rgb*2.+(1.-c.a)*.5),1.); }', { a: { value: out.texture } }); r.setRenderTarget(pv); r.render(q.s, cam0); const px = new Uint8Array(TW * TH * 4); r.readRenderTargetPixels(pv, 0, 0, TW, TH, px); if (k === 0) await post('view' + ti, px, TW, TH);
  }
  gl.scene.traverse(o => o.geometry?.dispose());
  await compose(r, views, quad, cam0);
};
async function compose(r, views, quad, cam0) {
  const W = 1920, H = 1080, R = rng('forest3'), S = 2;
  const rt = new THREE.WebGLRenderTarget(W * S, H * S, { type: THREE.HalfFloatType, count: 2 }); // premultiplied colour + depth
  const mat = views.map(t => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { t: { value: t }, d: { value: 0 }, m: { value: new THREE.Vector4() }, tint: { value: new THREE.Vector3(1, 1, 1) }, fade: { value: 0 } },
    vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; uniform vec4 m; void main(){ vUv=uv; vec2 p=m.xy+vec2((uv.x-.5)*abs(m.z)*.5*9./16.,uv.y*m.w); if(m.z<0.) vUv.x=1.-uv.x; gl_Position=vec4(p*2.-1.,0,1); }',
    fragmentShader: 'precision highp float; in vec2 vUv; uniform sampler2D t; uniform float d,fade; uniform vec3 tint; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ vec2 q=vUv; float wd=mix(1.12,.30,pow(smoothstep(.42,1.,q.y),1.25)); q.x=.5+(q.x-.5)/wd; if(q.x<0.||q.x>1.) discard; vec4 c=texture(t,q,-.6); c.rgb*=tint*mix(1.,smoothstep(-.1,.75,vUv.y),fade); a=c; b=vec4(vec3(d)*c.a,c.a); }' }));
  const geo = new THREE.PlaneGeometry(1, 1), sc = new THREE.Scene(), mesh = new THREE.Mesh(geo, mat[0]); mesh.frustumCulled = false; sc.add(mesh);
  r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear();
  const n1 = (x, s) => { let v = 0, a = 1; for (let i = 0; i < 4; i++) { v += a * Math.sin(x * (2.1 * (1.9 ** i)) + s * 7.7 + i * 2.3); a *= .5; } return v / 1.9; };
  // ridges far to near: d = distance code, y0 = base of the crowns, h = tree height, slope shape
  const ridges = [
    { d: .86, y: .60, h: .050, n: 210, amp: .035, f: x => .16 * Math.pow(Math.abs(x - .38), 1.3) * 1.5 },
    { d: .74, y: .50, h: .085, n: 170, amp: .03, f: x => .34 * Math.max(0, x - .42) - .02 * x },
    { d: .60, y: .405, h: .14, n: 120, amp: .022, f: x => .36 * Math.max(0, .5 - x) },
    { d: .45, y: .27, h: .23, n: 74, amp: .02, f: x => .28 * Math.max(0, x - .5) + .05 * Math.max(0, .3 - x) },
    { d: .30, y: .09, h: .37, n: 44, amp: .02, f: x => .26 * Math.max(0, .42 - x) + .05 * Math.max(0, x - .8) },
    { d: .13, y: -.20, h: .62, n: 20, amp: .02, f: x => .22 * Math.max(0, x - .62) * 1.6 + .10 * Math.max(0, .2 - x) }];
  for (const [ri, g] of ridges.entries()) {
    { // forest floor below the crowns of this ridge: dark, a little farther than its trees
      const pos = [], idx = [], n = 200; for (let i = 0; i <= n; i++) { const x = -.02 + 1.04 * i / n, y = g.y + g.f(x) + g.amp * n1(x * 1.6, ri) - .02 * g.h; pos.push(x * 2 - 1, y * 2 - 1, 0, x * 2 - 1, -1.2, 0); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setIndex(idx);
      const fm = new THREE.Mesh(ge, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { d: { value: g.d + .035 } }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0,1); }', fragmentShader: 'precision highp float; uniform float d; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ a=vec4(.0035,.0045,.003,1); b=vec4(vec3(d),1); }' })); fm.frustumCulled = false; const s2 = new THREE.Scene(); s2.add(fm); r.render(s2, cam0);
    }
    const T = []; for (let row = 0; row < 3; row++) for (let i = 0; i < g.n / (row ? 1.3 : 1); i++) { const x = -.04 + 1.08 * R(), clump = n1(x * 3.3, ri + 4); if (row === 0 && clump < -.55 && R() < .75) continue;
      const y = g.y + g.f(x) + g.amp * n1(x * 1.6, ri) - row * g.h * .22, big = Math.pow(R(), 1.7); T.push({ x, y, h: g.h * (.55 + .62 * (1 - big)) * (1 + .18 * clump), row, d: g.d - row * .012 - R() * .02 }); }
    T.sort((a, b) => b.y - a.y);
    for (const t of T) { const v = Math.floor(R() * views.length), m = mat[v]; mesh.material = m; const br = .72 + .5 * R(); m.uniforms.d.value = t.d; m.uniforms.fade.value = .75; m.uniforms.tint.value.set(br * (.94 + .12 * R()), br, br * (.92 + .14 * R())); const w = t.h * (.9 + .35 * R()); m.uniforms.m.value.set(t.x, t.y - t.h * .06, (R() < .5 ? -1 : 1) * w, t.h); r.render(sc, cam0); }
  }
  const fin = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }), q = quad(`uniform sampler2D a,b; void main(){ vec4 c=vec4(0),d=vec4(0); for(int j=0;j<4;j++)for(int i=0;i<4;i++){ vec2 o=(vec2(i,j)-1.5)/vec2(${W * 2}.,${H * 2}.); c+=texture(a,vUv+o)/16.; d+=texture(b,vUv+o)/16.; }
    vec3 col=c.rgb/max(c.a,.02); float dist=d.r+(1.-d.a); fragColor=vec4(toSRGB(col*3.),dist); }`, { a: { value: rt.textures[0] }, b: { value: rt.textures[1] } });
  r.setRenderTarget(fin); r.clear(); r.render(q.s, cam0); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(fin, 0, 0, W, H, px); await post('forest', px, W, H);
}
