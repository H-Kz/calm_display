import * as THREE from 'three';
import { assetBlob } from './assets.js';
import { GLSL } from './glsl.js';
import { Pass } from './post.js';
import { rng } from './rng.js';

export const sleep = ms => new Promise(r => setTimeout(r, ms));
const abortErr = () => new DOMException('scene aborted', 'AbortError');

export function disposeAny(x, seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return; seen.add(x);
  if (Array.isArray(x)) return x.forEach(y => disposeAny(y, seen));
  if (x.isObject3D) {
    if (x.isScene) { disposeAny(x.background?.isTexture && x.background, seen); disposeAny(x.environment, seen); disposeAny(x.overrideMaterial, seen); }
    x.traverse(o => { if (o !== x) disposeOne(o, seen); }); return disposeOne(x, seen);
  }
  if (x.isMaterial) {
    for (const v of Object.values(x)) if (v?.isTexture) disposeAny(v, seen);
    for (const u of Object.values(x.uniforms || {})) { const v = u?.value; if (v?.isTexture) disposeAny(v, seen); else if (Array.isArray(v)) v.forEach(t => t?.isTexture && disposeAny(t, seen)); }
  }
  if (x.isTexture && x.isRenderTargetTexture) return; // owned by its render target
  try { x.dispose?.(); if (x.isTexture && x.image?.close) x.image.close(); } catch (e) { console.warn('dispose', e); }
}
function disposeOne(o, seen) {
  disposeAny(o.geometry, seen); disposeAny(o.material, seen); disposeAny(o.customDepthMaterial, seen); disposeAny(o.skeleton, seen);
  if (typeof o.dispose === 'function' && !seen.has(o)) { seen.add(o); o.dispose(); }
}

const SPRITE_F = `uniform sampler2D tMap,tMask; uniform vec3 uTint,uFog,uRim; uniform float uAlpha,uFogAmt,uSoft; uniform vec2 uRimDir,uFrames; uniform float uFrame; uniform bool uFlip,uPre,uHasMask,uAdd;
in vec2 vS;
vec4 smp(vec2 u){ u=clamp(u,0.,1.); if(uFlip) u.x=1.-u.x; float f=floor(uFrame+.001); vec2 c=vec2(mod(f,uFrames.x),uFrames.y-1.-floor(f/uFrames.x));
  vec4 t=texture(tMap,(c+u)/uFrames,uSoft); if(uPre){ t.rgb=toLinear(sat(t.rgb/max(t.a,1e-3))); } return t; }
void main(){ vec4 t=smp(vUv); vec3 c=t.rgb*uTint;
  if(uRim.r+uRim.g+uRim.b>0.) c+=uRim*sat(t.a-smp(vUv+uRimDir).a);
  c=mix(c,uFog,uFogAmt); float a=t.a*uAlpha; if(uHasMask) a*=texture(tMask,vS).r; if(a<.002) discard; fragColor=vec4(c*a,uAdd?0.:a); }`;
const SPRITE_V = `precision highp float; in vec3 position; in vec2 uv; out vec2 vUv; out vec2 vS; uniform mat4 modelViewMatrix,projectionMatrix; uniform vec2 uPos,uSize,uAnchor; uniform float uRot; uniform bool uWorld;
void main(){ vUv=uv; if(uWorld){ gl_Position=projectionMatrix*modelViewMatrix*vec4((uv-uAnchor)*uSize,0,1); }
  else { vec2 p=(uv-uAnchor)*uSize; float c=cos(uRot),s=sin(uRot); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y); p.x*=9./16.; gl_Position=vec4((uPos+p)*2.-1.,0,1); }
  vS=gl_Position.xy/gl_Position.w*.5+.5; }`;

