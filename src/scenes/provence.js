import * as THREE from 'three';
import { brushGlsl, createBrush, brushSound } from './shared/brush.js';
import { tileNoise, SKY_GLSL } from './shared/terrain.js';

const HZ = .60, TW = 1.1, TH = TW * .5625, EYE = 3.5;
const COMP = `const float HZ=${HZ}, TW=${TW};\n` + /* glsl */`
uniform sampler2D tSkyL,tSunL,tDist,tMask,tN; uniform float uT,uL;
${SKY_GLSL}${brushGlsl(55)}
void main(){ float sc=texture(tMask,vUv).r; vec2 g=texture(tDist,vUv).rg; float d=2.*exp2(g.r*14.); vec2 r=vec2((vUv.x-.5)*TW,(vUv.y-HZ)*TW*.5625), w=vec2(r.x*d,d);
  float lo=smoothstep(.0,.55,uL), hi=smoothstep(.5,1.,uL); float K=mix(.05,1.18,smoothstep(0.,.9,uL));
  // wind: broad gusts crossing the field from the left, plus the quick nodding of single plants
  float gust=smoothstep(.36,.74,texture(tN,w/vec2(74.,120.)-vec2(uT*.021,uT*.006)).b)*.75+.35*texture(tN,w/vec2(21.,34.)-vec2(uT*.045,uT*.01)).a; 
  float ph=6.28*texture(tN,w/vec2(9.,14.)).a*3.+w.x*.9; float nod=sin(uT*1.55+ph)*.6+sin(uT*2.35+ph*1.7)*.4; float amp=g.g*(1.-sc)/max(d,3.); 
  vec2 uv=vUv+vec2(-(gust*.9-.35+nod*(.16+.40*gust))*.0135,(gust*.35+.10*nod)*.0065)*amp;
  vec3 br=brush(vUv); float bk=(1.-sc)*min(1.,9./d); uv-=br.xy*vec2(.030,.020)*bk*mix(.45,1.,g.g);
  vec3 a=texture(tSkyL,uv).rgb, b=texture(tSunL,uv).rgb*2.; 
  vec2 cw=mix(w,vec2(r.x*5200.,900.+(vUv.y-HZ)*6500.),step(800.,d)); // far hills: smooth coordinates, the stored distance is too coarse there
  float n=texture(tN,cw/vec2(2100.,1500.)+vec2(uT*.0016,uT*.0003)).b*.8+.2*texture(tN,cw/vec2(500.,420.)+vec2(uT*.003,0.)).a; float c0=mix(.40,.60,lo); float cs=mix(.22,1.,smoothstep(c0+.07,c0-.08,n)); 
  vec3 amb=mix(vec3(.86,.88,1.12)*1.04,vec3(1.04,1.,.98),lo)*mix(1.,1.08,hi), sun=mix(vec3(1.,.70,.62),mix(vec3(1.),vec3(1.10,.98,.82),hi),lo)*K*cs; sun*=1.+g.g*.20*(gust-.4)*(1.-sc)+.85*br.z*bk*g.g;
  vec3 c=a*amb+b*sun; float hz=(1.-exp(-d/mix(2600.,6500.,lo)))*(1.-sc); c=mix(c,mix(vec3(.40,.38,.50),vec3(.72,.60,.50),lo)*mix(.62,.86,uL),hz*.55); 
  if(sc>0.){ vec3 s=skyAt(vUv,uT); float up=sat((vUv.y-HZ)*2.5); vec3 dusk=mix(vec3(.62,.46,.44),vec3(.24,.27,.44),sat(up*1.3)); float l=luma(s); vec3 dk=dusk*(.42+.95*l); vec3 gold=s*mix(vec3(1.14,.94,.76),vec3(1.,.97,.97),up)*mix(.94,1.12,hi); gold+=vec3(.55,.30,.12)*hi*.55*exp(-vUv.x*2.6)*exp(-up*2.); c+=sc*mix(dk,gold,lo); }
  c+=vec3(.30,.17,.07)*K*.10*exp(-vUv.x*3.2)*smoothstep(.2,.8,vUv.y); // light spilling in from the low sun on the left
  fragColor=vec4(c,1.); }`;

