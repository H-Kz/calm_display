// Hybrid: path-traced (offline) counter, mug and book + live street bokeh, wet pane, steam.
import * as THREE from 'three';
import { createGlass, GLASS_GLSL } from './shared/glass.js';
import { walker } from './cafe/walker.js';
const HZ = .734, GL = .587; // eye level and foot of the houses across the street

function street(c, w, h, r) { // soft, defocused street: houses, shop fronts, a side street, wet road
  const X = x => x * w, Y = y => (1 - y) * h, B = (x0, y0, x1, y1, col, bl = 0) => { c.filter = bl ? `blur(${bl * h / 540}px)` : 'none'; c.fillStyle = col; c.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); };
  c.fillStyle = '#0a0d14'; c.fillRect(0, 0, w, h); B(-.1, GL, .485, 1.1, '#1b1a1d', 6); B(.60, GL, 1.1, 1.1, '#191a20', 6); B(.485, .60, .60, 1.1, '#141b2a', 9);
  B(.50, .62, .535, .92, '#12141b', 8); B(.565, .62, .60, .88, '#171820', 8);
  const blur = b => { c.filter = `blur(${b * h / 540}px)`; }, blob = (x, y, rx, ry, col, a, b) => { blur(b); c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(X(x), Y(y), rx * w, ry * h, (r() - .5) * .5, 0, 7); c.fill(); c.globalAlpha = 1; };
  // a lit room behind glass, far out of focus: pools of light under lamps, dark furniture and people, no hard outline
  const shop = (x0, x1, y1, a, b) => { const W = x1 - x0, H = y1 - GL, n = Math.max(2, Math.round(W / .035)); blob((x0 + x1) / 2, GL + H * .42, W * .50, H * .50, b, .85, 20);
    for (let k = 0; k < n; k++) { const x = x0 + W * (k + .25 + .5 * r()) / n, y = GL + H * (.50 + .34 * r()); blob(x, y, W / n * (.45 + .4 * r()), H * (.16 + .20 * r()), a, .55 + .4 * r(), 11); blob(x + .01 * (r() - .5), GL + H * (.16 + .2 * r()), W / n * (.4 + .4 * r()), H * (.07 + .08 * r()), a, .30 + .25 * r(), 9); }
    for (let k = 0; k < n; k++) { const x = x0 + W * r(); blob(x, GL + H * (.10 + .20 * r()), .006 + .010 * r(), H * (.18 + .20 * r()), '#120d0b', .60, 7); } blob(x0 + W * r(), GL + H * .8, W * .22, H * .10, '#140f0d', .55, 9); };
  shop(.045, .165, .83, '#d59a58', '#7d4d26'); shop(.19, .235, .84, '#8f6238', '#4c301b'); shop(.27, .42, .82, '#9a7550', '#4e3825'); shop(.655, .80, .84, '#c79660', '#6e4a2a'); shop(.835, .875, .85, '#5e6a62', '#2b3430'); shop(.91, 1.06, .82, '#6a7f8e', '#2c3a44');
  B(.03, .845, .44, .885, '#2a2320', 9); B(.64, .86, 1.1, .895, '#22242b', 9); for (let i = 0; i < 26; i++) { const x = r(), y = GL + .03 + .16 * r(); B(x, y - .06 * r(), x + .006 + .02 * r(), y + .05, r() < .5 ? 'rgba(20,14,10,.5)' : 'rgba(255,205,140,.18)', 8); }
  const g = c.createLinearGradient(0, Y(GL), 0, Y(.30)); g.addColorStop(0, '#1d1c20'); g.addColorStop(.35, '#15161b'); g.addColorStop(1, '#0d0f14'); c.filter = `blur(${5 * h / 540}px)`; c.fillStyle = g; c.fillRect(-20, Y(GL), w + 40, h);
  c.globalCompositeOperation = 'lighter'; for (const [x, ww, col] of [[.105, .10, '150,98,50'], [.21, .04, '90,60,32'], [.345, .12, '92,66,42'], [.727, .13, '130,92,54'], [.98, .12, '50,64,76'], [.545, .05, '70,64,58']]) for (let i = 0; i < 16; i++) { const y = GL - .012 - i * .016, a = .30 * Math.exp(-i * .13) * (.6 + .6 * r()); c.filter = `blur(${7 * h / 540}px)`; c.fillStyle = `rgba(${col},${a})`; const k = ww * (.8 + .4 * r()); c.fillRect(X(x - k / 2 + .008 * (r() - .5)), Y(y), X(k), h * .013); } c.globalCompositeOperation = 'source-over'; c.filter = 'none';
}
// lights: x, y, radius, brightness, colour, side (0 = behind the walker, 1 = in front)
function lights(r) {
  const L = [], add = (x, y, R, b, col, o = {}) => L.push({ x, y, r: R, b, col, k: r(), refl: 1, ...o }), W = [1, .60, .27], A = [1, .44, .13], C = [.80, .90, 1], K = [1, .76, .48], G = [.35, .95, .66], RD = [1, .13, .06];
  for (let i = 0; i < 34; i++) { const z = r(); add(.543 + (r() - .5) * (.03 + .10 * z), HZ + (r() - .42) * (.03 + .16 * z * z) + .012, .0065 + .009 * z, .10 + 1.1 * r() ** 3 + .2 * z, r() < .6 ? K : r() < .6 ? A : C, { refl: r() < .4 ? .5 : 0 }); } // far end of the side street
  const mid = [[.062, .905, .021, .8, W], [.118, .868, .024, 1.1, W], [.171, .921, .019, .6, K], [.302, .880, .027, .9, A], [.391, .851, .020, .7, W], [.447, .925, .026, .6, K], [.633, .899, .024, .9, W], [.703, .857, .022, .8, A], [.781, .930, .029, .7, K], [.868, .872, .023, .5, G], [.951, .846, .026, .7, C], [.352, .962, .017, .35, C], [.586, .842, .018, .9, G], [.09, .745, .020, .8, K], [.142, .702, .017, .6, W], [.318, .727, .019, .55, W], [.366, .772, .023, .5, K], [.689, .752, .021, .8, K], [.744, .708, .018, .7, W], [.931, .738, .021, .5, C], [.472, .792, .016, .45, A], [.614, .688, .014, .6, RD], [.523, .866, .015, .4, C]]; for (const m of mid) { m[3] *= .35 + 1.5 * r() ** 1.6; m[2] *= .8 + .5 * r(); add(...m); }
  add(.222, .948, .055, .30, K, { f: 0 }); add(.826, .905, .064, .26, W, { f: 0 }); add(.018, .812, .050, .22, A, { f: 0 }); add(.984, .955, .058, .13, C, { f: 0 }); add(.500, .975, .042, .16, K, { f: 0 });
  return L; }