export function createEnv({ renderer, tier, def }) {
  const ac = new AbortController(), signal = ac.signal, tracked = new Set(), pendingTex = new Set(), passes = []; let done = false;
  const check = () => { if (signal.aborted) throw abortErr(); };
  // after an abort create() may still run to its next await, so keep tracking until the one final dispose
  const track = x => { if (done) disposeAny(x); else tracked.add(x); return x; };

  const env = {
    THREE, renderer, tier, rng, track, signal, glsl: GLSL, id: def.id,
    async breathe() { await sleep(0); check(); }, // call inside long CPU loops of create()
    async image(name) { check(); const b = await createImageBitmap(await assetBlob(name)); if (signal.aborted) { b.close(); throw abortErr(); } track({ dispose: () => b.close() }); return b; },
    async json(name) { check(); const v = JSON.parse(await (await assetBlob(name)).text()); check(); return v; },
    async buffer(name) { check(); const v = await (await assetBlob(name)).arrayBuffer(); check(); return v; },
    async texture(name, o = {}) {
      check();
      const spr = !!o.sprite;
      const bmp = await createImageBitmap(await assetBlob(name), { imageOrientation: 'flipY', premultiplyAlpha: spr ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
      if (signal.aborted) { bmp.close(); throw abortErr(); }
      const t = new THREE.Texture(bmp); t.flipY = false; t.premultiplyAlpha = false; // both already done by the decode
      setup(t, { srgb: true, repeat: true, mips: true, ...o }, spr); return t;
    },
    paint(w, h, fn, o = {}) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: !!o.cpu });
      fn(ctx, w, h);
      const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = !!o.sprite;
      setup(t, { srgb: true, repeat: false, mips: true, ...o }, !!o.sprite);
      t.redraw = (f = fn) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h); f(ctx, w, h); t.needsUpdate = true; };
      return t;
    },
    target(w, h, o = {}) {
      return track(new THREE.WebGLRenderTarget(w, h, { type: o.type === 'byte' ? THREE.UnsignedByteType : THREE.HalfFloatType, depthBuffer: !!o.depth, samples: o.samples || 0, count: o.count || 1,
        generateMipmaps: !!o.mips, minFilter: o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, wrapS: o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
        ...(o.depthTexture ? { depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) } : {}) }));
    },
    quad(frag, uniforms = {}, o = {}) {
      const p = new Pass(frag, uniforms, { name: def.id + ':quad', ...o }); track(p); passes.push(p);
      return { uniforms: p.uniforms, material: p.material, mesh: p.mesh, scene: p.scene, camera: p.camera, render: t => p.render(renderer, t) };
    },
    async bake({ w = 1920, h = 1080, frag, uniforms = {}, count = 1, type = 'half', tiles = [8, 5], mips = false, repeat = false }) {
      check();
      const rt = env.target(w, h, { count, type, mips: false, repeat });
      if (mips) rt.textures.forEach(t => { t.minFilter = THREE.LinearMipmapLinearFilter; });
      const p = track(new Pass(frag, uniforms, { name: def.id + ':bake' }));
      renderer.setRenderTarget(rt); const ready = renderer.compileAsync(p.scene, p.camera); renderer.setRenderTarget(null);
      await ready; check();
      const gl = renderer.getContext(), [nx, ny] = tiles, total = nx * ny; let i = 0, batch = 1;
      rt.scissorTest = true;
      while (i < total) {
        for (let k = 0; k < batch && i < total; k++, i++) {
          const x = i % nx, y = i / nx | 0, x0 = Math.floor(x * w / nx), y0 = Math.floor(y * h / ny);
          rt.scissor.set(x0, y0, Math.floor((x + 1) * w / nx) - x0, Math.floor((y + 1) * h / ny) - y0);
          if (mips && i === total - 1) rt.textures.forEach(t => { t.generateMipmaps = true; });
          p.render(renderer, rt);
        }
        renderer.setRenderTarget(null);
        // wait on the GPU without blocking the page; grow or shrink the batch to stay near one frame
        const t0 = performance.now(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
        for (;;) { await sleep(0); const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) break; if (s === gl.WAIT_FAILED || gl.isContextLost()) { gl.deleteSync(f); throw new Error('bake: context lost'); } if (performance.now() - t0 > 20000) throw new Error('bake timeout'); }
        gl.deleteSync(f); check();
        const ms = performance.now() - t0; batch = ms < 9 ? Math.min(batch * 2, 16) : ms > 18 ? Math.max(1, batch >> 1) : batch;
      }
      rt.scissorTest = false; tracked.delete(p); p.dispose();
      return count > 1 ? rt.textures : rt.texture;
    },
    sprite(texture, o = {}) {
      const img = texture.image, fr = o.frames || [1, 1];
      const aspect = o.aspect ?? ((img?.width || 1) / fr[0]) / ((img?.height || 1) / fr[1]);
      const V = (x, y) => new THREE.Vector2(x, y), C = c => new THREE.Color().setRGB(...(c || [0, 0, 0]));
      const u = {
        tMap: { value: texture }, tMask: { value: o.mask || null }, uHasMask: { value: !!o.mask }, uPre: { value: !!texture.userData.sprite }, uAdd: { value: !!o.additive }, uWorld: { value: !!o.world },
        uTint: { value: C(o.tint || [1, 1, 1]) }, uFog: { value: C(o.fog) }, uFogAmt: { value: o.fogAmt || 0 }, uRim: { value: C(o.rim) }, uRimDir: { value: V(...(o.rimDir || [0, .02])) },
        uAlpha: { value: o.alpha ?? 1 }, uSoft: { value: o.soft || 0 }, uFrames: { value: V(...fr) }, uFrame: { value: 0 }, uFlip: { value: !!o.flip },
        uPos: { value: V(.5, .5) }, uSize: { value: V((o.h || .1) * aspect, o.h || .1) }, uAnchor: { value: V(...(o.anchor || [.5, .5])) }, uRot: { value: 0 },
      };
      const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SPRITE_V, uniforms: u, name: def.id + ':sprite',
        fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; out vec4 fragColor;\n' + GLSL + SPRITE_F,
        transparent: true, depthWrite: false, depthTest: !!o.world, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; track(mesh);
      const cam = new THREE.Camera(); let scene = null; { const c = new THREE.Scene(); c.add(mesh.clone()); passes.push({ scene: c, camera: cam }); }
      const s = {
        mesh, uniforms: u, aspect,
        set(p) {
          if (p.x !== undefined) u.uPos.value.x = p.x; if (p.y !== undefined) u.uPos.value.y = p.y;
          if (p.h !== undefined) u.uSize.value.set(p.h * aspect, p.h); if (p.rot !== undefined) u.uRot.value = p.rot;
          if (p.alpha !== undefined) u.uAlpha.value = p.alpha; if (p.flip !== undefined) u.uFlip.value = p.flip; if (p.frame !== undefined) u.uFrame.value = p.frame;
          if (p.fogAmt !== undefined) u.uFogAmt.value = p.fogAmt; if (p.soft !== undefined) u.uSoft.value = p.soft;
          for (const [k, n] of [['tint', 'uTint'], ['fog', 'uFog'], ['rim', 'uRim']]) if (p[k]) u[n].value.setRGB(...p[k]);
          return s;
        },
        render(t) { if (u.uAlpha.value <= .002) return; if (!scene) { scene = new THREE.Scene(); scene.add(mesh); } renderer.setRenderTarget(t); renderer.render(scene, cam); },
      };
      return s;
    },
  };
  function setup(t, o, spr) {
    t.userData.sprite = spr;
    t.colorSpace = o.srgb && !spr ? THREE.SRGBColorSpace : THREE.NoColorSpace; // sprite textures decode in their shader (no dark fringes)
    t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.generateMipmaps = !!o.mips; t.minFilter = o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = o.aniso ?? (tier === 'low' ? 2 : 8); t.needsUpdate = true;
    track(t); pendingTex.add(t);
  }
  return {
    env, passes,
    abort() { ac.abort(); },
    dispose() { if (done) return; done = true; ac.abort(); const seen = new Set(); for (const x of [...tracked].reverse()) disposeAny(x, seen); tracked.clear(); pendingTex.clear(); },
    // upload textures one per frame slot, so the first visible frame does not hitch
    async upload() { for (const t of pendingTex) { check(); if (t.image) renderer.initTexture(t); await sleep(0); } check(); pendingTex.clear(); },
  };
}
