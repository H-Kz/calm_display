// Hybrid: path-traced (offline) city with separate window light + live traffic, elevated train, sky.
import * as THREE from 'three';
import { SKY_GLSL } from './city/common.js';
import { createTraffic, createTrain, project, VIEW, TRAIN } from './city/traffic.js';
import { soft } from './shared/soft.js';
import { levelled } from './shared/levels.js';

const COMP = SKY_GLSL + VIEW + `uniform sampler2D tS,tW,tD; uniform float uT,uLevel;
void main(){ vec3 d=rayDir(vUv); float sky=texture(tD,vUv).g; vec3 c=vec3(0);
  if(sky>.01){ vec3 s=duskSky(d); vec2 q=d.xz/max(d.y+.16,.05); float cl=smoothstep(-.12,.55,fbm(q*vec2(.55,.8)+vec2(uT*.0016,0.),5)); s=mix(s,s*.80+mix(vec3(.022,.020,.030),vec3(.16,.060,.038),exp(-max(d.y,0.)*9.))*(.4+.6*smoothstep(-.6,.7,d.x)),cl*.75); c+=s*sky; }
  vec3 S=texture(tS,vUv).rgb*1.2, W=texture(tW,vUv).rgb*1.6; S*=1.+4.5*smoothstep(.80,1.18,S.r); W*=1.+.7*smoothstep(.55,1.5,W.r); // lamp heads were clipped in the file: give them back their brilliance
  // most windows never change. Now and then one fades out or in over several seconds.
  float fade=1.; for(int k=0;k<2;k++){ float fk=float(k); vec2 cs=mix(vec2(150.,96.),vec2(86.,60.),fk); vec2 id=floor(vUv*cs+fk*.37); float h=hash21(id+fk*51.); if(h<.16){ float per=70.+110.*hash21(id+7.+fk), ph=fract(uT/per+hash21(id+13.)); float off=smoothstep(.0,7./per,ph)*(1.-smoothstep(.42,.42+7./per,ph)); fade*=1.-.82*off; } }
  fade=mix(1.,fade,smoothstep(.10,.28,max(W.r,W.b))); // only real windows, not faint reflections on roofs
  S*=mix(.92,1.,smoothstep(0.,.09,dot(S,vec3(.3,.6,.1)))); c+=(S*mix(.92,1.12,uLevel)+W*mix(.62,1.38,uLevel)*fade)*(1.-sky);
  // obstruction lights on the highest masts: dim, breathing over about seven seconds, each in its own time
  vec2 av[6]=vec2[6](vec2(266.,184.),vec2(555.,221.),vec2(1270.,113.),vec2(1421.,141.),vec2(843.,250.),vec2(1037.,141.)); for(int i=0;i<6;i++){ vec2 q=vUv*vec2(1920.,1080.)-vec2(av[i].x,1080.-av[i].y); c+=vec3(1.,.09,.04)*(.35+.65*(.5+.5*sin(uT*(.83+.05*float(i))+float(i)*1.9)))*(i<1?1.5:.9)*exp(-dot(q,q)/(i<1?3.6:2.4)); }
  fragColor=vec4(c,1); }`;
const env01 = p => Math.min(1, p * 7, (1 - p) * 7), sm = x => x * x * (3 - 2 * x);

