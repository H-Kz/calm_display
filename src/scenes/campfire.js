import * as THREE from 'three';
import { createFire } from './campfire/fire.js';
import { sheet } from './shared/sheet.js';
// The clearing was modelled in 3D with photographic CC0 materials and path traced once per light (ember bed, flame left, flame right, moon).
// Here those light layers are re-mixed every frame by the live fire, so shadows and glow on stones and trunks move with the flames.
const COMP = /* glsl */`
uniform sampler2D tBase,tShare,tAux,tS; uniform float uT,uLevel,uGlow; uniform vec4 uBox; uniform vec3 uI; uniform float uSmoke;
const vec4 AUX=vec4(.3,.15,.4,.65); // rect of the ember/mask picture
vec3 flame(vec2 q,float s,out float a){ a=0.; if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.) return vec3(0);
  vec2 k=vec2((q.x+s)/3.,q.y), z=vec2(.0011,.0045)*smoothstep(.22,.62,q.y); vec4 g=texture(tS,k)*.36; if(z.x>0.) g+=.16*(texture(tS,k+vec2(z.x,0.))+texture(tS,k-vec2(z.x,0.))+texture(tS,k+vec2(0.,z.y))+texture(tS,k-vec2(0.,z.y))); else g/=.36;
  float soft=smoothstep(.0,.10,q.x)*smoothstep(1.,.90,q.x)*smoothstep(.88,.70,q.y); g.x*=soft; float r=g.x, w=sat((g.w-.30)*2.4);
  float body=smoothstep(.01,mix(.22,.42,smoothstep(.25,.7,q.y)),r), core=smoothstep(.70,1.,r);           // thin skin outside, clear just above the wood
  float K=mix(1150.,1900.,smoothstep(.0,.62,r+.16*(w-.5))); float e=body*mix(1.,.05,core)*(.08+2.5*pow(smoothstep(0.,.85,r),1.7))*mix(.22,1.25,w);
  a=body*(1.-core)*.6; return blackbody(K)*e+vec3(.03,.07,.30)*.035*core*body; }
vec3 share(vec2 u){ vec2 v=vec2(u.x,clamp(u.y,.002,.998)/3.); return vec3(texture(tShare,v+vec2(0,2./3.)).r,texture(tShare,v+vec2(0,1./3.)).r,texture(tShare,v).r); }
void main(){
  vec2 q=(vUv-uBox.xy)/uBox.zw; vec2 uv=vUv;
  // hot air bends the view above the fire
  float hx=(q.x-.5)/.24, heat=exp(-hx*hx)*smoothstep(.10,.30,q.y)*smoothstep(1.05,.5,q.y);
  if(heat>.01){ vec3 p=vec3(vUv.x*34.,vUv.y*20.-uT*2.1,uT*.6); uv+=heat*(.4+.6*uLevel)*.0011*vec2(snoise(p),snoise(p.yxz+7.)); }
  vec3 C=pow(texture(tBase,uv).rgb,vec3(2.6))*1.6; vec3 sh=share(uv); float moon=max(0.,1.-sh.x-sh.y-sh.z);
  vec3 L=sh.x*uI.x*vec3(1.,.30,.055)*1.5+sh.y*uI.y*vec3(1.,.47,.150)+sh.z*uI.z*vec3(1.,.50,.170)+moon*vec3(.30,.44,.86)*.24;
  vec3 c=C*L;
  // embers and glowing cracks breathe slowly, each patch on its own
  vec2 au=(uv-AUX.xy)/AUX.zw; float front=0.;
  if(au.x>0.&&au.x<1.&&au.y>0.&&au.y<1.){ vec2 k=vec2(au.x,clamp(au.y,.003,.997)*.5); float g=texture(tAux,k+vec2(0,.5)).r; front=texture(tAux,k).r;
    float br=vnoise(vec3(au*vec2(9.,7.),uT*.16))*.62+vnoise(vec3(au*vec2(34.,26.),uT*.33+9.))*.38; br=smoothstep(.22,.80,br); g*=g;
    c*=1.-.55*smoothstep(.0,.05,au.x)*smoothstep(.36,.20,au.y)*smoothstep(.02,.08,au.y)*smoothstep(.38,.22,abs(au.x-.52)); float T=mix(1000.,1750.,sat(g*(.45+.8*br))); c+=blackbody(T)*g*(.35+2.5*br)*uGlow; }
  // flames: one sheet behind the front logs, one licking around them, one dim at the back
  float a0,a1,a2; vec3 f0=flame(q,0.,a0), f1=flame(vec2(1.-q.x,q.y*1.10+.004),1.,a1), f2=flame(vec2(q.x*1.10-.05,q.y*1.04-.012),2.,a2);
  float soot=sat(max(a0,a1)); c=mix(c,c*.3,soot*(1.-front*mix(1.,.45,smoothstep(.13,.30,q.y))));
  c+=(f2*.62*(1.-.6*max(a0,a1))+f0*(1.-.35*a1))*(1.-front)+f1*(1.-front*mix(1.,.42,smoothstep(.13,.30,q.y)));
  // smoke, only just visible where the fire lights it from below, plus lit haze around the flames
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ float z=texture(tS,vec2(q.x/3.,q.y)).z; c+=z*z*vec3(.055,.028,.014)*uSmoke*smoothstep(.2,.7,q.y)*smoothstep(1.,.75,q.y)*smoothstep(0.,.1,q.x)*smoothstep(1.,.9,q.x); }
  vec2 d=(vUv-vec2(.5,.42))*vec2(1.78,1.15); c+=vec3(1.,.40,.11)*(uI.y+uI.z)*.0135*exp(-dot(d,d)*7.);
  fragColor=vec4(c,1); }`;