// 6 wing positions x 2 colours, seen a little from above
const wings = (c, W, H) => { const w = W / 6, h = H / 2; for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { c.save(); c.translate(w * (i + .5), h * (k + .56)); c.scale(w / 2.3, w / 2.3); const a = Math.cos(i / 6 * Math.PI * 2) * .5 + .5, sx = .22 + .78 * a, lift = (1 - a) * .55;
  for (const s of [-1, 1]) { c.save(); c.transform(s * sx, -lift * .9, 0, 1, 0, 0); const col = k ? ['#e9c25c', '#c98f2b'] : ['#efe9dc', '#cbbfae']; const g = c.createRadialGradient(.1, 0, .05, .3, -.1, 1); g.addColorStop(0, col[1]); g.addColorStop(.35, col[0]); g.addColorStop(.82, col[0]); g.addColorStop(1, k ? '#7a4f1a' : '#7d7468'); c.fillStyle = g; c.globalAlpha = s < 0 ? .95 : .82; c.beginPath(); c.moveTo(.03, -.04); c.bezierCurveTo(.25, -.62, .75, -.82, .95, -.60); c.bezierCurveTo(1.02, -.32, .70, -.05, .06, .05); c.fill(); c.beginPath(); c.moveTo(.04, .0); c.bezierCurveTo(.45, -.08, .80, .10, .74, .36); c.bezierCurveTo(.62, .62, .28, .52, .04, .10); c.fill(); if (!k) { c.fillStyle = 'rgba(70,62,56,.7)'; c.beginPath(); c.ellipse(.62, -.42, .07, .06, 0, 0, 7); c.fill(); } c.restore(); }
  c.fillStyle = '#4a4038'; c.beginPath(); c.ellipse(0, .04, .045, .28, 0, 0, 7); c.fill(); c.restore(); } };
