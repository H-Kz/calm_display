// Sunset beach: photographic CC0 sky (relit, slow drift), real wave spectrum, analytic shoaling breakers + swash.
import { levelled, shimmer } from './shared/levels.js';
import * as THREE from 'three';
import { WAVES, FOAM, SKYQUAD, SEA_V, SEA_F, DOL_V, DOL_F, SPRAY_V, SPRAY_F } from './seaside/shaders.js';

const NW = 44, T = 8.6;
// random wave trains of a Phillips-like wind sea, periodic in a tile of L metres
function spectrum(r, L, lmin, lmax, rms, wind) {
  const k = new Float32Array(NW * 4), w = new Float32Array(NW), ph = new Float32Array(NW); let e = 0;
  for (let i = 0; i < NW; i++) { const lam = lmax * Math.pow(lmin / lmax, (i + r()) / NW), n = L / lam, a = (r() + r() + r() - 1.5) * wind; const kx = Math.round(Math.sin(a) * n), kz = Math.round(Math.cos(a) * n) || 1, K = Math.hypot(kx, kz) * 2 * Math.PI / L;
    const amp = Math.pow(K, -1.32) * (.6 + .8 * r()); k.set([kx * 2 * Math.PI, kz * 2 * Math.PI, amp, 0], i * 4); w[i] = Math.sqrt(9.81 * K); ph[i] = r() * 6.283; e += amp * amp * K * K / 2; }
  const s = rms / Math.sqrt(e); for (let i = 0; i < NW; i++) { k[i * 4 + 2] *= s; k[i * 4 + 3] = k[i * 4 + 2] / L; } return { k, w, ph, p: new Float32Array(NW) };
}
// 2.4 m bottlenose dolphin, nose at +x
const BODY = [[0, .004, 0], [.02, .028, -.02], [.06, .04, -.018], [.1, .055, -.008], [.13, .1, .012], [.17, .145, .016], [.23, .185, .008], [.32, .222, .002], [.42, .235, 0], [.52, .215, .004], [.63, .165, .012], [.74, .108, .018], [.84, .062, .02], [.92, .038, .02], [.97, .026, .02], [1, .008, .02]];
function dolphin() {
  const P = [], I = [], L = 2.4, n = 44, m = 18, cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const at = (s, k) => { let i = 0; while (i < BODY.length - 2 && BODY[i + 1][0] < s) i++; const g = j => BODY[Math.max(0, Math.min(BODY.length - 1, j))], t = (s - g(i)[0]) / (g(i + 1)[0] - g(i)[0]); return cat(g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k], t); };
  for (let i = 0; i <= n; i++) { const s = i / n, r = Math.max(.003, at(s, 1)), y = at(s, 2), sq = s > .7 ? 1 - (s - .7) * 1.6 : .93; for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2; P.push((.5 - s) * L, y + r * Math.sin(a), r * Math.cos(a) * sq); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); }
  const fin = (o, u, w, th, outline) => { const b = P.length / 3, k = outline.length, cx = outline.reduce((s, q) => s + q[0], 0) / k, cy = outline.reduce((s, q) => s + q[1], 0) / k, v = (p, q, e) => P.push(...[0, 1, 2].map(c => o[c] + u[c] * p + w[c] * q + th[c] * e)); v(cx, cy, 1); v(cx, cy, -1); for (const q of outline) v(q[0], q[1], 0); for (let i = 0; i < k; i++) { const a = b + 2 + i, c = b + 2 + (i + 1) % k; I.push(b, a, c, b + 1, c, a); } };
  const sw = (...q) => q; // swept outlines: x toward the tail, y away from the body
  fin([.12, .2, 0], [-1, 0, 0], [0, 1, 0], [0, 0, .022], sw([0, 0], [.08, .09], [.18, .19], [.29, .255], [.36, .262], [.335, .2], [.335, .11], [.37, 0]));
  for (const z of [-1, 1]) { fin([.6, -.1, z * .15], [-1, 0, 0], [0, -.72, z * .69], [0, .015, 0], sw([0, 0], [.09, .12], [.2, .24], [.32, .335], [.34, .31], [.27, .18], [.19, .06], [.17, 0])); fin([-1.08, .048, 0], [-1, 0, 0], [0, .05, z], [0, .02, 0], sw([-.06, 0], [.03, .1], [.13, .22], [.27, .35], [.29, .335], [.23, .2], [.2, .1], [.16, 0])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const LEAP = 3, VX = 4.8, VY = 6.7;
function paintDolphin(c) { // side view, about 1 unit long, nose right (fallback)
  c.fillStyle = '#2b2530'; c.beginPath(); c.moveTo(.5, .1); c.bezierCurveTo(.44, .05, .4, .03, .36, .02); c.bezierCurveTo(.3, -.06, .15, -.1, .02, -.1); c.quadraticCurveTo(-.06, -.2, -.12, -.2); c.quadraticCurveTo(-.1, -.13, -.11, -.08); c.bezierCurveTo(-.25, -.05, -.36, .03, -.43, .11); c.quadraticCurveTo(-.52, .1, -.56, .15); c.quadraticCurveTo(-.48, .16, -.45, .17); c.quadraticCurveTo(-.44, .23, -.4, .27); c.quadraticCurveTo(-.39, .2, -.38, .15); c.bezierCurveTo(-.2, .09, 0, .1, .13, .1); c.quadraticCurveTo(.08, .17, .04, .22); c.quadraticCurveTo(.16, .19, .21, .1); c.quadraticCurveTo(.38, .13, .5, .1); c.fill();
}
export default {
  id: 'seaside', name: '海辺の夕景', kind: '3d', why: '波の起伏、砕ける波、太陽の映り込みは立体と光の計算でこそ本物らしく動くため。空は実写素材を使う。',
  slider: { name: '波と夕日の強さ', icon: 'wave', def: .5 },
  assets: ['seaside/sky.webp', 'seaside/sand.webp', 'seaside/sand_n.webp', 'seaside/lo.webp', 'seaside/hi.webp'],
  credits: [{ what: '夕焼け空 The Sky Is On Fire (Greg Zaal)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/the_sky_is_on_fire' }, { what: '砂 Damp Beach Sand', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/damp_beach_sand' }],
  post: { exposure: 1.12, bloom: .3, bloomThreshold: 1.1, vignette: .22 },
  async create(env) {
    const { renderer } = env, r = env.rng('sea');
    const [sky, sand, sandN, foam] = await Promise.all([env.texture('seaside/sky.webp', { srgb: false, repeat: false }), env.texture('seaside/sand.webp'), env.texture('seaside/sand_n.webp', { srgb: false }), env.bake({ w: 1024, h: 1024, frag: FOAM, mips: true, repeat: true, type: 'byte', tiles: [4, 4] })]);
    foam.anisotropy = 8;
    const spec = [spectrum(r, 1 / .0137, 3.2, 38, .085, .75), spectrum(r, 1 / .083, .22, 4.5, .115, 1.5)];
    const rt = spec.map(() => { const t = env.target(256, 256, { mips: true, repeat: true }); t.texture.anisotropy = 8; return t; });
    const qs = spec.map(s => env.quad(WAVES(NW), { uK: { value: s.k }, uP: { value: s.p } }));
    const sunEl = .043, sunAz = .19, sun = new THREE.Vector3(Math.sin(sunAz) * Math.cos(sunEl), Math.sin(sunEl), Math.cos(sunAz) * Math.cos(sunEl));
    const U = { uT: { value: 0 }, uLevel: { value: .5 }, uSunI: { value: 1 }, uSun: { value: sun }, uW: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, tSky: { value: sky }, tA: { value: rt[0].texture }, tB: { value: rt[1].texture }, tFoam: { value: foam }, tSand: { value: sand }, tSandN: { value: sandN }, uSpl: { value: new THREE.Vector4(0, 0, 0, 0) }, uD: { value: new THREE.Vector4() }, uVx: { value: VX }, uVy: { value: VY }, uH: { value: 1080 } };
    const back = env.quad(SKYQUAD, U);
    // screen-even grid: x -.56..-.56, y = drop below the horizon
    const grid = (NX, NY) => { const pos = new Float32Array((NX + 1) * (NY + 1) * 3), idx = new Uint32Array(NX * NY * 6); let q = 0;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { pos[q++] = (i / NX - .5) * 1.08; pos[q++] = j / NY * .46; pos[q++] = 0; } q = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); return env.track(geo); };
    const geos = [grid(220, 260), grid(130, 170)], pick = t => geos[t === 'low' ? 1 : 0];
    const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SEA_V, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; out vec4 fragColor;\n' + env.glsl + SEA_F, uniforms: U, side: THREE.DoubleSide, name: 'sea' });
    const scene = new THREE.Scene(), cam = new THREE.Camera(), mesh = new THREE.Mesh(pick(env.tier), mat); mesh.frustumCulled = false; scene.add(mesh);
    const HEAD = 'precision highp float; precision highp int; precision highp sampler2D; out vec4 fragColor;\n' + env.glsl;
    const dol = new THREE.Mesh(dolphin(), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DOL_V, fragmentShader: HEAD + DOL_F, uniforms: U, side: THREE.DoubleSide, name: 'dolphin' }));
    const sp = new THREE.BufferGeometry(), NP = 1500, a1 = new Float32Array(NP * 4), a2 = new Float32Array(NP * 4); for (let i = 0; i < NP * 4; i++) { a1[i] = i % 4 < 3 ? r() * 2 - 1 : r() * r(); a2[i] = r(); }
    sp.setAttribute('position', new THREE.BufferAttribute(a1, 4)); sp.setAttribute('aB', new THREE.BufferAttribute(a2, 4));
    const spray = new THREE.Points(sp, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SPRAY_V, fragmentShader: HEAD + SPRAY_F, uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'spray' }));
    for (const m of [dol, spray]) { m.frustumCulled = false; scene.add(m); } dol.renderOrder = 1; spray.renderOrder = 2;
    const h = n => { const s = Math.sin(((n % 4093) + 4093) % 4093 * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
    return {
      update(f) {
        env.signal.throwIfAborted(); const t = f.t; U.uT.value = t; U.uLevel.value = f.level; U.uSunI.value = .55 + .85 * f.level;
        for (const s of spec) for (let i = 0; i < NW; i++) s.p[i] = (s.ph[i] + s.w[i] * t * .92) % 6.283185307; // toward the beach
        const tw = t + 12, n0 = Math.floor(tw / T); for (let i = 0; i < 5; i++) { const n = n0 - i; U.uW.value[i].set(tw - (n + .34 * h(n + 77)) * T, .72 + .5 * h(n), h(n + 31), 0); }
        const R = f.rare, on = !!R; dol.visible = spray.visible = on || t === 0; U.uSpl.value.w = 0;
        if (on) { const x0 = -9.5 + 5 * R.seed, z = 37 + 5 * (R.seed * 7 % 1), tl = R.t - LEAP, air = 2 * VY / 9.81; U.uD.value.set(x0, z, tl, .16 * Math.sin(tl * 2)); dol.visible = tl > -.6 && tl < air + .6; U.uSpl.value.set(x0 + VX * air, z, Math.max(0, tl - air + .1), tl > -.1 ? Math.min(1, (1 - R.p) * 8) : 0); if (tl < air - .1) { U.uSpl.value.x = x0; U.uSpl.value.z = Math.max(0, tl) * 2; U.uSpl.value.w *= tl > -.1 ? .4 * Math.max(0, 1 - tl / air) : 0; } U.uSpl.value.w = Math.max(0, U.uSpl.value.w); }
      },
      setTier(t) { mesh.geometry = pick(t); }, resize(w, hh) { U.uH.value = hh; },
      render(f, target) {
        for (let i = 0; i < 2; i++) qs[i].render(rt[i]);
        back.render(target); renderer.setRenderTarget(target); renderer.render(scene, cam);
      },
    };
  },
  audio(a) {
    // far surf rumble, near swash, and separate breakers that build, crash and hiss back over the sand
    const far = a.noise('brown', { gain: .2, type: 'lowpass', freq: 260 }), body = a.noise('pink', { gain: .07, type: 'bandpass', freq: 520, q: .4 }), wash = a.water({ gain: .035, freq: 1500, rate: .8 }), wind = a.wind({ gain: .06, freq: 380 });
    a.drift(far, .05, 1.4); a.drift(body, .035, 2.6); let lv = .5;
    a.every(6.8, 10.4, when => { const g = (.5 + .5 * a.rng()) * (.6 + .8 * lv), pan = a.rng() * 1.2 - .6;
      a.burst({ type: 'lowpass', freq: 420, q: .3, dur: 6, attack: 1.7, decay: 1.5, gain: .2 * g, pan: pan * .5, when }); // roll in
      a.burst({ type: 'bandpass', freq: 950, q: .35, dur: 5, attack: .55, decay: 1.1, gain: .085 * g, pan, when: (when ?? a.ctx.currentTime) + 1.5 }); // break
      a.burst({ type: 'highpass', freq: 2600, q: .3, dur: 6, attack: 1.4, decay: 1.7, gain: .02 * g, pan: -pan * .6, when: (when ?? a.ctx.currentTime) + 2.6 }); }); // foam hiss
    return {
      level(v) { lv = v; far.set(.15 + .13 * v); body.set(.06 + .06 * v); wash.set(.034 + .024 * v); wind.set(.035 + .06 * v); },
      rare(kind, seed) { const t = a.ctx.currentTime + LEAP, pan = -.35 + seed * .2; a.burst({ type: 'bandpass', freq: 1500, q: .5, dur: .8, attack: .05, decay: .2, gain: .11, pan, when: t }); a.burst({ type: 'bandpass', freq: 900, q: .4, dur: 1.8, attack: .04, decay: .4, gain: .28, pan, when: t + 2 * VY / 9.81 - .05 }); },
    };
  },
  rares: [{ kind: 'dolphin', dur: 9, weight: 1 }],
  fallback: { draw(fx, f) {
    const still = levelled(fx, 'seaside', f.level, .5);
    const { ctx, w, h } = fx, t = f.t; shimmer(fx, still, f.t, 0, .585, 1, .24, .0012 + .0016 * f.level);
    fx.glow(.662, .5, .5, [255, 128, 40], .05 + .3 * f.level); fx.glow(.662, .53, .06, [255, 214, 150], .35 + .5 * f.level);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; // glitter column
    for (let i = 0; i < 46; i++) { const q = i / 46, y = .585 + .25 * q * q + .004 * Math.sin(t * 1.3 + i * 2.1), a = Math.max(0, Math.sin(t * (.9 + (i * 37 % 11) * .07) + i * 4.7)); ctx.fillStyle = `rgba(255,190,110,${(.12 + .3 * f.level) * a})`; const W = (.012 + .022 * q) * w * (.5 + .5 * a), x = .662 * w + Math.sin(i * 7.3 + t * .8) * (.004 + .014 * q) * w; ctx.beginPath(); ctx.ellipse(x, y * h, W * .5, (.0012 + .003 * q) * h, 0, 0, 7); ctx.fill(); }
    ctx.restore();
    if (f.rare) { const tl = f.rare.t - LEAP, air = 2 * VY / 9.81, sc = 1.5 / 40, x0 = .27 + .08 * f.rare.seed, y0 = .672;
      if (tl > -.3 && tl < air + .3) { const y = VY * tl - 4.905 * tl * tl; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, y0 * h); ctx.clip(); ctx.translate((x0 + VX * tl * sc / 1.778) * w, (y0 - y * sc) * h); ctx.rotate(-Math.atan2(VY - 9.81 * tl, VX)); ctx.scale(h * .115, h * .115); paintDolphin(ctx); ctx.restore(); }
      const H = (i, k) => { const q = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); };
      for (const [at, k, N] of [[-.04, .55, 60], [air, 1, 190]]) { const s = tl - at; if (s <= 0 || s > 1.7) continue; const X = x0 + VX * at * sc / 1.778, e = Math.min(1, s * 7) * Math.pow(1 - s / 1.7, 1.5); // uneven jets, each drop leaves at its own moment, thrown a little forwards
        for (let j = 0; j < 5; j++) fx.glow(X + (H(j, 9 + k) - .5) * .016 * k * (.6 + s), y0 - .010 * k * H(j, 8) - .004, (.012 + .016 * H(j, 7)) * k * (.7 + s * .8), [255, 200, 165], .13 * e);
        ctx.lineCap = 'round'; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, (y0 + .004) * h); ctx.clip();
        for (let i = 0; i < N; i++) { const jet = i % 7, q = s - .34 * H(i, 2) * H(i, 6) - .10 * H(jet, 5); if (q <= 0) continue; const d = (H(jet, 3 + k) - .36) * 1.5 + (H(i, 3) - .5) * .8, vy = k * (1.1 + 4.9 * H(jet, 4 + k) * (.35 + .65 * Math.pow(H(i, 4), .6))) * (1 - .3 * Math.min(1, Math.abs(d))), vx = k * d * (1.2 + H(i, 5)), y = vy * q - 4.905 * q * q; if (y < 0) continue;
          const px = (X + ((H(i, 1) - .5) * .5 * k + vx * q) * sc / 1.778) * w, py = (y0 - y * sc) * h, tr = .022 * sc * h, m = H(i, 8); ctx.strokeStyle = `rgba(255,214,190,${(.25 + .5 * m) * Math.min(1, (1.7 - s) * 1.6)})`; ctx.lineWidth = h * (.0010 + .0024 * m * m * m); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - vx * tr, py + (vy - 9.81 * q) * tr); ctx.stroke(); }
        ctx.restore(); ctx.strokeStyle = `rgba(255,205,175,${.32 * e})`; ctx.lineWidth = h * .0016; ctx.beginPath(); ctx.ellipse(X * w, (y0 + .003) * h, (.008 + .022 * s) * k * w, (.0022 + .0036 * s) * k * h, 0, .3, 5.6); ctx.stroke(); } }
  } },
};