// sparks: short glowing streaks carried up by the draught
const SPV = `precision highp float; in vec3 position; in vec4 aSeed; uniform float uT,uLevel; out vec3 vC; out vec2 vP;
float h(float n){ return fract(sin(n*91.17+3.1)*4758.31); }
vec2 path(float a,float k,vec4 s){ float r=mix(.55,1.05,h(k)); return vec2(.5+(s.x-.5)*.20+(h(k+2.)-.5)*.30*a*a+.020*sin(a*(7.+9.*s.z)+k)*a+.008*sin(a*23.+k*3.)*a, .37+r*.62*(a*1.25-.25*a*a)); }
void main(){ float per=mix(3.4,9.,aSeed.y), x=uT/per+aSeed.z*7., k=mod(floor(x),977.)*3.7+aSeed.w*50., u=fract(x)*per, life=mix(1.1,2.6,h(k+5.)); float a=u/life;
  float on=step(a,1.)*step(h(k+8.),.18+.62*uLevel); vec2 p=path(a,k,aSeed), p2=path(a-.035/life,k,aSeed); vec2 d=(p-p2)*vec2(1.7778,1.); float L=length(d)+1e-5; vec2 t=d/L,n=vec2(-t.y,t.x);
  float w=mix(.0010,.0017,h(k+9.)); vec2 o=t*position.y*(L*.5+w)+n*position.x*w; vP=position.xy; float b=on*(1.-smoothstep(.45,1.,a))*smoothstep(0.,.04,a)*(.75+.25*sin(uT*19.+k)); vC=mix(vec3(1.,.20,.02),vec3(1.,.52,.16),1.-a)*b*3.2;
  gl_Position=vec4((p+o*vec2(.5625,1.))*2.-1.,0.,1.); if(on<.5) gl_Position=vec4(2.,2.,0.,1.); }`;
const SPF = `precision highp float; in vec3 vC; in vec2 vP; out vec4 o; void main(){ o=vec4(vC*exp(-dot(vP,vP)*2.6),0.); }`;
// touch: a handful of sparks thrown up at once, on top of the steady ones. uB = seconds since the touch, strength, x, y
const BURST = 4, BPV = `precision highp float; in vec3 position; in vec4 aSeed; uniform vec4 uB[${BURST}]; out vec3 vC; out vec2 vP;
vec2 path(float t,vec4 s,vec4 b){ float u=(s.x-.5)*2., k=1.-exp(-t*1.5); return vec2(b.z+(s.x-.5)*.07+u*.13*k*(.4+s.y)+.012*sin(t*(5.+8.*s.z)+s.y*40.)*t,b.w+(.16+.52*s.y*b.y)*k/1.0*1.15-.035*t*t); }
void main(){ int i=min(int(aSeed.w*${BURST}.),${BURST - 1}); vec4 b=uB[i]; float t=b.x-aSeed.z*.28, life=mix(.7,2.3,fract(aSeed.x*17.3+aSeed.y*5.1)), a=t/life; float on=step(0.,t)*step(a,1.)*step(.01,b.y)*step(fract(aSeed.w*91.7),.15+.85*b.y);
  vec2 p=path(t,aSeed,b),p2=path(t-.03,aSeed,b),d=(p-p2)*vec2(1.7778,1.); float L=length(d)+1e-5; vec2 q=d/L,n=vec2(-q.y,q.x); float w=mix(.0012,.0022,aSeed.y); vec2 o=q*position.y*(L*.6+w)+n*position.x*w; vP=position.xy; vC=mix(vec3(1.,.18,.02),vec3(1.,.55,.17),1.-a)*on*(1.-smoothstep(.35,1.,a))*3.6;
  gl_Position=vec4((p+o*vec2(.5625,1.))*2.-1.,0.,1.); if(on<.5) gl_Position=vec4(2.,2.,0.,1.); }`;