const DISC_V = `in vec3 position; in vec4 aA; in vec4 aC; in vec2 aD; out vec2 vP; out vec4 vC; out vec2 vD; void main(){ vP=position.xy*2.; vC=aC; vD=aD; vec2 p=aA.xy+vP*vec2(aA.z*9./16.,aA.z*aA.w); gl_Position=vec4(p*2.-1.,0,1); }`;
const DISC_F = `precision highp float; in vec2 vP; in vec4 vC; in vec2 vD; out vec4 o; uniform float uT; void main(){ float r=length(vP); if(vD.x<.5){ float e=mix(.80,.92,vD.y); float a=smoothstep(1.,e,r); a*=.62+.26*smoothstep(.35,.92,r)+.16*dot(vP,vec2(sin(vD.y*37.),cos(vD.y*37.))); o=vec4(vC.rgb*vC.a*a,0); }
  else { float x=vP.x+.10*sin(vP.y*7.+uT*.4+vD.y*30.); float a=exp(-x*x*5.)*exp(-vP.y*vP.y*3.2); float w=.80+.13*sin(vP.y*15.+uT*.45+vD.y*40.)+.10*sin(vP.y*6.3-uT*.31+vD.y*17.+vP.x); o=vec4(vC.rgb*vC.a*a*w,0); } }`;