const bee = (c, w, h) => { c.translate(w / 2, h / 2); c.scale(w / 2, w / 2); const g = c.createRadialGradient(-.1, -.1, .05, 0, 0, .55); g.addColorStop(0, '#a87a35'); g.addColorStop(.6, '#5a4222'); g.addColorStop(1, 'rgba(60,45,25,0)'); c.fillStyle = 'rgba(235,225,205,.30)'; c.beginPath(); c.ellipse(-.05, -.38, .62, .30, .1, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.ellipse(0, .08, .55, .34, .15, 0, 7); c.fill(); };
const flight = (o, t) => { const e = o.e; return [o.x + o.v * (t - 5) + .55 * Math.sin(t * .9 * e + o.a) + .22 * Math.sin(t * 2.3 * e + o.a * 2), o.y + .30 * Math.sin(t * 1.15 * e + o.a * 3) + .13 * Math.sin(t * 3.1 * e + o.a), o.z + .8 * Math.sin(t * .6 * e + o.a * 1.7)]; };

export default {
  id: 'provence', touch: true, name: 'ラベンダー畑', kind: 'hybrid', why: '一株ずつ花穂まで作った数万株の立体模型を、前もって日なたと日かげに分けて精密に計算し、アプリでは風と光だけを動かすと写真に近くなるため。',
  slider: { name: '夕日の強さ', icon: 'sun', def: .65 }, assets: ['sky_lit', 'sun_lit', 'dist', 'mask', 'clouds'].map(n => `provence/${n}.webp`),
  credits: [{ what: '空 (wasteland_clouds_puresky)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/wasteland_clouds_puresky' }, { what: '木 (island_tree_01)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/island_tree_01' }, { what: '草 (grass_medium_01)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/grass_medium_01' }, { what: '遠くの丘の標高データ (3D Elevation Program)', source: 'U.S. Geological Survey', license: 'Public Domain', url: 'https://www.usgs.gov/3d-elevation-program' }],
  post: { exposure: 1.0, bloom: .16, bloomThreshold: 1.2, vignette: .2, samples: 0 },
  async create(env) {
    const px = (n, srgb) => env.texture(`provence/${n}.webp`, { srgb, repeat: false, mips: false }), v = value => ({ value });
    const [sk, su, di, ma, cl, noise] = await Promise.all([px('sky_lit', true), px('sun_lit', true), px('dist', false), px('mask', false), px('clouds', true), tileNoise(env)]);
    const hand = createBrush(), q = env.quad(COMP, { ...hand.uniforms, tSkyL: v(sk), tSunL: v(su), tDist: v(di), tMask: v(ma), tN: v(noise), tSky: v(cl), uT: v(0), uL: v(.5), uSkyR: v(new THREE.Vector4(HZ, 1, .08, 1 / 280)), uSkyK: v(new THREE.Vector4(1.2, 1.2, 1.2, .03)) });
    const wt = env.paint(768, 256, wings, { sprite: true }), bt = env.paint(64, 64, bee, { sprite: true }), r = env.rng('fly'), fly = [];
    for (let i = 0; i < 7; i++) fly.push({ s: env.sprite(wt, { h: .02, frames: [6, 2] }), x: -2.6 + i * .95 + r(), y: 1.25 + r() * .9, z: 8 + 5.5 * r(), v: .34 + .2 * r(), a: r() * 6, e: .85 + .3 * r(), k: i % 3 === 1 ? 6 : 0, w: 5.5 + 2 * r(), size: .20 });
    for (let i = 0; i < 8; i++) fly.push({ s: env.sprite(bt, { h: .006 }), x: -2 + 5 * r(), y: .95 + .35 * r(), z: 6.6 + 3 * r(), v: .25 * (r() - .4), a: r() * 6, e: 1.5 + r(), size: .040, bee: true });
    return {
      update(f) { env.signal.throwIfAborted(); // engine may warm a scene that was cancelled during upload
        const u = q.uniforms, R = f.rare; u.uT.value = f.t; hand.update(f.t); u.uL.value = f.level; const K = .34 + .75 * f.level;
        for (const o of fly) { if (!R) { o.s.set({ alpha: 0 }); continue; } const [x, y, z] = flight(o, R.t), [x2] = flight(o, R.t + .1), al = Math.min(1, R.p * 6 - .25 * (o.a % 1), (1 - R.p) * 5); o.s.set({ x: .5 + x / z / TW, y: HZ + (y - EYE) / z / TH, h: o.size / z / TH, alpha: Math.max(0, al) * (o.bee ? .8 : 1), rot: (o.bee ? 0 : .35) * Math.sign(x2 - x) * -1 + .25 * Math.sin(R.t * 2 + o.a), frame: o.bee ? 0 : Math.floor((R.t * o.w * (.75 + .25 * Math.sin(R.t * 1.3 + o.a)) + o.a) % 1 * 6 + 6) % 6 + o.k, tint: [K * .98, K * .88, K * .74] }); } },
      touch(p, f) { return hand.touch(p, f.t, p.y < HZ); },
      render(f, target) { q.render(target); if (f.rare) for (const o of fly) o.s.render(target); },
    };
  },
  audio(a) {
    const rv = a.reverb({ dur: 1.6, tone: .4, wet: .25 }), wind = a.wind({ gain: .40, freq: 420 }), rustle = a.noise('pink', { gain: .062, type: 'bandpass', freq: 3000, q: .6 }); a.drift(rustle, .036, 1.6);
    const hum = a.gain(1.3), h1 = a.osc('triangle', 196, .0065, hum), h2 = a.osc('triangle', 207, .005, hum), h3 = a.osc('sine', 392, .003, hum); a.drift(h1, .005, 1.7); a.drift(h2, .004, 1.1); a.drift(h3, .002, 2.1); a.lfo(h1.freq, .13, 5, 196); a.lfo(h2.freq, .09, 6, 207); // bees far and near
    const cic = a.filter('bandpass', 4700, 3, rv), cg = a.gain(.08, cic), cn = a.noise('white', { gain: .5, to: cg }); a.lfo(cn, 21, .30, .42); a.drift(cg, .035, .9); // one distant cicada, very soft
    let lv = .6; a.every(6, 17, w => { const p = a.rng() * 1.4 - .7, f = 2900 + 900 * a.rng(), n = 3 + (a.rng() * 5 | 0); for (let i = 0; i < n; i++) a.tone({ freq: f * (1 + .10 * Math.sin(i * 1.9)), glide: .84, dur: .09, attack: .015, gain: .005 * (.6 + .4 * a.rng()), pan: p, when: w + i * .105, to: rv }); });
    return { touch: brushSound(a, 3400, .11), level(v) { lv = v; cg.gain.setTargetAtTime(.02 + .09 * v, a.ctx.currentTime, .8); wind.set(.46 - .08 * v); hum.gain.setTargetAtTime(.5 + 1.3 * v, a.ctx.currentTime, .6); },
      rare(kind, seed) { const t = a.ctx.currentTime; for (let i = 0; i < 4; i++) { const f = 215 + 24 * i * (.8 + .4 * seed), s = t + .6 + i * 2.1; a.tone({ type: 'triangle', freq: f, glide: 1.09, dur: 2.6, attack: 1.0, gain: .012, pan: -.6 + i * .4, when: s }); a.tone({ type: 'sine', freq: f * 2.01, glide: 1.09, dur: 2.6, attack: 1.0, gain: .005, pan: -.6 + i * .4, when: s }); } } };
  },
  rares: [{ kind: 'butterflies', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) { const L = f.level - .65; fx.shimmer(0, .47, 1, .53, .0012); if (L > 0) fx.light([255, 214, 150], L * .75); else { fx.light([104, 104, 150], L * .95); fx.mist(.33, .10, [150, 130, 150], -L * .5); }
    fx.glow(0, .3, .7, [255, 196, 120], .07 + .12 * f.level + .02 * Math.sin(f.t * .1));
    if (f.rare) { const p = f.rare.p, t = p * 10, al = Math.min(1, p * 6, (1 - p) * 5); for (let i = 0; i < 6; i++) { const [x, y, z] = flight({ x: -2.6 + i * 1.1, y: 1.3 + (i * .37 % .9), z: 8 + (i * 1.7 % 5), v: .4, a: i * 1.9, e: 1 }, t); fx.sprite(c => { const w = .25 + .75 * Math.abs(Math.sin(t * 17 + i)); c.fillStyle = i % 3 ? '#d3c8b4' : '#b98f45'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * .2 * w, -.6, s * .8 * w, -.6, s * .7 * w, -.2); c.bezierCurveTo(s * .6 * w, 0, s * .2 * w, .05, 0, .05); c.bezierCurveTo(s * .7 * w, .1, s * .5 * w, .5, 0, .1); c.fill(); } }, .5 + x / z / TW, 1 - HZ - (y - EYE) / z / TH, .022, al * .9); } } } },
};