const H = 410 / 1080; // height of one cat frame on screen
const BOX = [.255, .252, .49, .49 * 16 / 9], ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// smooth 1D noise, -1..1
const h1 = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i % 4096 + s) * (1 - u) + h1((i + 1) % 4096 + s) * u) * 2 - 1; };

// cat: walks in, lies down and curls up, sleeps, gets up, walks out. Frames 0-23 = walk cycle, 24-48 = lying down (bake/catrender.py).
function catAt(t) {
  const X = .435, v = .215, w = 1.62; // resting place, walking speed (screen widths/s), steps/s: matched so that the paws do not slide
  if (t < 3.6) return { x: X + (3.6 - t) * v, f: (t * w + .2) % 1 * 24, m: 'walk' };
  if (t < 4.9) return { x: X, f: 24 + 24 * ss(3.6, 4.9, t), m: 'lie' };
  if (t < 6.9) return { x: X, f: 48, m: 'sleep' };
  if (t < 7.9) return { x: X, f: 24 + 24 * (1 - ss(6.9, 7.9, t)), m: 'lie' };
  return { x: X - (t - 7.9) * v, f: ((t - 7.9) * w) % 1 * 24, m: 'walk' };
}

const catSheet = sheet('campfire/cat.webp', 7, 7);

export default {
  id: 'campfire', name: '焚き火', kind: '3d', why: '炎・光・影が互いに影響し合うので、3Dの光の計算と炎の流体シミュレーションで作ると本物に最も近づく。',
  wrap: 3600, touch: true, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '火の強さ', icon: 'flame', def: .6 },
  assets: ['campfire/base.webp', 'campfire/share.webp', 'campfire/masks.webp', 'campfire/cat.webp'],
  credits: [
    { what: '樹皮・木目・地面の写真素材 (pine_bark, rough_wood, burned_ground_01, forest_leaves_03)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/textures' },
    { what: '石・枝・シダ・若木の3Dスキャン (stone_01, rock_07, rock_09, namaqualand_boulder_03/05, moon_rock_01, bark_debris_01, dry_branches_medium_01, fern_02, fir_sapling)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/models' },
    { what: '薪・残り火・猫・炎', source: '自作 (3Dモデルの事前レンダリングと実時間の流体計算)', license: 'Original', url: '' }],
  post: { exposure: 1, bloom: .34, bloomThreshold: 1, vignette: .22, samples: 0 },
  async create(env) {
    const [base, share, aux, cat] = await Promise.all([env.texture('campfire/base.webp', { srgb: false, repeat: false, mips: false }), env.texture('campfire/share.webp', { srgb: false, repeat: false, mips: false }), env.texture('campfire/masks.webp', { srgb: false, repeat: false, mips: false }), env.texture('campfire/cat.webp', { sprite: true, repeat: false })]);
    const fire = createFire(env, env.tier === 'low' ? { vw: 360, vh: 120, sw: 900, sh: 300, iters: 10 } : {}); let acc = 0, steps = 0, time = 0, warm = true, F = { t: 0 };
    const q = env.quad(COMP, { tBase: { value: base }, tShare: { value: share }, tAux: { value: aux }, tS: { value: null }, uT: { value: 0 }, uLevel: { value: .6 }, uGlow: { value: 1 }, uSmoke: { value: 1 }, uI: { value: new THREE.Vector3(1, 1, 1) }, uBox: { value: new THREE.Vector4(...BOX) } }), U = q.uniforms;
    const r = env.rng('sparks'), N = 34, seed = new Float32Array(N * 4).map(() => r()), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    const sm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SPV, fragmentShader: SPF, uniforms: { uT: { value: 0 }, uLevel: { value: .6 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const sparks = new THREE.Mesh(g, sm); sparks.frustumCulled = false; const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.add(sparks);
    const bn = 300, bg = new THREE.InstancedBufferGeometry(), uB = { value: Array.from({ length: BURST }, () => new THREE.Vector4(99, 0, .5, .4)) }; bg.setAttribute('position', g.attributes.position); bg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(bn * 4).map(() => r()), 4)); bg.instanceCount = bn;
    const bursts = new THREE.Mesh(bg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BPV, fragmentShader: SPF, uniforms: { uB }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, name: 'burst' })); bursts.frustumCulled = false; scene.add(bursts); let next = 0, flare = 0;
    const sprite = o => env.sprite(cat, { frames: [7, 7], h: H, anchor: [.5, 0], rimDir: [.001, .014], ...o }), A = sprite(), B = sprite(), sh = sprite({ soft: 3.2, tint: [0, 0, 0] });
    let light = 1;
    return { feedback: true,
      touch(p) { // the closer to the fire, the livelier; a touch far away only stirs it a little
        if (p.phase !== 'down') return 0; const d = Math.hypot((p.x - .5) * 1.78, p.y - .42), s = Math.max(.22, 1 - Math.max(0, d - .12) * 1.7); uB.value[next].set(0, s, .5 + Math.max(-.07, Math.min(.07, (p.x - .5) * .5)), .37); next = (next + 1) % BURST; flare = Math.min(1, flare + .7 * s); return s; },
      update(f) {
        F = f; acc = Math.min(acc + f.dt, .05); steps = 0; while (acc >= 1 / 60 - 1e-4) { acc -= 1 / 60; steps++; }
        for (const b of uB.value) b.x = Math.min(99, b.x + f.dt); bursts.visible = f.t === 0 || uB.value.some(b => b.x < 3); flare *= Math.exp(-f.dt * 1.1);
        const t = f.t, l = f.level, k = f.reduced ? .4 : 1, slow = n1(t * .35, 3), I = (.42 + .95 * l + .30 * flare) * (1 + k * (.10 * slow + .13 * n1(t * 1.7, 17) + .10 * n1(t * 4.3, 31) + .045 * n1(t * 9.1, 47))), s = k * (.30 * n1(t * .9, 61) + .16 * n1(t * 3.1, 83));
        light = I; U.uI.value.set((.80 + .35 * l) * (1 + .10 * n1(t * .5, 5) + .06 * n1(t * 1.9, 7)), 2.05 * I * (1 + s), 2.05 * I * (1 - s)); U.uT.value = t % 3600; U.uLevel.value = l; U.uGlow.value = .75 + .55 * l; U.uSmoke.value = 1; sm.uniforms.uT.value = t % 3600; sm.uniforms.uLevel.value = l;
      },
      render(f, target) {
        if (warm && f.t > 0) { warm = false; for (let i = 0; i < 200; i++) { time += 1 / 60; fire.step(time, f.level); } } // the fire is already burning when the scene appears
        for (; steps > 0; steps--) { time += 1 / 60; fire.step(time, Math.min(1, f.level + .32 * flare)); }
        U.tS.value = fire.texture; q.render(target);
        const R = f.rare; if (R) {
          const c = catAt(R.p * 10), a = Math.min(1, R.p * 10 / .5, (1 - R.p) * 10 / .9), i = Math.floor(c.f), w = c.f - i, nx = c.m === 'walk' ? (i + 1) % 24 : Math.min(48, i + 1), br = c.m === 'sleep' ? 1 + .016 * Math.sin((R.p * 10 - 4.9) * 2.4) : 1, y = .012, e = .55 + .45 * Math.min(1.5, light), dim = ss(.0, .16, c.x) * (1 - .5 * ss(.86, 1.05, c.x));
          sh.set({ x: c.x, y: y + .066, h: -H * .42, alpha: .62 * a, frame: i }); sh.render(target);
          sh.set({ x: c.x, y: y - .010, h: H, alpha: .55 * a, frame: i }); sh.render(target); // dark contact line under the paws and belly
          for (const [sp, fr, al] of w > .02 ? [[A, i, 1], [B, nx, w]] : [[A, i, 1]]) { sp.set({ x: c.x, y, h: H * br, frame: fr, alpha: a * al, tint: [1.20 * e * dim, 1.10 * e * dim, .96 * e * dim], rim: [.20 * e * dim, .085 * e * dim, .026 * e * dim] }); sp.render(target); }
        }
        env.renderer.setRenderTarget(target); env.renderer.render(scene, cam);
      } };
  },
  audio(a) {
    const warm = a.filter('lowpass', 5200, .5), soft = a.track(a.ctx.createWaveShaper()); soft.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, m = Math.abs(x); return Math.sign(x) * (m < .12 ? m : .12 + .13 * Math.tanh((m - .12) / .13)); }); warm.disconnect(); warm.connect(soft); soft.connect(a.out); // rounds off only the sharpest cracks
    const cr = a.crackle({ gain: .34, to: warm }), roar = a.noise('brown', { gain: .20, type: 'lowpass', freq: 210 }), flut = a.noise('pink', { gain: .035, type: 'bandpass', freq: 480, q: .6 }), air = a.wind({ gain: .03, freq: 260 });
    a.drift(roar, .08, 3.1); a.drift(flut, .022, 5.3); a.drift(cr, .12, 1.7); let lv = .6;
    a.every(1.2, 5.5, t => { const n = 1 + (a.rng() * 3 | 0), p = a.rng() * .8 - .4; for (let i = 0; i < n; i++) a.burst({ type: 'bandpass', freq: 700 + 2400 * a.rng(), q: 1.2, dur: .09, decay: .012 + .02 * a.rng(), gain: (.045 + .06 * a.rng()) * (.75 + .08 * lv), pan: p, to: warm, when: t + i * (.03 + .09 * a.rng()) }); });
    a.every(9, 26, t => { a.burst({ type: 'lowpass', freq: 260, q: .8, dur: .3, decay: .06, gain: .13, attack: .004, when: t }); a.burst({ type: 'bandpass', freq: 1500, q: .7, dur: .5, decay: .12, gain: .028, attack: .02, when: t + .05 }); }); // a log settles
    return {
      level(v) { lv = v; cr.set(.27 + .07 * v); roar.set(.11 + .17 * v); flut.set(.018 + .036 * v); air.set(.03); },
      touch(p, s) { const t = a.ctx.currentTime, n = 4 + Math.round(5 * s); for (let i = 0; i < n; i++) a.burst({ type: 'bandpass', freq: 900 + 2600 * a.rng(), q: 1.1, dur: .09, decay: .010 + .018 * a.rng(), gain: (.05 + .08 * a.rng()) * s, pan: p.x - .5, to: warm, when: t + .02 + a.rng() * a.rng() * .7 }); a.burst({ type: 'lowpass', freq: 330, q: .6, dur: 1.2, attack: .09, decay: .28, gain: .15 * s, when: t }); },
      rare() { const t = a.ctx.currentTime + 5; for (let i = 0; i < 5; i++) a.burst({ type: 'lowpass', freq: i % 2 ? 190 : 240, q: 1.4, kind: 'brown', dur: .5, attack: .16, decay: .13, gain: .06, pan: -.15, when: t + i * .46 }); }, // a quiet purr
    };
  },
  rares: [{ kind: 'cat', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const t = f.t, l = f.level, n = .5 + .5 * n1(t * 1.7, 17), m = n1(t * 4.1, 31), k = .55 + .6 * l; fx.shimmer(.36, .05 + .1 * (1 - l), .28, .55, .0015 + .0025 * l);
    fx.glow(.5 + .006 * m, .60, .62, [255, 110, 30], (.10 + .10 * n) * k); fx.glow(.5, .52 - .03 * l, .20 + .10 * l, [255, 160, 60], (.12 + .12 * n + .04 * m) * k); fx.glow(.5, .71, .16, [255, 70, 15], .16 + .10 * n1(t * .5, 5));
    for (let i = 0; i < 4 + 10 * l; i++) { const per = 3 + i % 5, x = t / per + i * .37, u = x % 1, s = h1(Math.floor(x) + i * 13); fx.glow(.44 + .12 * s + .03 * Math.sin(u * 9 + i), .62 - u * .55, .006, [255, 170, 80], (1 - u) * .8); }
    if (l < .55) fx.light([150, 140, 150], -(.55 - l) * 1.1); // a smaller fire leaves the clearing darker
    catSheet.load(); if (f.rare) { const c = catAt(f.rare.p * 10), a = Math.min(1, f.rare.p * 20, (1 - f.rare.p) * 11); fx.sprite(g => catSheet.draw(g, c.f, .7), c.x, 1 - .012 - H / 2, H, a); }
  } },
};
