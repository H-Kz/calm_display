// Large tank: an offline-lit reef plate with depth, live caustics, light shafts marched from the same moving surface,
// schools of modelled fish (boids), an eagle ray, and a ray-marched green sea turtle as the rare guest.
import * as THREE from 'three';
import { CAUS, RAYS, BACK, FISH_V, FISH_F, RAY_V, RAY_F, DUST_V, DUST_F, TURTLE } from './aquarium/shaders.js';
import { fish as fish2d, turtle as turtle2d } from './aquarium/paint2d.js';
import { fishGeometry, rayGeometry, School } from './aquarium/life.js';

const SCHOOLS = [ // n0 = fish at slider 0
  { kind: 0, n: 130, n0: 46, len: .36, ext: [1.7, .75, 1.3], speed: .75, beat: 9, sep: .9, flash: true, path: { c: [.1, .75, -9.2], r: [3.3, .55, 2.0], w: .12 } },
  { kind: 1, n: 34, n0: 11, len: .44, ext: [1.2, .45, .8], speed: .6, beat: 7, sep: 1.0, t0: 40, path: { c: [.2, -.55, -7.4], r: [2.4, .25, 1.0], w: -.13 } },
  { kind: 2, n: 26, n0: 10, len: .17, ext: [.75, .35, .45], speed: .16, beat: 8, sep: 1.5, hold: .35, reef: .1, path: { c: [3.0, -1.05, -6.1], r: [.28, .12, .2], w: .21 } },
  { kind: 2, n: 24, n0: 9, len: .17, ext: [.7, .35, .4], speed: .16, beat: 8, sep: 1.5, hold: .35, reef: .1, path: { c: [-2.5, -.85, -6.2], r: [.25, .12, .2], w: -.19 } },
  { kind: 0, n: 90, n0: 34, len: .42, ext: [2.6, .8, 1.6], speed: .7, beat: 8, sep: 1.0, t0: 9, path: { c: [-1.5, 1.6, -17], r: [5.5, .7, 2.0], w: .075 } },
  { kind: 3, n: 4, n0: 2, len: 1.05, ext: [2.2, .55, 1.4], speed: .55, beat: 3.6, sep: 1.3, hold: .3, t0: 48, path: { c: [.4, -.35, -10.5], r: [4.2, .5, 2.4], w: -.085 } },
];
const DUR = 10; // turtle: position, flap phase, yaw/pitch/roll
function turtle(R) { const s = R.seed < .5 ? 1 : -1, q = R.t / R.dur, x = s * (-5.1 + 10.2 * q), fl = R.t * 2.05 + .4, y = -.38 + .30 * Math.sin(q * 3.1 - .5) + .045 * Math.sin(fl - 1.9), z = -5.7 + .9 * Math.sin(q * Math.PI); return { x, y, z, fl, yaw: (s > 0 ? 0 : Math.PI) + s * (.30 * Math.cos(q * Math.PI)), pitch: .10 * Math.cos(q * 3.1 - .5) + .035 * Math.cos(fl - 1.9), roll: s * .34 + .05 * Math.sin(R.t * .7), s }; }
const raypos = t => { const a = t * .062 + 3.6; return [5.8 * Math.sin(a), 1.35 + .55 * Math.sin(a * 1.6), -11.5 + 3.0 * Math.cos(a)]; };