const PANE = GLASS_GLSL + `uniform sampler2D tBg,tLamp,tStreet,tMask,tMirror; uniform float uT,uLevel,uCar;
vec2 wisp(vec2 q,float s){ q.x+=.016*sin(q.y*13.-uT*.55+s)*smoothstep(0.,.14,q.y)+.030*snoise(vec2(q.y*4.2-uT*.16,s+uT*.045))*smoothstep(.0,.25,q.y); return q; }
void main(){ float cover=texture(tMask,vUv).r; vec3 c=vec3(0);
  if(cover<.998){ Glass g=glass(vUv,.40+.12*uLevel); vec3 bg=textureLod(tBg,vUv,0.).rgb; float low=smoothstep(.52,.36,vUv.y)*.55+smoothstep(.36,.5,abs(vUv.x-.5))*.25; vec3 hz=textureLod(tBg,vUv,5.).rgb; c=mix(bg,hz*1.1+.002,max(sat(g.cond*low),g.fog*.62)); // breath of condensation along the sill
    float r=length(g.n); vec2 n=g.n*min(1.,1./max(r,1e-3)); vec2 ru=vUv-n*vec2(9./16.,1.)*(.08+.20*r*r); ru.y=mix(ru.y,.70-n.y*.24,.6); vec3 lens=textureLod(tBg,clamp(ru,vec2(.004,.37),vec2(.996)),2.6).rgb*mix(1.25,.35,smoothstep(.6,1.02,r)); lens+=vec3(1.,.66,.36)*.10*exp(-dot(n-vec2(.3,.5),n-vec2(.3,.5))*22.);
    c=mix(c*(1.-.10*g.edge),lens,g.cov*mix(.55,.92,g.big));
    c+=texture(tMirror,vUv).rgb*2.*mix(.075,.10,uLevel)*smoothstep(1.04,.6,vUv.y); }
  vec3 A=texture(tLamp,vUv).rgb*1.6, B=texture(tStreet,vUv).rgb/6.; vec3 I=A*mix(.62,1.02,uLevel)+B*mix(1.1,2.3,uLevel)*(1.+uCar); c=mix(c,I,cover);
  // steam: thin sheets curling up from the coffee, lit by the lamp
  vec2 q=vec2((vUv.x-.329)*16./9.,vUv.y-.462); if(abs(q.x)<.24&&q.y>-.012&&q.y<.46){ float dens=0.; for(int i=0;i<2;i++){ float s=float(i)*3.7; vec2 p=wisp(q,s); float w=.030+.17*q.y; float e=exp(-pow((p.x-(float(i)-.5)*.022)/w,2.)*1.6);
      vec2 a=vec2(p.x*(10.-9.*sat(q.y*1.5)),q.y*4.2-uT*(.17+.03*float(i))); vec2 wv=vec2(snoise(vec3(a*.9+s,uT*.07)),snoise(vec3(a*.9+s+31.,uT*.07))); float f=1.-abs(snoise(vec3(a+wv*.75,uT*.05+s))); f=pow(sat(f),3.5)*.75+.25*sat(.5+wv.x*.6); dens+=e*f; }
    float up=smoothstep(-.012,.03,q.y)*pow(sat(1.-q.y/.44),1.35); float d=dens*up*mix(.35,1.15,uLevel)*(1.-.0*cover); vec3 sc=vec3(1.,.82,.64)*mix(.30,.40,uLevel)*(1.-.35*q.y); c=mix(c,sc,1.-exp(-d)); }
  c*=1.+(hash21(gl_FragCoord.xy+fract(uT)*61.)-.5)*.035; fragColor=vec4(c,1); }`;

const CAR = r => { const right = r() < .5, far = r() < .5; return { right, x: 0, len: (.15 + .05 * r()) * (far ? .85 : 1), y: far ? .628 : .600, v: (.045 + .055 * r()) * (far ? .8 : 1), r: (.020 + .010 * r()) * (far ? .9 : 1.15), b: .8 + .5 * r(), warm: r(), t0: 0 }; };

