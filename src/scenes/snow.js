// Moonlit fir clearing. The still world was path-lit offline from CC0 fir scans (src/scenes/snow/plate.js); moon light and
// sky light are separate layers, so drifting cloud really dims the moon. Snowfall, mist, sparkle, fox are live.
import * as THREE from 'three';
import { FRAME, CLOUD, FLAKE_V, FLAKE_F, FOX, PRINT_V, PRINT_F } from './snow/shaders.js';
import { HF } from './snow/ground.js';
import { levelled } from './shared/levels.js';

const BX = [-1.75, 2.75], FZ = 12.2, STRIDE = .43 * .62 / .62; // fox walk
function sleigh(c, w, h) { // tiny silhouette, flying right
  c.scale(w / 100, w / 100); c.translate(0, 3); c.fillStyle = c.strokeStyle = '#1a1c22'; c.lineCap = 'round'; c.lineJoin = 'round';
  const deer = (x, y, k) => { c.save(); c.translate(x, y); c.rotate(-.10); c.beginPath(); c.ellipse(0, 0, 4.2, 1.75, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(2.4, -.9); c.quadraticCurveTo(4.6, -2.4, 5, -4.3); c.lineTo(6.2, -3.9); c.quadraticCurveTo(5.9, -1.2, 3.6, 1); c.fill(); c.beginPath(); c.ellipse(6.3, -4.3, 1.5, .72, .35, 0, 7); c.fill();
    c.lineWidth = .62; const s = Math.sin(k) * .8; for (const q of [[2.8, .8, 5.4 + s, 2.2, 5.9 + s, 4.6], [2.3, 1, 4 - s, 3, 2.8 - s, 4.8], [-3, .9, -5.2 + s, 2.6, -6.9 + s, 4.2], [-2.7, 1, -4 - s, 3.2, -4.9 - s, 5]]) { c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(q[2], q[3], q[4], q[5]); c.stroke(); }
    c.lineWidth = .36; for (const a of [0, .8]) { c.beginPath(); c.moveTo(5.5 + a * .4, -4.9); c.quadraticCurveTo(4.2 + a, -6.6, 4.8 + a, -8.2); c.moveTo(4.7 + a, -6.4); c.lineTo(3.7 + a, -7.3); c.moveTo(4.6 + a, -7.2); c.lineTo(5.9 + a, -7.9); c.stroke(); } c.beginPath(); c.moveTo(-4, -.8); c.lineTo(-5.2, -1.8); c.stroke(); c.restore(); };
  deer(86, 11, 1); deer(71, 12.6, 3.2); deer(56, 14.2, 5.1); deer(41, 15.8, .4);
  c.lineWidth = .32; c.beginPath(); c.moveTo(18, 18); c.quadraticCurveTo(50, 13.6, 89, 9.4); c.stroke();
  c.beginPath(); c.moveTo(3, 12.6); c.quadraticCurveTo(1.6, 20, 6, 21.6); c.lineTo(15, 21); c.quadraticCurveTo(20, 20, 20.4, 14.6); c.quadraticCurveTo(17, 17.8, 13, 17.4); c.quadraticCurveTo(7, 17, 6, 12.4); c.closePath(); c.fill(); // body
  c.lineWidth = .7; c.beginPath(); c.moveTo(1.5, 24); c.lineTo(18, 23.2); c.quadraticCurveTo(23, 22.6, 22.4, 18.6); c.stroke(); c.beginPath(); c.moveTo(6, 21); c.lineTo(6, 23.8); c.moveTo(14, 21); c.lineTo(14, 23.4); c.stroke();
  c.beginPath(); c.arc(5.4, 11.6, 3.6, 0, 7); c.fill(); c.beginPath(); c.ellipse(12.6, 14.2, 2.7, 3.7, .1, 0, 7); c.fill(); c.beginPath(); c.arc(13.4, 9.6, 1.55, 0, 7); c.fill(); c.beginPath(); c.moveTo(11.8, 9); c.lineTo(15, 8.6); c.quadraticCurveTo(13, 5.6, 9.9, 6.8); c.quadraticCurveTo(11.6, 7.2, 11.8, 9); c.fill(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(13.6, 12.6); c.lineTo(17.6, 14.4); c.stroke();
}
function foxShape(c, ph, still) { // fallback, nose right, feet at .5, height about 1; ph = walking phase. Four jointed legs, far pair darker
  const leg = (x, y, p, hind, col) => { const k = still ? .1 * Math.cos(p * 3) : Math.sin(p), up = still ? 0 : Math.max(0, Math.cos(p)) * .09, fx = x + k * .17, fy = .5 - up, kx = (x + fx) / 2 + (hind ? -.07 : .035), ky = (y + fy) / 2 + .02;
    c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.lineWidth = hind ? .13 : .11; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.stroke(); c.lineWidth = .062; c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy - .02); c.lineTo(fx + .045, fy - .015); c.stroke(); };
  leg(-.27, .08, ph + Math.PI, true, '#211d1e'); leg(.30, .08, ph + Math.PI * .5, false, '#211d1e');
  c.fillStyle = '#3f342e'; c.beginPath(); c.moveTo(.98, -.12); c.quadraticCurveTo(.8, -.24, .74, -.27); c.lineTo(.7, -.44); c.lineTo(.62, -.28); c.quadraticCurveTo(.48, -.1, .3, -.08); c.bezierCurveTo(.05, -.12, -.2, -.12, -.4, -.06); c.bezierCurveTo(-.75, .02, -1, .28, -1.25, .22); c.bezierCurveTo(-1, .42, -.6, .30, -.42, .14); c.quadraticCurveTo(-.3, .22, -.12, .15); c.quadraticCurveTo(.1, .2, .4, .17); c.quadraticCurveTo(.6, .04, .68, -.06); c.quadraticCurveTo(.84, -.04, .98, -.12); c.fill();
  leg(-.33, .07, ph, true, '#352c28'); leg(.35, .08, ph + Math.PI * 1.5, false, '#2c2624');
  c.fillStyle = '#6f675f'; c.beginPath(); c.moveTo(-1.25, .22); c.quadraticCurveTo(-1.12, .2, -1.02, .19); c.quadraticCurveTo(-1.03, .29, -1.0, .31); c.quadraticCurveTo(-1.14, .3, -1.25, .22); c.fill(); c.beginPath(); c.moveTo(.95, -.11); c.quadraticCurveTo(.8, -.12, .7, -.06); c.quadraticCurveTo(.84, -.04, .95, -.11); c.fill();
}
export default {
  id: 'snow', name: '雪の静寂', kind: 'hybrid', why: '本物のモミの木のデータに月光と雪を立体で計算して一枚に焼き、降る雪と霧だけを動かすのが最も写真に近いため。',
  wrap: 3600, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '降雪量', icon: 'snow', def: .5 },
  assets: ['snow/moon.webp', 'snow/sky.webp', 'snow/mask.webp', 'snow/dist.webp', 'snow/lo.webp', 'snow/hi.webp'],
  credits: [{ what: 'モミの木 Fir Sapling Medium / Fir Tree 01', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/fir_sapling_medium' }, { what: '雪面 Snow 02', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/snow_02' }],
  post: { exposure: 1.25, bloom: .32, bloomThreshold: .9, vignette: .3 },
  async create(env) {
    const { renderer } = env, g = { srgb: false, repeat: false, mips: false }; const lin = env.rng('flakes');
    const [moon, sky, mask, dist, cl] = await Promise.all([env.texture('snow/moon.webp', g), env.texture('snow/sky.webp', g), env.texture('snow/mask.webp', g), env.texture('snow/dist.webp', g), env.bake({ w: 1024, h: 1024, frag: CLOUD, repeat: true, mips: true, tiles: [4, 4] })]);
    const U = { uT: { value: 0 }, uLevel: { value: .5 }, uCloudMoon: { value: 1 }, uWind: { value: new THREE.Vector2(0, .3) }, tMoon: { value: moon }, tSky: { value: sky }, tMask: { value: mask }, tDist: { value: dist }, tCl: { value: cl },
      uOff: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2(1920, 1080) }, uN: { value: .5 }, uFox: { value: new THREE.Vector4(0, -FZ, 0, 1) }, uPose: { value: new THREE.Vector4() }, uY: { value: new THREE.Vector4(0, 1080, 0, 0) }, uGy: { value: 0 }, uAlpha: { value: 0 } };
    const frame = env.quad(FRAME, U), blend = { blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } };
    const fox = env.quad(FOX, U, blend);
    // ground height along the fox track, from the same function that shaped the plate
    const gt = env.target(256, 1, {}), gq = env.quad(HF + `void main(){ fragColor=vec4(ground(vec2(mix(-4.,4.,vUv.x),${(-FZ).toFixed(2)}))); }`); gq.render(gt); const raw = new Uint16Array(1024); renderer.readRenderTargetPixels(gt, 0, 0, 256, 1, raw); renderer.setRenderTarget(null);
    const gy = x => { const q = Math.max(0, Math.min(254.9, (x + 4) / 8 * 256 - .5)), i = Math.floor(q), a = THREE.DataUtils.fromHalfFloat(raw[i * 4]), b = THREE.DataUtils.fromHalfFloat(raw[i * 4 + 4]); return a + (b - a) * (q - i); };
    const N = 5600, p = new Float32Array(N * 3), a = new Float32Array(N * 4); for (let i = 0; i < N; i++) { p.set([lin(), lin(), 0], i * 3); a.set([lin(), lin(), lin(), (i + .5) / N], i * 4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(a, 4));
    const pts = new THREE.Points(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAKE_V, fragmentShader: 'precision highp float; out vec4 fragColor;\n' + FLAKE_F, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'flakes' }));
    pts.frustumCulled = false; const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.add(pts);
    // paw prints for one crossing; positions follow the same planted gait as the shader
    const NPR = 96, pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); const ip = new THREE.InstancedBufferAttribute(new Float32Array(NPR * 4), 4); pg.setAttribute('iP', ip); pg.instanceCount = NPR;
    const PU = { uS: { value: 0 }, uTr: { value: 0 } }, prints = new THREE.Mesh(pg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PRINT_V, fragmentShader: 'precision highp float; out vec4 fragColor;\n' + PRINT_F, uniforms: PU, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'prints' })); prints.frustumCulled = false; const ps = new THREE.Scene(); ps.add(prints);
    let prDir = 0; const layPrints = dir => { prDir = dir; const q = env.rng('paw'), C = Math.cos(.18), D = Math.sin(.18); for (let i = 0; i < NPR; i++) { const leg = i & 3, n = i >> 2, o = [0, .5, .25, .75][leg], lz = (leg === 0 || leg === 2 ? 1 : -1) * (leg > 1 ? .042 : .048), s = (n - o) * STRIDE, lx = (leg > 1 ? .175 : -.27) + .13 + .012 * (q() - .5), x = (dir > 0 ? BX[0] : BX[1]) + dir * (s + C * lx - D * lz); ip.setXYZW(i, x, FZ - (D * lx + C * lz), gy(x), s < -.01 ? 1e3 : s + .55 * STRIDE); } ip.needsUpdate = true; };
    const santa = env.sprite(env.paint(1024, 280, sleigh, { sprite: true }), { h: .0235, tint: [.12, .13, .16] });
    let ox = 0, oy = 0, lap = 0; const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    return {
      update(f) {
        env.signal.throwIfAborted(); const t = f.t, R = f.rare; U.uT.value = t; U.uLevel.value = f.level;
        const gust = Math.pow(.5 + .5 * Math.sin(t * .083 + 1.3 * Math.sin(t * .031)), 3), wind = (.10 + .22 * Math.sin(t * .047) + (.55 + .7 * f.level) * gust) * (f.reduced ? .4 : 1); // m/s, mostly to the right
        ox += wind * f.dt; oy += (.62 + .2 * f.level) * f.dt * (f.reduced ? .6 : 1); if (Math.floor(f.t / 3600) !== lap) { lap = Math.floor(f.t / 3600); ox = oy = 0; }  U.uOff.value.set(ox, oy, wind); U.uWind.value.set(wind, gust); U.uN.value = .07 + .99 * Math.pow(f.level, 1.35);
        U.uCloudMoon.value = .90 + .13 * Math.sin(t * .037 + 1) * Math.sin(t * .0213); U.uAlpha.value = 0; santa.set({ alpha: 0 }); if (R?.kind !== 'fox') { prDir = 0; PU.uTr.value = Math.max(0, PU.uTr.value - f.dt / 60); } // tracks slowly fill with snow
        if (R?.kind === 'fox') { const dir = R.seed < .5 ? 1 : -1, T = R.t, v = .74, stop = 3.5, go = 6.3; // walk, ease to a halt, look, walk on
          const w = 1 - ss(stop - .5, stop + .2, T) + ss(go - .2, go + .5, T); let s = v * (T < stop - .5 ? T : 0); if (T >= stop - .5) { s = v * (stop - .5); const n = 24; const e = Math.min(T, 10); for (let i = 0; i < n; i++) { const q = stop - .5 + (e - stop + .5) * (i + .5) / n; s += v * (1 - ss(stop - .5, stop + .2, q) + ss(go - .2, go + .5, q)) * (e - stop + .5) / n; } }
          const x = dir > 0 ? BX[0] + s : BX[1] - s, y = gy(x), look = (prDir !== dir && layPrints(dir), PU.uS.value = s, PU.uTr.value = 1, 1) * ss(stop + .3, stop + 1, T) * (1 - ss(go - .75, go - .15, T)); U.uFox.value.set(x, -FZ, (s / STRIDE) % 1, dir); U.uGy.value = y; U.uY.value.set((gy(x + .2 * dir) - gy(x - .2 * dir)) / .4, f.h, 0, 0);
          U.uPose.value.set(-1.15 * look * (1 + .12 * Math.sin(T * 1.7)), .12 * look - .18 * w, w, .03 * Math.sin(T * .9)); U.uAlpha.value = ss(0, .9, T) * (1 - ss(R.dur - 1, R.dur - .05, T)); }
        if (R?.kind === 'santa') { const q = R.p * 2 - 1; santa.set({ x: .622 + .15 * q, y: .795 + .012 * q - .010 * q * q, rot: .05 - .06 * q, alpha: Math.min(1, R.p * 7, (1 - R.p) * 7) }); }
      },
      resize(w, h) { U.uRes.value.set(w, h); },
      render(f, target) { frame.render(target); santa.render(target); if (PU.uTr.value > 0 || f.t === 0) { renderer.setRenderTarget(target); renderer.render(ps, cam); } if (U.uAlpha.value > 0 || f.t === 0) fox.render(target); renderer.setRenderTarget(target); renderer.render(scene, cam); },
    };
  },
  audio(a) {
    // near silence: soft air, slow gusts through needles, a distant low tone of the valley, now and then snow slipping off a bough
    const air = a.noise('brown', { gain: .16, type: 'lowpass', freq: 190 }), wind = a.wind({ gain: .2, freq: 300 }), needles = a.noise('pink', { gain: .016, type: 'bandpass', freq: 3100, q: .6 }), fall = a.noise('white', { gain: .0035, type: 'highpass', freq: 5200 });
    a.drift(air, .06, .8); a.drift(wind, .09, 1.1); a.drift(needles, .011, 1.5); a.drift(fall, .0015, 2);
    a.every(14, 34, when => { const pan = a.rng() * 1.6 - .8, g = .02 + .03 * a.rng(); a.burst({ type: 'lowpass', freq: 700, q: .3, dur: 1.4, attack: .12, decay: .3, gain: g * 2, pan, when }); a.burst({ type: 'lowpass', freq: 160, q: .5, dur: .8, attack: .02, decay: .14, gain: g * 3, pan, when: (when ?? a.ctx.currentTime) + .45 }); });
    return {
      level(v) { wind.set(.14 + .16 * v); fall.set(.002 + .006 * v); needles.set(.012 + .012 * v); },
      rare(kind, seed) { const t = a.ctx.currentTime; if (kind === 'fox') { const d = seed < .5 ? 1 : -1; for (let i = 0; i < 26; i++) { const s = i * .29; if (s > 3.1 && s < 6.2) continue; a.burst({ type: 'bandpass', freq: 1900 + 500 * a.rng(), q: .6, dur: .16, attack: .02, decay: .035, gain: .09 + .03 * a.rng(), pan: d * (-.35 + s * .06), when: t + .4 + s }); } }
        else { const r = a.reverb({ dur: 3, tone: .8, wet: .6 }); for (let i = 0; i < 26; i++) { const e = Math.sin(Math.PI * i / 26); for (const fq of [2637, 3322]) a.tone({ freq: fq * (1 + .012 * a.rng()), dur: .5, gain: .014 * e * (i % 2 ? .6 : 1), attack: .004, pan: -.1 + i * .02, when: t + .6 + i * .33, to: r }); } } },
    };
  },
  fallback: { draw(fx, f) {
    const { ctx, w, h } = fx, t = f.t, v = f.level; levelled(fx, 'snow', v, .5); fx.mist(.56, .26, [120, 145, 185], .02 + .20 * v * v); fx.snow(16 + 860 * Math.pow(v, 1.35) | 0, .75);
    const R = f.rare; if (R?.kind === 'fox') { const d = R.seed < .5 ? 1 : -1, s = R.t < 3.3 ? R.t : R.t < 6.3 ? 3.3 : R.t - 3, x = d > 0 ? .41 + .034 * s : .66 - .034 * s; ctx.save(); ctx.translate(x * w, .735 * h + Math.sin(s * 11.2) * .0008 * h); ctx.scale(d * h * .062, h * .062); ctx.globalAlpha = Math.min(1, R.t, (R.dur - R.t)); foxShape(ctx, s * 5.6, R.t > 3.3 && R.t < 6.3); ctx.restore(); }
    if (R?.kind === 'santa') { const q = R.p * 2 - 1; ctx.save(); ctx.globalAlpha = Math.min(1, R.p * 7, (1 - R.p) * 7); ctx.translate((.622 + .15 * q) * w, (.205 - .012 * q) * h); ctx.rotate(-.05); const W = .0235 * h * 1024 / 280; ctx.translate(-W / 2, -W * .137); sleigh(ctx, W, 0); ctx.restore(); }
  } },
  rares: [{ kind: 'fox', dur: 10, weight: 1 }, { kind: 'santa', dur: 10, weight: .2 }],
};
