// Clear forest stream. A CC0 photograph of a real brook is the still world: rock and pebbles never move. Over it, water:
// sheets that fall with true acceleration, and a pool whose ripples, foam and leaves ride a current solved offline (flow.mjs).
import * as THREE from 'three';
import { NOISE, FRAME, BUB_V, BUB_F, HEAD, FALL_V, FALL_F, TRC_V, TRC_F, DRP_V } from './stream/shaders.js';
import { fallGeometry, STONES, FEET, current, Tracers, Spring } from './stream/water.js';
import { paintBird } from './stream/bird.js';
import { levelled, shimmer } from './shared/levels.js';

const F = 1.25, VH = .66, HC = 1.25, world = (u, v) => { const z = F * HC / (VH - v); return [(u - .5) * 16 / 9 * z / F, z]; };
const SPR = [.722, .262], PERCH = [.3285, .4035], DIVE = [.603, .262], T0 = 4.3, THIT = T0 + .62, TUP = THIT + .75;
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// where the kingfisher is: {x,y,rot,frame,alpha}, y up
function bird(t, dur) {
  if (t < 1.5) { const q = t / 1.5, e = 1 - Math.pow(1 - q, 1.7); return { x: 1.04 + (PERCH[0] - 1.04) * e, y: .80 + (PERCH[1] - .80) * e - .10 * Math.sin(Math.PI * e) * (1 - e) + .02 * Math.sin(Math.PI * Math.min(1, q * 1.1)) * (q > .8 ? 1 : 0), rot: .12 * (1 - e), frame: 2 + (Math.floor(t * 17) & 1), alpha: 1, flip: true }; }
  if (t < T0) { const b = Math.sin(t * 2.3) > .93 ? 1 : 0; return { x: PERCH[0], y: PERCH[1] - .0015 * b, rot: -.03 * b, frame: 0, alpha: 1, flip: false }; }
  if (t < THIT) { const q = (t - T0) / (THIT - T0), x = PERCH[0] + (DIVE[0] - PERCH[0]) * (.12 * q + .88 * q * q), f = s => PERCH[1] + .055 * Math.sin(Math.PI * Math.min(1, s * 1.7)) * (1 - s) + (DIVE[1] - PERCH[1]) * s * s * s, d = .01; return { x, y: f(q), rot: Math.atan2((f(q + d) - f(q)), (DIVE[0] - PERCH[0]) * (.12 + 1.76 * q) * d * 16 / 9), frame: 1, alpha: 1 }; }
  if (t > TUP && t < TUP + 2) { const q = (t - TUP) / 2; return { x: DIVE[0] + .52 * Math.pow(q, 1.25), y: DIVE[1] + .02 + .62 * Math.pow(q, .8), rot: .75 - .45 * q, frame: 2 + (Math.floor(t * 15) & 1), alpha: Math.min(1, q * 14) }; }
  return { alpha: 0, x: 0, y: 0, rot: 0, frame: 0 };
}
const SPL_V = `precision highp float; precision highp sampler2D; in vec3 position; in vec4 aR; out float vA; float sat(float x){return clamp(x,0.,1.);} mat2 rot2(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
${HEAD}
uniform float uH; void main(){ bool up=aR.w>.62; float t=uDive.z-(up?${(TUP - THIT).toFixed(2)}:0.)-aR.x*.07; float a=aR.y*6.2832, s=.12+.55*aR.z; vec3 v=vec3(cos(a)*s,(up?1.0:1.7)*(.35+.9*aR.x*aR.w),sin(a)*s); float y=v.y*t-4.9*t*t; vec2 g=uDive.xy+v.xz*t; vec2 q=wscr(g); q.y+=y*F/g.y; vA=step(0.,t)*step(-.002,y)*step(.001,uDive.w); gl_Position=vec4(q*2.-1.,0.,1.); gl_PointSize=vA<.5?0.:(.004+.007*aR.z)*F/g.y*uH; }`;
export default {
  id: 'stream', name: '清流と滝', kind: 'hybrid', why: '実在の渓流の写真素材(CC0)が最も本物らしいため、写真を土台に、水の流れ・波紋・屈折・光の網だけをWebGLで動かす。',
  wrap: 3600, touch: true, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '水量', icon: 'water', def: .5 },
  assets: ['stream/plate.webp', 'stream/flow.webp', 'stream/mask.webp', 'stream/falls.webp', 'stream/lo.webp', 'stream/hi.webp'],
  credits: [{ what: '渓流の360度写真 Monbachtal Riverbank (Andreas Mischok)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/monbachtal_riverbank' }],
  post: { exposure: 1.12, bloom: .22, bloomThreshold: 1, vignette: .2 },
  async create(env) {
    const { renderer } = env, g = { srgb: false, repeat: false }; const r = env.rng('stream');
    const [plate, flow, fbmp, fallW, mask, [n0, n1]] = await Promise.all([env.texture('stream/plate.webp', g), env.texture('stream/flow.webp', { ...g, mips: false }), env.image('stream/flow.webp'), env.texture('stream/falls.webp', { ...g, mips: false }), env.texture('stream/mask.webp', { ...g, mips: false }), env.bake({ w: 1024, h: 1024, frag: NOISE, count: 2, repeat: true, mips: true, tiles: [6, 6] })]);
    n0.anisotropy = n1.anisotropy = 4; const s = world(...SPR), d = world(...DIVE), cur = current(fbmp), sv = cur(s[0], s[1]), stones = STONES.map(([x, z, R, u, v]) => { const q = Math.hypot(u, v) || 1; return [new THREE.Vector4(x, z, R, 0), new THREE.Vector4(u / q, v / q, Math.min(.42, q * 1.7), 0)]; });
    const U = { uT: { value: 0 }, uLevel: { value: .5 }, uP1: { value: new THREE.Vector4() }, uP2: { value: new THREE.Vector4() }, uSpr: { value: new THREE.Vector4(s[0], s[1], sv[0], sv[1]) }, uAdv: { value: new THREE.Vector4() }, uFt: { value: new THREE.Vector4() }, uStone: { value: stones.map(q => q[0]) }, uStoneV: { value: stones.map(q => q[1]) }, uRing: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) }, tFallW: { value: fallW }, uDive: { value: new THREE.Vector4(d[0], d[1], 0, 0) }, uH: { value: 1080 }, tPlate: { value: plate }, tFlow: { value: flow }, tMask: { value: mask }, tN: { value: n0 }, tC: { value: n1 } };
    const frame = env.quad(FRAME, U), scene = new THREE.Scene(), cam = new THREE.Camera();
    const points = (n, vs, fs) => { const p = new Float32Array(n * 3), a = new Float32Array(n * 4).map(() => r()), G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('aR', new THREE.BufferAttribute(a, 4)); const m = new THREE.Points(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: 'precision highp float; out vec4 fragColor;\n' + fs, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'points' })); m.frustumCulled = false; scene.add(m); return m; };
    const pre = 'precision highp float; precision highp sampler2D; out vec4 fragColor;\n';
    const falls = new THREE.Mesh(fallGeometry(), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FALL_V, fragmentShader: pre + env.glsl + FALL_F, uniforms: U, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, name: 'falls' })); falls.frustumCulled = false; falls.renderOrder = -2; scene.add(falls);
    const tr = new Tracers(cur, env.rng('drift')), tg = new THREE.BufferGeometry(), ta = ['p', 'a'].map((k, i) => { const q = new THREE.BufferAttribute(tr[k], i ? 4 : 3); q.setUsage(THREE.DynamicDrawUsage); tg.setAttribute(i ? 'aP' : 'position', q); return q; });
    const trc = new THREE.Points(tg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TRC_V, fragmentShader: pre + TRC_F, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'tracers' })); trc.frustumCulled = false; trc.renderOrder = -1; scene.add(trc);
    points(90, BUB_V, BUB_F); const drops = points(130, DRP_V, 'in float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float a=(1.-r)*vA*.6; fragColor=vec4(vec3(.70,.74,.76)*a,a); }'); { const P = drops.geometry.attributes.position; for (let i = 0; i < 130; i++) { const q = FEET[i % FEET.length]; P.setXYZ(i, q[0] / 1920, 1 - q[1] / 1080, q[2] / 1920); } }
    const spring = new Spring(s, sv, env.rng('spring'), U.uRing.value); const spl = points(150, SPL_V, 'in float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float a=(1.-r)*vA*.85; fragColor=vec4(vec3(.72,.74,.70)*a,a*.8); }');
    const kf = env.sprite(env.paint(1024, 256, (c, w, h) => paintBird(c, w, h, env.rng('kf')), { sprite: true }), { frames: [4, 1], h: .082, tint: [.62, .56, .50], fog: [.2, .2, .15], fogAmt: .05, rim: [.45, .42, .3], rimDir: [.0, .012] });
    const wr = x => x - Math.floor(x); const adv = [0, 0, 0, 0]; let flowT = 0, turn = 0;
    let lastT = -9;
    return {
      touch(p, f) { // only on the pool in front, not on rocks above it
        if (p.phase === 'up' || p.y > .50 || (p.phase === 'move' && f.t - lastT < .22)) return 0; lastT = f.t; const w = world(p.x, p.y); spring.drop(w[0], w[1], cur(w[0], w[1]), p.phase === 'down' ? 1 : .6); return p.phase === 'down' ? 1 : .4; },
      update(f) {
        env.signal.throwIfAborted(); const t = f.t, k = f.reduced ? .5 : 1; const T = (t % 3600) * k, dt = f.dt * k, n = Math.floor(t / 3600), S = .55 + .95 * f.level; if (n !== turn) { turn = n; flowT = 0; adv.fill(0); }
        U.uT.value = T; U.uLevel.value = f.level; flowT += dt * (.8 + .5 * f.level); adv[0] += dt * S / 1.6; adv[1] += dt * S; adv[2] += dt * S / 2.4; adv[3] += dt * (.75 + .5 * f.level); U.uAdv.value.fromArray(adv);
        U.uP1.value.set(T * .0062, -T * .0085, T * .0050, -T * .0092); U.uP2.value.set(T * .0021, T * .0013, flowT * .62, flowT * 1.04); U.uFt.value.set((T * 8) % 1024, (T * 18) % 1024, (T * 33) % 1024, T * .25);
        tr.step(dt, S, f.level); for (const q of ta) q.needsUpdate = true; spring.step(dt, S, f.level);
        const R = f.rare; kf.set({ alpha: 0 }); spl.visible = !!R || t === 0; U.uDive.value.w = 0;
        if (R) { const b = bird(R.t, R.dur); kf.set(b); const a = R.t - THIT; if (a > 0) { U.uDive.value.z = a; U.uDive.value.w = Math.min(1, a * 12) * Math.min(1, (R.dur - R.t) * 1.2); } }
      },
      resize(w, h) { U.uH.value = h; },
      render(f, target) { frame.render(target); renderer.setRenderTarget(target); renderer.render(scene, cam); kf.render(target); },
    };
  },
  audio(a) {
    // two falls left and right of the middle, near trickle with glassy bubbles, deep plunge, sparse forest birds
    const pan = v => { const p = a.track(a.ctx.createStereoPanner()); p.pan.value = v; p.connect(a.out); return p; }, L = pan(-.35), Rr = pan(.25);
    const f1 = a.noise('pink', { gain: .10, type: 'bandpass', freq: 1250, q: .3, to: Rr }), f2 = a.noise('white', { gain: .018, type: 'bandpass', freq: 3600, q: .4, to: L }), low = a.noise('brown', { gain: .10, type: 'lowpass', freq: 320 }), brook = a.water({ gain: .10, freq: 1050, rate: 1 }), near = a.water({ gain: .06, freq: 2100, rate: 1.35, to: L });
    a.drift(f1, .025, 2.4); a.drift(f2, .006, 3.1); a.drift(low, .03, 1.6); a.drift(brook, .035, 2); a.drift(near, .025, 2.8);
    a.every(.5, 2.1, when => a.tone({ freq: 420 + 700 * a.rng(), glide: 1.5 + .4 * a.rng(), dur: .09 + .06 * a.rng(), gain: .010 + .010 * a.rng(), attack: .006, pan: .2 + .3 * a.rng(), when })); // spring bubbles
    const hall = a.reverb({ dur: 2.2, tone: .5, wet: .5 });
    a.every(9, 26, when => { const t = when ?? a.ctx.currentTime, n = 3 + a.rng() * 4 | 0, b = 3000 + 1500 * a.rng(), p = a.rng() * 1.8 - .9; for (let i = 0; i < n; i++) a.tone({ freq: b * (1 + .16 * (a.rng() - .5)), glide: .8 + .35 * a.rng(), dur: .11 + .05 * a.rng(), gain: .006 + .004 * a.rng(), attack: .015, pan: p, when: t + i * (.16 + .05 * a.rng()), to: hall }); });
    return {
      level(v) { f1.set(.07 + .16 * v); f2.set(.011 + .025 * v); low.set(.07 + .15 * v); brook.set(.115 + .04 * v); brook.rate(.75 + .5 * v); near.set(.035 + .055 * v); near.rate(1 + .7 * v); },
      touch(p, s) { const t = a.ctx.currentTime, q = p.x - .5; a.tone({ freq: 480 + 260 * a.rng(), glide: 2.0, dur: .13, gain: .06 * s, attack: .004, pan: q, when: t, to: hall }); a.tone({ freq: 760 + 300 * a.rng(), glide: 1.6, dur: .09, gain: .03 * s, attack: .004, pan: q, when: t + .09 }); a.burst({ type: 'bandpass', freq: 1700, q: .7, dur: .25, attack: .004, decay: .04, gain: .07 * s, pan: q, when: t }); },
      rare() { const t = a.ctx.currentTime; for (const [d, n] of [[.5, 2], [T0 - .7, 1], [TUP + .5, 3]]) for (let i = 0; i < n; i++) a.tone({ freq: 6100, glide: .86, dur: .13, gain: .022, attack: .01, pan: .1, when: t + d + i * .21, to: hall }); a.burst({ type: 'bandpass', freq: 1300, q: .5, dur: .7, attack: .006, decay: .13, gain: .42, pan: .15, when: t + THIT }); a.tone({ freq: 300, glide: 2.1, dur: .14, gain: .08, attack: .01, pan: .15, when: t + THIT + .06 }); a.burst({ type: 'bandpass', freq: 1900, q: .5, dur: .5, attack: .02, decay: .1, gain: .2, pan: .15, when: t + TUP }); },
    };
  },
  rares: [{ kind: 'kingfisher', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const { ctx, w, h, poster: P } = fx, t = f.t, k = .15 + .85 * f.level; shimmer(fx, levelled(fx, 'stream', f.level, .5), t, .47, .56, .53, .44, .0009 + .0014 * f.level);
    // falls: soft streaks sliding down inside each fall
    ctx.save(); ctx.lineCap = 'round'; for (const [x0, x1, y0, y1, n, dx] of [[.473, .518, .285, .41, 26, .003], [.475, .52, .42, .475, 16, .002], [.594, .64, .345, .485, 28, .012], [.335, .35, .33, .45, 8, .002], [.33, .42, .47, .585, 34, .085]]) for (let i = 0; i < n; i++) { const r = Math.abs(Math.sin(i * 127.1 + x0 * 311)) , q = (t * (.55 + .4 * r) + r * 7.3) % 1, y = y0 + (y1 - y0) * q * q, x = x0 + (x1 - x0) * ((i * .618) % 1) * (dx > .05 ? .35 : 1) + dx * q; ctx.strokeStyle = `rgba(225,235,240,${.26 * k * Math.sin(Math.PI * q)})`; ctx.lineWidth = h * .0018 * (1 + r); ctx.beginPath(); ctx.moveTo(x * w, y * h); ctx.lineTo((x + dx * .12) * w, (y + (y1 - y0) * .16 * (.4 + q)) * h); ctx.stroke(); }
    const ring = (x, y, R, a) => { if (a <= 0) return; ctx.strokeStyle = `rgba(225,232,215,${a})`; ctx.lineWidth = h * .0018; ctx.beginPath(); ctx.ellipse(x * w, y * h, R * h, R * h * .34, 0, 0, 7); ctx.stroke(); };
    for (let i = 0; i < 4; i++) { const T = 4.1 + i * .83, n = Math.floor(t / T + i * .37), q = t / T + i * .37 - n, j = Math.abs(Math.sin(n * 78.2 + i * 37.7)); ring(SPR[0] + .010 * (j - .5) + .008 * q, 1 - SPR[1] + .006 * (((j * 7.3) % 1) - .5) + .004 * q, .010 + (.07 + .05 * j) * q, (.12 + .26 * j) * k * (1 - q) * (1 - q) * Math.min(1, q * 6)); } // uneven pushes, drifting with the current
    ctx.restore(); fx.mist(.50, .10, [215, 225, 220], .03 + .10 * f.level);
    if (f.rare) { const T = f.rare.t, b = bird(T, f.rare.dur); if (typeof document !== 'undefined' && !this.img) { this.img = document.createElement('canvas'); this.img.width = 1024; this.img.height = 256; let s = 7; paintBird(this.img.getContext('2d'), 1024, 256, () => (s = (s * 16807) % 2147483647) / 2147483647); }
      ctx.save(); const A = T - THIT; for (const d of [0, .35, .7]) { const q = A - d; if (q > 0) ring(DIVE[0], 1 - DIVE[1], .01 + .13 * q, .5 * Math.exp(-q * .9) * Math.min(1, (f.rare.dur - T))); }
      if (b.alpha > 0) { ctx.globalAlpha = b.alpha; ctx.translate(b.x * w, (1 - b.y) * h); ctx.rotate(-b.rot); if (b.flip) ctx.scale(-1, 1); const S = .082 * h; ctx.drawImage(this.img, b.frame * 256, 0, 256, 256, -S / 2, -S / 2, S, S); } ctx.restore(); }
  } },
};