export default {
  id: 'cafe', name: '夜カフェの窓辺', kind: 'hybrid',
  why: '手前の木のカウンターとカップは事前に光を正確に計算した絵の方が写真に近く、外のぼけた光・雨粒・湯気だけをその場で動かすのが最も自然なため。',
  wrap: 7200, touch: true, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '明かり・湯気', icon: 'lights', def: .55 }, rares: [{ kind: 'umbrella', dur: 10, weight: 1 }],
  assets: ['cafe/lamp.webp', 'cafe/street.webp', 'cafe/mask.webp', 'cafe/mirror.webp'],
  credits: [{ what: 'Dark Wood texture (counter, rendered)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/dark_wood' }],
  post: { exposure: 1.1, bloom: .3, bloomThreshold: .8, vignette: .28 },
  async create(env) {
    const o = { repeat: false }, [lamp, streetL, mask, mirror] = await Promise.all([env.texture('cafe/lamp.webp', o), env.texture('cafe/street.webp', o), env.texture('cafe/mask.webp', { ...o, srgb: false }), env.texture('cafe/mirror.webp', o)]);
    const { renderer } = env, R = env.rng('cafe'), dim = { high: [1920, 1080], medium: [1600, 900], low: [1280, 720] }[env.tier] || [1920, 1080];
    const glass = await createGlass(env, { seed: 'cafe2', w: dim[0], h: dim[1], max: 420, crit: .0098, level: .12, settle: 30, clear: (x, y) => y > .355 });
    const V = x => ({ value: x }), base = env.paint(960, 540, (c, w, h) => street(c, w, h, env.rng('st'))), bg = env.target(960, 540, { mips: true });
    const qBase = env.quad('uniform sampler2D t; uniform float uL,uT; void main(){ vec2 u=vUv; u.x+=.0016*sin(u.y*160.+uT*.7)*smoothstep(.587,.45,u.y); fragColor=vec4(texture(t,u).rgb*uL,1); }', { t: V(base), uL: V(1), uT: V(0) });
    const L = lights(R), cars = []; const max = 160, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const att = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }, aA = att(4), aC = att(4), aD = att(2); geo.setAttribute('aA', aA); geo.setAttribute('aC', aC); geo.setAttribute('aD', aD); geo.instanceCount = 0;
    const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + DISC_V, fragmentShader: DISC_F, uniforms: { uT: V(0) }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; const sc = env.track(new THREE.Scene()); sc.add(mesh); const cam = new THREE.Camera();
    const man = env.sprite(env.paint(1536, 1536, c => { for (let i = 0; i < 12; i++) { c.save(); c.beginPath(); c.rect((i % 4) * 384, (i / 4 | 0) * 512, 384, 512); c.clip(); c.translate((i % 4) * 384 + 178, (i / 4 | 0) * 512 + 488); c.scale(470, 470); c.filter = 'blur(6px)'; const t = document.createElement('canvas'); t.width = 384; t.height = 512; const k = t.getContext('2d'); k.translate(178, 488); k.scale(470, 470); walker(k, i / 12); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(t, (i % 4) * 384, (i / 4 | 0) * 512); c.restore(); } }, { sprite: true }), { frames: [4, 3], h: .56, anchor: [178 / 384, 24 / 512], tint: [.62, .50, .44], rim: [.11, .07, .035], rimDir: [.012, .01], fog: [.03, .03, .04], fogAmt: .1 });
    const pane = env.quad(PANE, { tBg: V(bg.texture), tLamp: V(lamp), tStreet: V(streetL), tMask: V(mask), tMirror: V(mirror), tDrops: V(glass.drops), tWipe: V(glass.wipe), tMicro: V(glass.micro), uT: V(0), uLevel: V(.5), uCar: V(0) });
    let next = .5, lv = .5, T = 0, glow = 0; for (let i = 0; i < 2; i++) { const c = CAR(R); c.x = .2 + .5 * R(); cars.push(c); }
    const fill = () => { const a = aA.array, b = aC.array, d = aD.array; let n = 0; const put = (x, y, r, sy, col, br, ty, k) => { if (n >= max || br <= .002) return; a.set([x, y, r, sy], n * 4); b.set([col[0], col[1], col[2], br], n * 4); d.set([ty, k], n * 2); n++; };
      const gain = .55 + 1.05 * lv;
      for (const l of L) { const on = Math.min(1, Math.max(0, (lv * 1.5 + .52 - l.k) * 4)), br = l.b * gain * (.25 + .75 * on) * (1 + .03 * Math.sin(T * .13 + l.k * 60)); put(l.x, l.y, l.r, 1, l.col, br, 0, l.k); if (l.refl) { const y = GL - (l.y - GL) * .42; put(l.x, y, l.r * 1.9, 2.4 + 40 * (l.y - GL) * l.r * 2, l.col, br * .13 * l.refl * (.25 + 1.5 * ((l.k * 7.3) % 1)), 1, l.k); } }
      glow = 0; for (const c of cars) { const e = Math.min(1, Math.max(0, (.5 - Math.abs(c.x - .5) + .12) * 9)), wh = [1, .86 - .1 * c.warm, .66 - .25 * c.warm], s = c.right ? 1 : -1; for (const [dx, col, k, kr] of [[.5, wh, 1.25, 1], [.42, wh, .8, .92], [-.5, [1, .10, .04], .62, .85], [-.43, [1, .10, .04], .40, .8]]) { const x = c.x + s * dx * c.len, br = c.b * k * (.6 + .5 * lv) * e; put(x, c.y, c.r * kr, 1, col, br, 0, c.warm); put(x, GL - .085 - (c.y - .6), c.r * 1.9, 2.6, col, br * .20, 1, c.warm + dx); } glow += .10 * e * Math.exp(-((c.x - .5) ** 2) * 9); }
      geo.instanceCount = n; aA.needsUpdate = aC.needsUpdate = aD.needsUpdate = true; };
    return {
      feedback: true, touch: p => glass.wipeAt(p, .038),
      update(f) { lv = f.level; T = f.t % 7200; const dt = f.dt; next -= dt; if (next <= 0) { if (cars.length < 3) { const c = CAR(R); c.x = c.right ? -.18 : 1.18; if (!cars.some(k => k.right === c.right && Math.abs(k.x - c.x) < .3)) cars.push(c); } next = 4 + 9 * R(); }
        for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; c.x += (c.right ? 1 : -1) * c.v * dt; if (c.x < -.2 || c.x > 1.2) cars.splice(i, 1); } if (dt) glass.step(dt, .10 + .10 * lv);
        fill(); mat.uniforms.uT.value = T; qBase.uniforms.uT.value = T; qBase.uniforms.uL.value = .42 + .42 * lv; const u = pane.uniforms; u.uT.value = T; u.uLevel.value = lv; u.uCar.value = glow;
        const r = f.rare; if (r) { const dir = r.seed < .5 ? 1 : -1, p = f.reduced ? .15 + .7 * r.p : r.p, x = -.14 + 1.28 * p; man.set({ x: dir > 0 ? x : 1 - x, y: .432, flip: dir < 0, frame: Math.floor((p * 7.3 % 1) * 12), alpha: Math.min(1, r.p * 14, (1 - r.p) * 14) }); } else man.set({ alpha: 0 }); },
      render(f, target) { glass.draw(.15); qBase.render(bg); renderer.render(sc, cam); man.render(bg); pane.render(target); },
      resize(w, h) { glass.resize(w, h); },
    };
  },
  audio(a) {
    const room = a.reverb({ dur: 1.6, tone: .35, wet: .6 }), wall = a.filter('lowpass', 1050, .3);
    const rain = a.rain({ gain: .3, freq: 2400, to: wall }), tone = a.noise('brown', { gain: .10, type: 'lowpass', freq: 240 }), hum = a.osc('sine', 100, .0035); a.osc('sine', 150.3, .0014); a.drift(rain, .06, 1.1); a.drift(tone, .03, .8);
    a.every(9, 22, w => { const n = 1 + (a.rng() * 2.4 | 0), p = a.rng() * 1.4 - .7; for (let i = 0; i < n; i++) { const f = 1900 + 1500 * a.rng(), t = w + i * (.09 + .16 * a.rng()), g = .004 + .007 * a.rng(); a.tone({ freq: f, dur: .35, gain: g, attack: .002, pan: p, when: t, to: room }); a.tone({ freq: f * 2.31, dur: .16, gain: g * .4, attack: .002, pan: p, when: t, to: room }); } }); // cups, far behind
    a.every(11, 26, w => { const p = a.rng() < .5 ? -1 : 1; a.burst({ kind: 'pink', type: 'lowpass', freq: 700, q: .3, attack: 2.2, dur: 7, decay: 1.5, gain: .10, pan: p * .5, when: w }); }); // a car on the wet road
    a.every(.5, 2.2, w => a.burst({ type: 'bandpass', freq: 900 + 900 * a.rng(), q: 5, dur: .05, decay: .012, gain: .02 + .02 * a.rng(), pan: a.rng() * 1.4 - .7, when: w, to: wall }));
    let rubAt = 0; return { touch(p, s) { if (p.phase === 'down') a.burst({ type: 'bandpass', freq: 520, q: .8, dur: .2, attack: .01, decay: .03, gain: .05, pan: p.x - .5 }); else if (a.ctx.currentTime - rubAt > .09) { rubAt = a.ctx.currentTime; a.burst({ type: 'bandpass', freq: 1500 + 700 * s, q: 1.2, dur: .22, attack: .05, decay: .05, gain: .020 + .03 * s, pan: p.x - .5 }); } }, // a fingertip on wet glass
      level(v) { tone.set(.10 + .05 * v); hum.set(.003 + .001 * v); rain.set(.33 - .05 * v); },
      rare(k, s) { const t = a.ctx.currentTime, d = s < .5 ? 1 : -1; for (let i = 0; i < 14; i++) a.burst({ kind: 'pink', type: 'bandpass', freq: 420 + 120 * a.rng(), q: 1.2, dur: .12, decay: .03, attack: .006, gain: .03 * Math.sin(Math.PI * (i + .5) / 14), pan: d * (-.8 + 1.6 * i / 14), when: t + .4 + i * .68, to: wall }); } };
  },
  fallback: { draw(fx, f) {
    const t = f.t, v = f.level; for (let i = 0; i < 9; i++) { const s = i * 2.399; fx.glow(.05 + .9 * ((i * .381) % 1), .06 + .20 * ((i * .618) % 1), .03 + .05 * ((i * .27) % 1), i % 3 ? [255, 180, 100] : [255, 225, 190], .05 + .22 * v * (.8 + .2 * Math.sin(t * .2 + s))); }
    const c = (t * .035) % 1.5 - .25; fx.glow(c, .39, .035, [255, 225, 180], .5); fx.glow(c + .012, .39, .03, [255, 225, 180], .35);
    if (f.rare) { const p = f.rare.p, d = f.rare.seed < .5; fx.ctx.save(); fx.ctx.beginPath(); const { w, h } = fx; fx.ctx.rect(0, 0, w, h * .635); fx.ctx.rect(.252 * w, .525 * h, .152 * w, .2 * h); fx.ctx.clip('evenodd'); fx.ctx.filter = 'blur(3px)'; fx.sprite(k => { k.translate(0, 0); walker(k, (p * 7.3) % 1, .42); }, d ? -.14 + 1.28 * p : 1.14 - 1.28 * p, .568, .515, .92 * Math.min(1, p * 14, (1 - p) * 14), !d); fx.ctx.restore(); }
    for (let i = 0; i < 9; i++) { const k = (t * .085 + i / 9) % 1, x = .329 + .012 * Math.sin(k * 7 + t * .4 + i) + .02 * k * Math.sin(t * .13 + i * 2); fx.glow(x, .53 - .34 * k, .035 + .075 * k, [255, 222, 190], (.05 + .11 * v) * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * .5)); }
    fx.light([255, 190, 110], .05 + .12 * v);
  } },
};
