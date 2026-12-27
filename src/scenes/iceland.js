// Black sand beach under an overcast sky. Cliff, columns and sea stacks: own offline path-traced plate with distance. Sea, swash and spray: live 3D.
import * as THREE from 'three';
import { levelled, shimmer } from './shared/levels.js';
import { NW, spectrum } from './shared/sea.js';
import { WAVES, FOAM } from './seaside/shaders.js';
import { BACK, SEA_V, SEA_F, PUF_V, PUF_F, TILE, NE } from './iceland/shaders.js';
const EM = [[-3.6, .3, 62.0, 1.0], [-6.6, .5, 66.0, 1.15], [3.0, .1, 63, .55], [27, .2, 95, 1.0], [-9.6, .3, 70, .9]], T = 7.9;

export default {
  id: 'iceland', name: 'アイスランド黒砂浜', kind: '3d', why: '砕ける波・濡れ砂の映り込み・しぶきは奥行きのある動きなので3Dで計算。柱状節理の崖は精密に描いて焼き込み、距離情報つきで重ねた。',
  slider: { name: '波の強さ', icon: 'wave', def: .5 }, assets: ['iceland/sky.webp', 'iceland/rock.webp', 'iceland/dep.webp', 'iceland/lo.webp', 'iceland/hi.webp'],
  credits: [
    { what: '曇り空 (Kloofendal Overcast HDRI, Greg Zaal)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/kloofendal_overcast' },
    ...['rock_face_03', 'rock_face_02', 'cliff_side', 'namaqualand_cliff_01', 'namaqualand_cliff_02', 'namaqualand_boulder_03', 'namaqualand_boulder_04', 'namaqualand_boulder_05', 'coast_rocks_05'].map(n => ({ what: '岩の質感と形: ' + n, source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/' + n })),
  ],
  post: { exposure: 1.04, bloom: .16, bloomThreshold: 1, vignette: .26, samples: 2 },
  async create(env) {
    const [sky, rock, dep] = await Promise.all([env.texture('iceland/sky.webp', { repeat: true }), env.texture('iceland/rock.webp'), env.texture('iceland/dep.webp', { srgb: false, mips: false })]);
    const tile = await env.bake({ frag: TILE, w: 1024, h: 1024, type: 'byte', tiles: [4, 4], mips: true, repeat: true }); tile.anisotropy = env.tier === 'low' ? 2 : 6;
    const foam = await env.bake({ w: 1024, h: 1024, frag: FOAM, mips: true, repeat: true, type: 'byte', tiles: [4, 4] }); foam.anisotropy = 8;
    const rs = env.rng('swell'), spec = [spectrum(rs, 1 / .0137, 3.4, 70, .115, .8), spectrum(rs, 1 / .083, .22, 4.5, .125, 1.5)], rt = spec.map(() => { const t = env.target(256, 256, { mips: true, repeat: true }); t.texture.anisotropy = 8; return t; }), qs = spec.map(s => env.quad(WAVES(NW), { uK: { value: s.k }, uP: { value: s.p } }));
    const hr = n => { const s = Math.sin(((n % 4093) + 4093) % 4093 * 127.1 + 9.1) * 43758.5453; return s - Math.floor(s); };
    const U = { uT: { value: 0 }, uLevel: { value: .5 }, uSunI: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSpl: { value: new THREE.Vector4() }, uW: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, tA: { value: rt[0].texture }, tB: { value: rt[1].texture }, tFoam: { value: foam }, tSky: { value: sky }, tRock: { value: rock }, tDep: { value: dep }, tTile: { value: tile }, uRes: { value: new THREE.Vector2(1920, 1080) }, uRare: { value: new THREE.Vector3() }, uEm: { value: EM.map(e => new THREE.Vector4(...e)) } };
    const back = env.quad(BACK, U); back.uniforms.uT = U.uT;
    const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.matrixAutoUpdate = false;
    const mat = (v, f, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float; precision highp int; precision highp sampler2D;\n' + env.glsl + v, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D;\n' + env.glsl + f, uniforms: U, ...o });
    const [NX, NY] = env.tier === 'low' ? [150, 210] : [240, 330], pos = new Float32Array((NX + 1) * (NY + 1) * 3), idx = new Uint32Array(NX * NY * 6);
    for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const q = j / NY, v = -.36 + (.4695 + .36) * (1 - Math.pow(1 - q, 1.75)); pos[k++] = -.08 + 1.16 * i / NX; pos[k++] = v; pos[k++] = 0; }
    for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx[k++] = a; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const sea = new THREE.Mesh(g, mat(SEA_V, SEA_F, { side: THREE.DoubleSide })); sea.frustumCulled = false; scene.add(sea);
    const r = env.rng('spray'), NP = 1300, NS = 230, NR = 1500, n = NP + NS * NE + NR, iR = new Float32Array(n * 4), iK = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) iR[i * 4 + k] = r(); iK[i * 2] = i < NP ? 0 : 1; iK[i * 2 + 1] = i < NP ? 0 : i < NP + NS * NE ? (i - NP) % NE : NE; }
    const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.setAttribute('iR', new THREE.InstancedBufferAttribute(iR, 4)); pg.setAttribute('iK', new THREE.InstancedBufferAttribute(iK, 2)); pg.instanceCount = n - NR;
    const spray = new THREE.Mesh(pg, mat(PUF_V, PUF_F, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); spray.frustumCulled = false; spray.renderOrder = 2; scene.add(spray);
    return {
      update(f) { U.uT.value = f.t * (f.reduced ? .6 : 1); U.uLevel.value = f.level; const t = U.uT.value;
        for (const s of spec) for (let i = 0; i < NW; i++) s.p[i] = (s.ph[i] + s.w[i] * t * .92) % 6.283185307;
        const tw = t + 17, n0 = Math.floor(tw / T); for (let i = 0; i < 5; i++) { const n = n0 - i, set = .5 + .5 * Math.sin(n * .83 + 1.7 * Math.sin(n * .29)); U.uW.value[i].set(tw - (n + .55 * hr(n + 77)) * T, .50 + .52 * set + .34 * hr(n), hr(n + 31), 0); } // uneven gaps, larger waves in groups
         U.uRes.value.set(f.w, f.h); const R = f.rare; U.uRare.value.set(R ? R.t - .25 : 0, R ? 2.7 + .5 * R.seed : 0, 0); pg.instanceCount = R ? n : n - NR; },
      render(f, target) { for (let i = 0; i < 2; i++) qs[i].render(rt[i]); back.render(target); env.renderer.setRenderTarget(target); env.renderer.render(scene, cam); },
    };
  },
  audio(a) {
    const sea = a.noise('brown', { gain: .20, type: 'lowpass', freq: 420 }), surf = a.noise('pink', { gain: .10, type: 'lowpass', freq: 1500 }), hiss = a.noise('white', { gain: .010, type: 'bandpass', freq: 4200, q: .5 }), wind = a.wind({ gain: .10, freq: 420 });
    a.drift(sea, .08, 1.3); a.drift(surf, .05, 2.6); a.drift(hiss, .006, 2.2); a.drift(wind, .05, 1); let v = .5;
    a.every(5.2, 8.4, w => { const p = a.rng() * 1.4 - .7, k = .6 + .8 * v; a.burst({ type: 'lowpass', freq: 520 + 200 * a.rng(), q: .4, dur: 5, attack: 1.0, decay: 1.2, gain: .17 * k, pan: p, when: w }); a.burst({ type: 'bandpass', freq: 2600, q: .4, dur: 5.5, attack: 1.9, decay: 1.5, gain: .045 * k, pan: p * .5, when: w + .9 }); });
    a.every(20, 48, w => { const f0 = 1500 + 300 * a.rng(), p = a.rng() * 1.6 - .8; for (let i = 0; i < 3; i++) a.tone({ freq: f0, glide: .72, dur: .34, gain: .005, attack: .06, pan: p, when: w + i * .52 }); });
    return { level(x) { v = x; sea.set(.12 + .17 * x); surf.set(.06 + .10 * x); hiss.set(.006 + .010 * x); }, rare() { const t = a.ctx.currentTime; a.burst({ type: 'lowpass', freq: 190, q: .5, dur: 4, attack: .35, decay: .9, gain: .34, pan: -.12, when: t + .1 }); a.burst({ type: 'lowpass', freq: 1300, q: .4, dur: 6, attack: .8, decay: 1.5, gain: .16, pan: -.1, when: t + .35 }); a.burst({ type: 'bandpass', freq: 3600, q: .4, dur: 6, attack: 1.6, decay: 1.5, gain: .05, when: t + 1.4 }); } };
  },
  rares: [{ kind: 'splash', dur: 9, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t; shimmer(fx, levelled(fx, 'iceland', v, .5), t, 0, .56, 1, .2, .0008 + .0028 * v); fx.mist(.54, .1, [205, 214, 222], .02 + .06 * v);
    for (let i = 0; i < 3; i++) { const q = (t / 6.4 + i / 3) % 1, y = .60 + .12 * q * q; fx.mist(y, .014 + .034 * v, [228, 234, 238], Math.sin(Math.PI * q) * (.03 + .14 * v)); }
    for (let i = 0; i < 2; i++) { const q = (t / 6.4 + .3 + i * .5) % 1, a = v * v * Math.sin(Math.PI * q) * (1 - q); for (let j = 0; j < 4; j++) fx.glow(.405 + .028 * j + .012 * q, .555 - (.05 + .012 * ((j * 7 + i * 3) % 4)) * v * Math.sin(Math.PI * Math.sqrt(q)), .03 + .05 * q, [188, 198, 206], .09 * a); } // spray thrown up at the rocks, more with stronger waves
    if (f.rare) { const R = f.rare, k = Math.sin(Math.PI * Math.min(1, Math.pow(R.p * 1.25, .5))), a = Math.min(1, R.p * 14) * Math.max(0, 1 - R.p * 1.05); for (let i = 0; i < 26; i++) { const h = ((i * 37) % 26) / 26, dx = (((i * 17) % 26) / 26 - .5) * (.03 + .07 * R.p); fx.glow(.462 + dx + .02 * R.p, .60 - .26 * k * h * (1 - Math.abs(dx) * 5), .02 + .03 * (1 - h) + .03 * R.p, [178, 188, 196], a * .13); } }
  } },
};