export default {
  id: 'city', name: '都会の夜景', kind: 'hybrid',
  why: '建物は光の反射まで事前に計算した絵が最も写真に近く、車と電車だけを同じ遠近の3Dで走らせると、軽くて本物らしくなるため。',
  wrap: 3600, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '車量・明かり', icon: 'car', def: .55 }, rares: [{ kind: 'train', dur: 10, weight: 1 }],
  assets: ['city/static.webp', 'city/windows.webp', 'city/depth.webp', 'city/lo.webp', 'city/hi.webp'], credits: [{ what: '街の絵、車、電車', source: '自作 (Calm Mode のために計算で作成)', license: 'Original (自作)', url: '' }, { what: '壁・屋上の写真素材 (concrete_wall_008, concrete_slab_wall, red_brick_03, brown_brick_02, granite_tile, exterior_wall_cladding, tarred_gravel, bitumen)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/textures' }],
  post: { exposure: 1.45, bloom: .62, bloomThreshold: .75, vignette: .26, samples: 4 },
  async create(env) {
    const o = { repeat: false, mips: false }, [S, W, D] = await Promise.all([env.texture('city/static.webp', o), env.texture('city/windows.webp', o), env.texture('city/depth.webp', { ...o, srgb: false })]);
    const V = x => ({ value: x }), res = new THREE.Vector2(1920, 1080), comp = env.quad(COMP, { tS: V(S), tW: V(W), tD: V(D), uT: V(0), uLevel: V(.5) });
    const traffic = createTraffic(env, D, res), train = createTrain(env, D, res), cam = new THREE.Camera(); let ease = 1, on = false; for (let i = 0; i < 400; i++) traffic.step(.05, .55, 1);
    return {
      update(f) { const r = f.rare, k = r ? sm(env01(r.p)) : 0; res.set(f.w, f.h); ease += ((r && r.p < .9 ? .42 : 1) - ease) * Math.min(1, f.dt * .8);
        traffic.step(f.dt * (f.reduced ? .5 : 1), f.level, ease); traffic.uniforms.uT.value = f.t % 3600; traffic.uniforms.uDim.value = (.80 + .35 * f.level) * (1 - .38 * k); comp.uniforms.uT.value = f.t % 3600; comp.uniforms.uLevel.value = f.level; on = !!r;
        if (r) { const dir = r.seed < .5 ? 1 : -1, x0 = 128, u = train.uniforms; u.uDir.value = dir; const q = r.p, X = -x0 + q * (2 * x0 + train.span); u.uX.value = dir * X; u.uA.value = 1; } },
      render(f, target) { comp.render(target); env.renderer.setRenderTarget(target); env.renderer.render(traffic.scene, cam); if (on) env.renderer.render(train.scene, cam); },
    };
  },
  audio(a) {
    const to = soft(a), far = a.filter('lowpass', 620, .3, to), hum = a.noise('brown', { to, gain: .34, type: 'lowpass', freq: 150 }), city = a.noise('pink', { to, gain: .12, type: 'lowpass', freq: 420 }), air = a.wind({ gain: .05, freq: 300, to });
    const drone = a.osc('sine', 58, .010, to); a.osc('sine', 87.3, .004); a.drift(hum, .10, .7); a.drift(city, .05, 1.2); a.drift(drone, .005, .6); let lv = .5;
    a.every(2.5, 7, w => a.burst({ kind: 'pink', type: 'bandpass', freq: 260 + 260 * a.rng(), q: .6, attack: 1.4 + a.rng(), dur: 6, decay: 1.1 + .6 * a.rng(), gain: (.05 + .10 * a.rng()) * (.4 + lv), pan: a.rng() * 1.6 - .8, when: w, to: far })); // tyres on wet asphalt, far below
    return { level(v) { lv = v; hum.set(.26 + .14 * v); city.set(.06 + .13 * v); air.set(.05); },
      rare(kind, s) { const t = a.ctx.currentTime, d = s < .5 ? 1 : -1; for (let i = 0; i < 9; i++) a.burst({ to, kind: 'brown', type: 'lowpass', freq: 240, q: .5, attack: .7, dur: 2, decay: .5, gain: .26 * Math.sin(Math.PI * (i + .7) / 9.6), pan: d * (-.8 + 1.6 * i / 8), when: t + i * 1.02 });
        for (let i = 0; i < 26; i++) { const k = i / 26, g = Math.sin(Math.PI * k) ** 1.3; for (const z of [0, .11]) a.burst({ kind: 'pink', type: 'bandpass', freq: 310, q: 1.5, attack: .006, dur: .16, decay: .035, gain: .07 * g, pan: d * (-.8 + 1.6 * k), when: t + .8 + i * .33 + z, to: far }); } } };
  },
  fallback: { draw(fx, f) {
    const t = f.t, v = f.level, n = 8 + Math.round(64 * v), slow = f.rare ? .6 : 1; levelled(fx, 'city', v, .55);
    for (let i = 0; i < n; i++) { const L = i % 6, away = L < 3, x = (away ? -1 : 1) * (.9 + 3.55 * (L % 3 + .5)), s = (i * .618034) % 1, z = 105 + ((away ? 1 : -1) * t * (10 + 2 * (L % 3)) + s * 900 + 9e5) % 900; if (z > 183 && z < 238) continue; const [u, w, d] = project(x, .7, z), fd = Math.min(1, (z - 105) / 15, (1005 - z) / 200) * slow, r = Math.max(.0035, .75 / d); const col = away ? [255, 60, 40] : [255, 232, 200]; for (const k of [-.62, .62]) { const q = project(x + k, .7, z); fx.glow(q[0], 1 - q[1], r * 1.6, col, (away ? .55 : .8) * fd); } fx.glow(u, 1 - w + 1.4 / d, r * 3, col, .16 * fd); }
    if (f.rare) { const p = f.rare.p, dir = f.rare.seed < .5 ? 1 : -1, c = fx.ctx, { w, h } = fx, T = TRAIN, tl = T.cars * (T.len + T.gap), X = dir * (-128 + p * (256 + tl)), P = (x, y) => { const q = project(x, y, T.z); return [q[0] * w, (1 - q[1]) * h]; }, quad = (x0, x1, y0, y1, col) => { c.fillStyle = col; c.beginPath(); for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) c.lineTo(...P(x, y)); c.closePath(); c.fill(); };
      for (let i = 0; i < T.cars; i++) { const a = X - dir * i * (T.len + T.gap), b = a - dir * T.len; quad(a, b, 14.35, 16.7, 'rgb(70,72,78)'); quad(a, b, 16.3, 16.7, 'rgb(44,47,56)'); for (let j = 0; j < 12; j++) { const u = a - dir * (T.len * (j + .16) / 12), e = a - dir * (T.len * (j + .86) / 12); quad(u, e, 14.75, 15.75, 'rgb(250,226,186)'); } const m = P((a + b) / 2, 15.2); fx.glow(m[0] / w, m[1] / h, .06, [255, 220, 170], .10); } }
  } },
};