export default {
  id: 'aquarium', name: '水族館', kind: '3d', why: '魚の群れの奥行き、水面から差す光の筋、揺れる光の網は、立体と光の計算で作るほうが絵を動かすより本物らしく見えるため。',
  wrap: 3600, // seconds until its time restarts; the engine dissolves over it
  touch: true,
  slider: { name: '魚の量と光', icon: 'fish', def: .5 },
  assets: ['aquarium/top.webp', 'aquarium/amb.webp', 'aquarium/mask.webp', 'aquarium/dist.webp'],
  credits: [{ what: '岩の3Dモデル Boulder 01', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/boulder_01' }, { what: '岩の3Dモデル Coast Rocks 05', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/coast_rocks_05' }, { what: '岩の3Dモデル Namaqualand Boulder 02', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/namaqualand_boulder_02' }, { what: '岩の3Dモデル Namaqualand Boulder 04', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/namaqualand_boulder_04' }, { what: '砂地 Coral Ground 02', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/coral_ground_02' }],
  post: { exposure: 1.15, bloom: .22, bloomThreshold: 1, vignette: .28, samples: 4 },
  async create(env) {
    const { renderer } = env, g = { srgb: false, repeat: false }, r = env.rng('aqua');
    const [top, amb, mask, dist, caus] = await Promise.all([env.texture('aquarium/top.webp', g), env.texture('aquarium/amb.webp', g), env.texture('aquarium/mask.webp', { ...g, mips: false }), env.texture('aquarium/dist.webp', { ...g, mips: false }), env.bake({ w: 512, h: 512, frag: CAUS, repeat: true, mips: true, tiles: [4, 4] })]);
    caus.anisotropy = 8; dist.minFilter = dist.magFilter = THREE.NearestFilter; dist.needsUpdate = true; // two packed channels must not be blended
    const V4 = () => ({ value: new THREE.Vector4() }), rays = env.target(480, 270, { depth: false });
    const U = { uT: { value: 0 }, uLight: { value: 1 }, uC: V4(), tC: { value: caus }, tTop: { value: top }, tAmb: { value: amb }, tMask: { value: mask }, tDist: { value: dist }, tRays: { value: rays.texture }, uH: { value: 1080 }, uRP: V4(), uRD: V4(), uFl: { value: 0 }, uTP: V4(), uTR: V4(), uA: { value: 1 }, uPx: { value: 1080 } };
    const qRays = env.quad(RAYS, U), back = env.quad(BACK, U, { depth: true }), tq = env.quad(TURTLE, U, { transparent: true, blending: THREE.CustomBlending });
    if (tq.material) { tq.material.blendSrc = THREE.OneFactor; tq.material.blendDst = THREE.OneMinusSrcAlphaFactor; }
    const scene = new THREE.Scene(), cam = new THREE.Camera(), pre = 'precision highp float; precision highp int; precision highp sampler2D;\n' + env.glsl + '\nout vec4 fragColor;\n';
    const mesh = (G, vs, fs, u, o = {}) => { const m = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: pre + fs, uniforms: { ...U, ...u }, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; scene.add(m); return m; };
    const schools = SCHOOLS.map((o, i) => { const s = new School(o, env.rng('school' + i)), G = fishGeometry(o.kind); G.instanceCount = o.n; s.at = ['A', 'B', 'C'].map(k => { const a = new THREE.InstancedBufferAttribute(s[k], 4); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute('i' + k, a); return a; }); mesh(G, FISH_V, FISH_F, { uKind: { value: o.kind } }, { name: 'fish' + o.kind }); return s; });
    mesh(rayGeometry(), RAY_V, RAY_F, {}, { name: 'eagleray' });
    const n = 520, G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).map(() => r()), 3)); G.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(n * 4).map(() => r()), 4));
    const dust = new THREE.Points(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DUST_V, fragmentShader: 'precision highp float; out vec4 fragColor;\n' + DUST_F, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, name: 'dust' })); dust.frustumCulled = false; scene.add(dust);
    const wr = x => x - Math.floor(x); let show = false, first = true;
    const steps = (dt, lv) => { for (const s of schools) s.step(dt, s.n0 + (s.n - s.n0) * lv); };
    for (let i = 0; i < 240; i++) { steps(.05, .5); if (i % 12 === 11) await env.breathe(); } // schools are already formed when the scene appears
    return {
      touch(p) { if (p.phase === 'up') return 0; for (const s of schools) { s.fear = p.phase === 'down' ? 1 : Math.max(s.fear, .55); s.fx = (p.x - .5) * 16 / 9; s.fy = p.y - .5; } return p.phase === 'down' ? 1 : 0; },
      update(f) {
        env.signal.throwIfAborted(); const t = f.t, k = f.reduced ? .5 : 1, tt = (t % 3600) * k; U.uT.value = tt; U.uLight.value = .74 + .52 * f.level;
        U.uC.value.set(wr(tt * .0121), wr(tt * .0083), wr(-tt * .0107), wr(tt * .0131)); if (f.dt > 0 || first) { first = false; steps(f.dt * k, f.level); for (const s of schools) for (const a of s.at) a.needsUpdate = true; }
        const a = raypos(tt), b = raypos(tt + .4), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); U.uRP.value.set(...a, .95); U.uRD.value.set(dx / L, dy / L, dz / L, .28); U.uFl.value = (tt * 1.55) % (Math.PI * 4);
        show = f.rare?.kind === 'turtle' || t === 0; if (f.rare) { const q = turtle(f.rare); U.uTP.value.set(q.x, q.y, q.z, q.fl); U.uTR.value.set(q.yaw, q.pitch, q.roll, 0); U.uA.value = 1; } else { U.uTP.value.set(0, 0, 20, 0); }
      },
      resize(w, h) { U.uH.value = h; U.uPx.value = h; },
      render(f, target) { qRays.render(rays); back.render(target); renderer.setRenderTarget(target); renderer.render(scene, cam); if (show) tq.render(target); },
    };
  },
  audio(a) {
    // under water: a muffled deep bed, a slow tonal swell far away, sparse bubbles that rise past
    const hall = a.reverb({ dur: 4, tone: .25, wet: .7 });
    const bed = a.noise('brown', { gain: .22, type: 'lowpass', freq: 190 }), mid = a.noise('pink', { gain: .045, type: 'lowpass', freq: 520 }), flow = a.water({ gain: .035, freq: 480, rate: .5 });
    a.drift(bed, .06, .8); a.drift(bed.freq, 60, .6); a.drift(mid, .018, 1.1); a.drift(flow, .016, .9);
    for (const [f, g] of [[73.4, .016], [110, .012], [146.8, .008], [220.5, .0035]]) a.drift(a.osc('sine', f, g, hall), g * .85, .5 + g * 20);
    a.every(3.5, 11, when => { const t = when ?? a.ctx.currentTime, n = 3 + a.rng() * 7 | 0, p = a.rng() * 1.6 - .8; let u = 0; for (let i = 0; i < n; i++) { a.tone({ freq: 230 + 330 * a.rng(), glide: 1.7 + .5 * a.rng(), dur: .07 + .08 * a.rng(), gain: .014 + .014 * a.rng(), attack: .008, pan: p, when: t + u, to: hall }); u += .05 + .14 * a.rng(); } });
    return {
      level(v) { bed.set(.17 + .08 * v); mid.set(.035 + .02 * v); flow.set(.022 + .03 * v); },
      touch(p) { const t = a.ctx.currentTime, q = p.x * 1.2 - .6; a.burst({ kind: 'brown', type: 'lowpass', freq: 240, q: .7, dur: .9, attack: .02, decay: .16, gain: .10, pan: q, when: t }); for (let i = 0; i < 6; i++) a.tone({ freq: 260 + 300 * a.rng(), glide: 1.8, dur: .09, gain: .018, attack: .008, pan: q, when: t + .08 + i * .06 + .05 * a.rng(), to: hall }); },
      rare() { const t = a.ctx.currentTime; for (let i = 0; i < 3; i++) a.burst({ kind: 'brown', type: 'lowpass', freq: 260, q: .6, dur: 2.2, attack: .9, decay: .6, gain: .16, pan: -.5 + .5 * i, when: t + .8 + i * 3.06 }); for (let i = 0; i < 12; i++) a.tone({ freq: 190 + 210 * a.rng(), glide: 2, dur: .1, gain: .02, attack: .01, pan: 0, when: t + 4.4 + i * .11 + .06 * a.rng(), to: hall }); },
    };
  },
  rares: [{ kind: 'turtle', dur: DUR, weight: 1 }],
  fallback: { draw(fx, f) {
    const { ctx, w, h } = fx, t = f.t, L = f.level; fx.shimmer(0, 0, 1, .30, .0022); fx.shimmer(.12, .66, .76, .34, .0014); fx.light([20, 90, 140], -.10 + .12 * L);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; // light shafts
    for (let i = 0; i < 9; i++) { const x = (i + .5) / 9 + .02 * Math.sin(t * .11 + i * 2.3), a = (.018 + .035 * L) * (.5 + .5 * Math.sin(t * (.17 + .03 * (i % 4)) + i * 1.9)), g = ctx.createLinearGradient(0, 0, 0, h * .8); g.addColorStop(0, `rgba(90,190,220,${a})`); g.addColorStop(1, 'rgba(90,190,220,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - .012) * w, 0); ctx.lineTo((x + .014) * w, 0); ctx.lineTo((x - .035) * w, h * .8); ctx.lineTo((x - .10) * w, h * .8); ctx.fill(); }
    ctx.restore();
    const n = Math.round(10 + 40 * L); for (let i = 0; i < n; i++) { const a = Math.sin(i * 91.7) * .5 + .5, b = Math.sin(i * 47.3) * .5 + .5, G = i % 3, dir = G === 1 ? -1 : 1, x = ((G * .37 + a * .17 + t * .011 * (1 + G * .25)) % 1.3) - .15, X = dir > 0 ? x : 1 - x, y = [.36, .55, .27][G] + .13 * (b - .5) + .02 * Math.sin(t * .13 + G * 2 + x * 4), sz = h * [.030, .040, .020][G] * (.8 + .4 * a); ctx.save(); ctx.globalAlpha = [.8, .9, .5][G]; ctx.translate(X * w, y * h); ctx.scale(dir * sz, sz); ctx.rotate(.08 * Math.sin(t * .3 + i)); fish2d(ctx, .5 * Math.sin(t * 7 + i * 1.7), ['rgb(24,62,82)', 'rgb(22,70,110)', 'rgb(32,84,112)'][G], ['rgb(120,165,175)', 'rgb(120,150,70)', 'rgb(74,130,152)'][G]); ctx.restore(); }
    if (f.rare) { const q = turtle(f.rare), S = 1.2 / -q.z * h; ctx.save(); ctx.translate((.5 + q.x / -q.z * 1.2 / 1.7778) * w, (.5 - q.y / -q.z * 1.2) * h); ctx.scale(q.s * S, S); ctx.rotate(-q.pitch); turtle2d(ctx, q.fl); ctx.restore(); }
    fx.dust(40, [170, 215, 225], .25);
  } },
};
